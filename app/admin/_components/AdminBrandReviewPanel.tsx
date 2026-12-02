"use client";

import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, Check, Clock3, ImageOff, Loader2, RefreshCw, ShieldAlert, X } from "lucide-react";
import { getClientAuthHeaders } from "@/lib/clientAuth";

type BrandReviewLogRow = {
  id: string;
  user: { id: string; fullName: string; email: string };
  action: string;
  brandName: string;
  note: string;
  adminEmail: string;
  ipAddress: string;
  createdAt?: string | null;
};

type BrandReviewRow = {
  user: { id: string; fullName: string; email: string; phoneNumber: string };
  brandName: string;
  logoUrl: string;
  approvedBrandName: string;
  hasApprovedLogo: boolean;
  nameStatus: string;
  logoStatus: string;
  nameNote: string;
  logoNote: string;
  nameSubmittedAt?: string | null;
  logoSubmittedAt?: string | null;
  updatedAt?: string | null;
};

const actionLabel: Record<string, string> = {
  name_submitted: "নাম জমা",
  logo_uploaded: "লোগো আপলোড",
  name_approved: "নাম অনুমোদন",
  name_rejected: "নাম রিজেক্ট",
  logo_approved: "লোগো অনুমোদন",
  logo_rejected: "লোগো রিজেক্ট",
  brand_removed: "ব্র্যান্ড/লোগো মুছে ফেলা",
};

const statusLabel: Record<string, string> = {
  pending: "অপেক্ষমাণ",
  approved: "অনুমোদিত",
  rejected: "রিজেক্ট",
  not_submitted: "জমা হয়নি",
};

