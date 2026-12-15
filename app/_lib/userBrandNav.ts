/**
 * Per-user names for the top navigation bar items (My Files, AI Editor, ...).
 *
 * Dependency-free on purpose, like userBrandTools.ts, so API routes, the brand
 * provider, the navbar and the /my-brand page can all share it.
 * Only the visible text changes. Links, routes, PRO/FREE badges and paid locks
 * are never touched.
 */

export type UserBrandNavLabel = {
  navId: string;
  customName: string;
  /** true = the user hid this item from the top bar (only the display; the page itself stays reachable). */
  hidden?: boolean;
};

/** Stable IDs: must equal the `id` values in NAV_ITEMS (DashboardNavbar.tsx). */
export const NAV_LABEL_DEFAULTS: ReadonlyArray<{ navId: string; defaultName: string }> = [
  { navId: "my-files", defaultName: "My Files" },
  { navId: "ai-editor", defaultName: "AI Editor" },
  { navId: "manual-editor", defaultName: "Manual Editor" },
  { navId: "bulk-photo-edit", defaultName: "Bulk Photo Edit" },
  { navId: "ai-template", defaultName: "AI Template" },
  { navId: "ai-design", defaultName: "AI Design" },
  { navId: "question-papers", defaultName: "Question Papers" },
  { navId: "print-media", defaultName: "Print Media" },
  { navId: "sohoj-tools", defaultName: "Seba Lagbe Tools" },
  { navId: "games", defaultName: "Seba Lagbe Games" },
];

export const USER_BRANDABLE_NAV_IDS: ReadonlySet<string> = new Set(
  NAV_LABEL_DEFAULTS.map((item) => item.navId),
);

/** Short on purpose so the top bar always stays tidy. */
export const NAV_LABEL_MAX_LENGTH = 24;

function cleanNavName(value: string): string {
  return value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, NAV_LABEL_MAX_LENGTH);
}

/** Safely reads stored labels; unknown IDs, empty names and malformed records are dropped. */
export function normalizeUserBrandNavLabels(input: unknown): UserBrandNavLabel[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const output: UserBrandNavLabel[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const raw = item as Record<string, unknown>;
    const navId = typeof raw.navId === "string" ? raw.navId : "";
    if (!USER_BRANDABLE_NAV_IDS.has(navId) || seen.has(navId)) continue;
    const customName = typeof raw.customName === "string" ? cleanNavName(raw.customName) : "";
    const hidden = raw.hidden === true;
    if (!customName && !hidden) continue;
    seen.add(navId);
    output.push(hidden ? { navId, customName, hidden: true } : { navId, customName });
  }
  return output;
}

export type UserBrandNavLabelsValidation =
  | { ok: true; values: UserBrandNavLabel[] }
  | { ok: false; message: string };

/** Validates the body of PUT /api/user/brand/nav-labels. Empty names mean "use the default"; hidden:true hides the item from the top bar. */
export function validateUserBrandNavLabels(input: unknown): UserBrandNavLabelsValidation {
  const body = input && typeof input === "object" && !Array.isArray(input)
    ? (input as Record<string, unknown>)
    : {};

  if (!Array.isArray(body.labels)) {
    return { ok: false, message: "মেনুর নামের তথ্য সঠিক নয়।" };
  }
  if (body.labels.length > USER_BRANDABLE_NAV_IDS.size) {
    return { ok: false, message: "মেনুর নামের তালিকায় অপ্রয়োজনীয় তথ্য রয়েছে।" };
  }

  const seen = new Set<string>();
  const values: UserBrandNavLabel[] = [];

  for (const item of body.labels) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return { ok: false, message: "মেনুর একটি তথ্য সঠিক নয়।" };
    }
    const raw = item as Record<string, unknown>;
    const navId = typeof raw.navId === "string" ? raw.navId : "";
    if (!USER_BRANDABLE_NAV_IDS.has(navId)) {
      return { ok: false, message: "অজানা মেনুর নাম পরিবর্তন করা যাবে না।" };
    }
    if (seen.has(navId)) {
      return { ok: false, message: "একই মেনু একাধিকবার পাঠানো হয়েছে।" };
    }
    seen.add(navId);

    if (raw.customName !== undefined && typeof raw.customName !== "string") {
      return { ok: false, message: "মেনুর নাম সঠিক লেখা হতে হবে।" };
    }
    if (raw.hidden !== undefined && typeof raw.hidden !== "boolean") {
      return { ok: false, message: "মেনু লুকানোর তথ্য সঠিক নয়।" };
    }
    const customName = typeof raw.customName === "string" ? cleanNavName(raw.customName) : "";
    const hidden = raw.hidden === true;
    if (customName || hidden) values.push(hidden ? { navId, customName, hidden: true } : { navId, customName });
  }

  return { ok: true, values };
}
