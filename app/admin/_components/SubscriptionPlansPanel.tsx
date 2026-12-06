"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, BadgePercent, Check, CircleDollarSign, Clock3, Edit3, Palette, Plus, Save, Trash2, X } from "lucide-react";
import { getClientAuthHeaders } from "@/lib/clientAuth";
import { BRANDING_PLAN_ID, SUBSCRIPTION_PLAN_BY_ID, type SubscriptionDurationUnit, type SubscriptionPlan } from "@/app/_lib/subscriptionPlans";
import {
  LEGACY_SUBSCRIPTION_FEATURES,
  SUBSCRIPTION_FEATURE_KEYS,
  SUBSCRIPTION_FEATURE_META,
  featuresOrLegacy,
  type SubscriptionFeature,
} from "@/app/_lib/subscriptionFeatures";

type Draft = {
  name: string;
  durationValue: string;
  durationUnit: SubscriptionDurationUnit;
  price: string;
  regularPrice: string;
  badge: string;
  note: string;
  brandingUnlocked: boolean;
  features: SubscriptionFeature[];
  kind: "plan" | "addon";
};

const EMPTY_DRAFT: Draft = {
  name: "", durationValue: "1", durationUnit: "month", price: "99",
  regularPrice: "350", badge: "", note: "Full access to all paid tools",
  brandingUnlocked: false,
  features: [...LEGACY_SUBSCRIPTION_FEATURES],
  kind: "plan",
};

const f = (...keys: SubscriptionFeature[]) => keys;
const DAY_PLAN = (id: string, name: string, days: number, durationUnit: SubscriptionDurationUnit, durationValue: number, price: number, regularPrice: number, note: string, badge: string, features: SubscriptionFeature[], kind: "plan" | "addon", branding = false): Omit<SubscriptionPlan, "sortOrder"> => ({
  id, name, duration: `${durationValue} ${durationUnit === "year" ? "Year" : durationUnit === "month" ? "Month" : "Day"}${durationValue === 1 ? "" : "s"}`,
  durationValue, durationUnit, months: durationUnit === "year" ? durationValue * 12 : durationUnit === "month" ? durationValue : Math.max(1, Math.round(days / 30)),
  days, price, regularPrice, note, badge, active: false, brandingUnlocked: branding, features, kind,
});
// Example prices only: these are added PAUSED so you can set your own prices before activating.
const RECOMMENDED_PLANS: Array<Omit<SubscriptionPlan, "sortOrder">> = [
  DAY_PLAN("basic-1-month", "Basic", 30, "month", 1, 149, 350, "Paid tools + AI Editor + AI Template", "Basic", f("paid_tools", "ai_editor", "ai_template"), "plan"),
  DAY_PLAN("pro-1-month", "Pro", 30, "month", 1, 249, 500, "Basic + Bulk Photo Edit + AI Design", "Pro", f("paid_tools", "ai_editor", "ai_template", "bulk_photo_edit", "ai_design"), "plan"),
  DAY_PLAN("all-in-one-1-year", "All-in-one + Branding", 365, "year", 1, 2999, 4999, "Everything, Print Media Premium included, plus your own brand", "All-in-one", [...SUBSCRIPTION_FEATURE_KEYS], "plan", true),
  DAY_PLAN("print-media-pack-30-days", "Print Media Pack", 30, "day", 30, 499, 999, "Premium print media templates (election posters etc.) for 30 days", "Add-on", f("print_media_premium"), "addon"),
];
// Admin-facing Bangla one-liner: what ticking each box does for buyers of the plan.
const FEATURE_TICK_HINT_BN: Record<SubscriptionFeature, string> = {
  paid_tools: "এই প্ল্যানের ক্রেতারা ডকুমেন্ট প্রিন্ট, NID জয়েনার, রিসাইজার, ব্যাকগ্রাউন্ড রিমুভারের মতো পেইড টুল ব্যবহার করতে পারবেন।",
  ai_editor: "ক্রেতারা AI Editor দিয়ে ছবি এডিট করতে পারবেন।",
  ai_template: "ক্রেতারা AI Template দিয়ে রেডিমেড টেমপ্লেট থেকে ডিজাইন বানাতে পারবেন।",
  ai_design: "ক্রেতারা AI Design জেনারেটর ব্যবহার করতে পারবেন।",
  bulk_photo_edit: "ক্রেতারা একসাথে অনেকগুলো ছবি Bulk Photo Edit-এ এডিট করতে পারবেন।",
  print_media_premium: "প্রিন্ট মিডিয়ার যে টেমপ্লেটগুলো 'প্রিমিয়াম' করা আছে (যেমন নির্বাচনী পোস্টার) সেগুলো এই প্ল্যানের ক্রেতারা খুলতে ও ডাউনলোড করতে পারবেন। অ্যাডমিনের 'Print Media' ট্যাবে কোনটা প্রিমিয়াম সেটা ঠিক করুন।",
};
const PANEL = "rounded-2xl border border-[#E3D6B8] bg-[#FBF6E8] shadow-[0_10px_28px_-20px_rgba(59,47,30,0.45)]";
const INPUT = "mt-1.5 h-10 w-full rounded-lg border border-[#D8C9A6] bg-[#FFFDF6] px-3 text-sm text-[#3B2F1E] outline-none transition placeholder:text-[#A8987A] focus:border-[#DC2626] focus:ring-4 focus:ring-[#DC2626]/10";
const LABEL = "block text-xs font-semibold uppercase tracking-wide text-[#7A6A50]";
const formatMoney = (value: number) => `৳${Number(value || 0).toLocaleString("en-BD")}`;

