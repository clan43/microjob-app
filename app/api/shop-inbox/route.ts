import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import ShopInboxItem from "@/models/ShopInboxItem";
import UserBrand from "@/models/UserBrand";
import { requireToolAccess } from "@/app/api/_lib/requireActiveSubscription";
import { getBrandingAccess } from "@/app/api/_lib/brandingAccess";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The logged-in shop owner's received files (without file contents). */
export async function GET(request: Request) {
  const access = await requireToolAccess(request);
  if (!access.ok) return access.response;
  try {
    await connectDB();
    const [items, brand, branding] = await Promise.all([
      ShopInboxItem.find({ ownerId: access.userId, expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 }).limit(150).lean(),
      UserBrand.findOne({ userId: access.userId }).select("shopSlug shopEnabled brandName logoUrl primaryColor shopDisabledByAdmin").lean<Record<string, any>>(),
      getBrandingAccess(access.userId),
    ]);
    const open = Boolean(branding.unlocked && brand?.shopEnabled && brand?.shopSlug && !brand?.shopDisabledByAdmin && brand?.brandName);
    return NextResponse.json(
      {
        success: true,
        shop: { open, slug: brand?.shopSlug || "", name: brand?.brandName || "", logoUrl: brand?.logoUrl || "", accent: brand?.primaryColor || "" },
        items: items.map((item: any) => ({
          id: String(item._id), batchId: item.batchId, senderName: item.senderName, senderPhone: item.senderPhone,
          note: item.note, fileName: item.fileName, mimeType: item.mimeType, size: item.size, createdAt: item.createdAt,
        })),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (error) {
    console.error("[shop-inbox] list failed:", error);
    return NextResponse.json({ success: false, message: "ফাইলের তালিকা লোড করা যায়নি।" }, { status: 500 });
  }
}
