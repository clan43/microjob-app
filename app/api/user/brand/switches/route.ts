import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import UserBrand from "@/models/UserBrand";
import { requireBrandingUnlocked } from "@/app/api/_lib/brandingAccess";
import {
  BRAND_PROFILE_SAVE_LIMIT,
  BRAND_RATE_LIMIT_WINDOW_MS,
  brandRateLimitResponse,
  brandRateLimitUnavailableResponse,
  consumeBrandRateLimit,
} from "@/app/api/_lib/brandSecurity";
import { serializeSwitches, validateSwitchesInput } from "@/app/api/_lib/userBrand";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

/**
 * Saves the logged-in user's own on/off switches (WhatsApp ball, admin chat ball,
 * footer credit, popups). Only a user whose active subscription has Branding
 * Unlock may change them (verified on the server). Only the switches present in
 * the body change; the user id always comes from the login session, never the body.
 */
export async function PUT(request: Request) {
  const guard = await requireBrandingUnlocked(request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const validation = validateSwitchesInput(body);
  if (!validation.ok) {
    return NextResponse.json({ success: false, message: validation.message }, { status: 400, headers: NO_STORE });
  }

  // Only valid submissions use up quota (invalid ones were already rejected above).
  await connectDB();
  const rateLimit = await consumeBrandRateLimit(
    `user:${guard.userId}:brand-switches:v1`,
    BRAND_PROFILE_SAVE_LIMIT,
    BRAND_RATE_LIMIT_WINDOW_MS,
  );
  if (rateLimit.status === "limited") return brandRateLimitResponse(rateLimit.retryAfterSeconds);
  if (rateLimit.status === "unavailable") return brandRateLimitUnavailableResponse();

  try {
    await connectDB();
    const saved = await UserBrand.findOneAndUpdate(
      { userId: guard.userId },
      { $set: validation.values },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
    ).lean();

    return NextResponse.json(
      { success: true, message: "সুইচ সেভ হয়েছে।", switches: serializeSwitches(saved as any) },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("[user-brand-switches] PUT failed:", error);
    return NextResponse.json(
      { success: false, message: "সুইচ সেভ করা যায়নি। আবার চেষ্টা করুন।" },
      { status: 500, headers: NO_STORE },
    );
  }
}
