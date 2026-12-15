// app/games/carrom/CarromIntro.tsx
// Match start animation (finding -> VS cards -> entry fee coins fly into the prize pot), the top bar
// that shows both players + the prize pot during the match, and the "You start!" banner.
// Pure UI: no engine / physics code in here, CarromGame.tsx just feeds it the data.
"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Bot, Crown, Swords } from "lucide-react";
import { nameInText, type Opponent } from "./opponentNames";
import { ENTRY_FEE, POT } from "./walletRules";
import { TakaNote, TakaStack } from "./TakaArt";

/** how long the VS screen runs before the match starts (ms) - CarromGame.tsx uses this too */
export const VERSUS_MS = 5400;
/** timing of the money flight, used by the money sound (versusCash in carromSound.ts) */
export const CASH = { count: 12, start: 2300, gap: 85, fly: 950 };

export interface CarromPlayer {
  name: string;
  photo: string | null;
  initials: string;
}

/** the logged in user (name + photo), read from the same localStorage cache the top bar uses */
export function useCarromPlayer(): CarromPlayer {
  const [p, setP] = useState<CarromPlayer>({ name: "", photo: null, initials: "U" });
  useEffect(() => {
    try {
      const raw = localStorage.getItem("user");
      if (!raw) return;
      const u = JSON.parse(raw) as { fullName?: string; profileImageUrl?: string; updatedAt?: string };
      const name = (u.fullName || "").trim();
      const parts = name.split(/\s+/).filter(Boolean);
      const initials = (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] || "U").slice(0, 2)).toUpperCase();
      let photo = u.profileImageUrl || null;
      if (photo && u.updatedAt) photo += `${photo.includes("?") ? "&" : "?"}v=${encodeURIComponent(u.updatedAt)}`;
      setP({ name, photo, initials });
    } catch {
      /* no cached user - the defaults are fine */
    }
  }, []);
  return p;
}

type Tr = (en: string, bn: string) => string;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

const fmt = (n: number, locale: string) => Math.round(n).toLocaleString(locale === "en" ? "en-US" : "bn-BD");

