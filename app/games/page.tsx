// app/games/page.tsx
"use client";

import Link from "next/link";
import { ArrowRight, Gamepad2, Sparkles } from "lucide-react";
import DashboardNavbar from "../dashboard/_components/DashboardNavbar";
import { DT } from "../dashboard/_components/DashboardText";

/** Small carrom-board illustration used on the Carrom card (pure SVG, no external image). */
function CarromArt() {
  return (
    <svg viewBox="0 0 120 120" className="h-full w-full" aria-hidden="true">
      <rect x="4" y="4" width="112" height="112" rx="14" fill="#8A4B1F" />
      <rect x="10" y="10" width="100" height="100" rx="9" fill="#F3D9A4" />
      <rect x="22" y="22" width="76" height="76" rx="3" fill="none" stroke="#B5762F" strokeWidth="1.4" />
      <circle cx="60" cy="60" r="19" fill="none" stroke="#C0392B" strokeWidth="1.6" />
      <circle cx="60" cy="60" r="5" fill="#C0392B" />
      {[
        [16, 16],
        [104, 16],
        [16, 104],
        [104, 104],
      ].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="6.5" fill="#2B1608" />
      ))}
      {[
        [60, 48, "#1F1F1F"],
        [71, 60, "#FFF6E3"],
        [60, 72, "#1F1F1F"],
        [49, 60, "#FFF6E3"],
        [67, 52, "#FFF6E3"],
        [53, 68, "#1F1F1F"],
      ].map(([cx, cy, fill], i) => (
        <circle key={i} cx={cx as number} cy={cy as number} r="4.2" fill={fill as string} stroke="#00000033" strokeWidth=".6" />
      ))}
      <circle cx="82" cy="86" r="5.6" fill="#E11D48" stroke="#fff" strokeWidth="1" />
    </svg>
  );
}

const GAMES = [
  {
    id: "carrom",
    name: "Carrom",
    description: "Classic carrom board — strike, pocket and win.",
    href: "/games/carrom",
    tag: "New",
  },
];

export default function GamesPage() {
  return (
    <div className="page-font min-h-screen bg-gradient-to-b from-[color:var(--t-bg)] to-[color:var(--t-bg-2)] font-sans text-[color:var(--t-ink)]">
      <DashboardNavbar scaleWithZoom />

      <main className="page-font page-zoom mx-auto w-full max-w-[1800px] space-y-6 px-4 py-5 sm:px-6 sm:py-6">
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
          .page-font.page-font, .page-font.page-font *:not(.font-mono):not(svg):not(svg *) {
            font-family: "Plus Jakarta Sans", "Hind Siliguri", "Noto Sans Bengali", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
            -webkit-font-smoothing: antialiased;
            text-rendering: optimizeLegibility;
          }
          .page-font h1, .page-font h2, .page-font h3 { letter-spacing: -0.01em; }
        `}</style>

        {/* Hero */}
        <section className="relative isolate overflow-hidden rounded-[28px] border border-[color:var(--t-line)] bg-[radial-gradient(ellipse_at_top_left,color-mix(in_srgb,var(--t-accent-border)_30%,transparent),transparent_44%),radial-gradient(ellipse_at_bottom_right,color-mix(in_srgb,var(--t-highlight)_60%,transparent),transparent_42%),linear-gradient(135deg,var(--t-card)_0%,var(--t-bg-3)_100%)] px-4 py-8 shadow-[0_12px_40px_-28px_color-mix(in_srgb,var(--t-ink)_30%,transparent)] sm:px-8 sm:py-10">
          <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[color:var(--t-accent-border)]/30 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 -left-16 h-64 w-64 rounded-full bg-[color:var(--t-highlight)]/50 blur-3xl" />

          <div className="relative mx-auto flex max-w-3xl flex-col items-center text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-[color:var(--t-accent-border)] bg-[color:var(--t-accent-soft)] px-4 py-1.5 text-[12px] font-bold uppercase tracking-[0.12em] text-[color:var(--t-accent)] shadow-sm sm:text-[13px]">
              <Gamepad2 size={15} />
              <DT>{"Seba Lagbe Games"}</DT>
            </div>
            <h1 className="mt-4 text-balance text-[25px] font-extrabold leading-tight tracking-[-0.035em] sm:text-3xl lg:text-[2.35rem]">
              <DT>{"Play, relax and have fun"}</DT>
            </h1>
            <p className="mt-2 max-w-xl text-base leading-7 text-[color:var(--t-ink-3)] sm:text-[17px]">
              <DT>{"Pick a game and start playing right away."}</DT>
            </p>
          </div>
        </section>

        {/* Games grid */}
        <section aria-labelledby="games-heading">
          <div className="mb-3 flex items-center gap-2 text-base font-semibold text-[color:var(--t-ink-3)]">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[color:var(--t-accent)] shadow-[0_0_0_4px_color-mix(in_srgb,var(--t-accent)_12%,transparent)]" />
            <h2 id="games-heading">
              <DT>{"Our games"}</DT>
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {GAMES.map((game) => (
              <Link
                key={game.id}
                href={game.href}
                prefetch
                className="group relative flex flex-col overflow-hidden rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] shadow-sm outline-none transition-all duration-200 hover:-translate-y-1 hover:border-[color:var(--t-accent)] hover:shadow-lg focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
              >
                <div className="relative flex h-44 items-center justify-center bg-gradient-to-br from-[color:var(--t-highlight)] to-[color:var(--t-bg-3)] p-4">
                  <div className="h-full aspect-square transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-2">
                    <CarromArt />
                  </div>
                  {game.tag && (
                    <span className="absolute left-3 top-3 rounded bg-[color:var(--t-accent)] px-2 py-0.5 text-[11px] font-bold uppercase text-white shadow">
                      <DT>{game.tag}</DT>
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-1 p-4">
                  <h3 className="text-lg font-extrabold">
                    <DT>{game.name}</DT>
                  </h3>
                  <p className="text-[14px] leading-6 text-[color:var(--t-ink-3)]">
                    <DT>{game.description}</DT>
                  </p>
                  <span className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-lg bg-[color:var(--t-accent)] px-3.5 py-2 text-[14px] font-semibold text-white shadow-sm transition-colors group-hover:bg-[color:var(--t-accent-dark)]">
                    <DT>{"Play now"}</DT>
                    <ArrowRight size={15} />
                  </span>
                </div>
              </Link>
            ))}

            {/* Placeholder for the next games */}
            <div className="flex min-h-[18rem] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[color:var(--t-muted-2)] bg-[color:var(--t-card)]/60 p-6 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[color:var(--t-accent-border)] bg-[color:var(--t-accent-soft)] text-[color:var(--t-accent)]">
                <Sparkles size={22} />
              </span>
              <h3 className="text-base font-bold">
                <DT>{"More games"}</DT>
              </h3>
              <p className="text-[14px] text-[color:var(--t-ink-3)]">
                <DT>{"Coming soon"}</DT>
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
