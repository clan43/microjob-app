"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { translateComponentText } from "@/components/i18n/componentTranslations";
import { useSiteSettings } from "@/app/_components/SiteSettingsProvider";
import { usePathname } from "next/navigation";
import { replaceSiteNameInText } from "@/lib/siteSettings";
import { useActiveBrand } from "@/app/_components/useActiveBrand";
import { keepsPlatformName, replaceUserBrandInText } from "@/app/_lib/userBrandText";
import {
  DEFAULT_LOCALE,
  persistLocale,
  readStoredLocale,
  translateText,
  type Locale,
} from "@/lib/i18n";

type I18nValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (value: unknown) => string;
};

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({
  children,
  initialLocale = DEFAULT_LOCALE,
}: {
  children: React.ReactNode;
  initialLocale?: Locale;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  // The static page HTML is always rendered in the default language, so the saved language is
  // applied here, right after hydration. (There is deliberately no effect that writes `locale`
  // back to storage: on the first render it would still hold the default and overwrite the
  // visitor's saved choice. setLocale below already persists real changes.)
  useEffect(() => {
    const stored = readStoredLocale();
    setLocaleState(stored);
    persistLocale(stored);
  }, []);

  // Release the "hold" PrePaintScript put on the page for visitors whose language is not the
  // static default, but only after the text has really been re-rendered in that language.
  useEffect(() => {
    const root = document.documentElement;
    if (!root.hasAttribute("data-i18n-hold")) return;
    const wanted = root.getAttribute("data-locale") === "bn" ? "bn" : "en";
    if (locale === wanted) root.removeAttribute("data-i18n-hold");
  }, [locale]);

  const value = useMemo<I18nValue>(() => ({
    locale,
    setLocale: (next) => {
      setLocaleState(next);
      persistLocale(next);
    },
    t: (value) => {
      if (String(locale).toLowerCase().startsWith("bn")) {
        const componentTranslation = translateComponentText(value);
        if (componentTranslation !== undefined) return componentTranslation;
      }
      return translateText(value, locale);
    },
  }), [locale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside I18nProvider");
  return value;
}

export function T({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const { settings } = useSiteSettings();
  const userBrand = useActiveBrand();
  const pathname = usePathname();
  if (typeof children === "string" || typeof children === "number") {
    const translated = t(children);
    // Branding Unlock: the user's own brand name, except on legal/company/pricing pages.
    if (userBrand.on && userBrand.name && !keepsPlatformName(pathname)) {
      return <>{replaceUserBrandInText(translated, userBrand.name, userBrand.brand?.website || "")}</>;
    }
    return <>{replaceSiteNameInText(translated, settings.branding.siteName)}</>;
  }
  return <>{children}</>;
}
