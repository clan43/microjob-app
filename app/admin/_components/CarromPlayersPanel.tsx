"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Coins, History, Lock, Search, Unlock, UserRound } from "lucide-react";
import { getClientAuthHeaders } from "@/lib/clientAuth";

type Player = { id: string; fullName: string; email: string; phoneNumber: string; balance: number | null; strikers: string[]; trial: Record<string, number>; isMe?: boolean };
type PaidStriker = { id: string; name: string; nameBn: string; price: number; power: number; assist: number; pocket: number };

type LogRow = { id: string; userId: string; player: string; by: string; action: string; amount: number; balanceAfter: number; added: string[]; removed: string[]; at: string };

const CARD = "rounded-xl border border-slate-200 bg-white p-4";
const BTN = "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const num = (n: number) => n.toLocaleString("en-US");

export default function CarromPlayersPanel() {
  const [query, setQuery] = useState("");
  const [onlyUnlocked, setOnlyUnlocked] = useState(false);
  const [me, setMe] = useState<Player | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [paid, setPaid] = useState<PaidStriker[]>([]);
  const [entryFee, setEntryFee] = useState(0);
  const [matchLimit, setMatchLimit] = useState(5);
  const [selected, setSelected] = useState<Player | null>(null);
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [history, setHistory] = useState<LogRow[]>([]);
  const [allHistory, setAllHistory] = useState<LogRow[] | null>(null);

  const loadHistory = useCallback(async (userId: string | null) => {
    try {
      const url = `/api/admin/carrom-players?history=1${userId ? `&userId=${encodeURIComponent(userId)}` : ""}`;
      const response = await fetch(url, { credentials: "include", cache: "no-store", headers: getClientAuthHeaders() });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success) return;
      if (userId) setHistory(data.logs ?? []);
      else setAllHistory(data.logs ?? []);
    } catch {
      /* the history is only an extra */
    }
  }, []);

  const load = useCallback(async (q: string, unlocked: boolean) => {
    setLoading(true);
    setError("");
    try {
      const url = `/api/admin/carrom-players?${unlocked ? "unlocked=1" : `q=${encodeURIComponent(q)}`}`;
      const response = await fetch(url, { credentials: "include", cache: "no-store", headers: getClientAuthHeaders() });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success) throw new Error(data?.message || "Players could not be loaded.");
      setMe(data.me ?? null);
      setPlayers(data.players ?? []);
      setPaid(data.paidStrikers ?? []);
      setEntryFee(data.entryFee ?? 0);
      setMatchLimit(data.matchLimit ?? 5);
      setSelected((current) => (current ? [data.me, ...(data.players ?? [])].find((p: Player | null) => p && p.id === current.id) ?? current : current));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Players could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load("", false);
  }, [load]);

  const send = async (payload: Record<string, unknown>, done: string) => {
    if (!selected) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/carrom-players", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...getClientAuthHeaders() },
        body: JSON.stringify({ userId: selected.id, ...payload }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success) throw new Error(data?.message || "The change could not be saved.");
      const next = { ...selected, balance: data.balance as number, strikers: data.strikers as string[], trial: (data.trial ?? {}) as Record<string, number> };
      setSelected(next);
      setPlayers((list) => list.map((p) => (p.id === next.id ? next : p)));
      setMe((current) => (current && current.id === next.id ? next : current));
      setNotice(`${done} — প্লেয়ার গেম পেজ রিফ্রেশ করলে (বা গেমের ট্যাবে ফিরলে) পেয়ে যাবে।`);
      void loadHistory(next.id);
      if (allHistory) void loadHistory(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The change could not be saved.");
    } finally {
      setBusy(false);
    }
  };

  const parsed = Number.parseInt(amount.replace(/[, ]/g, ""), 10);
  const validAmount = Number.isFinite(parsed) && parsed !== 0;
  const nameOf = (id: string) => paid.find((s) => s.id === id)?.nameBn ?? id;
  const toggleStriker = (s: PaidStriker) => {
    if (!selected) return;
    const has = selected.strikers.includes(s.id);
    const next = has ? selected.strikers.filter((x) => x !== s.id) : [...selected.strikers, s.id];
    void send({ action: "set-strikers", strikers: next }, has ? `${s.nameBn} লক করা হয়েছে` : `${s.nameBn} খুলে দেওয়া হয়েছে`);
  };

  const when = (value: string) => new Date(value).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const logText = (l: LogRow) => {
    if (l.action === "add-coins") return l.amount >= 0 ? `৳${num(l.amount)} কয়েন যোগ করা হয়েছে → ব্যালেন্স ৳${num(l.balanceAfter)}` : `৳${num(-l.amount)} কয়েন কমানো হয়েছে → ব্যালেন্স ৳${num(l.balanceAfter)}`;
    if (l.action === "refill-striker") return `${l.added.map(nameOf).join(", ")} — ${l.amount}টি ম্যাচ দেওয়া হয়েছে`;
    if (l.action === "set-coins") return `ব্যালেন্স সরাসরি ঠিক করা হয়েছে → ৳${num(l.balanceAfter)}`;
    const parts = [l.added.length ? `খুলে দেওয়া হয়েছে: ${l.added.map(nameOf).join(", ")}` : "", l.removed.length ? `লক করা হয়েছে: ${l.removed.map(nameOf).join(", ")}` : ""].filter(Boolean);
    return parts.join(" · ") || "স্ট্রাইকারে কোনো বদল হয়নি";
  };
  const logList = (rows: LogRow[], withPlayer: boolean) => (
    <ul className="divide-y divide-slate-100 text-xs">
      {rows.map((l) => (
        <li key={l.id} className="py-1.5">
          <span className="text-slate-400">{when(l.at)}</span>
          {withPlayer ? <b className="ml-2 text-slate-800">{l.player}</b> : null}
          <span className="block text-slate-700">{logText(l)}</span>
          {l.by ? <span className="block text-[11px] text-slate-400">করেছেন: {l.by}</span> : null}
        </li>
      ))}
    </ul>
  );

  const who = (p: Player) => p.fullName || p.email || p.phoneNumber || p.id;
  const row = (p: Player) => (
    <button
      key={p.id}
      type="button"
      onClick={() => { setSelected(p); setNotice(""); setError(""); setHistory([]); void loadHistory(p.id); }}
      className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm transition-colors ${selected?.id === p.id ? "border-emerald-500 bg-emerald-50" : "border-slate-200 bg-white hover:bg-slate-50"}`}
    >
      <UserRound size={16} className="shrink-0 text-slate-400" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-slate-800">{p.isMe ? `${who(p)} (আমি / this admin)` : who(p)}</span>
        <span className="block truncate text-xs text-slate-500">{[p.email, p.phoneNumber].filter(Boolean).join(" · ")}</span>
      </span>
      <span className="shrink-0 text-right text-xs">
        <b className="block text-slate-800">{p.balance === null ? "এখনো খেলেনি" : `৳${num(p.balance)}`}</b>
        <span className={p.strikers.length ? "font-semibold text-emerald-700" : "text-slate-400"}>
          {p.strikers.length ? p.strikers.map(nameOf).join(", ") : "শুধু ক্লাসিক"}
        </span>
      </span>
    </button>
  );

  const showMe = me && (!onlyUnlocked || me.strikers.length > 0);

  return (
    <div className="space-y-4">
      <div className={CARD}>
        <h3 className="text-base font-bold text-slate-900">Players — game coins & strikers</h3>
        <div className="mt-2 rounded-lg bg-slate-50 p-3 text-xs leading-6 text-slate-600">
          <b className="text-slate-800">কীভাবে কাজ করে</b>
          <ol className="ml-4 list-decimal">
            <li>নিচে নাম/ইমেইল/ফোন দিয়ে প্লেয়ার খুঁজে ক্লিক করুন। প্রতিটা লাইনের ডানে দেখবেন তার এখনকার ব্যালেন্স আর কোন কোন স্ট্রাইকার খোলা আছে।</li>
            <li>কয়েন দিতে চাইলে +10,000 ইত্যাদি বাটনে ক্লিক করুন। এক ম্যাচের এন্ট্রি ফি ৳{num(entryFee)}, তাই ৳{num(entryFee * 5)} দিলে ৫টা ম্যাচ খেলতে পারবে।</li>
            <li>প্রতিটা প্লেয়ার প্রতিটা পেইড স্ট্রাইকারে {matchLimit}টা ফ্রি ম্যাচ পায়। স্ট্রাইকারের বাটনে ক্লিক করে খুলে দিলে (সবুজ) আপনি আবার লক না করা পর্যন্ত যত খুশি খেলতে পারবে। ক্লাসিক সবার জন্য সবসময় ফ্রি।</li>
            <li>এগুলো শুধু গেমের কয়েন, আসল টাকা নয়। আপনার একাউন্টেও একইভাবে নিজেকে বেছে নিয়ে দিতে পারবেন।</li>
          </ol>
        </div>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(event) => { event.preventDefault(); setOnlyUnlocked(false); void load(query.trim(), false); }}
        >
          <div className="relative flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="নাম, ইমেইল বা ফোন নম্বর দিয়ে খুঁজুন"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-emerald-500"
            />
          </div>
          <button type="submit" className={BTN} disabled={loading}>{loading ? "Searching…" : "Search"}</button>
        </form>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className={BTN} disabled={loading} onClick={() => { setOnlyUnlocked(true); void load("", true); }}>
            <Unlock size={13} /> যাদের স্ট্রাইকার খোলা আছে শুধু তাদের দেখান
          </button>
          <button type="button" className={BTN} onClick={() => { if (allHistory) setAllHistory(null); else void loadHistory(null); }}>
            <History size={13} /> {allHistory ? "সর্বশেষ কাজের তালিকা বন্ধ করুন" : "সর্বশেষ সব কাজ দেখুন (সব প্লেয়ার)"}
          </button>
          {onlyUnlocked ? (
            <button type="button" className={BTN} disabled={loading} onClick={() => { setOnlyUnlocked(false); setQuery(""); void load("", false); }}>সব প্লেয়ার</button>
          ) : null}
        </div>
        <div className="mt-3 space-y-2">
          {showMe ? row(me) : null}
          {players.map(row)}
          {!loading && !players.length && !showMe ? <p className="text-xs text-slate-500">{onlyUnlocked ? "এখনো কারো স্ট্রাইকার খোলা নেই।" : "কোনো ইউজার পাওয়া যায়নি।"}</p> : null}
        </div>
        {allHistory ? (
          <div className="mt-3 rounded-lg border border-slate-200 p-3">
            <p className="mb-1 text-xs font-bold text-slate-700">সর্বশেষ কাজ (সব প্লেয়ার, নতুন আগে)</p>
            {allHistory.length ? logList(allHistory, true) : <p className="text-xs text-slate-500">এখনো কোনো কাজ করা হয়নি।</p>}
          </div>
        ) : null}
      </div>

      {selected ? (
        <div className={CARD}>
          <h4 className="text-sm font-bold text-slate-900">{who(selected)}</h4>
          <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs leading-6 text-emerald-900">
            <div>ব্যালেন্স: <b>{selected.balance === null ? "এখনো গেম খেলেনি (প্রথমবার ঢুকলে ৳50,000 পাবে)" : `৳${num(selected.balance)}`}</b></div>
            <div>খোলা স্ট্রাইকার: <b>ক্লাসিক (ফ্রি){selected.strikers.length ? `, ${selected.strikers.map(nameOf).join(", ")}` : ""}</b></div>
          </div>

          <div className="mt-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500"><Coins size={13} /> Game coins</p>
            <div className="flex flex-wrap gap-2">
              {[10000, 50000, 100000, 500000].map((v) => (
                <button key={v} type="button" disabled={busy} onClick={() => void send({ action: "add-coins", amount: v }, `৳${num(v)} কয়েন যোগ হয়েছে`)} className={BTN}>+{num(v)}</button>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <input
                value={amount}
                onChange={(event) => setAmount(event.target.value.replace(/[^\d,\- ]/g, ""))}
                inputMode="numeric"
                placeholder="নিজের পরিমাণ (কমাতে - দিন)"
                className="h-9 w-56 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-500"
              />
              <button type="button" disabled={busy || !validAmount} onClick={() => void send({ action: "add-coins", amount: parsed }, `${parsed > 0 ? "কয়েন যোগ" : "কয়েন কমানো"} হয়েছে`)} className={BTN}>Add / Remove</button>
              <button type="button" disabled={busy || !Number.isFinite(parsed) || parsed < 0} onClick={() => void send({ action: "set-coins", amount: parsed }, "ব্যালেন্স ঠিক করা হয়েছে")} className={BTN}>Set exact balance</button>
            </div>
          </div>

          <div className="mt-5">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500"><Unlock size={13} /> Strikers</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {paid.map((s) => {
                const on = selected.strikers.includes(s.id);
                const left = selected.trial?.[s.id] ?? matchLimit;
                return (
                  <div key={s.id} className={`rounded-lg border px-3 py-2 transition-colors ${on ? "border-emerald-500 bg-emerald-50" : "border-slate-200 bg-white"}`}>
                    <button type="button" disabled={busy} onClick={() => toggleStriker(s)} className="block w-full text-left disabled:opacity-60">
                      <span className="flex items-center justify-between text-sm font-semibold">
                        <span className={on ? "text-emerald-800" : "text-slate-700"}>{s.name} · {s.nameBn} <span className="text-xs font-normal text-slate-500">(দাম ৳{s.price})</span></span>
                        <span className={`flex items-center gap-1 text-xs ${on ? "text-emerald-700" : "text-slate-500"}`}>{on ? <><Unlock size={13} /> খোলা</> : <><Lock size={13} /> {left > 0 ? `ফ্রি ম্যাচ বাকি ${left}/${matchLimit}` : "লক"}</>}</span>
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500">শক্তি +{s.power}%, নিশানা সহায়তা {s.assist}°, পকেট টান +{s.pocket}</span>
                      <span className="mt-0.5 block text-xs font-medium text-slate-600">{on ? "ক্লিক করলে আবার লক হবে" : "ক্লিক করলে খুলে যাবে (লক না করা পর্যন্ত)"}</span>
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex gap-2">
              <button type="button" disabled={busy} onClick={() => void send({ action: "set-strikers", strikers: paid.map((s) => s.id) }, "সব স্ট্রাইকার খুলে দেওয়া হয়েছে")} className={BTN}>Unlock all</button>
              <button type="button" disabled={busy} onClick={() => void send({ action: "set-strikers", strikers: [] }, "সব পেইড স্ট্রাইকার লক করা হয়েছে")} className={BTN}>Lock all</button>
            </div>
          </div>

          <div className="mt-5">
            <p className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500"><History size={13} /> এই প্লেয়ারের জন্য আপনার করা কাজ</p>
            {history.length ? logList(history, false) : <p className="text-xs text-slate-500">এখনো কোনো কাজ করা হয়নি।</p>}
          </div>
        </div>
      ) : (
        <p className="text-xs text-slate-500">উপর থেকে একজন প্লেয়ার বেছে নিন।</p>
      )}

      {error ? <p role="alert" className="flex items-center gap-1.5 text-sm font-semibold text-red-600"><AlertCircle size={15} /> {error}</p> : null}
      {notice ? <p role="status" className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700"><CheckCircle2 size={15} /> {notice}</p> : null}
    </div>
  );
}
