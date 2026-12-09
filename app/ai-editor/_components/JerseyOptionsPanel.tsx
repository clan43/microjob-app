"use client";
import React, { useMemo, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { useAiEditorText } from "./aiEditorI18n";
import {
  EMPTY_JERSEY,
  cleanJerseyName,
  cleanJerseyNumber,
  findTeam,
  teamsFor,
  type JerseyOptions,
  type JerseySport,
  type JerseyTeam,
} from "./jerseyData";

const RANK_LABEL: Record<number, string> = { 1: "Champions", 2: "Runner-up", 3: "3rd place", 4: "4th place" };

function Swatch({ colors }: { colors: [string, string] }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block h-5 w-5 shrink-0 rounded-full border border-stone-300 shadow-sm"
      style={{ background: `linear-gradient(135deg, ${colors[0]} 0 50%, ${colors[1]} 50% 100%)` }}
    />
  );
}

/**
 * Shown inside the clothing library when a jersey (football / cricket) is picked.
 * A country dropdown with search, home/away kit, player name, number and an optional flag patch.
 */
export function JerseyOptionsPanel({
  sport,
  value,
  onChange,
}: {
  sport: JerseySport;
  value: JerseyOptions;
  onChange: (next: JerseyOptions) => void;
}) {
  const { t } = useAiEditorText();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const teams = useMemo(() => teamsFor(sport), [sport]);
  const selected = findTeam(sport, value.teamId);
  const kit = selected ? (value.kit === "away" ? selected.away : selected.home) : null;

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      const found = teams.filter((team) => team.en.toLowerCase().includes(q) || team.bn.includes(query.trim()));
      return [{ title: "", items: found }];
    }
    const top = teams.filter((team) => team.wc2026).sort((a, b) => (a.wc2026 as number) - (b.wc2026 as number));
    const popular = teams.filter((team) => !team.wc2026 && team.popular);
    const rest = teams.filter((team) => !team.wc2026 && !team.popular).sort((a, b) => a.en.localeCompare(b.en));
    const out: { title: string; items: JerseyTeam[] }[] = [];
    if (top.length) out.push({ title: "World Cup 2026 top teams", items: top });
    if (popular.length) out.push({ title: "Popular teams", items: popular });
    if (rest.length) out.push({ title: "All countries", items: rest });
    return out;
  }, [teams, query]);

  const pick = (team: JerseyTeam) => {
    onChange({ ...value, teamId: team.id });
    setOpen(false);
    setQuery("");
  };
  const clear = () => onChange({ ...EMPTY_JERSEY });

  const fieldClass =
    "w-full rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] px-3 py-2 text-sm font-semibold text-[color:var(--t-ink)] outline-none focus:ring-2 focus:ring-[color:var(--t-accent)]/40";

  return (
    <div className="mb-3 rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-3">
      <p className="mb-2 text-sm font-semibold text-[color:var(--t-ink)]">{t("Jersey details")}</p>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center gap-2 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] px-3 py-2 text-left text-sm font-semibold text-[color:var(--t-ink)] hover:border-[color:var(--t-accent)]/60"
      >
        {kit ? <Swatch colors={kit.swatch} /> : null}
        <span className="min-w-0 flex-1 truncate">{selected ? selected.bn : t("Choose a country")}</span>
        <ChevronDown size={16} className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="mt-2 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)]">
          <div className="flex items-center gap-2 border-b border-[color:var(--t-line)] px-3 py-2">
            <Search size={15} className="shrink-0 text-stone-400" />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("Search country")}
              className="w-full bg-transparent text-sm font-semibold text-[color:var(--t-ink)] outline-none placeholder:text-stone-400"
            />
          </div>
          <div className="max-h-48 overflow-y-auto overscroll-contain py-1">
            {groups.every((group) => group.items.length === 0) && (
              <p className="px-3 py-3 text-sm text-stone-500">{t("No country found")}</p>
            )}
            {groups.map((group) =>
              group.items.length === 0 ? null : (
                <div key={group.title || "results"}>
                  {group.title && (
                    <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wide text-stone-500">{t(group.title)}</p>
                  )}
                  {group.items.map((team) => {
                    const active = team.id === value.teamId;
                    return (
                      <button
                        key={team.id}
                        type="button"
                        onClick={() => pick(team)}
                        className={`flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left text-sm font-semibold hover:bg-[color:var(--t-hover)] ${active ? "bg-[color:var(--t-highlight)]" : ""}`}
                      >
                        <Swatch colors={team.home.swatch} />
                        <span className="min-w-0 flex-1 truncate">{team.bn}</span>
                        {team.wc2026 && (
                          <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                            {t(RANK_LABEL[team.wc2026])}
                          </span>
                        )}
                        {active && <Check size={14} className="shrink-0 text-[color:var(--t-accent)]" />}
                      </button>
                    );
                  })}
                </div>
              ),
            )}
          </div>
        </div>
      )}

      {selected && (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {(["home", "away"] as const).map((side) => {
              const active = value.kit === side;
              const sideKit = side === "home" ? selected.home : selected.away;
              return (
                <button
                  key={side}
                  type="button"
                  onClick={() => onChange({ ...value, kit: side })}
                  className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-bold transition ${
                    active
                      ? "border-[color:var(--t-accent)] bg-[color:var(--t-highlight)] ring-2 ring-[color:var(--t-accent)]/30"
                      : "border-[color:var(--t-line)] bg-[color:var(--t-card)] hover:bg-[color:var(--t-hover)]"
                  }`}
                >
                  <Swatch colors={sideKit.swatch} />
                  {t(side === "home" ? "Home kit" : "Away kit")}
                </button>
              );
            })}
          </div>

          <div className="mt-3 grid grid-cols-[1fr_96px] gap-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-stone-500">{t("Player name (optional)")}</span>
              <input
                value={value.name}
                maxLength={14}
                onChange={(event) => onChange({ ...value, name: cleanJerseyName(event.target.value) })}
                placeholder="RAHIM"
                className={fieldClass}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-stone-500">{t("Jersey number")}</span>
              <input
                value={value.number}
                inputMode="numeric"
                maxLength={2}
                onChange={(event) => onChange({ ...value, number: cleanJerseyNumber(event.target.value) })}
                placeholder="10"
                className={fieldClass}
              />
            </label>
          </div>

          <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm font-semibold text-[color:var(--t-ink)]">
            <input
              type="checkbox"
              checked={value.flag}
              onChange={(event) => onChange({ ...value, flag: event.target.checked })}
              className="h-4 w-4 cursor-pointer accent-[color:var(--t-accent)]"
            />
            {t("Small flag patch on the chest")}
          </label>

          <p className="mt-2 text-xs leading-5 text-stone-500">{t("Name and number appear on the front of the jersey. Official crests and brand logos are never added.")}</p>

          <button
            type="button"
            onClick={clear}
            className="mt-2 inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-red-600 hover:underline"
          >
            <X size={12} />
            {t("Remove country and use a plain color")}
          </button>
        </>
      )}
    </div>
  );
}
