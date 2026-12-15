"use client";

import { useState } from "react";
import { ArrowLeft, Bot, ChevronRight, Gamepad2, Users } from "lucide-react";
import CarromBotPanel from "./CarromBotPanel";
import CarromPlayersPanel from "./CarromPlayersPanel";

// Add every new game here: it gets its own card, and its own sections inside.
const GAMES = [
  { key: "carrom", name: "Carrom", nameBn: "ক্যারাম", blurb: "Players' coins & strikers, and the bot's skill" },
] as const;

type GameKey = (typeof GAMES)[number]["key"];
type CarromSection = "players" | "bot";

const SECTIONS: { key: CarromSection; label: string; icon: typeof Users }[] = [
  { key: "players", label: "Players (coins & strikers)", icon: Users },
  { key: "bot", label: "Bot controls", icon: Bot },
];

export default function GamesPanel() {
  const [game, setGame] = useState<GameKey | null>(null);
  const [section, setSection] = useState<CarromSection>("players");

  if (!game) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-slate-600">যে গেমটা ম্যানেজ করতে চান সেটায় ক্লিক করুন।</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {GAMES.map((g) => (
            <button
              key={g.key}
              type="button"
              onClick={() => setGame(g.key)}
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-emerald-500 hover:bg-emerald-50"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700"><Gamepad2 size={22} /></span>
              <span className="min-w-0 flex-1">
                <b className="block text-sm text-slate-900">{g.name} · {g.nameBn}</b>
                <span className="block text-xs text-slate-500">{g.blurb}</span>
              </span>
              <ChevronRight size={18} className="text-slate-400" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setGame(null)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">
          <ArrowLeft size={14} /> All games
        </button>
        <h2 className="mr-2 text-base font-bold text-slate-900">Carrom · ক্যারাম</h2>
        {SECTIONS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setSection(key)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${section === key ? "border-emerald-500 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>
      {section === "players" ? <CarromPlayersPanel /> : <CarromBotPanel />}
    </div>
  );
}
