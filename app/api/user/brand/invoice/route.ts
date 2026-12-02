import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import UserBrand from "@/models/UserBrand";
import { requireToolAccess } from "@/app/api/_lib/requireActiveSubscription";
import { getBrandingAccess, requireBrandingUnlocked } from "@/app/api/_lib/brandingAccess";
import { normalizeInvoiceSettings, validateInvoiceInput } from "@/app/_lib/userBrandInvoice";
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

/** The logged-in user's own invoice look. Returned even after expiry; `unlocked` says whether it may be applied. */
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
      { success: true, unlocked: access.unlocked, invoice: normalizeInvoiceSettings(saved) },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("[user-brand-invoice] GET failed:", error);
    return NextResponse.json({ success: false, message: "ইনভয়েসের তথ্য লোড করা যায়নি।" }, { status: 500, headers: NO_STORE });
  }
}

export async function PUT(request: Request) {
  const guard = await requireBrandingUnlocked(request);
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => null);
  const validation = validateInvoiceInput(body);
  if (!validation.ok) {
    return NextResponse.json(
      { success: false, message: "কিছু তথ্য ঠিক নয়। চিহ্নিত ঘরগুলো ঠিক করুন।", errors: validation.errors },
      { status: 400, headers: NO_STORE },
    );
  }

  const rateLimit = await consumeBrandRateLimit(
    `user:${guard.userId}:brand-invoice:v1`,
    BRAND_PROFILE_SAVE_LIMIT,
    BRAND_RATE_LIMIT_WINDOW_MS,
  );
  if (rateLimit.status === "limited") return brandRateLimitResponse(rateLimit.retryAfterSeconds);
  if (rateLimit.status === "unavailable") return brandRateLimitUnavailableResponse();

  try {
    await connectDB();
    const { style, paymentInfo, terms, thanks } = validation.values;
    const saved = await UserBrand.findOneAndUpdate(
      { userId: guard.userId },
      { $set: { invoiceStyle: style, invoicePaymentInfo: paymentInfo, invoiceTerms: terms, invoiceThanks: thanks } },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
    ).lean();
    return NextResponse.json(
      { success: true, message: "ইনভয়েসের ডিজাইন সেভ হয়েছে।", invoice: normalizeInvoiceSettings(saved) },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("[user-brand-invoice] PUT failed:", error);
    return NextResponse.json({ success: false, message: "ইনভয়েসের ডিজাইন সেভ করা যায়নি। আবার চেষ্টা করুন।" }, { status: 500, headers: NO_STORE });
  }
}
