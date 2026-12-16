"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import ShopPageSection from "./ShopPageSection";
import InvoiceSettingsSection from "./InvoiceSettingsSection";
import BannerImageCropper, { type BannerCropLayout } from "./BannerImageCropper";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  CheckCircle2,
  Crown,
  FileText,
  Eye,
  EyeOff,
  ImagePlus,
  ListOrdered,
  Loader2,
  LockKeyhole,
  Monitor,
  Palette,
  Receipt,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Store,
  Trash2,
  Type,
} from "lucide-react";
import DashboardNavbar from "../dashboard/_components/DashboardNavbar";
import { useI18n } from "@/components/i18n/I18nProvider";
import { getClientAuthHeaders } from "@/lib/clientAuth";
import { announceBrandChanged, useUserBrand } from "@/app/_components/UserBrandProvider";
import { toolsData } from "@/app/_components/toolsData";
import {
  normalizeUserBrandToolPreferences,
  type UserBrandToolPreference,
} from "@/app/_lib/userBrandTools";
import {
  NAV_LABEL_DEFAULTS,
  NAV_LABEL_MAX_LENGTH,
  normalizeUserBrandNavLabels,
  type UserBrandNavLabel,
} from "@/app/_lib/userBrandNav";
import {
  BANNER_BUTTON_PAGES,
  BANNER_LIMITS,
  DASHBOARD_THEMES,
  DASHBOARD_THEME_IDS,
  SITE_THEMES,
  SITE_THEME_IDS,
  DEFAULT_DASHBOARD_BANNER_SETTINGS,
  bannerSettingsEqual,
  normalizeUserDashboardBannerSettings,
  pickEditableBannerSettings,
  validateUserDashboardBannerSettings,
  type BannerButtonType,
  type UserDashboardBannerSettings,
} from "@/app/_lib/userBrandDashboard";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */
const TEXT_KEYS = ["brandName", "tagline", "phone", "email", "address", "website", "primaryColor", "footerText"] as const;
type TextKey = (typeof TEXT_KEYS)[number];
type Brand = Record<TextKey, string> & { logoUrl: string };
type FieldErrors = Partial<Record<TextKey, string>>;

const SWITCH_KEYS = ["showWhatsappBall", "showAdminChatBall", "showFooterCredit", "showPopups"] as const;
type SwitchKey = (typeof SWITCH_KEYS)[number];
type Switches = Record<SwitchKey, boolean>;
const ALL_ON: Switches = { showWhatsappBall: true, showAdminChatBall: true, showFooterCredit: true, showPopups: true };

function normalizeSwitches(input: Partial<Record<SwitchKey, unknown>> | undefined): Switches {
  const out: Switches = { ...ALL_ON };
  if (!input) return out;
  for (const key of SWITCH_KEYS) if (input[key] === false) out[key] = false;
  return out;
}

type BrandApiResponse = {
  success?: boolean;
  switches?: Partial<Record<SwitchKey, unknown>>;
  unlocked?: boolean;
  expiresAt?: string | null;
  brand?: Partial<Brand>;
  message?: string;
  code?: string;
  errors?: FieldErrors;
  logoUrl?: string;
  bannerImageUrl?: string;
  toolPreferences?: UserBrandToolPreference[];
  navLabels?: UserBrandNavLabel[];
  dashboardSettings?: Partial<UserDashboardBannerSettings>;
};

const EMPTY_BRAND: Brand = {
  brandName: "",
  tagline: "",
  phone: "",
  email: "",
  address: "",
  website: "",
  primaryColor: "",
  footerText: "",
  logoUrl: "",
};

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_DASHBOARD_IMAGE_BYTES = 4 * 1024 * 1024;
/** The picked picture may be large; it is cropped and compressed (under 4 MB) before upload. */
const MAX_DASHBOARD_PICK_BYTES = 25 * 1024 * 1024;
const DEFAULT_ACCENT = "#dc2626";
const COLOR_PRESETS = ["#dc2626", "#ea580c", "#d97706", "#16a34a", "#0d9488", "#2563eb", "#7c3aed", "#db2777", "#334155"];
const MAX_LENGTH: Record<TextKey, number> = {
  brandName: 60,
  tagline: 120,
  phone: 20,
  email: 120,
  address: 200,
  website: 200,
  primaryColor: 7,
  footerText: 160,
};

function buildToolPreferences(input: unknown): UserBrandToolPreference[] {
  const saved = normalizeUserBrandToolPreferences(input);
  const byId = new Map<string, UserBrandToolPreference>(
    saved.map((item) => [item.toolId, item] as const),
  );
  return toolsData
    .map((tool, originalIndex) => {
      const preference = byId.get(tool.id);
      return {
        toolId: tool.id,
        customName: preference?.customName || "",
        hidden: preference?.hidden === true,
        order: Number.isInteger(preference?.order) ? preference!.order : originalIndex,
        originalIndex,
      };
    })
    .sort((a, b) => a.order - b.order || a.originalIndex - b.originalIndex)
    .map(({ originalIndex: _originalIndex, ...preference }, order) => ({ ...preference, order }));
}

/** navId -> custom name ("" = use the default name). Always has all 8 menu items. */
function buildNavLabelMap(input: unknown): Record<string, string> {
  const map: Record<string, string> = {};
  for (const item of NAV_LABEL_DEFAULTS) map[item.navId] = "";
  for (const item of normalizeUserBrandNavLabels(input)) map[item.navId] = item.customName;
  return map;
}

/** navId -> true when the user hid that item from the top bar. Always has all menu items. */
function buildNavHiddenMap(input: unknown): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const item of NAV_LABEL_DEFAULTS) map[item.navId] = false;
  for (const item of normalizeUserBrandNavLabels(input)) map[item.navId] = item.hidden === true;
  return map;
}

function reorderToolPreferences(
  current: UserBrandToolPreference[],
  fromIndex: number,
  offset: number,
): UserBrandToolPreference[] {
  const toIndex = fromIndex + offset;
  if (toIndex < 0 || toIndex >= current.length) return current;
  const next = [...current];
  [next[fromIndex], next[toIndex]] = [next[toIndex], next[fromIndex]];
  return next.map((item, order) => ({ ...item, order }));
}

/** Moves one tool to an exact position (0-based) and shifts the others. */
function moveToolPreferenceTo(
  current: UserBrandToolPreference[],
  fromIndex: number,
  toIndex: number,
): UserBrandToolPreference[] {
  const target = Math.max(0, Math.min(current.length - 1, toIndex));
  if (fromIndex === target || fromIndex < 0 || fromIndex >= current.length) return current;
  const next = [...current];
  const [item] = next.splice(fromIndex, 1);
  next.splice(target, 0, item);
  return next.map((entry, order) => ({ ...entry, order }));
}

const BN_TO_EN_DIGITS: Record<string, string> = { "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4", "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9" };
const toBnDigitsText = (n: number) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);

/** The serial number of a tool. The user can type a new number (Bangla or English digits) to jump there. */
function SerialInput({
  position,
  max,
  disabled,
  isBn,
  onCommit,
}: {
  position: number;
  max: number;
  disabled: boolean;
  isBn: boolean;
  onCommit: (position: number) => void;
}) {
  const shown = isBn ? toBnDigitsText(position) : String(position);
  const [text, setText] = useState(shown);
  useEffect(() => setText(shown), [shown]);
  const commit = () => {
    const digits = text.replace(/[০-৯]/g, (d) => BN_TO_EN_DIGITS[d]).replace(/\D/g, "");
    const value = parseInt(digits, 10);
    if (!Number.isFinite(value)) {
      setText(shown);
      return;
    }
    const clamped = Math.max(1, Math.min(max, value));
    setText(isBn ? toBnDigitsText(clamped) : String(clamped));
    if (clamped !== position) onCommit(clamped);
  };
  return (
    <input
      type="text"
      inputMode="numeric"
      value={text}
      disabled={disabled}
      maxLength={3}
      aria-label={isBn ? `ক্রম নম্বর (১ থেকে ${toBnDigitsText(max)})` : `Position number (1 to ${max})`}
      title={isBn ? "নম্বর লিখে এন্টার চাপুন — টুলটি সেই জায়গায় চলে যাবে" : "Type a number and press Enter — the tool jumps to that place"}
      onChange={(event) => setText(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.blur();
        } else if (event.key === "Escape") {
          setText(shown);
          event.currentTarget.blur();
        }
      }}
      className="mbp-serial h-7 w-11 rounded-md border border-[color:var(--t-line-2)] bg-white text-center text-[12.5px] font-extrabold tabular-nums text-[color:var(--t-ink)] outline-none transition focus:border-[color:var(--t-accent)] focus:ring-2 focus:ring-[color:var(--t-accent)]/20 disabled:opacity-50"
    />
  );
}

/* ------------------------------------------------------------------ */
/* Page text (Bangla / English), kept local to this page               */
/* ------------------------------------------------------------------ */
const TX = {
  eyebrow: ["ব্র্যান্ডিং", "Branding"],
  title: ["আমার ব্র্যান্ড", "My Brand"],
  subtitle: [
    "আপনার নিজের নাম, লোগো ও রং দিন। এগুলো শুধু আপনার নিজের স্ক্রিনে এবং আপনার তৈরি করা ফাইলে ব্যবহার হবে।",
    "Add your own name, logo and colour. They are used only on your own screens and the files you create.",
  ],
  loading: ["লোড হচ্ছে...", "Loading..."],
  loadFailed: ["ব্র্যান্ডের তথ্য লোড করা যায়নি।", "Could not load your brand."],
  retry: ["আবার চেষ্টা করুন", "Try again"],
  active: ["ব্র্যান্ডিং চালু আছে", "Branding is active"],
  expires: ["মেয়াদ শেষ হবে", "Valid until"],
  lockedTitle: ["ব্র্যান্ডিং আনলক প্যাকেজ প্রয়োজন", "Branding Unlock package required"],
  lockedText: [
    "এই প্যাকেজ নিলে আপনি নিজের ব্যবসার নাম, লোগো ও যোগাযোগের তথ্য নিজের স্ক্রিনে এবং প্রিন্ট, PDF, ইনভয়েস ও ছবির ওয়াটারমার্কে ব্যবহার করতে পারবেন।",
    "With this package you can use your own business name, logo and contact details on your screens and on prints, PDFs, invoices and image watermarks.",
  ],
  lockedExpired: [
    "আপনার ব্র্যান্ডিং প্যাকেজের মেয়াদ শেষ হয়েছে। আপনার সেভ করা তথ্য মুছে যায়নি, আবার প্যাকেজ নিলেই সেগুলো চালু হবে।",
    "Your branding package has expired. Your saved details were not deleted and will work again once you renew.",
  ],
  benefit1: ["নিজের নাম ও লোগো নিজের স্ক্রিনে", "Your name and logo on your own screen"],
  benefit2: ["প্রিন্ট, PDF ও ইনভয়েসে আপনার ব্র্যান্ড", "Your brand on prints, PDFs and invoices"],
  benefit3: ["ছবিতে নিজের ওয়াটারমার্ক", "Your own watermark on photos"],
  benefit4: ["নিজের পছন্দের ব্র্যান্ড কালার", "Your own brand colour"],
  buy: ["প্যাকেজ দেখুন", "View packages"],
  sample: ["নমুনা", "Sample"],
  sampleName: ["আপনার ব্র্যান্ড", "Your Brand"],
  sampleTagline: ["আপনার ট্যাগলাইন এখানে", "Your tagline here"],
  sampleFooter: ["ধন্যবাদ, আবার আসবেন।", "Thank you, visit again."],
  formTitle: ["ব্র্যান্ডের তথ্য", "Brand details"],
  logo: ["লোগো", "Logo"],
  logoHint: ["PNG, JPG বা WEBP, সর্বোচ্চ ২ MB", "PNG, JPG or WEBP, up to 2 MB"],
  logoChoose: ["লোগো বেছে নিন", "Choose logo"],
  logoChange: ["লোগো বদলান", "Change logo"],
  logoRemove: ["লোগো মুছুন", "Remove logo"],
  logoRemoveConfirm: ["আপনার লোগো মুছে ফেলবেন?", "Remove your logo?"],
  logoUploading: ["আপলোড হচ্ছে...", "Uploading..."],
  logoRemoving: ["মুছে ফেলা হচ্ছে...", "Removing..."],
  logoBadType: ["শুধু PNG, JPG বা WEBP লোগো দেওয়া যাবে।", "Only PNG, JPG or WEBP logos are allowed."],
  logoTooBig: ["লোগো ২ MB বা তার চেয়ে ছোট হতে হবে।", "The logo must be 2 MB or smaller."],
  brandName: ["ব্র্যান্ড / ব্যবসার নাম", "Brand / business name"],
  brandNamePh: ["যেমন: রহমান ডিজিটাল সেন্টার", "e.g. Rahman Digital Centre"],
  tagline: ["ট্যাগলাইন (ঐচ্ছিক)", "Tagline (optional)"],
  taglinePh: ["যেমন: সব ডিজিটাল সেবা এক জায়গায়", "e.g. All digital services in one place"],
  phone: ["ফোন নম্বর", "Phone number"],
  phonePh: ["01XXXXXXXXX", "01XXXXXXXXX"],
  email: ["ইমেইল", "Email"],
  emailPh: ["name@example.com", "name@example.com"],
  address: ["ঠিকানা", "Address"],
  addressPh: ["দোকান / অফিসের ঠিকানা", "Shop / office address"],
  website: ["আপনার নিজের ওয়েবসাইট (থাকলে)", "Your own website (if any)"],
  websitePh: ["থাকলে লিখুন, না থাকলে ফাঁকা রাখুন", "Leave empty if you have none"],
  footerText: ["ফুটারের লেখা", "Footer text"],
  footerTextPh: ["যেমন: ধন্যবাদ, আবার আসবেন", "e.g. Thank you, visit again"],
  color: ["ব্র্যান্ড কালার", "Brand colour"],
  colorClear: ["রং বাদ দিন", "No colour"],
  colorHint: ["রং না দিলে সাইটের নিজের রং থাকবে।", "Without a colour, the site's normal colour is used."],
  save: ["সেভ করুন", "Save"],
  saving: ["সেভ হচ্ছে...", "Saving..."],
  unsaved: ["সেভ করা হয়নি", "Not saved yet"],
  upToDate: ["সব তথ্য সেভ আছে", "All changes saved"],
  fixErrors: ["কিছু তথ্য ঠিক নয়। চিহ্নিত ঘরগুলো ঠিক করুন।", "Some details are not valid. Please fix the marked fields."],
  saveFailed: ["সেভ করা যায়নি। আবার চেষ্টা করুন।", "Could not save. Please try again."],
  lockedNow: ["আপনার ব্র্যান্ডিং প্যাকেজ এখন চালু নেই।", "Your branding package is not active."],
  preview: ["লাইভ প্রিভিউ", "Live preview"],
  previewHint: ["লেখার সাথে সাথে এখানে বদলে যাবে।", "Updates as you type."],
  previewBar: ["আপনার স্ক্রিনের উপরের বার", "Top bar on your screen"],
  previewDoc: ["প্রিন্ট / ইনভয়েসের উপরে ও নিচে", "Top and bottom of a print / invoice"],
  yourName: ["আপনার ব্র্যান্ডের নাম", "Your brand name"],
  yourPhone: ["ফোন", "Phone"],
  yourEmail: ["ইমেইল", "Email"],
  yourAddress: ["ঠিকানা", "Address"],
  yourWebsite: ["ওয়েবসাইট", "Website"],
  networkError: ["ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।", "Check your internet connection and try again."],
  extrasTitle: ["স্ক্রিনের বাড়তি জিনিস", "Extras on your screen"],
  extrasHint: [
    "এগুলো শুধু আপনার নিজের স্ক্রিনে চালু বা বন্ধ হবে। অন্য কারো স্ক্রিনে কিছু বদলাবে না। সুইচ দিলেই সেভ হয়ে যায়।",
    "These switch on or off on your own screen only. Nobody else's screen changes. Each switch saves as soon as you tap it.",
  ],
  swWhatsapp: ["WhatsApp সাপোর্ট বল", "WhatsApp support ball"],
  swWhatsappHint: ["নিচে বাঁ পাশের সবুজ WhatsApp বাটন।", "The green WhatsApp button at the bottom left."],
  swChat: ["অ্যাডমিন চ্যাট বল", "Admin chat ball"],
  swChatHint: [
    "অ্যাডমিনের সাথে চ্যাটের ভাসমান বল। বন্ধ থাকলে চ্যাটের নোটিফিকেশনও আসবে না।",
    "The floating ball for chatting with the admin. While it is off, chat alerts stop too.",
  ],
  swFooter: ["ফুটার ক্রেডিট", "Footer credit"],
  swFooterHint: ["ফুটারের \"Design & Developed by\" লেখাটি।", "The \"Design & Developed by\" line in the footer."],
  swPopups: ["পপআপ", "Popups"],
  swPopupsHint: [
    "অ্যাডমিনের পাঠানো পপআপ ও স্বাগত পপআপ। মেয়াদ শেষের সতর্কতা সবসময় দেখাবে।",
    "Popups sent by the admin and the welcome popup. Expiry warnings are always shown.",
  ],
  navTitle: ["উপরের মেনুর নাম বদলান ও লুকান", "Rename or hide the top menu"],
  navHint: [
    "ওয়েবসাইটের উপরের বারে যে মেনুগুলো আছে (যেমন AI Editor, Print Media), সেগুলোর নাম নিজের ইচ্ছামতো দিন। শুধু নাম বদলাবে, লিংক, PRO/FREE ব্যাজ ও পেইড লক আগের মতোই থাকবে। চাইলে যেকোনো মেনু লুকিয়েও রাখতে পারেন। এগুলো শুধু আপনার নিজের স্ক্রিনে দেখাবে।",
    "Give the menus in the top bar (like AI Editor, Print Media) your own names, or hide any of them. Only the text or visibility changes; links, PRO/FREE badges and paid locks stay the same. Visible only on your own screen.",
  ],
  navDefaultLabel: ["ডিফল্ট নাম", "Default name"],
  navNameLabel: ["আপনার দেওয়া নাম", "Your name"],
  navNamePlaceholder: ["ডিফল্ট নাম রাখতে খালি রাখুন", "Leave blank to use the default name"],
  navToolsNote: [
    "এটা খালি রাখলে এখানে আপনার ব্র্যান্ডের নামের সাথে “Tools” দেখাবে।",
    "If left blank, this shows your brand name followed by “Tools”.",
  ],
  navHideLabel: ["উপরের বারে লুকান", "Hide from the top bar"],
  navHiddenNote: [
    "লুকানো থাকলে এই মেনু আপনার উপরের বারে দেখাবে না। (পেইজটি আগের মতোই কাজ করবে।)",
    "While hidden, this item will not show in your top bar. (The page itself still works.)",
  ],
  navHiddenBadge: ["লুকানো", "Hidden"],
  navReset: ["ডিফল্টে ফেরত", "Reset defaults"],
  navSave: ["মেনুর নাম সেভ করুন", "Save menu names"],
  navSaved: ["মেনুর নাম সেভ হয়েছে।", "Menu names saved."],
  navSaveFailed: ["মেনুর নাম সেভ করা যায়নি। আবার চেষ্টা করুন।", "Could not save the menu names. Please try again."],
  toolListTitle: ["টুলের নাম ও তালিকা সাজান", "Customize your tool list"],
  toolListHint: [
    "টুলের নাম বদলান, তালিকা থেকে লুকান অথবা উপরে–নিচে সাজান। এগুলো শুধু আপনার নিজের স্ক্রিনে প্রযোজ্য। লুকালেও সরাসরি লিংক কাজ করবে এবং পেইড টুলের লক আগের মতোই থাকবে।",
    "Rename, hide or reorder tools in your own lists. Hiding only removes a tool from lists; its direct URL still works and paid-tool locks remain unchanged.",
  ],
  toolNameLabel: ["তালিকায় দেখানো নাম", "Name shown in lists"],
  toolNamePlaceholder: ["ডিফল্ট নাম রাখতে খালি রাখুন", "Leave blank to use the default name"],
  toolShown: ["তালিকায় দেখানো হচ্ছে", "Shown in lists"],
  toolHidden: ["শুধু তালিকা থেকে লুকানো", "Hidden from lists only"],
  toolHide: ["তালিকা থেকে লুকান", "Hide from lists"],
  toolShow: ["তালিকায় দেখান", "Show in lists"],
  toolMoveUp: ["উপরে তুলুন", "Move up"],
  toolMoveDown: ["নিচে নামান", "Move down"],
  toolReset: ["ডিফল্টে ফেরত", "Reset defaults"],
  toolSave: ["টুলের তালিকা সেভ করুন", "Save tool list"],
  toolSaving: ["সেভ হচ্ছে...", "Saving..."],
  toolPaidLock: ["পেইড লক অপরিবর্তিত", "Paid lock unchanged"],
  toolSaved: ["টুলের তালিকা সেভ হয়েছে।", "Tool list saved."],
  toolSaveFailed: ["টুলের তালিকা সেভ করা যায়নি। আবার চেষ্টা করুন।", "Could not save the tool list. Please try again."],
  switchOn: ["চালু", "On"],
  switchOff: ["বন্ধ", "Off"],
  switchSaved: ["সুইচ সেভ হয়েছে।", "Switch saved."],
  switchFailed: ["সুইচ সেভ করা যায়নি। আবার চেষ্টা করুন।", "Could not save the switch. Please try again."],
} as const;
type TxKey = keyof typeof TX;
type Tt = (key: TxKey) => string;

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */
const isHex = (value: string) => /^#[0-9a-f]{6}$/i.test(value.trim());

