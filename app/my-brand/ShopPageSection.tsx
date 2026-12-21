"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Copy, ExternalLink, Eye, Globe, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { getClientAuthHeaders } from "@/lib/clientAuth";
import ShopQrSection from "./ShopQrSection";
import ShopPreviewModal from "./ShopPreviewModal";
import { buildShopViewProps } from "@/app/_lib/shopViewProps";
import { SHOP_SERVICE_GROUPS } from "@/app/_lib/shopServiceCatalog";
import {
  EMPTY_SHOP,
  SHOP_ABOUT_MAX,
  SHOP_COLOR_CHOICES,
  SHOP_DAY_NAMES,
  SHOP_DAY_ORDER,
  SHOP_THEMES,
  SHOP_HOURS_MAX,
  SHOP_SERVICES_MAX,
  SHOP_SERVICE_NAME_MAX,
  SHOP_SERVICE_PRICE_MAX,
  SHOP_SLUG_MAX,
  normalizeShop,
  shopPath,
  shopTimingText,
  validateShopInput,
  type ShopService,
  type ShopSettings,
} from "@/app/_lib/userBrandShop";

type Props = {
  isBn: boolean;
  /** Branding Unlock is running; when false the form is read-only. */
  unlocked: boolean;
  /** Saved brand values, used for the printable QR stand. */
  brandName?: string;
  logoUrl?: string;
  accent?: string;
  /** Saved brand values and the footer credit switch, used by the preview. */
  brand?: Record<string, unknown>;
  onToast: (toast: { type: "success" | "error"; message: string }) => void;
};

const TX = {
  title: ["আপনার দোকানের পাবলিক পেজ", "Your public shop page"],
  hint: [
    "একটি লিংক পাবেন, যেটা কাস্টমারকে পাঠানো যাবে। লগইন ছাড়াই যে কেউ দেখতে পারবে। এখানে যা লিখবেন আর উপরে যে নাম, লোগো, ফোন ও ঠিকানা সেভ করেছেন, শুধু সেগুলোই দেখা যাবে।",
    "You get a link to send to customers. Anyone can open it without logging in. Only what you write here, plus the name, logo, phone and address saved above, will be shown.",
  ],
  enable: ["পাবলিক পেজ চালু", "Public page is on"],
  disabled: ["বন্ধ থাকলে লিংক খুললে কিছু দেখাবে না।", "While off, the link shows nothing."],
  slug: ["পেজের লিংক", "Page link"],
  slugHint: ["ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও হাইফেন (-)। যেমন: rahim-digital", "Lowercase letters, numbers and hyphens. Example: rahim-digital"],
  about: ["আমাদের সম্পর্কে (ঐচ্ছিক)", "About us (optional)"],
  hours: ["অথবা নিজের মতো লিখুন (উপরে সময় বাছলে এটি দেখাবে না)", "Or write your own (hidden when times are picked above)"],
  openTime: ["খোলার সময়", "Opens at"],
  closeTime: ["বন্ধের সময়", "Closes at"],
  nightHint: ["রাতের দোকান হলে খোলার ঘরে রাতের সময় আর বন্ধের ঘরে সকালের সময় দিন। ২৪ ঘণ্টা খোলা হলে দুই ঘরে একই সময় দিন।", "For a night shop, put the evening time in \"Opens at\" and the morning time in \"Closes at\". For 24 hours, enter the same time in both."],
  offDays: ["কোন দিন দোকান বন্ধ থাকে?", "Which days are you closed?"],
  shownAs: ["পেজে দেখাবে:", "The page will show:"],
  hoursPh: ["যেমন: শনি–বৃহস্পতি, সকাল ১০টা–রাত ৮টা", "e.g. Sat–Thu, 10am–8pm"],
  services: ["সার্ভিস ও দাম", "Services and prices"],
  servicesHint: ["দাম ফাঁকা রাখলে শুধু সার্ভিসের নাম দেখাবে। যেমন \"৫০ টাকা\" বা \"আলোচনা সাপেক্ষে\"।", "Leave the price empty to show only the name. e.g. \"৳50\" or \"Ask us\"."],
  serviceName: ["সার্ভিসের নাম", "Service name"],
  servicePrice: ["দাম", "Price"],
  add: ["সার্ভিস যোগ করুন", "Add a service"],
  quick: ["প্রচলিত সার্ভিস থেকে বেছে নিন (চাপলে যোগ হবে, আবার চাপলে সরে যাবে)", "Pick from common services (tap to add, tap again to remove)"],
  remove: ["মুছুন", "Remove"],
  save: ["পাবলিক পেজ সেভ করুন", "Save public page"],
  saving: ["সেভ হচ্ছে…", "Saving…"],
  saved: ["সব তথ্য সেভ আছে", "Everything is saved"],
  open: ["পেজটি দেখুন", "View page"],
  preview: ["প্রিভিউ দেখুন", "Preview"],
  theme: ["পেজের থিম", "Page theme"],
  color: ["রঙিন", "Colourful"],
  light: ["হালকা", "Light"],
  dark: ["গাঢ়", "Dark"],
  pageColor: ["পেজের রঙ", "Page colour"],
  brandColor: ["ব্র্যান্ডের রঙ", "Brand colour"],
  customColor: ["নিজের পছন্দের রঙ", "Custom colour"],
  copy: ["লিংক কপি", "Copy link"],
  copied: ["কপি হয়েছে", "Copied"],
  needName: ["পাবলিক পেজ চালু করার আগে উপরে ব্র্যান্ডের নাম সেভ করুন।", "Save your brand name above before turning the page on."],
  locked: ["Branding Unlock প্যাকেজ চালু থাকলে এটি ব্যবহার করা যাবে।", "Available while the Branding Unlock package is active."],
  loadFail: ["পাবলিক পেজের তথ্য লোড করা যায়নি।", "Could not load the public page settings."],
  saveFail: ["পাবলিক পেজ সেভ করা যায়নি। আবার চেষ্টা করুন।", "Could not save the public page. Please try again."],
  slugChangeWarn: ["লিংক বদলালে আগে ছাপানো QR কাজ করবে না, নতুন QR ছাপাতে হবে। পুরনো লিংকটি আপনার নামেই সংরক্ষিত থাকবে।", "If you change the link, QR codes you printed earlier will stop working, so print a new one. The old link stays reserved for you."],
  savedOk: ["পাবলিক পেজ সেভ হয়েছে।", "Public page saved."],
} as const;