/* ------------------------------------------------------------------ */
/* styles (all class names start with cv-)                             */
/* ------------------------------------------------------------------ */
const CSS = `
.cv-bg { background: var(--t-ink); }
.cv-rays { position:absolute; left:50%; top:30%; width:240%; aspect-ratio:1; translate:-50% -50%;
  background: repeating-conic-gradient(from 0deg, rgba(255,214,140,.16) 0deg 7deg, rgba(255,214,140,0) 7deg 22deg);
  -webkit-mask-image: radial-gradient(circle, #000 0%, transparent 62%); mask-image: radial-gradient(circle, #000 0%, transparent 62%);
  animation: cv-spin 40s linear infinite; pointer-events:none; }
@keyframes cv-spin { to { rotate: 360deg; } }
.cv-vignette { position:absolute; inset:0; pointer-events:none; background: radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,.55) 100%); }

@keyframes cv-in-left  { from { opacity:0; transform: translateX(-120%) rotate(-6deg); } 60% { opacity:1; transform: translateX(8%) rotate(1deg); } to { opacity:1; transform:none; } }
@keyframes cv-in-right { from { opacity:0; transform: translateX(120%) rotate(6deg); }  60% { opacity:1; transform: translateX(-8%) rotate(-1deg); } to { opacity:1; transform:none; } }
@keyframes cv-drop { from { opacity:0; transform: translateY(-40px) scale(.8); } to { opacity:1; transform:none; } }
@keyframes cv-fade-up { from { opacity:0; transform: translateY(14px); } to { opacity:1; transform:none; } }
@keyframes cv-vs-pop { 0% { opacity:0; transform: scale(3) rotate(-12deg); } 55% { opacity:1; transform: scale(.88) rotate(3deg); } 75% { transform: scale(1.08) rotate(-1deg); } 100% { opacity:1; transform:none; } }
@keyframes cv-vs-pulse { 0%,100% { transform: scale(1); filter: drop-shadow(0 0 18px rgba(255,200,90,.55)); } 50% { transform: scale(1.1); filter: drop-shadow(0 0 34px rgba(255,214,120,.95)); } }
@keyframes cv-vs-big { 0% { opacity:0; transform: scale(.2) rotate(-20deg); } 70% { opacity:1; transform: scale(1.12) rotate(2deg); } 100% { opacity:1; transform: scale(1); } }
@keyframes cv-fly {
  0%   { opacity:0; transform: translate(var(--sx), var(--sy)) scale(.5); }
  12%  { opacity:1; }
  50%  { transform: translate(calc(var(--sx) * .4), calc(var(--sy) * .4 - 34px)) scale(1.15) rotate(180deg); }
  100% { opacity:0; transform: translate(0, 0) scale(.8) rotate(360deg); }
}
@keyframes cv-pot-hit { 0%,100% { transform: scale(1); } 50% { transform: scale(1.07); } }
@keyframes cv-glow { 0%,100% { box-shadow: 0 0 0 0 rgba(255,210,110,0), inset 0 0 0 1px rgba(255,220,140,.35); } 50% { box-shadow: 0 0 26px 4px rgba(255,210,110,.55), inset 0 0 0 1px rgba(255,220,140,.8); } }
@keyframes cv-out { to { opacity:0; transform: scale(1.04); } }
@keyframes cv-dots { 0%,20% { opacity:.2; } 50% { opacity:1; } 100% { opacity:.2; } }
@keyframes cv-banner {
  0%   { opacity:0; transform: translateX(-110%); }
  14%  { opacity:1; transform: translateX(0); }
  80%  { opacity:1; transform: translateX(0); }
  100% { opacity:0; transform: translateX(110%); }
}
@keyframes cv-turn { 0%,100% { box-shadow: 0 0 0 2px var(--t-accent), 0 0 0 transparent; } 50% { box-shadow: 0 0 0 2px var(--t-accent), 0 0 16px 3px var(--t-accent-light); } }
@keyframes cv-turn-bot { 0%,100% { box-shadow: 0 0 0 2px rgba(232,200,119,.95), 0 0 0 rgba(232,200,119,0); } 50% { box-shadow: 0 0 0 2px rgba(232,200,119,.95), 0 0 16px 3px rgba(232,200,119,.6); } }
@keyframes cv-hud-in { from { opacity:0; transform: translateY(-14px); } to { opacity:1; transform:none; } }
@keyframes cv-shine { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }

.cv-both { animation-fill-mode: both; }
.cv-note { position:absolute; left:-19px; top:-10px; line-height:0; filter: drop-shadow(0 2px 3px rgba(0,0,0,.55)); }
.cv-coin { position:absolute; left:-11px; top:-11px; width:22px; height:22px; border-radius:50%;
  background: radial-gradient(circle at 35% 30%, #FFF6BE 0%, #F8C847 45%, #B97A12 100%);
  box-shadow: inset 0 0 0 2px #9A6209, inset 0 0 0 4px rgba(255,238,160,.55), 0 2px 5px rgba(0,0,0,.55); }
.cv-coin-sm { width:16px; height:16px; left:0; top:0; position:relative; display:inline-block; flex:none; border-radius:50%;
  background: radial-gradient(circle at 35% 30%, #FFF6BE 0%, #F8C847 45%, #B97A12 100%);
  box-shadow: inset 0 0 0 1.5px #9A6209, 0 1px 3px rgba(0,0,0,.5); }
.cv-gold-text { background: linear-gradient(180deg, #FFF3B8 0%, #FFD35C 45%, #E89B1B 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
  -webkit-text-stroke: 1px rgba(110,55,0,.55); }
.cv-plate { background: linear-gradient(180deg, rgba(255,226,150,.22), rgba(255,226,150,.06)); border: 1px solid rgba(255,214,120,.45); }
.cv-sheen { background-image: linear-gradient(110deg, transparent 35%, rgba(255,255,255,.35) 50%, transparent 65%); background-size: 200% 100%; animation: cv-shine 2.6s linear infinite; }
@media (prefers-reduced-motion: reduce) { .cv-rays, .cv-sheen { animation: none; } }
`;