/** White or dark text, whichever is easier to read on the given colour. */
function readableOn(hex: string): string {
  if (!isHex(hex)) return "#ffffff";
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 160 ? "#1f2937" : "#ffffff";
}

function normalizeBrand(input: Partial<Brand> | undefined): Brand {
  const out: Brand = { ...EMPTY_BRAND };
  if (!input) return out;
  for (const key of Object.keys(EMPTY_BRAND) as (keyof Brand)[]) {
    const value = input[key];
    out[key] = typeof value === "string" ? value : "";
  }
  return out;
}

async function readJson(response: Response): Promise<BrandApiResponse> {
  try {
    return (await response.json()) as BrandApiResponse;
  } catch {
    return {};
  }
}

/* ------------------------------------------------------------------ */
/* Live preview                                                        */
/* ------------------------------------------------------------------ */
function LogoOrInitial({ src, name, accent, size }: { src: string; name: string; accent: string; size: number }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (src && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        onError={() => setFailed(true)}
        style={{ height: size, maxWidth: size * 3 }}
        className="w-auto shrink-0 object-contain"
      />
    );
  }
  const initial = (name.trim().charAt(0) || "B").toUpperCase();
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-lg font-bold"
      style={{ height: size, width: size, background: accent, color: readableOn(accent), fontSize: size * 0.48 }}
    >
      {initial}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Dashboard banner layout preview (schematic, scales with its width)  */
/* ------------------------------------------------------------------ */

type BannerLayoutMode = UserDashboardBannerSettings["bannerMode"];

const BANNER_LAYOUT_OPTIONS: {
  mode: BannerLayoutMode;
  bn: string;
  en: string;
  sizeBn: string;
  sizeEn: string;
  needs: "none" | "logo" | "image";
  noteBn: string;
  noteEn: string;
}[] = [
  { mode: "features", bn: "আগের AI ফিচার কার্ড", en: "Default AI feature card", sizeBn: "ছবি লাগবে না", sizeEn: "No image needed", needs: "none", noteBn: "ডান পাশে আগের মতো AI টুলের কার্ড থাকবে।", noteEn: "The usual AI tools card stays on the right." },
  { mode: "logo", bn: "আমার লোগো", en: "My logo", sizeBn: "ব্র্যান্ড তথ্যের লোগো", sizeEn: "Logo from Brand Details", needs: "logo", noteBn: "ডান পাশে আপনার লোগো, নাম ও ট্যাগলাইন দেখাবে।", noteEn: "Your logo, name and tagline show on the right." },
  { mode: "image-half", bn: "নিজের ছবি — ডান পাশে", en: "My image — on the right", sizeBn: "১০০০ × ৪৪০ px", sizeEn: "1000 × 440 px", needs: "image", noteBn: "ব্যানারের প্রায় ৪৬% জায়গা নেবে। লেখা ও বাটন বাম পাশে থাকবে।", noteEn: "Takes about 46% of the banner. Text and buttons stay on the left." },
  { mode: "image-full", bn: "পুরো প্রস্থের ব্যানার", en: "Full-width banner", sizeBn: "১৮০০ × ৩৪০ px", sizeEn: "1800 × 340 px", needs: "image", noteBn: "পুরো ব্যানারই আপনার ছবি হবে। তখন লেখা, বাটন ও চ্যাট প্যানেল থাকবে না।", noteEn: "The whole banner becomes your image. Text, buttons and the chat panel are hidden." },
  { mode: "none", bn: "ডান পাশ খালি", en: "Empty right side", sizeBn: "ছবি লাগবে না", sizeEn: "No image needed", needs: "none", noteBn: "ডান পাশের কার্ড সরে যাবে, লেখা ও বাটন বাকি জায়গা নেবে।", noteEn: "The right card is removed." },
];

type BannerPositionValue = UserDashboardBannerSettings["bannerPosition"];

const BANNER_POSITION_OPTIONS: {
  value: BannerPositionValue;
  bn: string;
  en: string;
  noteBn: string;
  noteEn: string;
}[] = [
  { value: "top", bn: "টুলসের উপরে (ডিফল্ট)", en: "Above the tools (default)", noteBn: "ব্যানার উপরে, নিচে জনপ্রিয় টুলস।", noteEn: "Banner on top, popular tools below." },
  { value: "bottom", bn: "টুলসের নিচে", en: "Below the tools", noteBn: "আগে টুলস, তার নিচে ব্যানার।", noteEn: "Tools first, banner underneath." },
  { value: "hidden", bn: "ব্যানার সরিয়ে দিন", en: "Remove the banner", noteBn: "ব্যানার থাকবে না, তখন সব টুল একসাথে সামনে দেখাবে।", noteEn: "No banner. All tools show up front." },
];

/** Tiny schematic of the dashboard: where the banner sits relative to the tool tiles. */
function PositionMock({ position, themeId }: { position: BannerPositionValue; themeId: UserDashboardBannerSettings["theme"] }) {
  const theme = DASHBOARD_THEMES[themeId] ?? DASHBOARD_THEMES.brown;
  const banner = (
    <div className="rounded-sm" style={{ backgroundColor: theme.bg, height: 26, border: `1px solid ${theme.border}` }}>
      <div className="mt-1.5 ml-1.5 h-1 w-8 rounded-full" style={{ backgroundColor: theme.accent }} />
      <div className="mt-1 ml-1.5 h-1.5 w-12 rounded-full bg-white" />
    </div>
  );
  const rows = position === "hidden" ? 3 : 2;
  const tools = (
    <div className="grid grid-cols-6 gap-1">
      {Array.from({ length: rows * 6 }).map((_, i) => (
        <div key={i} className="aspect-square rounded-[3px]" style={{ backgroundColor: ["#3B82F6", "#22C55E", "#8B5CF6", "#F59E0B", "#EC4899", "#14B8A6"][i % 6] }} />
      ))}
    </div>
  );
  return (
    <div className="flex flex-col gap-1.5 rounded-md border border-[color:var(--t-line)] bg-[color:var(--t-bg-3)] p-1.5">
      {position === "top" ? banner : null}
      {tools}
      {position === "bottom" ? banner : null}
    </div>
  );
}

