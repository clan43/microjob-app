"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Crown, RotateCcw, Save, Search } from "lucide-react";
import { getClientAuthHeaders } from "@/lib/clientAuth";
import { PRINT_MEDIA_CATEGORIES, PRINT_MEDIA_TEMPLATES, type PrintMediaTemplate } from "@/app/print-media/templateCatalog";
import {
  DEFAULT_PRINT_MEDIA_RULES,
  defaultIsPremium,
  isTemplatePremium,
  type PrintMediaOverride,
  type PrintMediaRules,
} from "@/app/_lib/printMediaAccess";

const PANEL = "rounded-2xl border border-[#E3D6B8] bg-[#FBF6E8] shadow-[0_10px_28px_-20px_rgba(59,47,30,0.45)]";
const BTN = "inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D8C9A6] bg-white px-3 text-xs font-semibold text-[#5A4A32] hover:bg-[#F6EEDB] disabled:opacity-50";

function cloneRules(rules: PrintMediaRules): PrintMediaRules {
  return { overrides: { ...rules.overrides }, premiumCategories: [...rules.premiumCategories] };
}

function sameRules(a: PrintMediaRules, b: PrintMediaRules) {
  const ak = Object.keys(a.overrides).sort();
  const bk = Object.keys(b.overrides).sort();
  if (ak.length !== bk.length || ak.some((key, i) => key !== bk[i] || a.overrides[key] !== b.overrides[key])) return false;
  const ac = [...a.premiumCategories].sort();
  const bc = [...b.premiumCategories].sort();
  return ac.length === bc.length && ac.every((value, i) => value === bc[i]);
}

