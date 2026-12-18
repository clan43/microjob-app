// app/dashboard/_components/DashboardSidebar.tsx
"use client";
import SiteBrandLogo from "@/app/_components/SiteBrandLogo";
import { useSiteSettings } from "@/app/_components/SiteSettingsProvider";
import { useActiveBrand } from "@/app/_components/useActiveBrand";
import { useUserBrand } from "@/app/_components/UserBrandProvider";
import { useState, useEffect, useMemo, type ComponentType } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X, User as UserIcon, LayoutDashboard, Languages, Wallet, Settings, MessageCircle, PlayCircle, LogOut, Users, FolderOpen, ChevronDown, type LucideIcon, } from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { DT } from "./DashboardText";
import { MyFilesColor, AIEditorColor, ManualEditorColor, BulkPhotoColor, AITemplateColor, AIDesignColor, QuestionPaperColor, PrintMediaColor, AllToolsColor, GamesColor, } from "./NavIcons";
import { aiTemplateItems, printMediaItems } from "./navMenus";
import { DEFAULT_SUPPORT_GROUP_URL, normalizeGroupLink } from "@/app/_components/FloatingSupportGroup";
interface UserData {
    fullName?: string;
    phoneNumber?: string;
    email?: string;
}
interface DashboardSidebarProps {
    isOpen: boolean;
    onClose: () => void;
    user: UserData | null;
    onLogout: () => void;
}
type Badge = "New" | "Free" | "PRO";
type Tone = "blue" | "indigo" | "emerald" | "rose" | "slate";
// আইকনের ছোট বক্সের রঙ — ইচ্ছা করেই কম সংখ্যক ও হালকা রাখা হয়েছে
const TONES: Record<Tone, string> = {
    blue: "bg-[color:var(--t-accent-soft)]/70 text-[color:var(--t-accent)]/90 ring-[color:var(--t-accent)]/10",
    indigo: "bg-[color:var(--t-accent-soft)]/70 text-[color:var(--t-accent)]/90 ring-[color:var(--t-accent)]/10",
    emerald: "bg-emerald-50/70 text-emerald-600/90 ring-emerald-600/10",
    rose: "bg-[color:var(--t-accent-soft)]/70 text-[color:var(--t-accent)] ring-[color:var(--t-accent)]/10",
    slate: "bg-[color:var(--t-card-3)]/80 text-[color:var(--t-ink-2)] ring-[color:var(--t-muted)]/10",
};
/** Lucide icons and our own custom SVG icons share this shape (size + strokeWidth). */
type SidebarIcon = LucideIcon | ComponentType<{
    size?: number;
    strokeWidth?: number;
}>;
function IconChip({ icon: Icon, tone }: {
    icon: SidebarIcon;
    tone: Tone;
}) {
    return (<span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ${TONES[tone]}`}>
      <Icon size={15} strokeWidth={1.9}/>
    </span>);
}
/* Same IDs as NAV_LABEL_DEFAULTS (userBrandNav.ts) / the top navbar, so a name set in My Brand shows here too. */
const NAV_ID_BY_HREF: Record<string, string> = {
    "/my-files": "my-files",
    "/ai-editor": "ai-editor",
    "/manual-editor": "manual-editor",
    "/bulk-photo-edit": "bulk-photo-edit",
    "/ai-template": "ai-template",
    "/ai-design": "ai-design",
    "/questions-create/create": "question-papers",
    "/print-media": "print-media",
    "/seba-lagbe-tools": "sohoj-tools",
    "/games": "games",
};
interface NavItem {
    label: string;
    href: string;
    icon: SidebarIcon;
    /** Same full-colour icon the top navbar used to show. When set it replaces the small icon chip. */
    navIcon?: ComponentType<{
        size?: number;
    }>;
    tone: Tone;
    badges?: Badge[];
    /** Sub-links (AI Template / Print Media categories) shown in an expandable list. */
    children?: {
        label: string;
        href: string;
    }[];
    whatsapp?: boolean;
}
interface NavSection {
    title?: string;
    items: NavItem[];
}
/* ------------------------------------------------------------------ */
/* Navigation config — add or remove menu items here, not in the JSX   */
/* ------------------------------------------------------------------ */
const NAV_SECTIONS: NavSection[] = [
    {
        items: [
            {
                label: "Dashboard",
                href: "/dashboard",
                icon: LayoutDashboard,
                tone: "blue",
            },
            { label: "My Files", href: "/my-files", icon: FolderOpen, navIcon: MyFilesColor, tone: "blue" },
            { label: "My Profile", href: "/profile", icon: UserIcon, tone: "slate" },
        ],
    },
    {
        title: "Features & Tools",
        items: [
            { label: "AI Editor", href: "/ai-editor", icon: UserIcon, navIcon: AIEditorColor, tone: "indigo", badges: ["PRO"] },
            { label: "Manual Editor", href: "/manual-editor", icon: UserIcon, navIcon: ManualEditorColor, tone: "indigo", badges: ["Free"] },
            { label: "Bulk Photo Edit", href: "/bulk-photo-edit", icon: UserIcon, navIcon: BulkPhotoColor, tone: "emerald", badges: ["PRO", "New"] },
            { label: "AI Template", href: "/ai-template", icon: UserIcon, navIcon: AITemplateColor, tone: "indigo", badges: ["PRO"], children: aiTemplateItems },
            { label: "AI Design", href: "/ai-design", icon: UserIcon, navIcon: AIDesignColor, tone: "rose", badges: ["PRO", "New"] },
            { label: "Question Papers", href: "/questions-create/create", icon: UserIcon, navIcon: QuestionPaperColor, tone: "rose", badges: ["New", "Free"] },
            { label: "Print Media", href: "/print-media", icon: UserIcon, navIcon: PrintMediaColor, tone: "blue", children: printMediaItems },
            { label: "Seba Lagbe Tools", href: "/seba-lagbe-tools", icon: UserIcon, navIcon: AllToolsColor, tone: "emerald", badges: ["Free"] },
            { label: "Seba Lagbe Games", href: "/games", icon: UserIcon, navIcon: GamesColor, tone: "indigo", badges: ["New"] },
        ],
    },
    {
        title: "Accounts & Invoice",
        items: [
            { label: "Income & Expenses", href: "/income-expenses", icon: Wallet, tone: "emerald" },
            { label: "Customers & Invoices", href: "/customers-invoices", icon: Users, tone: "blue" },
        ],
    },
    {
        title: "Other",
        items: [
            { label: "Settings", href: "/settings", icon: Settings, tone: "slate" },
            {
                label: "WhatsApp সাপোর্ট",
                href: "#whatsapp-support-group",
                icon: MessageCircle,
                tone: "emerald",
                whatsapp: true,
            },
            { label: "Tutorial Video", href: "/tutorial-video", icon: PlayCircle, tone: "rose" },
        ],
    },
];
/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
function getInitials(name?: string) {
    if (!name)
        return "U";
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1)
        return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
function NavBadge({ type }: {
    type: Badge;
}) {
    const styles = type === "Free"
        ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
        : type === "PRO"
            ? "bg-gradient-to-b from-amber-200 to-amber-400 text-amber-950 ring-amber-600/30"
            : "bg-[color:var(--t-accent-soft)] text-[color:var(--t-accent-dark)] ring-[color:var(--t-accent)]/20";
    return (<span className={`rounded-md px-1.5 py-0.5 text-[12px] font-bold leading-none ring-1 ring-inset ${styles}`}>
      {type}
    </span>);
}
function NavLink({ item, active, onClick, }: {
    item: NavItem;
    active: boolean;
    onClick: () => void;
}) {
    const { settings } = useSiteSettings();
    const userBrand = useActiveBrand();
    // Branding Unlock: the user's own menu name (same source as the top navbar). Text only.
    const { active: navBrandActive, navLabels } = useUserBrand();
    const navId = NAV_ID_BY_HREF[item.href];
    const customNavName = navBrandActive && navId
        ? navLabels.find((entry) => entry.navId === navId)?.customName ?? ""
        : "";
    const label = item.label === "Seba Lagbe Tools" && userBrand.on && userBrand.name
        ? `${userBrand.name} Tools`
        : item.label === "Seba Lagbe Tools" && settings.branding.siteName !== "Seba Lagbe"
            ? `${settings.branding.siteName} Tools`
            : item.label;
    const linkClass = `relative flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-1.5 text-[15.5px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 ${active
            ? "bg-[color:var(--t-highlight)] text-[color:var(--t-ink)]"
            : "text-[color:var(--t-ink)] hover:bg-[color:var(--t-hover)] hover:text-[color:var(--t-ink)]"}`;
    const iconNode = item.navIcon
        ? (<span className="flex h-8 w-8 shrink-0 items-center justify-center"><item.navIcon size={30}/></span>)
        : (<IconChip icon={item.icon} tone={item.tone}/>);
    const [expanded, setExpanded] = useState<boolean>(false);
    if (item.whatsapp) {
        // Opens the same WhatsApp support group as the floating button (admin can change it in Site Settings).
        const footerExtra = settings.footer as unknown as {
            whatsappGroupUrl?: string;
        };
        const groupUrl = normalizeGroupLink(footerExtra?.whatsappGroupUrl) || DEFAULT_SUPPORT_GROUP_URL;
        return (<a href={groupUrl} target="_blank" rel="noopener noreferrer" onClick={onClick} className={linkClass}>
      {iconNode}
      <span className="flex-1 truncate">{<DT>{label}</DT>}</span>
    </a>);
    }
    const link = (<Link href={item.href} onClick={onClick} aria-current={active ? "page" : undefined} className={`${linkClass}${item.children ? " pr-10" : ""}`}>
      {active && (<span aria-hidden className="absolute -left-3 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-[color:var(--t-accent)]"/>)}
      {iconNode}
      <span className="flex-1 truncate">{customNavName ? customNavName : <DT>{label}</DT>}</span>
      {item.badges?.map((badge) => <NavBadge key={badge} type={badge}/>)}
    </Link>);
    if (!item.children)
        return link;
    const open = expanded;
    return (<div>
      <div className="relative">
        {link}
        <button type="button" onClick={() => setExpanded((current) => !current)} aria-expanded={open} aria-label={open ? "Hide categories" : "Show categories"} className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-[color:var(--t-muted)] transition-colors hover:bg-[color:var(--t-hover)] hover:text-[color:var(--t-ink)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40">
          <ChevronDown size={16} className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}/>
        </button>
      </div>
      {open && (<div className="ml-6 mt-0.5 space-y-0.5 border-l border-[color:var(--t-line)] pl-3">
          {item.children.map((child) => (<Link key={child.href} href={child.href} onClick={onClick} className="block rounded-md px-2.5 py-1.5 text-[14px] font-medium text-[color:var(--t-ink-2)] transition-colors hover:bg-[color:var(--t-hover)] hover:text-[color:var(--t-ink)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"><DT>{child.label}</DT></Link>))}
        </div>)}
    </div>);
}
/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */
export default function DashboardSidebar({ isOpen, onClose, user, onLogout, }: DashboardSidebarProps) {
    const pathname = usePathname();
    const { locale, setLocale, t } = useI18n();
    // Esc চাপলে সাইডবার বন্ধ + খোলা থাকলে পেছনের পেজ স্ক্রল বন্ধ
    useEffect(() => {
        if (!isOpen)
            return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape")
                onClose();
        };
        document.addEventListener("keydown", onKey);
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.removeEventListener("keydown", onKey);
            document.body.style.overflow = prevOverflow;
        };
    }, [isOpen, onClose]);
    const changeLanguage = (targetLang: "EN" | "BN") => {
        const next = targetLang === "BN" ? "bn" : "en";
        if (next === locale)
            return;
        setLocale(next);
    };
    const isActive = useMemo(() => (href: string) => {
        if (href === "#")
            return false;
        if (href === "/dashboard")
            return pathname === "/dashboard";
        return pathname === href || pathname.startsWith(href + "/");
    }, [pathname]);
    if (!isOpen)
        return null;
    return (<div className="navbar-font fixed inset-0 z-[999] flex justify-start antialiased">
      {/* Backdrop */}
      <div className="fixed inset-0 cursor-pointer bg-[color:var(--t-ink)]/40 backdrop-blur-[1px]" onClick={onClose} aria-hidden/>

      {/* Drawer */}
      <aside role="dialog" aria-modal="true" aria-label={t("Main navigation")} className="relative z-10 flex h-full w-[300px] max-w-[85vw] flex-col border-r border-[color:var(--t-line)] bg-[color:var(--t-bg-3)] shadow-xl">
        {/* Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-[color:var(--t-line)] px-4">
          <Link href="/dashboard" onClick={onClose} translate="no" className="flex cursor-pointer items-center gap-2.5">
            <SiteBrandLogo width={140} height={45} className="h-[36px] w-auto" />
          </Link>
          <button onClick={onClose} aria-label={t("Close menu")} className="cursor-pointer rounded-lg p-2 text-[color:var(--t-muted)] transition-colors hover:bg-[color:var(--t-hover)] hover:text-[color:var(--t-ink-2)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40">
            <X size={18} strokeWidth={1.75}/>
          </button>
        </div>

        {/* Scrollable body */}
        <nav className="scroll flex-1 overflow-y-auto px-3 py-4">
          <Link href="/subscription" onClick={onClose} className="mb-5 flex w-full cursor-pointer items-center justify-center rounded-lg bg-[color:var(--t-accent)] px-4 py-3 text-base font-semibold tracking-[0.01em] text-white shadow-sm transition-colors hover:bg-[color:var(--t-accent-dark)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 focus-visible:ring-offset-2"><DT>{"Buy Subscription\n          "}</DT></Link>

          <div className="space-y-6">
            {NAV_SECTIONS.map((section, i) => (<div key={section.title ?? `section-${i}`}>
                {section.title && (<p className="mb-1.5 px-3 text-sm font-bold text-[color:var(--t-muted)]">
                    {<DT>{section.title}</DT>}
                  </p>)}
                <div className="space-y-0.5">
                  {section.items.map((item) => (<NavLink key={item.label} item={item} active={isActive(item.href)} onClick={onClose}/>))}

                  {/* Language switcher — sits at the end of "Other" */}
                  {section.title === "Other" && (<div className="flex items-center justify-between rounded-lg px-2.5 py-1.5">
                      <div className="flex items-center gap-3 text-[15.5px] font-semibold text-[color:var(--t-ink)]">
                        <IconChip icon={Languages} tone="blue"/>
                        <span><DT>{"Language"}</DT></span>
                      </div>
                      <div role="group" aria-label={t("Language")} className="flex rounded-md bg-[color:var(--t-card-3)] p-0.5 text-[13px] font-bold" translate="no">
                        {(["EN", "BN"] as const).map((code) => (<button key={code} onClick={() => changeLanguage(code)} aria-pressed={(locale === "bn" ? "BN" : "EN") === code} className={`cursor-pointer rounded px-2 py-1 transition-colors ${(locale === "bn" ? "BN" : "EN") === code
                        ? "bg-[color:var(--t-card)] text-[color:var(--t-accent-dark)] shadow-sm"
                        : "text-[color:var(--t-muted)] hover:text-[color:var(--t-ink)]"}`}>
                            {code === "EN" ? "EN" : "বাংলা"}
                          </button>))}
                      </div>
                    </div>)}
                </div>
              </div>))}
          </div>
        </nav>

        {/* User footer */}
        <div className="shrink-0 border-t border-[color:var(--t-line)] p-3">
          <div className="flex items-center gap-3 rounded-lg px-2 py-1.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[color:var(--t-accent-soft)] text-sm font-semibold text-[color:var(--t-accent-dark)] ring-1 ring-inset ring-[color:var(--t-accent)]/15" translate="no">
              {getInitials(user?.fullName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-bold text-[color:var(--t-ink)]">
                <DT>{user?.fullName || "Guest"}</DT>
              </p>
              <p className="truncate text-sm font-medium text-[color:var(--t-ink-2)]">
                {user?.phoneNumber || user?.email || ""}
              </p>
            </div>
            <button onClick={onLogout} aria-label={t("Log out")} title="Log out" className="cursor-pointer rounded-lg p-2 text-[color:var(--t-muted)] transition-colors hover:bg-red-50 hover:text-red-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40">
              <LogOut size={17} strokeWidth={1.75}/>
            </button>
          </div>
        </div>
      </aside>
    </div>);
}