function BannerMock({
  mode,
  themeId,
  showAdmin,
  imageUrl,
  logoUrl,
  large,
  isBn,
}: {
  mode: BannerLayoutMode;
  themeId: UserDashboardBannerSettings["theme"];
  showAdmin: boolean;
  imageUrl: string;
  logoUrl: string;
  large?: boolean;
  isBn: boolean;
}) {
  const theme = DASHBOARD_THEMES[themeId] ?? DASHBOARD_THEMES.brown;
  const full = mode === "image-full";
  const hatch = "repeating-linear-gradient(45deg, color-mix(in srgb, var(--t-ink-2) 7%, transparent) 0 7px, color-mix(in srgb, var(--t-ink-2) 0%, transparent) 7px 14px)";
  const label = (text: string, size = "1.5cqw") =>
    large ? (
      <span className="px-2 text-center font-bold leading-snug" style={{ fontSize: size }}>
        {text}
      </span>
    ) : null;
  const placeholder = (text: string) => (
    <div className="flex h-full w-full items-center justify-center" style={{ backgroundColor: "var(--t-card-2)", backgroundImage: hatch, color: "var(--t-muted)" }}>
      {label(text)}
    </div>
  );
  const bar = (width: string, height: string, color: string, extra?: CSSProperties) => (
    <div className="rounded-full" style={{ width, height, backgroundColor: color, ...extra }} />
  );

  return (
    <div className="w-full" style={{ containerType: "inline-size" } as CSSProperties}>
      <div
        className="relative overflow-hidden rounded-md border"
        style={{ aspectRatio: full ? "1800 / 340" : "1860 / 415", backgroundColor: theme.bg, borderColor: theme.border }}
      >
        {full ? (
          imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt="" className="block h-full w-full object-cover" />
          ) : (
            placeholder(isBn ? "আপনার ব্যানার ছবি · ১৮০০ × ৩৪০ px" : "Your banner image · 1800 × 340 px")
          )
        ) : (
          <div className="flex h-full items-stretch" style={{ padding: "1.72cqw 2.15cqw", gap: "2.15cqw" }}>
            {/* left: text and buttons */}
            <div className="flex shrink-0 flex-col justify-center" style={{ width: "28%", gap: "1.1cqw" }}>
              {bar("45%", "0.8cqw", theme.accent)}
              {bar("92%", "2.2cqw", "#FFFFFF")}
              {bar("60%", "2.2cqw", theme.accent)}
              {bar("100%", "0.9cqw", theme.soft, { opacity: 0.8 })}
              {bar("85%", "0.9cqw", theme.soft, { opacity: 0.8 })}
              <div className="flex" style={{ gap: "1cqw" }}>
                {bar("38%", "2.6cqw", "var(--t-accent)", { borderRadius: "0.5cqw" })}
                {bar("30%", "2.6cqw", "transparent", { borderRadius: "0.5cqw", border: "1px solid rgba(255,255,255,0.4)" })}
              </div>
            </div>

            {/* middle: admin chat panel */}
            {showAdmin ? (
              <div
                className="flex min-w-0 flex-1 items-center justify-center rounded-md"
                style={{ backgroundColor: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.14)", color: theme.muted }}
              >
                {label(isBn ? "অ্যাডমিন চ্যাট" : "Admin chat", "1.3cqw")}
              </div>
            ) : (
              <div className="flex-1" />
            )}

            {/* right: depends on the chosen layout */}
            {mode === "features" ? (
              <div className="shrink-0 overflow-hidden rounded-md" style={{ width: "25%", backgroundColor: "var(--t-card)", padding: "1.2cqw" }}>
                {bar("45%", "0.9cqw", "var(--t-accent)")}
                <div style={{ height: "0.8cqw" }} />
                {bar("80%", "1.2cqw", "var(--t-ink)")}
                <div className="grid grid-cols-2" style={{ marginTop: "1.2cqw", gap: "0.9cqw" }}>
                  {["#3B82F6", "#22C55E", "#8B5CF6", "#A855F7"].map((c) => (
                    <div key={c} className="rounded" style={{ backgroundColor: c, height: "3.6cqw" }} />
                  ))}
                </div>
              </div>
            ) : null}
            {mode === "logo" ? (
              <div className="flex shrink-0 flex-col items-center justify-center overflow-hidden rounded-md" style={{ width: "23%", backgroundColor: "var(--t-card)", padding: "1cqw", gap: "0.8cqw" }}>
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoUrl} alt="" className="block max-w-full object-contain" style={{ maxHeight: "55%" }} />
                ) : (
                  <div className="flex items-center justify-center rounded-full" style={{ width: "6cqw", height: "6cqw", backgroundColor: "var(--t-line)", color: "var(--t-muted)" }}>
                    {large ? <span style={{ fontSize: "1.1cqw" }} className="font-bold">{isBn ? "লোগো" : "Logo"}</span> : null}
                  </div>
                )}
                {bar("55%", "1cqw", "var(--t-ink)")}
                {bar("40%", "0.8cqw", "var(--k-A89878)")}
              </div>
            ) : null}
            {mode === "image-half" ? (
              <div className="shrink-0 overflow-hidden rounded-md" style={{ width: "46%" }}>
                {imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={imageUrl} alt="" className="block h-full w-full object-cover" />
                ) : (
                  placeholder(isBn ? "আপনার ছবি · ১০০০ × ৪৪০ px" : "Your image · 1000 × 440 px")
                )}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

function BrandPreview({ brand, tt, isSample }: { brand: Brand; tt: Tt; isSample?: boolean }) {
  const accent = isHex(brand.primaryColor) ? brand.primaryColor.toLowerCase() : DEFAULT_ACCENT;
  const name = brand.brandName.trim() || (isSample ? tt("sampleName") : tt("yourName"));
  const tagline = brand.tagline.trim() || (isSample ? tt("sampleTagline") : "");
  const footer = brand.footerText.trim() || (isSample ? tt("sampleFooter") : "");
  const contacts: [string, string][] = [
    [tt("yourPhone"), brand.phone.trim()],
    [tt("yourEmail"), brand.email.trim()],
    [tt("yourWebsite"), brand.website.trim().replace(/^https?:\/\//i, "")],
    [tt("yourAddress"), brand.address.trim()],
  ];
  const shownContacts = contacts.filter(([, value]) => value);
  const nameIsPlaceholder = !brand.brandName.trim();

  return (
    <div className="space-y-4">
      {/* Top bar on the user's own screen */}
      <div>
        <p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-[color:var(--t-muted)]">
          <Monitor size={13} />
          {tt("previewBar")}
        </p>
        <div className="overflow-hidden rounded-xl border border-[color:var(--t-line)] bg-white shadow-sm">
          <div className="flex items-center gap-3 px-3.5 py-3">
            <LogoOrInitial src={brand.logoUrl} name={name} accent={accent} size={34} />
            <div className="min-w-0">
              <p className={`truncate text-[15px] font-bold leading-tight ${nameIsPlaceholder && !isSample ? "text-[color:var(--k-A89878)]" : "text-[#1f2937]"}`}>{name}</p>
              {tagline ? <p className="truncate text-[12px] leading-tight text-[#6B7280]">{tagline}</p> : null}
            </div>
            <span aria-hidden="true" className="ml-auto h-7 w-7 shrink-0 rounded-full" style={{ background: accent }} />
          </div>
          <div aria-hidden="true" className="h-1" style={{ background: accent }} />
        </div>
      </div>

      {/* Print / invoice header and footer */}
      <div>
        <p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-[color:var(--t-muted)]">
          <FileText size={13} />
          {tt("previewDoc")}
        </p>
        <div className="overflow-hidden rounded-xl border border-[color:var(--t-line)] bg-white p-4 shadow-sm">
          <div className="flex items-start gap-3 pb-3" style={{ borderBottom: `2px solid ${accent}` }}>
            <LogoOrInitial src={brand.logoUrl} name={name} accent={accent} size={44} />
            <div className="min-w-0 flex-1">
              <p className={`break-words text-[17px] font-bold leading-tight ${nameIsPlaceholder && !isSample ? "text-[color:var(--k-A89878)]" : "text-[#111827]"}`} style={nameIsPlaceholder && !isSample ? undefined : { color: accent }}>
                {name}
              </p>
              {tagline ? <p className="mt-0.5 break-words text-[12px] text-[#6B7280]">{tagline}</p> : null}
              {shownContacts.length ? (
                <p className="mt-1.5 break-words text-[11.5px] leading-5 text-[#4B5563]">
                  {shownContacts.map(([label, value], index) => (
                    <span key={label}>
                      {index > 0 ? <span className="mx-1.5 text-[#D1D5DB]">|</span> : null}
                      <span className="font-semibold">{label}:</span> {value}
                    </span>
                  ))}
                </p>
              ) : null}
            </div>
          </div>

          {/* faux document body */}
          <div aria-hidden="true" className="space-y-2 py-4">
            <div className="h-2 w-2/5 rounded bg-[#E5E7EB]" />
            <div className="h-2 w-full rounded bg-[#F3F4F6]" />
            <div className="h-2 w-11/12 rounded bg-[#F3F4F6]" />
            <div className="h-2 w-4/5 rounded bg-[#F3F4F6]" />
            <div className="mt-3 h-7 w-full rounded" style={{ background: `${accent}1a` }} />
          </div>

          <div className="border-t border-[#E5E7EB] pt-2.5 text-center">
            {footer ? (
              <p className="break-words text-[12px] font-semibold" style={{ color: accent }}>{footer}</p>
            ) : (
              <p className="text-[12px] text-[color:var(--k-C0B79F)]">—</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Form helpers                                                        */
/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */
/* Premium page furniture: hero art, section navigator, perks          */
/* ------------------------------------------------------------------ */

/** Decorative brand-identity composition for the hero: an invoice and a business card built from the user's own brand. */
function HeroArt({ brand, isBn }: { brand: Brand; isBn: boolean }) {
  const accent = isHex(brand.primaryColor) ? brand.primaryColor : DEFAULT_ACCENT;
  const name = brand.brandName.trim() || (isBn ? "আপনার ব্র্যান্ড" : "Your Brand");
  const bar = "rounded-full bg-[#E7DCC3]";
  return (
    <div className="relative h-[310px] w-full select-none" aria-hidden="true">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 520 310" fill="none" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="mbArtGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFE9A8" />
            <stop offset="0.5" stopColor="#F2B93B" />
            <stop offset="1" stopColor="#C98A12" />
          </linearGradient>
          <radialGradient id="mbArtGlow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#F2B93B" stopOpacity="0.38" />
            <stop offset="1" stopColor="#F2B93B" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="300" cy="150" r="190" fill="url(#mbArtGlow)" />
        <circle cx="300" cy="150" r="140" stroke="url(#mbArtGold)" strokeOpacity="0.28" strokeWidth="1.2" />
        <circle cx="300" cy="150" r="104" stroke="url(#mbArtGold)" strokeOpacity="0.2" strokeWidth="1" strokeDasharray="3 7" />
        <circle cx="300" cy="150" r="66" stroke="url(#mbArtGold)" strokeOpacity="0.16" strokeWidth="1" />
        <path d="M455 40l5 14 14 5-14 5-5 14-5-14-14-5 14-5z" fill="url(#mbArtGold)" opacity="0.9" />
        <path d="M70 70l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="url(#mbArtGold)" opacity="0.6" />
        <path d="M488 236l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="url(#mbArtGold)" opacity="0.5" />
      </svg>

      {/* invoice card */}
      <div
        className="absolute right-3 top-1 w-[252px] rounded-2xl bg-white p-3.5 shadow-[0_26px_44px_-18px_rgba(0,0,0,0.65)]"
        style={{ transform: "rotate(3.5deg)" }}
      >
        <div className="flex items-center gap-2.5 border-b border-[#EFE6CF] pb-2.5">
          <LogoOrInitial src={brand.logoUrl} name={name} accent={accent} size={28} />
          <div className="min-w-0">
            <p className="truncate text-[12.5px] font-extrabold text-[#2A2118]">{name}</p>
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[#A8966C]">{isBn ? "ইনভয়েস" : "Invoice"}</p>
          </div>
        </div>
        <div className="mt-3 space-y-2">
          <div className={`h-2 w-full ${bar}`} />
          <div className={`h-2 w-[82%] ${bar}`} />
          <div className={`h-2 w-[64%] ${bar}`} />
        </div>
        <div className="mt-3.5 flex items-center justify-between rounded-lg px-2.5 py-2" style={{ background: accent }}>
          <span className="h-2 w-12 rounded-full" style={{ background: readableOn(accent), opacity: 0.75 }} />
          <span className="h-2.5 w-16 rounded-full" style={{ background: readableOn(accent) }} />
        </div>
      </div>

      {/* business card */}
      <div
        className="absolute bottom-1 left-0 w-[276px] overflow-hidden rounded-2xl bg-gradient-to-br from-[#2D2418] to-[#17110A] p-4 shadow-[0_28px_46px_-16px_rgba(0,0,0,0.8)] ring-1 ring-[#F2B93B]/35"
        style={{ transform: "rotate(-4deg)" }}
      >
        <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: accent }} />
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/95 p-1">
            <LogoOrInitial src={brand.logoUrl} name={name} accent={accent} size={34} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-extrabold text-white">{name}</p>
            <p className="truncate text-[11px] font-medium text-[#DCCFAE]">{brand.tagline.trim() || (isBn ? "আপনার ট্যাগলাইন এখানে" : "Your tagline here")}</p>
          </div>
        </div>
        <div className="mt-4 space-y-1.5 text-[11px] text-[#E9DDBF]">
          <p className="truncate">{brand.phone.trim() || (isBn ? "০১XXXXXXXXX" : "01XXXXXXXXX")}</p>
          <p className="truncate">{brand.website.trim() || brand.email.trim() || "yourbrand.com"}</p>
        </div>
      </div>

      {/* verified seal */}
      <div className="absolute left-[44%] top-[34%] flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#FFE9A8] via-[#F2B93B] to-[#C98A12] shadow-[0_14px_26px_-8px_rgba(242,185,59,0.75)] ring-4 ring-[#F2B93B]/20">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#3A2705" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </div>
    </div>
  );
}

/** Four short selling points under the hero. */
function BenefitStrip({ isBn }: { isBn: boolean }) {
  const items = [
    { Icon: Monitor, bn: "নিজের স্ক্রিনে", en: "On your screen", textBn: "মেনু ও ড্যাশবোর্ডে আপনার নাম, লোগো ও রং", textEn: "Your name, logo and colour in the menu and dashboard" },
    { Icon: FileText, bn: "প্রিন্ট ও PDF", en: "Prints and PDFs", textBn: "তৈরি করা ফাইলে আপনার ব্র্যান্ড বসে যায়", textEn: "Your brand is placed on every file you create" },
    { Icon: Receipt, bn: "প্রফেশনাল ইনভয়েস", en: "Pro invoices", textBn: "ক্যাশমেমো ও ইনভয়েসে নিজস্ব হেডার", textEn: "A branded header on receipts and invoices" },
    { Icon: Store, bn: "শপ পেজ ও QR", en: "Shop page and QR", textBn: "নিজের অনলাইন দোকান ও QR কোড", textEn: "Your own online shop page and QR code" },
  ];
  return (
    <div className="mbp-benefits mb-7 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map(({ Icon, bn, en, textBn, textEn }) => (
        <div key={en} className="mbp-benefit">
          <span className="mbp-benefit-icon">
            <Icon size={20} strokeWidth={2.1} />
          </span>
          <div className="min-w-0">
            <p className="text-[14.5px] font-extrabold text-[color:var(--k-2A2118)]">{isBn ? bn : en}</p>
            <p className="mt-0.5 text-[12.5px] leading-snug text-[color:var(--t-muted)]">{isBn ? textBn : textEn}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

const SECTION_NAV: { id: string; Icon: typeof Monitor; bn: string; en: string }[] = [
  { id: "mb-brand", Icon: BadgeCheck, bn: "ব্র্যান্ডের তথ্য", en: "Brand details" },
  { id: "mb-extras", Icon: Sparkles, bn: "স্ক্রিনের বাড়তি জিনিস", en: "Screen extras" },
  { id: "mb-banner", Icon: ImagePlus, bn: "ড্যাশবোর্ড ব্যানার", en: "Dashboard banner" },
  { id: "mb-nav", Icon: Type, bn: "মেনুর নাম", en: "Menu names" },
  { id: "mb-tools", Icon: ListOrdered, bn: "টুলের তালিকা", en: "Tool list" },
  { id: "mb-shop", Icon: Store, bn: "শপ পেজ", en: "Shop page" },
  { id: "mb-invoice", Icon: Receipt, bn: "ইনভয়েস সেটিংস", en: "Invoice settings" },
];

/** Sticky left-hand navigator that follows the reader down the page. */
function SectionNav({ isBn }: { isBn: boolean }) {
  const [active, setActive] = useState(SECTION_NAV[0].id);

  useEffect(() => {
    const elements = SECTION_NAV.map((item) => document.getElementById(item.id)).filter((el): el is HTMLElement => Boolean(el));
    if (!elements.length || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-18% 0px -62% 0px", threshold: 0 },
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <nav className="mbp-nav" aria-label={isBn ? "পেজের অংশ" : "Page sections"}>
      <p className="mbp-nav-title">{isBn ? "এই পেজে" : "On this page"}</p>
      <ul className="space-y-1">
        {SECTION_NAV.map(({ id, Icon, bn, en }) => {
          const on = active === id;
          return (
            <li key={id}>
              <a
                href={`#${id}`}
                aria-current={on ? "true" : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  setActive(id);
                  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                className={`mbp-nav-link ${on ? "is-active" : ""}`}
              >
                <Icon size={16} strokeWidth={2.2} />
                <span>{isBn ? bn : en}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Small premium checklist that sits under the live preview. */
function PerksCard({ isBn, expiryLabel }: { isBn: boolean; expiryLabel: string }) {
  const perks = isBn
    ? ["নিজের লোগো, নাম ও রং সব জায়গায়", "প্রিন্ট, PDF ও ইনভয়েসে আপনার ব্র্যান্ড", "নিজস্ব শপ পেজ ও QR কোড", "ড্যাশবোর্ড ব্যানার ও মেনুর নাম নিজের মতো"]
    : ["Your logo, name and colour everywhere", "Your brand on prints, PDFs and invoices", "Your own shop page and QR code", "Custom dashboard banner and menu names"];
  return (
    <section className="mbp-perks p-5">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="mbp-perks-crown">
          <Crown size={15} strokeWidth={2.4} />
        </span>
        <p className="text-[15px] font-extrabold text-[color:var(--k-2A2118)]">{isBn ? "প্রিমিয়াম সুবিধা" : "Premium perks"}</p>
      </div>
      <ul className="space-y-2.5">
        {perks.map((perk) => (
          <li key={perk} className="flex items-start gap-2.5 text-[13.5px] leading-snug text-[color:var(--t-ink-2)]">
            <CheckCircle2 size={16} className="mt-[1px] shrink-0 text-emerald-600" />
            {perk}
          </li>
        ))}
      </ul>
      {expiryLabel ? (
        <p className="mt-4 rounded-xl bg-[#F6EBCB] px-3 py-2 text-[12.5px] font-bold text-[#7A5A12]">
          {isBn ? "মেয়াদ শেষ হবে" : "Valid until"}: {expiryLabel}
        </p>
      ) : null}
    </section>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13.5px] font-bold text-[color:var(--t-ink-2)]">{label}</span>
      {children}
      {error ? (
        <span className="mt-1.5 flex items-start gap-1.5 text-[13px] font-semibold text-red-700">
          <AlertCircle size={14} className="mt-0.5 shrink-0" />
          {error}
        </span>
      ) : null}
    </label>
  );
}

const inputClass = (hasError: boolean) =>
  `w-full rounded-xl border bg-white/80 px-3.5 py-2.5 text-[15px] text-[color:var(--t-ink)] outline-none transition placeholder:text-[color:var(--k-A89878)] focus:ring-2 ${
    hasError ? "border-red-400 focus:border-red-500 focus:ring-red-200" : "border-[color:var(--t-line)] focus:border-[color:var(--t-accent)] focus:ring-[color:var(--t-accent)]/20"
  }`;

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
/* Each part of "Customize dashboard" has its own Save button and saves only its own fields. */
type DashGroupId = "content" | "siteTheme" | "layout";
const DASH_GROUPS: Record<DashGroupId, { keys: string[]; bn: string; en: string }> = {
  content: {
    keys: ["welcomeText", "eyebrowText", "leadText", "theme", "button1Label", "button1Type", "button1Value", "button2Label", "button2Type", "button2Value", "showAdminMessage"],
    bn: "লেখা, বাটন ও মেসেজ সেভ করুন",
    en: "Save text, buttons & message",
  },
  siteTheme: {
    keys: ["siteTheme"],
    bn: "ওয়েবসাইটের রঙ সেভ করুন",
    en: "Save website colour",
  },
  layout: {
    keys: ["bannerPosition", "bannerMode"],
    bn: "ব্যানারের জায়গা ও ধরন সেভ করুন",
    en: "Save banner position & layout",
  },
};

export default function MyBrandPage() {
  const router = useRouter();
  const { locale } = useI18n();
  const isBn = String(locale).toLowerCase().startsWith("bn");
  const tt: Tt = useCallback((key: TxKey) => TX[key][isBn ? 0 : 1] as string, [isBn]);

  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [unlocked, setUnlocked] = useState(false);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [saved, setSaved] = useState<Brand>(EMPTY_BRAND);
  const [draft, setDraft] = useState<Brand>(EMPTY_BRAND);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [switches, setSwitches] = useState<Switches>(ALL_ON);
  const [switchBusy, setSwitchBusy] = useState<SwitchKey | null>(null);
  const [toolPreferences, setToolPreferences] = useState<UserBrandToolPreference[]>([]);
  const [savedToolPreferences, setSavedToolPreferences] = useState<UserBrandToolPreference[]>([]);
  const [toolPreferencesSaving, setToolPreferencesSaving] = useState(false);
  const [navLabels, setNavLabels] = useState<Record<string, string>>(() => buildNavLabelMap([]));
  const [savedNavLabels, setSavedNavLabels] = useState<Record<string, string>>(() => buildNavLabelMap([]));
  const [navHidden, setNavHidden] = useState<Record<string, boolean>>(() => buildNavHiddenMap([]));
  const [savedNavHidden, setSavedNavHidden] = useState<Record<string, boolean>>(() => buildNavHiddenMap([]));
  const [navLabelsSaving, setNavLabelsSaving] = useState(false);
  const [dashboardSettings, setDashboardSettings] = useState<UserDashboardBannerSettings>(DEFAULT_DASHBOARD_BANNER_SETTINGS);
  const [savedDashboardSettings, setSavedDashboardSettings] = useState<UserDashboardBannerSettings>(DEFAULT_DASHBOARD_BANNER_SETTINGS);
  const [dashboardSaving, setDashboardSaving] = useState(false);
  const [dashboardImageBusy, setDashboardImageBusy] = useState<"idle" | "uploading" | "removing">("idle");
  const [dashboardImagePreview, setDashboardImagePreview] = useState("");
  const [dashboardImageError, setDashboardImageError] = useState("");
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [logoBusy, setLogoBusy] = useState<"idle" | "uploading" | "removing">("idle");
  const [localLogo, setLocalLogo] = useState("");
  const [logoError, setLogoError] = useState("");
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dashboardImageInputRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const dirty = TEXT_KEYS.some((key) => draft[key] !== saved[key]);
  const toolPreferencesDirty = JSON.stringify(toolPreferences) !== JSON.stringify(savedToolPreferences);
  const navLabelsDirty =
    JSON.stringify(navLabels) !== JSON.stringify(savedNavLabels) ||
    JSON.stringify(navHidden) !== JSON.stringify(savedNavHidden);
  const dashboardSettingsDirty = !bannerSettingsEqual(dashboardSettings, savedDashboardSettings);

  // Live preview: the whole screen (navbar etc.) switches to the chosen colour theme at once.
  // Leaving the page without saving puts the saved theme back.
  // IMPORTANT: until the brand has loaded we must NOT touch <html data-site-theme>. The state still
  // holds the "default" theme then, and applying it would flash the old brown theme for a moment
  // (the theme set by PrePaintScript / UserBrandProvider from cache stays untouched while loading).
  const { dashboardSettings: providerDashboardSettings } = useUserBrand();
  const providerSiteThemeRef = useRef(providerDashboardSettings.siteTheme);
  providerSiteThemeRef.current = providerDashboardSettings.siteTheme;
  const savedSiteThemeRef = useRef<string | null>(null);
  savedSiteThemeRef.current = loadState === "ready" ? savedDashboardSettings.siteTheme : null;
  useEffect(() => {
    if (loadState !== "ready") return;
    const theme = dashboardSettings.siteTheme;
    if (theme && theme !== "default") document.documentElement.setAttribute("data-site-theme", theme);
    else document.documentElement.removeAttribute("data-site-theme");
  }, [loadState, dashboardSettings.siteTheme]);
  useEffect(() => {
    return () => {
      // saved theme if we got that far, otherwise whatever the site was already showing
      const theme = savedSiteThemeRef.current ?? providerSiteThemeRef.current;
      if (theme && theme !== "default") document.documentElement.setAttribute("data-site-theme", theme);
      else document.documentElement.removeAttribute("data-site-theme");
    };
  }, []);

  // Warn before leaving with unsaved brand, navigation, tool-list or dashboard-banner changes.
  useEffect(() => {
    if (!dirty && !toolPreferencesDirty && !navLabelsDirty && !dashboardSettingsDirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty, toolPreferencesDirty, navLabelsDirty, dashboardSettingsDirty]);

  const goToLogin = useCallback(() => {
    router.replace("/login?callbackUrl=%2Fmy-brand");
  }, [router]);

  const load = useCallback(async () => {
    setLoadState("loading");
    try {
      const response = await fetch("/api/user/brand", {
        credentials: "include",
        cache: "no-store",
        headers: getClientAuthHeaders(),
      });
      if (response.status === 401) {
        goToLogin();
        return;
      }
      const data = await readJson(response);
      if (!mountedRef.current) return;
      if (!response.ok || !data.success) {
        setLoadState("error");
        return;
      }
      const brand = normalizeBrand(data.brand);
      setUnlocked(data.unlocked === true);
      setExpiresAt(data.expiresAt || null);
      setSaved(brand);
      setDraft(brand);
      setSwitches(normalizeSwitches(data.switches));
      const loadedToolPreferences = buildToolPreferences(data.toolPreferences);
      setToolPreferences(loadedToolPreferences);
      setSavedToolPreferences(loadedToolPreferences);
      const loadedNavLabels = buildNavLabelMap(data.navLabels);
      setNavLabels(loadedNavLabels);
      setSavedNavLabels(loadedNavLabels);
      const loadedNavHidden = buildNavHiddenMap(data.navLabels);
      setNavHidden(loadedNavHidden);
      setSavedNavHidden(loadedNavHidden);
      const loadedDashboardSettings = normalizeUserDashboardBannerSettings(data.dashboardSettings);
      setDashboardSettings(loadedDashboardSettings);
      setSavedDashboardSettings(loadedDashboardSettings);
      setFieldErrors({});
      setLoadState("ready");
    } catch {
      if (mountedRef.current) setLoadState("error");
    }
  }, [goToLogin]);

  useEffect(() => {
    void load();
  }, [load]);

  const showToast = (type: "success" | "error", message: string) => setToast({ type, message });

  const setField = (key: TextKey, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
    if (fieldErrors[key]) setFieldErrors((current) => ({ ...current, [key]: undefined }));
  };

  /* ---------------- save text fields ---------------- */
  const handleSave = async () => {
    if (saving || !dirty) return;
    setSaving(true);
    setFieldErrors({});
    try {
      const body: Record<string, string> = {};
      for (const key of TEXT_KEYS) body[key] = draft[key];
      const response = await fetch("/api/user/brand", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...getClientAuthHeaders() },
        body: JSON.stringify(body),
      });
      if (response.status === 401) {
        goToLogin();
        return;
      }
      const data = await readJson(response);
      if (!mountedRef.current) return;

      if (response.status === 403 && data.code === "BRANDING_LOCKED") {
        setUnlocked(false);
        showToast("error", tt("lockedNow"));
        return;
      }
      if (response.status === 400 && data.errors) {
        setFieldErrors(data.errors);
        showToast("error", data.message || tt("fixErrors"));
        return;
      }
      if (!response.ok || !data.success) {
        showToast("error", data.message || tt("saveFailed"));
        return;
      }

      // The server may tidy values (for example add https:// to a website), so show what it really saved.
      const brand = normalizeBrand(data.brand);
      setSaved((current) => ({ ...brand, logoUrl: current.logoUrl }));
      setDraft((current) => ({ ...brand, logoUrl: current.logoUrl }));
      showToast("success", data.message || tt("upToDate"));
      announceBrandChanged();
    } catch {
      if (mountedRef.current) showToast("error", tt("networkError"));
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  };

  /* ---------------- logo upload / remove ---------------- */
  const handleLogoChosen = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || logoBusy !== "idle") return;

    setLogoError("");
    if (!LOGO_TYPES.includes(file.type)) {
      setLogoError(tt("logoBadType"));
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setLogoError(tt("logoTooBig"));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setLocalLogo(objectUrl);
    setLogoBusy("uploading");
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/user/brand/logo", {
        method: "POST",
        credentials: "include",
        headers: getClientAuthHeaders(),
        body: form,
      });
      if (response.status === 401) {
        goToLogin();
        return;
      }
      const data = await readJson(response);
      if (!mountedRef.current) return;

      if (response.status === 403 && data.code === "BRANDING_LOCKED") {
        setUnlocked(false);
        setLogoError(tt("lockedNow"));
        return;
      }
      if (!response.ok || !data.success || !data.logoUrl) {
        setLogoError(data.message || tt("saveFailed"));
        return;
      }
      const logoUrl = data.logoUrl;
      setSaved((current) => ({ ...current, logoUrl }));
      setDraft((current) => ({ ...current, logoUrl }));
      showToast("success", data.message || "OK");
      announceBrandChanged();
    } catch {
      if (mountedRef.current) setLogoError(tt("networkError"));
    } finally {
      URL.revokeObjectURL(objectUrl);
      if (mountedRef.current) {
        setLocalLogo("");
        setLogoBusy("idle");
      }
    }
  };

  const handleLogoRemove = async () => {
    if (logoBusy !== "idle") return;
    if (!window.confirm(tt("logoRemoveConfirm"))) return;
    setLogoError("");
    setLogoBusy("removing");
    try {
      const response = await fetch("/api/user/brand/logo", {
        method: "DELETE",
        credentials: "include",
        headers: getClientAuthHeaders(),
      });
      if (response.status === 401) {
        goToLogin();
        return;
      }
      const data = await readJson(response);
      if (!mountedRef.current) return;
      if (!response.ok || !data.success) {
        setLogoError(data.message || tt("saveFailed"));
        return;
      }
      setSaved((current) => ({ ...current, logoUrl: "" }));
      setDraft((current) => ({ ...current, logoUrl: "" }));
      showToast("success", data.message || "OK");
      announceBrandChanged();
    } catch {
      if (mountedRef.current) setLogoError(tt("networkError"));
    } finally {
      if (mountedRef.current) setLogoBusy("idle");
    }
  };

  /* ---------------- render pieces ---------------- */
  /* ---------------- on/off switches (saved the moment they are tapped) ---------------- */
  const toggleSwitch = async (key: SwitchKey) => {
    if (switchBusy) return;
    const previous = switches;
    setSwitches({ ...previous, [key]: !previous[key] });
    setSwitchBusy(key);
    try {
      const response = await fetch("/api/user/brand/switches", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...getClientAuthHeaders() },
        body: JSON.stringify({ [key]: !previous[key] }),
      });
      if (response.status === 401) {
        goToLogin();
        return;
      }
      const data = await readJson(response);
      if (!mountedRef.current) return;
      if (response.status === 403 && data.code === "BRANDING_LOCKED") {
        setSwitches(previous);
        setUnlocked(false);
        showToast("error", tt("lockedNow"));
        announceBrandChanged();
        return;
      }
      if (!response.ok || !data.success) {
        setSwitches(previous);
        showToast("error", data.message || tt("switchFailed"));
        return;
      }
      setSwitches(normalizeSwitches(data.switches));
      showToast("success", tt("switchSaved"));
      announceBrandChanged();
    } catch {
      if (mountedRef.current) {
        setSwitches(previous);
        showToast("error", tt("networkError"));
      }
    } finally {
      if (mountedRef.current) setSwitchBusy(null);
    }
  };

  /* ---------------- tool names / visibility / ordering (step 6) ---------------- */
  const updateToolPreference = (toolId: string, patch: Partial<UserBrandToolPreference>) => {
    setToolPreferences((current) => current.map((item) =>
      item.toolId === toolId ? { ...item, ...patch, toolId: item.toolId } : item,
    ));
  };

  const moveToolPreference = (index: number, offset: number) => {
    setToolPreferences((current) => reorderToolPreferences(current, index, offset));
  };

  const moveToolPreferenceToPosition = (index: number, position: number) => {
    setToolPreferences((current) => moveToolPreferenceTo(current, index, position - 1));
  };

  const resetToolPreferences = () => setToolPreferences(buildToolPreferences([]));

  const resetNavLabels = () => {
    setNavLabels(buildNavLabelMap([]));
    setNavHidden(buildNavHiddenMap([]));
  };

  const handleSaveNavLabels = async () => {
    if (navLabelsSaving || !navLabelsDirty) return;
    setNavLabelsSaving(true);
    try {
      const labels = NAV_LABEL_DEFAULTS.map((item) => ({
        navId: item.navId,
        customName: (navLabels[item.navId] || "").trim(),
        hidden: navHidden[item.navId] === true,
      }));
      const response = await fetch("/api/user/brand/nav-labels", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...getClientAuthHeaders() },
        body: JSON.stringify({ labels }),
      });
      if (response.status === 401) {
        goToLogin();
        return;
      }
      const data = await readJson(response);
      if (!mountedRef.current) return;
      if (response.status === 403 && data.code === "BRANDING_LOCKED") {
        setUnlocked(false);
        showToast("error", tt("lockedNow"));
        announceBrandChanged();
        return;
      }
      if (!response.ok || !data.success) {
        showToast("error", data.message || tt("navSaveFailed"));
        return;
      }
      const nextLabels = buildNavLabelMap(data.navLabels ?? labels);
      setNavLabels(nextLabels);
      setSavedNavLabels(nextLabels);
      const nextHidden = buildNavHiddenMap(data.navLabels ?? labels);
      setNavHidden(nextHidden);
      setSavedNavHidden(nextHidden);
      showToast("success", data.message || tt("navSaved"));
      announceBrandChanged();
    } catch {
      if (mountedRef.current) showToast("error", tt("networkError"));
    } finally {
      if (mountedRef.current) setNavLabelsSaving(false);
    }
  };

  /* ---------------- dashboard banner settings ---------------- */
  const dashGroupDirty = (group: DashGroupId) =>
    DASH_GROUPS[group].keys.some((key) => (dashboardSettings as Record<string, unknown>)[key] !== (savedDashboardSettings as Record<string, unknown>)[key]);

  // Saves only the fields of one group; other parts the user is still editing stay untouched.
  const saveDashboardGroup = async (group: DashGroupId) => {
    if (dashboardSaving || !dashGroupDirty(group)) return;
    const keys = DASH_GROUPS[group].keys;
    const all = pickEditableBannerSettings(dashboardSettings) as Record<string, unknown>;
    const payload: Record<string, unknown> = {};
    for (const key of keys) payload[key] = all[key];
    // Same checks as the server, so a wrong phone number or page is shown before saving.
    const check = validateUserDashboardBannerSettings(payload);
    if (!check.ok) {
      showToast("error", check.message);
      return;
    }
    setDashboardSaving(true);
    try {
      const response = await fetch("/api/user/brand/dashboard-settings", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...getClientAuthHeaders() },
        body: JSON.stringify(payload),
      });
      if (response.status === 401) {
        goToLogin();
        return;
      }
      const data = await readJson(response);
      if (!mountedRef.current) return;
      if (response.status === 403 && data.code === "BRANDING_LOCKED") {
        setUnlocked(false);
        showToast("error", tt("lockedNow"));
        announceBrandChanged();
        return;
      }
      if (!response.ok || !data.success) {
        showToast("error", data.message || tt("saveFailed"));
        return;
      }
      const next = normalizeUserDashboardBannerSettings({
        ...data.dashboardSettings,
        bannerImageUrl: dashboardSettings.bannerImageUrl,
      }) as Record<string, unknown>;
      const merged: Record<string, unknown> = {};
      for (const key of keys) merged[key] = next[key];
      setDashboardSettings((current) => ({ ...current, ...merged }) as UserDashboardBannerSettings);
      setSavedDashboardSettings((current) => ({ ...current, ...merged }) as UserDashboardBannerSettings);
      showToast("success", data.message || tt("upToDate"));
      announceBrandChanged();
    } catch {
      if (mountedRef.current) showToast("error", tt("networkError"));
    } finally {
      if (mountedRef.current) setDashboardSaving(false);
    }
  };

  const dashSaveBar = (group: DashGroupId) => {
    const dirtyNow = dashGroupDirty(group);
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[color:var(--t-line)] pt-4 sm:col-span-2">
        <p className={`text-sm font-semibold ${dirtyNow ? "text-amber-700" : "text-emerald-700"}`}>
          {dirtyNow ? tt("unsaved") : tt("upToDate")}
        </p>
        <button
          type="button"
          onClick={() => void saveDashboardGroup(group)}
          disabled={!dirtyNow || dashboardSaving}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-600 to-violet-600 px-5 py-2.5 text-[14px] font-extrabold text-white shadow-[0_8px_18px_rgba(79,70,229,0.22)] transition hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-50 disabled:shadow-none"
        >
          {dashboardSaving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          {dashboardSaving ? (isBn ? "সেভ হচ্ছে..." : "Saving...") : (isBn ? DASH_GROUPS[group].bn : DASH_GROUPS[group].en)}
        </button>
      </div>
    );
  };

  const handleDashboardImageChosen = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || dashboardImageBusy !== "idle") return;
    setDashboardImageError("");
    if (!LOGO_TYPES.includes(file.type)) {
      setDashboardImageError(isBn ? "শুধু PNG, JPG বা WEBP ছবি দেওয়া যাবে।" : "Only PNG, JPG or WEBP images are allowed.");
      return;
    }
    if (file.size > MAX_DASHBOARD_PICK_BYTES) {
      setDashboardImageError(isBn ? "ছবিটি অনেক বড় (সর্বোচ্চ ২৫ MB)। একটু ছোট ছবি দিন।" : "The picture is too large (up to 25 MB). Please choose a smaller one.");
      return;
    }
    // Every picture goes through the crop step first, so a wrong-shaped picture can never break the dashboard.
    setCropFile(file);
  };

  const uploadCroppedDashboardImage = async (file: File, layout: BannerCropLayout) => {
    if (dashboardImageBusy !== "idle") return;
    setDashboardImageError("");
    if (file.size > MAX_DASHBOARD_IMAGE_BYTES) {
      setCropFile(null);
      setDashboardImageError(isBn ? "ব্যানার ছবি সর্বোচ্চ ৪ MB হতে পারবে।" : "The banner image must be 4 MB or smaller.");
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setDashboardImagePreview(objectUrl);
    setDashboardImageBusy("uploading");
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/user/brand/dashboard-image", {
        method: "POST",
        credentials: "include",
        headers: getClientAuthHeaders(),
        body: form,
      });
      if (response.status === 401) {
        goToLogin();
        return;
      }
      const data = await readJson(response);
      if (!mountedRef.current) return;
      if (response.status === 403 && data.code === "BRANDING_LOCKED") {
        setUnlocked(false);
        setCropFile(null);
        setDashboardImageError(tt("lockedNow"));
        return;
      }
      const uploadedImageUrl = typeof data.bannerImageUrl === "string" ? data.bannerImageUrl : "";
      if (!response.ok || !data.success || !uploadedImageUrl) {
        setCropFile(null);
        setDashboardImageError(data.message || tt("saveFailed"));
        return;
      }
      setCropFile(null);
      setDashboardSettings((current) => ({ ...current, bannerImageUrl: uploadedImageUrl, bannerMode: layout }));
      setSavedDashboardSettings((current) => ({ ...current, bannerImageUrl: uploadedImageUrl }));
      showToast("success", data.message || "OK");
      announceBrandChanged();
    } catch {
      if (mountedRef.current) {
        setCropFile(null);
        setDashboardImageError(tt("networkError"));
      }
    } finally {
      URL.revokeObjectURL(objectUrl);
      if (mountedRef.current) {
        setDashboardImagePreview("");
        setDashboardImageBusy("idle");
      }
    }
  };

  const handleDashboardImageRemove = async () => {
    if (dashboardImageBusy !== "idle") return;
    const confirmText = isBn ? "আপনার ড্যাশবোর্ড ব্যানার ছবি মুছে ফেলবেন?" : "Remove your dashboard banner image?";
    if (!window.confirm(confirmText)) return;
    setDashboardImageError("");
    setDashboardImageBusy("removing");
    try {
      const response = await fetch("/api/user/brand/dashboard-image", {
        method: "DELETE",
        credentials: "include",
        headers: getClientAuthHeaders(),
      });
      if (response.status === 401) {
        goToLogin();
        return;
      }
      const data = await readJson(response);
      if (!mountedRef.current) return;
      if (!response.ok || !data.success) {
        setDashboardImageError(data.message || tt("saveFailed"));
        return;
      }
      setDashboardSettings((current) => ({ ...current, bannerImageUrl: "" }));
      setSavedDashboardSettings((current) => ({ ...current, bannerImageUrl: "" }));
      showToast("success", data.message || "OK");
      announceBrandChanged();
    } catch {
      if (mountedRef.current) setDashboardImageError(tt("networkError"));
    } finally {
      if (mountedRef.current) setDashboardImageBusy("idle");
    }
  };

  const handleSaveToolPreferences = async () => {
    if (toolPreferencesSaving || !toolPreferencesDirty) return;
    setToolPreferencesSaving(true);
    try {
      const response = await fetch("/api/user/brand/tools", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...getClientAuthHeaders() },
        body: JSON.stringify({ tools: toolPreferences }),
      });
      if (response.status === 401) {
        goToLogin();
        return;
      }
      const data = await readJson(response);
      if (!mountedRef.current) return;
      if (response.status === 403 && data.code === "BRANDING_LOCKED") {
        setUnlocked(false);
        showToast("error", tt("lockedNow"));
        announceBrandChanged();
        return;
      }
      if (!response.ok || !data.success) {
        showToast("error", data.message || tt("toolSaveFailed"));
        return;
      }
      const nextPreferences = buildToolPreferences(data.toolPreferences ?? toolPreferences);
      setToolPreferences(nextPreferences);
      setSavedToolPreferences(nextPreferences);
      showToast("success", data.message || tt("toolSaved"));
      announceBrandChanged();
    } catch {
      if (mountedRef.current) showToast("error", tt("networkError"));
    } finally {
      if (mountedRef.current) setToolPreferencesSaving(false);
    }
  };

  const previewBrand: Brand = { ...draft, logoUrl: localLogo || draft.logoUrl };
  const hasSavedBrand =
    TEXT_KEYS.some((key) => saved[key]) ||
    Boolean(saved.logoUrl) ||
    Boolean(
      savedDashboardSettings.bannerImageUrl ||
      !bannerSettingsEqual(savedDashboardSettings, DEFAULT_DASHBOARD_BANNER_SETTINGS),
    );
  const expiryLabel = expiresAt
    ? new Date(expiresAt).toLocaleDateString(isBn ? "bn-BD" : "en-GB", { day: "numeric", month: "long", year: "numeric" })
    : "";
  const colorValue = isHex(draft.primaryColor) ? draft.primaryColor.toLowerCase() : DEFAULT_ACCENT;

  const pageShell = (content: ReactNode) => (
    <div className="page-font mbp min-h-screen pb-14 font-sans text-[color:var(--t-ink)]">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        .page-font.page-font, .page-font.page-font *:not(.font-mono):not(svg):not(svg *) {
          font-family: "Plus Jakarta Sans", "Hind Siliguri", "Noto Sans Bengali", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
          -webkit-font-smoothing: antialiased;
          text-rendering: optimizeLegibility;
        }
        .page-font h1, .page-font h2, .page-font h3 { letter-spacing: -0.01em; }

        /* ---- Premium look for My Brand (scoped to .mbp) ---- */
        /* Colours of the premium look. Default theme = original gold on espresso.
           Every other theme derives them from its own --t-* palette, so text always sits on a
           background it was designed for (light text on the dark hero, dark text on light cards). */
        .mbp {
          --mb-gold: #F2B93B;
          --mb-gold-dark: #C98A12;
          --mb-hero-start: var(--k-231B12);
          --mb-hero-end: #54401F;
          --mb-eyebrow: #F2B93B;
          --mb-crown-bg: linear-gradient(135deg, var(--k-FFE9A8) 0%, #F2B93B 48%, #C98A12 100%);
          --mb-crown-text: #3A2705;
          --mb-btn-text: var(--k-F8DA85);
          --mb-hero-sub: var(--k-DCCFAE);
          --mb-focus: #C98A12;
        }
        html[data-site-theme]:not([data-site-theme="default"]) .mbp {
          --mb-gold: var(--t-highlight);
          --mb-gold-dark: var(--t-accent);
          --mb-hero-start: color-mix(in srgb, var(--t-ink) 78%, #000);
          --mb-hero-end: var(--t-accent-darker);
          --mb-eyebrow: var(--t-highlight);
          --mb-crown-bg: linear-gradient(135deg, var(--t-card) 0%, var(--t-highlight) 55%, var(--t-line-2) 100%);
          --mb-crown-text: var(--t-ink);
          --mb-btn-text: #FFFFFF;
          --mb-hero-sub: var(--t-line);
          --mb-focus: var(--t-accent);
        }
        .mbp {
          background:
            radial-gradient(900px 380px at 50% -120px, color-mix(in srgb, var(--mb-gold) 22%, transparent), transparent 65%),
            linear-gradient(180deg, var(--k-EDE3CB) 0%, var(--k-F4ECDA) 38%, var(--k-EFE6D1) 100%);
        }
        .mbp-hero {
          position: relative;
          overflow: hidden;
          border-radius: 26px;
          border: 1px solid color-mix(in srgb, var(--mb-gold) 28%, transparent);
          background: linear-gradient(125deg, var(--mb-hero-start) 0%, var(--t-ink) 52%, var(--mb-hero-end) 100%);
          box-shadow: 0 24px 50px -22px color-mix(in srgb, var(--k-231B12) 65%, transparent), inset 0 1px 0 rgba(255,255,255,0.08);
        }
        .mbp-hero::before {
          content: ""; position: absolute; right: -90px; top: -110px; width: 340px; height: 340px; border-radius: 50%;
          background: radial-gradient(circle, color-mix(in srgb, var(--mb-gold) 38%, transparent), transparent 68%);
        }
        .mbp-hero::after {
          content: ""; position: absolute; inset: 0; pointer-events: none;
          background-image: linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px);
          background-size: 34px 34px;
          -webkit-mask-image: linear-gradient(100deg, transparent 35%, #000 100%);
          mask-image: linear-gradient(100deg, transparent 35%, #000 100%);
        }
        .mbp-crown {
          display: inline-flex; align-items: center; gap: 7px; padding: 5px 13px 5px 10px; border-radius: 999px;
          font-size: 12px; font-weight: 800; letter-spacing: 0.14em; color: var(--mb-crown-text);
          background: var(--mb-crown-bg);
          box-shadow: 0 6px 16px -6px color-mix(in srgb, var(--mb-gold) 70%, transparent), inset 0 1px 0 rgba(255,255,255,0.6);
        }
        .mbp-chip {
          display: inline-flex; align-items: center; gap: 8px; padding: 7px 13px; border-radius: 999px;
          font-size: 13px; font-weight: 600; color: #FFFFFF;
          background: rgba(255,255,255,0.07); border: 1px solid rgba(255,255,255,0.14);
          backdrop-filter: blur(6px);
        }
        .mbp-chip svg { color: var(--mb-eyebrow); }

        .mbp main section, .mbp main aside {
          background: linear-gradient(180deg, #FFFEFB 0%, var(--k-FCF8EE) 100%) !important;
          border: 1px solid color-mix(in srgb, var(--t-ink-2) 13%, transparent) !important;
          border-radius: 22px !important;
          box-shadow: 0 1px 0 rgba(255,255,255,0.9) inset, 0 18px 40px -24px color-mix(in srgb, var(--t-ink) 38%, transparent), 0 2px 6px -2px color-mix(in srgb, var(--t-ink) 6%, transparent) !important;
        }
        .mbp main section h2, .mbp main aside h2 { color: var(--k-2A2118); font-weight: 800; }
        .mbp main section h2::before {
          content: ""; display: inline-block; width: 4px; height: 1.05em; border-radius: 99px; margin-right: 10px;
          vertical-align: -0.14em; background: linear-gradient(180deg, var(--mb-gold), var(--t-accent));
        }
        .mbp main section > div:first-child.border-b, .mbp main section .border-b.border-\[color\:var\(--t-line\)\] { border-color: color-mix(in srgb, var(--t-ink-2) 12%, transparent) !important; }
        .mbp main .border-t.border-\[color\:var\(--t-line\)\] { border-color: color-mix(in srgb, var(--t-ink-2) 12%, transparent) !important; }

        .mbp main input:not([type="checkbox"]):not([type="radio"]):not([type="color"]):not([type="file"]):not(.mbp-serial),
        .mbp main select, .mbp main textarea {
          background: #FFFFFF !important;
          border: 1px solid var(--k-E2D6B8) !important;
          border-radius: 13px !important;
          box-shadow: inset 0 1px 2px color-mix(in srgb, var(--t-ink) 6%, transparent);
          transition: border-color .15s, box-shadow .15s;
        }
        .mbp main input:not([type="checkbox"]):not([type="radio"]):not([type="color"]):not([type="file"]):not(.mbp-serial):hover,
        .mbp main select:hover, .mbp main textarea:hover { border-color: var(--k-CDB98A) !important; }
        .mbp main input:not([type="checkbox"]):not([type="radio"]):not([type="color"]):not([type="file"]):not(.mbp-serial):focus,
        .mbp main select:focus, .mbp main textarea:focus {
          border-color: var(--mb-focus) !important;
          box-shadow: 0 0 0 4px color-mix(in srgb, var(--mb-focus) 22%, transparent) !important;
          outline: none;
        }
        .mbp main label > span.font-bold, .mbp main p.font-bold.text-\[color\:var\(--t-ink-2\)\] { color: var(--k-4A3A24); letter-spacing: 0.01em; }


        /* ---- page frame: left navigator | form | sticky preview ---- */
        .mbp-grid { display: grid; gap: 24px; grid-template-columns: minmax(0, 1fr); align-items: start; }
        .mbp-nav { display: none; }
        @media (min-width: 1024px) {
          .mbp-grid { grid-template-columns: minmax(0, 1fr) 380px; }
        }
        @media (min-width: 1280px) {
          .mbp-grid-3 { grid-template-columns: 208px minmax(0, 1fr) 380px; }
          .mbp-nav { display: block; position: sticky; top: 92px; }
        }
        .mbp-side { display: grid; gap: 20px; }
        @media (min-width: 1024px) { .mbp-side { position: sticky; top: 92px; } }
        .mbp-nav-title {
          margin: 0 0 10px 12px; font-size: 11.5px; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase;
          color: color-mix(in srgb, var(--mb-gold-dark) 85%, var(--t-ink));
        }
        .mbp-nav-link {
          display: flex; align-items: center; gap: 10px; padding: 9px 12px; border-radius: 13px; font-size: 13.5px; font-weight: 700;
          color: var(--t-ink-3); border: 1px solid transparent; transition: background .15s, color .15s, border-color .15s, transform .15s;
        }
        .mbp-nav-link:hover { background: color-mix(in srgb, var(--mb-gold) 16%, transparent); color: var(--k-2A2118); }
        .mbp-nav-link.is-active {
          color: var(--k-231B12); background: linear-gradient(135deg, #FFF3CC 0%, #F8DC8A 100%);
          border-color: color-mix(in srgb, var(--mb-gold-dark) 45%, transparent);
          box-shadow: 0 8px 18px -10px color-mix(in srgb, var(--mb-gold-dark) 80%, transparent);
        }
        .mbp-nav-link svg { flex-shrink: 0; }

        /* ---- hero extras ---- */
        .mbp-hero-grid { display: grid; gap: 28px; align-items: center; grid-template-columns: minmax(0, 1fr); }
        .mbp-hero-art { display: none; }
        @media (min-width: 1024px) {
          .mbp-hero-grid { grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr); }
          .mbp-hero-art { display: block; }
        }
        .mbp-hero::before { width: 520px; height: 520px; right: -140px; top: -200px; }
        .mbp-status {
          display: inline-flex; align-items: center; gap: 8px; padding: 6px 13px; border-radius: 999px; font-size: 12.5px; font-weight: 700;
          color: #D6F5E3; background: rgba(16,185,129,0.14); border: 1px solid rgba(110,231,183,0.38);
        }
        .mbp-benefit {
          display: flex; align-items: center; gap: 14px; padding: 16px 18px; border-radius: 20px;
          background: linear-gradient(180deg, #FFFEFB 0%, var(--k-FCF8EE) 100%);
          border: 1px solid color-mix(in srgb, var(--t-ink-2) 13%, transparent);
          box-shadow: 0 1px 0 rgba(255,255,255,0.9) inset, 0 16px 34px -24px color-mix(in srgb, var(--t-ink) 40%, transparent);
          transition: transform .18s, box-shadow .18s;
        }
        .mbp-benefit:hover { transform: translateY(-2px); box-shadow: 0 1px 0 rgba(255,255,255,0.9) inset, 0 22px 38px -22px color-mix(in srgb, var(--t-ink) 48%, transparent); }
        .mbp-benefit-icon {
          display: flex; height: 46px; width: 46px; flex-shrink: 0; align-items: center; justify-content: center; border-radius: 15px;
          color: var(--k-F8DA85); background: linear-gradient(135deg, var(--k-4A3A24) 0%, var(--k-231B12) 100%);
          box-shadow: 0 10px 20px -10px color-mix(in srgb, var(--k-231B12) 80%, transparent), inset 0 1px 0 rgba(255,255,255,0.14);
        }
        .mbp-perks-crown {
          display: flex; height: 30px; width: 30px; align-items: center; justify-content: center; border-radius: 10px;
          color: var(--mb-crown-text); background: var(--mb-crown-bg);
          box-shadow: 0 6px 14px -6px color-mix(in srgb, var(--mb-gold) 80%, transparent), inset 0 1px 0 rgba(255,255,255,0.6);
        }
        .mbp-side aside { overflow: hidden; }
        .mbp-preview-head {
          margin: -20px -20px 18px; padding: 16px 20px; color: #fff;
          background: linear-gradient(125deg, var(--mb-hero-start) 0%, var(--t-ink) 55%, var(--mb-hero-end) 100%);
          border-bottom: 1px solid color-mix(in srgb, var(--mb-gold) 30%, transparent);
        }
        .mbp-preview-head h2 { color: #fff !important; }
        .mbp-preview-head p { color: var(--mb-hero-sub) !important; }
        .mbp-preview-head svg { color: var(--mb-eyebrow) !important; }
        .mbp-live-dot { display: inline-block; height: 8px; width: 8px; border-radius: 99px; background: #34D399; box-shadow: 0 0 0 4px rgba(52,211,153,0.25); }

        /* primary save buttons: dark espresso with gold text */
        .mbp main button.bg-gradient-to-r {
          background: linear-gradient(135deg, var(--k-4A3A24) 0%, var(--k-231B12) 100%) !important;
          color: var(--mb-btn-text) !important;
          border: 1px solid color-mix(in srgb, var(--mb-gold) 45%, transparent);
          box-shadow: 0 12px 24px -12px color-mix(in srgb, var(--k-231B12) 70%, transparent), inset 0 1px 0 rgba(255,255,255,0.12) !important;
        }
        .mbp main button.bg-gradient-to-r:disabled { box-shadow: none !important; }
        .mbp main button.bg-\[color\:var\(--t-ink\)\] {
          background: linear-gradient(135deg, var(--k-4A3A24) 0%, var(--k-2A2118) 100%) !important;
          color: var(--mb-btn-text) !important;
          border: 1px solid color-mix(in srgb, var(--mb-gold) 30%, transparent);
        }

        /* active-package badge */
        .mbp main span.border-emerald-200 {
          background: linear-gradient(180deg, #F0FDF6, #DCFAE9) !important;
          border-color: #A7E3C0 !important;
          box-shadow: 0 6px 14px -8px rgba(16,185,129,0.6);
        }
        .mbp main .bg-white\/70, .mbp main .bg-white\/75 { background: #FFFFFF !important; border-color: color-mix(in srgb, var(--t-ink-2) 12%, transparent) !important; }
      `}</style>
      <DashboardNavbar />
      <main className="w-full px-4 py-7 sm:px-6 sm:py-9 lg:px-8 2xl:px-10">
        <header className="mbp-hero mb-6 px-6 py-8 sm:px-10 sm:py-10">
          <div className="mbp-hero-grid relative z-[1]">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="mbp-crown">
                  <Crown size={14} strokeWidth={2.4} />
                  {isBn ? "প্রিমিয়াম" : "PREMIUM"}
                </span>
                {unlocked ? (
                  <span className="mbp-status">
                    <BadgeCheck size={14} />
                    {tt("active")}
                    {expiryLabel ? ` · ${expiryLabel}` : ""}
                  </span>
                ) : null}
              </div>
              <p className="mt-4 text-[13px] font-bold uppercase tracking-[0.18em] text-[color:var(--mb-eyebrow)]">{tt("eyebrow")}</p>
              <h1 className="mt-1 text-[34px] font-extrabold leading-[1.2] text-white sm:text-[44px]">{tt("title")}</h1>
              <p className="mt-3 max-w-xl text-[16px] leading-7 text-[color:var(--mb-hero-sub)]">{tt("subtitle")}</p>
              <div className="mt-6 flex flex-wrap gap-2.5">
                <span className="mbp-chip"><ImagePlus size={15} />{isBn ? "নিজের লোগো" : "Your logo"}</span>
                <span className="mbp-chip"><Type size={15} />{isBn ? "নিজের নাম" : "Your name"}</span>
                <span className="mbp-chip"><Palette size={15} />{isBn ? "নিজের রঙ" : "Your colour"}</span>
              </div>
            </div>
            <div className="mbp-hero-art">
              <HeroArt brand={previewBrand} isBn={isBn} />
            </div>
          </div>
        </header>
        <BenefitStrip isBn={isBn} />
        {content}
      </main>
      {toast ? (
        <div className="fixed bottom-4 right-4 z-[60] max-w-sm" role="status" aria-live="polite">
          <div className={`flex items-start gap-2.5 rounded-xl border bg-[color:var(--t-card)] px-4 py-3 shadow-lg ${toast.type === "success" ? "border-emerald-200" : "border-[color:var(--t-accent-border)]"}`}>
            {toast.type === "success" ? <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-600" /> : <AlertCircle size={17} className="mt-0.5 shrink-0 text-red-500" />}
            <p className={`text-sm font-semibold ${toast.type === "success" ? "text-emerald-700" : "text-red-700"}`}>{toast.message}</p>
          </div>
        </div>
      ) : null}
    </div>
  );

  /* ---------------- loading / error ---------------- */
  if (loadState === "loading") {
    return pageShell(
      <div className="flex items-center justify-center py-20">
        <div className="flex items-center gap-2 rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] px-5 py-3 text-sm font-semibold text-[color:var(--t-ink-2)] shadow-sm">
          <RefreshCw size={16} className="animate-spin text-[color:var(--t-accent)]" />
          {tt("loading")}
        </div>
      </div>,
    );
  }

  if (loadState === "error") {
    return pageShell(
      <div className="mx-auto max-w-lg rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-6 text-center shadow-sm">
        <AlertCircle size={28} className="mx-auto text-red-500" />
        <p className="mt-3 text-base font-bold text-[color:var(--t-ink)]">{tt("loadFailed")}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[color:var(--t-accent)] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[color:var(--t-accent-dark)]"
        >
          <RefreshCw size={15} />
          {tt("retry")}
        </button>
      </div>,
    );
  }

  /* ---------------- locked (package not active) ---------------- */
  if (!unlocked) {
    const benefits: TxKey[] = ["benefit1", "benefit2", "benefit3", "benefit4"];
    return pageShell(
      <div className="mbp-grid">
        <section className="overflow-hidden rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] shadow-sm">
          <div aria-hidden="true" className="h-1.5 w-full bg-gradient-to-r from-amber-600 via-violet-500 to-amber-400" />
          <div className="p-6 sm:p-8">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[color:var(--t-ink)] text-amber-300">
              <LockKeyhole size={26} />
            </span>
            <h2 className="mt-5 text-2xl font-bold text-[color:var(--t-ink)]">{tt("lockedTitle")}</h2>
            <p className="mt-2 text-[15px] leading-7 text-[color:var(--t-ink-3)]">{tt("lockedText")}</p>

            {hasSavedBrand ? (
              <p className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold leading-6 text-amber-900">{tt("lockedExpired")}</p>
            ) : null}

            <ul className="mt-5 space-y-2.5">
              {benefits.map((key) => (
                <li key={key} className="flex items-start gap-2.5 text-[15px] font-semibold text-[color:var(--t-ink)]">
                  <BadgeCheck size={18} className="mt-0.5 shrink-0 text-emerald-600" />
                  {tt(key)}
                </li>
              ))}
            </ul>

            <Link
              href="/subscription"
              className="group mt-7 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-600 via-amber-600 to-violet-600 px-5 py-3 text-base font-extrabold text-white shadow-[0_8px_18px_rgba(79,70,229,0.24)] transition duration-200 hover:-translate-y-0.5 sm:w-auto"
            >
              {tt("buy")}
              <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
            </Link>

            {saved.logoUrl ? (
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => void handleLogoRemove()}
                  disabled={logoBusy !== "idle"}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700 underline-offset-2 hover:underline disabled:opacity-60"
                >
                  {logoBusy === "removing" ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                  {logoBusy === "removing" ? tt("logoRemoving") : tt("logoRemove")}
                </button>
                {logoError ? <p className="mt-1.5 text-[13px] font-semibold text-red-700">{logoError}</p> : null}
              </div>
            ) : null}
          </div>
        </section>

        <aside className="h-fit rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-[color:var(--t-ink)]">
              <Sparkles size={16} className="text-[color:var(--t-accent)]" />
              {tt("preview")}
            </h2>
            <span className="rounded-full bg-[color:var(--t-card-3)] px-2.5 py-0.5 text-[11.5px] font-bold text-[color:var(--t-ink-3)]">{tt("sample")}</span>
          </div>
          <div className="pointer-events-none select-none opacity-90">
            <BrandPreview brand={hasSavedBrand ? saved : EMPTY_BRAND} tt={tt} isSample={!hasSavedBrand} />
          </div>
        </aside>
      </div>,
    );
  }

  /* ---------------- unlocked: form + live preview ---------------- */
  const logoShown = localLogo || draft.logoUrl;
  const dashboardImageShown = dashboardImagePreview || dashboardSettings.bannerImageUrl;
  const textFields: { key: TextKey; label: TxKey; placeholder: TxKey; type?: string; inputMode?: "tel" | "email" | "url" }[] = [
    { key: "phone", label: "phone", placeholder: "phonePh", type: "tel", inputMode: "tel" },
    { key: "email", label: "email", placeholder: "emailPh", type: "email", inputMode: "email" },
    { key: "website", label: "website", placeholder: "websitePh", type: "text", inputMode: "url" },
  ];

  return pageShell(
    <div className="mbp-grid mbp-grid-3">
      {cropFile ? (
        <BannerImageCropper
          file={cropFile}
          initialLayout={dashboardSettings.bannerMode === "image-full" ? "image-full" : "image-half"}
          isBn={isBn}
          busy={dashboardImageBusy !== "idle"}
          onCancel={() => setCropFile(null)}
          onConfirm={(cropped, layout) => void uploadCroppedDashboardImage(cropped, layout)}
        />
      ) : null}
      <SectionNav isBn={isBn} />
      <div className="min-w-0 space-y-6">
      <section id="mb-brand" className="scroll-mt-24 min-w-0 rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-4 shadow-sm sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--t-line)] pb-4">
          <h2 className="text-lg font-bold text-[color:var(--t-ink)]">{tt("formTitle")}</h2>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[12.5px] font-bold text-emerald-800">
            <BadgeCheck size={14} />
            {tt("active")}
            {expiryLabel ? <span className="font-semibold text-emerald-700"> · {tt("expires")}: {expiryLabel}</span> : null}
          </span>
        </div>

        {/* Logo */}
        <div className="mb-6">
          <p className="mb-2 text-[13.5px] font-bold text-[color:var(--t-ink-2)]">{tt("logo")}</p>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-[color:var(--k-D9C9A3)] bg-white/70">
              {logoShown ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoShown} alt="" className="max-h-full max-w-full object-contain p-1.5" />
              ) : (
                <ImagePlus size={28} className="text-[color:var(--k-B8A67E)]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={logoBusy !== "idle"}
                  className="inline-flex items-center gap-2 rounded-xl bg-[color:var(--t-ink)] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[color:var(--k-2A2115)] disabled:opacity-60"
                >
                  {logoBusy === "uploading" ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
                  {logoBusy === "uploading" ? tt("logoUploading") : draft.logoUrl ? tt("logoChange") : tt("logoChoose")}
                </button>
                {draft.logoUrl && logoBusy === "idle" ? (
                  <button
                    type="button"
                    onClick={() => void handleLogoRemove()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-bold text-red-700 transition hover:bg-red-100"
                  >
                    <Trash2 size={15} />
                    {tt("logoRemove")}
                  </button>
                ) : null}
                {logoBusy === "removing" ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[color:var(--t-ink-3)]">
                    <Loader2 size={14} className="animate-spin" />
                    {tt("logoRemoving")}
                  </span>
                ) : null}
              </div>
              <p className="mt-2 text-[13px] text-[color:var(--t-muted)]">{tt("logoHint")}</p>
              {logoError ? (
                <p className="mt-1.5 flex items-start gap-1.5 text-[13px] font-semibold text-red-700">
                  <AlertCircle size={14} className="mt-0.5 shrink-0" />
                  {logoError}
                </p>
              ) : null}
            </div>
            <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleLogoChosen} />
          </div>
        </div>

        {/* Text fields */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label={tt("brandName")} error={fieldErrors.brandName}>
              <input
                type="text"
                value={draft.brandName}
                maxLength={MAX_LENGTH.brandName}
                placeholder={tt("brandNamePh")}
                onChange={(event) => setField("brandName", event.target.value)}
                className={inputClass(Boolean(fieldErrors.brandName))}
              />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label={tt("tagline")} error={fieldErrors.tagline}>
              <input
                type="text"
                value={draft.tagline}
                maxLength={MAX_LENGTH.tagline}
                placeholder={tt("taglinePh")}
                onChange={(event) => setField("tagline", event.target.value)}
                className={inputClass(Boolean(fieldErrors.tagline))}
              />
            </Field>
          </div>

          {textFields.map((field) => (
            <Field key={field.key} label={tt(field.label)} error={fieldErrors[field.key]}>
              <input
                type={field.type || "text"}
                inputMode={field.inputMode}
                value={draft[field.key]}
                maxLength={MAX_LENGTH[field.key]}
                placeholder={tt(field.placeholder)}
                onChange={(event) => setField(field.key, event.target.value)}
                className={inputClass(Boolean(fieldErrors[field.key]))}
              />
            </Field>
          ))}

          <div className="sm:col-span-2">
            <Field label={tt("address")} error={fieldErrors.address}>
              <input
                type="text"
                value={draft.address}
                maxLength={MAX_LENGTH.address}
                placeholder={tt("addressPh")}
                onChange={(event) => setField("address", event.target.value)}
                className={inputClass(Boolean(fieldErrors.address))}
              />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label={tt("footerText")} error={fieldErrors.footerText}>
              <input
                type="text"
                value={draft.footerText}
                maxLength={MAX_LENGTH.footerText}
                placeholder={tt("footerTextPh")}
                onChange={(event) => setField("footerText", event.target.value)}
                className={inputClass(Boolean(fieldErrors.footerText))}
              />
            </Field>
          </div>

          {/* Colour */}
          <div className="sm:col-span-2">
            <span className="mb-1.5 block text-[13.5px] font-bold text-[color:var(--t-ink-2)]">{tt("color")}</span>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_PRESETS.map((preset) => {
                const active = draft.primaryColor.toLowerCase() === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    aria-label={preset}
                    aria-pressed={active}
                    onClick={() => setField("primaryColor", preset)}
                    className={`h-9 w-9 rounded-full border-2 transition hover:scale-110 ${active ? "border-[color:var(--t-ink)] ring-2 ring-[color:var(--t-ink)]/25" : "border-white shadow-sm"}`}
                    style={{ background: preset }}
                  />
                );
              })}
              <label className="relative inline-flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-white shadow-sm" title={tt("color")}>
                <input
                  type="color"
                  value={colorValue}
                  onChange={(event) => setField("primaryColor", event.target.value.toLowerCase())}
                  className="absolute inset-[-8px] h-[52px] w-[52px] cursor-pointer border-0 bg-transparent p-0"
                  aria-label={tt("color")}
                />
              </label>
              <input
                type="text"
                value={draft.primaryColor}
                maxLength={MAX_LENGTH.primaryColor}
                placeholder="#dc2626"
                onChange={(event) => setField("primaryColor", event.target.value.trim())}
                className={`${inputClass(Boolean(fieldErrors.primaryColor))} !w-28 font-mono`}
                aria-label={tt("color")}
              />
              {draft.primaryColor ? (
                <button
                  type="button"
                  onClick={() => setField("primaryColor", "")}
                  className="rounded-xl border border-[color:var(--t-line)] bg-white/70 px-3 py-2 text-[13px] font-bold text-[color:var(--t-ink-2)] transition hover:bg-[color:var(--t-card-2)]"
                >
                  {tt("colorClear")}
                </button>
              ) : null}
            </div>
            <p className="mt-1.5 text-[13px] text-[color:var(--t-muted)]">{tt("colorHint")}</p>
            {fieldErrors.primaryColor ? (
              <p className="mt-1.5 flex items-start gap-1.5 text-[13px] font-semibold text-red-700">
                <AlertCircle size={14} className="mt-0.5 shrink-0" />
                {fieldErrors.primaryColor}
              </p>
            ) : null}
          </div>
        </div>

        {/* Save bar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[color:var(--t-line)] pt-5">
          <p className={`text-sm font-semibold ${dirty ? "text-amber-700" : "text-emerald-700"}`}>{dirty ? tt("unsaved") : tt("upToDate")}</p>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={!dirty || saving}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-600 to-violet-600 px-6 py-2.5 text-[15px] font-extrabold text-white shadow-[0_8px_18px_rgba(79,70,229,0.22)] transition hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-50 disabled:shadow-none"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {saving ? tt("saving") : tt("save")}
          </button>
        </div>
      </section>

      {/* On/off switches */}
      <section id="mb-extras" className="scroll-mt-24 min-w-0 rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-4 shadow-sm sm:p-6">
        <h2 className="text-lg font-bold text-[color:var(--t-ink)]">{tt("extrasTitle")}</h2>
        <p className="mt-1 text-[13.5px] text-[color:var(--t-muted)]">{tt("extrasHint")}</p>
        <ul className="mt-4 divide-y divide-[color:var(--t-line)]">
          {([
            { key: "showWhatsappBall", label: "swWhatsapp", hint: "swWhatsappHint" },
            { key: "showAdminChatBall", label: "swChat", hint: "swChatHint" },
            { key: "showFooterCredit", label: "swFooter", hint: "swFooterHint" },
            { key: "showPopups", label: "swPopups", hint: "swPopupsHint" },
          ] as { key: SwitchKey; label: TxKey; hint: TxKey }[]).map((item) => {
            const on = switches[item.key];
            const busy = switchBusy === item.key;
            return (
              <li key={item.key} className="flex items-center justify-between gap-4 py-3.5">
                <div className="min-w-0">
                  <p className="text-[14.5px] font-bold text-[color:var(--t-ink)]">{tt(item.label)}</p>
                  <p className="mt-0.5 text-[13px] leading-snug text-[color:var(--t-muted)]">{tt(item.hint)}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={tt(item.label)}
                  disabled={switchBusy !== null}
                  onClick={() => void toggleSwitch(item.key)}
                  className="flex shrink-0 items-center gap-2.5 disabled:cursor-wait"
                >
                  <span className={`w-8 text-right text-[12.5px] font-bold ${on ? "text-emerald-700" : "text-[color:var(--k-8A7753)]"}`}>
                    {on ? tt("switchOn") : tt("switchOff")}
                  </span>
                  <span
                    className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${on ? "bg-emerald-500" : "bg-[color:var(--k-CDBE98)]"} ${busy ? "opacity-70" : ""}`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${on ? "translate-x-6" : "translate-x-1"}`}
                    />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Per-user dashboard hero/banner customization. */}
      <section id="mb-banner" className="scroll-mt-24 min-w-0 rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-4 shadow-sm sm:p-6">
        <div className="mb-4 border-b border-[color:var(--t-line)] pb-4">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[color:var(--t-ink)]">
            <ImagePlus size={19} className="text-[color:var(--t-accent)]" />
            {isBn ? "ড্যাশবোর্ড ব্যানার কাস্টমাইজ করুন" : "Customize dashboard banner"}
          </h2>
          <p className="mt-1 max-w-3xl text-[13.5px] leading-6 text-[color:var(--t-muted)]">
            {isBn
              ? "আপনার ড্যাশবোর্ডের লেখা, রঙ, বাটন, মাঝের অ্যাডমিন মেসেজ এবং ডান পাশের কার্ড বা নিজের ব্যানার ছবি ঠিক করুন। এই পরিবর্তন শুধু আপনার অ্যাকাউন্টে দেখা যাবে।"
              : "Change the texts, colour and buttons, the admin message in the middle, and the right-side card or your own banner image. These settings affect only your account."}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-[13.5px] font-bold text-[color:var(--t-ink-2)]">
              {isBn ? "স্বাগতমের নিজের লেখা" : "Your welcome heading"}
            </span>
            <input
              type="text"
              value={dashboardSettings.welcomeText}
              maxLength={100}
              disabled={dashboardSaving}
              placeholder={isBn ? "খালি রাখলে ‘আবার স্বাগতম,’ দেখাবে" : "Leave blank to show ‘Welcome back,’"}
              onChange={(event) => setDashboardSettings((current) => ({ ...current, welcomeText: event.target.value }))}
              className="h-11 w-full rounded-xl border border-[color:var(--t-line)] bg-white/80 px-3.5 text-[14px] text-[color:var(--t-ink)] outline-none transition placeholder:text-[color:var(--k-A89878)] focus:border-[color:var(--t-accent)] focus:ring-2 focus:ring-[color:var(--t-accent)]/20"
            />
            <span className="mt-1 block text-[12px] text-[color:var(--k-9A8969)]">
              {isBn ? "এটি স্থায়ীভাবে সেভ থাকবে; পাশে ইউজারের নাম আগের মতোই থাকবে। সর্বোচ্চ ১০০ অক্ষর।" : "This stays saved, while the user's name remains beside it. Up to 100 characters."}
            </span>
          </label>

          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-[13.5px] font-bold text-[color:var(--t-ink-2)]">
              {isBn ? "ওপরের ছোট লাইন" : "Small line above the heading"}
            </span>
            <input
              type="text"
              value={dashboardSettings.eyebrowText}
              maxLength={BANNER_LIMITS.eyebrowText}
              disabled={dashboardSaving}
              placeholder={isBn ? "খালি রাখলে ‘আপনার কম্পিউটার দোকান, এখন অনলাইনে’ দেখাবে" : "Leave blank to show the default line"}
              onChange={(event) => setDashboardSettings((current) => ({ ...current, eyebrowText: event.target.value }))}
              className="h-11 w-full rounded-xl border border-[color:var(--t-line)] bg-white/80 px-3.5 text-[14px] text-[color:var(--t-ink)] outline-none transition placeholder:text-[color:var(--k-A89878)] focus:border-[color:var(--t-accent)] focus:ring-2 focus:ring-[color:var(--t-accent)]/20"
            />
            <span className="mt-1 block text-[12px] text-[color:var(--k-9A8969)]">
              {isBn ? `যেমন: এনআইডি, ফটোকপি ও অনলাইন সেবা কেন্দ্র। সর্বোচ্চ ${BANNER_LIMITS.eyebrowText.toLocaleString("bn-BD")} অক্ষর।` : `For example: NID, photocopy and online service centre. Up to ${BANNER_LIMITS.eyebrowText} characters.`}
            </span>
          </label>

          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-[13.5px] font-bold text-[color:var(--t-ink-2)]">
              {isBn ? "বর্ণনার লেখা (শিরোনামের নিচে)" : "Description (under the heading)"}
            </span>
            <textarea
              value={dashboardSettings.leadText}
              maxLength={BANNER_LIMITS.leadText}
              rows={3}
              disabled={dashboardSaving}
              placeholder={isBn ? "খালি রাখলে আগের বর্ণনা (এনআইডি, পিডিএফ, ছবি ও ভিডিও...) দেখাবে" : "Leave blank to show the default description"}
              onChange={(event) => setDashboardSettings((current) => ({ ...current, leadText: event.target.value }))}
              className="w-full resize-none rounded-xl border border-[color:var(--t-line)] bg-white/80 px-3.5 py-2.5 text-[14px] leading-6 text-[color:var(--t-ink)] outline-none transition placeholder:text-[color:var(--k-A89878)] focus:border-[color:var(--t-accent)] focus:ring-2 focus:ring-[color:var(--t-accent)]/20"
            />
            <span className="mt-1 flex justify-between gap-3 text-[12px] text-[color:var(--k-9A8969)]">
              <span>{isBn ? "দোকানের পরিচয় বা সার্ভিসের কথা লিখুন।" : "Describe your shop or services."}</span>
              <span>{dashboardSettings.leadText.length}/{BANNER_LIMITS.leadText}</span>
            </span>
          </label>

          <div className="sm:col-span-2">
            <span className="mb-1.5 block text-[13.5px] font-bold text-[color:var(--t-ink-2)]">
              {isBn ? "ব্যানারের রঙ" : "Banner colour"}
            </span>
            <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label={isBn ? "ব্যানারের রঙ" : "Banner colour"}>
              {DASHBOARD_THEME_IDS.map((id) => {
                const theme = DASHBOARD_THEMES[id];
                const selected = dashboardSettings.theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={dashboardSaving}
                    onClick={() => setDashboardSettings((current) => ({ ...current, theme: id }))}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-[12.5px] font-bold transition disabled:opacity-50 ${selected ? "border-[color:var(--t-accent)] bg-white ring-2 ring-[color:var(--t-accent)]/20 text-[color:var(--t-ink)]" : "border-[color:var(--t-line)] bg-white/70 text-[color:var(--t-ink-2)] hover:border-[color:var(--k-C9B88F)]"}`}
                  >
                    <span className="relative inline-block h-7 w-10 overflow-hidden rounded-md border border-black/10" style={{ backgroundColor: theme.bg }}>
                      <span className="absolute bottom-1 left-1 h-1.5 w-5 rounded-full" style={{ backgroundColor: theme.accent }} />
                    </span>
                    {isBn ? theme.label.bn : theme.label.en}
                  </button>
                );
              })}
            </div>
            <div
              className="mt-3 rounded-xl border px-4 py-3.5"
              style={{ backgroundColor: DASHBOARD_THEMES[dashboardSettings.theme].bg, borderColor: DASHBOARD_THEMES[dashboardSettings.theme].border }}
            >
              <p className="text-[12.5px] font-medium" style={{ color: DASHBOARD_THEMES[dashboardSettings.theme].accent }}>
                {dashboardSettings.eyebrowText.trim() || (isBn ? "আপনার কম্পিউটার দোকান, এখন অনলাইনে" : "Your computer shop, now online")}
              </p>
              <p className="mt-1 text-[19px] font-bold leading-snug text-white">
                {dashboardSettings.welcomeText.trim() || (isBn ? "আবার স্বাগতম," : "Welcome back,")}{" "}
                <span style={{ color: DASHBOARD_THEMES[dashboardSettings.theme].accent }}>{isBn ? "আপনার নাম" : "Your name"}</span>
              </p>
              <p className="mt-1 line-clamp-2 text-[12.5px] leading-5" style={{ color: DASHBOARD_THEMES[dashboardSettings.theme].soft }}>
                {dashboardSettings.leadText.trim() || (isBn ? "এনআইডি, পিডিএফ, ছবি ও ভিডিও — কম্পিউটার দোকানের সব কাজ এক পাতায়।" : "NID, PDF, images and videos — every computer-shop service on one page.")}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {dashboardSettings.button1Type !== "hide" ? (
                  <span className="rounded-md bg-[color:var(--t-accent)] px-3 py-1 text-[12px] font-semibold text-white">
                    {dashboardSettings.button1Label.trim() || (isBn ? "সব টুল দেখুন" : "Explore all tools")}
                  </span>
                ) : null}
                {dashboardSettings.button2Type !== "hide" ? (
                  <span className="rounded-md border border-white/35 px-3 py-1 text-[12px] font-medium text-white">
                    {dashboardSettings.button2Label.trim() || (isBn ? "আমার ফাইল" : "My Files")}
                  </span>
                ) : null}
              </div>
            </div>
            <span className="mt-1 block text-[12px] text-[color:var(--k-9A8969)]">
              {isBn ? "ওপরে ব্যানারের ছোট প্রিভিউ। সেভ করলে ড্যাশবোর্ডে এই রঙ আসবে।" : "A small preview of the banner. Save to apply the colour on your dashboard."}
            </span>
          </div>

          {([1, 2] as const).map((n) => {
            const labelKey = `button${n}Label` as const;
            const typeKey = `button${n}Type` as const;
            const valueKey = `button${n}Value` as const;
            const type = dashboardSettings[typeKey];
            const defaultLabel = n === 1 ? (isBn ? "সব টুল দেখুন" : "Explore all tools") : (isBn ? "আমার ফাইল" : "My Files");
            return (
              <div key={n} className="rounded-xl border border-[color:var(--t-nav-active)] bg-white/70 p-3.5 sm:col-span-2">
                <p className="mb-2.5 text-[14px] font-bold text-[color:var(--t-ink)]">
                  {n === 1 ? (isBn ? "প্রথম বাটন (লাল)" : "First button (red)") : (isBn ? "দ্বিতীয় বাটন (সাদা বর্ডার)" : "Second button (outlined)")}
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="block">
                    <span className="mb-1 block text-[12.5px] font-bold text-[color:var(--t-ink-2)]">{isBn ? "বাটনের নাম" : "Button text"}</span>
                    <input
                      type="text"
                      value={dashboardSettings[labelKey]}
                      maxLength={BANNER_LIMITS.buttonLabel}
                      disabled={dashboardSaving || type === "hide"}
                      placeholder={defaultLabel}
                      onChange={(event) => setDashboardSettings((current) => ({ ...current, [labelKey]: event.target.value }))}
                      className="h-10 w-full rounded-lg border border-[color:var(--t-line)] bg-white px-3 text-[13.5px] text-[color:var(--t-ink)] outline-none transition placeholder:text-[color:var(--k-A89878)] focus:border-[color:var(--t-accent)] focus:ring-2 focus:ring-[color:var(--t-accent)]/20 disabled:opacity-50"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[12.5px] font-bold text-[color:var(--t-ink-2)]">{isBn ? "বাটন চাপলে কী হবে" : "What the button does"}</span>
                    <select
                      value={type}
                      disabled={dashboardSaving}
                      onChange={(event) => {
                        const nextType = event.target.value as BannerButtonType;
                        setDashboardSettings((current) => ({
                          ...current,
                          [typeKey]: nextType,
                          [valueKey]: nextType === "page" ? BANNER_BUTTON_PAGES[0].path : "",
                        }));
                      }}
                      className="h-10 w-full rounded-lg border border-[color:var(--t-line)] bg-white px-3 text-[13.5px] text-[color:var(--t-ink)] outline-none focus:border-[color:var(--t-accent)] focus:ring-2 focus:ring-[color:var(--t-accent)]/20"
                    >
                      <option value="default">{n === 1 ? (isBn ? "আগের মতো (সব টুল)" : "Default (all tools)") : (isBn ? "আগের মতো (আমার ফাইল)" : "Default (my files)")}</option>
                      <option value="whatsapp">{isBn ? "আমার WhatsApp-এ নিয়ে যাক" : "Open my WhatsApp"}</option>
                      <option value="phone">{isBn ? "আমার নম্বরে ফোন করুক" : "Call my number"}</option>
                      <option value="page">{isBn ? "সাইটের একটি পেজ খুলুক" : "Open a page on the site"}</option>
                      <option value="hide">{isBn ? "বাটনটি দেখাবেন না" : "Hide this button"}</option>
                    </select>
                  </label>
                  {type === "whatsapp" || type === "phone" ? (
                    <label className="block">
                      <span className="mb-1 block text-[12.5px] font-bold text-[color:var(--t-ink-2)]">{type === "whatsapp" ? (isBn ? "WhatsApp নম্বর" : "WhatsApp number") : (isBn ? "ফোন নম্বর" : "Phone number")}</span>
                      <input
                        type="tel"
                        inputMode="tel"
                        value={dashboardSettings[valueKey]}
                        maxLength={BANNER_LIMITS.buttonValue}
                        disabled={dashboardSaving}
                        placeholder="01XXXXXXXXX"
                        onChange={(event) => setDashboardSettings((current) => ({ ...current, [valueKey]: event.target.value }))}
                        className="h-10 w-full rounded-lg border border-[color:var(--t-line)] bg-white px-3 text-[13.5px] text-[color:var(--t-ink)] outline-none transition placeholder:text-[color:var(--k-A89878)] focus:border-[color:var(--t-accent)] focus:ring-2 focus:ring-[color:var(--t-accent)]/20"
                      />
                    </label>
                  ) : type === "page" ? (
                    <label className="block">
                      <span className="mb-1 block text-[12.5px] font-bold text-[color:var(--t-ink-2)]">{isBn ? "কোন পেজ" : "Which page"}</span>
                      <select
                        value={dashboardSettings[valueKey]}
                        disabled={dashboardSaving}
                        onChange={(event) => setDashboardSettings((current) => ({ ...current, [valueKey]: event.target.value }))}
                        className="h-10 w-full rounded-lg border border-[color:var(--t-line)] bg-white px-3 text-[13.5px] text-[color:var(--t-ink)] outline-none focus:border-[color:var(--t-accent)] focus:ring-2 focus:ring-[color:var(--t-accent)]/20"
                      >
                        {BANNER_BUTTON_PAGES.map((page) => (
                          <option key={page.path} value={page.path}>{isBn ? page.bn : page.en}</option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                </div>
                {type === "whatsapp" ? (
                  <p className="mt-2 text-[12px] text-[color:var(--k-9A8969)]">
                    {isBn ? "01 দিয়ে শুরু করা নম্বর দিলে নিজে থেকে দেশের কোড (৮৮০) যোগ হবে। চাপলে নতুন ট্যাবে WhatsApp খুলবে।" : "A number starting with 01 gets the country code (880) added automatically. It opens WhatsApp in a new tab."}
                  </p>
                ) : null}
              </div>
            );
          })}

          <div className="flex items-center justify-between gap-3 rounded-xl border border-[color:var(--t-nav-active)] bg-white/70 p-3.5 sm:col-span-2">
            <div className="min-w-0">
              <p className="text-[14px] font-bold text-[color:var(--t-ink)]">
                {isBn ? "মাঝখানের অ্যাডমিন মেসেজ দেখান" : "Show the admin message panel"}
              </p>
              <p className="mt-0.5 text-[12.5px] leading-snug text-[color:var(--t-muted)]">
                {isBn ? "বন্ধ করলে ড্যাশবোর্ড ব্যানারের মাঝের Chat with Admin অংশটি আর দেখাবে না। ভাসমান চ্যাট বাটন আলাদা সেটিংস।" : "Turn off to hide the Chat with Admin panel in the dashboard banner. The floating chat button has its own switch."}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={dashboardSettings.showAdminMessage}
              disabled={dashboardSaving}
              onClick={() => setDashboardSettings((current) => ({ ...current, showAdminMessage: !current.showAdminMessage }))}
              className="flex shrink-0 items-center gap-2.5 disabled:opacity-50"
            >
              <span className={`text-[12px] font-bold ${dashboardSettings.showAdminMessage ? "text-emerald-700" : "text-[color:var(--k-8A7753)]"}`}>
                {dashboardSettings.showAdminMessage ? (isBn ? "চালু" : "On") : (isBn ? "বন্ধ" : "Off")}
              </span>
              <span className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${dashboardSettings.showAdminMessage ? "bg-emerald-500" : "bg-[color:var(--k-CDBE98)]"}`}>
                <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${dashboardSettings.showAdminMessage ? "translate-x-6" : "translate-x-1"}`} />
              </span>
            </button>
          </div>

          {dashSaveBar("content")}

          <div className="sm:col-span-2">
            <span className="mb-1.5 block text-[13.5px] font-bold text-[color:var(--t-ink-2)]">
              {isBn ? "ওয়েবসাইটের রঙের থিম" : "Website colour theme"}
            </span>
            <p className="mb-2.5 text-[12.5px] leading-5 text-[color:var(--t-muted)]">
              {isBn ? "ড্যাশবোর্ড, নেভবার ও সব টুল পেজ আপনার পছন্দের রঙে দেখাবে। শুধু আপনার নিজের স্ক্রিনে প্রযোজ্য। বাছাই করলেই ওপরের নেভবারে রঙ বদলে দেখতে পারবেন, সেভ করলে স্থায়ী হবে।" : "The dashboard, navbar and all tool pages use your colours. It only applies to your own screen. The navbar above changes as soon as you pick one; save to keep it."}
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" role="radiogroup" aria-label={isBn ? "ওয়েবসাইটের রঙের থিম" : "Website colour theme"}>
              {SITE_THEME_IDS.map((id) => {
                const theme = SITE_THEMES[id];
                const selected = dashboardSettings.siteTheme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={dashboardSaving}
                    onClick={() => setDashboardSettings((current) => ({ ...current, siteTheme: id }))}
                    className={`flex flex-col gap-2 rounded-xl border p-2.5 text-left transition disabled:opacity-50 ${selected ? "border-[color:var(--t-accent)] bg-white ring-2 ring-[color:var(--t-accent)]/20" : "border-[color:var(--t-line)] bg-white/70 hover:border-[color:var(--k-C9B88F)]"}`}
                  >
                    <span className="block overflow-hidden rounded-lg border" style={{ backgroundColor: theme.bg, borderColor: theme.line }}>
                      <span className="flex items-center gap-1.5 border-b px-2 py-1.5" style={{ backgroundColor: theme.card, borderColor: theme.line }}>
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: theme.accent }} />
                        <span className="h-1.5 w-8 rounded-full" style={{ backgroundColor: theme.ink }} />
                        <span className="ml-auto h-1.5 w-5 rounded-full" style={{ backgroundColor: theme.line }} />
                      </span>
                      <span className="grid grid-cols-4 gap-1.5 p-2">
                        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                          <span key={i} className="aspect-square rounded-[4px]" style={{ backgroundColor: i === 0 ? theme.accent : theme.card, border: `1px solid ${theme.line}` }} />
                        ))}
                      </span>
                    </span>
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-extrabold text-[color:var(--t-ink)]">{isBn ? theme.label.bn : theme.label.en}</span>
                      {selected ? <CheckCircle2 size={16} className="shrink-0 text-emerald-600" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {dashSaveBar("siteTheme")}

          <div className="sm:col-span-2">
            <span className="mb-1.5 block text-[13.5px] font-bold text-[color:var(--t-ink-2)]">
              {isBn ? "ব্যানার কোথায় থাকবে" : "Where the banner goes"}
            </span>
            <p className="mb-2.5 text-[12.5px] leading-5 text-[color:var(--t-muted)]">
              {isBn ? "ব্যানার টুলসের উপরে বা নিচে রাখতে পারেন, অথবা পুরো সরিয়ে দিতে পারেন। সরিয়ে দিলে ড্যাশবোর্ডে সব টুল একসাথে দেখাবে।" : "Keep the banner above or below the tools, or remove it. When removed, the dashboard shows all tools."}
            </p>
            <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label={isBn ? "ব্যানারের অবস্থান" : "Banner position"}>
              {BANNER_POSITION_OPTIONS.map((option) => {
                const selected = dashboardSettings.bannerPosition === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={dashboardSaving}
                    onClick={() => setDashboardSettings((current) => ({ ...current, bannerPosition: option.value }))}
                    className={`flex flex-col gap-2 rounded-xl border p-2.5 text-left transition disabled:opacity-50 ${selected ? "border-[color:var(--t-accent)] bg-white ring-2 ring-[color:var(--t-accent)]/20" : "border-[color:var(--t-line)] bg-white/70 hover:border-[color:var(--k-C9B88F)]"}`}
                  >
                    <PositionMock position={option.value} themeId={dashboardSettings.theme} />
                    <span className="text-[13px] font-extrabold text-[color:var(--t-ink)]">{isBn ? option.bn : option.en}</span>
                    <span className="text-[11.5px] leading-snug text-[color:var(--t-muted)]">{isBn ? option.noteBn : option.noteEn}</span>
                  </button>
                );
              })}
            </div>
            {dashboardSettings.bannerPosition === "hidden" ? (
              <p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-[12.5px] font-semibold leading-5 text-[#6B4515]" role="note">
                {isBn ? "ব্যানার সরানো থাকলে লেখা, বাটন, অ্যাডমিন চ্যাট প্যানেল ও নিচের ব্যানার সেটিংস ড্যাশবোর্ডে দেখাবে না।" : "While the banner is removed, its text, buttons, admin chat panel and the banner settings below are not shown on the dashboard."}
              </p>
            ) : null}
          </div>

          <div className="sm:col-span-2">
            <span className="mb-1.5 block text-[13.5px] font-bold text-[color:var(--t-ink-2)]">
              {isBn ? "ডান পাশের কার্ড / ব্যানারের ধরন" : "Right-side card / banner layout"}
            </span>
            <p className="mb-2.5 text-[12.5px] leading-5 text-[color:var(--t-muted)]">
              {isBn ? "নিচের ছোট ছবিগুলো দেখুন কোন ধরনে ড্যাশবোর্ড কেমন দেখাবে। যে ধরনে ছবি লাগে, তার সাইজও লেখা আছে। আপনার আপলোড করা ছবি ও লোগো এখানেই বসে দেখা যাবে।" : "The small pictures show how the dashboard looks in each layout. The size is written where an image is needed. Your uploaded image and logo appear right here."}
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="radiogroup" aria-label={isBn ? "ব্যানারের ধরন" : "Banner layout"}>
              {BANNER_LAYOUT_OPTIONS.map((option) => {
                const selected = dashboardSettings.bannerMode === option.mode;
                const missingImage = option.needs === "image" && !dashboardImageShown;
                const missingLogo = option.needs === "logo" && !previewBrand.logoUrl;
                return (
                  <button
                    key={option.mode}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={dashboardSaving}
                    onClick={() => setDashboardSettings((current) => ({ ...current, bannerMode: option.mode }))}
                    className={`flex flex-col gap-2 rounded-xl border p-2.5 text-left transition disabled:opacity-50 ${selected ? "border-[color:var(--t-accent)] bg-white ring-2 ring-[color:var(--t-accent)]/20" : "border-[color:var(--t-line)] bg-white/70 hover:border-[color:var(--k-C9B88F)]"}`}
                  >
                    <BannerMock
                      mode={option.mode}
                      themeId={dashboardSettings.theme}
                      showAdmin={dashboardSettings.showAdminMessage}
                      imageUrl={dashboardImageShown}
                      logoUrl={previewBrand.logoUrl}
                      isBn={isBn}
                    />
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-[13px] font-extrabold text-[color:var(--t-ink)]">{isBn ? option.bn : option.en}</span>
                      <span className="rounded-md bg-[color:var(--k-F1E7CD)] px-1.5 py-0.5 text-[11.5px] font-bold text-[#6B4515]">{isBn ? option.sizeBn : option.sizeEn}</span>
                    </span>
                    {missingImage ? (
                      <span className="text-[11.5px] font-semibold text-amber-700">{isBn ? "এখনো ছবি আপলোড করা হয়নি" : "No image uploaded yet"}</span>
                    ) : missingLogo ? (
                      <span className="text-[11.5px] font-semibold text-amber-700">{isBn ? "ব্র্যান্ড তথ্যে এখনো লোগো নেই" : "No logo in Brand Details yet"}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 rounded-xl border border-[color:var(--t-nav-active)] bg-white/70 p-3">
              <p className="mb-2 text-[13px] font-bold text-[color:var(--t-ink)]">
                {isBn ? "আপনার ড্যাশবোর্ড ব্যানার এভাবে দেখাবে (আনুমানিক)" : "Your dashboard banner will look like this (approximate)"}
              </p>
              <BannerMock
                mode={dashboardSettings.bannerMode}
                themeId={dashboardSettings.theme}
                showAdmin={dashboardSettings.showAdminMessage}
                imageUrl={dashboardImageShown}
                logoUrl={previewBrand.logoUrl}
                large
                isBn={isBn}
              />
              <p className="mt-2 text-[12px] leading-5 text-[color:var(--t-muted)]">
                {isBn
                  ? BANNER_LAYOUT_OPTIONS.find((option) => option.mode === dashboardSettings.bannerMode)?.noteBn
                  : BANNER_LAYOUT_OPTIONS.find((option) => option.mode === dashboardSettings.bannerMode)?.noteEn}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-[color:var(--t-nav-active)] bg-white/70 p-3.5">
          {dashboardSettings.bannerMode === "image-full" ? (
            <div className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3" role="note">
              <p className="text-[13.5px] font-extrabold text-[#6B4515]">
                {isBn ? "পুরো ড্যাশবোর্ডজুড়ে ব্যানারের সঠিক ডিজাইন সাইজ" : "Recommended size for a full-width dashboard banner"}
              </p>
              <p className="mt-1 text-[17px] font-black tracking-wide text-[color:var(--t-ink)]">
                1800 × 340 px <span className="text-[12px] font-semibold text-[color:var(--t-muted)]">· 5.29:1</span>
              </p>
              <p className="mt-1 text-[12px] leading-5 text-[color:var(--t-muted)]">
                {isBn
                  ? "ছবিটি পুরো ব্যানারের প্রস্থ নেবে। সঠিক সাইজ ১৮০০ × ৩৪০px। যেকোনো সাইজের ছবি দিতে পারেন—আপলোডের সময় ক্রপ করার জানালা আসবে, সেখানে ছবি টেনে ও জুম করে ঠিকঠাক বসিয়ে নিন। মোবাইলে ছবিটি ছোট দেখায়, তাই লেখা বড় ও মাঝখানে রাখুন।"
                  : "The image fills the banner width. The ideal size is 1800 × 340 px. You can pick a picture of any size: a crop window opens on upload so you can drag and zoom it into place. On a phone it appears smaller, so keep text large and centered."}
              </p>
            </div>
          ) : dashboardSettings.bannerMode === "image-half" ? (
            <div className="mb-3 rounded-lg border border-[color:var(--t-line-2)] bg-[color:var(--t-card-2)] p-3" role="note">
              <p className="text-[13px] font-bold text-[color:var(--t-ink)]">
                {isBn ? "ডান পাশের অর্ধেক ব্যানারের সাইজ" : "Right-side half-banner sizing"}
              </p>
              <p className="mt-1 text-[12px] leading-5 text-[color:var(--t-muted)]">
                {isBn
                  ? "ডেস্কটপে ছবিটি ব্যানারের প্রায় ৪৬% প্রস্থ নেয়। সবচেয়ে ভালো মেলে ১০০০ × ৪৪০ px-এর চওড়া ছবি। সেলফি বা লম্বা ছবি দিলেও সমস্যা নেই—আপলোডের সময় ক্রপ করার জানালা আসবে, সেখানে মুখ বা গুরুত্বপূর্ণ অংশ ফ্রেমের ভেতরে এনে নিন। এতে ড্যাশবোর্ড কখনো বিগড়াবে না।"
                  : "On desktop the image takes about 46% of the banner width. A wide 1000 × 440 px image fits best. Selfies or tall photos are fine: a crop window opens on upload so you can bring the face or key part inside the frame. The dashboard can no longer be stretched by a wrong-shaped picture."}
              </p>
            </div>
          ) : (
            <p className="mb-3 rounded-lg border border-[color:var(--t-line-2)] bg-[color:var(--t-card-2)] p-3 text-[12px] leading-5 text-[color:var(--t-muted)]">
              {isBn
                ? "পুরো ড্যাশবোর্ডজুড়ে ছবি দিতে উপরের তালিকা থেকে ‘শুধু নিজের ব্যানার — পুরো প্রস্থ’ নির্বাচন করুন। প্রস্তাবিত সাইজ: ১৮০০ × ৩৪০ px।"
                : "To use an image across the full dashboard banner, choose ‘Only my banner — full width’ above. Recommended size: 1800 × 340 px."}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-bold text-[color:var(--t-ink)]">{isBn ? "নিজের ব্যানার ছবি" : "Your banner image"}</p>
              <p className="mt-0.5 text-[12.5px] text-[color:var(--t-muted)]">{isBn ? "PNG, JPG বা WEBP · যেকোনো সাইজের ছবি দিন, আপলোডের আগে ব্যানারের মাপে কেটে নিতে পারবেন" : "PNG, JPG or WEBP · any size works, you crop it to the banner shape before uploading"}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => dashboardImageInputRef.current?.click()}
                disabled={dashboardImageBusy !== "idle"}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[color:var(--t-ink)] px-3.5 py-2 text-[12.5px] font-bold text-white transition hover:bg-[color:var(--k-2A2115)] disabled:opacity-50"
              >
                {dashboardImageBusy === "uploading" ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />}
                {dashboardImageBusy === "uploading" ? (isBn ? "আপলোড হচ্ছে..." : "Uploading...") : dashboardSettings.bannerImageUrl ? (isBn ? "ছবি বদলান" : "Change image") : (isBn ? "ছবি আপলোড" : "Upload image")}
              </button>
              {dashboardSettings.bannerImageUrl && dashboardImageBusy === "idle" ? (
                <button
                  type="button"
                  onClick={() => void handleDashboardImageRemove()}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12.5px] font-bold text-red-700 transition hover:bg-red-100"
                >
                  <Trash2 size={14} />
                  {isBn ? "ছবি মুছুন" : "Remove image"}
                </button>
              ) : null}
            </div>
          </div>
          <div className={`mt-3 flex items-center justify-center overflow-hidden rounded-lg border border-dashed border-[color:var(--t-line-2)] bg-[color:var(--t-card-2)] ${dashboardSettings.bannerMode === "image-full" ? "aspect-[1800/340] w-full" : dashboardSettings.bannerMode === "image-half" ? "aspect-[1000/440] w-full" : "min-h-28"}`}>
            {dashboardImageShown ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={dashboardImageShown}
                alt="Dashboard banner preview"
                className={`block w-full ${dashboardSettings.bannerMode === "image-full" || dashboardSettings.bannerMode === "image-half" ? "h-full object-cover" : "max-h-48 object-contain"}`}
              />
            ) : (
              <p className="px-4 py-8 text-center text-[12.5px] text-[color:var(--k-9A8969)]">
                {isBn ? "এখনো কোনো ব্যানার ছবি আপলোড করা হয়নি" : "No custom banner image uploaded yet"}
              </p>
            )}
          </div>
          {dashboardImageError ? <p className="mt-2 flex items-start gap-1.5 text-[12.5px] font-semibold text-red-700"><AlertCircle size={14} className="mt-0.5 shrink-0" />{dashboardImageError}</p> : null}
          {dashboardImageBusy === "removing" ? <p className="mt-2 text-[12px] font-semibold text-[color:var(--t-muted)]">{isBn ? "ছবি মুছে ফেলা হচ্ছে..." : "Removing image..."}</p> : null}
          <input ref={dashboardImageInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleDashboardImageChosen} />
        </div>

        <div className="mt-5">{dashSaveBar("layout")}</div>
      </section>

      {/* Per-user names for the top navigation bar. Links, badges and paid locks are untouched. */}
      <section id="mb-nav" className="scroll-mt-24 min-w-0 rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-4 shadow-sm sm:p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-[color:var(--t-line)] pb-4">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[color:var(--t-ink)]">
              <Monitor size={19} className="text-[color:var(--t-accent)]" />
              {tt("navTitle")}
            </h2>
            <p className="mt-1 max-w-3xl text-[13.5px] leading-6 text-[color:var(--t-muted)]">{tt("navHint")}</p>
          </div>
          <button
            type="button"
            onClick={resetNavLabels}
            disabled={navLabelsSaving}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[color:var(--t-line-2)] bg-white px-3 py-2 text-[12.5px] font-bold text-[color:var(--t-ink-2)] transition hover:border-[color:var(--t-accent)] hover:text-[color:var(--t-accent)] disabled:opacity-50"
          >
            <RotateCcw size={14} />
            {tt("navReset")}
          </button>
        </div>

        <ul className="grid gap-2.5 sm:grid-cols-2">
          {NAV_LABEL_DEFAULTS.map((item) => (
            <li key={item.navId} className="rounded-xl border border-[color:var(--t-nav-active)] bg-white/75 p-3 sm:p-3.5">
              <p className="text-[12px] font-semibold text-[color:var(--k-9A8056)]">
                {tt("navDefaultLabel")}: <span className="font-bold text-[color:var(--t-ink)]">{item.defaultName}</span>
              </p>
              <label className="mt-2 block text-[12px] font-semibold text-[color:var(--t-ink-3)]">
                {tt("navNameLabel")}
                <input
                  type="text"
                  value={navLabels[item.navId] ?? ""}
                  disabled={navLabelsSaving}
                  maxLength={NAV_LABEL_MAX_LENGTH}
                  placeholder={item.defaultName}
                  onChange={(event) => setNavLabels((current) => ({ ...current, [item.navId]: event.target.value }))}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[color:var(--t-line)] bg-[color:var(--k-FFFCF4)] px-3 text-[13px] font-medium text-[color:var(--t-ink)] outline-none transition focus:border-[color:var(--t-accent)] focus:ring-2 focus:ring-[color:var(--t-accent)]/15"
                />
                <span className="mt-1 block text-[11.5px] font-normal text-[color:var(--k-9A8969)]">
                  {item.navId === "sohoj-tools" ? tt("navToolsNote") : tt("navNamePlaceholder")}
                </span>
              </label>
              <button
                type="button"
                role="switch"
                aria-checked={navHidden[item.navId] === true}
                disabled={navLabelsSaving}
                onClick={() => setNavHidden((current) => ({ ...current, [item.navId]: !current[item.navId] }))}
                className={`mt-3 flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-[12.5px] font-bold transition disabled:opacity-50 ${
                  navHidden[item.navId]
                    ? "border-amber-300 bg-amber-50 text-amber-800"
                    : "border-[color:var(--t-line-2)] bg-white text-[color:var(--t-ink-2)] hover:border-[color:var(--t-accent)]"
                }`}
              >
                <span className="flex items-center gap-2">
                  {navHidden[item.navId] ? <EyeOff size={15} /> : <Eye size={15} />}
                  {tt("navHideLabel")}
                  {navHidden[item.navId] && (
                    <span className="rounded bg-amber-200 px-1.5 text-[11px] font-bold text-amber-900">{tt("navHiddenBadge")}</span>
                  )}
                </span>
                <span
                  aria-hidden="true"
                  className={`relative h-5 w-9 shrink-0 rounded-full transition ${navHidden[item.navId] ? "bg-amber-500" : "bg-slate-300"}`}
                >
                  <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${navHidden[item.navId] ? "left-[18px]" : "left-0.5"}`} />
                </span>
              </button>
              {navHidden[item.navId] && (
                <p className="mt-1.5 text-[11.5px] leading-5 text-amber-700">{tt("navHiddenNote")}</p>
              )}
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[color:var(--t-line)] pt-4">
          <p className={`text-sm font-semibold ${navLabelsDirty ? "text-amber-700" : "text-emerald-700"}`}>
            {navLabelsDirty ? tt("unsaved") : tt("upToDate")}
          </p>
          <button
            type="button"
            onClick={() => void handleSaveNavLabels()}
            disabled={!navLabelsDirty || navLabelsSaving}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-600 to-violet-600 px-5 py-2.5 text-[14px] font-extrabold text-white shadow-[0_8px_18px_rgba(79,70,229,0.22)] transition hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-50 disabled:shadow-none"
          >
            {navLabelsSaving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {navLabelsSaving ? tt("toolSaving") : tt("navSave")}
          </button>
        </div>
      </section>

      {/* Per-user tool list customization. Paid/free access flags are intentionally read-only. */}
      <section id="mb-tools" className="scroll-mt-24 min-w-0 rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-4 shadow-sm sm:p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-[color:var(--t-line)] pb-4">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[color:var(--t-ink)]">
              <ListOrdered size={19} className="text-[color:var(--t-accent)]" />
              {tt("toolListTitle")}
            </h2>
            <p className="mt-1 max-w-3xl text-[13.5px] leading-6 text-[color:var(--t-muted)]">{tt("toolListHint")}</p>
          </div>
          <button
            type="button"
            onClick={resetToolPreferences}
            disabled={toolPreferencesSaving}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[color:var(--t-line-2)] bg-white px-3 py-2 text-[12.5px] font-bold text-[color:var(--t-ink-2)] transition hover:border-[color:var(--t-accent)] hover:text-[color:var(--t-accent)] disabled:opacity-50"
          >
            <RotateCcw size={14} />
            {tt("toolReset")}
          </button>
        </div>

        <ol className="space-y-2.5">
          {toolPreferences.map((preference, index) => {
            const tool = toolsData.find((item) => item.id === preference.toolId);
            if (!tool) return null;
            const ToolIcon = tool.icon;
            return (
              <li key={preference.toolId} className="rounded-xl border border-[color:var(--t-nav-active)] bg-white/75 p-3 sm:p-3.5">
                <div className="flex items-start gap-3">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tool.bgColor} text-white`}>
                    <ToolIcon size={23} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <SerialInput
                        position={index + 1}
                        max={toolPreferences.length}
                        disabled={toolPreferencesSaving}
                        isBn={isBn}
                        onCommit={(position) => moveToolPreferenceToPosition(index, position)}
                      />
                      <p className="min-w-0 break-words text-[13.5px] font-bold text-[color:var(--t-ink)]">{tool.name}</p>
                      {tool.access === "paid" ? (
                        <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10.5px] font-bold text-amber-800">{tt("toolPaidLock")}</span>
                      ) : null}
                    </div>
                    <label className="mt-2 block text-[12px] font-semibold text-[color:var(--t-ink-3)]">
                      {tt("toolNameLabel")}
                      <input
                        type="text"
                        value={preference.customName}
                        disabled={toolPreferencesSaving}
                        maxLength={60}
                        placeholder={tool.name}
                        onChange={(event) => updateToolPreference(preference.toolId, { customName: event.target.value })}
                        className="mt-1.5 h-10 w-full rounded-lg border border-[color:var(--t-line)] bg-[color:var(--k-FFFCF4)] px-3 text-[13px] font-medium text-[color:var(--t-ink)] outline-none transition focus:border-[color:var(--t-accent)] focus:ring-2 focus:ring-[color:var(--t-accent)]/15"
                      />
                      <span className="mt-1 block text-[11.5px] font-normal text-[color:var(--k-9A8969)]">{tt("toolNamePlaceholder")}</span>
                    </label>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => updateToolPreference(preference.toolId, { hidden: !preference.hidden })}
                        disabled={toolPreferencesSaving}
                        aria-pressed={preference.hidden}
                        className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-bold transition disabled:opacity-50 ${preference.hidden ? "border-amber-300 bg-amber-50 text-amber-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}
                      >
                        {preference.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                        {preference.hidden ? tt("toolShow") : tt("toolHide")}
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => moveToolPreference(index, -1)}
                          disabled={toolPreferencesSaving || index === 0}
                          aria-label={tt("toolMoveUp")}
                          title={tt("toolMoveUp")}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[color:var(--t-line)] bg-white text-[color:var(--t-ink-2)] transition hover:border-[color:var(--t-accent)] hover:text-[color:var(--t-accent)] disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <ArrowUp size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveToolPreference(index, 1)}
                          disabled={toolPreferencesSaving || index === toolPreferences.length - 1}
                          aria-label={tt("toolMoveDown")}
                          title={tt("toolMoveDown")}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[color:var(--t-line)] bg-white text-[color:var(--t-ink-2)] transition hover:border-[color:var(--t-accent)] hover:text-[color:var(--t-accent)] disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <ArrowDown size={16} />
                        </button>
                      </div>
                    </div>
                    <p className={`mt-1.5 text-[11.5px] font-semibold ${preference.hidden ? "text-amber-800" : "text-emerald-700"}`}>
                      {preference.hidden ? tt("toolHidden") : tt("toolShown")}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[color:var(--t-line)] pt-4">
          <p className={`text-sm font-semibold ${toolPreferencesDirty ? "text-amber-700" : "text-emerald-700"}`}>
            {toolPreferencesDirty ? tt("unsaved") : tt("upToDate")}
          </p>
          <button
            type="button"
            onClick={() => void handleSaveToolPreferences()}
            disabled={!toolPreferencesDirty || toolPreferencesSaving}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-600 to-violet-600 px-5 py-2.5 text-[14px] font-extrabold text-white shadow-[0_8px_18px_rgba(79,70,229,0.22)] transition hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-50 disabled:shadow-none"
          >
            {toolPreferencesSaving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {toolPreferencesSaving ? tt("toolSaving") : tt("toolSave")}
          </button>
        </div>
      </section>

      <div id="mb-shop" className="scroll-mt-24"><ShopPageSection isBn={isBn} unlocked={unlocked} brandName={saved.brandName} logoUrl={saved.logoUrl} accent={saved.primaryColor} brand={{ ...saved, showFooterCredit: switches.showFooterCredit }} onToast={setToast} /></div>
      <div id="mb-invoice" className="scroll-mt-24"><InvoiceSettingsSection isBn={isBn} unlocked={unlocked} accent={draft.primaryColor} onToast={setToast} /></div>
      </div>

      <div className="mbp-side">
        <aside className="h-fit p-5">
          <div className="mbp-preview-head">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Sparkles size={16} />
              {tt("preview")}
              <span className="ml-auto inline-flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wider text-emerald-300">
                <span className="mbp-live-dot" />
                {isBn ? "লাইভ" : "Live"}
              </span>
            </h2>
            <p className="mt-0.5 text-[13px]">{tt("previewHint")}</p>
          </div>
          <BrandPreview brand={previewBrand} tt={tt} />
        </aside>
        <PerksCard isBn={isBn} expiryLabel={expiryLabel} />
      </div>
    </div>,
  );
}
