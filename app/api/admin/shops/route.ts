import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import UserBrand from "@/models/UserBrand";
import User from "@/models/User";
import Subscription from "@/models/Subscription";
import { requireAdmin } from "@/app/api/admin/_lib/adminAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const PAGE_SIZE = 20;
const REASON_MAX = 200;

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

type ShopStatus = "live" | "owner-off" | "admin-disabled" | "package-expired" | "account-blocked";

/**
 * Admin: every public shop page that exists (a link has been set), with who owns it and whether it is
 * really visible to the public right now. Query: ?q=<text>&status=all|live|disabled&page=1
 */
export async function GET(request: Request) {
  const { response } = await requireAdmin(request);
  if (response) return response;

  try {
    const url = new URL(request.url);
    const q = (url.searchParams.get("q") || "").trim().slice(0, 60);
    const statusFilter = url.searchParams.get("status") || "all";
    const page = Math.max(1, Math.min(10000, Number.parseInt(url.searchParams.get("page") || "1", 10) || 1));

    await connectDB();

    const and: Record<string, unknown>[] = [
      { $or: [{ shopSlug: { $exists: true, $ne: "" } }, { shopEnabled: true }, { shopDisabledByAdmin: true }] },
    ];
    if (statusFilter === "disabled") and.push({ shopDisabledByAdmin: true });
    if (statusFilter === "live") and.push({ shopEnabled: true, shopDisabledByAdmin: { $ne: true } });

    if (q) {
      const rx = new RegExp(escapeRegex(q), "i");
      const owners = await User.find({ $or: [{ fullName: rx }, { email: rx }, { phoneNumber: rx }] })
        .select("_id")
        .limit(200)
        .lean<{ _id: mongoose.Types.ObjectId }[]>();
      and.push({ $or: [{ brandName: rx }, { shopSlug: rx }, { userId: { $in: owners.map((owner) => owner._id) } }] });
    }

    const filter = { $and: and };
    const [total, rows] = await Promise.all([
      UserBrand.countDocuments(filter),
      UserBrand.find(filter)
        .sort({ updatedAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .select("userId brandName tagline logoUrl shopSlug shopEnabled shopDisabledByAdmin shopDisabledAt shopDisabledBy shopDisabledReason updatedAt")
        .lean<any[]>(),
    ]);

    const userIds = rows.map((row) => row.userId).filter(Boolean);
    const now = new Date();
    const [users, subs] = await Promise.all([
      User.find({ _id: { $in: userIds } })
        .select("fullName email phoneNumber isBanned role brandingDisabledByAdmin brandingManualEnabled brandingManualExpiresAt")
        .lean<any[]>(),
      Subscription.find({
        userId: { $in: userIds },
        brandingUnlocked: true,
        paymentStatus: "COMPLETED",
        accessStatus: "ACTIVE",
        expiresAt: { $gt: now },
      })
        .select("userId")
        .lean<any[]>(),
    ]);
    const userById = new Map(users.map((user) => [String(user._id), user]));
    const paidIds = new Set(subs.map((sub) => String(sub.userId)));
    for (const owner of users) {
      if (
        owner.brandingManualEnabled === true &&
        owner.brandingManualExpiresAt &&
        new Date(owner.brandingManualExpiresAt).getTime() > now.getTime()
      ) {
        paidIds.add(String(owner._id));
      }
    }

    const shops = rows.map((row) => {
      const id = String(row.userId);
      const owner = userById.get(id);
      let status: ShopStatus;
      if (row.shopDisabledByAdmin === true) status = "admin-disabled";
      else if (row.shopEnabled !== true) status = "owner-off";
      else if (!owner || (owner.isBanned === true && owner.role !== "admin") || owner.brandingDisabledByAdmin === true) status = "account-blocked";
      else if (!paidIds.has(id)) status = "package-expired";
      else status = "live";
      return {
        userId: id,
        brandName: String(row.brandName || ""),
        tagline: String(row.tagline || ""),
        slug: String(row.shopSlug || ""),
        status,
        disabledAt: row.shopDisabledAt ? new Date(row.shopDisabledAt).toISOString() : null,
        disabledBy: String(row.shopDisabledBy || ""),
        disabledReason: String(row.shopDisabledReason || ""),
        updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : null,
        owner: owner
          ? { name: String(owner.fullName || ""), email: String(owner.email || ""), phone: String(owner.phoneNumber || "") }
          : { name: "", email: "", phone: "" },
      };
    });

    return NextResponse.json(
      { success: true, shops, total, page, pageSize: PAGE_SIZE, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("[admin-shops] GET failed:", error);
    return NextResponse.json({ success: false, message: "Shop list could not be loaded." }, { status: 500, headers: NO_STORE });
  }
}

/**
 * Admin: hide a user's public shop page, or allow it again.
 * Body: { userId, action: "disable" | "enable", reason? }
 * The page content, the owner's brand and every payment record stay untouched.
 */
export async function PATCH(request: Request) {
  const { admin, response } = await requireAdmin(request);
  if (response) return response;

  try {
    const body = await request.json().catch(() => null);
    const userId = typeof body?.userId === "string" ? body.userId : "";
    const action = body?.action;
    if (!mongoose.isValidObjectId(userId)) {
      return NextResponse.json({ success: false, message: "Invalid user ID." }, { status: 400, headers: NO_STORE });
    }
    if (action !== "disable" && action !== "enable") {
      return NextResponse.json({ success: false, message: "Choose whether to disable or enable the shop." }, { status: 400, headers: NO_STORE });
    }

    await connectDB();
    const exists = await UserBrand.exists({ userId });
    if (!exists) {
      return NextResponse.json({ success: false, message: "This user has no brand record." }, { status: 404, headers: NO_STORE });
    }

    if (action === "disable") {
      const reason = typeof body?.reason === "string" ? body.reason.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, REASON_MAX) : "";
      await UserBrand.updateOne(
        { userId },
        {
          $set: {
            shopDisabledByAdmin: true,
            shopDisabledAt: new Date(),
            shopDisabledBy: admin?.email || admin?.fullName || "Administrator",
            shopDisabledReason: reason,
          },
        },
      );
      return NextResponse.json(
        { success: true, message: "Shop page disabled. It stops opening within about 30 seconds. The user's data was not changed." },
        { headers: NO_STORE },
      );
    }

    await UserBrand.updateOne(
      { userId },
      { $set: { shopDisabledByAdmin: false, shopDisabledAt: null, shopDisabledBy: "", shopDisabledReason: "" } },
    );
    return NextResponse.json(
      { success: true, message: "Shop page allowed again. The owner can switch it on from My Brand." },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("[admin-shops] PATCH failed:", error);
    return NextResponse.json({ success: false, message: "The change could not be saved." }, { status: 500, headers: NO_STORE });
  }
}
