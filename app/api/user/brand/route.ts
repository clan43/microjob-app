import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import UserBrand from "@/models/UserBrand";
import { requireToolAccess } from "@/app/api/_lib/requireActiveSubscription";
import { getBrandingAccess, requireBrandingUnlocked } from "@/app/api/_lib/brandingAccess";
import {
  effectiveSwitches,
  serializeBrand,
  serializeSwitches,
  validateBrandInput,
  getRestrictedBrandNameReason,
} from "@/app/api/_lib/userBrand";
import { normalizeUserBrandToolPreferences } from "@/app/_lib/userBrandTools";
import { normalizeUserBrandNavLabels } from "@/app/_lib/userBrandNav";
import { dashboardSettingsFromDoc } from "@/app/_lib/userBrandDashboard";
import {
  BRAND_PROFILE_SAVE_LIMIT,
  BRAND_RATE_LIMIT_WINDOW_MS,
  brandRateLimitResponse,
  brandRateLimitUnavailableResponse,
  consumeBrandRateLimit,
} from "@/app/api/_lib/brandSecurity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

/**
 * Reads the logged-in user's own saved brand plus whether Branding Unlock is
 * currently active. Saved data is returned even after the package expires (it is
 * never deleted); `unlocked` tells callers whether the brand may be applied.
 */
export async function GET(request: Request) {
  const toolAccess = await requireToolAccess(request);
  if (!toolAccess.ok) return toolAccess.response;

  try {
    const access = await getBrandingAccess(toolAccess.userId);
    let saved: any = null;
    if (mongoose.isValidObjectId(toolAccess.userId)) {
      await connectDB();
      saved = await UserBrand.findOne({ userId: toolAccess.userId }).lean();
    }

    return NextResponse.json(
      {
        success: true,
        unlocked: access.unlocked,
        expiresAt: access.expiresAt ? access.expiresAt.toISOString() : null,
        planName: access.planName,
        brand: serializeBrand(saved as any),
        liveBrand: serializeBrand(saved as any),
        // What the user saved, and what the browser may really apply right now
        // (all switches on whenever Branding Unlock is not active).
        switches: serializeSwitches(saved as any),
        effectiveSwitches: effectiveSwitches(access.unlocked, serializeSwitches(saved as any)),
        // Saved values are returned to this account only. The client applies them
        // only when the server confirms Branding Unlock is currently active.
        toolPreferences: normalizeUserBrandToolPreferences((saved as any)?.toolPreferences),
        navLabels: normalizeUserBrandNavLabels((saved as any)?.navLabels),
        dashboardSettings: dashboardSettingsFromDoc(saved),
      },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("[user-brand] GET failed:", error);
    return NextResponse.json(
      { success: false, message: "ব্র্যান্ডের তথ্য লোড করা যায়নি। আবার চেষ্টা করুন।" },
      { status: 500, headers: NO_STORE },
    );
  }
}

/**
 * Saves the user's own brand text fields. Only a user whose active subscription
 * has Branding Unlock may save (verified here on the server). Only the fields
 * present in the body are changed; the logo changes only via /api/user/brand/logo.
 */
export async function PUT(request: Request) {
  const guard = await requireBrandingUnlocked(request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const validation = validateBrandInput(body);
  if (!validation.ok) {
    return NextResponse.json(
      { success: false, message: "কিছু তথ্য ঠিক নয়। চিহ্নিত ঘরগুলো ঠিক করুন।", errors: validation.errors },
      { status: 400, headers: NO_STORE },
    );
  }
  const requestedBrandName = validation.values.brandName;
  if (typeof requestedBrandName === "string") {
    const restrictedReason = getRestrictedBrandNameReason(requestedBrandName);
    if (restrictedReason) {
      return NextResponse.json(
        { success: false, code: "RESTRICTED_BRAND_NAME", message: restrictedReason, errors: { brandName: restrictedReason } },
        { status: 400, headers: NO_STORE },
      );
    }
  }
  if (!Object.keys(validation.values).length) {
    return NextResponse.json(
      { success: false, message: "সেভ করার মতো কোনো তথ্য পাঠানো হয়নি।" },
      { status: 400, headers: NO_STORE },
    );
  }

  // Only valid, non-empty submissions consume quota. The v2 key starts a fresh
  // counter so customers blocked by the old 12/hour limit are not carried over.
  const rateLimit = await consumeBrandRateLimit(
    `user:${guard.userId}:brand-profile:v2`,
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
      {
        success: true,
        message: "ব্র্যান্ডের তথ্য সেভ হয়েছে।",
        brand: serializeBrand(saved as any),
        liveBrand: serializeBrand(saved as any),
        switches: serializeSwitches(saved as any),
      },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("[user-brand] PUT failed:", error);
    return NextResponse.json(
      { success: false, message: "ব্র্যান্ডের তথ্য সেভ করা যায়নি। আবার চেষ্টা করুন।" },
      { status: 500, headers: NO_STORE },
    );
  }
}
