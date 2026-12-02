"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ExternalLink, RefreshCw, Search, Store, X } from "lucide-react";
import { getClientAuthHeaders } from "@/lib/clientAuth";

const PANEL = "rounded-2xl border border-[#E3D6B8] bg-[#FBF6E8] shadow-[0_10px_28px_-20px_rgba(59,47,30,0.45)]";
const INPUT = "h-11 w-full rounded-lg border border-[#D8C9A6] bg-[#FFFDF6] px-3 text-base font-semibold text-[#3B2F1E] outline-none transition placeholder:text-[#A8987A] focus:border-[#DC2626] focus:ring-4 focus:ring-[#DC2626]/10";

type ShopStatus = "live" | "owner-off" | "admin-disabled" | "package-expired" | "account-blocked";
type ShopRow = {
  userId: string;
  brandName: string;
  tagline: string;
  slug: string;
  status: ShopStatus;
  disabledAt: string | null;
  disabledBy: string;
  disabledReason: string;
  updatedAt: string | null;
  owner: { name: string; email: string; phone: string };
};

const STATUS_BADGE: Record<ShopStatus, { label: string; cls: string }> = {
  live: { label: "Live", cls: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  "owner-off": { label: "Switched off by owner", cls: "border-slate-200 bg-slate-50 text-slate-600" },
  "admin-disabled": { label: "Disabled by admin", cls: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]" },
  "package-expired": { label: "Package expired", cls: "border-amber-200 bg-amber-50 text-amber-700" },
  "account-blocked": { label: "Account blocked", cls: "border-amber-200 bg-amber-50 text-amber-700" },
};

const FILTERS: { key: "all" | "live" | "disabled"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "live", label: "Live now" },
  { key: "disabled", label: "Disabled by admin" },
];

