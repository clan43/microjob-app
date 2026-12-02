/** Per-user settings for the dashboard welcome banner. */
export const DASHBOARD_BANNER_MODES = [
  "features",
  "logo",
  "image-half",
  "image-full",
  "none",
] as const;

export type DashboardBannerMode = (typeof DASHBOARD_BANNER_MODES)[number];

/** Where the welcome banner sits on the dashboard: above the tools, below them, or not at all. */
export const DASHBOARD_BANNER_POSITIONS = ["top", "bottom", "hidden"] as const;
export type DashboardBannerPosition = (typeof DASHBOARD_BANNER_POSITIONS)[number];

/* ------------------------------ website colour themes ------------------------------ */

/**
 * Colour theme of the user's own screen (navbar, dashboard and all tool pages). The real colours
 * live in app/globals.css as --t-* variables under html[data-site-theme="..."]; the values here
 * are only for the small preview swatches on the My Brand page.
 */
export const SITE_THEME_IDS = ["default", "blue", "green", "maroon", "purple", "black"] as const;
export type SiteThemeId = (typeof SITE_THEME_IDS)[number];

export type SiteThemeSwatch = {
  id: SiteThemeId;
  label: { bn: string; en: string };
  accent: string;
  bg: string;
  card: string;
  ink: string;
  line: string;
};

export const SITE_THEMES: Record<SiteThemeId, SiteThemeSwatch> = {
  default: { id: "default", label: { bn: "ডিফল্ট (বাদামি-লাল)", en: "Default (brown & red)" }, accent: "#DC2626", bg: "#E9DDC3", card: "#FBF6E8", ink: "#3B2F1E", line: "#E3D6B8" },
  blue: { id: "blue", label: { bn: "নীল", en: "Blue" }, accent: "#2563EB", bg: "#DFE9F5", card: "#F7FAFE", ink: "#0F2A4A", line: "#CBD9EA" },
  green: { id: "green", label: { bn: "সবুজ", en: "Green" }, accent: "#15803D", bg: "#E0EEE4", card: "#F7FCF8", ink: "#14301F", line: "#CFE3D4" },
  maroon: { id: "maroon", label: { bn: "মেরুন", en: "Maroon" }, accent: "#9F1239", bg: "#EFDDE1", card: "#FDF7F8", ink: "#3A1520", line: "#EBD3D8" },
  purple: { id: "purple", label: { bn: "বেগুনি", en: "Purple" }, accent: "#7C3AED", bg: "#E8E1F5", card: "#FBF9FF", ink: "#261547", line: "#DDD3F0" },
  black: { id: "black", label: { bn: "কালো", en: "Black" }, accent: "#18181B", bg: "#E9E9EC", card: "#FFFFFF", ink: "#111827", line: "#E4E4E7" },
};

/* ------------------------------ colour themes ------------------------------ */

export const DASHBOARD_THEME_IDS = ["brown", "blue", "green", "black", "maroon", "purple"] as const;
export type DashboardThemeId = (typeof DASHBOARD_THEME_IDS)[number];

export type DashboardTheme = {
  id: DashboardThemeId;
  label: { bn: string; en: string };
  bg: string;
  border: string;
  accent: string;
  muted: string;
  soft: string;
};

export const DASHBOARD_THEMES: Record<DashboardThemeId, DashboardTheme> = {
  brown: { id: "brown", label: { bn: "বাদামি (ডিফল্ট)", en: "Brown (default)" }, bg: "#3B2F1E", border: "#5A4A32", accent: "#F2B93B", muted: "#D8C9A6", soft: "#E9DDC3" },
  blue: { id: "blue", label: { bn: "নীল", en: "Blue" }, bg: "#1E3A5F", border: "#2F5586", accent: "#8FD3FF", muted: "#BFD6EE", soft: "#DCE9F7" },
  green: { id: "green", label: { bn: "সবুজ", en: "Green" }, bg: "#14532D", border: "#1F7A44", accent: "#FDE047", muted: "#BBE5C8", soft: "#DDF3E4" },
  black: { id: "black", label: { bn: "কালো", en: "Black" }, bg: "#18181B", border: "#3F3F46", accent: "#F2B93B", muted: "#D4D4D8", soft: "#E4E4E7" },
  maroon: { id: "maroon", label: { bn: "মেরুন", en: "Maroon" }, bg: "#5B1226", border: "#7F1D3A", accent: "#FBBF24", muted: "#EBC3CD", soft: "#F6DEE4" },
  purple: { id: "purple", label: { bn: "বেগুনি", en: "Purple" }, bg: "#3B1D6E", border: "#5B3A98", accent: "#F9C74F", muted: "#D5C7F0", soft: "#E8DFF8" },
};

