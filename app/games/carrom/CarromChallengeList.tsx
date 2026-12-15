"use client";

// The list beside the start card: real players who are on the page now, then computer players
// (marked "বট"; some accept a challenge and some say no).
import { useEffect, useRef, useState } from "react";
import { Swords } from "lucide-react";
import { makeOpponent, type Opponent } from "./opponentNames";
import type { useCarromLobby } from "./useCarromLobby";

const LIST_SIZE = 30;
const ACCEPT_CHANCE = 0.7;
const SWAP_MS = 20000; // one player in the list changes every so often

interface Props {
  yourName: string;
  disabled: boolean;
  tr: (en: string, bn: string) => string;
  onAccept: (opp: Opponent) => void;
  lobby: ReturnType<typeof useCarromLobby>;
}

/** a new list player whose name is not already in the list (names are also the row keys) */
const newPlayer = (yourName: string, list: Opponent[]): Opponent => {
  let next = makeOpponent(yourName);
  while (list.some((p) => p.name === next.name)) next = makeOpponent(yourName);
  return { ...next, bot: true };
};

export default function CarromChallengeList({ yourName, disabled, tr, onAccept, lobby }: Props) {
  const [players, setPlayers] = useState<Opponent[]>([]);
  const [waiting, setWaiting] = useState<string | null>(null);
  const [declined, setDeclined] = useState<string[]>([]);
  const waitingRef = useRef<string | null>(null);
  const timer = useRef(0);
  const acceptRef = useRef(onAccept);
  acceptRef.current = onAccept;

  useEffect(() => {
    const first: Opponent[] = [];
    while (first.length < LIST_SIZE) first.push(newPlayer(yourName, first));
    setPlayers(first);
    const swap = window.setInterval(() => {
      setPlayers((list) => {
        const next = newPlayer(yourName, list);
        const free = list.map((p, i) => (p.name === waitingRef.current ? -1 : i)).filter((i) => i >= 0);
        const out = free[Math.floor(Math.random() * free.length)];
        return list.map((p, i) => (i === out ? next : p));
      });
    }, SWAP_MS);
    return () => {
      window.clearInterval(swap);
      window.clearTimeout(timer.current); // the menu was left: a pending challenge is dropped
      waitingRef.current = null;
    };
  }, [yourName]);

  const challenge = (p: Opponent) => {
    if (waitingRef.current || disabled) return;
    waitingRef.current = p.name;
    setWaiting(p.name);
    timer.current = window.setTimeout(() => {
      waitingRef.current = null;
      setWaiting(null);
      if (Math.random() < ACCEPT_CHANCE) acceptRef.current(p);
      else setDeclined((list) => [...list, p.name]);
    }, 2000 + Math.floor(Math.random() * 3000));
  };

  return (
    <section
      aria-label={tr("Challenge a player", "চ্যালেঞ্জ করুন")}
      className="flex w-full max-w-[430px] flex-col rounded-3xl border border-[color:var(--t-line-2)] bg-[color:var(--t-card)] p-4 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)] md:w-[310px]"
    >
      <h3 className="flex items-center gap-2 text-[17px] font-extrabold text-[color:var(--t-ink)]">
        <Swords size={18} /> {tr("Challenge a player", "চ্যালেঞ্জ করুন")}
      </h3>
      <label className="mt-1 flex cursor-pointer items-center gap-2 text-[12px] text-[color:var(--t-muted)]">
        <input type="checkbox" checked={!lobby.hidden} onChange={(e) => void lobby.setVisible(e.target.checked)} />
        {tr("Show me to other players", "অন্য প্লেয়ারদের কাছে আমাকে দেখান")}
      </label>
      <p className="mt-1 text-[11px] leading-4 text-[color:var(--t-muted)]">
        {tr("Online challenge: entry fee ৳10,000, the winner gets ৳20,000.", "অনলাইন চ্যালেঞ্জ: এন্ট্রি ফি ৳১০,০০০, বিজয়ী পাবেন ৳২০,০০০।")}
      </p>
      {lobby.outgoing?.status === "pending" ? (
        <p role="status" className="mt-2 flex items-center justify-between gap-2 text-[12.5px] font-semibold text-[color:var(--t-ink)]">
          {tr(`Waiting for ${lobby.outgoing.name}…`, `${lobby.outgoing.name}-এর উত্তরের অপেক্ষা…`)}
          <button type="button" onClick={() => void lobby.cancel(lobby.outgoing!.id)} className="cursor-pointer underline">
            {tr("Cancel", "বাতিল")}
          </button>
        </p>
      ) : lobby.outgoing?.status === "starting" ? (
        <p role="status" className="mt-2 text-[12.5px] font-semibold text-[color:var(--t-accent)]">
          {tr("Preparing your online board…", "আপনার অনলাইন বোর্ড তৈরি হচ্ছে…")}
        </p>
      ) : lobby.outgoing?.status === "accepted" || lobby.outgoing?.status === "declined" ? (
        <p role="status" className="mt-2 text-[12.5px] font-semibold text-[color:var(--t-accent)]">
          {lobby.outgoing.status === "accepted"
            ? tr(`${lobby.outgoing.name} accepted! Starting your online match…`, `${lobby.outgoing.name} রাজি হয়েছে! অনলাইন ম্যাচ শুরু হচ্ছে…`)
            : lobby.outgoing.failReason === "coins" && lobby.outgoing.failedSide === "from"
              ? tr("You do not have enough game coins for this match.", "এই ম্যাচের জন্য আপনার পর্যাপ্ত গেম কয়েন নেই।")
              : lobby.outgoing.failReason === "coins"
                ? tr(`${lobby.outgoing.name} does not have enough game coins.`, `${lobby.outgoing.name}-এর পর্যাপ্ত গেম কয়েন নেই।`)
                : lobby.outgoing.failReason === "busy"
                  ? tr(`${lobby.outgoing.name} is already in another match.`, `${lobby.outgoing.name} এখন অন্য ম্যাচে আছেন।`)
                  : tr(`${lobby.outgoing.name} declined.`, `${lobby.outgoing.name} রাজি হয়নি।`)}
        </p>
      ) : null}
      {lobby.notice ? (
        <p role="alert" className="mt-2 flex items-center justify-between gap-2 text-[12.5px] font-semibold text-[color:var(--t-accent)]">
          {lobby.notice === "coins"
            ? tr("You do not have enough game coins (৳10,000 needed).", "আপনার পর্যাপ্ত গেম কয়েন নেই (৳১০,০০০ লাগবে)।")
            : lobby.notice === "opponent-coins"
              ? tr("Your opponent does not have enough game coins.", "প্রতিপক্ষের পর্যাপ্ত গেম কয়েন নেই।")
              : lobby.notice === "opponent-busy"
                ? tr("Your opponent is already in another match.", "প্রতিপক্ষ এখন অন্য ম্যাচে আছেন।")
                : lobby.notice === "busy"
                  ? tr("You already have a match in progress.", "আপনার একটি ম্যাচ চলছে।")
                  : lobby.notice === "waiting"
                    ? tr("Wait for the current challenge to be answered first.", "আগের চ্যালেঞ্জের উত্তরের জন্য অপেক্ষা করুন।")
                    : lobby.notice === "declined"
                      ? tr("This player declined recently. Try again in a minute.", "এই প্লেয়ার একটু আগে রাজি হননি। এক মিনিট পরে চেষ্টা করুন।")
                      : tr("This challenge is no longer available.", "এই চ্যালেঞ্জটি আর নেই।")}
          <button type="button" onClick={() => lobby.clearNotice()} className="cursor-pointer underline">
            {tr("OK", "ঠিক আছে")}
          </button>
        </p>
      ) : null}
      <ul className="mt-2 max-h-[420px] min-h-0 space-y-1.5 overflow-y-auto">
        {lobby.players.map((p) => (
          <li key={p.id} className="flex items-center gap-2.5 rounded-xl border border-[color:var(--t-line-2)] px-2.5 py-1.5">
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[color:var(--t-ink)] text-[13px] font-bold text-[color:var(--t-card)]">
              {p.name.slice(0, 2).toUpperCase()}
              <i className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-[color:var(--t-card)] ${p.busy ? "bg-amber-500" : "bg-emerald-500"}`} />
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <b className="block truncate text-[13.5px] text-[color:var(--t-ink)]">{p.name}</b>
              <span className="text-[11.5px] text-[color:var(--t-muted)]">{p.busy ? tr("Playing", "খেলছে") : tr("Online", "অনলাইন")}</span>
            </span>
            <button
              type="button"
              disabled={p.busy || lobby.outgoing?.status === "pending" || lobby.outgoing?.status === "starting" || lobby.outgoing?.status === "accepted"}
              onClick={() => void lobby.challenge(p.id)}
              className="shrink-0 cursor-pointer rounded-lg bg-[color:var(--t-accent)] px-2.5 py-1.5 text-[12.5px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
            >
              {tr("Challenge", "চ্যালেঞ্জ")}
            </button>
          </li>
        ))}
        {players.map((p) => {
          const no = declined.includes(p.name);
          return (
            <li key={p.name} className="flex items-center gap-2.5 rounded-xl border border-[color:var(--t-line)] px-2.5 py-1.5">
              <span className="relative shrink-0">
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[13px] font-bold text-white"
                  style={{ background: `linear-gradient(180deg, hsl(${p.hue} 45% 42%), hsl(${p.hue} 50% 24%))` }}
                >
                  {p.initials}
                </span>
                <i className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-[color:var(--t-card)]" />
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <b className="block truncate text-[13.5px] text-[color:var(--t-ink)]">{tr(p.name, p.nameBn)}</b>
                <span className="text-[11.5px] text-[color:var(--t-muted)]">
                  {no ? tr("Declined", "রাজি হয়নি") : tr("Online", "অনলাইন")}
                </span>
              </span>
              <button
                type="button"
                disabled={disabled || no || waiting !== null}
                onClick={() => challenge(p)}
                className="shrink-0 cursor-pointer rounded-lg bg-[color:var(--t-accent)] px-2.5 py-1.5 text-[12.5px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
              >
                {waiting === p.name ? tr("Waiting…", "অপেক্ষা…") : tr("Challenge", "চ্যালেঞ্জ")}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
