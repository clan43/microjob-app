/**
 * Subscription features ("entitlements").
 *
 * A plan lists which of these features it unlocks. When a customer buys a plan
 * the list is copied onto their Subscription record (a snapshot), so later
 * admin edits to a plan never change what an existing customer already bought.
 *
 * This file is shared (client + server safe): no server-only imports here.
 */
export const SUBSCRIPTION_FEATURE_KEYS = [
  "paid_tools",
  "ai_editor",
  "ai_template",
  "ai_design",
  "bulk_photo_edit",
  "print_media_premium",
] as const;

export type SubscriptionFeature = (typeof SUBSCRIPTION_FEATURE_KEYS)[number];

export const SUBSCRIPTION_FEATURE_META: Record<
  SubscriptionFeature,
  { label: string; labelBn: string; description: string; descriptionBn: string }
> = {
  paid_tools: {
    label: "Paid Tools",
    labelBn: "সহজ পেইড টুলস",
    description: "Document print, NID joiner, resizers, background remover and other paid tools.",
    descriptionBn: "ডকুমেন্ট প্রিন্ট, NID সংযুক্তকারী, সাইজ রিসাইজার, ব্যাকগ্রাউন্ড রিমুভার ও অন্যান্য পেইড টুল।",
  },
  ai_editor: {
    label: "AI Editor",
    labelBn: "AI এডিটর",
    description: "AI photo editing and processing.",
    descriptionBn: "AI দিয়ে ছবি এডিট ও প্রসেস করুন।",
  },
  ai_template: {
    label: "AI Template",
    labelBn: "AI টেমপ্লেট",
    description: "Create designs from ready-made templates.",
    descriptionBn: "রেডিমেড টেমপ্লেট দিয়ে দ্রুত ডিজাইন তৈরি করুন।",
  },
  ai_design: {
    label: "AI Design",
    labelBn: "AI Design",
    description: "AI design generator.",
    descriptionBn: "AI দিয়ে ডিজাইন তৈরি করুন।",
  },
  bulk_photo_edit: {
    label: "Bulk Photo Edit",
    labelBn: "বাল্ক ফটো এডিট",
    description: "Edit many photos at once.",
    descriptionBn: "একসাথে অনেকগুলো ছবি এডিট করে সময় বাঁচান।",
  },
  print_media_premium: {
    label: "Print Media Premium",
    labelBn: "প্রিন্ট মিডিয়া প্রিমিয়াম",
    description: "Premium print media templates (e.g. election posters).",
    descriptionBn: "প্রিমিয়াম প্রিন্ট মিডিয়া টেমপ্লেট (যেমন নির্বাচনী পোস্টার)।",
  },
};

/**
 * What every plan, subscription and manual grant created BEFORE this feature
 * system existed received: all the paid tools that existed back then. Records
 * without a stored feature list are treated as this set, so nobody loses access.
 * print_media_premium is deliberately NOT here — it is a new, separate product.
 */
export const LEGACY_SUBSCRIPTION_FEATURES: readonly SubscriptionFeature[] = [
  "paid_tools",
  "ai_editor",
  "ai_template",
  "ai_design",
  "bulk_photo_edit",
];

export function isSubscriptionFeature(value: unknown): value is SubscriptionFeature {
  return typeof value === "string" && (SUBSCRIPTION_FEATURE_KEYS as readonly string[]).includes(value);
}

/** Keeps only valid, unique feature keys, in canonical order. */
export function sanitizeFeatures(value: unknown): SubscriptionFeature[] {
  if (!Array.isArray(value)) return [];
  const picked = new Set(value.filter(isSubscriptionFeature));
  return SUBSCRIPTION_FEATURE_KEYS.filter((key) => picked.has(key));
}

/**
 * Features of a plan/subscription record. A record that never stored a list
 * (saved before this feature existed) gets the legacy set.
 */
export function featuresOrLegacy(value: unknown): SubscriptionFeature[] {
  return Array.isArray(value) ? sanitizeFeatures(value) : [...LEGACY_SUBSCRIPTION_FEATURES];
}
