import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { v2 as cloudinary } from "cloudinary";
import { connectDB } from "@/lib/db";
import UserBrand from "@/models/UserBrand";
import UserBrandReviewLog from "@/models/UserBrandReviewLog";
import { getRestrictedBrandNameReason } from "@/app/api/_lib/userBrand";
import { requireAdmin } from "@/app/api/admin/_lib/adminAuth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = { params: Promise<{ userId: string }> };

/** Approve or reject the user's requested public-facing brand name and/or logo. */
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
    const target = body?.target;
    const note = typeof body?.note === "string" ? body.note.replace(/[<>\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 300) : "";
    if ((action !== "approve" && action !== "reject") || (target !== "name" && target !== "logo" && target !== "all")) {
      return NextResponse.json({ success: false, message: "Choose approve/reject and name/logo/all." }, { status: 400 });
    }
    if (action === "reject" && !note) {
      return NextResponse.json({ success: false, message: "রিজেক্ট করার কারণ লিখুন।" }, { status: 400 });
    }

    await connectDB();
    const brand = await UserBrand.findOne({ userId });
    if (!brand) return NextResponse.json({ success: false, message: "Brand submission not found." }, { status: 404 });

    const targets: Array<"name" | "logo"> = target === "all" ? ["name", "logo"] : [target];
    const changes: Array<{ field: "name" | "logo"; action: "name_approved" | "name_rejected" | "logo_approved" | "logo_rejected" }> = [];
    const now = new Date();
    const reviewer = authorization.admin?.email || authorization.admin?.fullName || "Administrator";
    let previousApprovedLogoPublicId = "";

    for (const field of targets) {
      if (field === "name") {
        if (brand.brandNameReviewStatus !== "pending") continue;
        if (action === "approve") {
          if (!brand.brandName) return NextResponse.json({ success: false, message: "অনুমোদনের জন্য ব্র্যান্ডের নাম নেই।" }, { status: 400 });
          const restrictedReason = getRestrictedBrandNameReason(String(brand.brandName));
          if (restrictedReason) return NextResponse.json({ success: false, message: restrictedReason }, { status: 400 });
          brand.approvedBrandName = brand.brandName;
          brand.brandNameReviewStatus = "approved";
          brand.brandNameReviewNote = "";
          brand.brandNameReviewedAt = now;
          brand.brandNameReviewedBy = reviewer;
          changes.push({ field, action: "name_approved" });
        } else {
          brand.brandNameReviewStatus = "rejected";
          brand.brandNameReviewNote = note;
          brand.brandNameReviewedAt = now;
          brand.brandNameReviewedBy = reviewer;
          changes.push({ field, action: "name_rejected" });
        }
      } else {
        if (brand.logoReviewStatus !== "pending") continue;
        if (action === "approve") {
          if (!brand.logoUrl || !brand.logoPublicId) return NextResponse.json({ success: false, message: "অনুমোদনের জন্য লোগো নেই।" }, { status: 400 });
          previousApprovedLogoPublicId = String(brand.approvedLogoPublicId || "");
          brand.approvedLogoUrl = brand.logoUrl;
          brand.approvedLogoPublicId = brand.logoPublicId;
          brand.logoReviewStatus = "approved";
          brand.logoReviewNote = "";
          brand.logoReviewedAt = now;
          brand.logoReviewedBy = reviewer;
          changes.push({ field, action: "logo_approved" });
        } else {
          brand.logoReviewStatus = "rejected";
          brand.logoReviewNote = note;
          brand.logoReviewedAt = now;
          brand.logoReviewedBy = reviewer;
          changes.push({ field, action: "logo_rejected" });
        }
      }
    }

    if (!changes.length) {
      return NextResponse.json({ success: false, message: "এই তথ্যের কোনো pending review নেই।" }, { status: 409 });
    }

    // Persist the approval decision first. The activity log is supplementary:
    // if logging is temporarily unavailable, do not report a failed review after
    // the brand record has already changed (that would invite a duplicate retry).
    await brand.save();
    try {
      await UserBrandReviewLog.insertMany(changes.map((change) => ({
        userId,
        adminId: authorization.admin?.id || "",
        adminEmail: authorization.admin?.email || "",
        action: change.action,
        brandName: String(brand.brandName || "").slice(0, 60),
        note: action === "reject" ? note : "",
      })));
    } catch (logError) {
      console.error("[admin-brand-review] activity log failed after review was saved:", logError);
    }

    // Remove the old approved logo only after the replacement is safely approved and saved.
    if (previousApprovedLogoPublicId && previousApprovedLogoPublicId !== brand.approvedLogoPublicId && previousApprovedLogoPublicId.startsWith(`sohozkaj/brand-logos/${userId}/`)) {
      const cloudName = process.env.CLOUDINARY_CLOUD_NAME || process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "";
      const apiKey = process.env.CLOUDINARY_API_KEY || "";
      const apiSecret = process.env.CLOUDINARY_API_SECRET || "";
      if (cloudName && apiKey && apiSecret) {
        cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
        await cloudinary.uploader.destroy(previousApprovedLogoPublicId, { resource_type: "image", invalidate: true }).catch((error) => {
          console.error("[admin-brand-review] old approved logo cleanup failed:", error);
        });
      }
    }

    return NextResponse.json(
      {
        success: true,
        message: action === "approve" ? "ব্র্যান্ডের তথ্য অনুমোদিত হয়েছে।" : "ব্র্যান্ডের তথ্য রিজেক্ট করা হয়েছে।",
        approval: {
          brandNameStatus: brand.brandNameReviewStatus,
          logoStatus: brand.logoReviewStatus,
          brandName: brand.approvedBrandName || "",
          hasApprovedLogo: Boolean(brand.approvedLogoUrl),
        },
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (error) {
    console.error("[admin-brand-review] PATCH failed:", error);
    return NextResponse.json({ success: false, message: "ব্র্যান্ড রিভিউ সেভ করা যায়নি।" }, { status: 500 });
  }
}