/* ------------------------------------------------------------------ */
/* small pieces                                                        */
/* ------------------------------------------------------------------ */
function Face({ p, bot, size, round, opp }: { p?: CarromPlayer; bot?: boolean; size: number; round?: boolean; opp?: Opponent | null }) {
  const radius = round ? "9999px" : "16px";
  return (
    <span
      className="relative flex shrink-0 items-center justify-center overflow-hidden border-[3px] border-[#F4CB63] bg-gradient-to-b from-[color:var(--t-ink-2)] to-[color:var(--t-ink)] text-white shadow-[0_8px_18px_-6px_rgba(0,0,0,.7)]"
      style={{ width: size, height: size, borderRadius: radius }}
    >
      {bot && opp ? (
        <span
          className="flex h-full w-full items-center justify-center font-extrabold text-white"
          style={{ fontSize: size * 0.38, background: `linear-gradient(180deg, hsl(${opp.hue} 45% 42%), hsl(${opp.hue} 50% 24%))` }}
        >
          {opp.initials}
        </span>
      ) : bot ? (
        <span className="flex h-full w-full items-center justify-center bg-gradient-to-b from-[#6A4A12] to-[#2E1E05] text-[#FFE39A]">
          <Bot size={Math.round(size * 0.52)} />
        </span>
      ) : p?.photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={p.photo}
          alt=""
          className="h-full w-full object-cover"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      ) : (
        <span className="font-extrabold" style={{ fontSize: size * 0.38 }}>
          {p?.initials || "U"}
        </span>
      )}
    </span>
  );
}

