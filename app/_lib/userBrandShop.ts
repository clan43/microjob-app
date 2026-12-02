/**
 * Public shop page ("/dokan/<slug>") of a Branding Unlock user: shared by the editor, the API and the page.
 * Pure helpers only (no database, no React), so the browser and the server validate the same way.
 */

export const SHOP_SLUG_MIN = 3;
export const SHOP_SLUG_MAX = 30;
export const SHOP_ABOUT_MAX = 400;
export const SHOP_HOURS_MAX = 80;
export const SHOP_SERVICES_MAX = 40;
export const SHOP_SERVICE_NAME_MAX = 60;
export const SHOP_SERVICE_PRICE_MAX = 30;

export type ShopService = { name: string; price: string };

export const SHOP_THEMES = ["color", "light", "dark"] as const;
export type ShopTheme = (typeof SHOP_THEMES)[number];
/** Ready-made page colours offered in the editor. */
export const SHOP_COLOR_CHOICES = ["#2563eb", "#0f766e", "#15803d", "#b91c1c", "#7c3aed", "#c2410c", "#be185d", "#1f2937"];

const cleanTheme = (value: unknown): ShopTheme => (SHOP_THEMES.includes(value as ShopTheme) ? (value as ShopTheme) : "color");
/** "#rrggbb" or "" (empty = use the brand colour). */
const cleanColor = (value: unknown): string => (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : "");

/** Index = JavaScript weekday (0 = Sunday). The editor lists them Saturday first. */
export const SHOP_DAY_NAMES = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];
export const SHOP_DAY_ORDER = [6, 0, 1, 2, 3, 4, 5];

const cleanTime = (value: unknown): string => (typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : "");
const cleanDays = (value: unknown): number[] => {
  const picked = Array.isArray(value) ? value : [];
  const days = SHOP_DAY_ORDER.filter((day) => picked.includes(day));
  return days.length < 7 ? days : []; // "closed every day" is not a weekly holiday
};

const bnDigits = (value: string) => value.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);

