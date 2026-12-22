// app/dashboard/_components/DashboardNavbar.tsx
"use client";
import SiteBrandLogo from "@/app/_components/SiteBrandLogo";
import { useSiteSettings } from "@/app/_components/SiteSettingsProvider";
import { useActiveBrand } from "@/app/_components/useActiveBrand";
import { useUserBrand } from "@/app/_components/UserBrandProvider";
import { useI18n } from "@/components/i18n/I18nProvider";
import { DT } from "./DashboardText";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ChevronDown,
  Search,
  PanelRightOpen,
  LogOut,
  User as UserIcon,
  Settings,
  CreditCard,
  Crown,
  Command,
} from "lucide-react";
import DashboardSidebar from "./DashboardSidebar";
import {
  MyFilesIcon, AIEditorIcon, ManualEditorIcon, BulkPhotoIcon, AITemplateIcon,
  AIDesignIcon, QuestionPaperIcon, PrintMediaIcon, AllToolsIcon, GamesIcon,
  type NavIcon,
} from "./NavIcons";
import { aiTemplateItems, printMediaItems } from "./navMenus";
import { searchPages, matchesSearch } from "./searchPages";
import { NAV_ITEM_COUNT } from "@/app/_components/PrePaintScript";

/**
 * Dashboard icon: a bento-style grid of four rounded tiles in different sizes. Three tiles use the
 * surrounding text colour (so it follows hover / active states), one is the red brand accent.
 */
function DashboardGridIcon({
  size = 18,
  accent = "#DC2626",
  className,
}: {
  size?: number;
  accent?: string;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="3" y="3" width="8" height="10.5" rx="2.4" fill="currentColor" />
      <rect x="14" y="3" width="7" height="6.5" rx="2.4" fill={accent} />
      <rect x="14" y="12.5" width="7" height="8.5" rx="2.4" fill="currentColor" fillOpacity="0.55" />
      <rect x="3" y="16.5" width="8" height="4.5" rx="2.2" fill="currentColor" fillOpacity="0.55" />
    </svg>
  );
}
import { saveNavLayout } from "@/app/_components/uiCache";
import { fetchAuthMe, invalidateAuthMe, logoutClientSession } from "@/lib/clientAuth";
import { getPersonalizedTools, getToolSlug } from "@/app/_components/toolsData";
import {
  clearMyFilesDataCache,
  prefetchMyFilesData,
} from "@/app/my-files/myFilesData";
import { clearAiEditorGenerationsCache, prefetchAiEditorGenerations } from "@/app/ai-editor/_components/aiEditorData";
interface UserData {
  fullName?: string;
  phoneNumber?: string;
  email?: string;
  profileImageUrl?: string;
  profileImagePublicId?: string;
  updatedAt?: string;
}
/* ------------------------------------------------------------------ */
/* Config                                                             */
/* ------------------------------------------------------------------ */
const TONES = {
  blue: "bg-[color:var(--t-accent)] text-white",
  violet: "bg-[color:var(--t-accent)] text-white",
  pink: "bg-[color:var(--t-accent)] text-white",
  emerald: "bg-emerald-600 text-white",
  indigo: "bg-[color:var(--t-accent)] text-white",
  red: "bg-red-500 text-white",
  amber: "bg-amber-500 text-white",
  cyan: "bg-[color:var(--t-accent)] text-white",
  orange: "bg-[color:var(--t-accent)] text-white",
  slate: "bg-[color:var(--t-muted)] text-white",
} as const;
type Tone = keyof typeof TONES;
interface NavConfig {
  id: string;
  href: string;
  label: string;
  icon: NavIcon;
  tone: Tone;
  match: string;
  upcoming?: boolean;
  tag?: {
    text: string;
    className: string;
  };
  accessTag?: {
    text: string;
    className: string;
  };
  /** Round gold PRO badge (same look as the round FREE badge on tool cards). */
  proBadge?: boolean;
  menu?: (string | { label: string; href: string })[];
}