/* ------------------------------ banner buttons ------------------------------ */

export const BANNER_BUTTON_TYPES = ["default", "whatsapp", "phone", "page", "hide"] as const;
export type BannerButtonType = (typeof BANNER_BUTTON_TYPES)[number];

/** Pages a banner button may open. Only these site-internal paths are ever accepted. */
export const BANNER_BUTTON_PAGES: { path: string; bn: string; en: string }[] = [
  { path: "/seba-lagbe-tools", bn: "সব টুল", en: "All tools" },
  { path: "/my-files", bn: "আমার ফাইল", en: "My files" },
  { path: "/ai-editor", bn: "AI এডিটর", en: "AI editor" },
  { path: "/print-media", bn: "প্রিন্ট মিডিয়া", en: "Print media" },
  { path: "/bulk-photo-edit", bn: "অনেক ছবি একসাথে এডিট", en: "Bulk photo edit" },
  { path: "/subscription", bn: "সাবস্ক্রিপশন", en: "Subscription" },
  { path: "/contact", bn: "যোগাযোগ", en: "Contact" },
  { path: "/help", bn: "সাহায্য", en: "Help" },
];

const BANNER_BUTTON_PATHS = BANNER_BUTTON_PAGES.map((page) => page.path);

/* ---------------------------------- types ---------------------------------- */

export type UserDashboardBannerSettings = {
  welcomeText: string;
  showAdminMessage: boolean;
  bannerMode: DashboardBannerMode;
  /** top = banner above the tools (default), bottom = below the tools, hidden = no banner, all tools shown. */
  bannerPosition: DashboardBannerPosition;
  bannerImageUrl: string;
  /** The small line above the greeting ("আপনার কম্পিউটার দোকান, এখন অনলাইনে"). Empty = default. */
  eyebrowText: string;
  /** The paragraph under the heading. Empty = default. */
  leadText: string;
  theme: DashboardThemeId;
  /** Colour theme of the whole screen (navbar, dashboard, tool pages). */
  siteTheme: SiteThemeId;
  button1Label: string;
  button1Type: BannerButtonType;
  button1Value: string;
  button2Label: string;
  button2Type: BannerButtonType;
  button2Value: string;
};

/** Everything the user edits and saves with the "Save banner settings" button (not the image). */
export type EditableDashboardBannerSettings = Omit<UserDashboardBannerSettings, "bannerImageUrl">;

export const DEFAULT_DASHBOARD_BANNER_SETTINGS: UserDashboardBannerSettings = {
  welcomeText: "",
  showAdminMessage: true,
  bannerMode: "features",
  bannerPosition: "top",
  bannerImageUrl: "",
  eyebrowText: "",
  leadText: "",
  theme: "brown",
  siteTheme: "default",
  button1Label: "",
  button1Type: "default",
  button1Value: "",
  button2Label: "",
  button2Type: "default",
  button2Value: "",
};

export const EDITABLE_BANNER_KEYS = [
  "welcomeText",
  "showAdminMessage",
  "bannerMode",
  "bannerPosition",
  "eyebrowText",
  "leadText",
  "theme",
  "siteTheme",
  "button1Label",
  "button1Type",
  "button1Value",
  "button2Label",
  "button2Type",
  "button2Value",
] as const satisfies readonly (keyof UserDashboardBannerSettings)[];

export const BANNER_LIMITS = {
  welcomeText: 100,
  eyebrowText: 60,
  leadText: 240,
  buttonLabel: 24,
  buttonValue: 40,
} as const;

/** True when every editable field is the same (the banner image is saved separately). */
export function bannerSettingsEqual(a: UserDashboardBannerSettings, b: UserDashboardBannerSettings): boolean {
  return EDITABLE_BANNER_KEYS.every((key) => a[key] === b[key]);
}