function makeId(name: string, plans: SubscriptionPlan[]) {
  const base = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "custom-plan";
  const used = new Set(plans.map((plan) => plan.id));
  if (!used.has(base)) return base;
  let index = 2;
  while (used.has(`${base}-${index}`)) index += 1;
  return `${base}-${index}`;
}

function getDays(value: number, unit: SubscriptionDurationUnit) {
  return unit === "year" ? value * 365 : unit === "month" ? value * 30 : value;
}

function toDraft(plan: SubscriptionPlan): Draft {
  return {
    name: plan.name,
    durationValue: String(plan.durationValue),
    durationUnit: plan.durationUnit,
    price: String(plan.price),
    regularPrice: String(plan.regularPrice),
    badge: plan.badge,
    note: plan.note,
    brandingUnlocked: plan.brandingUnlocked === true,
    features: featuresOrLegacy(plan.features),
    kind: plan.kind === "addon" ? "addon" : "plan",
  };
}

export default function SubscriptionPlansPanel() {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [editingId, setEditingId] = useState<string | null>(null);

  const loadPlans = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/subscription-plans", {
        credentials: "include", cache: "no-store", headers: getClientAuthHeaders(),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data?.success !== true) throw new Error(data?.message || "Subscription plans could not be loaded.");
      setPlans(Array.isArray(data.plans) ? data.plans : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Subscription plans could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadPlans(); }, [loadPlans]);

  const activeCount = useMemo(() => plans.filter((plan) => plan.active).length, [plans]);
  const previewPrice = Number(draft.price);
  const previewRegularPrice = Number(draft.regularPrice);
  const previewDiscount = Number.isInteger(previewPrice) && previewPrice >= 1 && Number.isInteger(previewRegularPrice) && previewRegularPrice >= previewPrice && previewRegularPrice >= 1
    ? Math.round((1 - previewPrice / previewRegularPrice) * 100)
    : null;

  const persistPlans = useCallback(async (nextPlans: SubscriptionPlan[], successText = "Subscription plans saved successfully.") => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/subscription-plans", {
        method: "PUT", credentials: "include", cache: "no-store",
        headers: { "Content-Type": "application/json", ...getClientAuthHeaders() },
        body: JSON.stringify({ plans: nextPlans }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data?.success !== true) throw new Error(data?.message || "Changes could not be saved.");
      setPlans(Array.isArray(data.plans) ? data.plans : nextPlans);
      setNotice(successText);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Changes could not be saved.");
      return false;
    } finally {
      setSaving(false);
    }
  }, []);

  // One-click ৳2599 "Branding Unlock" package. Needed because a saved catalogue in the
  // database always wins over the built-in defaults, so existing sites never receive
  // new default plans on their own. Price and duration stay editable afterwards.
  const hasBrandingPlan = plans.some((plan) => plan.id === BRANDING_PLAN_ID);
  const addBrandingPackage = async () => {
    setError("");
    if (plans.some((plan) => plan.id === BRANDING_PLAN_ID)) return setError("The Branding Unlock package already exists. Edit it from the list below.");
    const base = SUBSCRIPTION_PLAN_BY_ID[BRANDING_PLAN_ID];
    const next = [...plans, { ...base, sortOrder: plans.length }];
    await persistPlans(next, "Branding Unlock package (৳2599) added.");
  };

  // One click adds Basic / Pro / All-in-one / Print Media Pack as PAUSED plans (example prices).
  const addRecommendedPlans = async () => {
    setError("");
    const used = new Set(plans.map((plan) => plan.id));
    const fresh = RECOMMENDED_PLANS.filter((plan) => !used.has(plan.id));
    if (!fresh.length) return setError("Recommended plans already exist. Edit them from the list below.");
    const next = [...plans, ...fresh.map((plan, index) => ({ ...plan, sortOrder: plans.length + index }))];
    await persistPlans(next, `${fresh.length} recommended plan(s) added as PAUSED with example prices. Edit the price, then press Activate.`);
  };

  const clearEditor = () => {
    setDraft(EMPTY_DRAFT);
    setEditingId(null);
  };

  const submitDraft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    const name = draft.name.trim();
    const durationValue = Number(draft.durationValue);
    const price = Number(draft.price);
    const regularPrice = Number(draft.regularPrice);
    if (name.length < 2 || name.length > 50) return setError("Plan name must be between 2 and 50 characters.");
    if (!Number.isInteger(durationValue) || durationValue < 1) return setError("Enter a valid whole-number duration.");
    if (!Number.isInteger(price) || price < 1) return setError("Selling price must be at least ৳1.");
    if (!Number.isInteger(regularPrice) || regularPrice < price) return setError("Regular price must be equal to or higher than the selling price.");
    const days = getDays(durationValue, draft.durationUnit);
    if (days < 1 || days > 36500) return setError("Plan duration must not exceed 100 years.");
    if (!draft.features.length && !draft.brandingUnlocked) return setError("Select at least one feature this plan unlocks.");

    const existingIndex = editingId ? plans.findIndex((plan) => plan.id === editingId) : -1;
    const original = existingIndex >= 0 ? plans[existingIndex] : null;
    const nextPlan: SubscriptionPlan = {
      id: editingId || makeId(name, plans),
      name,
      duration: `${durationValue} ${draft.durationUnit === "year" ? "Year" : draft.durationUnit === "month" ? "Month" : "Day"}${durationValue === 1 ? "" : "s"}`,
      durationValue,
      durationUnit: draft.durationUnit,
      months: draft.durationUnit === "year" ? durationValue * 12 : draft.durationUnit === "month" ? durationValue : Math.max(1, Math.round(days / 30)),
      days,
      price,
      regularPrice,
      note: draft.note.trim().slice(0, 120) || `Full access to all paid tools for ${durationValue} ${draft.durationUnit}${durationValue > 1 ? "s" : ""}`,
      badge: draft.badge.trim().slice(0, 40),
      active: original?.active ?? true,
      sortOrder: original?.sortOrder ?? plans.length,
      brandingUnlocked: draft.brandingUnlocked,
      features: SUBSCRIPTION_FEATURE_KEYS.filter((key) => draft.features.includes(key)),
      kind: draft.kind,
    };
    const next = existingIndex >= 0
      ? plans.map((plan, index) => index === existingIndex ? nextPlan : plan)
      : [...plans, nextPlan];
    const saved = await persistPlans(next, editingId ? "Plan updated successfully." : "New subscription plan added successfully.");
    if (saved) clearEditor();
  };

  const toggleDraftFeature = (feature: SubscriptionFeature) => {
    setDraft((v) => ({
      ...v,
      features: v.features.includes(feature) ? v.features.filter((key) => key !== feature) : [...v.features, feature],
    }));
  };

  // Matrix cell: flips one feature (or Branding) on one plan and saves straight away.
  const toggleMatrixCell = async (plan: SubscriptionPlan, feature: SubscriptionFeature | "branding") => {
    const currentFeatures = featuresOrLegacy(plan.features);
    let nextFeatures = currentFeatures;
    let nextBranding = plan.brandingUnlocked === true;
    if (feature === "branding") {
      nextBranding = !nextBranding;
    } else {
      nextFeatures = currentFeatures.includes(feature) ? currentFeatures.filter((key) => key !== feature) : SUBSCRIPTION_FEATURE_KEYS.filter((key) => key === feature || currentFeatures.includes(key));
    }
    if (!nextFeatures.length && !nextBranding) return setError("A plan must unlock at least one feature.");
    const label = feature === "branding" ? "Branding" : SUBSCRIPTION_FEATURE_META[feature].label;
    const next = plans.map((item) => item.id === plan.id ? { ...item, features: nextFeatures, brandingUnlocked: nextBranding } : item);
    await persistPlans(next, `${plan.name}: ${label} updated. New orders only; existing customers keep what they bought.`);
  };

  const editPlan = (plan: SubscriptionPlan) => {
    setDraft(toDraft(plan));
    setEditingId(plan.id);
    setError("");
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const togglePlan = async (plan: SubscriptionPlan) => {
    if (plan.active && activeCount <= 1) return setError("At least one plan must remain active.");
    const next = plans.map((item) => item.id === plan.id ? { ...item, active: !item.active } : item);
    await persistPlans(next, `${plan.name} ${plan.active ? "paused" : "activated"}.`);
  };

  const removePlan = async (plan: SubscriptionPlan) => {
    if (!window.confirm(`Remove “${plan.name}” from the subscription page? Existing payment records will remain unchanged.`)) return;
    if (plan.active && activeCount <= 1) return setError("Keep at least one active plan on the subscription page.");
    const next = plans.filter((item) => item.id !== plan.id).map((item, index) => ({ ...item, sortOrder: index }));
    if (editingId === plan.id) clearEditor();
    await persistPlans(next, "Subscription plan removed. Existing subscription records were preserved.");
  };

  const movePlan = async (plan: SubscriptionPlan, delta: -1 | 1) => {
    const ordered = [...plans].sort((a, b) => a.sortOrder - b.sortOrder);
    const index = ordered.findIndex((item) => item.id === plan.id);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= ordered.length) return;
    [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
    await persistPlans(ordered.map((item, sortOrder) => ({ ...item, sortOrder })), "Plan order updated.");
  };

  return (
    <div className="space-y-6">
      <section className={`${PANEL} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3D6B8] px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-bold text-[#3B2F1E]">Subscription plan controls</h2>
            <p className="mt-1 text-sm text-[#7A6A50]">Manage the plans, prices, durations and offers shown on the customer subscription page.</p>
          </div>
          <div className="rounded-full border border-[#C7EBD8] bg-[#ECFDF3] px-3 py-1.5 text-xs font-semibold text-[#087443]">{activeCount} active plan{activeCount === 1 ? "" : "s"}</div>
        </div>

        <form onSubmit={submitDraft} className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6 xl:grid-cols-4">
          <div className="sm:col-span-2 xl:col-span-4 flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FEE9E9] text-[#DC2626]">{editingId ? <Edit3 size={16} /> : <Plus size={17} />}</span>
            <div>
              <h3 className="text-sm font-bold text-[#3B2F1E]">{editingId ? "Edit subscription plan" : "Create a new plan"}</h3>
              <p className="text-xs text-[#8A7A5F]">Selling price and regular price drive the automatic discount calculation.</p>
            </div>
          </div>

          <div className={`sm:col-span-2 xl:col-span-4 flex flex-wrap items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold ${editingId ? "border-amber-300 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`} role="status">
            {editingId ? (
              <>
                <span>এখন এডিট হচ্ছে: <strong>{plans.find((plan) => plan.id === editingId)?.name || editingId}</strong></span>
                <span className="text-xs font-medium opacity-80">নিচের টিকগুলো শুধু এই প্ল্যানের। শেষে "Save plan changes" চাপুন।</span>
              </>
            ) : (
              <>
                <span>নতুন প্ল্যান তৈরি হচ্ছে</span>
                <span className="text-xs font-medium opacity-80">নিচের টিকগুলো এই নতুন প্ল্যানের। শেষে "Add subscription plan" চাপুন।</span>
              </>
            )}
          </div>

          <label className={`${LABEL} sm:col-span-2 xl:col-span-4`}>Type
            <select className={INPUT} value={draft.kind} onChange={(e) => setDraft((v) => ({ ...v, kind: e.target.value === "addon" ? "addon" : "plan" }))}>
              <option value="plan">সাধারণ প্ল্যান (পেইড টুলসের বেস অ্যাক্সেস দেয়)</option>
              <option value="addon">অ্যাড-অন প্যাক (শুধু টিক দেওয়া ফিচার যোগ করে, নিজের আলাদা মেয়াদে চলে)</option>
            </select>
          </label>

          <label className={LABEL}>Plan name
            <input className={INPUT} required maxLength={50} value={draft.name} onChange={(e) => setDraft((v) => ({ ...v, name: e.target.value }))} placeholder="Example: 3 Months" />
          </label>
          <div>
            <label className={LABEL} htmlFor="subscription-duration-value">Duration</label>
            <div className="mt-1.5 flex gap-2">
              <input id="subscription-duration-value" className={`${INPUT} mt-0 min-w-0 flex-1`} type="number" min="1" max={draft.durationUnit === "year" ? 100 : draft.durationUnit === "month" ? 1216 : 36500} step="1" required value={draft.durationValue} onChange={(e) => setDraft((v) => ({ ...v, durationValue: e.target.value }))} />
              <select className="h-10 rounded-lg border border-[#D8C9A6] bg-[#FFFDF6] px-3 text-sm text-[#3B2F1E] outline-none focus:border-[#DC2626]" value={draft.durationUnit} onChange={(e) => setDraft((v) => ({ ...v, durationUnit: e.target.value as SubscriptionDurationUnit }))}>
                <option value="day">Days</option><option value="month">Months</option><option value="year">Years</option>
              </select>
            </div>
          </div>
          <label className={LABEL}>Selling price (৳)
            <input className={INPUT} type="number" min="1" max="10000000" step="1" required value={draft.price} onChange={(e) => setDraft((v) => ({ ...v, price: e.target.value }))} />
          </label>
          <label className={LABEL}>Regular price (৳)
            <input className={INPUT} type="number" min="1" max="10000000" step="1" required value={draft.regularPrice} onChange={(e) => setDraft((v) => ({ ...v, regularPrice: e.target.value }))} />
            {previewDiscount !== null && previewDiscount > 0 ? <span className="mt-1 block text-[11px] font-semibold text-emerald-700">Preview: {previewDiscount}% discount · Save {formatMoney(previewRegularPrice - previewPrice)}</span> : previewDiscount === 0 ? <span className="mt-1 block text-[11px] text-[#8A7A5F]">No discount will be displayed when both prices are equal.</span> : <span className="mt-1 block text-[11px] text-rose-700">Regular price must be equal to or higher than the selling price.</span>}
          </label>
          <label className={LABEL}>Offer badge (optional)
            <input className={INPUT} maxLength={40} value={draft.badge} onChange={(e) => setDraft((v) => ({ ...v, badge: e.target.value }))} placeholder="Most popular" />
          </label>
          <label className={`${LABEL} sm:col-span-2`}>Plan description
            <input className={INPUT} maxLength={120} value={draft.note} onChange={(e) => setDraft((v) => ({ ...v, note: e.target.value }))} placeholder="Full access to all paid tools" />
          </label>
          <fieldset className="rounded-xl border border-[#D8C9A6] bg-[#FFFDF6] px-4 py-3 sm:col-span-2 xl:col-span-4">
            <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-[#7A6A50]">What this plan unlocks</legend>
            <div className="mt-1 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {SUBSCRIPTION_FEATURE_KEYS.map((key) => (
                <label key={key} className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#E8DFCC] bg-white px-3 py-2 hover:bg-[#FBF6E8]">
                  <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[#DC2626]" checked={draft.features.includes(key)} onChange={() => toggleDraftFeature(key)} />
                  <span>
                    <span className="block text-sm font-bold text-[#3B2F1E]">{SUBSCRIPTION_FEATURE_META[key].label} <span className="font-medium text-[#8A7A5F]">· {SUBSCRIPTION_FEATURE_META[key].labelBn}</span></span>
                    <span className="block text-[11px] leading-4 text-[#7A6A50]">{SUBSCRIPTION_FEATURE_META[key].description}</span>
                    <span className="mt-0.5 block text-[11px] leading-4 text-[#2F6B4F]">টিক দিলে: {FEATURE_TICK_HINT_BN[key]}</span>
                  </span>
                </label>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-[#8A7A5F]">Applies to new orders only. Customers who already bought keep exactly what they were sold.</p>
          </fieldset>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#D8C9A6] bg-[#FFFDF6] px-4 py-3 sm:col-span-2 xl:col-span-4">
            <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[#DC2626]" checked={draft.brandingUnlocked} onChange={(e) => setDraft((v) => ({ ...v, brandingUnlocked: e.target.checked }))} />
            <span>
              <span className="flex items-center gap-1.5 text-sm font-bold text-[#3B2F1E]"><Palette size={14} className="text-[#DC2626]" />Branding Unlock</span>
              <span className="mt-0.5 block text-xs leading-5 text-[#7A6A50]">Customers who buy this plan can put their own brand on their own screens and outputs only. Applies to new orders; orders already placed keep what they were sold.</span>
              <span className="mt-0.5 block text-[11px] leading-4 text-[#2F6B4F]">টিক দিলে: এই প্ল্যানের ক্রেতারা শুধু নিজের স্ক্রিন, প্রিন্ট, PDF, ইনভয়েস ও ওয়াটারমার্কে নিজের ব্র্যান্ডের নাম ও লোগো বসাতে পারবেন। অন্য কারও স্ক্রিন বা পাবলিক পেজ বদলাবে না। সাধারণ ৳৯৯ প্ল্যানে এটা দেবেন না, নইলে ৳২৫৯৯ প্যাকেজের কারণ থাকবে না।</span>
            </span>
          </label>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2 xl:col-span-4">
            <button type="submit" disabled={saving || loading} className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#DC2626] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-60"><Save size={15} />{saving ? "Saving…" : editingId ? "Save plan changes" : "Add subscription plan"}</button>
            {editingId && <button type="button" disabled={saving} onClick={clearEditor} className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#D8C9A6] bg-white px-4 text-sm font-semibold text-[#5A4A32] hover:bg-[#F6EEDB]"><X size={15} />Cancel edit</button>}
            <span className="text-xs text-[#8A7A5F]">Duration is saved as an exact number of days for payment activation.</span>
            {!editingId && RECOMMENDED_PLANS.some((plan) => !plans.some((item) => item.id === plan.id)) && <button type="button" disabled={saving || loading} onClick={() => void addRecommendedPlans()} className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#D8C9A6] bg-white px-4 text-sm font-semibold text-[#5A4A32] hover:bg-[#F6EEDB] disabled:opacity-50"><Plus size={15} />Basic / Pro / All-in-one / Print Media Pack যোগ করুন (পজড)</button>}
            {!hasBrandingPlan && !editingId && <button type="button" disabled={saving || loading} onClick={() => void addBrandingPackage()} className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#D8C9A6] bg-white px-4 text-sm font-semibold text-[#5A4A32] hover:bg-[#F6EEDB] disabled:opacity-50"><Palette size={15} />Add ৳2599 Branding Unlock package</button>}
          </div>
        </form>
      </section>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice}</div>}

      <section className={`${PANEL} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3D6B8] px-5 py-4 sm:px-6">
          <div><h2 className="text-base font-bold text-[#3B2F1E]">Plans displayed to customers</h2><p className="mt-1 text-xs text-[#8A7A5F]">Use the arrows to change display order. Inactive plans are hidden from checkout.</p></div>
          <button type="button" onClick={() => void loadPlans()} disabled={loading || saving} className="rounded-lg border border-[#D8C9A6] bg-white px-3 py-2 text-xs font-semibold text-[#5A4A32] hover:bg-[#F6EEDB] disabled:opacity-50">Refresh list</button>
        </div>
        {loading ? <div className="p-8 text-center text-sm text-[#8A7A5F]">Loading subscription plans…</div> : !plans.length ? <div className="p-8 text-center text-sm text-[#8A7A5F]">No subscription plans have been configured.</div> : (
          <div className="divide-y divide-[#E8DFCC]">
            {[...plans].sort((a, b) => a.sortOrder - b.sortOrder).map((plan, index) => {
              const discount = plan.regularPrice > plan.price ? Math.round((1 - plan.price / plan.regularPrice) * 100) : 0;
              return (
                <article key={plan.id} className={`flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:px-6 ${!plan.active ? "bg-[#F6EEDB]/60 opacity-75" : ""}`}>
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F2E8D2] text-[#8A5A00]"><Clock3 size={17} /></div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-[#3B2F1E]">{plan.name}</h3><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${plan.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{plan.active ? "ACTIVE" : "PAUSED"}</span>{plan.badge && <span className="rounded-full bg-[#FEE9E9] px-2 py-0.5 text-[10px] font-bold text-[#B91C1C]">{plan.badge}</span>}{plan.kind === "addon" && <span className="rounded-full bg-[#FFF6DB] px-2 py-0.5 text-[10px] font-bold text-[#8A5A00]">ADD-ON PACK</span>}{plan.brandingUnlocked && <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2FF] px-2 py-0.5 text-[10px] font-bold text-[#4338CA]"><Palette size={10} />BRANDING</span>}</div>
                      <p className="mt-1 text-xs text-[#7A6A50]">{plan.duration} · {plan.days.toLocaleString("en-BD")} days · ID: <code>{plan.id}</code></p>
                      <p className="mt-1 truncate text-xs text-[#8A7A5F]">{plan.note}</p>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {featuresOrLegacy(plan.features).map((key) => (
                          <span key={key} className="rounded-md bg-[#F2E8D2] px-1.5 py-0.5 text-[10px] font-semibold text-[#6B5420]">{SUBSCRIPTION_FEATURE_META[key].label}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:justify-end">
                    <div className="min-w-[110px]"><div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase text-[#8A7A5F]"><CircleDollarSign size={12} /> Selling price</div><p className="text-xl font-extrabold text-[#DC2626]">{formatMoney(plan.price)}</p><p className="text-[11px] text-[#8A7A5F]">Regular {formatMoney(plan.regularPrice)}{discount ? ` · ${discount}% OFF` : ""}</p></div>
                    <div className="flex flex-wrap items-center gap-1">
                      <button type="button" aria-label={`Move ${plan.name} up`} title="Move up" disabled={saving || index === 0} onClick={() => void movePlan(plan, -1)} className="rounded-lg border border-[#D8C9A6] bg-white p-2 text-[#5A4A32] hover:bg-[#F6EEDB] disabled:opacity-30"><ArrowUp size={15} /></button>
                      <button type="button" aria-label={`Move ${plan.name} down`} title="Move down" disabled={saving || index === plans.length - 1} onClick={() => void movePlan(plan, 1)} className="rounded-lg border border-[#D8C9A6] bg-white p-2 text-[#5A4A32] hover:bg-[#F6EEDB] disabled:opacity-30"><ArrowDown size={15} /></button>
                      <button type="button" disabled={saving} onClick={() => editPlan(plan)} className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8C9A6] bg-white px-3 py-2 text-xs font-semibold text-[#5A4A32] hover:bg-[#F6EEDB]"><Edit3 size={13} />Edit</button>
                      <button type="button" disabled={saving || (plan.active && activeCount <= 1)} onClick={() => void togglePlan(plan)} className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${plan.active ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100" : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"}`}><Check size={13} />{plan.active ? "Pause" : "Activate"}</button>
                      <button type="button" disabled={saving || (plan.active && activeCount <= 1)} onClick={() => void removePlan(plan)} title="Remove plan" className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-700 hover:bg-rose-100 disabled:opacity-30"><Trash2 size={14} /></button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
      {!loading && plans.length > 0 && (
        <section className={`${PANEL} overflow-hidden`}>
          <div className="border-b border-[#E3D6B8] px-5 py-4 sm:px-6">
            <h2 className="text-base font-bold text-[#3B2F1E]">Access matrix</h2>
            <p className="mt-1 text-xs text-[#8A7A5F]">See at a glance what each plan unlocks. Click a cell to switch it on or off — it saves immediately and affects new orders only.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E8DFCC] text-xs text-[#7A6A50]">
                  <th className="px-5 py-3 font-semibold sm:px-6">Feature</th>
                  {[...plans].sort((a, b) => a.sortOrder - b.sortOrder).map((plan) => (
                    <th key={plan.id} className={`px-3 py-3 text-center font-semibold ${!plan.active ? "opacity-60" : ""}`}>
                      <span className="block text-[#3B2F1E]">{plan.name}</span>
                      <span className="block text-[10px] font-medium text-[#8A7A5F]">{formatMoney(plan.price)}{!plan.active ? " · paused" : ""}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFCC]">
                {([...SUBSCRIPTION_FEATURE_KEYS, "branding"] as Array<SubscriptionFeature | "branding">).map((row) => (
                  <tr key={row}>
                    <td className="px-5 py-2.5 sm:px-6">
                      <span className="block font-semibold text-[#3B2F1E]">{row === "branding" ? "Branding Unlock" : SUBSCRIPTION_FEATURE_META[row].label}</span>
                      <span className="block text-[11px] text-[#8A7A5F]">{row === "branding" ? "ব্র্যান্ডিং আনলক" : SUBSCRIPTION_FEATURE_META[row].labelBn}</span>
                    </td>
                    {[...plans].sort((a, b) => a.sortOrder - b.sortOrder).map((plan) => {
                      const on = row === "branding" ? plan.brandingUnlocked === true : featuresOrLegacy(plan.features).includes(row);
                      return (
                        <td key={plan.id} className="px-3 py-2.5 text-center">
                          <button type="button" disabled={saving} onClick={() => void toggleMatrixCell(plan, row)} aria-label={`${plan.name}: ${row === "branding" ? "Branding Unlock" : SUBSCRIPTION_FEATURE_META[row].label} ${on ? "on" : "off"}`} aria-pressed={on} className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition disabled:opacity-50 ${on ? "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "border-[#E3D6B8] bg-white text-[#C9B994] hover:bg-[#F6EEDB]"}`}>
                            {on ? <Check size={16} /> : <X size={14} />}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <p className="flex items-start gap-2 px-1 text-xs leading-5 text-[#806F53]"><BadgePercent size={15} className="mt-0.5 shrink-0" />Discount is calculated automatically as (regular price − selling price) ÷ regular price. Existing payment records keep their original amount and plan duration even after edits or removal.</p>
    </div>
  );
}
