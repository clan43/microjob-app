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
export const revalidate = 0;

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const MAX_FILE_SIZE = 4 * 1024 * 1024;
const MIN_FILE_SIZE = 100;
type ImageKind = "png" | "jpg" | "webp";

function sniffImageKind(buffer: Buffer): ImageKind | null {
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "jpg";
  if (buffer.length >= 12 && buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP") return "webp";
  return null;
}

function configureCloudinary() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME || process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "";
  const apiKey = process.env.CLOUDINARY_API_KEY || "";
  const apiSecret = process.env.CLOUDINARY_API_SECRET || "";
  if (!cloudName || !apiKey || !apiSecret) throw new Error("Cloudinary is not configured on the server.");
  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
}

/** Serve a lighter copy (best format + auto quality) so the dashboard loads fast. */
function optimizedUrl(url: string): string {
  return url.includes("/upload/") && !url.includes("/upload/f_auto")
    ? url.replace("/upload/", "/upload/f_auto,q_auto/")
    : url;
}

const folderFor = (userId: string) => `sohozkaj/brand-dashboard/${userId}/`;
const publicIdFor = (userId: string, uploadId: string) => `${folderFor(userId)}${uploadId}`;

function uploadDashboardImage(buffer: Buffer, userId: string, uploadId: string): Promise<UploadApiResponse> {
  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      {
        public_id: publicIdFor(userId, uploadId),
        resource_type: "image",
        overwrite: true,
        invalidate: true,
        use_filename: false,
        unique_filename: false,
        allowed_formats: ["png", "jpg", "webp"],
        transformation: [{ width: 2400, height: 1400, crop: "limit" }],
      },
      (error, result) => {
        if (error || !result) reject(error || new Error("Cloudinary upload failed."));
        else resolve(result);
      },
    ).end(buffer);
  });
}

/** Upload or replace the user's own dashboard banner image. */
export async function POST(request: Request) {
  const guard = await requireBrandingUnlocked(request);
  if (!guard.ok) return guard.response;

  let uploadedPublicId = "";
  let recordSaved = false;
  try {
    const formData = await request.formData().catch(() => null);
    const file = formData?.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, message: "একটি ব্যানার ছবি বেছে নিন।" }, { status: 400, headers: NO_STORE });
    }
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ success: false, message: "ব্যানার ছবি ৪ MB বা তার চেয়ে ছোট হতে হবে।" }, { status: 400, headers: NO_STORE });
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.length < MIN_FILE_SIZE || buffer.length > MAX_FILE_SIZE || !sniffImageKind(buffer)) {
      return NextResponse.json(
        { success: false, message: "শুধু PNG, JPG বা WEBP ছবি দিন (সর্বোচ্চ ৪ MB)।" },
        { status: 400, headers: NO_STORE },
      );
    }

    configureCloudinary();
    await connectDB();
    const limit = await consumeBrandRateLimit(
      `user:${guard.userId}:brand-dashboard-image:v1`,
      BRAND_LOGO_UPLOAD_LIMIT,
      BRAND_RATE_LIMIT_WINDOW_MS,
    );
    if (limit.status === "limited") return brandRateLimitResponse(limit.retryAfterSeconds);
    if (limit.status === "unavailable") return brandRateLimitUnavailableResponse();

    const uploadId = `${Date.now().toString(36)}-${randomUUID().replace(/-/g, "").slice(0, 12)}`;
    const result = await uploadDashboardImage(buffer, guard.userId, uploadId);
    if (!result.secure_url || !result.public_id) throw new Error("Cloudinary did not return image details.");
    uploadedPublicId = result.public_id;
    const bannerUrl = optimizedUrl(result.secure_url);

    const previous = await UserBrand.findOne({ userId: guard.userId })
      .select("dashboardBannerImagePublicId")
      .lean<{ dashboardBannerImagePublicId?: string }>();
    const saved = await UserBrand.findOneAndUpdate(
      { userId: guard.userId },
      { $set: { dashboardBannerImageUrl: bannerUrl, dashboardBannerImagePublicId: result.public_id } },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
    ).lean();
    if (!saved) throw new Error("The dashboard banner image could not be saved.");
    recordSaved = true;

    if (previous?.dashboardBannerImagePublicId?.startsWith(folderFor(guard.userId))) {
      try { await cloudinary.uploader.destroy(previous.dashboardBannerImagePublicId, { resource_type: "image", invalidate: true }); }
      catch (cleanupError) { console.error("[user-brand-dashboard-image] old image cleanup failed:", cleanupError); }
    }

    return NextResponse.json(
      { success: true, message: "ড্যাশবোর্ড ব্যানার ছবি আপলোড হয়েছে।", bannerImageUrl: bannerUrl },
      { headers: NO_STORE },
    );
  } catch (error) {
    if (uploadedPublicId && !recordSaved) {
      try { await cloudinary.uploader.destroy(uploadedPublicId, { resource_type: "image", invalidate: true }); }
      catch (cleanupError) { console.error("[user-brand-dashboard-image] orphan cleanup failed:", cleanupError); }
    }
    console.error("[user-brand-dashboard-image] upload failed:", error);
    return NextResponse.json(
      { success: false, message: "ব্যানার ছবি আপলোড করা যায়নি। আবার চেষ্টা করুন।" },
      { status: 500, headers: NO_STORE },
    );
  }
}

/** Remove only this account's banner image; deletion remains available after expiry. */
export async function DELETE(request: Request) {
  const toolAccess = await requireToolAccess(request);
  if (!toolAccess.ok) return toolAccess.response;
  if (!mongoose.isValidObjectId(toolAccess.userId)) {
    return NextResponse.json({ success: true, message: "কোনো ব্যানার ছবি সেভ করা নেই।" }, { headers: NO_STORE });
  }

  try {
    await connectDB();
    const brand = await UserBrand.findOne({ userId: toolAccess.userId })
      .select("dashboardBannerImagePublicId dashboardBannerImageUrl")
      .lean<{ dashboardBannerImagePublicId?: string; dashboardBannerImageUrl?: string }>();
    if (!brand || (!brand.dashboardBannerImageUrl && !brand.dashboardBannerImagePublicId)) {
      return NextResponse.json({ success: true, message: "কোনো ব্যানার ছবি সেভ করা নেই।" }, { headers: NO_STORE });
    }

    try {
      configureCloudinary();
      if (brand.dashboardBannerImagePublicId?.startsWith(folderFor(toolAccess.userId))) {
        await cloudinary.uploader.destroy(brand.dashboardBannerImagePublicId, { resource_type: "image", invalidate: true });
      }
    } catch (cloudinaryError) {
      console.error("[user-brand-dashboard-image] Cloudinary delete failed:", cloudinaryError);
    }

    await UserBrand.updateOne(
      { userId: toolAccess.userId },
      { $set: { dashboardBannerImageUrl: "", dashboardBannerImagePublicId: "" } },
    );
    return NextResponse.json({ success: true, message: "ব্যানার ছবি মুছে ফেলা হয়েছে।" }, { headers: NO_STORE });
  } catch (error) {
    console.error("[user-brand-dashboard-image] delete failed:", error);
    return NextResponse.json(
      { success: false, message: "ব্যানার ছবি মুছে ফেলা যায়নি। আবার চেষ্টা করুন।" },
      { status: 500, headers: NO_STORE },
    );
  }
}