export default function PrintMediaAccessPanel() {
  const [saved, setSaved] = useState<PrintMediaRules>(cloneRules(DEFAULT_PRINT_MEDIA_RULES));
  const [draft, setDraft] = useState<PrintMediaRules>(cloneRules(DEFAULT_PRINT_MEDIA_RULES));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [status, setStatus] = useState<"All" | "Free" | "Premium">("All");
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/print-media", { credentials: "include", cache: "no-store", headers: getClientAuthHeaders() });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data?.success !== true) throw new Error(data?.message || "Print Media settings could not be loaded.");
      setSaved(cloneRules(data.rules));
      setDraft(cloneRules(data.rules));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Print Media settings could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const dirty = !sameRules(saved, draft);
  const premiumOf = useCallback((template: PrintMediaTemplate) => isTemplatePremium(template, draft), [draft]);

  const totals = useMemo(() => {
    const premium = PRINT_MEDIA_TEMPLATES.filter(premiumOf).length;
    return { premium, free: PRINT_MEDIA_TEMPLATES.length - premium };
  }, [premiumOf]);

  const categoryRows = useMemo(
    () => PRINT_MEDIA_CATEGORIES.map((item) => {
      const list = PRINT_MEDIA_TEMPLATES.filter((template) => template.category === item.name);
      return { ...item, total: list.length, premium: list.filter(premiumOf).length };
    }),
    [premiumOf],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return PRINT_MEDIA_TEMPLATES.filter((template) => {
      if (category !== "All" && template.category !== category) return false;
      const premium = premiumOf(template);
      if (status === "Free" && premium) return false;
      if (status === "Premium" && !premium) return false;
      if (!q) return true;
      return `${template.title} ${template.englishTitle} ${template.categoryLabel} ${template.id}`.toLocaleLowerCase().includes(q);
    });
  }, [category, premiumOf, query, status]);

  /** Sets one template to free/premium. If that equals its default, the override is removed. */
  const setTemplates = (ids: number[], value: PrintMediaOverride | "default") => {
    setNotice("");
    setDraft((current) => {
      const next = cloneRules(current);
      for (const id of ids) {
        const template = PRINT_MEDIA_TEMPLATES.find((item) => item.id === id);
        if (!template) continue;
        if (value === "default") { delete next.overrides[String(id)]; continue; }
        const wantPremium = value === "premium";
        if (defaultIsPremium(template, next) === wantPremium) delete next.overrides[String(id)];
        else next.overrides[String(id)] = value;
      }
      return next;
    });
  };

  const setCategoryDefault = (name: string, premium: boolean) => {
    setNotice("");
    setDraft((current) => {
      const next = cloneRules(current);
      const has = next.premiumCategories.includes(name);
      if (premium && !has) next.premiumCategories.push(name);
      if (!premium && has) next.premiumCategories = next.premiumCategories.filter((item) => item !== name);
      // Overrides that now equal the new default are redundant; drop them.
      for (const template of PRINT_MEDIA_TEMPLATES.filter((item) => item.category === name)) {
        const override = next.overrides[String(template.id)];
        if (override && (override === "premium") === defaultIsPremium(template, next)) delete next.overrides[String(template.id)];
      }
      return next;
    });
  };

  const setWholeCategory = (name: string, value: PrintMediaOverride) => {
    setTemplates(PRINT_MEDIA_TEMPLATES.filter((template) => template.category === name).map((template) => template.id), value);
  };

  const toggleSelect = (id: number) => setSelected((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const allVisibleSelected = visible.length > 0 && visible.every((template) => selected.has(template.id));

  const save = async () => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/print-media", {
        method: "PUT", credentials: "include", cache: "no-store",
        headers: { "Content-Type": "application/json", ...getClientAuthHeaders() },
        body: JSON.stringify(draft),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data?.success !== true) throw new Error(data?.message || "Changes could not be saved.");
      setSaved(cloneRules(data.rules));
      setDraft(cloneRules(data.rules));
      setNotice("সেভ হয়েছে। ইউজাররা পেজ রিফ্রেশ করলে নতুন সেটিং দেখবেন।");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Changes could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className={`${PANEL} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3D6B8] px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-bold text-[#3B2F1E]">Print Media · Free / Premium</h2>
            <p className="mt-1 text-sm text-[#7A6A50]">কোন টেমপ্লেট ফ্রি আর কোনটা প্রিমিয়াম সেটা এখানে ঠিক করুন। প্রিমিয়াম টেমপ্লেট শুধু "Print Media Premium" টিক থাকা প্ল্যানের ক্রেতারা খুলতে পারবেন।</p>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className="rounded-full border border-[#C7EBD8] bg-[#ECFDF3] px-3 py-1.5 text-[#087443]">ফ্রি {totals.free}</span>
            <span className="rounded-full border border-[#F2D58A] bg-[#FFF6DB] px-3 py-1.5 text-[#8A5A00]">প্রিমিয়াম {totals.premium}</span>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <h3 className="text-sm font-bold text-[#3B2F1E]">ক্যাটাগরি অনুযায়ী</h3>
          <p className="mt-0.5 text-xs text-[#8A7A5F]">"ডিফল্ট প্রিমিয়াম" চালু থাকলে ওই ক্যাটাগরিতে ভবিষ্যতে যোগ করা নতুন টেমপ্লেটও নিজে থেকে প্রিমিয়াম হবে।</p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E8DFCC] text-xs text-[#7A6A50]">
                  <th className="py-2 pr-3 font-semibold">ক্যাটাগরি</th>
                  <th className="px-3 py-2 font-semibold">প্রিমিয়াম / মোট</th>
                  <th className="px-3 py-2 font-semibold">ডিফল্ট প্রিমিয়াম</th>
                  <th className="py-2 pl-3 font-semibold">সবগুলো একসাথে</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFCC]">
                {categoryRows.map((row) => {
                  const isDefaultPremium = draft.premiumCategories.includes(row.name);
                  return (
                    <tr key={row.name}>
                      <td className="py-2 pr-3"><span className="block font-semibold text-[#3B2F1E]">{row.label}</span><span className="block text-[11px] text-[#8A7A5F]">{row.name}</span></td>
                      <td className="px-3 py-2 font-semibold text-[#5A4A32]">{row.premium} / {row.total}</td>
                      <td className="px-3 py-2">
                        <button type="button" role="switch" aria-checked={isDefaultPremium} aria-label={`${row.label} ডিফল্ট প্রিমিয়াম`} onClick={() => setCategoryDefault(row.name, !isDefaultPremium)} className={`relative h-6 w-11 rounded-full transition ${isDefaultPremium ? "bg-[#E8851A]" : "bg-[#CBBF9F]"}`}>
                          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${isDefaultPremium ? "left-[22px]" : "left-0.5"}`} />
                        </button>
                      </td>
                      <td className="py-2 pl-3">
                        <div className="flex flex-wrap gap-1.5">
                          <button type="button" className={BTN} onClick={() => setWholeCategory(row.name, "free")}>সব ফ্রি</button>
                          <button type="button" className={BTN} onClick={() => setWholeCategory(row.name, "premium")}><Crown size={12} className="text-[#E8851A]" />সব প্রিমিয়াম</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice}</div>}

      <section className={`${PANEL} overflow-hidden`}>
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E3D6B8] px-5 py-4 sm:px-6">
          <div className="relative min-w-[200px] flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#A8987A]" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="টেমপ্লেটের নাম বা নম্বর খুঁজুন…" className="h-9 w-full rounded-lg border border-[#D8C9A6] bg-[#FFFDF6] pl-9 pr-3 text-sm text-[#3B2F1E] outline-none focus:border-[#DC2626]" />
          </div>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-9 rounded-lg border border-[#D8C9A6] bg-[#FFFDF6] px-2 text-sm text-[#3B2F1E]">
            <option value="All">সব ক্যাটাগরি</option>
            {PRINT_MEDIA_CATEGORIES.map((item) => <option key={item.name} value={item.name}>{item.label}</option>)}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="h-9 rounded-lg border border-[#D8C9A6] bg-[#FFFDF6] px-2 text-sm text-[#3B2F1E]">
            <option value="All">ফ্রি + প্রিমিয়াম</option>
            <option value="Free">শুধু ফ্রি</option>
            <option value="Premium">শুধু প্রিমিয়াম</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-[#E8DFCC] bg-[#F6EEDB]/60 px-5 py-3 sm:px-6">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#5A4A32]">
            <input type="checkbox" className="h-4 w-4 accent-[#DC2626]" checked={allVisibleSelected} onChange={() => setSelected(allVisibleSelected ? new Set() : new Set(visible.map((template) => template.id)))} />
            দেখানো {visible.length}টি সব সিলেক্ট
          </label>
          <span className="text-xs text-[#8A7A5F]">সিলেক্ট করা: {selected.size}</span>
          <div className="ml-auto flex flex-wrap gap-1.5">
            <button type="button" className={BTN} disabled={!selected.size} onClick={() => setTemplates([...selected], "free")}>সিলেক্টগুলো ফ্রি</button>
            <button type="button" className={BTN} disabled={!selected.size} onClick={() => setTemplates([...selected], "premium")}><Crown size={12} className="text-[#E8851A]" />সিলেক্টগুলো প্রিমিয়াম</button>
            <button type="button" className={BTN} disabled={!selected.size} onClick={() => setTemplates([...selected], "default")}><RotateCcw size={12} />ডিফল্টে ফেরান</button>
          </div>
        </div>

        {loading ? <div className="p-8 text-center text-sm text-[#8A7A5F]">লোড হচ্ছে…</div> : !visible.length ? <div className="p-8 text-center text-sm text-[#8A7A5F]">কোনো টেমপ্লেট পাওয়া যায়নি।</div> : (
          <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 sm:p-5 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
            {visible.map((template) => {
              const premium = premiumOf(template);
              const overridden = Boolean(draft.overrides[String(template.id)]);
              const isSelected = selected.has(template.id);
              return (
                <article key={template.id} className={`flex flex-col overflow-hidden rounded-xl border bg-white ${isSelected ? "border-[#DC2626] ring-2 ring-[#DC2626]/20" : "border-[#E3D6B8]"}`}>
                  <div className="relative flex aspect-[4/5] items-center justify-center bg-[#F1E8D3] p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={template.previewUrl} alt={template.title} loading="lazy" className="max-h-full max-w-full rounded-[2px] bg-white object-contain shadow" />
                    <label className="absolute left-2 top-2 flex h-6 w-6 cursor-pointer items-center justify-center rounded-md bg-white/95 shadow ring-1 ring-[#D8C9A6]">
                      <input type="checkbox" className="h-4 w-4 accent-[#DC2626]" checked={isSelected} onChange={() => toggleSelect(template.id)} aria-label={`${template.title} সিলেক্ট`} />
                    </label>
                    <span className="absolute right-2 top-2 rounded-full bg-[#2B2113]/85 px-1.5 py-0.5 text-[10px] font-bold text-[#FFF4D6]">#{template.id}</span>
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-2.5">
                    <div className="min-w-0">
                      <h4 className="line-clamp-1 text-[13px] font-bold text-[#3B2F1E]" title={template.title}>{template.title}</h4>
                      <p className="truncate text-[11px] text-[#8A7A5F]">{template.categoryLabel}</p>
                    </div>
                    <div className="mt-auto flex items-center justify-between gap-2">
                      <button type="button" role="switch" aria-checked={premium} aria-label={`${template.title}: ${premium ? "প্রিমিয়াম" : "ফ্রি"}`} onClick={() => setTemplates([template.id], premium ? "free" : "premium")} className={`relative h-6 w-11 shrink-0 rounded-full transition ${premium ? "bg-[#E8851A]" : "bg-[#CBBF9F]"}`}>
                        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${premium ? "left-[22px]" : "left-0.5"}`} />
                      </button>
                      <span className={`inline-flex items-center gap-1 text-[11px] font-bold ${premium ? "text-[#A06A00]" : "text-[#087443]"}`}>
                        {premium ? <Crown size={11} /> : <Check size={11} />}{premium ? "প্রিমিয়াম" : "ফ্রি"}{overridden ? "*" : ""}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        <p className="border-t border-[#E8DFCC] px-5 py-3 text-[11px] text-[#8A7A5F] sm:px-6">* তারকা চিহ্ন মানে এই টেমপ্লেটে আলাদাভাবে সুইচ বদলানো হয়েছে (ক্যাটাগরির ডিফল্ট থেকে ভিন্ন)।</p>
      </section>

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E3D6B8] bg-[#FBF6E8]/95 px-4 py-3 shadow-lg backdrop-blur">
        <span className={`text-sm font-semibold ${dirty ? "text-[#B45309]" : "text-[#7A6A50]"}`}>{dirty ? "সেভ না করা পরিবর্তন আছে" : "সব সেভ করা আছে"}</span>
        <div className="flex gap-2">
          <button type="button" className={BTN} disabled={!dirty || saving} onClick={() => { setDraft(cloneRules(saved)); setNotice(""); }}><RotateCcw size={13} />বাতিল</button>
          <button type="button" onClick={() => void save()} disabled={!dirty || saving || loading} className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#DC2626] px-4 text-sm font-semibold text-white shadow-sm hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-60"><Save size={14} />{saving ? "সেভ হচ্ছে…" : "সেভ করুন"}</button>
        </div>
      </div>
    </div>
  );
}