export default function ShopsPanel() {
  const [shops, setShops] = useState<ShopRow[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<"all" | "live" | "disabled">("all");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [target, setTarget] = useState<ShopRow | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ status, page: String(page) });
      if (query) params.set("q", query);
      const response = await fetch(`/api/admin/shops?${params.toString()}`, {
        credentials: "include", cache: "no-store", headers: getClientAuthHeaders(),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data?.success !== true) throw new Error(data?.message || "Shop list could not be loaded.");
      setShops(Array.isArray(data.shops) ? data.shops : []);
      setTotal(Number(data.total) || 0);
      setPages(Math.max(1, Number(data.pages) || 1));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Shop list could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [status, page, query]);

  useEffect(() => { void load(); }, [load]);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setQuery(search.trim());
  };

  const act = async (row: ShopRow, action: "disable" | "enable", why = "") => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/shops", {
        method: "PATCH", credentials: "include", cache: "no-store",
        headers: { "Content-Type": "application/json", ...getClientAuthHeaders() },
        body: JSON.stringify({ userId: row.userId, action, reason: why }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data?.success !== true) throw new Error(data?.message || "The change could not be saved.");
      setNotice(data.message || "Saved.");
      setTarget(null);
      setReason("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The change could not be saved.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`${PANEL} p-4 sm:p-6`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DC2626] text-white shadow-sm"><Store size={18} /></span>
          <div>
            <h2 className="text-lg font-bold text-[#2B2116]">Public shop pages</h2>
            <p className="text-sm text-[#6B5A40]">Every /dokan page users created. Open one to check it, or disable it if it misuses a name.</p>
          </div>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#D8C9A6] bg-[#FFFDF6] px-3 text-sm font-bold text-[#3B2F1E] transition hover:bg-[#F3EAD2] disabled:opacity-60">
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <form onSubmit={submitSearch} className="flex w-full min-w-0 flex-1 gap-2 sm:min-w-[240px]">
          <input value={search} onChange={(event) => setSearch(event.target.value)} maxLength={60} className={INPUT} placeholder="Search brand name, link, owner name, email or phone" />
          <button type="submit" className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-[#DC2626] px-4 text-sm font-bold text-white transition hover:bg-[#B91C1C]"><Search size={16} /> Search</button>
        </form>
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => { setStatus(item.key); setPage(1); }}
              className={`h-10 rounded-lg border px-3 text-sm font-bold transition ${status === item.key ? "border-[#DC2626] bg-[#DC2626] text-white" : "border-[#D8C9A6] bg-[#FFFDF6] text-[#3B2F1E] hover:bg-[#F3EAD2]"}`}
            >{item.label}</button>
          ))}
        </div>
      </div>

      {error && <p className="mt-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-sm font-semibold text-[#B91C1C]">{error}</p>}
      {notice && <p className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">{notice}</p>}

      <p className="mt-4 text-sm font-semibold text-[#6B5A40]">{loading ? "Loading..." : `${total.toLocaleString("en-US")} shop${total === 1 ? "" : "s"} found`}</p>

      <ul className="mt-3 space-y-3">
        {shops.map((row) => {
          const badge = STATUS_BADGE[row.status];
          const disabled = row.status === "admin-disabled";
          return (
            <li key={row.userId} className="rounded-xl border border-[#E3D6B8] bg-[#FFFDF6] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="break-words text-base font-bold text-[#2B2116]">{row.brandName || "(no brand name)"}</h3>
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${badge.cls}`}>{badge.label}</span>
                  </div>
                  {row.slug ? (
                    <a href={`/dokan/${row.slug}`} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 break-all text-sm font-semibold text-[#DC2626] hover:underline">
                      /dokan/{row.slug} <ExternalLink size={13} />
                    </a>
                  ) : <p className="mt-1 text-sm text-[#7A6A50]">No link set</p>}
                  {row.tagline ? <p className="mt-1 break-words text-sm text-[#6B5A40]">{row.tagline}</p> : null}
                  <p className="mt-2 break-words text-sm text-[#3B2F1E]">
                    <strong>Owner:</strong> {row.owner.name || "Unknown"}
                    {row.owner.email ? ` · ${row.owner.email}` : ""}
                    {row.owner.phone ? ` · ${row.owner.phone}` : ""}
                  </p>
                  {disabled && (
                    <p className="mt-2 break-words rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-sm text-[#B91C1C]">
                      Disabled{row.disabledAt ? ` on ${new Date(row.disabledAt).toLocaleString("en-GB")}` : ""}{row.disabledBy ? ` by ${row.disabledBy}` : ""}.
                      {row.disabledReason ? ` Reason: ${row.disabledReason}` : ""}
                    </p>
                  )}
                </div>
                <div className="shrink-0">
                  {disabled ? (
                    <button type="button" disabled={busy} onClick={() => void act(row, "enable")} className="inline-flex h-10 items-center rounded-lg border border-emerald-300 bg-emerald-50 px-4 text-sm font-bold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-60">Allow again</button>
                  ) : (
                    <button type="button" disabled={busy} onClick={() => { setTarget(row); setReason(""); setError(""); setNotice(""); }} className="inline-flex h-10 items-center rounded-lg bg-[#DC2626] px-4 text-sm font-bold text-white transition hover:bg-[#B91C1C] disabled:opacity-60">Disable page</button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
        {!loading && shops.length === 0 && !error && (
          <li className="rounded-xl border border-dashed border-[#D8C9A6] px-4 py-8 text-center text-sm font-semibold text-[#7A6A50]">No shop pages match.</li>
        )}
      </ul>

      {pages > 1 && (
        <div className="mt-5 flex items-center justify-center gap-3">
          <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => Math.max(1, current - 1))} className="h-10 rounded-lg border border-[#D8C9A6] bg-[#FFFDF6] px-4 text-sm font-bold text-[#3B2F1E] disabled:opacity-50">Previous</button>
          <span className="text-sm font-semibold text-[#6B5A40]">Page {page} of {pages}</span>
          <button type="button" disabled={page >= pages || loading} onClick={() => setPage((current) => Math.min(pages, current + 1))} className="h-10 rounded-lg border border-[#D8C9A6] bg-[#FFFDF6] px-4 text-sm font-bold text-[#3B2F1E] disabled:opacity-50">Next</button>
        </div>
      )}

      {target && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#2A2118]/60 px-4 py-6 backdrop-blur-sm" onClick={() => { if (!busy) setTarget(null); }}>
          <div className="w-full max-w-md rounded-2xl border border-[#E3D6B8] bg-[#FBF6E8] p-5 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-lg font-bold text-[#2B2116]">Disable this shop page?</h3>
              <button type="button" aria-label="Close" disabled={busy} onClick={() => setTarget(null)} className="text-[#6B5A40]"><X size={18} /></button>
            </div>
            <p className="mt-2 break-words text-sm text-[#3B2F1E]"><strong>{target.brandName}</strong> (/dokan/{target.slug})</p>
            <p className="mt-2 text-sm text-[#6B5A40]">The public page stops opening and the owner cannot switch it back on. Nothing is deleted, and you can allow it again later.</p>
            <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-[#7A6A50]" htmlFor="shop-disable-reason">Reason (optional, only admins see it)</label>
            <input id="shop-disable-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={200} className={`${INPUT} mt-1.5`} placeholder="e.g. Uses another company's name" />
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" disabled={busy} onClick={() => setTarget(null)} className="h-10 rounded-lg border border-[#D8C9A6] bg-[#FFFDF6] px-4 text-sm font-bold text-[#3B2F1E]">Cancel</button>
              <button type="button" disabled={busy} onClick={() => void act(target, "disable", reason)} className="h-10 rounded-lg bg-[#DC2626] px-4 text-sm font-bold text-white hover:bg-[#B91C1C] disabled:opacity-60">{busy ? "Saving..." : "Disable page"}</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
