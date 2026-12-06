import { LEGACY_SUBSCRIPTION_FEATURES, type SubscriptionFeature } from "@/app/_lib/subscriptionFeatures";

/**
 * Default subscription catalogue. The persisted catalogue is loaded server-side
 * from MongoDB; these values are the safe first-install / database fallback.
 */
export type SubscriptionDurationUnit = "day" | "month" | "year";

export type SubscriptionPlan = {
  id: string;
  name: string;
  duration: string;
  durationValue: number;
  durationUnit: SubscriptionDurationUnit;
  months: number;
  days: number;
  price: number;
  regularPrice: number;
  note: string;
  badge: string;
  active: boolean;
  sortOrder: number;
  /**
   * When true, a customer whose active subscription was bought on this plan may
   * apply their own brand on their own logged-in screens and outputs. Verified
   * on the server (see app/api/_lib/brandingAccess.ts). Older plans saved before
   * this field existed are treated as false.
   */
  brandingUnlocked: boolean;
  /**
   * Features this plan unlocks (see subscriptionFeatures.ts). Plans saved before
   * the feature system existed have no list and are treated as the legacy
   * "all tools" set when read on the server.
   */
  features: SubscriptionFeature[];
  /**
   * "plan" (default) is a normal subscription that gives base access to the site.
   * "addon" is an add-on pack (e.g. Print Media Premium): it only adds its own
   * features, runs on its own expiry, and never counts as base paid-tools access.
   */
  kind?: "plan" | "addon";
};

/** Plan id of the ৳2599 "Branding Unlock" package. */
export const BRANDING_PLAN_ID = "1-year-branding";

export const SUBSCRIPTION_PLAN_BY_ID: Record<string, SubscriptionPlan> = {
  "1-month": {
    id: "1-month", name: "1 Month", duration: "30 Days", durationValue: 1,
    durationUnit: "month", months: 1, days: 30, price: 99, regularPrice: 350,
    note: "Full access to all paid tools for 1 month", badge: "Monthly plan",
    active: true, sortOrder: 0, brandingUnlocked: false,
    features: [...LEGACY_SUBSCRIPTION_FEATURES],
  },
  "6-month": {
    id: "6-month", name: "6 Months", duration: "180 Days", durationValue: 6,
    durationUnit: "month", months: 6, days: 180, price: 499, regularPrice: 2100,
    note: "Full access to all paid tools for 6 months", badge: "Most popular",
    active: true, sortOrder: 1, brandingUnlocked: false,
    features: [...LEGACY_SUBSCRIPTION_FEATURES],
  },
  "1-year": {
    id: "1-year", name: "1 Year", duration: "365 Days", durationValue: 1,
    durationUnit: "year", months: 12, days: 365, price: 899, regularPrice: 4200,
    note: "Full access to all paid tools for 1 year", badge: "Best value",
    active: true, sortOrder: 2, brandingUnlocked: false,
    features: [...LEGACY_SUBSCRIPTION_FEATURES],
  },
  [BRANDING_PLAN_ID]: {
    id: BRANDING_PLAN_ID, name: "1 Year + Branding", duration: "365 Days", durationValue: 1,
    durationUnit: "year", months: 12, days: 365, price: 2599, regularPrice: 2599,
    note: "All paid tools for 1 year + your own brand on your screens and outputs",
    badge: "Branding Unlock", active: true, sortOrder: 3, brandingUnlocked: true,
    features: [...LEGACY_SUBSCRIPTION_FEATURES],
  },
};

export const SUBSCRIPTION_PLANS = Object.values(SUBSCRIPTION_PLAN_BY_ID);
export const SUBSCRIPTION_PLAN_FEATURES = [
  "Access to all available paid tools",
  "AI Editor, AI Template, and Bulk Photo Edit are included",
  "Use the same account across supported tools",
  "Manage your subscription status from this page",
  "Payment is verified before subscription access is activated",
] as const;

// IDs are now admin-managed, so this is intentionally not a fixed union.
export type SubscriptionPlanId = string;
