/**
 * Step 6: per-user tool labels, visibility and ordering.
 *
 * This module is deliberately dependency-free so it can be used by API routes,
 * the brand provider and client-side list helpers without pulling server code
 * into the browser bundle.
 */

export type UserBrandToolPreference = {
  toolId: string;
  customName: string;
  hidden: boolean;
  order: number;
};

/** Stable IDs from the shared tools registry. Access levels are never accepted here. */
export const USER_BRANDABLE_TOOL_IDS: ReadonlySet<string> = new Set([
  "1", "2", "3", "4", "5", "6", "7", "8", "9", "10",
  "11", "12", "13", "14", "15", "16", "17", "18", "19", "20",
  "21", "22", "23", "24", "25", "26", "27", "28", "29", "30",
]);

function cleanToolName(value: string): string {
  return value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

/** Safely serializes stored preferences; unknown IDs and malformed records are ignored. */
export function normalizeUserBrandToolPreferences(input: unknown): UserBrandToolPreference[] {
  if (!Array.isArray(input)) return [];

  const seen = new Set<string>();
  const output: UserBrandToolPreference[] = [];
  input.forEach((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return;
    const raw = item as Record<string, unknown>;
    const toolId = typeof raw.toolId === "string" ? raw.toolId : "";
    if (!USER_BRANDABLE_TOOL_IDS.has(toolId) || seen.has(toolId)) return;
    seen.add(toolId);

    const customName = typeof raw.customName === "string" ? cleanToolName(raw.customName) : "";
    const hidden = raw.hidden === true;
    const order = Number.isInteger(raw.order) && Number(raw.order) >= 0 && Number(raw.order) <= 1000
      ? Number(raw.order)
      : index;

    output.push({ toolId, customName, hidden, order });
  });

  return output;
}

export type UserBrandToolPreferencesValidation =
  | { ok: true; values: UserBrandToolPreference[] }
  | { ok: false; message: string };

/**
 * The caller may submit the complete list or a partial list. Only known tool IDs
 * and the three presentation fields are accepted; paid/free access is not editable.
 */
export function validateUserBrandToolPreferences(input: unknown): UserBrandToolPreferencesValidation {
  const body = input && typeof input === "object" && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};

  if (!Array.isArray(body.tools)) {
    return { ok: false, message: "টুলের তালিকার তথ্য সঠিক নয়।" };
  }
  if (body.tools.length > USER_BRANDABLE_TOOL_IDS.size) {
    return { ok: false, message: "টুলের তালিকায় অপ্রয়োজনীয় তথ্য রয়েছে।" };
  }

  const seen = new Set<string>();
  const values: UserBrandToolPreference[] = [];

  for (let index = 0; index < body.tools.length; index += 1) {
    const item = body.tools[index];
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return { ok: false, message: "টুলের একটি তথ্য সঠিক নয়।" };
    }

    const raw = item as Record<string, unknown>;
    const toolId = typeof raw.toolId === "string" ? raw.toolId : "";
    if (!USER_BRANDABLE_TOOL_IDS.has(toolId)) {
      return { ok: false, message: "অজানা টুলের তথ্য পরিবর্তন করা যাবে না।" };
    }
    if (seen.has(toolId)) {
      return { ok: false, message: "একই টুল একাধিকবার পাঠানো হয়েছে।" };
    }
    seen.add(toolId);

    if (raw.customName !== undefined && typeof raw.customName !== "string") {
      return { ok: false, message: "টুলের নাম সঠিক লেখা হতে হবে।" };
    }
    if (raw.hidden !== undefined && typeof raw.hidden !== "boolean") {
      return { ok: false, message: "টুল দেখানো বা লুকানোর মান সঠিক নয়।" };
    }
    if (raw.order !== undefined && (!Number.isInteger(raw.order) || Number(raw.order) < 0 || Number(raw.order) > 1000)) {
      return { ok: false, message: "টুলের ক্রম সঠিক নয়।" };
    }

    const customName = typeof raw.customName === "string" ? cleanToolName(raw.customName) : "";
    values.push({
      toolId,
      customName,
      hidden: raw.hidden === true,
      order: raw.order === undefined ? index : Number(raw.order),
    });
  }

  return { ok: true, values };
}
