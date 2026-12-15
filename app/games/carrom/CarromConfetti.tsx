"use client";

import { useMemo } from "react";

const COLORS = ["#F2B93B", "#E5384A", "#2F7A4F", "#3B82F6", "#FFFFFF", "#C084FC", "#FB923C", "#FFD35C"];

const CSS = `
@keyframes cf-fall {
  0% { top: -8%; opacity: 1; transform: translateX(0) rotate(0deg); }
  85% { opacity: 1; }
  100% { top: 105%; opacity: 0; transform: translateX(var(--dx)) rotate(var(--rot)); }
}
@keyframes cf-glow { 0%,100% { opacity: .35; transform: scale(1); } 50% { opacity: .7; transform: scale(1.08); } }
.cf-piece { position: absolute; top: -8%; will-change: transform, top; animation: cf-fall var(--dur) cubic-bezier(.3,.6,.4,1) var(--delay) both; }
@media (prefers-reduced-motion: reduce) { .cf-piece { display: none; } }
`;

/** falling paper confetti behind the result box. big = the whole game was won */
export function CarromConfetti({ count = 40, big = false }: { count?: number; big?: boolean }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * (big ? 1.8 : 0.7),
        dur: 2.6 + Math.random() * 2.2,
        w: 6 + Math.random() * 7,
        h: 9 + Math.random() * 9,
        color: COLORS[i % COLORS.length],
        dx: (Math.random() - 0.5) * 180,
        rot: 360 + Math.random() * 900,
        round: Math.random() < 0.25,
      })),
    [count, big],
  );
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <style>{CSS}</style>
      {big ? (
        <div
          className="absolute left-1/2 top-1/2 h-[70%] w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ background: "radial-gradient(circle, rgba(255,211,92,.55), rgba(255,211,92,0) 65%)", animation: "cf-glow 2s ease-in-out infinite" }}
        />
      ) : null}
      {pieces.map((p, i) => (
        <i
          key={i}
          className="cf-piece"
          style={
            {
              left: `${p.left}%`,
              width: p.w,
              height: p.round ? p.w : p.h,
              background: p.color,
              borderRadius: p.round ? "9999px" : 2,
              "--dx": `${p.dx}px`,
              "--rot": `${p.rot}deg`,
              "--dur": `${p.dur}s`,
              "--delay": `${p.delay}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
