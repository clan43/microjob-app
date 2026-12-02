import UserBrand from "@/models/UserBrand";
import ShopSlugClaim from "@/models/ShopSlugClaim";

/** How many different links one user can keep reserved, so nobody can collect names. */
export const SHOP_SLUG_CLAIMS_MAX = 5;

export type ShopSlugReservation = "ok" | "taken" | "limit";

async function claim(slug: string, userId: string): Promise<boolean> {
  try {
    await ShopSlugClaim.updateOne({ slug, userId }, { $setOnInsert: { slug, userId } }, { upsert: true });
    return true;
  } catch (error: any) {
    if (error?.code === 11000) return false; // another user holds this link
    throw error;
  }
}

/**
 * Call before saving the shop form. Keeps the user's published old link reserved and checks that the
 * new one is free. A link is reserved permanently only once it is published (page switched on).
 */
export async function reserveShopSlug(userId: string, slug: string, publish: boolean): Promise<ShopSlugReservation> {
  await ShopSlugClaim.init(); // the unique index must exist before we rely on it

  const current: any = await UserBrand.findOne({ userId }).select("shopSlug shopEnabled").lean();
  // Pages published before this rule existed have no claim yet.
  if (current?.shopSlug && current.shopEnabled) await claim(current.shopSlug, userId);

  if (!slug) return "ok";

  const [otherClaim, otherShop] = await Promise.all([
    ShopSlugClaim.exists({ slug, userId: { $ne: userId } }),
    UserBrand.exists({ shopSlug: slug, userId: { $ne: userId } }),
  ]);
  if (otherClaim || otherShop) return "taken";

  if (!publish) return "ok";
  if (await ShopSlugClaim.exists({ slug, userId })) return "ok";
  if ((await ShopSlugClaim.countDocuments({ userId })) >= SHOP_SLUG_CLAIMS_MAX) return "limit";
  return (await claim(slug, userId)) ? "ok" : "taken";
}
