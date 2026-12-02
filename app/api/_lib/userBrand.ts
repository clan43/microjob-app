/**
 * Pure helpers for the per-user brand (no database access, easy to test).
 * The logo is intentionally NOT part of the editable text fields: it can only
 * change through the logo upload API.
 */

export const BRAND_TEXT_FIELDS = [
  "brandName",
  "tagline",
  "phone",
  "email",
  "address",
  "website",
  "primaryColor",
  "footerText",
] as const;

export type BrandTextField = (typeof BRAND_TEXT_FIELDS)[number];

export type UserBrandData = Record<BrandTextField, string> & {
  logoUrl: string;
};

export const EMPTY_BRAND: UserBrandData = {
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

/** Shape returned to the browser. Database ids and upload internals stay private. */
export function serializeBrand(doc: Partial<Record<keyof UserBrandData, unknown>> | null | undefined): UserBrandData {
  const out: UserBrandData = { ...EMPTY_BRAND };
  if (!doc) return out;
  for (const key of Object.keys(EMPTY_BRAND) as (keyof UserBrandData)[]) {
    const value = doc[key];
    out[key] = typeof value === "string" ? value : "";
  }
  return out;
}

const RESTRICTED_BRAND_NAME_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /(?:^|[^\p{L}\p{N}])(?:bank|ব্যাংক)(?=$|[^\p{L}\p{N}])/iu, label: "ব্যাংক বা আর্থিক প্রতিষ্ঠানের নাম" },
  { pattern: /(?:^|[^\p{L}\p{N}])(?:government|govt|gov(?:\s*bd)?|সরকার|সরকারি|official|অফিসিয়াল)(?=$|[^\p{L}\p{N}])/iu, label: "সরকারি পরিচয় বা কর্তৃপক্ষের নাম" },
  { pattern: /(?:^|[^\p{L}\p{N}])(?:ministry|মন্ত্রণালয়|মন্ত্রণালয়|police|পুলিশ|army|সেনাবাহিনী|navy|নৌবাহিনী|air\s*force|বিমানবাহিনী)(?=$|[^\p{L}\p{N}])/iu, label: "সরকারি/আইনশৃঙ্খলা বাহিনীর পরিচয়" },
  { pattern: /(?:^|[^\p{L}\p{N}])(?:bangladesh\s*bank|বাংলাদেশ\s*ব্যাংক|nid|national\s*id|passport\s*office|পাসপোর্ট\s*অফিস|জাতীয়\s*পরিচয়পত্র|জাতীয়\s*পরিচয়পত্র|election\s*commission|নির্বাচন\s*কমিশন|brta|btrc)(?=$|[^\p{L}\p{N}])/iu, label: "সরকারি সেবা বা প্রতিষ্ঠানের নাম" },
];

/** Returns a human-readable reason when the requested name imitates a protected institution. */
export function getRestrictedBrandNameReason(value: string): string {
  const normalized = value.normalize("NFKC").replace(/[._-]+/g, " ").replace(/\s+/g, " ").trim();
  for (const item of RESTRICTED_BRAND_NAME_PATTERNS) {
    if (item.pattern.test(normalized)) return `এই নামে ${item.label} ব্যবহার করা যাবে না। নিজের স্বতন্ত্র ব্যবসার নাম দিন।`;
  }
  return "";
}

const bn = (n: number) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);