/** "20:30" -> "রাত ৮:৩০টা" */
export function shopTimeText(time: string): string {
  if (!cleanTime(time)) return "";
  const [hour, minute] = time.split(":").map(Number);
  const period =
    hour < 4 ? "রাত" : hour < 6 ? "ভোর" : hour < 12 ? "সকাল" : hour < 15 ? "দুপুর" : hour < 18 ? "বিকাল" : hour < 20 ? "সন্ধ্যা" : "রাত";
  const clock = `${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, "0")}` : ""}`;
  return `${period} ${bnDigits(clock)}টা`;
}

/**
 * "09:00"–"21:00" is a day shop; "20:00"–"09:00" runs overnight, so the closing time is marked "পরদিন".
 * Closing exactly at midnight still reads as the same day. The same time twice means open all day and night.
 */
export function shopHoursRange(openTime: string, closeTime: string): string {
  const open = shopTimeText(openTime);
  const close = shopTimeText(closeTime);
  if (!open || !close) return "";
  if (openTime === closeTime) return "২৪ ঘণ্টা খোলা";
  const overnight = closeTime < openTime && closeTime !== "00:00";
  return `${open} – ${overnight ? "পরদিন " : ""}${close}`;
}

/** What the page shows. Picked times win over the free text. */
export function shopTimingText(shop: { openTime: string; closeTime: string; offDays: number[]; hours: string }) {
  const picked = shopHoursRange(shop.openTime, shop.closeTime);
  const off = shop.offDays.length ? `${shop.offDays.map((day) => SHOP_DAY_NAMES[day]).join(", ")} বন্ধ` : "";
  return { hours: picked || shop.hours, off };
}

export type ShopSettings = {
  openTime: string;
  closeTime: string;
  offDays: number[];
  theme: ShopTheme;
  color: string;
  enabled: boolean;
  slug: string;
  about: string;
  hours: string;
  services: ShopService[];
};

export const EMPTY_SHOP: ShopSettings = { openTime: "", closeTime: "", offDays: [], theme: "color", color: "", enabled: false, slug: "", about: "", hours: "", services: [] };

const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

/** Words that would make a shop link look official or confusing. */
const RESERVED_SLUGS = new Set([
  "admin", "administrator", "api", "app", "login", "logout", "register", "dashboard", "support", "help",
  "official", "staff", "team", "root", "system", "sebalagbe", "seba-lagbe", "sebalagbe-com", "payment",
  "pricing", "settings", "profile", "www", "mail", "ftp", "test", "null", "undefined",
]);

function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return (
    value
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, " ")
      .replace(/[<>]/g, "")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
      .slice(0, max)
  );
}

export function cleanShopSlug(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase().replace(/\s+/g, "-") : "";
}

export function normalizeShop(doc: any): ShopSettings {
  const services: ShopService[] = [];
  if (Array.isArray(doc?.shopServices)) {
    for (const item of doc.shopServices) {
      const name = cleanText(item?.name, SHOP_SERVICE_NAME_MAX);
      if (!name) continue;
      services.push({ name, price: cleanText(item?.price, SHOP_SERVICE_PRICE_MAX) });
      if (services.length >= SHOP_SERVICES_MAX) break;
    }
  }
  return {
    openTime: cleanTime(doc?.shopOpenTime),
    closeTime: cleanTime(doc?.shopCloseTime),
    offDays: cleanDays(doc?.shopOffDays),
    theme: cleanTheme(doc?.shopTheme),
    color: cleanColor(doc?.shopColor),
    enabled: doc?.shopEnabled === true,
    slug: typeof doc?.shopSlug === "string" ? doc.shopSlug : "",
    about: cleanText(doc?.shopAbout, SHOP_ABOUT_MAX),
    hours: cleanText(doc?.shopHours, SHOP_HOURS_MAX),
    services,
  };
}

export type ShopValidation =
  | { ok: true; values: ShopSettings }
  | { ok: false; errors: Partial<Record<"slug" | "about" | "hours" | "services", string>> };

export function validateShopInput(input: unknown): ShopValidation {
  const body = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
  const errors: Partial<Record<"slug" | "about" | "hours" | "services", string>> = {};

  const enabled = body.enabled === true;
  const slug = cleanShopSlug(body.slug);
  if (slug) {
    if (slug.length < SHOP_SLUG_MIN || slug.length > SHOP_SLUG_MAX) {
      errors.slug = `লিংক ${SHOP_SLUG_MIN}–${SHOP_SLUG_MAX} অক্ষরের হতে হবে।`;
    } else if (!SLUG_PATTERN.test(slug) || slug.includes("--")) {
      errors.slug = "লিংকে শুধু ছোট হাতের ইংরেজি অক্ষর (a-z), সংখ্যা ও মাঝখানে হাইফেন (-) দেওয়া যাবে।";
    } else if (RESERVED_SLUGS.has(slug)) {
      errors.slug = "এই লিংকটি ব্যবহার করা যাবে না। অন্য একটি লিখুন।";
    }
  } else if (enabled) {
    errors.slug = "পাবলিক পেজ চালু করতে একটি লিংক দিন।";
  }

  const about = cleanText(body.about, SHOP_ABOUT_MAX + 1);
  if (about.length > SHOP_ABOUT_MAX) errors.about = `পরিচিতি সর্বোচ্চ ${SHOP_ABOUT_MAX} অক্ষরের হতে পারবে।`;
  const hours = cleanText(body.hours, SHOP_HOURS_MAX + 1);
  if (hours.length > SHOP_HOURS_MAX) errors.hours = `খোলার সময় সর্বোচ্চ ${SHOP_HOURS_MAX} অক্ষরের হতে পারবে।`;

  const openTime = cleanTime(body.openTime);
  const closeTime = cleanTime(body.closeTime);
  if (Boolean(openTime) !== Boolean(closeTime)) errors.hours = "খোলা ও বন্ধ দুটো সময়ই দিন, অথবা দুটোই ফাঁকা রাখুন।";
  const offDays = cleanDays(body.offDays);

  const services: ShopService[] = [];
  if (body.services !== undefined && !Array.isArray(body.services)) {
    errors.services = "সার্ভিসের তালিকা ঠিক নয়।";
  } else if (Array.isArray(body.services)) {
    if (body.services.length > SHOP_SERVICES_MAX) errors.services = `সর্বোচ্চ ${SHOP_SERVICES_MAX}টি সার্ভিস দেওয়া যাবে।`;
    for (const item of body.services.slice(0, SHOP_SERVICES_MAX)) {
      const rawName = cleanText((item as any)?.name, SHOP_SERVICE_NAME_MAX + 1);
      const rawPrice = cleanText((item as any)?.price, SHOP_SERVICE_PRICE_MAX + 1);
      if (!rawName && !rawPrice) continue; // an empty row is simply dropped
      if (!rawName) { errors.services = "প্রতিটি দামের পাশে সার্ভিসের নাম লিখুন।"; continue; }
      if (rawName.length > SHOP_SERVICE_NAME_MAX || rawPrice.length > SHOP_SERVICE_PRICE_MAX) {
        errors.services = `সার্ভিসের নাম সর্বোচ্চ ${SHOP_SERVICE_NAME_MAX} ও দাম সর্বোচ্চ ${SHOP_SERVICE_PRICE_MAX} অক্ষরের হতে পারবে।`;
        continue;
      }
      services.push({ name: rawName, price: rawPrice });
    }
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, values: { openTime, closeTime, offDays, theme: cleanTheme(body.theme), color: cleanColor(body.color), enabled, slug, about, hours, services } };
}

/** "01975116801" / "+880 1975-116801" -> "8801975116801" for a wa.me link; "" if it cannot be one. */
export function whatsappDigits(phone: string): string {
  const digits = String(phone || "").replace(/\D/g, "");
  if (/^01\d{9}$/.test(digits)) return `88${digits}`;
  if (/^8801\d{9}$/.test(digits)) return digits;
  return digits.length >= 8 && digits.length <= 15 ? digits : "";
}

export function shopPath(slug: string): string {
  return `/dokan/${slug}`;
}
