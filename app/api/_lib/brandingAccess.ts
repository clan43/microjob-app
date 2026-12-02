import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import Subscription from "@/models/Subscription";
import User from "@/models/User";
import { requireToolAccess } from "@/app/api/_lib/requireActiveSubscription";

/**
 * "Branding Unlock" access check (server side).
 *
 * A user is branding-unlocked only while they hold a paid, running subscription
 * whose plan carried brandingUnlocked = true when it was bought (the flag is
 * snapshotted on the Subscription record at checkout), OR while an administrator
 * has granted manual Branding access that has not expired. Ordinary plans and the
 * general manual tool access never unlock branding. Banned accounts are locked,
 * and so are accounts where an administrator switched branding off.
 *
 * Expiry never deletes anything: callers simply stop applying the saved brand
 * while this returns unlocked = false.
 */
export type BrandingAccess = {
  unlocked: boolean;
  expiresAt: Date | null;
  planName: string;
};

const LOCKED: BrandingAccess = { unlocked: false, expiresAt: null, planName: "" };

export async function getBrandingAccess(userId: string): Promise<BrandingAccess> {
  if (!mongoose.isValidObjectId(userId)) return LOCKED;

  await connectDB();
  const now = new Date();

  const [subscription, user] = await Promise.all([
    Subscription.findOne({
      userId,
      brandingUnlocked: true,
      paymentStatus: "COMPLETED",
      accessStatus: "ACTIVE",
      expiresAt: { $gt: now },
    })
      .sort({ expiresAt: -1 })
      .select("planName expiresAt")
      .lean<{ planName?: string; expiresAt?: Date }>(),
    User.findById(userId)
      .select("isBanned role brandingDisabledByAdmin brandingManualEnabled brandingManualExpiresAt")
      .lean<{
        isBanned?: boolean;
        role?: string;
        brandingDisabledByAdmin?: boolean;
        brandingManualEnabled?: boolean;
        brandingManualExpiresAt?: Date | null;
      }>(),
  ]);

  if (!user) return LOCKED;
  if (user.isBanned === true && user.role !== "admin") return LOCKED;
  if (user.brandingDisabledByAdmin === true) return LOCKED;

  const manualExpiry =
    user.brandingManualEnabled === true && user.brandingManualExpiresAt
      ? new Date(user.brandingManualExpiresAt)
      : null;
  const manualActive = Boolean(manualExpiry && manualExpiry.getTime() > now.getTime());
  const paidExpiry = subscription?.expiresAt ? new Date(subscription.expiresAt) : null;

  if (!paidExpiry && !manualActive) return LOCKED;

  // When both exist, report whichever runs longer.
  if (manualActive && manualExpiry && (!paidExpiry || manualExpiry.getTime() > paidExpiry.getTime())) {
    return { unlocked: true, expiresAt: manualExpiry, planName: "Branding Unlock (admin access)" };
  }

  return {
    unlocked: true,
    expiresAt: paidExpiry,
    planName: String(subscription?.planName || ""),
  };
}

/** True only when this user currently holds a running branding-unlocked subscription. */
export async function isUserBrandingUnlocked(userId: string): Promise<boolean> {
  return (await getBrandingAccess(userId)).unlocked;
}

export type BrandingGuardResult =
  | { ok: true; userId: string; access: BrandingAccess }
  | { ok: false; response: NextResponse };

/**
 * Guard for API routes that write or apply a user's brand. Verifies the login
 * session first (same checks as paid tools: token, session version, ban), then
 * the branding entitlement. Returns 403 BRANDING_LOCKED when not unlocked.
 */
export async function requireBrandingUnlocked(request: Request): Promise<BrandingGuardResult> {
  const toolAccess = await requireToolAccess(request);
  if (!toolAccess.ok) return toolAccess;

  try {
    const access = await getBrandingAccess(toolAccess.userId);
    if (!access.unlocked) {
      return {
        ok: false,
        response: NextResponse.json(
          {
            success: false,
            code: "BRANDING_LOCKED",
            message: "The Branding Unlock package is required to use this feature.",
          },
          { status: 403 },
        ),
      };
    }
    return { ok: true, userId: toolAccess.userId, access };
  } catch (error) {
    console.error("[branding-access] lookup failed:", error);
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, code: "BRANDING_CHECK_FAILED", message: "Could not verify branding access." },
        { status: 503 },
      ),
    };
  }
}