export default function AdminBrandReviewPanel() {
  const [rows, setRows] = useState<BrandReviewRow[]>([]);
  const [logRows, setLogRows] = useState<BrandReviewLogRow[]>([]);
  const [viewMode, setViewMode] = useState<"submissions" | "logs">("submissions");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [filter, setFilter] = useState("pending");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const query = viewMode === "logs" ? "view=logs" : `view=submissions&status=${filter}`;
      const response = await fetch(`/api/admin/brand-reviews?${query}`, {
        credentials: "include",
        cache: "no-store",
        headers: getClientAuthHeaders(),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.message || "ব্র্যান্ড রিভিউ লোড করা যায়নি।");
      if (viewMode === "logs") setLogRows(Array.isArray(data.logs) ? data.logs : []);
      else setRows(Array.isArray(data.brands) ? data.brands : []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "ব্র্যান্ড রিভিউ লোড করা যায়নি।");
    } finally {
      setLoading(false);
    }
  }, [filter, viewMode]);

  useEffect(() => { void load(); }, [load]);

  const review = async (row: BrandReviewRow, target: "name" | "logo" | "all", action: "approve" | "reject") => {
    const key = `${row.user.id}:${target}:${action}`;
    if (busy) return;
    if (action === "reject" && !note.trim()) {
      setError("রিজেক্ট করার কারণ আগে লিখুন।");
      return;
    }
    const label = target === "all" ? "নাম ও লোগো" : target === "name" ? "নাম" : "লোগো";
    if (!window.confirm(`${label} ${action === "approve" ? "অনুমোদন" : "রিজেক্ট"} করবেন?`)) return;
    setBusy(key);
    setError("");
    try {
      const response = await fetch(`/api/admin/brand-reviews/${encodeURIComponent(row.user.id)}`, {
        method: "PATCH",
        credentials: "include",
        cache: "no-store",
        headers: { ...getClientAuthHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ action, target, note }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.message || "রিভিউ সেভ করা যায়নি।");
      setNote("");
      await load();
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : "রিভিউ সেভ করা যায়নি।");
    } finally {
      setBusy("");
    }
  };

  const stamp = (value?: string | null) => value ? new Date(value).toLocaleString("bn-BD") : "—";

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E3D6B8] bg-[#FBF6E8] p-4 sm:p-5">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#3B2F1E]"><BadgeCheck size={20} /> ব্র্যান্ড রিভিউ</h2>
          <p className="mt-1 text-sm text-[#7A6A50]">ইউজারের ব্র্যান্ড নাম ও লোগো পরীক্ষা করে অনুমোদন বা রিজেক্ট করুন। অনুমোদনের আগে এগুলো লাইভ হবে না।</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#D8C9A8] bg-white p-1">
            <button type="button" onClick={() => setViewMode("submissions")} className={`rounded-lg px-3 py-2 text-xs font-bold ${viewMode === "submissions" ? "bg-[#3B2F1E] text-white" : "text-[#6F6048]"}`}>জমা পড়া ব্র্যান্ড</button>
            <button type="button" onClick={() => setViewMode("logs")} className={`rounded-lg px-3 py-2 text-xs font-bold ${viewMode === "logs" ? "bg-[#3B2F1E] text-white" : "text-[#6F6048]"}`}>Activity Log</button>
          </div>
          {viewMode === "submissions" ? (
            <select value={filter} onChange={(event) => setFilter(event.target.value)} className="rounded-xl border border-[#D8C9A8] bg-white px-3 py-2 text-sm font-semibold text-[#3B2F1E]">
              <option value="pending">অপেক্ষমাণ</option>
              <option value="rejected">রিজেক্ট করা</option>
              <option value="approved">অনুমোদিত</option>
              <option value="all">সব</option>
            </select>
          ) : null}
          <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-[#D8C9A8] bg-white px-3 py-2 text-sm font-bold text-[#3B2F1E] disabled:opacity-60">
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} /> রিফ্রেশ
          </button>
        </div>
      </div>

      {error ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">{error}</div> : null}
      {viewMode === "logs" ? (
        loading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#E3D6B8] bg-[#FBF6E8] p-10 text-sm font-semibold text-[#7A6A50]"><Loader2 size={18} className="animate-spin" /> লগ লোড হচ্ছে…</div>
        ) : logRows.length ? (
          <>
          <ul className="space-y-3 md:hidden">
            {logRows.map((item) => (
              <li key={item.id} className="min-w-0 rounded-2xl border border-[#E3D6B8] bg-[#FBF6E8] p-4 text-[#3B2F1E]">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <span className="text-xs font-bold">{actionLabel[item.action] || item.action}</span>
                  <span className="text-[11px] text-[#7A6A50]">{stamp(item.createdAt)}</span>
                </div>
                <div className="mt-2 break-words text-sm font-bold">{item.user.fullName || "নাম নেই"}</div>
                <div className="break-all text-xs text-[#7A6A50]">{item.user.email || item.user.id}</div>
                {item.brandName ? <div className="mt-2 break-words text-xs"><span className="text-[#7A6A50]">ব্র্যান্ড:</span> {item.brandName}</div> : null}
                {item.note ? <div className="mt-1 break-words text-xs"><span className="text-[#7A6A50]">নোট:</span> {item.note}</div> : null}
                <div className="mt-2 break-all text-[11px] text-[#7A6A50]">{item.adminEmail || "ইউজার অ্যাকশন"} · {item.ipAddress || "—"}</div>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto rounded-2xl border border-[#E3D6B8] bg-[#FBF6E8] md:block">
            <table className="min-w-full divide-y divide-[#E3D6B8] text-left text-sm">
              <thead className="bg-[#F3EBD8] text-xs font-bold text-[#6F6048]"><tr><th className="px-4 py-3">সময়</th><th className="px-4 py-3">ইউজার</th><th className="px-4 py-3">কাজ</th><th className="px-4 py-3">ব্র্যান্ড</th><th className="px-4 py-3">নোট / কারণ</th><th className="px-4 py-3">অ্যাডমিন / IP</th></tr></thead>
              <tbody className="divide-y divide-[#E3D6B8] text-[#3B2F1E]">
                {logRows.map((item) => <tr key={item.id}>
                  <td className="whitespace-nowrap px-4 py-3 text-xs">{stamp(item.createdAt)}</td>
                  <td className="px-4 py-3"><div className="font-bold">{item.user.fullName || "নাম নেই"}</div><div className="text-xs text-[#7A6A50]">{item.user.email || item.user.id}</div></td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs font-bold">{actionLabel[item.action] || item.action}</td>
                  <td className="px-4 py-3 text-xs">{item.brandName || "—"}</td>
                  <td className="max-w-[260px] px-4 py-3 text-xs">{item.note || "—"}</td>
                  <td className="px-4 py-3 text-xs"><div>{item.adminEmail || "ইউজার অ্যাকশন"}</div><div className="text-[#7A6A50]">{item.ipAddress || "—"}</div></td>
                </tr>)}
              </tbody>
            </table>
          </div>
          </>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#D8C9A8] bg-[#FBF6E8] p-10 text-center text-sm font-semibold text-[#7A6A50]">এখনো কোনো ব্র্যান্ড অ্যাক্টিভিটি লগ নেই।</div>
        )
      ) : (
        <>
      <div className="rounded-2xl border border-[#E3D6B8] bg-[#FBF6E8] p-4 sm:p-5">
        <label className="mb-2 block text-sm font-bold text-[#3B2F1E]">রিজেক্টের কারণ (রিজেক্ট বাটনে প্রয়োজন হবে)</label>
        <input value={note} onChange={(event) => setNote(event.target.value.slice(0, 300))} maxLength={300} placeholder="যেমন: নামটি ব্যাংকের সঙ্গে বিভ্রান্তি তৈরি করে" className="w-full rounded-xl border border-[#D8C9A8] bg-white px-3 py-2.5 text-sm text-[#3B2F1E] outline-none focus:border-[#DC2626]" />
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#E3D6B8] bg-[#FBF6E8] p-10 text-sm font-semibold text-[#7A6A50]"><Loader2 size={18} className="animate-spin" /> লোড হচ্ছে…</div>
      ) : rows.length ? (
        <div className="grid gap-4 xl:grid-cols-2">
          {rows.map((row) => (
            <article key={row.user.id} className="min-w-0 rounded-2xl border border-[#E3D6B8] bg-[#FBF6E8] p-4 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E3D6B8] pb-3">
                <div className="min-w-0">
                  <h3 className="truncate text-base font-extrabold text-[#3B2F1E]">{row.user.fullName || "নাম নেই"}</h3>
                  <p className="break-all text-xs text-[#7A6A50]">{row.user.email}</p>
                  <p className="mt-1 text-xs text-[#7A6A50]">{row.user.phoneNumber || "ফোন নেই"}</p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900"><Clock3 size={13} /> Review item</span>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_130px]">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-[#8C7653]">Brand name · {statusLabel[row.nameStatus] || row.nameStatus}</div>
                  <div className="mt-1 break-words text-lg font-extrabold text-[#3B2F1E]">{row.brandName || "নাম জমা হয়নি"}</div>
                  {row.approvedBrandName ? <p className="mt-1 text-xs text-emerald-800">আগের অনুমোদিত নাম: {row.approvedBrandName}</p> : null}
                  {row.nameNote ? <p className="mt-1 text-xs text-red-700">কারণ: {row.nameNote}</p> : null}
                  {row.nameStatus === "pending" ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" disabled={!!busy} onClick={() => void review(row, "name", "approve")} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"><Check size={14} /> অনুমোদন</button>
                      <button type="button" disabled={!!busy} onClick={() => void review(row, "name", "reject")} className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"><X size={14} /> রিজেক্ট</button>
                    </div>
                  ) : null}
                  <p className="mt-2 text-[11px] text-[#8C7653]">জমা: {stamp(row.nameSubmittedAt)}</p>
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-[#8C7653]">Logo · {statusLabel[row.logoStatus] || row.logoStatus}</div>
                  <div className="mt-2 flex h-24 items-center justify-center overflow-hidden rounded-xl border border-[#E3D6B8] bg-white p-2">
                    {row.logoUrl ? <img src={row.logoUrl} alt="Submitted brand logo" className="max-h-full max-w-full object-contain" /> : <ImageOff size={24} className="text-[#B8A57C]" />}
                  </div>
                  {row.logoNote ? <p className="mt-1 text-xs text-red-700">কারণ: {row.logoNote}</p> : null}
                  {row.logoStatus === "pending" ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button type="button" disabled={!!busy || !row.logoUrl} onClick={() => void review(row, "logo", "approve")} className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-2 text-[11px] font-bold text-white disabled:opacity-50"><Check size={13} /> অনুমোদন</button>
                      <button type="button" disabled={!!busy} onClick={() => void review(row, "logo", "reject")} className="inline-flex items-center gap-1 rounded-lg bg-red-700 px-2.5 py-2 text-[11px] font-bold text-white disabled:opacity-50"><X size={13} /> রিজেক্ট</button>
                    </div>
                  ) : null}
                  <p className="mt-2 text-[11px] text-[#8C7653]">জমা: {stamp(row.logoSubmittedAt)}</p>
                </div>
              </div>
              {row.nameStatus === "pending" && row.logoStatus === "pending" ? (
                <button type="button" disabled={!!busy} onClick={() => void review(row, "all", "approve")} className="mt-4 inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 disabled:opacity-50"><ShieldAlert size={14} /> নাম ও লোগো একসাথে অনুমোদন</button>
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#D8C9A8] bg-[#FBF6E8] p-10 text-center text-sm font-semibold text-[#7A6A50]">এই ফিল্টারে কোনো ব্র্যান্ড নেই।</div>
      )}
        </>
      )}
    </section>
  );
}
