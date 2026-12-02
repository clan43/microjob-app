"use client";
import { DT } from "./DashboardText";
import BrandName from "@/app/_components/BrandName";
// app/dashboard/_components/DashboardFooter.tsx
import Link from "next/link";
import SiteBrandLogo from "@/app/_components/SiteBrandLogo";
import { useActiveBrand } from "@/app/_components/useActiveBrand";
export default function DashboardFooter() {
    // Branding Unlock: the user's own footer text replaces "All rights reserved." on their screen only.
    const userBrand = useActiveBrand();
    const ownFooterText = userBrand.on ? userBrand.footerText : "";
    return (<footer className="w-full bg-[color:var(--t-bg-3)] border-t border-[color:var(--t-line)]/80 py-3 px-6 mt-auto">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-[13px] text-[color:var(--t-muted)] font-medium">
        {/* Left: Logo, Copyright & Version */}
        <div className="flex items-center gap-2">
          <SiteBrandLogo width={140} height={45} className="h-[24px] w-auto" />
          <span><DT>{"\u00A9 2026"}</DT>{<DT>{" "}</DT>}
            <BrandName className="font-bold" accentClassName="text-[color:var(--t-accent)]" />{ownFooterText ? <span>{". "}{ownFooterText}</span> : <DT>{". All\r\n            rights reserved.\r\n          "}</DT>}</span>
          <span className="text-[color:var(--t-muted-2)]"><DT>{"\u00B7"}</DT></span>
          <span className="text-[color:var(--t-muted)]"><DT>{"v1.8.3"}</DT></span>
        </div>

        {/* Right: Policy Links */}
        <div className="flex items-center gap-4 text-[color:var(--t-muted)]">
          <Link href="/terms" className="hover:text-[color:var(--t-ink-2)] transition-colors"><DT>{"Terms\r\n          "}</DT></Link>
          <Link href="/privacy" className="hover:text-[color:var(--t-ink-2)] transition-colors"><DT>{"Privacy Policy\r\n          "}</DT></Link>
          <Link href="/copyright" className="hover:text-[color:var(--t-ink-2)] transition-colors"><DT>{"Copyright\r\n          "}</DT></Link>
        </div>
      </div>
    </footer>);
}
