"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Bot, CheckCircle2, RefreshCw, RotateCcw, Save, Trash2 } from "lucide-react";
import { getClientAuthHeaders } from "@/lib/clientAuth";
import { BOT_PRESETS, DEFAULT_BOT_CONFIG, sanitizeBotConfig, type CarromBotConfig } from "@/app/games/carrom/botConfig";

type Stats = { boards: number; botWins: number; humanWins: number; since: string | null };
const EMPTY_STATS: Stats = { boards: 0, botWins: 0, humanWins: 0, since: null };

type NumKey = "skill" | "aimNoiseDeg" | "powerNoisePct" | "chainFatigue" | "blunderPct" | "targetWinRate" | "adaptStrength" | "thinkingMs";
const FIELDS: { key: NumKey; label: string; help: string; min: number; max: number; step: number; unit: string; group: "skill" | "adapt" | "other" }[] = [
  { key: "skill", label: "Overall skill", help: "০ = একদম নতুন, ৬০ = ভালো ক্লাব প্লেয়ার, ৮০ = চ্যাম্পিয়ন, ১০০ = কখনো মিস করে না। এটাই মূল নব।", min: 0, max: 100, step: 1, unit: "", group: "skill" },
  { key: "aimNoiseDeg", label: "Aim error (hard shots)", help: "কঠিন শটে নিশানা কত ডিগ্রি এদিক-ওদিক হতে পারে। বাড়ালে বেশি মিস। সহজ শটে এর খুব সামান্যই লাগে।", min: 0, max: 6, step: 0.05, unit: "°", group: "skill" },
  { key: "powerNoisePct", label: "Power error (hard shots)", help: "কঠিন শটে জোর কত শতাংশ কম-বেশি হতে পারে।", min: 0, max: 30, step: 0.5, unit: "%", group: "skill" },
  { key: "chainFatigue", label: "Fatigue per coin in a row", help: "একটানা প্রতিটা গুটি ঢোকানোর পর ভুলের সম্ভাবনা এতটা বাড়ে। এটাই বটকে একাই পুরো বোর্ড সাফ করা থেকে আটকায়।", min: 0, max: 100, step: 1, unit: "%", group: "skill" },
  { key: "blunderPct", label: "Blunder chance", help: "যেকোনো শটে এত শতাংশ সম্ভাবনায় বট বাজে শট মারবে (বেশি জোরে, এলোমেলো নিশানা) — মানুষের মতো।", min: 0, max: 40, step: 0.5, unit: "%", group: "skill" },
  { key: "targetWinRate", label: "Target bot win rate", help: "অ্যাডাপটিভ মোড বটের জেতার হার এই শতাংশের কাছাকাছি রাখতে চেষ্টা করবে। ৫০ = সমান সমান।", min: 20, max: 80, step: 1, unit: "%", group: "adapt" },
  { key: "adaptStrength", label: "Adaptive strength", help: "খেলোয়াড় বারবার হারলে বট কত দ্রুত সহজ হবে (আর উল্টোটা)। ০ = কিছুই বদলাবে না।", min: 0, max: 100, step: 1, unit: "", group: "adapt" },
  { key: "thinkingMs", label: "Thinking pause", help: "বট চাল দেওয়ার আগে কতক্ষণ ভাবার ভান করবে।", min: 200, max: 4000, step: 50, unit: " ms", group: "other" },
];

const CARD = "rounded-xl border border-slate-200 bg-white p-4";

