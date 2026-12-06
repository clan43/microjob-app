/**
 * Print Media Free / Premium rules (shared: client + server safe, no server-only imports).
 *
 * A template is Premium when, in this order:
 *   1. the admin set an explicit override for that template ("free" or "premium"), else
 *   2. its category is in premiumCategories (default: the election category), else
 *   3. the catalog itself marks it as not free (isFree === false).
 */
export type PrintMediaOverride = "free" | "premium";

export type PrintMediaRules = {
  overrides: Record<string, PrintMediaOverride>;
  premiumCategories: string[];
};

/** "নির্বাচনী = ডিফল্ট প্রিমিয়াম": used until an admin saves their own list. */
export const DEFAULT_PREMIUM_CATEGORIES: readonly string[] = ["Election & Campaign"];

export const DEFAULT_PRINT_MEDIA_RULES: PrintMediaRules = {
  overrides: {},
  premiumCategories: [...DEFAULT_PREMIUM_CATEGORIES],
};

type TemplateLike = { id: number; category: string; isFree: boolean };

export function isTemplatePremium(template: TemplateLike, rules: PrintMediaRules): boolean {
  const override = rules.overrides[String(template.id)];
  if (override === "premium") return true;
  if (override === "free") return false;
  if (rules.premiumCategories.includes(template.category)) return true;
  return template.isFree === false;
}

/** What a template would be without its own override (used to show "default" in admin). */
export function defaultIsPremium(template: TemplateLike, rules: PrintMediaRules): boolean {
  return rules.premiumCategories.includes(template.category) || template.isFree === false;
}