// Remove control characters and angle brackets (no HTML in brand text), tidy spaces.
function cleanText(value: string): string {
  return value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

type FieldResult = { value: string } | { error: string };

function textField(raw: unknown, label: string, max: number, min = 0): FieldResult {
  if (typeof raw !== "string") return { error: `${label} সঠিক লেখা হতে হবে।` };
  const value = cleanText(raw);
  if (value.length > max) return { error: `${label} সর্বোচ্চ ${bn(max)} অক্ষরের হতে পারবে।` };
  if (value.length > 0 && value.length < min) return { error: `${label} কমপক্ষে ${bn(min)} অক্ষরের হতে হবে।` };
  return { value };
}

function phoneField(raw: unknown): FieldResult {
  if (typeof raw !== "string") return { error: "ফোন নম্বর সঠিক নয়।" };
  const value = cleanText(raw);
  if (!value) return { value: "" };
  if (!/^[0-9+\-() ]{6,20}$/.test(value)) return { error: "ফোন নম্বরে শুধু সংখ্যা, +, -, () ও স্পেস দেওয়া যাবে (৬–২০ অক্ষর)।" };
  return { value };
}

function emailField(raw: unknown): FieldResult {
  if (typeof raw !== "string") return { error: "ইমেইল সঠিক নয়।" };
  const value = cleanText(raw).toLowerCase();
  if (!value) return { value: "" };
  if (value.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return { error: "সঠিক ইমেইল ঠিকানা দিন।" };
  return { value };
}

function websiteField(raw: unknown): FieldResult {
  if (typeof raw !== "string") return { error: "ওয়েবসাইট সঠিক নয়।" };
  let value = cleanText(raw);
  if (!value) return { value: "" };
  if (!/^[a-z][a-z0-9+.-]*:/i.test(value)) value = `https://${value}`;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("protocol");
    if (url.username || url.password || !url.hostname.includes(".")) throw new Error("host");
    const normalized = url.toString().replace(/\/$/, "");
    if (normalized.length > 200) return { error: "ওয়েবসাইটের ঠিকানা সর্বোচ্চ ২০০ অক্ষরের হতে পারবে।" };
    return { value: normalized };
  } catch {
    return { error: "সঠিক ওয়েবসাইট ঠিকানা দিন (যেমন example.com)।" };
  }
}

function colorField(raw: unknown): FieldResult {
  if (typeof raw !== "string") return { error: "ব্র্যান্ড কালার সঠিক নয়।" };
  const value = raw.trim().toLowerCase();
  if (!value) return { value: "" };
  if (!/^#[0-9a-f]{6}$/.test(value)) return { error: "ব্র্যান্ড কালার #rrggbb ফরম্যাটে দিন (যেমন #dc2626)।" };
  return { value };
}

export type BrandValidation =
  | { ok: true; values: Partial<Record<BrandTextField, string>> }
  | { ok: false; errors: Partial<Record<BrandTextField, string>> };

/**
 * Validates only the fields that are present in the request, so a partial save
 * never wipes fields the browser did not send. Unknown fields (including any
 * attempt to set logoUrl or a user id) are ignored.
 */
export function validateBrandInput(input: unknown): BrandValidation {
  const body = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
  const values: Partial<Record<BrandTextField, string>> = {};
  const errors: Partial<Record<BrandTextField, string>> = {};

  const run = (field: BrandTextField, result: FieldResult) => {
    if ("error" in result) errors[field] = result.error;
    else values[field] = result.value;
  };

  for (const field of BRAND_TEXT_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(body, field)) continue;
    const raw = body[field];
    switch (field) {
      case "brandName": run(field, textField(raw, "ব্র্যান্ডের নাম", 60, 2)); break;
      case "tagline": run(field, textField(raw, "ট্যাগলাইন", 120)); break;
      case "phone": run(field, phoneField(raw)); break;
      case "email": run(field, emailField(raw)); break;
      case "address": run(field, textField(raw, "ঠিকানা", 200)); break;
      case "website": run(field, websiteField(raw)); break;
      case "primaryColor": run(field, colorField(raw)); break;
      case "footerText": run(field, textField(raw, "ফুটার লেখা", 160)); break;
    }
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, values };
}


/* ------------------------------------------------------------------ */
/* On/off switches (step 4)                                            */
/* ------------------------------------------------------------------ */

/**
 * Per-user switches for the floating extras on the user's OWN screen.
 * true = show it (exactly like today), false = hide it for this user only.
 * They are applied only while Branding Unlock is active (see effectiveSwitches).
 */
export const BRAND_SWITCH_FIELDS = [
  "showWhatsappBall",
  "showAdminChatBall",
  "showFooterCredit",
  "showPopups",
] as const;

export type BrandSwitchField = (typeof BRAND_SWITCH_FIELDS)[number];
export type BrandSwitches = Record<BrandSwitchField, boolean>;

/** Everything visible: what every user without Branding Unlock always gets. */
export const DEFAULT_SWITCHES: BrandSwitches = {
  showWhatsappBall: true,
  showAdminChatBall: true,
  showFooterCredit: true,
  showPopups: true,
};

/** Missing or non-boolean saved values count as "on", so old documents keep working. */
export function serializeSwitches(doc: Partial<Record<BrandSwitchField, unknown>> | null | undefined): BrandSwitches {
  const out: BrandSwitches = { ...DEFAULT_SWITCHES };
  if (!doc) return out;
  for (const key of BRAND_SWITCH_FIELDS) {
    if (doc[key] === false) out[key] = false;
  }
  return out;
}

/** What the browser may actually apply: saved switches only while unlocked, otherwise all on. */
export function effectiveSwitches(unlocked: boolean, saved: BrandSwitches): BrandSwitches {
  return unlocked ? { ...saved } : { ...DEFAULT_SWITCHES };
}

export type SwitchValidation =
  | { ok: true; values: Partial<BrandSwitches> }
  | { ok: false; message: string };

/**
 * Accepts only real booleans for the four known switches; anything else (strings,
 * numbers, unknown keys, other fields such as logoUrl) is rejected or ignored.
 */
export function validateSwitchesInput(input: unknown): SwitchValidation {
  const body = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
  const values: Partial<BrandSwitches> = {};
  for (const key of BRAND_SWITCH_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(body, key)) continue;
    if (typeof body[key] !== "boolean") {
      return { ok: false, message: "সুইচের মান শুধু চালু বা বন্ধ হতে পারবে।" };
    }
    values[key] = body[key] as boolean;
  }
  if (!Object.keys(values).length) {
    return { ok: false, message: "সেভ করার মতো কোনো সুইচ পাঠানো হয়নি।" };
  }
  return { ok: true, values };
}