type Key = keyof typeof TX;
type Errors = Partial<Record<"slug" | "about" | "hours" | "services", string>>;

const same = (a: ShopSettings, b: ShopSettings) => JSON.stringify(a) === JSON.stringify(b);
const inputClass =
  "mt-1 w-full rounded-lg border border-[color:var(--t-line-2)] bg-white px-3 py-2 text-[14px] text-[color:var(--t-ink)] outline-none transition focus:border-[color:var(--t-accent)] disabled:opacity-60";

export default function ShopPageSection({ isBn, unlocked, brandName = "", logoUrl = "", accent = "", brand, onToast }: Props) {
  const tt = useCallback((key: Key) => TX[key][isBn ? 0 : 1] as string, [isBn]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [saved, setSaved] = useState<ShopSettings>(EMPTY_SHOP);
  const [draft, setDraft] = useState<ShopSettings>(EMPTY_SHOP);
  const [hasBrandName, setHasBrandName] = useState(true);
  const [disabledByAdmin, setDisabledByAdmin] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const closePreview = useCallback(() => setPreviewing(false), []);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/user/brand/shop", { credentials: "include", cache: "no-store", headers: getClientAuthHeaders() });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success) throw new Error("load");
      setSaved(data.shop as ShopSettings);
      setDraft(data.shop as ShopSettings);
      setHasBrandName(data.hasBrandName !== false);
      setDisabledByAdmin(data.disabledByAdmin === true);
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const dirty = !same(draft, saved);
  const locked = !unlocked || saving;
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const publicUrl = useMemo(() => (saved.slug ? `${origin}${shopPath(saved.slug)}` : ""), [origin, saved.slug]);

  const patch = (next: Partial<ShopSettings>) => {
    setDraft((current) => ({ ...current, ...next }));
    setErrors({});
  };
  const patchService = (index: number, next: Partial<ShopService>) =>
    patch({ services: draft.services.map((item, i) => (i === index ? { ...item, ...next } : item)) });

  const toggleService = (name: string) => {
    if (draft.services.some((item) => item.name === name)) {
      patch({ services: draft.services.filter((item) => item.name !== name) });
      return;
    }
    // Blank rows are dropped so they do not use up the limit.
    const filled = draft.services.filter((item) => item.name.trim() || item.price.trim());
    if (filled.length < SHOP_SERVICES_MAX) patch({ services: [...filled, { name, price: "" }] });
  };

  const save = async () => {
    if (saving) return;
    const check = validateShopInput(draft);
    if (!check.ok) {
      setErrors(check.errors);
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/user/brand/shop", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...getClientAuthHeaders() },
        body: JSON.stringify(check.values),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success) {
        if (data?.errors) setErrors(data.errors as Errors);
        onToast({ type: "error", message: data?.message || tt("saveFail") });
        return;
      }
      setSaved(data.shop as ShopSettings);
      setDraft(data.shop as ShopSettings);
      setErrors({});
      onToast({ type: "success", message: data.message || tt("savedOk") });
    } catch {
      onToast({ type: "error", message: tt("saveFail") });
    } finally {
      setSaving(false);
    }
  };

  const copy = async () => {
    if (!publicUrl) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable: the link is still shown on screen */
    }
  };

  return (
    <section className="min-w-0 rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-4 shadow-sm sm:p-6">
      <div className="mb-4 border-b border-[color:var(--t-line)] pb-4">
        <h2 className="flex items-center gap-2 text-lg font-bold text-[color:var(--t-ink)]">
          <Globe size={19} className="text-[color:var(--t-accent)]" />
          {tt("title")}
        </h2>
        <p className="mt-1 max-w-3xl text-[13.5px] leading-6 text-[color:var(--t-muted)]">{tt("hint")}</p>
        {!unlocked ? <p className="mt-2 text-[13px] font-semibold text-[color:var(--t-accent)]">{tt("locked")}</p> : null}
        {disabledByAdmin ? (
          <p className="mt-2 text-[13px] font-semibold text-[color:var(--t-accent)]">
            {isBn ? "অ্যাডমিন এই পাবলিক পেজটি বন্ধ রেখেছেন, তাই এটি এখন কারও কাছে খুলবে না। আবার চালু করতে সাপোর্টে যোগাযোগ করুন।" : "An administrator has disabled this public page, so it does not open for anyone. Contact support to have it allowed again."}
          </p>
        ) : null}
      </div>

      {state === "loading" ? (
        <div className="flex items-center gap-2 py-6 text-[13.5px] text-[color:var(--t-muted)]"><Loader2 size={16} className="animate-spin" /></div>
      ) : state === "error" ? (
        <div className="py-4 text-[13.5px] text-[color:var(--t-muted)]">
          {tt("loadFail")}{" "}
          <button type="button" onClick={() => { setState("loading"); void load(); }} className="font-bold text-[color:var(--t-accent)] underline">↻</button>
        </div>
      ) : (
        <div className="space-y-5">
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[color:var(--t-nav-active)] bg-white/75 p-3.5">
            <span>
              <span className="block text-[14px] font-bold text-[color:var(--t-ink)]">{tt("enable")}</span>
              <span className="block text-[12.5px] text-[color:var(--t-muted)]">{tt("disabled")}</span>
            </span>
            <input
              type="checkbox"
              checked={draft.enabled}
              disabled={locked}
              onChange={(event) => patch({ enabled: event.target.checked })}
              className="h-5 w-5 accent-[color:var(--t-accent)]"
            />
          </label>
          {draft.enabled && !hasBrandName ? <p className="text-[13px] font-semibold text-[color:var(--t-accent)]">{tt("needName")}</p> : null}

          <div>
            <label className="text-[12.5px] font-semibold text-[color:var(--t-ink-3)]">{tt("slug")}</label>
            <div className="mt-1 flex items-stretch overflow-hidden rounded-lg border border-[color:var(--t-line-2)] bg-white focus-within:border-[color:var(--t-accent)]">
              <span className="flex items-center bg-black/5 px-2.5 text-[13px] text-[color:var(--t-muted)]" dir="ltr">{origin ? origin.replace(/^https?:\/\//, "") : ""}/dokan/</span>
              <input
                type="text"
                dir="ltr"
                value={draft.slug}
                maxLength={SHOP_SLUG_MAX}
                disabled={locked}
                placeholder="rahim-digital"
                onChange={(event) => patch({ slug: event.target.value.toLowerCase().replace(/\s+/g, "-") })}
                className="min-w-0 flex-1 bg-transparent px-2.5 py-2 text-[14px] text-[color:var(--t-ink)] outline-none disabled:opacity-60"
              />
            </div>
            <p className="mt-1 text-[12px] text-[color:var(--t-muted)]">{tt("slugHint")}</p>
            {errors.slug ? <p className="mt-1 text-[12.5px] font-semibold text-red-600">{errors.slug}</p> : null}
            {saved.slug && draft.slug !== saved.slug ? <p className="mt-1 text-[12.5px] font-semibold text-amber-700">{tt("slugChangeWarn")}</p> : null}
          </div>

          <div>
            <label className="text-[12.5px] font-semibold text-[color:var(--t-ink-3)]">{tt("about")}</label>
            <textarea
              rows={3}
              value={draft.about}
              maxLength={SHOP_ABOUT_MAX}
              disabled={locked}
              onChange={(event) => patch({ about: event.target.value })}
              className={inputClass}
            />
            {errors.about ? <p className="mt-1 text-[12.5px] font-semibold text-red-600">{errors.about}</p> : null}
          </div>

          <div>
            <div className="grid grid-cols-2 gap-3">
              {(["openTime", "closeTime"] as const).map((key) => (
                <label key={key} className="text-[12.5px] font-semibold text-[color:var(--t-ink-3)]">
                  {tt(key)}
                  <input type="time" value={draft[key]} disabled={locked} onChange={(event) => patch({ [key]: event.target.value })} className={inputClass} />
                </label>
              ))}
            </div>
            <p className="mt-1 text-[12px] text-[color:var(--t-muted)]">{tt("nightHint")}</p>
            <p className="mt-3 text-[12.5px] font-semibold text-[color:var(--t-ink-3)]">{tt("offDays")}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {SHOP_DAY_ORDER.map((day) => {
                const on = draft.offDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={on}
                    disabled={locked || (!on && draft.offDays.length >= 6)}
                    onClick={() => patch({ offDays: SHOP_DAY_ORDER.filter((d) => (d === day ? !on : draft.offDays.includes(d))) })}
                    className={`rounded-full border px-3 py-1 text-[12.5px] font-semibold transition disabled:opacity-50 ${on ? "border-[color:var(--t-accent)] bg-[color:var(--t-accent)] text-white" : "border-[color:var(--t-line-2)] bg-white text-[color:var(--t-ink-2)]"}`}
                  >
                    {SHOP_DAY_NAMES[day]}
                  </button>
                );
              })}
            </div>
            {(draft.openTime && draft.closeTime) || draft.offDays.length ? (
              <p className="mt-2 text-[12.5px] text-[color:var(--t-muted)]">
                {tt("shownAs")} <b>{[shopTimingText(draft).hours, shopTimingText(draft).off].filter(Boolean).join(" · ")}</b>
              </p>
            ) : null}
          </div>

          <div>
            <label className="text-[12.5px] font-semibold text-[color:var(--t-ink-3)]">{tt("hours")}</label>
            <input
              type="text"
              value={draft.hours}
              maxLength={SHOP_HOURS_MAX}
              disabled={locked}
              placeholder={tt("hoursPh")}
              onChange={(event) => patch({ hours: event.target.value })}
              className={inputClass}
            />
            {errors.hours ? <p className="mt-1 text-[12.5px] font-semibold text-red-600">{errors.hours}</p> : null}
          </div>

          <div>
            <p className="text-[13.5px] font-bold text-[color:var(--t-ink)]">{tt("services")}</p>
            <p className="text-[12px] text-[color:var(--t-muted)]">{tt("servicesHint")}</p>
            <details className="mt-2 rounded-lg border border-[color:var(--t-line-2)] bg-white p-3">
              <summary className="cursor-pointer text-[13px] font-bold text-[color:var(--t-ink-2)]">{tt("quick")}</summary>
              {SHOP_SERVICE_GROUPS.map((group) => (
                <div key={group.title} className="mt-3">
                  <p className="text-[12px] font-semibold text-[color:var(--t-muted)]">{group.title}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {group.items.map((name) => {
                      const on = draft.services.some((item) => item.name === name);
                      return (
                        <button
                          key={name}
                          type="button"
                          aria-pressed={on}
                          disabled={locked || (!on && draft.services.filter((item) => item.name.trim()).length >= SHOP_SERVICES_MAX)}
                          onClick={() => toggleService(name)}
                          className={`rounded-full border px-3 py-1 text-[12.5px] font-semibold transition disabled:opacity-50 ${on ? "border-[color:var(--t-accent)] bg-[color:var(--t-accent)] text-white" : "border-[color:var(--t-line-2)] text-[color:var(--t-ink-2)]"}`}
                        >
                          {name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </details>
            <ul className="mt-2 space-y-2">
              {draft.services.map((service, index) => (
                <li key={index} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={service.name}
                    maxLength={SHOP_SERVICE_NAME_MAX}
                    disabled={locked}
                    placeholder={tt("serviceName")}
                    onChange={(event) => patchService(index, { name: event.target.value })}
                    className={`${inputClass} !mt-0 flex-1`}
                  />
                  <input
                    type="text"
                    value={service.price}
                    maxLength={SHOP_SERVICE_PRICE_MAX}
                    disabled={locked}
                    placeholder={tt("servicePrice")}
                    onChange={(event) => patchService(index, { price: event.target.value })}
                    className={`${inputClass} !mt-0 w-28 sm:w-36`}
                  />
                  <button
                    type="button"
                    disabled={locked}
                    aria-label={tt("remove")}
                    title={tt("remove")}
                    onClick={() => patch({ services: draft.services.filter((_, i) => i !== index) })}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[color:var(--t-line-2)] bg-white text-[color:var(--t-ink-2)] transition hover:border-red-500 hover:text-red-600 disabled:opacity-50"
                  >
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
            {errors.services ? <p className="mt-1 text-[12.5px] font-semibold text-red-600">{errors.services}</p> : null}
            <button
              type="button"
              disabled={locked || draft.services.length >= SHOP_SERVICES_MAX}
              onClick={() => patch({ services: [...draft.services, { name: "", price: "" }] })}
              className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[color:var(--t-line-2)] bg-white px-3 py-2 text-[12.5px] font-bold text-[color:var(--t-ink-2)] transition hover:border-[color:var(--t-accent)] hover:text-[color:var(--t-accent)] disabled:opacity-50"
            >
              <Plus size={14} />
              {tt("add")}
            </button>
          </div>

          <div>
            <p className="text-[13.5px] font-bold text-[color:var(--t-ink)]">{tt("theme")}</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {SHOP_THEMES.map((theme) => {
                const accentColor = draft.color || accent || "#2563eb";
                const top = theme === "color" ? accentColor : theme === "light" ? "#ffffff" : "#1a2338";
                return (
                  <button
                    key={theme}
                    type="button"
                    aria-pressed={draft.theme === theme}
                    disabled={locked}
                    onClick={() => patch({ theme })}
                    className={`rounded-xl border-2 bg-white p-2 text-[12.5px] font-bold text-[color:var(--t-ink-2)] disabled:opacity-50 ${draft.theme === theme ? "border-[color:var(--t-accent)]" : "border-[color:var(--t-line-2)]"}`}
                  >
                    <span className="block overflow-hidden rounded-lg border border-black/10" aria-hidden="true">
                      <span className="flex h-8 items-center px-2" style={{ background: top }}>
                        <span className="h-2 w-8 rounded-full" style={{ background: theme === "light" ? accentColor : "#ffffff" }} />
                      </span>
                      <span className="block h-5" style={{ background: theme === "dark" ? "#0f1420" : "#f3f6fb" }} />
                    </span>
                    <span className="mt-1.5 block">{tt(theme)}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-[12.5px] font-semibold text-[color:var(--t-ink-3)]">{tt("pageColor")}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={!draft.color}
                disabled={locked}
                onClick={() => patch({ color: "" })}
                className={`rounded-full border-2 bg-white px-3 py-1 text-[12.5px] font-bold text-[color:var(--t-ink-2)] disabled:opacity-50 ${!draft.color ? "border-[color:var(--t-accent)]" : "border-[color:var(--t-line-2)]"}`}
              >
                {tt("brandColor")}
              </button>
              {SHOP_COLOR_CHOICES.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={color}
                  aria-pressed={draft.color === color}
                  disabled={locked}
                  onClick={() => patch({ color })}
                  className={`h-8 w-8 rounded-full border border-black/10 disabled:opacity-50 ${draft.color === color ? "ring-2 ring-gray-900 ring-offset-2" : ""}`}
                  style={{ background: color }}
                />
              ))}
              <input
                type="color"
                value={draft.color || accent || "#2563eb"}
                disabled={locked}
                aria-label={tt("customColor")}
                title={tt("customColor")}
                onChange={(event) => patch({ color: event.target.value })}
                className="h-8 w-10 cursor-pointer rounded border border-[color:var(--t-line-2)] bg-white disabled:opacity-50"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[color:var(--t-line)] pt-4">
            <div className="flex flex-wrap items-center gap-2">
              {publicUrl && saved.enabled ? (
                <>
                  <a href={publicUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[color:var(--t-line-2)] bg-white px-3 py-2 text-[12.5px] font-bold text-[color:var(--t-ink-2)] transition hover:border-[color:var(--t-accent)] hover:text-[color:var(--t-accent)]">
                    <ExternalLink size={14} />
                    {tt("open")}
                  </a>
                  <button type="button" onClick={copy} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[color:var(--t-line-2)] bg-white px-3 py-2 text-[12.5px] font-bold text-[color:var(--t-ink-2)] transition hover:border-[color:var(--t-accent)] hover:text-[color:var(--t-accent)]">
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? tt("copied") : tt("copy")}
                  </button>
                </>
              ) : null}
              {!dirty ? <span className="text-[12.5px] text-[color:var(--t-muted)]">{tt("saved")}</span> : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewing(true)}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[color:var(--t-line-2)] bg-white px-4 py-2 text-[14px] font-bold text-[color:var(--t-ink-2)] transition hover:border-[color:var(--t-accent)] hover:text-[color:var(--t-accent)]"
            >
              <Eye size={16} />
              {tt("preview")}
            </button>
            <button
              type="button"
              onClick={save}
              disabled={!dirty || locked}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[color:var(--t-accent)] px-4 py-2 text-[14px] font-bold text-white transition hover:bg-[color:var(--t-accent-dark)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              {saving ? tt("saving") : tt("save")}
            </button>
            </div>
          </div>

          {previewing ? (
            <ShopPreviewModal
              isBn={isBn}
              onClose={closePreview}
              view={buildShopViewProps(
                { ...brand, brandName: brandName.trim() || (isBn ? "আপনার দোকানের নাম" : "Your shop name") },
                normalizeShop({ shopOpenTime: draft.openTime, shopCloseTime: draft.closeTime, shopOffDays: draft.offDays, shopTheme: draft.theme, shopColor: draft.color, shopAbout: draft.about, shopHours: draft.hours, shopServices: draft.services }),
              )}
            />
          ) : null}

          {publicUrl && saved.enabled ? (
            <ShopQrSection
              isBn={isBn}
              url={publicUrl}
              name={brandName.trim() || saved.slug}
              logoUrl={logoUrl}
              accent={accent}
              slug={saved.slug}
              onError={(message) => onToast({ type: "error", message })}
            />
          ) : null}

          {publicUrl && saved.enabled ? (
            <>
              <ShopQrSection
                isBn={isBn}
                variant="send"
                url={`${publicUrl}/send`}
                name={brandName.trim() || saved.slug}
                logoUrl={logoUrl}
                accent={accent}
                slug={saved.slug}
                onError={(message) => onToast({ type: "error", message })}
              />
              <a href="/shop-inbox" className="inline-flex min-h-10 items-center rounded-lg bg-[color:var(--t-accent)] px-4 py-2 text-[14px] font-bold text-white">
                {isBn ? "গ্রাহকের পাঠানো ফাইল দেখুন" : "Open received files"}
              </a>
            </>
          ) : null}
        </div>
      )}
    </section>
  );
}
