"use client";

import { useCallback, useEffect, useState } from "react";
import { FileText, Loader2, Save } from "lucide-react";
import { getClientAuthHeaders } from "@/lib/clientAuth";
import {
  DEFAULT_INVOICE_SETTINGS,
  INVOICE_PAYMENT_MAX,
  INVOICE_STYLES,
  INVOICE_TERMS_MAX,
  INVOICE_THANKS_MAX,
  validateInvoiceInput,
  type InvoiceSettings,
  type InvoiceStyle,
} from "@/app/_lib/userBrandInvoice";

type Props = {
  isBn: boolean;
  unlocked: boolean;
  /** Brand colour (#rrggbb) used to tint the little design previews. */
  accent: string;
  onToast: (toast: { type: "success" | "error"; message: string }) => void;
};

const TX = {
  title: ["ইনভয়েসের ডিজাইন", "Invoice design"],
  hint: [
    "কাস্টমার ইনভয়েস প্রিন্টে আপনার লোগো ও নামের সঙ্গে এই ডিজাইন, পেমেন্টের তথ্য, শর্ত আর ধন্যবাদের লাইন যাবে।",
    "Printed customer invoices will use this design, with your logo and name, plus your payment details, terms and thank-you line.",
  ],
  style: ["ডিজাইন বেছে নিন", "Choose a design"],
  classic: ["ক্লাসিক", "Classic"],
  modern: ["মডার্ন", "Modern"],
  minimal: ["মিনিমাল", "Minimal"],
  payment: ["পেমেন্টের তথ্য (ঐচ্ছিক)", "Payment details (optional)"],
  paymentPh: ["যেমন: বিকাশ (পার্সোনাল): ০১৭XXXXXXXX", "e.g. bKash (personal): 01XXXXXXXXX"],
  terms: ["শর্ত (ঐচ্ছিক)", "Terms (optional)"],
  termsPh: ["যেমন: সেবা দেওয়ার পর টাকা ফেরত হবে না।", "e.g. Fees are non-refundable once the service is done."],
  thanks: ["ধন্যবাদের লাইন (ঐচ্ছিক)", "Thank-you line (optional)"],
  thanksPh: ["যেমন: আমাদের সঙ্গে থাকার জন্য ধন্যবাদ!", "e.g. Thank you for your business!"],
  save: ["ইনভয়েসের ডিজাইন সেভ করুন", "Save invoice design"],
  saving: ["সেভ হচ্ছে…", "Saving…"],
  saved: ["সব তথ্য সেভ আছে", "Everything is saved"],
  locked: ["Branding Unlock প্যাকেজ চালু থাকলে এটি ব্যবহার করা যাবে।", "Available while the Branding Unlock package is active."],
  loadFail: ["ইনভয়েসের তথ্য লোড করা যায়নি।", "Could not load the invoice settings."],
  saveFail: ["ইনভয়েসের ডিজাইন সেভ করা যায়নি। আবার চেষ্টা করুন।", "Could not save the invoice design. Please try again."],
  savedOk: ["ইনভয়েসের ডিজাইন সেভ হয়েছে।", "Invoice design saved."],
} as const;

type Key = keyof typeof TX;
type Errors = Partial<Record<keyof InvoiceSettings, string>>;

const same = (a: InvoiceSettings, b: InvoiceSettings) => JSON.stringify(a) === JSON.stringify(b);
const inputClass =
  "mt-1 w-full rounded-lg border border-[color:var(--t-line-2)] bg-white px-3 py-2 text-[14px] text-[color:var(--t-ink)] outline-none transition focus:border-[color:var(--t-accent)] disabled:opacity-60";

/** A tiny sketch of each invoice design, so the choice is visual. */
function StyleSketch({ style, accent }: { style: InvoiceStyle; accent: string }) {
  const line = "#cbd5e1";
  return (
    <svg viewBox="0 0 90 64" className="h-16 w-full" aria-hidden="true">
      <rect x="0" y="0" width="90" height="64" rx="4" fill="#fff" stroke="#e2e8f0" />
      {style === "modern" ? <rect x="6" y="6" width="2.5" height="12" fill={accent} /> : null}
      <rect x={style === "modern" ? 12 : 6} y="7" width="26" height="4" rx="1" fill="#0f172a" opacity="0.8" />
      <rect x={style === "modern" ? 12 : 6} y="13" width="16" height="2.5" rx="1" fill={line} />
      <rect x="60" y="7" width="24" height="3" rx="1" fill={line} />
      {style === "classic" ? <rect x="6" y="24" width="78" height="6" fill="#f1f5f9" /> : null}
      {style === "modern" ? <rect x="6" y="24" width="78" height="6" fill={accent} opacity="0.15" /> : null}
      {style === "minimal" ? <rect x="6" y="29" width="78" height="1.5" fill={accent} /> : null}
      {[34, 40, 46].map((y) => (<rect key={y} x="6" y={y} width="78" height="1" fill={line} opacity="0.7" />))}
      <rect x="56" y="52" width="28" height="3.5" rx="1" fill={style === "classic" ? "#0f172a" : accent} opacity="0.85" />
    </svg>
  );
}

