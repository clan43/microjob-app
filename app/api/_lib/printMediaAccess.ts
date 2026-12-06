import { connectDB } from "@/lib/db";
import PrintMediaAccess from "@/models/PrintMediaAccess";
import { PRINT_MEDIA_TEMPLATES } from "@/app/print-media/templateCatalog";
import {
  DEFAULT_PREMIUM_CATEGORIES,
  isTemplatePremium,
  type PrintMediaOverride,
  type PrintMediaRules,
} from "@/app/_lib/printMediaAccess";

const VALID_IDS = new Set(PRINT_MEDIA_TEMPLATES.map((template) => String(template.id)));
const VALID_CATEGORIES = new Set(PRINT_MEDIA_TEMPLATES.map((template) => template.category));

/** Cleans anything read from the database or sent by a client into a safe rules object. */
export function sanitizeRules(input: unknown, fallbackToDefaultCategories = true): PrintMediaRules {
  const source = (input && typeof input === "object" ? input : {}) as {
    overrides?: unknown;
    premiumCategories?: unknown;
  };

  const overrides: Record<string, PrintMediaOverride> = {};
  if (source.overrides && typeof source.overrides === "object") {
    for (const [id, value] of Object.entries(source.overrides as Record<string, unknown>)) {
      if (!VALID_IDS.has(id)) continue;
      if (value === "free" || value === "premium") overrides[id] = value;
    }
  }

  let premiumCategories: string[];
  if (Array.isArray(source.premiumCategories)) {
    premiumCategories = Array.from(
      new Set(source.premiumCategories.filter((item): item is string => typeof item === "string" && VALID_CATEGORIES.has(item))),
    );
  } else {
    premiumCategories = fallbackToDefaultCategories ? [...DEFAULT_PREMIUM_CATEGORIES] : [];
  }

  return { overrides, premiumCategories };
}

export async function getPrintMediaRules(): Promise<PrintMediaRules> {
  await connectDB();
  const doc = await PrintMediaAccess.findOne({ key: "global" }).lean<{ overrides?: unknown; premiumCategories?: unknown } | null>();
  // No saved document yet -> built-in default (election = premium).
  if (!doc) return sanitizeRules({}, true);
  return sanitizeRules(doc, true);
}

export async function savePrintMediaRules(input: unknown, updatedBy: string): Promise<PrintMediaRules> {
  const rules = sanitizeRules(input, false);
  await connectDB();
  await PrintMediaAccess.findOneAndUpdate(
    { key: "global" },
    { $set: { overrides: rules.overrides, premiumCategories: rules.premiumCategories, updatedBy } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  return rules;
}

export function getPremiumTemplateIds(rules: PrintMediaRules): number[] {
  return PRINT_MEDIA_TEMPLATES.filter((template) => isTemplatePremium(template, rules)).map((template) => template.id);
}