const NAV_ITEMS: NavConfig[] = [
  {
    id: "my-files",
    href: "/my-files",
    label: "My Files",
    icon: MyFilesIcon,
    tone: "blue",
    match: "/my-files",
  },
  {
    id: "ai-editor",
    href: "/ai-editor",
    label: "AI Editor",
    icon: AIEditorIcon,
    tone: "violet",
    match: "/ai-editor",
    proBadge: true,
  },
  {
    id: "manual-editor",
    href: "/manual-editor",
    label: "Manual Editor",
    icon: ManualEditorIcon,
    tone: "pink",
    match: "/manual-editor",
    accessTag: {
      text: "Free",
      className:
        "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/15",
    },
  },
  {
    id: "bulk-photo-edit",
    href: "/bulk-photo-edit",
    label: "Bulk Photo Edit",
    icon: BulkPhotoIcon,
    tone: "emerald",
    match: "/bulk-photo-edit",
    proBadge: true,
  },
  {
    id: "ai-template",
    href: "/ai-template",
    label: "AI Template",
    icon: AITemplateIcon,
    tone: "indigo",
    match: "/ai-template",
    menu: aiTemplateItems,
    proBadge: true,
  },
  {
    id: "ai-design",
    href: "/ai-design",
    label: "AI Design",
    icon: AIDesignIcon,
    tone: "amber",
    match: "/ai-design",
    proBadge: true,
    tag: {
      text: "New",
      className: "bg-[color:var(--t-highlight)] text-[color:var(--t-accent-dark)] ring-1 ring-inset ring-[color:var(--t-accent)]/15",
    },
  },
  {
    id: "question-papers",
    href: "/questions-create/create",
    label: "Question Papers",
    icon: QuestionPaperIcon,
    tone: "red",
    match: "/questions-create",
    tag: {
      text: "New",
      className: "bg-[color:var(--t-highlight)] text-[color:var(--t-accent-dark)] ring-1 ring-inset ring-[color:var(--t-accent)]/15",
    },
    accessTag: {
      text: "Free",
      className:
        "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/15",
    },
  },
  {
    id: "print-media",
    href: "/print-media",
    label: "Print Media",
    icon: PrintMediaIcon,
    tone: "cyan",
    match: "/print-media",
    menu: printMediaItems,
  },
  {
    id: "sohoj-tools",
    href: "/seba-lagbe-tools",
    label: "Seba Lagbe Tools",
    icon: AllToolsIcon,
    tone: "orange",
    match: "/seba-lagbe-tools",
  },
  {
    id: "games",
    href: "/games",
    label: "Seba Lagbe Games",
    icon: GamesIcon,
    tone: "violet",
    match: "/games",
    tag: {
      text: "New",
      className: "bg-[color:var(--t-highlight)] text-[color:var(--t-accent-dark)] ring-1 ring-inset ring-[color:var(--t-accent)]/15",
    },
  },
];
const NAV_SIDE_GAP = 12;
const NAV_EDGE_PAD = 6;
// জুম-আউট / বড় স্ক্রিনে ন্যাভবার ঠিক একই দেখানোর জন্য (scaleWithZoom চালু থাকলে)
const NAV_BASE_WIDTH = 1920; // px — এর চেয়ে চওড়া ভিউপোর্টে ন্যাভবার আনুপাতিক বড় হবে
const NAV_MAX_SCALE = 5; // সর্বোচ্চ কতগুণ বড় হবে
const useIsoLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;
// Navbar zoom scale and the visible-item layout are restored before first paint by
// app/_components/PrePaintScript.tsx (html[data-nav-scaled], --nav-s, --nav-w, --ni-N ...), so the
// server HTML already has its final look and nothing is hidden/flipped after hydration.
if (
  process.env.NODE_ENV !== "production" &&
  NAV_ITEMS.length !== NAV_ITEM_COUNT
) {
  console.warn(
    `[DashboardNavbar] NAV_ITEM_COUNT (${NAV_ITEM_COUNT}) in PrePaintScript.tsx must equal NAV_ITEMS.length (${NAV_ITEMS.length}).`,
  );
}
/* ------------------------------------------------------------------ */
/* Small building blocks                                              */
/* ------------------------------------------------------------------ */
const ICON_TONES: Record<Tone, string> = {
  blue: "text-[color:var(--t-accent)]",
  violet: "text-[color:var(--t-accent)]",
  pink: "text-[color:var(--t-accent)]",
  emerald: "text-emerald-500",
  indigo: "text-[color:var(--t-accent)]",
  red: "text-red-500",
  amber: "text-amber-500",
  cyan: "text-[color:var(--t-accent)]",
  orange: "text-[color:var(--t-accent)]",
  slate: "text-[color:var(--t-muted)]",
};
function IconTile({ icon: Icon, tone }: { icon: NavIcon; tone: Tone }) {
  return (
    <span
      data-tone={tone}
      className={`flex h-[28px] w-[28px] shrink-0 items-center justify-center transition-transform duration-200 group-hover:-translate-y-px group-hover:scale-110 [&_svg]:drop-shadow-[0_2px_3px_color-mix(in_srgb,var(--t-ink)_45%,transparent)] ${ICON_TONES[tone]}`}
    >
      <Icon size={25} />
    </span>
  );
}
function UpcomingFlag() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 top-1/2 z-10 flex h-[58px] w-[58px] -translate-x-1/2 -translate-y-1/2 -rotate-[12deg] select-none items-center justify-center rounded-full border-[2.5px] border-red-600 bg-[color:var(--t-card)]/95 text-red-600"
    >
      <span className="absolute inset-[3px] rounded-full border border-red-600/80" />
      <span className="relative flex flex-col items-center leading-none">
        <span className="text-[11px] font-black uppercase tracking-[0.04em]">
          Coming
        </span>
        <span className="my-[2px] h-px w-6 bg-red-600/80" />
        <span className="text-[16px] font-black uppercase tracking-[0.04em]">
          Soon
        </span>
      </span>
    </span>
  );
}