export default function CarromBotPanel() {
  const [config, setConfig] = useState<CarromBotConfig>(DEFAULT_BOT_CONFIG);
  const [stats, setStats] = useState<Stats>(EMPTY_STATS);
  const [meta, setMeta] = useState<{ updatedAt?: string | null; updatedBy?: string }>({});
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/carrom-bot", { credentials: "include", cache: "no-store", headers: getClientAuthHeaders() });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success) throw new Error(data?.message || "Carrom bot settings could not be loaded.");
      setConfig(sanitizeBotConfig(data.config));
      setStats({ ...EMPTY_STATS, ...(data.stats || {}) });
      setMeta({ updatedAt: data.updatedAt, updatedBy: data.updatedBy });
      setDirty(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Carrom bot settings could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const change = (patch: Partial<CarromBotConfig>) => {
    setConfig((current) => ({ ...current, ...patch }));
    setDirty(true);
    setNotice("");
  };

  const save = async () => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/carrom-bot", {
        method: "PUT",
        credentials: "include",
        headers: { ...getClientAuthHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ config }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success) throw new Error(data?.message || "Carrom bot settings could not be saved.");
      setConfig(sanitizeBotConfig(data.config));
      setDirty(false);
      setNotice(data.message || "Saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Carrom bot settings could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  const resetStats = async () => {
    if (!window.confirm("Reset the win counters to zero?")) return;
    setError("");
    try {
      const response = await fetch("/api/admin/carrom-bot", {
        method: "POST",
        credentials: "include",
        headers: { ...getClientAuthHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset-stats" }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success) throw new Error(data?.message || "Counters could not be reset.");
      setStats({ ...EMPTY_STATS, ...(data.stats || {}) });
      setNotice("Win counters reset.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Counters could not be reset.");
    }
  };

  const botRate = stats.boards > 0 ? Math.round((stats.botWins / stats.boards) * 100) : null;
  const verdict = useMemo(() => {
    if (botRate === null || stats.boards < 10) return { tone: "slate", text: "আরও অন্তত ১০টা বোর্ড খেলা হলে এখানে পরামর্শ দেখাবে।" };
    const gap = botRate - config.targetWinRate;
    if (gap > 12) return { tone: "amber", text: `বট লক্ষ্যের চেয়ে বেশি জিতছে (${botRate}%) — "Overall skill" কমান বা "Fatigue" বাড়ান।` };
    if (gap < -12) return { tone: "amber", text: `বট লক্ষ্যের চেয়ে কম জিতছে (${botRate}%) — "Overall skill" বাড়ান।` };
    return { tone: "emerald", text: `ভারসাম্য ভালো: বট ${botRate}% জিতছে (লক্ষ্য ${config.targetWinRate}%)।` };
  }, [botRate, stats.boards, config.targetWinRate]);

  const perfect = config.mode === "perfect";
  const slider = (f: (typeof FIELDS)[number]) => (
    <div key={f.key} className={perfect && f.group === "skill" ? "opacity-40" : ""}>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={`cb-${f.key}`} className="text-sm font-medium text-slate-800">{f.label}</label>
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-sm font-semibold tabular-nums text-slate-800">{config[f.key]}{f.unit}</span>
      </div>
      <input
        id={`cb-${f.key}`}
        type="range"
        min={f.min}
        max={f.max}
        step={f.step}
        value={config[f.key]}
        disabled={perfect && f.group === "skill"}
        onChange={(event) => change({ [f.key]: Number(event.target.value) } as Partial<CarromBotConfig>)}
        className="mt-2 w-full accent-emerald-600"
      />
      <p className="mt-1 text-xs leading-5 text-slate-500">{f.help}</p>
    </div>
  );

  return (
    <section className="mx-auto w-full max-w-4xl rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Bot size={20} /></div>
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">Carrom bot controls</h2>
            <p className="mt-1 text-sm leading-6 text-slate-500">বট সবসময় সেরা শটটাই খুঁজে বের করে, তারপর "মানুষের হাতের কাঁপুনি" যোগ হয়। কঠিন শটে বেশি মিস হয়, সহজ শটে কম; একটানা গুটি ঢোকালে ক্লান্তি বাড়ে। সেভ করার পর নতুন ম্যাচ থেকে নতুন সেটিং চলবে।</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void load()} disabled={loading || saving} className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 disabled:opacity-50"><RefreshCw size={15} className={loading ? "animate-spin" : ""} /> Reload</button>
          <button type="button" onClick={() => { setConfig(DEFAULT_BOT_CONFIG); setDirty(true); }} disabled={loading || saving} className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 disabled:opacity-50"><RotateCcw size={15} /> Defaults</button>
          <button type="button" onClick={() => void save()} disabled={loading || saving || !dirty} className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white disabled:opacity-50"><Save size={15} />{saving ? "Saving…" : "Save settings"}</button>
        </div>
      </div>

      {error && <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"><AlertCircle size={17} className="mt-0.5 shrink-0" />{error}</div>}
      {notice && <div role="status" className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={17} className="mt-0.5 shrink-0" />{notice}</div>}

      {loading ? <div className="py-10 text-center text-sm text-slate-500">Loading bot settings…</div> : (
        <div className="mt-5 space-y-5">
          <div className={CARD}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Results against the bot</h3>
              <button type="button" onClick={() => void resetStats()} className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 hover:underline"><Trash2 size={13} /> Reset counters</button>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-lg bg-slate-50 py-3"><p className="text-2xl font-bold tabular-nums text-slate-900">{stats.boards}</p><p className="text-xs text-slate-500">Boards played</p></div>
              <div className="rounded-lg bg-slate-50 py-3"><p className="text-2xl font-bold tabular-nums text-emerald-700">{botRate ?? "–"}{botRate !== null ? "%" : ""}</p><p className="text-xs text-slate-500">Bot won ({stats.botWins})</p></div>
              <div className="rounded-lg bg-slate-50 py-3"><p className="text-2xl font-bold tabular-nums text-sky-700">{botRate !== null ? 100 - botRate : "–"}{botRate !== null ? "%" : ""}</p><p className="text-xs text-slate-500">Players won ({stats.humanWins})</p></div>
            </div>
            <p className={`mt-3 rounded-lg px-3 py-2 text-xs leading-5 ${verdict.tone === "emerald" ? "bg-emerald-50 text-emerald-800" : verdict.tone === "amber" ? "bg-amber-50 text-amber-900" : "bg-slate-50 text-slate-600"}`}>{verdict.text}</p>
            {stats.since && <p className="mt-2 text-xs text-slate-400">Counting since {new Date(stats.since).toLocaleString()}</p>}
          </div>

          <div className={CARD}>
            <h3 className="text-sm font-semibold text-slate-900">Quick presets</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {BOT_PRESETS.map((p) => (
                <button key={p.id} type="button" onClick={() => change(p.patch)} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800 hover:border-emerald-300 hover:bg-emerald-50">{p.label} <span className="text-slate-400">· {p.labelBn}</span></button>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
              <span className="font-medium text-slate-700">Mode</span>
              <label className="inline-flex items-center gap-2"><input type="radio" name="cb-mode" checked={!perfect} onChange={() => change({ mode: "human" })} className="accent-emerald-600" /> Human-like (makes mistakes)</label>
              <label className="inline-flex items-center gap-2"><input type="radio" name="cb-mode" checked={perfect} onChange={() => change({ mode: "perfect" })} className="accent-emerald-600" /> Perfect (never misses — testing only)</label>
            </div>
          </div>

          <div className={`${CARD} space-y-5`}>
            <h3 className="text-sm font-semibold text-slate-900">How human is the bot?</h3>
            {FIELDS.filter((f) => f.group === "skill").map(slider)}
          </div>

          <div className={`${CARD} space-y-5`}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Adaptive difficulty</h3>
                <p className="mt-1 text-xs leading-5 text-slate-500">প্লেয়ারের ব্রাউজারে শেষ ১০টা বোর্ডের ফল দেখে বট নিজে নিজে কঠিন-সহজ হয়, যাতে জেতা-হারা দুটোই থাকে। প্লেয়ার এটা টের পায় না।</p>
              </div>
              <label className="inline-flex shrink-0 items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" checked={config.adaptive} onChange={(event) => change({ adaptive: event.target.checked })} className="h-4 w-4 accent-emerald-600" /> On</label>
            </div>
            <div className={config.adaptive && !perfect ? "space-y-5" : "pointer-events-none space-y-5 opacity-40"}>
              {FIELDS.filter((f) => f.group === "adapt").map(slider)}
            </div>
          </div>

          <div className={`${CARD} space-y-5`}>
            {FIELDS.filter((f) => f.group === "other").map(slider)}
          </div>

          <div className="flex flex-col gap-1 border-t border-slate-100 pt-4 text-xs text-slate-500 sm:flex-row sm:justify-between">
            <span>{dirty ? <strong className="text-amber-700">Unsaved changes</strong> : "All changes saved"}</span>
            {meta.updatedAt && <span>Last saved: {new Date(meta.updatedAt).toLocaleString()}{meta.updatedBy ? ` · ${meta.updatedBy}` : ""}</span>}
          </div>
        </div>
      )}
    </section>
  );
}
