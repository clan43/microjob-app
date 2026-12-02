"use client";

import { useI18n } from "@/components/i18n/I18nProvider";
import { useSiteSettings } from "@/app/_components/SiteSettingsProvider";
import { DEFAULT_SITE_SETTINGS } from "@/lib/siteSettings";
import { useActiveBrand } from "@/app/_components/useActiveBrand";

type BrandNameProps = {
  className?: string;
  accentClassName?: string;
};

/** The product name follows the language selected in the app. */
export default function BrandName({
  className = "",
  accentClassName = "text-[color:var(--t-accent)]",
}: BrandNameProps) {
  const { locale } = useI18n();
  const { settings } = useSiteSettings();
  const isBangla = locale === "bn";
  // Branding Unlock: the signed-in user's own brand name replaces the site name on their screen only.
  const userBrand = useActiveBrand();
  if (userBrand.on && userBrand.name) {
    return (
      <span className={className} translate="no" style={userBrand.color ? { color: userBrand.color } : undefined}>
        {userBrand.name}
      </span>
    );
  }
  const configuredName = settings.branding.siteName.trim();
  const legacyBrandPattern = /(?:সহজ\s*কাজ|sohoj\s*kaj|sohojkaj|sohozkaj|shohozkaj|shohozkai|sohoj\s*hub|sohojhub|easy[\s_-]*work)/i;
  const isDefaultName =
    !configuredName ||
    configuredName === DEFAULT_SITE_SETTINGS.branding.siteName ||
    legacyBrandPattern.test(configuredName);

  return (
    <span className={className} translate="no">
      {isDefaultName ? <>{isBangla ? "সেবা" : "Seba"}{" "}<span className={accentClassName}>{isBangla ? "লাগবে" : "Lagbe"}</span></> : settings.branding.siteName}
    </span>
  );
}
