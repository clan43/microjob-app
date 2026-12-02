"use client";

import { useUserBrand, type UserBrandView } from "@/app/_components/UserBrandProvider";

/**
 * Step 5 helper: the signed-in user's OWN brand, only while Branding Unlock is active.
 * Everything is empty/null when it is not active, so every caller falls back to the
 * normal site look automatically. It never touches the global site settings.
 */

const HEX = /^#[0-9a-f]{6}$/i;

export type ActiveBrand = {
  /** True only while the package runs AND the user saved something to apply. */
  on: boolean;
  brand: UserBrandView | null;
  name: string;
  tagline: string;
  logoUrl: string;
  footerText: string;
  phone: string;
  email: string;
  address: string;
  /** A valid #rrggbb or "" (never an unchecked string). */
  color: string;
};

const OFF: ActiveBrand = {
  on: false,
  brand: null,
  name: "",
  tagline: "",
  logoUrl: "",
  footerText: "",
  phone: "",
  email: "",
  address: "",
  color: "",
};

export function useActiveBrand(): ActiveBrand {
  const { active, brand } = useUserBrand();
  if (!active || !brand) return OFF;
  const name = brand.brandName.trim();
  const logoUrl = brand.logoUrl.trim();
  const color = HEX.test(brand.primaryColor.trim()) ? brand.primaryColor.trim().toLowerCase() : "";
  // Nothing saved yet: look exactly like the normal site.
  if (!name && !logoUrl && !color) return OFF;
  return {
    on: true,
    brand,
    name,
    tagline: brand.tagline.trim(),
    logoUrl,
    footerText: brand.footerText.trim(),
    phone: brand.phone.trim(),
    email: brand.email.trim(),
    address: brand.address.trim(),
    color,
  };
}
