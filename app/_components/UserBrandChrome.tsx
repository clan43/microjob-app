"use client";

import { useEffect, useRef } from "react";
import { useSiteSettings } from "@/app/_components/SiteSettingsProvider";
import { useActiveBrand } from "@/app/_components/useActiveBrand";

/**
 * Step 5: applies the signed-in user's own brand to the browser tab title and icon, and exposes the
 * brand colour as a CSS variable. It renders nothing. When Branding Unlock is not active
 * (or the user is a visitor/admin) it does nothing and removes anything it added.
 *
 * Server-rendered HTML and SEO metadata are never changed: only this browser's tab.
 */

const DEFAULT_NAMES = ["sebalagbe.com", "Seba Lagbe", "সেবা লাগবে"];

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export default function UserBrandChrome() {
  const { settings } = useSiteSettings();
  const brand = useActiveBrand();
  const siteName = settings.branding.siteName.trim();

  // ---- brand colour as a CSS variable (own screen only) --------------------------------
  useEffect(() => {
    const root = document.documentElement;
    if (brand.on && brand.color) {
      root.style.setProperty("--user-brand-color", brand.color);
      root.setAttribute("data-user-brand", "on");
    } else {
      root.style.removeProperty("--user-brand-color");
      root.removeAttribute("data-user-brand");
    }
    return () => {
      root.style.removeProperty("--user-brand-color");
      root.removeAttribute("data-user-brand");
    };
  }, [brand.on, brand.color]);

  // ---- tab title ------------------------------------------------------------------------
  const lastAppliedRef = useRef("");
  const lastOriginalRef = useRef("");

  useEffect(() => {
    if (!brand.on || !brand.name) return;

    const names = Array.from(new Set([siteName, ...DEFAULT_NAMES].filter(Boolean)));
    const pattern = new RegExp(names.map(escapeRegExp).join("|"), "gi");
    const brandName = brand.name;

    const brandTitle = (title: string) => {
      if (!title) return title;
      if (title.toLowerCase().includes(brandName.toLowerCase())) return title;
      pattern.lastIndex = 0;
      if (pattern.test(title)) {
        pattern.lastIndex = 0;
        return title.replace(pattern, () => brandName);
      }
      return `${title} | ${brandName}`;
    };

    const apply = () => {
      const current = document.title;
      if (current === lastAppliedRef.current) return; // our own change, nothing to do
      const next = brandTitle(current);
      if (next !== current) {
        lastOriginalRef.current = current;
        lastAppliedRef.current = next;
        document.title = next;
      }
    };

    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });

    return () => {
      observer.disconnect();
      // Put the normal title back when the brand turns off or the user changes.
      if (lastAppliedRef.current && document.title === lastAppliedRef.current && lastOriginalRef.current) {
        document.title = lastOriginalRef.current;
      }
      lastAppliedRef.current = "";
      lastOriginalRef.current = "";
    };
  }, [brand.on, brand.name, siteName]);

  // ---- tab icon -------------------------------------------------------------------------
  useEffect(() => {
    if (!brand.on || !brand.logoUrl) return;

    // A small square copy of the logo (Cloudinary pads it, so it is not stretched).
    const icon = brand.logoUrl.replace("/image/upload/", "/image/upload/c_pad,w_64,h_64,f_png/");
    const originals = new Map<HTMLLinkElement, string>();

    const apply = () => {
      document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"], link[rel="apple-touch-icon"]').forEach((link) => {
        const href = link.getAttribute("href") || "";
        if (href === icon) return;
        originals.set(link, href);
        link.setAttribute("href", icon);
      });
    };

    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true });

    return () => {
      observer.disconnect();
      originals.forEach((href, link) => link.setAttribute("href", href));
    };
  }, [brand.on, brand.logoUrl]);

  return null;
}