/** The editable part of the settings, as sent to the server. */
export function pickEditableBannerSettings(settings: UserDashboardBannerSettings): EditableDashboardBannerSettings {
  const out: Record<string, unknown> = {};
  for (const key of EDITABLE_BANNER_KEYS) out[key] = settings[key];
  return out as EditableDashboardBannerSettings;
}

/* --------------------------------- helpers --------------------------------- */

function cleanText(value: string): string {
  return value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Keeps digits and one leading "+", drops spaces, dashes and brackets. */
export function cleanPhoneValue(value: string): string {
  const trimmed = value.trim();
  const digits = trimmed.replace(/\D/g, "");
  return trimmed.startsWith("+") ? `+${digits}` : digits;
}

export function isValidBannerPhone(value: string): boolean {
  return /^\+?\d{8,15}$/.test(cleanPhoneValue(value));
}

function isBannerMode(value: unknown): value is DashboardBannerMode {
  return typeof value === "string" && (DASHBOARD_BANNER_MODES as readonly string[]).includes(value);
}
function isBannerPosition(value: unknown): value is DashboardBannerPosition {
  return typeof value === "string" && (DASHBOARD_BANNER_POSITIONS as readonly string[]).includes(value);
}
function isThemeId(value: unknown): value is DashboardThemeId {
  return typeof value === "string" && (DASHBOARD_THEME_IDS as readonly string[]).includes(value);
}
function isSiteThemeId(value: unknown): value is SiteThemeId {
  return typeof value === "string" && (SITE_THEME_IDS as readonly string[]).includes(value);
}
function isButtonType(value: unknown): value is BannerButtonType {
  return typeof value === "string" && (BANNER_BUTTON_TYPES as readonly string[]).includes(value);
}

/** Returns an error message when the type/value pair is not allowed, otherwise "". */
function buttonPairError(type: BannerButtonType, value: string, n: 1 | 2): string {
  const which = n === 1 ? "প্রথম" : "দ্বিতীয়";
  if (type === "whatsapp" || type === "phone") {
    if (!isValidBannerPhone(value)) return `${which} বাটনের ${type === "whatsapp" ? "WhatsApp" : "ফোন"} নম্বরটি সঠিক নয়। কমপক্ষে ৮ ও সর্বোচ্চ ১৫টি সংখ্যা দিন।`;
  }
  if (type === "page" && !BANNER_BUTTON_PATHS.includes(value)) return `${which} বাটনের জন্য একটি পেজ বেছে নিন।`;
  return "";
}

/** The value that is stored for a given type (clean number, allowed path, or empty). */
function storedButtonValue(type: BannerButtonType, value: string): string {
  if (type === "whatsapp" || type === "phone") return cleanPhoneValue(value).slice(0, BANNER_LIMITS.buttonValue);
  if (type === "page") return value;
  return "";
}

export type BannerButtonLink = { hidden: true } | { hidden: false; href: string; external: boolean };

/**
 * Turns a saved button setting into a safe link. Anything invalid falls back to the default
 * link, so a corrupted record can never produce an unexpected URL.
 */
export function resolveBannerButton(type: BannerButtonType, value: string, defaultHref: string): BannerButtonLink {
  if (type === "hide") return { hidden: true };
  if (type === "whatsapp" && isValidBannerPhone(value)) {
    const cleaned = cleanPhoneValue(value);
    let digits = cleaned.replace(/\D/g, "");
    // Bangladeshi local format 01XXXXXXXXX -> country code 880.
    if (!cleaned.startsWith("+") && digits.startsWith("0")) digits = `88${digits}`;
    return { hidden: false, href: `https://wa.me/${digits}`, external: true };
  }
  if (type === "phone" && isValidBannerPhone(value)) {
    return { hidden: false, href: `tel:${cleanPhoneValue(value)}`, external: true };
  }
  if (type === "page" && BANNER_BUTTON_PATHS.includes(value)) {
    return { hidden: false, href: value, external: false };
  }
  return { hidden: false, href: defaultHref, external: false };
}

/* ------------------------------ normalize / validate ------------------------------ */

export function normalizeUserDashboardBannerSettings(
  input: Partial<Record<keyof UserDashboardBannerSettings, unknown>> | null | undefined,
): UserDashboardBannerSettings {
  const out = { ...DEFAULT_DASHBOARD_BANNER_SETTINGS };
  if (!input) return out;
  if (typeof input.welcomeText === "string") out.welcomeText = cleanText(input.welcomeText).slice(0, BANNER_LIMITS.welcomeText);
  if (typeof input.showAdminMessage === "boolean") out.showAdminMessage = input.showAdminMessage;
  if (isBannerMode(input.bannerMode)) out.bannerMode = input.bannerMode;
  if (isBannerPosition(input.bannerPosition)) out.bannerPosition = input.bannerPosition;
  if (typeof input.bannerImageUrl === "string") out.bannerImageUrl = input.bannerImageUrl.slice(0, 700);
  if (typeof input.eyebrowText === "string") out.eyebrowText = cleanText(input.eyebrowText).slice(0, BANNER_LIMITS.eyebrowText);
  if (typeof input.leadText === "string") out.leadText = cleanText(input.leadText).slice(0, BANNER_LIMITS.leadText);
  if (isThemeId(input.theme)) out.theme = input.theme;
  if (isSiteThemeId(input.siteTheme)) out.siteTheme = input.siteTheme;

  for (const n of [1, 2] as const) {
    const labelKey = `button${n}Label` as const;
    const typeKey = `button${n}Type` as const;
    const valueKey = `button${n}Value` as const;
    const label = input[labelKey];
    if (typeof label === "string") out[labelKey] = cleanText(label).slice(0, BANNER_LIMITS.buttonLabel);
    const type = input[typeKey];
    const value = typeof input[valueKey] === "string" ? (input[valueKey] as string).trim() : "";
    if (isButtonType(type)) {
      // A saved pair that is no longer valid goes back to the default button instead of breaking.
      if (buttonPairError(type, value, n) === "") {
        out[typeKey] = type;
        out[valueKey] = storedButtonValue(type, value);
      }
    }
  }
  return out;
}

/** Reads the dashboard fields out of a saved UserBrand document. */
export function dashboardSettingsFromDoc(doc: any): UserDashboardBannerSettings {
  return normalizeUserDashboardBannerSettings({
    welcomeText: doc?.dashboardWelcomeText,
    showAdminMessage: doc?.dashboardShowAdminMessage,
    bannerMode: doc?.dashboardBannerMode,
    bannerPosition: doc?.dashboardBannerPosition,
    bannerImageUrl: doc?.dashboardBannerImageUrl,
    eyebrowText: doc?.dashboardEyebrowText,
    leadText: doc?.dashboardLeadText,
    theme: doc?.dashboardTheme,
    siteTheme: doc?.dashboardSiteTheme,
    button1Label: doc?.dashboardButton1Label,
    button1Type: doc?.dashboardButton1Type,
    button1Value: doc?.dashboardButton1Value,
    button2Label: doc?.dashboardButton2Label,
    button2Type: doc?.dashboardButton2Type,
    button2Value: doc?.dashboardButton2Value,
  });
}

/** Maps validated settings to the UserBrand field names used in the database. */
export function dashboardValuesToDoc(values: Partial<EditableDashboardBannerSettings>): Record<string, unknown> {
  const map: Record<keyof EditableDashboardBannerSettings, string> = {
    welcomeText: "dashboardWelcomeText",
    showAdminMessage: "dashboardShowAdminMessage",
    bannerMode: "dashboardBannerMode",
    bannerPosition: "dashboardBannerPosition",
    eyebrowText: "dashboardEyebrowText",
    leadText: "dashboardLeadText",
    theme: "dashboardTheme",
    siteTheme: "dashboardSiteTheme",
    button1Label: "dashboardButton1Label",
    button1Type: "dashboardButton1Type",
    button1Value: "dashboardButton1Value",
    button2Label: "dashboardButton2Label",
    button2Type: "dashboardButton2Type",
    button2Value: "dashboardButton2Value",
  };
  const out: Record<string, unknown> = {};
  for (const key of EDITABLE_BANNER_KEYS) {
    if (Object.prototype.hasOwnProperty.call(values, key)) out[map[key]] = values[key];
  }
  return out;
}

export type DashboardBannerValidation =
  | { ok: true; values: Partial<EditableDashboardBannerSettings> }
  | { ok: false; message: string };

function validateText(
  body: Record<string, unknown>,
  key: "welcomeText" | "eyebrowText" | "leadText" | "button1Label" | "button2Label",
  max: number,
  errorLabel: string,
  values: Partial<EditableDashboardBannerSettings>,
): string {
  if (!Object.prototype.hasOwnProperty.call(body, key)) return "";
  const raw = body[key];
  if (typeof raw !== "string") return `${errorLabel} সঠিক নয়।`;
  const value = cleanText(raw);
  if (value.length > max) return `${errorLabel} সর্বোচ্চ ${max.toLocaleString("bn-BD")} অক্ষরের হতে পারবে।`;
  values[key] = value;
  return "";
}

/** Validates only supported presentation fields. Image URLs can only be set by the upload route. */
export function validateUserDashboardBannerSettings(input: unknown): DashboardBannerValidation {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, message: "ড্যাশবোর্ড ব্যানারের সেটিংস সঠিক নয়।" };
  }
  const body = input as Record<string, unknown>;
  const values: Partial<EditableDashboardBannerSettings> = {};

  const textChecks: [Parameters<typeof validateText>[1], number, string][] = [
    ["welcomeText", BANNER_LIMITS.welcomeText, "স্বাগতমের লেখা"],
    ["eyebrowText", BANNER_LIMITS.eyebrowText, "ওপরের ছোট লাইন"],
    ["leadText", BANNER_LIMITS.leadText, "বর্ণনার লেখা"],
    ["button1Label", BANNER_LIMITS.buttonLabel, "প্রথম বাটনের নাম"],
    ["button2Label", BANNER_LIMITS.buttonLabel, "দ্বিতীয় বাটনের নাম"],
  ];
  for (const [key, max, label] of textChecks) {
    const error = validateText(body, key, max, label, values);
    if (error) return { ok: false, message: error };
  }

  if (Object.prototype.hasOwnProperty.call(body, "showAdminMessage")) {
    if (typeof body.showAdminMessage !== "boolean") return { ok: false, message: "অ্যাডমিন মেসেজের অপশনটি চালু বা বন্ধ করুন।" };
    values.showAdminMessage = body.showAdminMessage;
  }
  if (Object.prototype.hasOwnProperty.call(body, "bannerMode")) {
    if (!isBannerMode(body.bannerMode)) return { ok: false, message: "ব্যানারের ধরন সঠিক নয়।" };
    values.bannerMode = body.bannerMode;
  }
  if (Object.prototype.hasOwnProperty.call(body, "siteTheme")) {
    if (!isSiteThemeId(body.siteTheme)) return { ok: false, message: "ওয়েবসাইটের রঙের থিম সঠিক নয়।" };
    values.siteTheme = body.siteTheme;
  }
  if (Object.prototype.hasOwnProperty.call(body, "bannerPosition")) {
    if (!isBannerPosition(body.bannerPosition)) return { ok: false, message: "ব্যানারের অবস্থান সঠিক নয়।" };
    values.bannerPosition = body.bannerPosition;
  }
  if (Object.prototype.hasOwnProperty.call(body, "theme")) {
    if (!isThemeId(body.theme)) return { ok: false, message: "ব্যানারের রঙ সঠিক নয়।" };
    values.theme = body.theme;
  }

  for (const n of [1, 2] as const) {
    const typeKey = `button${n}Type` as const;
    const valueKey = `button${n}Value` as const;
    const hasType = Object.prototype.hasOwnProperty.call(body, typeKey);
    const hasValue = Object.prototype.hasOwnProperty.call(body, valueKey);
    if (!hasType && !hasValue) continue;
    // The type and its value only make sense together, so both must be sent.
    if (!hasType || !hasValue) return { ok: false, message: "বাটনের সেটিংস সঠিক নয়।" };
    const type = body[typeKey];
    const rawValue = body[valueKey];
    if (!isButtonType(type) || typeof rawValue !== "string") return { ok: false, message: "বাটনের সেটিংস সঠিক নয়।" };
    const value = rawValue.trim();
    if (value.length > BANNER_LIMITS.buttonValue) return { ok: false, message: "বাটনের মান অনেক লম্বা।" };
    const error = buttonPairError(type, value, n);
    if (error) return { ok: false, message: error };
    values[typeKey] = type;
    values[valueKey] = storedButtonValue(type, value);
  }

  if (!Object.keys(values).length) return { ok: false, message: "সেভ করার মতো কোনো সেটিংস পাওয়া যায়নি।" };
  return { ok: true, values };
}
