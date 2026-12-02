import { NextResponse } from "next/server";
import UserBrandRateLimit from "@/models/UserBrandRateLimit";

/**
 * Branding Unlock customers should be able to configure their brand without
 * hitting a tiny testing-oriented quota. These are generous abuse-prevention
 * ceilings, not ordinary usage targets.
 */
export const BRAND_LOGO_UPLOAD_LIMIT = 60;
export const BRAND_PROFILE_SAVE_LIMIT = 180;
export const BRAND_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

export type BrandRateLimitResult =
  | { status: "allowed" }
  | { status: "limited"; retryAfterSeconds: number }
  | { status: "unavailable" };

/**
 * Atomically consumes one slot in a rolling fixed window. Invalid submissions
 * should be rejected by the route before calling this function. An expired
 * counter is reset in place, so a delayed MongoDB TTL cleanup cannot keep a
 * customer blocked.
 */
export async function consumeBrandRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<BrandRateLimitResult> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + windowMs);
  const updatePipeline = [
    {
      $set: {
        count: {
          $cond: [
            { $gt: ["$expiresAt", now] },
            { $add: [{ $ifNull: ["$count", 0] }, 1] },
            1,
          ],
        },
        expiresAt: {
          $cond: [{ $gt: ["$expiresAt", now] }, "$expiresAt", expiresAt],
        },
      },
    },
  ] as any;

  try {
    let row: { count?: number; expiresAt?: Date } | null = null;
    try {
      row = await UserBrandRateLimit.findOneAndUpdate(
        { key },
        updatePipeline,
        { upsert: true, new: true, setDefaultsOnInsert: true, updatePipeline: true },
      ).lean<{ count?: number; expiresAt?: Date }>();
    } catch (error) {
      // Two first-time requests can race to create the same unique key. The
      // winner has created the row, so increment that row without upserting.
      if ((error as any)?.code !== 11000) throw error;
      row = await UserBrandRateLimit.findOneAndUpdate(
        { key },
        updatePipeline,
        { upsert: false, new: true, updatePipeline: true },
      ).lean<{ count?: number; expiresAt?: Date }>();

      // The TTL monitor may have removed the row between the duplicate-key
      // error and the retry. Try creating a fresh counter once in that case.
      if (!row) {
        row = await UserBrandRateLimit.findOneAndUpdate(
          { key },
          updatePipeline,
          { upsert: true, new: true, setDefaultsOnInsert: true, updatePipeline: true },
        ).lean<{ count?: number; expiresAt?: Date }>();
      }
    }

    if (!row) throw new Error("Brand rate-limit counter could not be created or updated.");

    const count = Number(row.count || 0);
    if (count <= limit) return { status: "allowed" };

    const storedExpiry = row.expiresAt instanceof Date ? row.expiresAt.getTime() : NaN;
    const retryAfterSeconds = Number.isFinite(storedExpiry)
      ? Math.max(1, Math.ceil((storedExpiry - now.getTime()) / 1000))
      : Math.max(1, Math.ceil(windowMs / 1000));

    return { status: "limited", retryAfterSeconds };
  } catch (error) {
    // Do not misreport a database failure as a customer rate-limit violation.
    console.error("[brand-rate-limit] could not enforce limit:", error);
    return { status: "unavailable" };
  }
}

export function brandRateLimitResponse(retryAfterSeconds: number) {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  return NextResponse.json(
    {
      success: false,
      code: "BRAND_RATE_LIMITED",
      message: `নিরাপত্তার জন্য সাময়িক সীমা পূর্ণ হয়েছে। আর প্রায় ${minutes.toLocaleString("bn-BD")} মিনিট পরে আবার চেষ্টা করুন।`,
    },
    {
      status: 429,
      headers: {
        "Cache-Control": "no-store, max-age=0",
        "Retry-After": String(Math.max(1, retryAfterSeconds)),
      },
    },
  );
}

export function brandRateLimitUnavailableResponse() {
  return NextResponse.json(
    {
      success: false,
      code: "BRAND_RATE_LIMIT_CHECK_FAILED",
      message: "সার্ভারের নিরাপত্তা যাচাই সাময়িকভাবে করা যাচ্ছে না। একটু পরে আবার চেষ্টা করুন। আপনার তথ্য এখনো সেভ হয়নি।",
    },
    {
      status: 503,
      headers: { "Cache-Control": "no-store, max-age=0" },
    },
  );
}

export function requestIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (forwarded || request.headers.get("x-real-ip") || "").slice(0, 64);
}