function TitlePlaque({ tr }: { tr: Tr }) {
  return (
    <div className="cv-both flex flex-col items-center" style={{ animation: "cv-drop .7s cubic-bezier(.2,1.2,.3,1) both" }}>
      <Crown size={34} className="-mb-1 text-[#FFD35C] drop-shadow-[0_3px_6px_rgba(0,0,0,.6)]" fill="#F8C847" />
      <div className="relative overflow-hidden rounded-xl border-2 border-[#F4CB63] bg-gradient-to-b from-[color:var(--t-accent)] to-[color:var(--t-accent-darker)] px-6 py-1.5 shadow-[0_8px_20px_-6px_rgba(0,0,0,.8)]">
        <span className="cv-sheen absolute inset-0" />
        <span className="relative block text-center text-[22px] font-black uppercase leading-6 tracking-wide text-[#FFE9A8] sm:text-[26px] sm:leading-7">
          {tr("Gutibaaz", "গুটিবাজ")}
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 1. finding screen + VS screen                                       */
/* ------------------------------------------------------------------ */
interface VersusProps {
  phase: "finding" | "versus";
  you: CarromPlayer;
  toss: "you" | "bot";
  locale: string;
  tr: Tr;
  onSkip: () => void;
  matchTarget: number;
  /** how the opponent is shown (null = the honest "Carrom Pro Bot" look) */
  opp: Opponent | null;
}

export function CarromVersus(props: VersusProps) {
  return (
    <div className="cv-bg absolute inset-0 z-30 flex items-center justify-center overflow-hidden text-white">
      <style>{CSS}</style>
      <div className="cv-rays" />
      <div className="cv-vignette" />
      {props.phase === "finding" ? <Finding {...props} /> : <VersusStage {...props} />}
    </div>
  );
}

function Finding({ tr, opp }: VersusProps) {
  return (
    <div className="relative z-10 flex flex-col items-center gap-5 px-4">
      <TitlePlaque tr={tr} />
      <div className="cv-both text-[96px] font-black italic leading-none sm:text-[130px]" style={{ animation: "cv-vs-big .7s cubic-bezier(.2,1.2,.3,1) both, cv-vs-pulse 1.4s ease-in-out .7s infinite" }}>
        <span className="cv-gold-text">VS</span>
      </div>
      <p className="text-[16px] font-bold text-[#FFE9B8]">
        {opp ? tr("Finding an online player", "অনলাইন ইউজার খোঁজা হচ্ছে") : tr("Finding an opponent", "প্রতিপক্ষ খোঁজা হচ্ছে")}
        <span className="inline-flex gap-0.5 pl-1">
          {[0, 1, 2].map((i) => (
            <i key={i} className="not-italic" style={{ animation: `cv-dots 1.1s ${i * 0.2}s infinite` }}>
              .
            </i>
          ))}
        </span>
      </p>
    </div>
  );
}

function VersusStage({ you, toss, locale, tr, onSkip, matchTarget, opp }: VersusProps) {
  // one clock for the count-up numbers; the rest is plain CSS animation with delays
  const [t, setT] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      setT(now - t0);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const COIN_START = 2300; // ms: coins start to fly
  const COIN_DUR = 1500; // ms: count up/down time
  const k = easeOut(clamp01((t - COIN_START - 250) / COIN_DUR));
  const fee = ENTRY_FEE * (1 - k);
  const pot = POT * k;
  const done = k >= 1;
  const leaving = t > VERSUS_MS - 500;

  // 12 coins per side, from the fee box to the prize pot
  const coins = useMemo(() => {
    const out: { side: "l" | "r"; sx: number; sy: number; delay: number; dur: number }[] = [];
    for (const side of ["l", "r"] as const) {
      for (let i = 0; i < 12; i++) {
        out.push({
          side,
          sx: (side === "l" ? -1 : 1) * (78 + Math.random() * 36),
          sy: -(54 + Math.random() * 22),
          delay: COIN_START + i * 85 + (side === "r" ? 40 : 0),
          dur: 850 + Math.random() * 250,
        });
      }
    }
    return out;
  }, []);

  const youName = you.name || tr("You", "আপনি");
  const botName = opp ? tr(opp.name, opp.nameBn) : tr("Carrom Pro Bot", "ক্যারাম প্রো বট");

  const card = (side: "l" | "r") => {
    const isYou = side === "l";
    return (
      <div
        className="cv-both flex w-[38%] min-w-0 flex-col items-center gap-1.5"
        style={{ animation: `${isYou ? "cv-in-left" : "cv-in-right"} .75s cubic-bezier(.2,.9,.3,1) .15s both` }}
      >
        <Face p={isYou ? you : undefined} bot={!isYou} opp={opp} size={92} />
        <b className="w-full truncate text-center text-[15px] leading-5 sm:text-[16px]">{isYou ? youName : botName}</b>
        <span className="cv-plate cv-both flex w-full items-center justify-center gap-1.5 truncate rounded-lg px-2 py-1 text-[12px] font-semibold text-[#FFE9B8]" style={{ animation: "cv-fade-up .5s ease-out .9s both" }}>
          {!isYou && opp?.bot ? tr("Bot", "বট") : isYou || opp ? tr("Player", "খেলোয়াড়") : tr("Perfect aim", "নিখুঁত নিশানা")}
        </span>
        <span className="cv-both flex w-full flex-col items-center" style={{ animation: "cv-fade-up .5s ease-out 1.4s both" }}>
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#FFD9A0]/80">{tr("Entry fee", "এন্ট্রি ফি")}</span>
          <span className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-black/45 px-2 py-1 text-[17px] font-extrabold tabular-nums text-[#FFE9B8] ring-1 ring-[#FFD27A]/35">
            <TakaNote width={34} />
            ৳{fmt(fee, locale)}
          </span>
        </span>
      </div>
    );
  };

  return (
    <div
      className="relative z-10 flex h-full w-full max-w-[520px] flex-col items-center justify-center gap-4 px-4 py-3"
      style={leaving ? { animation: "cv-out .5s ease-in forwards" } : undefined}
    >
      <TitlePlaque tr={tr} />

      <div className="flex w-full items-start justify-center gap-1 sm:gap-3">
        {card("l")}
        <div className="cv-both shrink-0 pt-9 text-[46px] font-black italic leading-none sm:text-[60px]" style={{ animation: "cv-vs-pop .8s cubic-bezier(.2,1.2,.3,1) .55s both, cv-vs-pulse 1.6s ease-in-out 1.4s infinite" }}>
          <span className="cv-gold-text">VS</span>
        </div>
        {card("r")}
      </div>

      {/* prize pot - the coins fly in here */}
      <div className="cv-both relative mt-1 flex flex-col items-center" style={{ animation: "cv-fade-up .5s ease-out 1.6s both" }}>
        <span className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#FFD9A0]/80">{tr("Prize pot", "প্রাইজ পুল")}</span>
        <div
          className="relative flex min-w-[170px] items-center justify-center gap-2 rounded-xl bg-black/55 px-5 py-2 text-[26px] font-black tabular-nums text-[#FFE9B8] ring-1 ring-[#FFD27A]/50"
          style={done ? { animation: "cv-glow 1.2s ease-in-out infinite, cv-pot-hit .5s ease-out 1" } : undefined}
        >
          <TakaStack width={62} />
          ৳{fmt(pot, locale)}
          <span className="pointer-events-none absolute left-1/2 top-1/2 h-0 w-0">
            {coins.map((c, i) => (
              <span
                key={i}
                className="cv-note cv-both"
                style={
                  {
                    "--sx": `${c.sx}px`,
                    "--sy": `${c.sy}px`,
                    opacity: 0,
                    animation: `cv-fly ${c.dur}ms ease-in ${c.delay}ms both`,
                  } as CSSProperties
                }
              >
                <TakaNote width={38} />
              </span>
            ))}
          </span>
        </div>
      </div>

      <div className="cv-both w-full max-w-[420px] rounded-xl border border-[#FFD27A]/30 bg-black/35 px-3 py-2 text-center text-[14px] font-semibold" style={{ animation: "cv-fade-up .5s ease-out 2s both" }}>
        <span className="inline-flex items-center gap-1.5">
          <Swords size={15} className="text-[#FFD35C]" />
          {toss === "you"
            ? tr("Toss: you play White and break first.", "টস: আপনি সাদা নিয়ে প্রথমে খেলবেন।")
            : tr(nameInText("Toss: Bot plays White and breaks first.", opp, "en"), nameInText("টস: বট সাদা নিয়ে প্রথমে খেলবে।", opp, "bn"))}
        </span>
        <span className="mt-0.5 block text-[12px] font-medium text-[#FFE9B8]/70">{tr(`First to ${matchTarget} points wins the game.`, `যে আগে ${matchTarget} পয়েন্ট পাবে সে জিতবে।`)}</span>
      </div>

      <button type="button" onClick={onSkip} className="cv-both cursor-pointer rounded-lg px-3 py-1 text-[12.5px] font-semibold text-[#FFE9B8]/70 underline-offset-2 hover:text-white hover:underline" style={{ animation: "cv-fade-up .5s ease-out 2.2s both" }}>
        {tr("Skip", "এড়িয়ে যান")}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. top bar during the match: both players + the prize pot           */
/* ------------------------------------------------------------------ */
interface HudProps {
  /** who holds the queen (null = still on the board) */
  queen?: { by: "you" | "bot" | null; covered: boolean } | null;
  opp: Opponent | null;
  you: CarromPlayer;
  turn: "you" | "bot";
  colors: { you: "white" | "black"; bot: "white" | "black" };
  pocketed: { you: number; bot: number }; // coins each player has potted on this board
  totals: { you: number; bot: number };
  target: number;
  locale: string;
  tr: Tr;
}

const dotStyle = (c: "white" | "black") => ({
  background: c === "white" ? "radial-gradient(circle at 35% 30%,#FFFDF4,#D2B47C)" : "radial-gradient(circle at 35% 30%,#6E6A68,#0C0A0A)",
});

export function CarromHud({ you, turn, colors, pocketed, totals, target, locale, tr, queen, opp }: HudProps) {
  const side = (s: "you" | "bot") => {
    const active = turn === s;
    const right = s === "bot";
    return (
      <div className={`flex min-w-0 items-center gap-2 ${right ? "flex-row-reverse text-right" : ""}`}>
        <span className="rounded-full" style={{ animation: active ? `${s === "you" ? "cv-turn" : "cv-turn-bot"} 1.2s ease-in-out infinite` : undefined }}>
          <Face p={s === "you" ? you : undefined} bot={s === "bot"} opp={opp} size={46} round />
        </span>
        <span className="min-w-0 leading-tight">
          <b className="block truncate text-[13.5px] text-[color:var(--t-ink)]">{s === "you" ? you.name || tr("You", "আপনি") : opp ? `${tr(opp.name, opp.nameBn)}${opp.bot ? tr(" (Bot)", " (বট)") : ""}` : tr("Carrom Pro Bot", "ক্যারাম প্রো বট")}</b>
          <span className={`mt-0.5 flex items-center gap-1.5 text-[12.5px] font-semibold text-[color:var(--t-ink-2)] ${right ? "justify-end" : ""}`}>
            <i className="h-3.5 w-3.5 rounded-full ring-1 ring-black/40" style={dotStyle(colors[s])} />
            <span className="tabular-nums">{pocketed[s]}/9</span>
            <span className="text-[color:var(--t-muted)]">·</span>
            <span className="tabular-nums text-[color:var(--t-accent)]">
              {totals[s]}/{target}
            </span>
            {queen?.by === s ? <b className="text-[color:var(--t-accent)]">{queen.covered ? tr("Queen ✓", "রানি ✓") : tr("Cover the queen", "রানি কভার করুন")}</b> : null}
          </span>
        </span>
      </div>
    );
  };

  return (
    <div className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 pb-1 pt-2" style={{ animation: "cv-hud-in .5s ease-out both" }}>
      <style>{CSS}</style>
      {side("you")}
      <div className="flex flex-col items-center">
        <TakaStack width={54} className="drop-shadow-[0_3px_4px_rgba(0,0,0,0.3)]" />
        <b className="rounded-full border border-[#2F7A4F]/40 bg-[#E4F4DF] px-3 text-[16px] font-black leading-6 tabular-nums text-[#14603A]">৳{fmt(POT, locale)}</b>
      </div>
      {side("bot")}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. "You start!" banner across the board                             */
/* ------------------------------------------------------------------ */
export function CarromStartBanner({ first, color, tr, opp }: { first: "you" | "bot"; color: "white" | "black"; tr: Tr; opp: Opponent | null }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-1/2 z-20 -translate-y-1/2 overflow-hidden">
      <style>{CSS}</style>
      <div
        className="cv-both bg-gradient-to-r from-transparent via-[color:var(--t-ink)] to-transparent py-3 text-center"
        style={{ animation: "cv-banner 2.2s cubic-bezier(.2,.8,.2,1) both" }}
      >
        <p className="text-[28px] font-black leading-8 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,.7)] sm:text-[34px] sm:leading-9">
          {first === "you" ? tr("You start!", "আপনি শুরু করবেন!") : tr(nameInText("Bot starts!", opp, "en"), nameInText("বট শুরু করবে!", opp, "bn"))}
        </p>
        <p className="mt-0.5 flex items-center justify-center gap-2 text-[14px] font-semibold text-[#F3E6C8]">
          {tr("Pot the", "পকেট করুন")}
          <i className="inline-block h-4 w-4 rounded-full ring-1 ring-black/50" style={dotStyle(color)} />
          {color === "white" ? tr("white coins", "সাদা গুটি") : tr("black coins", "কালো গুটি")}
        </p>
      </div>
    </div>
  );
}
