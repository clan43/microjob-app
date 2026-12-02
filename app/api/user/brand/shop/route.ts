import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import UserBrand from "@/models/UserBrand";
import { requireToolAccess } from "@/app/api/_lib/requireActiveSubscription";
import { getBrandingAccess, requireBrandingUnlocked } from "@/app/api/_lib/brandingAccess";
import { getRestrictedBrandNameReason } from "@/app/api/_lib/userBrand";
import { normalizeShop, validateShopInput } from "@/app/_lib/userBrandShop";
import { reserveShopSlug, SHOP_SLUG_CLAIMS_MAX } from "@/app/api/_lib/shopSlugClaim";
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

/** The user's own public shop page settings. Saved data is returned even when the package has expired. */
export async function GET(request: Request) {
  const toolAccess = await requireToolAccess(request);
  if (!toolAccess.ok) return toolAccess.response;
  try {
    await connectDB();
    const [access, saved] = await Promise.all([
      getBrandingAccess(toolAccess.userId),
      UserBrand.findOne({ userId: toolAccess.userId }).lean(),
    ]);
    return NextResponse.json(
      {
        success: true,
        unlocked: access.unlocked,
        shop: normalizeShop(saved),
        hasBrandName: Boolean((saved as any)?.brandName?.trim?.()),
        disabledByAdmin: (saved as any)?.shopDisabledByAdmin === true,
      },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("[user-brand-shop] GET failed:", error);
    return NextResponse.json({ success: false, message: "পাবলিক পেজের তথ্য লোড করা যায়নি।" }, { status: 500, headers: NO_STORE });
  }
}

/** Saves the whole public-page form at once. Branding Unlock is checked on the server every time. */
export async function PUT(request: Request) {
  const guard = await requireBrandingUnlocked(request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const validation = validateShopInput(body);
  if (!validation.ok) {
    return NextResponse.json(
      { success: false, message: "কিছু তথ্য ঠিক নয়। চিহ্নিত ঘরগুলো ঠিক করুন।", errors: validation.errors },
      { status: 400, headers: NO_STORE },
    );
  }
  const values = validation.values;

  if (values.slug) {
    const restricted = getRestrictedBrandNameReason(values.slug);
    if (restricted) {
      return NextResponse.json(
        { success: false, message: restricted, errors: { slug: restricted } },
        { status: 400, headers: NO_STORE },
      );
    }
  }

  try {
    await connectDB();

    if (values.enabled) {
      const existing = await UserBrand.findOne({ userId: guard.userId })
        .select("brandName shopDisabledByAdmin")
        .lean<{ brandName?: string; shopDisabledByAdmin?: boolean }>();
      if (existing?.shopDisabledByAdmin === true) {
        return NextResponse.json(
          { success: false, code: "SHOP_DISABLED_BY_ADMIN", message: "আপনার পাবলিক পেজটি অ্যাডমিন বন্ধ রেখেছেন। আবার চালু করতে সাপোর্টে যোগাযোগ করুন।" },
          { status: 403, headers: NO_STORE },
        );
      }
      if (!existing?.brandName?.trim()) {
        return NextResponse.json(
          { success: false, code: "BRAND_NAME_REQUIRED", message: "পাবলিক পেজ চালু করার আগে উপরে আপনার ব্র্যান্ডের নাম সেভ করুন।" },
          { status: 400, headers: NO_STORE },
        );
      }
    }

    const rateLimit = await consumeBrandRateLimit(
      `user:${guard.userId}:brand-shop:v1`,
      BRAND_PROFILE_SAVE_LIMIT,
      BRAND_RATE_LIMIT_WINDOW_MS,
    );
    if (rateLimit.status === "limited") return brandRateLimitResponse(rateLimit.retryAfterSeconds);
    if (rateLimit.status === "unavailable") return brandRateLimitUnavailableResponse();

    const reservation = await reserveShopSlug(String(guard.userId), values.slug, values.enabled);
    if (reservation === "taken") {
      return NextResponse.json(
        { success: false, message: "এই লিংকটি আগেই অন্য কেউ নিয়েছে। অন্য একটি লিখুন।", errors: { slug: "এই লিংকটি আগেই নেওয়া হয়েছে।" } },
        { status: 409, headers: NO_STORE },
      );
    }
    if (reservation === "limit") {
      const message = `আপনি সর্বোচ্চ ${SHOP_SLUG_CLAIMS_MAX}টি লিংক ব্যবহার করতে পারবেন। আগে ব্যবহার করা কোনো লিংক দিন।`;
      return NextResponse.json({ success: false, message, errors: { slug: message } }, { status: 400, headers: NO_STORE });
    }

    const update: Record<string, unknown> = {
      $set: {
        shopEnabled: values.enabled,
        shopTheme: values.theme,
        shopColor: values.color,
        shopAbout: values.about,
        shopHours: values.hours,
        shopOpenTime: values.openTime,
        shopCloseTime: values.closeTime,
        shopOffDays: values.offDays,
        shopServices: values.services,
        ...(values.slug ? { shopSlug: values.slug } : {}),
      },
    };
    if (!values.slug) update.$unset = { shopSlug: "" };

    const saved = await UserBrand.findOneAndUpdate({ userId: guard.userId }, update, {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
      runValidators: true,
    }).lean();

    return NextResponse.json(
      { success: true, message: "পাবলিক পেজ সেভ হয়েছে।", shop: normalizeShop(saved) },
      { headers: NO_STORE },
    );
  } catch (error: any) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { success: false, message: "এই লিংকটি আগেই অন্য কেউ নিয়েছে। অন্য একটি লিখুন।", errors: { slug: "এই লিংকটি আগেই নেওয়া হয়েছে।" } },
        { status: 409, headers: NO_STORE },
      );
    }
    console.error("[user-brand-shop] PUT failed:", error);
    return NextResponse.json({ success: false, message: "পাবলিক পেজ সেভ করা যায়নি। আবার চেষ্টা করুন।" }, { status: 500, headers: NO_STORE });
  }
}
