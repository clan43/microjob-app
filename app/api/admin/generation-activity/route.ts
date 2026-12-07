import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import GenerationLog from "@/models/GenerationLog";
import User from "@/models/User";
import Subscription from "@/models/Subscription";
import { GENERATION_DAILY_LIMIT, GENERATION_HOURLY_LIMIT, GENERATION_TOOL_LABELS, computeLimitStatus } from "@/app/api/_lib/generationGuard";
import { requireAdmin } from "../_lib/adminAuth";
import { getUserFileFlow } from "@/app/_lib/fileDeletionTracking";

export const dynamic = "force-dynamic";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const DHAKA_OFFSET_MS = 6 * HOUR_MS; // Bangladesh is UTC+6, no daylight saving

// 12:00 AM (midnight) of the Bangladesh calendar day that contains `ms`.
function startOfDhakaDay(ms: number) {
  return Math.floor((ms + DHAKA_OFFSET_MS) / DAY_MS) * DAY_MS - DHAKA_OFFSET_MS;
}

// "2026-12-07" for a moment, in Bangladesh time.
function dhakaDateKey(ms: number) {
  return new Date(ms + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
}

export async function GET(request: Request) {
  const authorization = await requireAdmin(request);
  if (authorization.response) return authorization.response;

  try {
    await connectDB();
    const url = new URL(request.url);
    const now = Date.now();
    const hours = url.searchParams.get("hours") === "168" ? 168 : 24;
    const since = new Date(now - hours * HOUR_MS);
    const hourAgo = new Date(now - HOUR_MS);

    // ---- Detail of one user: IP list + recent attempts ----
    const detailUserId = url.searchParams.get("userId");
    if (detailUserId) {
      if (!mongoose.isValidObjectId(detailUserId)) {
        return NextResponse.json({ success: false, message: "Invalid user id." }, { status: 400 });
      }
      const uid = new mongoose.Types.ObjectId(detailUserId);
      const dayCount = 30;
      const todayStart = startOfDhakaDay(now);
      const daysSince = new Date(todayStart - (dayCount - 1) * DAY_MS);
      const [ips, recent, dayRows, failures, fileFlow] = await Promise.all([
        GenerationLog.aggregate([
          { $match: { userId: uid, createdAt: { $gte: new Date(now - 168 * HOUR_MS) } } },
          { $group: { _id: "$ip", count: { $sum: 1 }, lastAt: { $max: "$createdAt" }, userAgent: { $last: "$userAgent" } } },
          { $sort: { count: -1 } },
          { $limit: 20 },
        ]),
        GenerationLog.find({ userId: uid }).sort({ createdAt: -1 }).limit(60).lean(),
        // Day by day (Bangladesh midnight to midnight), last 30 days
        GenerationLog.aggregate([
          { $match: { userId: uid, createdAt: { $gte: daysSince } } },
          {
            $group: {
              _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Dhaka" } },
              allowed: { $sum: { $cond: [{ $eq: ["$outcome", "allowed"] }, 1, 0] } },
              blocked: { $sum: { $cond: [{ $eq: ["$outcome", "blocked"] }, 1, 0] } },
              failed: { $sum: { $cond: [{ $and: [{ $eq: ["$outcome", "allowed"] }, { $eq: ["$success", false] }] }, 1, 0] } },
            },
          },
        ]),
        // Failed generations: which tool, why, and the picture(s) that were sent
        GenerationLog.find({ userId: uid, outcome: "allowed", success: false }).sort({ createdAt: -1 }).limit(50).lean(),
        getUserFileFlow(uid),
      ]);
      const toolLabel = (t: string, route: string) =>
        (GENERATION_TOOL_LABELS as Record<string, string>)[t] ||
        (route === "template-generate" ? "AI Template" : route === "design-generate" ? "AI Design" : route === "image-generate" ? "AI Editor" : route || "Unknown");
      const dayMap = new Map<string, { allowed: number; blocked: number; failed: number }>(
        dayRows.map((d: any) => [String(d._id), { allowed: Number(d.allowed) || 0, blocked: Number(d.blocked) || 0, failed: Number(d.failed) || 0 }]),
      );
      const days = Array.from({ length: dayCount }, (_, i) => {
        const date = dhakaDateKey(todayStart + (i - (dayCount - 1)) * DAY_MS + 12 * HOUR_MS);
        const v = dayMap.get(date) || { allowed: 0, blocked: 0, failed: 0 };
        return { date, allowed: v.allowed, failed: v.failed, blocked: v.blocked };
      });
      return NextResponse.json({
        success: true,
        days,
        fileFlow,
        ips: ips.map((r: any) => ({ ip: r._id, count: r.count, lastAt: r.lastAt, userAgent: r.userAgent || "" })),
        recent: recent.map((r: any) => ({
          id: String(r._id),
          route: r.route,
          tool: toolLabel(r.tool || "", r.route),
          ip: r.ip,
          userAgent: r.userAgent || "",
          outcome: r.outcome,
          success: r.success === false ? false : r.success === true ? true : null,
          createdAt: r.createdAt,
        })),
        failures: failures.map((r: any) => ({
          id: String(r._id),
          tool: toolLabel(r.tool || "", r.route),
          reason: r.failReason || "",
          status: typeof r.failStatus === "number" ? r.failStatus : null,
          ip: r.ip,
          createdAt: r.createdAt,
          images: (r.failImages || []).map((i: any) => ({ label: i.label || "Photo", url: i.url })),
        })),
      });
    }

    // ---- Overview list ----
    const rows = await GenerationLog.aggregate([
      { $match: { createdAt: { $gte: since } } },
      {
        $group: {
          _id: "$userId",
          allowed: { $sum: { $cond: [{ $eq: ["$outcome", "allowed"] }, 1, 0] } },
          blocked: { $sum: { $cond: [{ $eq: ["$outcome", "blocked"] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $and: [{ $eq: ["$outcome", "allowed"] }, { $eq: ["$success", false] }] }, 1, 0] } },
          lastHour: { $sum: { $cond: [{ $and: [{ $eq: ["$outcome", "allowed"] }, { $ne: ["$success", false] }, { $gte: ["$createdAt", hourAgo] }] }, 1, 0] } },
          ips: { $addToSet: "$ip" },
          lastAt: { $max: "$createdAt" },
        },
      },
      { $sort: { allowed: -1, blocked: -1 } },
      { $limit: 100 },
    ]);

    // Today / Yesterday per user: Bangladesh midnight to midnight (not "last 24 hours")
    const todayStart = startOfDhakaDay(now);
    const yesterdayStart = todayStart - DAY_MS;
    const dayCountRows = await GenerationLog.aggregate([
      { $match: { createdAt: { $gte: new Date(yesterdayStart) }, outcome: "allowed" } },
      {
        $group: {
          _id: "$userId",
          today: { $sum: { $cond: [{ $gte: ["$createdAt", new Date(todayStart)] }, 1, 0] } },
          todayFailed: { $sum: { $cond: [{ $and: [{ $gte: ["$createdAt", new Date(todayStart)] }, { $eq: ["$success", false] }] }, 1, 0] } },
          yesterday: { $sum: { $cond: [{ $lt: ["$createdAt", new Date(todayStart)] }, 1, 0] } },
          yesterdayFailed: { $sum: { $cond: [{ $and: [{ $lt: ["$createdAt", new Date(todayStart)] }, { $eq: ["$success", false] }] }, 1, 0] } },
        },
      },
    ]);
    const dayCountByUser = new Map<string, { today: number; todayFailed: number; yesterday: number; yesterdayFailed: number }>(
      dayCountRows.map((r: any) => [
        String(r._id),
        { today: Number(r.today) || 0, todayFailed: Number(r.todayFailed) || 0, yesterday: Number(r.yesterday) || 0, yesterdayFailed: Number(r.yesterdayFailed) || 0 },
      ]),
    );

    const sharedIpRows = await GenerationLog.aggregate([
      { $match: { createdAt: { $gte: since }, ip: { $ne: "unknown" } } },
      { $group: { _id: "$ip", users: { $addToSet: "$userId" }, count: { $sum: 1 } } },
      { $match: { "users.1": { $exists: true } } },
      { $sort: { count: -1 } },
      { $limit: 20 },
    ]);

    const totals = await GenerationLog.aggregate([
      { $match: { createdAt: { $gte: since } } },
      {
        $group: {
          _id: null,
          allowed: { $sum: { $cond: [{ $eq: ["$outcome", "allowed"] }, 1, 0] } },
          blocked: { $sum: { $cond: [{ $eq: ["$outcome", "blocked"] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $and: [{ $eq: ["$outcome", "allowed"] }, { $eq: ["$success", false] }] }, 1, 0] } },
        },
      },
    ]);

    // ---- Chart: pictures per hour (24 hours) or per day (7 days), Bangladesh time ----
    const perDay = hours === 168;
    const bucketFormat = perDay ? "%Y-%m-%d" : "%Y-%m-%dT%H";
    const bucketRows = await GenerationLog.aggregate([
      { $match: { createdAt: { $gte: since }, outcome: "allowed" } },
      {
        $group: {
          _id: { $dateToString: { format: bucketFormat, date: "$createdAt", timezone: "Asia/Dhaka" } },
          ok: { $sum: { $cond: [{ $ne: ["$success", false] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ["$success", false] }, 1, 0] } },
        },
      },
    ]);
    const bucketMap = new Map<string, { ok: number; failed: number }>(
      bucketRows.map((b: any) => [String(b._id), { ok: Number(b.ok) || 0, failed: Number(b.failed) || 0 }]),
    );
    const bucketCount = perDay ? 7 : 24;
    const bucketStep = perDay ? 24 * HOUR_MS : HOUR_MS;
    const series = Array.from({ length: bucketCount }, (_, i) => {
      const t = new Date(now - (bucketCount - 1 - i) * bucketStep);
      const local = t.toLocaleString("sv-SE", { timeZone: "Asia/Dhaka" }); // "2026-11-23 14:05:00"
      const key = perDay ? local.slice(0, 10) : `${local.slice(0, 10)}T${local.slice(11, 13)}`;
      const label = perDay ? `${local.slice(8, 10)}/${local.slice(5, 7)}` : `${local.slice(11, 13)}:00`;
      const v = bucketMap.get(key) || { ok: 0, failed: 0 };
      return { label, ok: v.ok, failed: v.failed };
    });

    const userIds = new Set<string>();
    rows.forEach((r: any) => userIds.add(String(r._id)));
    sharedIpRows.forEach((r: any) => r.users.forEach((u: any) => userIds.add(String(u))));
    const users = await User.find({ _id: { $in: Array.from(userIds) } })
      .select("fullName email phoneNumber loginCount lastLoginAt isBanned role manualAccessEnabled manualAccessExpiresAt")
      .lean();
    const userMap = new Map<string, any>(users.map((u: any) => [String(u._id), u]));

    // Subscription state of every listed user: premium / manual (given by admin) / expired / free / admin.
    const subRows = await Subscription.find({ userId: { $in: Array.from(userIds) }, paymentStatus: "COMPLETED" })
      .select("userId accessStatus expiresAt")
      .lean<{ userId: any; accessStatus: string; expiresAt?: Date }[]>();
    const subByUser = new Map<string, { activeUntil: number; ever: boolean }>();
    subRows.forEach((r) => {
      const key = String(r.userId);
      const cur = subByUser.get(key) || { activeUntil: 0, ever: false };
      cur.ever = true;
      const exp = r.expiresAt ? new Date(r.expiresAt).getTime() : 0;
      if (r.accessStatus === "ACTIVE" && exp > now) cur.activeUntil = Math.max(cur.activeUntil, exp);
      subByUser.set(key, cur);
    });
    const planOf = (id: string): { plan: "admin" | "premium" | "manual" | "expired" | "free"; planUntil: string | null } => {
      const u = userMap.get(id);
      if (u?.role === "admin") return { plan: "admin", planUntil: null };
      const sub = subByUser.get(id);
      if (sub && sub.activeUntil > now) return { plan: "premium", planUntil: new Date(sub.activeUntil).toISOString() };
      const manualExp = u?.manualAccessExpiresAt ? new Date(u.manualAccessExpiresAt).getTime() : 0;
      if (u?.manualAccessEnabled === true && manualExp > now) return { plan: "manual", planUntil: new Date(manualExp).toISOString() };
      if (sub?.ever || manualExp > 0) return { plan: "expired", planUntil: null };
      return { plan: "free", planUntil: null };
    };

    const describe = (id: string) => {
      const u = userMap.get(id);
      return {
        id,
        fullName: u?.fullName || "(deleted user)",
        email: u?.email || "",
        phoneNumber: u?.phoneNumber || "",
        loginCount: Number(u?.loginCount || 0),
        lastLoginAt: u?.lastLoginAt || null,
        isBanned: Boolean(u?.isBanned),
      };
    };

    // Who is locked right now, and when do they open again? (rolling hourly / daily windows)
    const candidateIds = rows
      .filter((r: any) => r.blocked > 0 || r.lastHour >= GENERATION_HOURLY_LIMIT || r.allowed >= GENERATION_DAILY_LIMIT)
      .map((r: any) => r._id);
    const timesByUser = new Map<string, number[]>();
    if (candidateIds.length > 0) {
      const logs = await GenerationLog.find({
        userId: { $in: candidateIds },
        outcome: "allowed",
        success: { $ne: false }, // failed generations do not use up the limit
        createdAt: { $gte: new Date(now - 24 * HOUR_MS) },
      })
        .select("userId createdAt")
        .lean<{ userId: any; createdAt: Date }[]>();
      logs.forEach((l) => {
        const key = String(l.userId);
        const list = timesByUser.get(key) || [];
        list.push(new Date(l.createdAt).getTime());
        timesByUser.set(key, list);
      });
    }

    const items = rows.map((r: any) => {
      const reasons: string[] = [];
      if (r.blocked > 0) reasons.push("Hit the limit");
      if (r.lastHour >= Math.ceil(GENERATION_HOURLY_LIMIT * 0.75)) reasons.push("Very high in the last hour");
      if (r.allowed >= Math.ceil(GENERATION_DAILY_LIMIT * 0.7)) reasons.push("Very high volume");
      const realIps = (r.ips as string[]).filter((ip) => ip !== "unknown");
      if (realIps.length >= 3) reasons.push(`${realIps.length} different IPs`);
      if (Number(userMap.get(String(r._id))?.loginCount || 0) >= 100) reasons.push("Unusually many logins");
      const id = String(r._id);
      const isAdminUser = userMap.get(id)?.role === "admin"; // admins are exempt from the limit
      const status = !isAdminUser && timesByUser.has(id) ? computeLimitStatus(timesByUser.get(id) || [], now) : null;
      const limitedNow = Boolean(status && status.unlockAt !== null);
      return {
        ...describe(id),
        limitedNow,
        limitKind: !status || !limitedNow ? null : status.hourHit && status.dayHit ? "both" : status.hourHit ? "hourly" : "daily",
        unlockAt: limitedNow && status?.unlockAt ? new Date(status.unlockAt).toISOString() : null,
        ...planOf(id),
        isAdminUser,
        allowed: r.allowed,
        blocked: r.blocked,
        failed: r.failed,
        lastHour: r.lastHour,
        today: dayCountByUser.get(id)?.today || 0,
        todayFailed: dayCountByUser.get(id)?.todayFailed || 0,
        yesterday: dayCountByUser.get(id)?.yesterday || 0,
        yesterdayFailed: dayCountByUser.get(id)?.yesterdayFailed || 0,
        ipCount: realIps.length,
        lastAt: r.lastAt,
        suspicious: reasons.length > 0,
        reasons,
      };
    });

    return NextResponse.json({
      success: true,
      hours,
      limits: { hourly: GENERATION_HOURLY_LIMIT, daily: GENERATION_DAILY_LIMIT },
      totals: { allowed: totals[0]?.allowed || 0, blocked: totals[0]?.blocked || 0, failed: totals[0]?.failed || 0, users: rows.length },
      series,
      items,
      sharedIps: sharedIpRows.map((r: any) => ({
        ip: r._id,
        count: r.count,
        users: (r.users as any[]).map((u) => describe(String(u))),
      })),
    });
  } catch (error) {
    console.error("Admin generation activity error:", error instanceof Error ? error.message : error);
    return NextResponse.json({ success: false, message: "Could not load generation activity." }, { status: 500 });
  }
}