export default function InvoiceSettingsSection({ isBn, unlocked, accent, onToast }: Props) {
  const tt = useCallback((key: Key) => TX[key][isBn ? 0 : 1] as string, [isBn]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [saved, setSaved] = useState<InvoiceSettings>(DEFAULT_INVOICE_SETTINGS);
  const [draft, setDraft] = useState<InvoiceSettings>(DEFAULT_INVOICE_SETTINGS);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const color = /^#[0-9a-f]{6}$/i.test(accent) ? accent : "#dc2626";

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/user/brand/invoice", { credentials: "include", cache: "no-store", headers: getClientAuthHeaders() });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success) throw new Error("load");
      setSaved(data.invoice as InvoiceSettings);
      setDraft(data.invoice as InvoiceSettings);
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
  const patch = (next: Partial<InvoiceSettings>) => {
    setDraft((current) => ({ ...current, ...next }));
    setErrors({});
  };

  const save = async () => {
    if (saving) return;
    const check = validateInvoiceInput(draft);
    if (!check.ok) {
      setErrors(check.errors);
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/user/brand/invoice", {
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
      setSaved(data.invoice as InvoiceSettings);
      setDraft(data.invoice as InvoiceSettings);
      setErrors({});
      onToast({ type: "success", message: data.message || tt("savedOk") });
    } catch {
      onToast({ type: "error", message: tt("saveFail") });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="min-w-0 rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-4 shadow-sm sm:p-6">
      <div className="mb-4 border-b border-[color:var(--t-line)] pb-4">
        <h2 className="flex items-center gap-2 text-lg font-bold text-[color:var(--t-ink)]">
          <FileText size={19} className="text-[color:var(--t-accent)]" />
          {tt("title")}
        </h2>
        <p className="mt-1 max-w-3xl text-[13.5px] leading-6 text-[color:var(--t-muted)]">{tt("hint")}</p>
        {!unlocked ? <p className="mt-2 text-[13px] font-semibold text-[color:var(--t-accent)]">{tt("locked")}</p> : null}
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
          <fieldset disabled={locked}>
            <legend className="text-[12.5px] font-semibold text-[color:var(--t-ink-3)]">{tt("style")}</legend>
            <div className="mt-2 grid grid-cols-3 gap-2.5">
              {INVOICE_STYLES.map((style) => {
                const selected = draft.style === style;
                return (
                  <label
                    key={style}
                    className={`cursor-pointer rounded-xl border p-2 text-center transition ${selected ? "border-[color:var(--t-accent)] bg-white ring-2 ring-[color:var(--t-accent)]/30" : "border-[color:var(--t-line-2)] bg-white/70 hover:border-[color:var(--t-accent)]"} ${locked ? "opacity-60" : ""}`}
                  >
                    <input type="radio" name="invoice-style" value={style} checked={selected} onChange={() => patch({ style })} className="sr-only" />
                    <StyleSketch style={style} accent={color} />
                    <span className="mt-1 block text-[13px] font-bold text-[color:var(--t-ink)]">{tt(style)}</span>
                  </label>
                );
              })}
            </div>
            {errors.style ? <p className="mt-1 text-[12.5px] font-semibold text-red-600">{errors.style}</p> : null}
          </fieldset>

          <div>
            <label className="text-[12.5px] font-semibold text-[color:var(--t-ink-3)]">{tt("payment")}</label>
            <textarea rows={2} value={draft.paymentInfo} maxLength={INVOICE_PAYMENT_MAX} disabled={locked} placeholder={tt("paymentPh")} onChange={(event) => patch({ paymentInfo: event.target.value })} className={inputClass} />
            {errors.paymentInfo ? <p className="mt-1 text-[12.5px] font-semibold text-red-600">{errors.paymentInfo}</p> : null}
          </div>
          <div>
            <label className="text-[12.5px] font-semibold text-[color:var(--t-ink-3)]">{tt("terms")}</label>
            <textarea rows={2} value={draft.terms} maxLength={INVOICE_TERMS_MAX} disabled={locked} placeholder={tt("termsPh")} onChange={(event) => patch({ terms: event.target.value })} className={inputClass} />
            {errors.terms ? <p className="mt-1 text-[12.5px] font-semibold text-red-600">{errors.terms}</p> : null}
          </div>
          <div>
            <label className="text-[12.5px] font-semibold text-[color:var(--t-ink-3)]">{tt("thanks")}</label>
            <input type="text" value={draft.thanks} maxLength={INVOICE_THANKS_MAX} disabled={locked} placeholder={tt("thanksPh")} onChange={(event) => patch({ thanks: event.target.value })} className={inputClass} />
            {errors.thanks ? <p className="mt-1 text-[12.5px] font-semibold text-red-600">{errors.thanks}</p> : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[color:var(--t-line)] pt-4">
            <span className="text-[12.5px] text-[color:var(--t-muted)]">{!dirty ? tt("saved") : ""}</span>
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
      )}
    </section>
  );
}
