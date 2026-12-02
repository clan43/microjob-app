import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import UserBrand from "@/models/UserBrand";
import UserBrandReviewLog from "@/models/UserBrandReviewLog";
import { requireAdmin } from "@/app/api/admin/_lib/adminAuth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** Pending user brand submissions. Draft logos/names are visible only to admins and their owner. */
export async function GET(request: Request) {
  const authorization = await requireAdmin(request);
  if (authorization.response) return authorization.response;

  try {
    await connectDB();
    const url = new URL(request.url);
    const view = url.searchParams.get("view") || "submissions";

    if (view === "logs") {
      const logRows = await UserBrandReviewLog.find({})
        .sort({ createdAt: -1 })
        .limit(100)
        .populate("userId", "fullName email")
        .lean<any[]>();
      const logs = logRows.map((row) => ({
        id: String(row._id),
        user: row.userId && typeof row.userId === "object"
          ? { id: String(row.userId._id), fullName: String(row.userId.fullName || ""), email: String(row.userId.email || "") }
          : { id: String(row.userId || ""), fullName: "অ্যাকাউন্ট পাওয়া যায়নি", email: "" },
        action: String(row.action || ""),
        brandName: String(row.brandName || ""),
        note: String(row.note || ""),
        adminEmail: String(row.adminEmail || ""),
        ipAddress: String(row.ipAddress || ""),
        createdAt: row.createdAt || null,
      }));
      return NextResponse.json({ success: true, logs }, { headers: { "Cache-Control": "no-store, max-age=0" } });
    }
    if (view !== "submissions") {
      return NextResponse.json({ success: false, message: "Invalid review view." }, { status: 400 });
    }

    const status = url.searchParams.get("status") || "pending";
    const filter: Record<string, unknown> = {};
    if (status === "pending") {
      filter.$or = [{ brandNameReviewStatus: "pending" }, { logoReviewStatus: "pending" }];
    } else if (status === "rejected") {
      filter.$or = [{ brandNameReviewStatus: "rejected" }, { logoReviewStatus: "rejected" }];
    } else if (status === "approved") {
      filter.$or = [{ brandNameReviewStatus: "approved" }, { logoReviewStatus: "approved" }];
    } else if (status !== "all") {
      return NextResponse.json({ success: false, message: "Invalid review filter." }, { status: 400 });
    }

    const rows = await UserBrand.find(filter)
      .sort({ updatedAt: -1 })
      .limit(100)
      .populate("userId", "fullName email phoneNumber")
      .lean<any[]>();

    const brands = rows
      .filter((row) => row.userId && typeof row.userId === "object")
      .map((row) => ({
        user: {
          id: String(row.userId._id),
          fullName: String(row.userId.fullName || ""),
          email: String(row.userId.email || ""),
          phoneNumber: String(row.userId.phoneNumber || ""),
        },
        brandName: String(row.brandName || ""),
        logoUrl: String(row.logoUrl || ""),
        approvedBrandName: String(row.approvedBrandName || ""),
        hasApprovedLogo: Boolean(row.approvedLogoUrl),
        nameStatus: row.brandNameReviewStatus || "not_submitted",
        logoStatus: row.logoReviewStatus || "not_submitted",
        nameNote: String(row.brandNameReviewNote || ""),
        logoNote: String(row.logoReviewNote || ""),
        nameSubmittedAt: row.brandNameSubmittedAt || null,
        logoSubmittedAt: row.logoSubmittedAt || null,
        updatedAt: row.updatedAt || null,
      }));

    return NextResponse.json(
      { success: true, brands },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (error) {
    console.error("[admin-brand-review] GET failed:", error);
    return NextResponse.json({ success: false, message: "ব্র্যান্ড রিভিউ তালিকা লোড করা যায়নি।" }, { status: 500 });
  }
}
