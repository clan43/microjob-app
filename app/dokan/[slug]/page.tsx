import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import UserBrand from "@/models/UserBrand";
import { getBrandingAccess } from "@/app/api/_lib/brandingAccess";
import { cleanShopSlug, normalizeShop } from "@/app/_lib/userBrandShop";
import { buildShopViewProps } from "@/app/_lib/shopViewProps";
import { cachedAsync } from "@/app/api/_lib/memoryCache";
import ShopView from "./ShopView";

/**
 * A Branding Unlock user's public shop page: their own name, logo, services and contact buttons.
 * Visible only while the user switched it on AND the Branding Unlock package is running.
 * Anyone can open it (no login), so it shows only what the user chose to publish, and is not indexed by search engines.
 */
export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slug: string }> };

/**
 * Public pages are opened by anyone with no login, so a found shop is remembered for a short time
 * (per server instance). That also lets the page and its metadata share one database lookup. Expiry or an
 * admin switching branding off takes effect within this window. A shop that is NOT found is never
 * remembered, so a page the owner has just published opens straight away.
 */
const SHOP_CACHE_TTL_MS = 30 * 1000;
const NOT_FOUND = Symbol("shop-not-found");

async function lookupShop(slug: string) {
  await connectDB();
  const doc: any = await UserBrand.findOne({ shopSlug: slug, shopEnabled: true, shopDisabledByAdmin: { $ne: true } }).lean();
  if (!doc || !String(doc.brandName || "").trim()) return null;
  const access = await getBrandingAccess(String(doc.userId));
  if (!access.unlocked) return null;
  return { doc, shop: normalizeShop(doc) };
}

async function loadShop(rawSlug: string) {
  const slug = cleanShopSlug(rawSlug);
  if (!slug || slug.length > 30) return null;
  try {
    return await cachedAsync(`dokan:${slug}`, SHOP_CACHE_TTL_MS, async () => {
      const found = await lookupShop(slug);
      if (!found) throw NOT_FOUND;
      return found;
    });
  } catch (error) {
    if (error === NOT_FOUND) return null;
    throw error;
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const found = await loadShop(slug);
  if (!found) return { title: "Not found", robots: { index: false, follow: false } };
  const name = String(found.doc.brandName).trim();
  const description = String(found.doc.tagline || found.shop.about || "").slice(0, 160);
  return {
    title: name,
    description: description || undefined,
    robots: { index: false, follow: false },
  };
}

export default async function ShopPage({ params }: PageProps) {
  const { slug } = await params;
  const found = await loadShop(slug);
  if (!found) notFound();
  const { doc, shop } = found;

  return (
    <>
      <ShopView {...buildShopViewProps(doc, shop)} />
      <a
        href={`/dokan/${shop.slug}/send`}
        className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full bg-stone-900 px-6 py-3 text-[14px] font-bold text-white shadow-lg"
      >
        ছবি বা ফাইল পাঠান
      </a>
    </>
  );
}
