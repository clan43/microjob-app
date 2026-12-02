/**
 * Branding Unlock: put the signed-in user's own brand name into product-name text.
 *
 * Only the "product name" wording is replaced. Pages that speak for the company or the
 * platform itself (legal, about, reviews, pricing, payment) are left untouched, because
 * the platform, not the user's brand, is the legal party / takes the money / owns the reviews.
 */

const KEEP_PLATFORM_NAME_PREFIXES = [
  "/about",
  "/our-team",
  "/reviews",
  "/privacy",
  "/terms",
  "/refund",
  "/copyright",
  "/pricing",
  "/payment",
  "/admin",
];

export function keepsPlatformName(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return KEEP_PLATFORM_NAME_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

const PRODUCT_NAME_PATTERN = /Seba\s+Lagbe|সেবা\s+লাগবে/g;
const DOMAIN_PATTERN = /(?:www\.)?sebalagbe\.com/gi;

function bareDomain(website: string): string {
  return website
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/.*$/, "");
}

/** Replaces the platform's name (and domain) with the user's brand name (and website, if saved). */
export function replaceUserBrandInText(value: string, brandName: string, website = ""): string {
  const name = brandName.trim();
  if (!name || typeof value !== "string") return value;
  const domain = bareDomain(website);
  // An email address such as hello@sebalagbe.com is the platform's real mailbox: leave it as it is.
  const withDomain = value.replace(
    new RegExp(`(@)?${DOMAIN_PATTERN.source}`, "gi"),
    (match, at) => (at ? match : domain || name),
  );
  // Protect the mailbox part too, so the name pattern cannot touch it.
  return withDomain.replace(PRODUCT_NAME_PATTERN, name);
}

/** A safe file-name piece made from the brand name ("Rahim Digital" -> "rahim-digital"). */
export function brandFileSlug(brandName: string, fallback = "sebalagbe"): string {
  const slug = brandName
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return slug || fallback;
}
