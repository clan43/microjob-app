"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { fetchAuthMe, getClientAuthHeaders } from "@/lib/clientAuth";
import {
  normalizeUserBrandToolPreferences,
  type UserBrandToolPreference,
} from "@/app/_lib/userBrandTools";
import {
  normalizeUserBrandNavLabels,
  type UserBrandNavLabel,
} from "@/app/_lib/userBrandNav";
import {
  DEFAULT_DASHBOARD_BANNER_SETTINGS,
  normalizeUserDashboardBannerSettings,
  type UserDashboardBannerSettings,
} from "@/app/_lib/userBrandDashboard";

/**
 * The ONE place every page reads the logged-in user's own brand from.
 *
 *  - It asks /api/user/brand once (cached for a minute) and only for a signed-in
 *    normal user, never for visitors, admins, login pages or the admin workspace.
 *  - `active` is true only while the user's Branding Unlock package is running
 *    (decided by the server). When it is false, `brand` is null and every
 *    switch is "on", so the site looks exactly like it does for everybody else.
 *  - Nothing here changes the global site settings, other users or public pages.
 *
 * Later steps (navbar, tab title, footer, tool names, outputs) read `useUserBrand()`.
 */

export type UserBrandSwitches = {
  showWhatsappBall: boolean;
  showAdminChatBall: boolean;
  showFooterCredit: boolean;
  showPopups: boolean;
};

export type UserBrandView = {
  brandName: string;
  tagline: string;
  logoUrl: string;
  phone: string;
  email: string;
  address: string;
  website: string;
  primaryColor: string;
  footerText: string;
};

export const ALL_SWITCHES_ON: UserBrandSwitches = {
  showWhatsappBall: true,
  showAdminChatBall: true,
  showFooterCredit: true,
  showPopups: true,
};

export type UserBrandContextValue = {
  /** The first answer (or "not applicable") has arrived. */
  ready: boolean;
  /** Branding Unlock is running for this signed-in user. */
  active: boolean;
  /** The user's saved brand, only while active; otherwise null. */
  brand: UserBrandView | null;
  /** Switches that may be applied right now (all on when not active). */
  switches: UserBrandSwitches;
  /** User-specific tool labels, visibility and order; empty unless unlocked. */
  toolPreferences: UserBrandToolPreference[];
  /** User-specific top-bar menu names; empty unless unlocked. */
  navLabels: UserBrandNavLabel[];
  /** User-specific dashboard hero/banner layout; defaults are used unless unlocked. */
  dashboardSettings: UserDashboardBannerSettings;
  /** Reload from the server (used after the user saves on /my-brand). */
  refresh: () => Promise<void>;
};

const FALLBACK: UserBrandContextValue = {
  ready: false,
  active: false,
  brand: null,
  switches: ALL_SWITCHES_ON,
  toolPreferences: [],
  navLabels: [],
  dashboardSettings: DEFAULT_DASHBOARD_BANNER_SETTINGS,
  refresh: async () => undefined,
};

const UserBrandContext = createContext<UserBrandContextValue>(FALLBACK);

/** Safe to call anywhere: outside the provider it simply reports "no brand, everything on". */
export function useUserBrand(): UserBrandContextValue {
  return useContext(UserBrandContext);
}

/** Fired by /my-brand after a save so the rest of the screen updates without a reload. */
export const BRAND_CHANGED_EVENT = "sebalagbe:user-brand-changed";
export function announceBrandChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(BRAND_CHANGED_EVENT));
}

const CACHE_KEY = "sebalagbe:user-brand-switches:v2";
const REFETCH_AFTER_MS = 60_000;
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function isRestrictedPath(pathname: string | null) {
  if (!pathname) return true;
  return (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/forgot-password" ||
    pathname === "/login-success" ||
    pathname.startsWith("/ai-editor/mobile-upload/")
  );
}

function asString(value: unknown) {
  return typeof value === "string" ? value : "";
}

function toView(raw: any): UserBrandView {
  return {
    brandName: asString(raw?.brandName),
    tagline: asString(raw?.tagline),
    logoUrl: asString(raw?.logoUrl),
    phone: asString(raw?.phone),
    email: asString(raw?.email),
    address: asString(raw?.address),
    website: asString(raw?.website),
    primaryColor: asString(raw?.primaryColor),
    footerText: asString(raw?.footerText),
  };
}

function toSwitches(raw: any): UserBrandSwitches {
  return {
    showWhatsappBall: raw?.showWhatsappBall !== false,
    showAdminChatBall: raw?.showAdminChatBall !== false,
    showFooterCredit: raw?.showFooterCredit !== false,
    showPopups: raw?.showPopups !== false,
  };
}

function cachedUserId(): string {
  try {
    const raw = window.localStorage.getItem("user");
    const parsed = raw ? JSON.parse(raw) : null;
    return String(parsed?.id || parsed?._id || "");
  } catch {
    return "";
  }
}

type BrandCache = {
  switches: UserBrandSwitches;
  dashboardSettings: UserDashboardBannerSettings;
  toolPreferences: UserBrandToolPreference[];
};

function readBrandCache(): BrandCache | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const uid = cachedUserId();
    // Only reuse it for the same signed-in account.
    if (!uid || parsed?.uid !== uid) return null;
    return {
      switches: toSwitches(parsed.switches),
      dashboardSettings: normalizeUserDashboardBannerSettings(parsed.dashboardSettings),
      toolPreferences: normalizeUserBrandToolPreferences(parsed.toolPreferences),
    };
  } catch {
    return null;
  }
}

