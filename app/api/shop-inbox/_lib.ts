import { connectDB } from "@/lib/db";
import UserBrand from "@/models/UserBrand";
import { getBrandingAccess } from "@/app/api/_lib/brandingAccess";
import { cleanShopSlug } from "@/app/_lib/userBrandShop";
import { findScannerOwner, isScannerCode, STANDARD_SCANNER_NAME } from "./_scanner";

/** The shop that may receive files: same rule as the public page (switched on + Branding Unlock running). */
export async function findReceivingShop(rawSlug: string): Promise<{ ownerId: string; name: string; slug: string } | null> {
  const slug = cleanShopSlug(rawSlug);
  if (!slug || slug.length > 30) return null;
  if (isScannerCode(slug)) {
    const ownerId = await findScannerOwner(slug);
    return ownerId ? { ownerId, name: STANDARD_SCANNER_NAME, slug } : null;
  }
  await connectDB();
  const doc = await UserBrand.findOne({ shopSlug: slug, shopEnabled: true, shopDisabledByAdmin: { $ne: true } })
    .select("userId brandName")
    .lean<{ userId: unknown; brandName?: string }>();
  const name = String(doc?.brandName || "").trim();
  if (!doc || !name) return null;
  const access = await getBrandingAccess(String(doc.userId));
  return access.unlocked ? { ownerId: String(doc.userId), name, slug } : null;
}
