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
import {
  dashboardSettingsFromDoc,
  dashboardValuesToDoc,
  validateUserDashboardBannerSettings,
} from "@/app/_lib/userBrandDashboard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

/** Saves only the signed-in user's dashboard banner text, colour, button and layout settings. */
export async function PUT(request: Request) {
  const guard = await requireBrandingUnlocked(request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const validation = validateUserDashboardBannerSettings(body);
  if (!validation.ok) {
    return NextResponse.json({ success: false, message: validation.message }, { status: 400, headers: NO_STORE });
  }

  const values = dashboardValuesToDoc(validation.values);

  // Only valid submissions use up quota (invalid ones were already rejected above).
  await connectDB();
  const rateLimit = await consumeBrandRateLimit(
    `user:${guard.userId}:brand-dashboard:v1`,
    BRAND_PROFILE_SAVE_LIMIT,
    BRAND_RATE_LIMIT_WINDOW_MS,
  );
  if (rateLimit.status === "limited") return brandRateLimitResponse(rateLimit.retryAfterSeconds);
  if (rateLimit.status === "unavailable") return brandRateLimitUnavailableResponse();

  try {
    await connectDB();
    const saved = await UserBrand.findOneAndUpdate(
      { userId: guard.userId },
      { $set: values },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
    ).lean();

    return NextResponse.json(
      {
        success: true,
        message: "ড্যাশবোর্ড ব্যানারের সেটিংস সেভ হয়েছে।",
        dashboardSettings: dashboardSettingsFromDoc(saved),
      },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("[user-brand-dashboard-settings] save failed:", error);
    return NextResponse.json(
      { success: false, message: "ড্যাশবোর্ড ব্যানারের সেটিংস সেভ করা যায়নি। আবার চেষ্টা করুন।" },
      { status: 500, headers: NO_STORE },
    );
  }
}