function writeBrandCache(uid: string, cache: BrandCache | null) {
  try {
    if (!uid || !cache) window.localStorage.removeItem(CACHE_KEY);
    else window.localStorage.setItem(CACHE_KEY, JSON.stringify({ uid, ...cache }));
  } catch {
    /* storage unavailable: harmless, the server answer still applies */
  }
}

export function UserBrandProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [state, setState] = useState<Omit<UserBrandContextValue, "refresh">>({
    ready: false,
    active: false,
    brand: null,
    switches: ALL_SWITCHES_ON,
    toolPreferences: [],
    navLabels: [],
    dashboardSettings: DEFAULT_DASHBOARD_BANNER_SETTINGS,
  });
  const lastFetchRef = useRef(0);
  const lastUidRef = useRef("");
  const inflightRef = useRef<Promise<void> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Before the first paint, reuse the last known switches and dashboard banner settings of this
  // same account so a switched-off extra or a custom banner does not flash the default look
  // for a moment on every page load.
  useIsoLayoutEffect(() => {
    const cached = readBrandCache();
    if (cached) {
      setState((current) =>
        current.ready
          ? current
          : {
              ...current,
              switches: cached.switches,
              dashboardSettings: cached.dashboardSettings,
              // the saved tool order/names too, so the dashboard does not flash the default order first
              toolPreferences: cached.toolPreferences,
            },
      );
    }
  }, []);

  // Put the chosen colour theme on <html> (globals.css has the colours as --t-* variables).
  // The cached value is used until the server answer is in; without an active package it is default.
  const siteTheme = state.ready && !state.active ? "default" : state.dashboardSettings.siteTheme;
  useIsoLayoutEffect(() => {
    const root = document.documentElement;
    if (siteTheme && siteTheme !== "default") root.setAttribute("data-site-theme", siteTheme);
    else root.removeAttribute("data-site-theme");
  }, [siteTheme]);

  const load = useCallback(async (force: boolean) => {
    if (inflightRef.current) return inflightRef.current;

    const run = async () => {
      let uid = "";
      try {
        const me = await fetchAuthMe();
        const data = await me.json().catch(() => ({}));
        const isUser = me.ok && data?.user?.role === "user";
        uid = isUser ? String(data?.user?.id || data?.user?._id || "") : "";
        // fetchAuthMe is cached, so this check is cheap. A different account (logout then
        // login) always reloads; the same account reloads at most once a minute.
        const fresh = Date.now() - lastFetchRef.current < REFETCH_AFTER_MS;
        if (!force && fresh && uid === lastUidRef.current) return;
        if (!isUser) {
          writeBrandCache("", null);
          lastUidRef.current = "";
          lastFetchRef.current = Date.now();
          if (mountedRef.current) setState({ ready: true, active: false, brand: null, switches: ALL_SWITCHES_ON, toolPreferences: [], navLabels: [], dashboardSettings: DEFAULT_DASHBOARD_BANNER_SETTINGS });
          return;
        }

        const response = await fetch("/api/user/brand", {
          credentials: "include",
          cache: "no-store",
          headers: getClientAuthHeaders(),
        });
        if (response.status === 401 || response.status === 403) {
          writeBrandCache("", null);
          lastUidRef.current = "";
          lastFetchRef.current = Date.now();
          if (mountedRef.current) setState({ ready: true, active: false, brand: null, switches: ALL_SWITCHES_ON, toolPreferences: [], navLabels: [], dashboardSettings: DEFAULT_DASHBOARD_BANNER_SETTINGS });
          return;
        }
        const payload = await response.json().catch(() => null);
        if (!response.ok || !payload?.success) return; // keep what we have, retry on a later page

        const active = payload.unlocked === true;
        // The server decides: effectiveSwitches is all-on whenever the package is not active.
        const switches = active ? toSwitches(payload.effectiveSwitches) : ALL_SWITCHES_ON;
        const dashboardSettings = active
          ? normalizeUserDashboardBannerSettings(payload.dashboardSettings)
          : DEFAULT_DASHBOARD_BANNER_SETTINGS;
        const toolPreferences = active ? normalizeUserBrandToolPreferences(payload.toolPreferences) : [];
        writeBrandCache(uid, active ? { switches, dashboardSettings, toolPreferences } : null);
        lastUidRef.current = uid;
        lastFetchRef.current = Date.now();
        if (mountedRef.current) {
          setState({
            ready: true,
            active,
            brand: active ? toView(payload.liveBrand) : null,
            switches,
            // Saved preferences only affect the current screen while Branding Unlock is active.
            toolPreferences,
            navLabels: active ? normalizeUserBrandNavLabels(payload.navLabels) : [],
            dashboardSettings,
          });
        }
      } catch {
        /* offline or a server hiccup: keep the current state, try again later */
      }
    };

    const promise = run().finally(() => {
      if (inflightRef.current === promise) inflightRef.current = null;
    });
    inflightRef.current = promise;
    return promise;
  }, []);

  const refresh = useCallback(() => load(true), [load]);

  useEffect(() => {
    if (isRestrictedPath(pathname)) return;
    void load(false);
  }, [pathname, load]);

  useEffect(() => {
    const onChanged = () => void load(true);
    const onVisible = () => {
      if (document.visibilityState === "visible" && !isRestrictedPath(window.location.pathname)) void load(false);
    };
    window.addEventListener(BRAND_CHANGED_EVENT, onChanged);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener(BRAND_CHANGED_EVENT, onChanged);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  const value = useMemo<UserBrandContextValue>(() => ({ ...state, refresh }), [state, refresh]);
  return <UserBrandContext.Provider value={value}>{children}</UserBrandContext.Provider>;
}
