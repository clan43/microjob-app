import { shopTimingText, whatsappDigits, type ShopSettings } from "@/app/_lib/userBrandShop";

/** Turns saved brand fields + shop settings into what the public page shows. Used by the page and the editor preview. */

const HEX = /^#[0-9a-f]{6}$/i;

function readableOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const luminance = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return luminance > 0.62 ? "#111827" : "#ffffff";
}

function safeHttpUrl(value: string): string {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

export function buildShopViewProps(brand: any, shop: ShopSettings) {
  const text = (value: unknown) => String(value || "").trim();
  const phone = text(brand?.phone);
  const logo = text(brand?.logoUrl);
  const timing = shopTimingText(shop);
  const brandColor = HEX.test(text(brand?.primaryColor)) ? text(brand.primaryColor) : "#2563eb";
  const accent = shop.color || brandColor;
  return {
    name: text(brand?.brandName),
    tagline: text(brand?.tagline),
    theme: shop.theme,
    about: shop.about,
    hours: timing.hours,
    offText: timing.off,
    services: shop.services,
    phone,
    wa: whatsappDigits(phone),
    email: text(brand?.email),
    address: text(brand?.address),
    website: safeHttpUrl(text(brand?.website)),
    logoUrl: safeHttpUrl(logo) || (logo.startsWith("/") ? logo : ""),
    accent,
    onAccent: readableOn(accent),
    footerText: text(brand?.footerText),
    showCredit: brand?.showFooterCredit !== false,
  };
}
