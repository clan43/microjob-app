import mongoose from "mongoose";
import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { connectDB } from "@/lib/db";
import UserBrand from "@/models/UserBrand";
import { requireToolAccess } from "@/app/api/_lib/requireActiveSubscription";
import { requireBrandingUnlocked } from "@/app/api/_lib/brandingAccess";
import {
  BRAND_LOGO_UPLOAD_LIMIT,
  BRAND_RATE_LIMIT_WINDOW_MS,
  brandRateLimitResponse,
  brandRateLimitUnavailableResponse,
  consumeBrandRateLimit,
} from "@/app/api/_lib/brandSecurity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB
const MIN_FILE_SIZE = 100;

type LogoKind = "png" | "jpg" | "webp";

/**
 * Decide the real image type from the file's own bytes, not from the
 * browser-supplied MIME type. Only PNG, JPG and WEBP are accepted; SVG, GIF and
 * anything else are rejected.
 */
function sniffLogoKind(buffer: Buffer): LogoKind | null {
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "jpg";
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) return "webp";
  return null;
}

function configureCloudinary() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME || process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "";
  const apiKey = process.env.CLOUDINARY_API_KEY || "";
  const apiSecret = process.env.CLOUDINARY_API_SECRET || "";
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Cloudinary is not configured on the server.");
  }
  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
}

const publicIdFor = (userId: string, uploadId: string) => `sohozkaj/brand-logos/${userId}/${uploadId}`;

function uploadLogo(buffer: Buffer, userId: string, uploadId: string): Promise<UploadApiResponse> {
  return new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(
        {
          public_id: publicIdFor(userId, uploadId),
          resource_type: "image",
          overwrite: true,
          invalidate: true,
          use_filename: false,
          unique_filename: false,
          allowed_formats: ["png", "jpg", "webp"],
          // Keep stored logos a sensible size (never enlarges smaller ones).
          transformation: [{ width: 800, height: 800, crop: "limit" }],
        },
        (error, result) => {
          if (error || !result) {
            reject(error || new Error("Cloudinary upload failed."));
            return;
          }
          resolve(result);
        },
      )
      .end(buffer);
  });
}