/** Round gold PRO badge - same design as the round FREE badge on tool cards, in gold. */
function ProBadge() {
  return (
    <span
      role="img"
      aria-label="Pro"
      title="Pro"
      className="relative inline-flex h-[24px] w-[24px] shrink-0 -rotate-[8deg] select-none items-center justify-center rounded-full shadow-[0_1px_3px_rgba(120,70,0,0.45)]"
      style={{
        background:
          "radial-gradient(circle at 35% 25%, #E9B93F 0%, #B8800F 60%, #8A5A00 100%)",
      }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-[1.5px] rounded-full border-[1.5px] border-dotted border-[color:var(--k-FFE9A0)]"
      />
      <span
        className="relative z-[1] text-[11px] font-black uppercase leading-none tracking-[0.02em] text-white"
        style={{ textShadow: "0 1px 1px rgba(80,45,0,0.55)" }}
      >
        Pro
      </span>
    </span>
  );
}
const itemBase =
  "group relative flex items-center gap-2 rounded-lg py-1.5 pl-1.5 pr-2.5 whitespace-nowrap transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40";
const itemActive =
  "bg-[color:var(--t-nav-active)] text-[color:var(--t-ink)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--k-D8C9A6)_90%,transparent)]";
const itemIdle =
  "text-[color:var(--t-ink)] hover:bg-[color:var(--t-hover)] hover:text-[color:var(--t-ink)] hover:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--k-D8C9A6)_90%,transparent)]";
function NavLabel({ item, open }: { item: NavConfig; open?: boolean }) {
  const { settings } = useSiteSettings();
  const userBrand = useActiveBrand();
  // Branding Unlock: the user's own name for this menu item (text only, link and badges unchanged).
  const { active: navBrandActive, navLabels } = useUserBrand();
  const customNavName = navBrandActive
    ? navLabels.find((entry) => entry.navId === item.id)?.customName ?? ""
    : "";
  const label = item.label === "Seba Lagbe Tools" && userBrand.on && userBrand.name
    ? `${userBrand.name} Tools`
    : item.label === "Seba Lagbe Tools" && settings.branding.siteName !== "Seba Lagbe"
    ? `${settings.branding.siteName} Tools`
    : item.label;
  return (
    <>
      <IconTile icon={item.icon} tone={item.tone} />

      <span>{customNavName ? customNavName : <DT>{label}</DT>}</span>

      {item.proBadge && <ProBadge />}

      {item.tag && (
        <span
          className={`rounded px-1.5 text-[12px] font-semibold leading-[15px] ${item.tag.className}`}
        >
          {item.tag.text}
        </span>
      )}

      {item.accessTag && (
        <span
          className={`rounded px-1.5 text-[11px] font-semibold uppercase leading-[14px] ${item.accessTag.className}`}
        >
          <DT>{item.accessTag.text}</DT>
        </span>
      )}

      {item.menu && (
        <ChevronDown
          size={13}
          className={`nav-chev -ml-0.5 transition-transform duration-200 ${open ? "rotate-180 text-[color:var(--t-accent)]" : "text-[color:var(--t-muted)]"}`}
        />
      )}
    </>
  );
}
function NavItem({ item, active }: { item: NavConfig; active: boolean }) {
  const router = useRouter();
  const prefetchData = (force = false) => {
    if (item.href === "/my-files") prefetchMyFilesData(force);
    else if (item.href === "/ai-editor") prefetchAiEditorGenerations(force);
  };
  const prefetchDestination = () => {
    router.prefetch(item.href);
    prefetchData();
  };
  return (
    <div className="relative flex h-full shrink-0 items-center">
      {item.upcoming && <UpcomingFlag />}

      <Link
        href={item.href}
        prefetch
        onMouseEnter={prefetchDestination}
        onFocus={prefetchDestination}
        onTouchStart={() => {
          if (item.href === "/my-files" || item.href === "/ai-editor") prefetchData(true);
          else prefetchDestination();
        }}
        onMouseDown={() => prefetchData(true)}
        onClick={() => prefetchData(true)}
        className={`${itemBase} ${active ? itemActive : itemIdle}`}
      >
        <NavLabel item={item} />
      </Link>
    </div>
  );
}
function NavDropdown({
  item,
  open,
  setOpen,
  active,
}: {
  item: NavConfig;
  open: boolean;
  setOpen: (v: boolean) => void;
  active: boolean;
}) {
  const router = useRouter();
  return (
    <div
      className="relative flex h-full shrink-0 items-center"
      onMouseEnter={() => {
        setOpen(true);
        router.prefetch(item.href);
      }}
      onMouseLeave={() => setOpen(false)}
    >
      {item.upcoming && <UpcomingFlag />}

      <Link
        href={item.href}
        prefetch
        onFocus={() => router.prefetch(item.href)}
        aria-haspopup="true"
        aria-expanded={open}
        className={`${itemBase} ${active || open ? itemActive : itemIdle}`}
      >
        <NavLabel item={item} open={open} />
      </Link>

      {open && item.menu && (
        <div className="absolute left-0 top-full z-[100] w-52 rounded-xl border-2 border-[color:var(--t-accent)] bg-[color:var(--t-pop)] p-1.5 text-[15px] font-medium shadow-xl animate-in fade-in duration-150">
          <span aria-hidden="true" className="pointer-events-none absolute -top-[7px] left-6 h-3 w-3 rotate-45 border-l-2 border-t-2 border-[color:var(--t-accent)] bg-[color:var(--t-pop)]" />
          {item.menu.map((entry, index) => {
            const label = typeof entry === "string" ? entry : entry.label;
            const href = typeof entry === "string" ? item.href : entry.href;
            return (
              <Link
                key={index}
                href={href}
                onClick={() => setOpen(false)}
                className="block rounded-lg px-3 py-2 text-[color:var(--t-ink-2)] transition-colors hover:bg-[color:var(--t-hover)] hover:text-[color:var(--t-ink)]"
              >
                {label}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
/* ------------------------------------------------------------------ */
/* Navbar                                                             */
/* ------------------------------------------------------------------ */
export default function DashboardNavbar({
  scaleWithZoom = false,
  hideAccountContact = false,
}: {
  scaleWithZoom?: boolean;
  /** Hide the signed-in user's phone/email in the profile area on focused pages. */
  hideAccountContact?: boolean;
} = {}) {
  const pathname = usePathname();
  /* Zoom-out scale (শুধু ডেস্কটপ/মাউস ডিভাইসে, scaleWithZoom চালু থাকলে).
     The scale itself is applied by CSS (globals.css .nav-zoom-*) from html[data-nav-scaled] and
     --nav-s, which the head script already set before first paint; here we only keep it in sync
     when the window is resized / zoomed. */
  useIsoLayoutEffect(() => {
    const root = document.documentElement;
    if (!scaleWithZoom) {
      root.removeAttribute("data-nav-scaled");
      root.style.removeProperty("--nav-s");
      return;
    }
    const mq = window.matchMedia("(pointer: fine)");
    const update = () => {
      const next = mq.matches
        ? Math.min(
            NAV_MAX_SCALE,
            Math.max(1, root.clientWidth / NAV_BASE_WIDTH),
          )
        : 1;
      if (next > 1.001) {
        root.setAttribute("data-nav-scaled", "1");
        root.style.setProperty("--nav-s", String(next));
      } else {
        root.removeAttribute("data-nav-scaled");
        root.style.removeProperty("--nav-s");
      }
    };
    update();
    window.addEventListener("resize", update);
    mq.addEventListener("change", update);
    return () => {
      window.removeEventListener("resize", update);
      mq.removeEventListener("change", update);
    };
  }, [scaleWithZoom]);
  const [user, setUser] = useState<UserData | null>(null);
  // FIX: user was null on the first render and filled in from localStorage in a post-paint
  // useEffect, so the avatar showed "U" and then flipped to the real initials/photo. Read the
  // cache before paint and keep the user-specific bits invisible until that has happened.
  const [userHydrated, setUserHydrated] = useState<boolean>(false);
  useIsoLayoutEffect(() => {
    try {
      const storedUser = localStorage.getItem("user");
      if (storedUser) {
        setUser(JSON.parse(storedUser) as UserData);
      }
    } catch (error) {
      console.error("Failed to parse user data from localStorage", error);
    }
    setUserHydrated(true);
  }, []);
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);
  const profileRef = useRef<HTMLDivElement>(null);
  /* Application language */
  const { locale, setLocale, t } = useI18n();
  const { active: brandActive, toolPreferences, navLabels: userNavLabels } = useUserBrand();
  // Branding Unlock: menu items the user chose to hide from their own top bar (display only;
  // the pages, links and paid locks are untouched). Only applies while branding is active.
  const hiddenNavKey = brandActive
    ? userNavLabels
        .filter((entry) => entry.hidden === true)
        .map((entry) => entry.navId)
        .sort()
        .join(",")
    : "";
  const visibleNavItems = useMemo(() => {
    if (!hiddenNavKey) return NAV_ITEMS;
    const hiddenIds = new Set(hiddenNavKey.split(","));
    return NAV_ITEMS.filter((item) => !hiddenIds.has(item.id));
  }, [hiddenNavKey]);
  const searchableTools = getPersonalizedTools(brandActive, toolPreferences);
  /* Search */
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const normalizedSearchQuery = searchQuery.trim().toLowerCase();
  // সাইডবারের ফিচার (AI Editor, AI Design ...) — My Brand-এ দেওয়া নিজের নাম দিয়েও খোঁজা যায়
  const pageResults = normalizedSearchQuery
    ? searchPages
        .map((page) => ({
          ...page,
          customName: brandActive
            ? userNavLabels.find((entry) => entry.navId === page.navId)?.customName ?? ""
            : "",
        }))
        .filter((page) =>
          matchesSearch(
            [page.name, t(page.name), page.customName, page.keywords].join(" "),
            normalizedSearchQuery,
          ),
        )
    : [];
  const searchResults = normalizedSearchQuery
    ? searchableTools
        .filter((tool) => {
          const haystack = [
            tool.name,
            t(tool.name),
            tool.category,
            tool.badge || "",
            tool.access || "free",
            tool.id,
          ]
            .join(" ")
            .toLowerCase();
          return matchesSearch(haystack, normalizedSearchQuery);
        })
        .slice(0, 8)
    : [];
  /* Nav dropdown states */
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  /* Responsive nav */
  const headerRef = useRef<HTMLElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [navScale, setNavScale] = useState<number>(1);
  const [navWidth, setNavWidth] = useState<number>(0);
  const [navAligned, setNavAligned] = useState<boolean>(false);
  // px shift of the nav from the viewport centre, so the row sits in the middle of the free space
  // between the left (logo) and right (language/search/avatar) clusters instead of the screen centre.
  const [navShift, setNavShift] = useState<number>(0);
  const [navReady, setNavReady] = useState<boolean>(false);
  // once React renders the nav from its own state, the cached CSS-variable layout can go
  useEffect(() => {
    if (navReady) document.documentElement.removeAttribute("data-nav-pre");
  }, [navReady]);
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  /* ------------------------------------------------------------------ */
  /* User data                                                          */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    let mounted = true;
    const applyUser = (nextUser: UserData | null) => {
      if (!mounted || !nextUser) return;
      setUser(nextUser);
      try {
        localStorage.setItem("user", JSON.stringify(nextUser));
      } catch (error) {
        console.error("Failed to cache user data in localStorage", error);
      }
    };
    const handleUserUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<UserData>;
      if (customEvent.detail) {
        applyUser(customEvent.detail);
      }
    };
    window.addEventListener(
      "sohozkaj:user-updated",
      handleUserUpdated as EventListener,
    );

    // Refresh cached profile data without blocking the dashboard render. Prefer
    // the same bearer token used by client API calls; the server verifies it.
    let tokenAtRequest = "";
    try {
      tokenAtRequest = localStorage.getItem("token") || "";
    } catch {
      // The HttpOnly cookie can still authenticate the request.
    }

    fetchAuthMe()
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!mounted) return;

        if (response.ok && data?.user) {
          applyUser(data.user as UserData);
          return;
        }

        // Do not let a slow response for an old token clear a newer login.
        let currentToken = "";
        try {
          currentToken = localStorage.getItem("token") || "";
        } catch {
          // Continue with the best available cookie-based state.
        }
        if (currentToken !== tokenAtRequest) return;

        if ([401, 403, 404].includes(response.status)) {
          clearMyFilesDataCache();
          clearAiEditorGenerationsCache();
          try {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
          } catch {
            // Storage cleanup is best-effort.
          }
          // Clear the HttpOnly cookie on the server without delaying redirect.
          invalidateAuthMe();
          void fetch("/api/auth/logout", {
            method: "POST",
            credentials: "include",
            keepalive: true,
          }).catch(() => undefined);
          window.location.replace("/login");
        }
      })
      .catch((error) => {
        if (mounted) console.error("Failed to refresh navbar user data", error);
      });
    return () => {
      mounted = false;
      window.removeEventListener(
        "sohozkaj:user-updated",
        handleUserUpdated as EventListener,
      );
    };
  }, []);
  /* ------------------------------------------------------------------ */
  /* Responsive nav measurement                                         */
  /* ------------------------------------------------------------------ */
  useIsoLayoutEffect(() => {
    const header = headerRef.current;
    const left = leftRef.current;
    const right = rightRef.current;
    const nav = navRef.current;
    const inner = innerRef.current;
    if (!header || !left || !right || !nav || !inner) {
      return;
    }
    let observer: ResizeObserver | undefined;
    let watched: HTMLElement | null = null;
    const readContentW = () => {
      const fromVar = parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue(
          "--content-w",
        ),
      );
      if (fromVar > 0) return fromVar;
      const target = document.querySelector<HTMLElement>("[data-nav-content]");
      if (!target) return 0;
      if (target !== watched) {
        if (watched) {
          observer?.unobserve(watched);
        }
        observer?.observe(target);
        watched = target;
      }
      const tcs = getComputedStyle(target);
      return (
        target.getBoundingClientRect().width -
        (parseFloat(tcs.paddingLeft) || 0) -
        (parseFloat(tcs.paddingRight) || 0)
      );
    };
    // Only reveal the nav once fonts are settled (with a short safety timeout so it never
    // stays hidden). All nav items are always shown - there is no "More" menu.
    let fontsSettled = !document.fonts || document.fonts.status === "loaded";
    const measure = () => {
      if (getComputedStyle(nav).display === "none") {
        return;
      }
      const cs = getComputedStyle(header);
      const pad = Math.max(
        parseFloat(cs.paddingLeft) || 0,
        parseFloat(cs.paddingRight) || 0,
      );
      const side = Math.max(left.offsetWidth, right.offsetWidth);
      const symmetricW =
        Math.floor((header.clientWidth - 2 * (pad + side + NAV_SIDE_GAP)) / 2) *
        2;
      // Free space between the two clusters. When the page does not pin the nav to its content
      // width, centre the row inside that space so the gap on the left and right is equal.
      const freeW =
        Math.floor(
          (header.clientWidth - 2 * pad - left.offsetWidth - right.offsetWidth - 2 * NAV_SIDE_GAP) / 2,
        ) * 2;
      const freeShift = (left.offsetWidth - right.offsetWidth) / 2;
      const contentW = readContentW();
      const aligned = contentW > 0;
      const navW = aligned
        ? Math.min(
            Math.round((contentW + 2 * NAV_EDGE_PAD) / 2) * 2,
            symmetricW,
          )
        : Math.max(freeW, symmetricW);
      const shift = aligned ? 0 : Math.round(freeShift);
      setNavAligned(aligned);
      setNavShift(shift);
      setNavWidth(Math.max(navW, 0));
      // All items must always be visible: if their natural width is larger than the space
      // available, the whole row is scaled down just enough to fit.
      const available = navW - 4;
      if (available > 0) {
        const kids = Array.from(inner.children) as HTMLElement[];
        const natural =
          kids.reduce((sum, el) => sum + el.offsetWidth, 0) +
          2 * Math.max(kids.length - 1, 0);
        setNavScale(natural > available ? Math.max(available / natural, 0.1) : 1);
      }
      if (fontsSettled) {
        setNavReady(true);
        // remember the settled layout so the next reload can paint it immediately
        saveNavLayout(pathnameRef.current, {
          vc: visibleNavItems.length,
          w: Math.max(navW, 0),
          al: aligned,
          sh: shift,
        });
      }
    };
    observer = new ResizeObserver(measure);
    measure();
    observer.observe(header);
    observer.observe(left);
    observer.observe(right);
    Array.from(inner.children).forEach((child) => observer?.observe(child));
    document.fonts?.ready.then(() => {
      fontsSettled = true;
      measure();
    });
    const failSafe = window.setTimeout(() => {
      fontsSettled = true;
      measure();
      setNavReady(true);
    }, 250);
    window.addEventListener("sohozkaj:content-width", measure);
    let tries = 0;
    const poll = window.setInterval(() => {
      tries += 1;
      measure();
      if (watched || tries >= 20) {
        window.clearInterval(poll);
      }
    }, 250);
    return () => {
      window.clearTimeout(failSafe);
      window.clearInterval(poll);
      observer?.disconnect();
      window.removeEventListener("sohozkaj:content-width", measure);
    };
    // re-measure when the user hides/shows a menu item (the set of items changed)
  }, [hiddenNavKey]);
  /* ------------------------------------------------------------------ */
  /* Application language                                               */
  /* ------------------------------------------------------------------ */
  const changeLanguage = (targetLang: "EN" | "BN") => {
    setLocale(targetLang === "BN" ? "bn" : "en");
  };
  /* ------------------------------------------------------------------ */
  /* Keyboard                                                           */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setIsSearchOpen(false);
        setDropdownOpen(false);
        setOpenMenu(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);
  /* ------------------------------------------------------------------ */
  /* Profile dropdown outside click                                     */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    if (!dropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [dropdownOpen]);
  /* ------------------------------------------------------------------ */
  /* Actions                                                            */
  /* ------------------------------------------------------------------ */
  // Warm the AI Editor recent images in the background, so the page opens with them already there.
  const warmRouter = useRouter();
  useEffect(() => {
    let idleHandle = 0;
    const timer = window.setTimeout(() => {
      // Light-weight warm-up only (files are downloaded and cached, nothing is run or drawn):
      // the AI Editor page code + its recent photos, so the first click opens it at once.
      // Skipped on slow networks and when the browser's data saver is on.
      const connection = (navigator as unknown as {
        connection?: { saveData?: boolean; effectiveType?: string };
      }).connection;
      const slow =
        connection?.saveData === true ||
        connection?.effectiveType === "slow-2g" ||
        connection?.effectiveType === "2g" ||
        connection?.effectiveType === "3g";
      const warm = () => {
        if (!slow) warmRouter.prefetch("/ai-editor");
        prefetchAiEditorGenerations();
      };
      const idle = (window as unknown as {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      }).requestIdleCallback;
      if (idle) idleHandle = idle(warm, { timeout: 4000 });
      else warm();
    }, 1500);
    return () => {
      window.clearTimeout(timer);
      const cancel = (window as unknown as { cancelIdleCallback?: (h: number) => void })
        .cancelIdleCallback;
      if (idleHandle && cancel) cancel(idleHandle);
    };
  }, [warmRouter]);
  const handleLogout = () => {
    clearMyFilesDataCache();
    clearAiEditorGenerationsCache();
    void logoutClientSession().finally(() => {
      setUser(null);
      window.location.replace("/login");
    });
  };
  const getInitials = (name?: string) => {
    if (!name) return "U";
    const parts = name.trim().split(" ");
    if (parts.length === 1) {
      return parts[0].substring(0, 2).toUpperCase();
    }
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };
  const isActive = (prefix: string) =>
    pathname === prefix || !!pathname?.startsWith(`${prefix}/`);
  const menuSetter = (id: string) => (v: boolean) =>
    setOpenMenu((cur) => (v ? id : cur === id ? null : cur));
  const iconButton =
    "flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[color:var(--t-line-2)] bg-[color:var(--t-card)] text-[color:var(--t-ink-2)] outline-none transition-colors hover:border-[color:var(--t-accent)]/50 hover:bg-[color:var(--t-hover)] hover:text-[color:var(--t-ink)] focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40";
  const profileLinkClass =
    "flex items-center gap-2.5 rounded-lg px-3 py-2 font-medium text-[color:var(--t-ink-2)] transition-colors hover:bg-[color:var(--t-hover)] hover:text-[color:var(--t-ink)]";
  return (
    <>
      {/* স্কেল চালু থাকলে এই র‍্যাপার স্কেল-করা উচ্চতা ধরে রাখে ও sticky থাকে */}
      <div
        className={
          scaleWithZoom ? "nav-zoom-wrap sticky top-0 z-50" : "contents"
        }
      >
        <header
          ref={headerRef}
          className={`navbar-font ${scaleWithZoom ? "nav-zoom-header " : ""}sticky top-0 z-50 flex h-16 w-full items-center justify-between gap-2 border-b border-[color:var(--t-line-2)] bg-gradient-to-b from-[color:var(--t-bg-3)] to-[color:var(--t-nav-end)] px-3 shadow-[0_8px_20px_-14px_color-mix(in_srgb,var(--t-ink)_30%,transparent)] backdrop-blur-md sm:gap-3 sm:px-6`}
        >
          {/* ------------------------------------------------------------ */}
          {/* Left: Logo                                                   */}
          {/* ------------------------------------------------------------ */}

          <div
            ref={leftRef}
            className="flex min-w-0 shrink items-center gap-2 sm:gap-2.5"
          >
            <Link href="/" className="flex min-w-0 shrink items-center gap-2.5">
              <SiteBrandLogo width={140} height={45} className="h-[40px] w-auto" />
            </Link>

            <Link
              href="/dashboard"
              aria-label={t("Dashboard")}
              title={t("Dashboard")}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 ${isActive("/dashboard") ? "border-[color:var(--t-line-2)] bg-[color:var(--t-nav-active)] text-[color:var(--t-ink)]" : "border-[color:var(--t-line-2)] bg-[color:var(--t-card)] text-[color:var(--t-ink-2)] hover:border-[color:var(--t-accent)]/50 hover:bg-[color:var(--t-hover)] hover:text-[color:var(--t-ink)]"}`}
            >
              <DashboardGridIcon size={20} />
            </Link>
          </div>

          {/* The tool links (Image edit ... Games) now live in the sidebar, so the middle stays clean. */}

          {/* ------------------------------------------------------------ */}
          {/* Right                                                        */}
          {/* ------------------------------------------------------------ */}

          <div
            ref={rightRef}
            className="flex shrink-0 items-center gap-1.5 sm:gap-2"
          >
            {/* Search: a wide search bar on large screens, just an icon on small ones */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-[color:var(--t-line-2)] bg-[color:var(--t-card)] text-[color:var(--t-ink-3)] outline-none transition-colors hover:border-[color:var(--t-accent)]/50 hover:bg-[color:var(--t-hover)] hover:text-[color:var(--t-ink)] focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 lg:w-[340px] lg:justify-start lg:px-3.5 xl:w-[440px] sm:mr-2"
                aria-label={t("Search")}
                aria-expanded={isSearchOpen}
              >
                <Search size={22} className="shrink-0 text-[color:var(--t-ink-2)]" />
                <span className="hidden truncate text-[15px] font-medium lg:inline">
                  {t("Search tools and features...")}
                </span>
              </button>
            </div>

            {/* Language switcher */}
            <div className="hidden shrink-0 items-center rounded-lg bg-[color:var(--t-card-3)] p-0.5 ring-1 ring-[color:var(--t-line-2)] text-sm font-semibold lg:inline-flex">
              <button
                type="button"
                onClick={() => changeLanguage("EN")}
                className={`cursor-pointer rounded-md px-2.5 py-1 transition-all duration-150 ${
                  locale === "en"
                    ? "bg-[color:var(--t-accent)] text-white shadow-sm"
                    : "text-[color:var(--t-ink-2)] hover:text-[color:var(--t-ink)]"
                }`}
              >
                <DT>{"EN\n              "}</DT>
              </button>

              <button
                type="button"
                onClick={() => changeLanguage("BN")}
                className={`cursor-pointer rounded-md px-2.5 py-1 transition-all duration-150 ${
                  locale === "bn"
                    ? "bg-[color:var(--t-accent)] text-white shadow-sm"
                    : "text-[color:var(--t-ink-2)] hover:text-[color:var(--t-ink)]"
                }`}
              >
                <DT>{"\u09AC\u09BE\u0982\n              "}</DT>
              </button>
            </div>

            {/* Profile */}
            <div className="relative z-50 shrink-0" ref={profileRef}>
              <button
                type="button"
                onClick={() => setDropdownOpen(!dropdownOpen)}
                aria-haspopup="true"
                aria-expanded={dropdownOpen}
                className="flex cursor-pointer items-center gap-2 rounded-lg border border-[color:var(--t-line-2)] bg-[color:var(--t-card)] py-1 pl-1 pr-1 text-left outline-none transition-colors hover:border-[color:var(--t-accent)]/50 hover:bg-[color:var(--t-hover)] focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 sm:pr-2"
              >
                <div className="user-avatar-bg flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[color:var(--t-ink)] text-sm font-bold uppercase text-white ring-1 ring-[color:var(--t-accent)]/50">
                  {user?.profileImageUrl ? (
                    <img
                      src={`${user.profileImageUrl}${
                        user.updatedAt
                          ? `${user.profileImageUrl.includes("?") ? "&" : "?"}v=${encodeURIComponent(user.updatedAt)}`
                          : ""
                      }`}
                      alt={`${user?.fullName || t("User")} profile photo`}
                      className="h-full w-full object-cover"
                      onError={(event) => {
                        event.currentTarget.style.display = "none";
                      }}
                    />
                  ) : (
                    <span className="user-pre" data-k={userHydrated ? 1 : 0}>
                      {userHydrated ? getInitials(user?.fullName) : null}
                    </span>
                  )}
                </div>

                <div className="hidden flex-col leading-tight min-[2200px]:flex">
                  <span
                    className="user-name-pre max-w-[120px] truncate text-sm font-semibold text-[color:var(--t-ink)]"
                    data-k={userHydrated ? 1 : 0}
                  >
                    {userHydrated ? (
                      <DT>{user?.fullName || "User Account"}</DT>
                    ) : null}
                  </span>

                  {!hideAccountContact && (
                    <span
                      className="user-sub-pre max-w-[120px] truncate text-[13px] text-[color:var(--t-ink-3)]"
                      data-k={userHydrated ? 1 : 0}
                    >
                      {userHydrated ? (
                        <DT>{user?.phoneNumber || user?.email || "User"}</DT>
                      ) : null}
                    </span>
                  )}
                </div>

                <ChevronDown
                  size={14}
                  className={`hidden shrink-0 text-[color:var(--t-muted)] transition-transform duration-200 sm:block ${dropdownOpen ? "rotate-180" : ""}`}
                />
              </button>

              {/* -------------------------------------------------------- */}
              {/* Profile Dropdown                                         */}
              {/* -------------------------------------------------------- */}

              {dropdownOpen && (
                <div className="absolute right-0 z-[100] mt-2 w-64 max-w-[calc(100vw-1.5rem)] rounded-xl border-2 border-[color:var(--t-accent)] bg-[color:var(--t-pop)] p-1.5 text-[15px] shadow-xl animate-in fade-in duration-150">
          <span aria-hidden="true" className="pointer-events-none absolute -top-[7px] right-6 h-3 w-3 rotate-45 border-l-2 border-t-2 border-[color:var(--t-accent)] bg-[color:var(--t-pop)]" />
                  {/* User info */}
                  <div className="mb-1 border-b border-[color:var(--t-line)] px-3 pb-2.5 pt-2">
                    <p className="truncate font-semibold text-[color:var(--t-ink)]">
                      <DT>{user?.fullName || "User Account"}</DT>
                    </p>

                    {!hideAccountContact && (
                      <p className="mt-0.5 truncate text-sm text-[color:var(--t-muted)]">
                        <DT>{user?.phoneNumber || user?.email || "User"}</DT>
                      </p>
                    )}
                  </div>

                  {/* Language */}
                  <div className="mb-1 flex items-center justify-between gap-2 px-3 py-2 lg:hidden">
                    <span className="font-medium text-[color:var(--t-ink-2)]">
                      <DT>{"Language"}</DT>
                    </span>

                    <div className="inline-flex items-center rounded-lg bg-[color:var(--t-card-3)] p-0.5 text-sm font-semibold">
                      <button
                        type="button"
                        onClick={() => changeLanguage("EN")}
                        className={`cursor-pointer rounded-md px-2.5 py-1 transition-all duration-150 ${
                          locale === "en"
                            ? "bg-[color:var(--t-card)] text-[color:var(--t-ink)] shadow-sm"
                            : "text-[color:var(--t-ink-2)] hover:text-[color:var(--t-ink)]"
                        }`}
                      >
                        <DT>{"EN\n                      "}</DT>
                      </button>

                      <button
                        type="button"
                        onClick={() => changeLanguage("BN")}
                        className={`cursor-pointer rounded-md px-2.5 py-1 transition-all duration-150 ${
                          locale === "bn"
                            ? "bg-[color:var(--t-card)] text-[color:var(--t-ink)] shadow-sm"
                            : "text-[color:var(--t-ink-2)] hover:text-[color:var(--t-ink)]"
                        }`}
                      >
                        <DT>{"\u09AC\u09BE\u0982\n                      "}</DT>
                      </button>
                    </div>
                  </div>

                  {/* Dashboard */}
                  <Link
                    href="/dashboard"
                    onClick={() => setDropdownOpen(false)}
                    className={`${profileLinkClass} ${isActive("/dashboard") ? "bg-[color:var(--t-highlight)] text-[color:var(--t-accent-dark)]" : ""}`}
                  >
                    <DashboardGridIcon
                      size={16}
                      className={
                        isActive("/dashboard")
                          ? "text-[color:var(--t-accent-dark)]"
                          : "text-[color:var(--t-muted)]"
                      }
                    />
                    <DT>{"Dashboard\n                  "}</DT>
                  </Link>

                  {/* My Profile */}
                  <Link
                    href="/profile"
                    onClick={() => setDropdownOpen(false)}
                    className={profileLinkClass}
                  >
                    <UserIcon size={15} className="text-[color:var(--t-muted)]" />
                    <DT>{"My Profile\n                  "}</DT>
                  </Link>

                  {/* Subscription */}
                  <Link
                    href="/subscription"
                    onClick={() => setDropdownOpen(false)}
                    className={profileLinkClass}
                  >
                    <CreditCard size={15} className="text-[color:var(--t-muted)]" />
                    <DT>{"Subscription\n                  "}</DT>
                  </Link>

                  {brandActive && (
                    <Link href="/shop-inbox" onClick={() => setDropdownOpen(false)} className={profileLinkClass}>
                      <CreditCard size={15} className="text-[color:var(--t-muted)]" />
                      গ্রাহকের ফাইল
                    </Link>
                  )}

                  {/* My Brand */}
                  <Link
                    href="/my-brand"
                    onClick={() => setDropdownOpen(false)}
                    className={`${profileLinkClass} ${isActive("/my-brand") ? "bg-[color:var(--t-highlight)] text-[color:var(--t-accent-dark)]" : ""}`}
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 text-[#3B2A0B] shadow-[0_2px_6px_-1px_rgba(180,120,10,0.55),inset_0_1px_0_rgba(255,255,255,0.55)] ring-1 ring-amber-700/30"
                    >
                      <Crown size={13} strokeWidth={2.4} />
                    </span>
                    <DT>{"My Brand\n                  "}</DT>
                  </Link>

                  {/* Settings */}
                  <Link
                    href="/settings"
                    onClick={() => setDropdownOpen(false)}
                    className={profileLinkClass}
                  >
                    <Settings size={15} className="text-[color:var(--t-muted)]" />
                    <DT>{"Settings\n                  "}</DT>
                  </Link>

                  {/* Divider */}
                  <div className="my-1 border-t border-[color:var(--t-line)]" />

                  {/* Logout */}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left font-semibold text-red-600 transition-colors hover:bg-red-50"
                  >
                    <LogOut size={15} />
                    <DT>{"Logout\n                  "}</DT>
                  </button>
                </div>
              )}
            </div>

            {/* Menu drawer trigger */}
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className={iconButton}
              aria-label={t("Open Menu")}
              title={t("Menu")}
            >
              <PanelRightOpen size={18} />
            </button>
          </div>
        </header>
      </div>

      {/* -------------------------------------------------------------- */}
      {/* Search Modal                                                   */}
      {/* -------------------------------------------------------------- */}

      {isSearchOpen && (
        <div className="navbar-font fixed inset-0 z-[200] flex items-start justify-center bg-[color:var(--t-ink)]/40 px-4 pt-[14vh] backdrop-blur-sm animate-in fade-in duration-200">
          <div
            className="absolute inset-0"
            onClick={() => setIsSearchOpen(false)}
          />

          <div className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] shadow-xl">
            {/* Input row */}
            <div className="flex items-center gap-3 border-b border-[color:var(--t-line)] px-5 py-4">
              <Search size={18} className="shrink-0 text-[color:var(--t-accent)]" />

              <input
                type="text"
                autoFocus
                placeholder={t("Search tools and features...")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full min-w-0 bg-transparent text-[17px] font-medium text-[color:var(--t-ink)] placeholder-[color:var(--t-muted-2)] focus:outline-none"
              />

              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                className="cursor-pointer rounded-md border border-[color:var(--t-line)] bg-[color:var(--t-card-2)] px-2 py-1 text-[13px] font-bold text-[color:var(--t-muted)] transition-colors hover:bg-[color:var(--t-hover)] hover:text-[color:var(--t-ink-2)]"
              >
                <DT>{"Esc\n              "}</DT>
              </button>
            </div>

            {/* Body */}
            {normalizedSearchQuery ? (
              <div className="scroll max-h-[min(420px,55vh)] overflow-y-auto p-2">
                {pageResults.length + searchResults.length > 0 ? (
                  <div className="space-y-1">
                    {pageResults.map((page) => {
                      const PageIcon = page.icon;
                      return (
                        <Link
                          key={page.href}
                          href={page.href}
                          onClick={() => {
                            setIsSearchOpen(false);
                            setSearchQuery("");
                          }}
                          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[color:var(--t-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
                        >
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center">
                            <PageIcon size={36} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-base font-bold text-[color:var(--t-ink)]">
                              {page.customName ? page.customName : <DT>{page.name}</DT>}
                            </span>
                            {page.badge ? (
                              <span className="mt-0.5 block text-[13px] font-medium text-[color:var(--t-muted)]">
                                {page.badge}
                              </span>
                            ) : null}
                          </span>
                          <span className="shrink-0 rounded-md bg-[color:var(--t-card-3)] px-2 py-1 text-[12px] font-bold text-[color:var(--t-muted)]">
                            <DT>{"Open\n                          "}</DT>
                          </span>
                        </Link>
                      );
                    })}
                    {searchResults.map((tool) => {
                      const ToolIcon = tool.icon;
                      return (
                        <Link
                          key={tool.id}
                          href={`/seba-lagbe-tools/${getToolSlug(tool)}`}
                          onClick={() => {
                            setIsSearchOpen(false);
                            setSearchQuery("");
                          }}
                          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[color:var(--t-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
                        >
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${tool.bgColor}`}
                          >
                            <ToolIcon size={24} />
                          </span>

                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-base font-bold text-[color:var(--t-ink)]">
                              {<DT>{tool.name}</DT>}
                            </span>

                            <span className="mt-0.5 block truncate text-[13px] font-medium text-[color:var(--t-muted)]">
                              {tool.category}
                              {tool.access === "paid" ? (
                                <DT>{" • Paid"}</DT>
                              ) : (
                                <DT>{" • Free"}</DT>
                              )}
                              {tool.badge ? (
                                <DT>{` • ${tool.badge}`}</DT>
                              ) : (
                                <DT>{""}</DT>
                              )}
                            </span>
                          </span>

                          <span className="shrink-0 rounded-md bg-[color:var(--t-card-3)] px-2 py-1 text-[12px] font-bold text-[color:var(--t-muted)]">
                            <DT>{"Open\n                          "}</DT>
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-col items-center px-6 py-12 text-center">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[color:var(--t-card-3)] text-[color:var(--t-muted)]">
                      <Search size={20} />
                    </span>

                    <p className="mt-4 text-base font-black text-[color:var(--t-ink)]">
                      <DT>{"No matching tools found\n                    "}</DT>
                    </p>

                    <p className="mt-1 text-sm font-medium text-[color:var(--t-muted)]">
                      <DT>
                        {
                          "Try another tool name, category, or keyword.\n                    "
                        }
                      </DT>
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center px-6 py-12 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[color:var(--t-accent-soft)] text-[color:var(--t-accent)] ring-1 ring-inset ring-[color:var(--t-accent-border)]">
                  <Search size={20} />
                </span>

                <p className="mt-4 text-base font-black text-[color:var(--t-ink)]">
                  <DT>{"Search tools and features\n                "}</DT>
                </p>

                <p className="mt-1 text-sm font-medium text-[color:var(--t-muted)]">
                  <DT>
                    {"Start typing to find what you need.\n                "}
                  </DT>
                </p>
              </div>
            )}

            {/* Footer */}
            <div className="flex items-center justify-between gap-3 border-t border-[color:var(--t-line)] bg-[color:var(--t-card-2)] px-5 py-3 text-[13px] font-semibold text-[color:var(--t-muted)]">
              <span>
                <DT>{"Press Esc to close"}</DT>
              </span>

              <span className="flex shrink-0 items-center gap-1 font-mono">
                <Command size={10} />
                <DT>{"K\n              "}</DT>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* -------------------------------------------------------------- */}
      {/* Sidebar Drawer                                                 */}
      {/* -------------------------------------------------------------- */}

      <DashboardSidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        user={user}
        onLogout={handleLogout}
      />
    </>
  );
}
