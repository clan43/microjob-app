import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { requireAdmin } from "../../../_lib/adminAuth";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ userId: string }> };

const ALLOWED_MONTHS = new Set([1, 3, 6, 12]);

function addCalendarMonths(date: Date, months: number): Date {
  const result = new Date(date);
  const dayOfMonth = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(dayOfMonth, lastDay));
  return result;
}

/**
 * Admin switch for a user's Branding Unlock.
 *  - action "disable": the saved brand stops being applied (screens, print, PDF).
 *  - action "enable":  branding works again (only if a paid or manual grant is still running).
 *  - action "grant":   give branding for 1/3/6/12 months with no payment record.
 *  - action "revoke":  remove that manual grant.
 * Payment and subscription records are never changed. The user's saved brand is kept.
 */
export async function PATCH(request: Request, context: RouteContext) {
  const authorization = await requireAdmin(request);
  if (authorization.response) return authorization.response;

  try {
    const { userId } = await context.params;
    if (!mongoose.isValidObjectId(userId)) {
      return NextResponse.json({ success: false, message: "Invalid user ID." }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const action = body?.action;
    if (action !== "disable" && action !== "enable" && action !== "grant" && action !== "revoke") {
      return NextResponse.json(
        { success: false, message: "Choose a valid branding action." },
        { status: 400 },
      );
    }

    await connectDB();
    const user = await User.findById(userId);
    if (!user) {
      return NextResponse.json({ success: false, message: "User not found." }, { status: 404 });
    }

    if (action === "revoke") {
      user.brandingManualEnabled = false;
      user.brandingManualExpiresAt = null;
      await user.save();
      return NextResponse.json(
        {
          success: true,
          message: "Manual branding access has been removed. Payment records were not changed. A paid branding package, if any, keeps working.",
        },
        { headers: { "Cache-Control": "no-store, max-age=0" } },
      );
    }

    if (action === "grant") {
      const months = Number(body?.months);
      if (!Number.isInteger(months) || !ALLOWED_MONTHS.has(months)) {
        return NextResponse.json(
          { success: false, message: "Select 1, 3, 6 or 12 months." },
          { status: 400 },
        );
      }
      const now = new Date();
      const existing = user.brandingManualExpiresAt ? new Date(user.brandingManualExpiresAt) : null;
      const base =
        user.brandingManualEnabled && existing && existing.getTime() > now.getTime() ? existing : now;
      const expiresAt = addCalendarMonths(base, months);
      user.brandingManualEnabled = true;
      user.brandingManualExpiresAt = expiresAt;
      user.brandingManualGrantedAt = now;
      user.brandingManualGrantedBy = authorization.admin?.email || "Administrator";
      // Granting also clears an earlier "turned off" switch so the grant takes effect.
      user.brandingDisabledByAdmin = false;
      user.brandingDisabledAt = null;
      user.brandingDisabledBy = "";
      await user.save();
      return NextResponse.json(
        {
          success: true,
          message: `Branding access granted until ${expiresAt.toISOString()}. No payment or subscription record was created.`,
        },
        { headers: { "Cache-Control": "no-store, max-age=0" } },
      );
    }

    if (action === "disable") {
      user.brandingDisabledByAdmin = true;
      user.brandingDisabledAt = new Date();
      user.brandingDisabledBy = authorization.admin?.email || "Administrator";
      await user.save();
      return NextResponse.json(
        {
          success: true,
          message: "Branding has been turned off for this user. Payment records and the saved brand were not changed.",
        },
        { headers: { "Cache-Control": "no-store, max-age=0" } },
      );
    }

    user.brandingDisabledByAdmin = false;
    user.brandingDisabledAt = null;
    user.brandingDisabledBy = "";
    await user.save();
    return NextResponse.json(
      { success: true, message: "Branding has been turned on again for this user." },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (error) {
    console.error("Admin branding switch error:", error);
    return NextResponse.json(
      { success: false, message: "Could not update branding access." },
      { status: 500 },
    );
  }
}