/** Upload or replace the user's own brand logo. Requires an active Branding Unlock. */
export async function POST(request: Request) {
  const guard = await requireBrandingUnlocked(request);
  if (!guard.ok) return guard.response;

  let uploadedPublicId = "";
  let brandRecordSaved = false;

  try {
    // Validate the complete upload before consuming a quota slot. Invalid files,
    // wrong MIME signatures, and oversized files do not penalize the customer.
    const formData = await request.formData().catch(() => null);
    const file = formData?.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, message: "একটি লোগো ছবি বেছে নিন।" }, { status: 400, headers: NO_STORE });
    }
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ success: false, message: "লোগো ২ MB বা তার চেয়ে ছোট হতে হবে।" }, { status: 400, headers: NO_STORE });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.length < MIN_FILE_SIZE) {
      return NextResponse.json({ success: false, message: "নির্বাচিত ছবিটি খালি বা নষ্ট।" }, { status: 400, headers: NO_STORE });
    }
    if (buffer.length > MAX_FILE_SIZE) {
      return NextResponse.json({ success: false, message: "লোগো ২ MB বা তার চেয়ে ছোট হতে হবে।" }, { status: 400, headers: NO_STORE });
    }
    if (!sniffLogoKind(buffer)) {
      return NextResponse.json(
        { success: false, message: "শুধু PNG, JPG বা WEBP লোগো দেওয়া যাবে। SVG ও GIF গ্রহণযোগ্য নয়।" },
        { status: 400, headers: NO_STORE },
      );
    }

    configureCloudinary();
    await connectDB();

    // A fresh v2 key immediately releases customers blocked under the previous
    // 6/hour rule. Sixty uploads/hour is retained as a generous abuse ceiling.
    const rateLimit = await consumeBrandRateLimit(
      `user:${guard.userId}:brand-logo:v2`,
      BRAND_LOGO_UPLOAD_LIMIT,
      BRAND_RATE_LIMIT_WINDOW_MS,
    );
    if (rateLimit.status === "limited") return brandRateLimitResponse(rateLimit.retryAfterSeconds);
    if (rateLimit.status === "unavailable") return brandRateLimitUnavailableResponse();

    const uploadId = `${Date.now().toString(36)}-${randomUUID().replace(/-/g, "").slice(0, 12)}`;
    const result = await uploadLogo(buffer, guard.userId, uploadId);
    if (!result.secure_url || !result.public_id) {
      throw new Error("Cloudinary did not return the logo details.");
    }
    uploadedPublicId = result.public_id;

    const previous = await UserBrand.findOne({ userId: guard.userId })
      .select("logoPublicId")
      .lean<{ logoPublicId?: string }>();

    const saved = await UserBrand.findOneAndUpdate(
      { userId: guard.userId },
      {
        $set: {
          logoUrl: result.secure_url,
          logoPublicId: result.public_id,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
    ).lean();
    if (!saved) throw new Error("The uploaded logo could not be saved to the brand record.");
    brandRecordSaved = true;

    // Delete the logo this upload replaced.
    if (previous?.logoPublicId && previous.logoPublicId.startsWith(`sohozkaj/brand-logos/${guard.userId}/`)) {
      try { await cloudinary.uploader.destroy(previous.logoPublicId, { resource_type: "image", invalidate: true }); }
      catch (cleanupError) { console.error("[user-brand] old logo cleanup failed:", cleanupError); }
    }

    return NextResponse.json(
      { success: true, message: "লোগো আপলোড হয়েছে।", logoUrl: result.secure_url },
      { headers: NO_STORE },
    );
  } catch (error) {
    // If Cloudinary accepted the file but the database did not, remove the
    // orphaned asset. Never remove an image after its brand record was saved.
    if (uploadedPublicId && !brandRecordSaved) {
      try {
        await cloudinary.uploader.destroy(uploadedPublicId, { resource_type: "image", invalidate: true });
      } catch (cleanupError) {
        console.error("[user-brand] failed to clean up an unreferenced logo:", cleanupError);
      }
    }
    console.error("[user-brand] logo upload failed:", error);
    return NextResponse.json(
      { success: false, message: "লোগো আপলোড করা যায়নি। আবার চেষ্টা করুন।" },
      { status: 500, headers: NO_STORE },
    );
  }
}

/**
 * Remove the user's own logo. Needs only a valid login (not an active package),
 * so a user can always delete their own uploaded file even after expiry.
 */
export async function DELETE(request: Request) {
  const toolAccess = await requireToolAccess(request);
  if (!toolAccess.ok) return toolAccess.response;

  // The built-in env admin has no brand record.
  if (!mongoose.isValidObjectId(toolAccess.userId)) {
    return NextResponse.json({ success: true, message: "কোনো লোগো সেভ করা নেই।" }, { headers: NO_STORE });
  }

  try {
    await connectDB();
    const brand = await UserBrand.findOne({ userId: toolAccess.userId })
      .select("logoPublicId logoUrl")
      .lean<{ logoPublicId?: string; logoUrl?: string }>();
    if (!brand || (!brand.logoUrl && !brand.logoPublicId)) {
      return NextResponse.json({ success: true, message: "কোনো লোগো সেভ করা নেই।" }, { headers: NO_STORE });
    }

    // Only ever delete this user's own file.
    try {
      configureCloudinary();
      if (brand.logoPublicId?.startsWith(`sohozkaj/brand-logos/${toolAccess.userId}/`)) {
        await cloudinary.uploader.destroy(brand.logoPublicId, { resource_type: "image", invalidate: true });
      }
    } catch (cloudinaryError) {
      console.error("[user-brand] Cloudinary logo delete failed:", cloudinaryError);
    }

    await UserBrand.updateOne(
      { userId: toolAccess.userId },
      { $set: { logoUrl: "", logoPublicId: "" } },
    );

    return NextResponse.json({ success: true, message: "লোগো মুছে ফেলা হয়েছে।" }, { headers: NO_STORE });
  } catch (error) {
    console.error("[user-brand] logo delete failed:", error);
    return NextResponse.json(
      { success: false, message: "লোগো মুছে ফেলা যায়নি। আবার চেষ্টা করুন।" },
      { status: 500, headers: NO_STORE },
    );
  }
}
