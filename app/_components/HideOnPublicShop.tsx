"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

/**
 * A shop's public page (/dokan/<link>) belongs to the shop owner and is opened by their customers.
 * The site's own floating buttons and popups (support group, chat, welcome and expiry messages)
 * are for signed-in users of this website, so they stay off that page.
 */
export default function HideOnPublicShop({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/";
  if (pathname.startsWith("/dokan/")) return null;
  return <>{children}</>;
}
