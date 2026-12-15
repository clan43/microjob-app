// app/games/carrom/CarromDecor.tsx
"use client";

import React from "react";

/**
 * Pure decoration for the carrom room: colourful gaming SVGs, glows and patterns.
 * Everything here is aria-hidden + pointer-events-none, so it never touches gameplay.
 */

const SH = "url(#cd-sh)";

/** n-pointed star polygon */
const star = (cx: number, cy: number, ro: number, ri: number, n: number) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const r = i % 2 ? ri : ro;
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");

/* ------------------------------------------------------------------ */
/* Shared gradients / filters (rendered once, referenced by id)        */
/* ------------------------------------------------------------------ */
function DecorDefs() {
  const lin = (id: string, a: string, b: string, c?: string) => (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor={a} />
      {c && <stop offset=".55" stopColor={b} />}
      <stop offset="1" stopColor={c ?? b} />
    </linearGradient>
  );
  const rad = (id: string, a: string, b: string) => (
    <radialGradient id={id} cx=".38" cy=".32" r=".85">
      <stop offset="0" stopColor={a} />
      <stop offset="1" stopColor={b} />
    </radialGradient>
  );
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" focusable="false">
      <defs>
        {lin("cd-gold", "#FFF3C0", "#F5B93A", "#B7791F")}
        {lin("cd-magenta", "#FF7AB6", "#E0309A", "#8E1B8F")}
        {lin("cd-cyan", "#7CF3E2", "#16B8D4", "#0A6FA3")}
        {lin("cd-violet", "#C4B0FF", "#8B5CF6", "#4C1D95")}
        {lin("cd-orange", "#FFD08A", "#FB8A2E", "#C2410C")}
        {rad("cd-white", "#FFFFFF", "#E7CFA0")}
        {rad("cd-black", "#7A7774", "#0A0808")}
        {rad("cd-red", "#FF9AA0", "#A80E27")}
        <radialGradient id="cd-glow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#FFE9A8" stopOpacity=".55" />
          <stop offset="1" stopColor="#FFE9A8" stopOpacity="0" />
        </radialGradient>
        <filter id="cd-sh" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#000" floodOpacity=".45" />
        </filter>
      </defs>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Glyphs (all drawn in a 100 x 100 box)                               */
/* ------------------------------------------------------------------ */
type GlyphKind =
  | "white"
  | "black"
  | "queen"
  | "gold"
  | "striker"
  | "dice-magenta"
  | "dice-cyan"
  | "dice-orange"
  | "pad-cyan"
  | "pad-violet"
  | "trophy"
  | "crown"
  | "spark-gold"
  | "spark-cyan"
  | "spark-magenta";

function Coin({ fill, edge, ring, shine = 0.5 }: { fill: string; edge: string; ring: string; shine?: number }) {
  return (
    <g filter={SH}>
      <circle cx={50} cy={50} r={44} fill={fill} />
      <circle cx={50} cy={50} r={44} fill="none" stroke={edge} strokeWidth={3} />
      <circle cx={50} cy={50} r={32} fill="none" stroke={ring} strokeWidth={2} />
      <circle cx={50} cy={50} r={32} fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={1} strokeDasharray="2 4" />
      <circle cx={50} cy={50} r={18} fill="none" stroke={ring} strokeWidth={1.6} />
      <ellipse cx={37} cy={30} rx={17} ry={8} fill="#fff" opacity={shine} transform="rotate(-32 37 30)" />
    </g>
  );
}

function Dice({ grad }: { grad: string }) {
  const pips: [number, number][] = [
    [32, 32],
    [68, 32],
    [50, 50],
    [32, 68],
    [68, 68],
  ];
  return (
    <g filter={SH}>
      <rect x={10} y={10} width={80} height={80} rx={20} fill={`url(#${grad})`} />
      <rect x={10} y={10} width={80} height={80} rx={20} fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={2} />
      {pips.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={7} fill="#fff" />
      ))}
      <ellipse cx={34} cy={20} rx={20} ry={6} fill="#fff" opacity={0.28} />
    </g>
  );
}

function Pad({ grad }: { grad: string }) {
  return (
    <g filter={SH} transform="translate(0 -6)">
      <path
        d="M26 34 H74 C86 34 94 46 96 62 C97 72 92 78 85 78 C78 78 74 72 70 66 H30 C26 72 22 78 15 78 C8 78 3 72 4 62 C6 46 14 34 26 34 Z"
        fill={`url(#${grad})`}
      />
      <path
        d="M26 34 H74 C86 34 94 46 96 62 C97 72 92 78 85 78 C78 78 74 72 70 66 H30 C26 72 22 78 15 78 C8 78 3 72 4 62 C6 46 14 34 26 34 Z"
        fill="none"
        stroke="#fff"
        strokeOpacity={0.5}
        strokeWidth={2}
      />
      <path d="M25 42 H31 V49 H38 V55 H31 V62 H25 V55 H18 V49 H25 Z" fill="#fff" opacity={0.92} />
      <circle cx={70} cy={45} r={4.4} fill="#FFD166" />
      <circle cx={78} cy={52} r={4.4} fill="#FF5C8A" />
      <circle cx={70} cy={59} r={4.4} fill="#5EEAD4" />
      <circle cx={62} cy={52} r={4.4} fill="#A78BFA" />
      <ellipse cx={40} cy={39} rx={14} ry={3.5} fill="#fff" opacity={0.3} />
    </g>
  );
}

function Trophy() {
  return (
    <g filter={SH}>
      <path d="M30 20 H17 C15 36 22 46 33 48" fill="none" stroke="#E2A52B" strokeWidth={5} strokeLinecap="round" />
      <path d="M70 20 H83 C85 36 78 46 67 48" fill="none" stroke="#E2A52B" strokeWidth={5} strokeLinecap="round" />
      <path d="M30 12 H70 V38 C70 54 60 62 50 62 C40 62 30 54 30 38 Z" fill="url(#cd-gold)" />
      <path d="M30 12 H70 V38 C70 54 60 62 50 62 C40 62 30 54 30 38 Z" fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={1.6} />
      <rect x={44} y={61} width={12} height={14} fill="#E2A52B" />
      <rect x={32} y={74} width={36} height={11} rx={4} fill="url(#cd-gold)" />
      <rect x={32} y={74} width={36} height={11} rx={4} fill="none" stroke="#fff" strokeOpacity={0.5} strokeWidth={1.4} />
      <polygon points={star(50, 34, 11, 4.6, 5)} fill="#fff" opacity={0.92} />
      <path d="M36 18 V36" stroke="#fff" strokeOpacity={0.5} strokeWidth={3} strokeLinecap="round" />
    </g>
  );
}

function Crown() {
  return (
    <g filter={SH}>
      <path d="M12 70 L8 30 L32 50 L50 22 L68 50 L92 30 L88 70 Z" fill="url(#cd-gold)" />
      <path d="M12 70 L8 30 L32 50 L50 22 L68 50 L92 30 L88 70 Z" fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={1.8} />
      <rect x={12} y={72} width={76} height={12} rx={5} fill="url(#cd-gold)" />
      <circle cx={8} cy={30} r={5} fill="#FF5C8A" />
      <circle cx={50} cy={22} r={5.5} fill="#5EEAD4" />
      <circle cx={92} cy={30} r={5} fill="#FF5C8A" />
      <circle cx={30} cy={78} r={3} fill="#fff" opacity={0.9} />
      <circle cx={50} cy={78} r={3} fill="#fff" opacity={0.9} />
      <circle cx={70} cy={78} r={3} fill="#fff" opacity={0.9} />
    </g>
  );
}

function Spark({ grad }: { grad: string }) {
  return (
    <g>
      <path
        d="M50 0 C54 30 70 46 100 50 C70 54 54 70 50 100 C46 70 30 54 0 50 C30 46 46 30 50 0 Z"
        fill={`url(#${grad})`}
      />
      <circle cx={50} cy={50} r={6} fill="#fff" opacity={0.9} />
    </g>
  );
}

function Glyph({ k }: { k: GlyphKind }) {
  switch (k) {
    case "white":
      return <Coin fill="url(#cd-white)" edge="#B58B4B" ring="#C9A468" />;
    case "black":
      return <Coin fill="url(#cd-black)" edge="#2B2928" ring="#6E6A68" shine={0.3} />;
    case "queen":
      return <Coin fill="url(#cd-red)" edge="#7A0B1C" ring="#FFB3B8" shine={0.45} />;
    case "gold":
      return (
        <g>
          <Coin fill="url(#cd-gold)" edge="#8A5A12" ring="#FFF3C4" shine={0.55} />
          <polygon points={star(50, 51, 17, 7.5, 5)} fill="#8A5A12" opacity={0.85} />
        </g>
      );
    case "striker":
      return (
        <g>
          <Coin fill="url(#cd-white)" edge="#B58B4B" ring="#C9A468" />
          <polygon points={star(50, 50, 25, 10, 8)} fill="#C21F2E" />
          <circle cx={50} cy={50} r={5} fill="#FFE9A8" />
        </g>
      );
    case "dice-magenta":
      return <Dice grad="cd-magenta" />;
    case "dice-cyan":
      return <Dice grad="cd-cyan" />;
    case "dice-orange":
      return <Dice grad="cd-orange" />;
    case "pad-cyan":
      return <Pad grad="cd-cyan" />;
    case "pad-violet":
      return <Pad grad="cd-violet" />;
    case "trophy":
      return <Trophy />;
    case "crown":
      return <Crown />;
    case "spark-gold":
      return <Spark grad="cd-gold" />;
    case "spark-cyan":
      return <Spark grad="cd-cyan" />;
    case "spark-magenta":
      return <Spark grad="cd-magenta" />;
  }
}

/** A glyph placed inside a bigger SVG scene */
function At({ k, x, y, size, rot = 0 }: { k: GlyphKind; x: number; y: number; size: number; rot?: number }) {
  return (
    <svg x={x} y={y} width={size} height={size} viewBox="0 0 100 100" overflow="visible">
      <g transform={`rotate(${rot} 50 50)`}>
        <Glyph k={k} />
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Items floating on the backdrop                                      */
/* ------------------------------------------------------------------ */
interface Item {
  k: GlyphKind;
  x: number; // % of the room (centre of the item)
  y: number;
  s: number; // px at a 1920 wide screen; it scales down on smaller ones
  r?: number;
  d?: number; // animation delay (s)
  t?: number; // animation duration (s)
  g: "gutter" | "mobile"; // gutter: free space beside the board on wide screens, mobile: small screens
}

const ITEMS: Item[] = [
  // left of the board
  { k: "white", x: 22.5, y: 13, s: 70, r: -12, d: 0, t: 7, g: "gutter" },
  { k: "spark-gold", x: 25, y: 23, s: 26, d: 1, t: 5, g: "gutter" },
  { k: "black", x: 21.5, y: 32, s: 56, r: 10, d: 2, t: 8, g: "gutter" },
  { k: "dice-magenta", x: 24.5, y: 46, s: 64, r: 16, d: 1, t: 9, g: "gutter" },
  { k: "spark-cyan", x: 21, y: 55, s: 24, d: 3, t: 6, g: "gutter" },
  { k: "gold", x: 23, y: 64, s: 62, r: -8, d: 3, t: 7, g: "gutter" },
  { k: "dice-orange", x: 25, y: 76, s: 46, r: -18, d: 0.5, t: 8, g: "gutter" },
  { k: "striker", x: 22.5, y: 87, s: 68, d: 2, t: 8, g: "gutter" },
  // right of the board
  { k: "crown", x: 78, y: 11, s: 76, r: 10, d: 0.5, t: 8, g: "gutter" },
  { k: "spark-magenta", x: 75.5, y: 21, s: 26, d: 2, t: 5, g: "gutter" },
  { k: "queen", x: 77, y: 30, s: 66, r: -6, d: 1, t: 7, g: "gutter" },
  { k: "pad-violet", x: 77, y: 45, s: 104, r: -10, d: 2, t: 9, g: "gutter" },
  { k: "white", x: 78.5, y: 58, s: 52, r: 20, d: 0, t: 7, g: "gutter" },
  { k: "spark-gold", x: 75.5, y: 66, s: 26, d: 1.5, t: 6, g: "gutter" },
  { k: "trophy", x: 77.5, y: 77, s: 82, r: 8, d: 3, t: 9, g: "gutter" },
  { k: "black", x: 76, y: 91, s: 50, r: -14, d: 1, t: 8, g: "gutter" },
  // phones / tablets: a few sparkles around the edges
  { k: "spark-gold", x: 5, y: 3, s: 54, d: 0, t: 5, g: "mobile" },
  { k: "spark-cyan", x: 95, y: 5, s: 60, d: 1, t: 6, g: "mobile" },
  { k: "spark-magenta", x: 4, y: 50, s: 42, d: 2, t: 5, g: "mobile" },
  { k: "spark-gold", x: 96, y: 62, s: 46, d: 1, t: 6, g: "mobile" },
  { k: "spark-cyan", x: 6, y: 97, s: 52, d: 3, t: 5, g: "mobile" },
  { k: "spark-magenta", x: 94, y: 96, s: 56, d: 0.5, t: 6, g: "mobile" },
];

/* diamond pattern tile (very faint gold) */
const TILE_SVG =
  "<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64'>" +
  "<path d='M32 6 L58 32 L32 58 L6 32 Z' fill='none' stroke='#F6DFA4' stroke-opacity='.07' stroke-width='1.2'/>" +
  "<circle cx='32' cy='32' r='2.2' fill='#F6DFA4' fill-opacity='.11'/>" +
  "<circle cx='0' cy='0' r='1.6' fill='#5EEAD4' fill-opacity='.12'/>" +
  "<circle cx='64' cy='0' r='1.6' fill='#FF7AB6' fill-opacity='.12'/>" +
  "<circle cx='0' cy='64' r='1.6' fill='#FF7AB6' fill-opacity='.12'/>" +
  "<circle cx='64' cy='64' r='1.6' fill='#5EEAD4' fill-opacity='.12'/>" +
  "</svg>";
const TILE = `url("data:image/svg+xml,${encodeURIComponent(TILE_SVG)}")`;

const GLOWS = [
  "radial-gradient(640px 440px at 7% 6%, rgba(255,64,160,.24), transparent 70%)",
  "radial-gradient(600px 440px at 95% 8%, rgba(255,196,64,.20), transparent 70%)",
  "radial-gradient(680px 480px at 93% 97%, rgba(34,211,238,.22), transparent 70%)",
  "radial-gradient(600px 460px at 5% 95%, rgba(139,92,246,.26), transparent 70%)",
  "radial-gradient(420px 420px at 50% 50%, rgba(255,233,168,.10), transparent 70%)",
].join(",");

/** Everything behind the game: glows, pattern, spotlight rings, floating pieces, vignette. */
export function CarromBackdrop() {
  return (
    <div aria-hidden="true" className="cd-layer pointer-events-none absolute inset-0 z-0 overflow-hidden">
      <style>{`
        .cd-gutter { display: none; }
        @media (min-width: 1280px) and (min-height: 621px) { .cd-gutter { display: block; } }
        @media (min-width: 1024px) { .cd-mobile { display: none; } }
        @keyframes cd-bob { 0%, 100% { transform: translateY(0) rotate(0deg); } 50% { transform: translateY(-9px) rotate(3deg); } }
        @keyframes cd-twinkle { 0%, 100% { opacity: .95; transform: scale(1) rotate(0deg); } 50% { opacity: .45; transform: scale(.78) rotate(18deg); } }
        @keyframes cd-spin { to { transform: translate(-50%, -50%) rotate(360deg); } }
        @media (prefers-reduced-motion: no-preference) {
          .cd-float { animation: cd-bob 7s ease-in-out infinite; will-change: transform; }
          .cd-spark { animation: cd-twinkle 5s ease-in-out infinite; will-change: transform, opacity; }
        }
        @media (min-width: 1024px) and (prefers-reduced-motion: no-preference) {
          .cd-orbit { animation: cd-spin 120s linear infinite; will-change: transform; }
        }
      `}</style>

      <DecorDefs />

      {/* colour glows */}
      <div className="absolute inset-0" style={{ background: GLOWS }} />
      {/* faint diamond pattern */}
      <div className="absolute inset-0" style={{ backgroundImage: TILE, backgroundSize: "64px 64px" }} />

      {/* spotlight rings behind the board */}
      <svg
        className="cd-orbit absolute left-1/2 top-1/2"
        style={{ height: "135%", aspectRatio: "1 / 1", transform: "translate(-50%, -50%)" }}
        viewBox="0 0 200 200"
      >
        <circle cx={100} cy={100} r={96} fill="none" stroke="#F6DFA4" strokeOpacity={0.13} strokeWidth={0.7} />
        <circle cx={100} cy={100} r={84} fill="none" stroke="#F6DFA4" strokeOpacity={0.1} strokeWidth={0.5} strokeDasharray="1.5 3.5" />
        <circle cx={100} cy={100} r={72} fill="none" stroke="#5EEAD4" strokeOpacity={0.14} strokeWidth={1.4} strokeDasharray="38 90" strokeLinecap="round" />
        <circle cx={100} cy={100} r={60} fill="none" stroke="#FF7AB6" strokeOpacity={0.16} strokeWidth={1.4} strokeDasharray="30 70" strokeLinecap="round" />
        <circle cx={100} cy={100} r={48} fill="none" stroke="#F6DFA4" strokeOpacity={0.1} strokeWidth={0.5} />
      </svg>

      {/* floating game pieces */}
      {ITEMS.map((it, i) => {
        const w = `clamp(${Math.round(it.s * 0.58)}px, ${(it.s / 19.2).toFixed(2)}vw, ${it.s}px)`;
        const isSpark = it.k.startsWith("spark");
        return (
          <div
            key={i}
            className={it.g === "gutter" ? "cd-gutter absolute" : "cd-mobile absolute"}
            style={{
              left: `${it.x}%`,
              top: `${it.y}%`,
              width: w,
              height: w,
              transform: `translate(-50%, -50%) rotate(${it.r ?? 0}deg)`,
              opacity: it.g === "mobile" ? 0.55 : 1,
            }}
          >
            <div
              className={isSpark ? "cd-spark h-full w-full" : "cd-float h-full w-full"}
              style={{ animationDelay: `${it.d ?? 0}s`, animationDuration: `${it.t ?? 7}s` }}
            >
              <svg viewBox="0 0 100 100" className="block h-full w-full" overflow="visible">
                <Glyph k={it.k} />
              </svg>
            </div>
          </div>
        );
      })}

      {/* soft vignette + inner gold rim */}
      <div
        className="absolute inset-0"
        style={{
          background: "radial-gradient(ellipse 85% 85% at 50% 50%, transparent 55%, rgba(0,0,0,.38) 100%)",
          boxShadow: "inset 0 0 0 1px rgba(246,223,164,.16), inset 0 0 0 6px rgba(0,0,0,.12)",
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Art that fills the empty space inside the side panels               */
/* ------------------------------------------------------------------ */
const RAYS = Array.from({ length: 14 }, (_, i) => {
  const a0 = (i / 14) * Math.PI * 2;
  const a1 = a0 + (Math.PI * 2) / 28;
  const R = 118;
  const p = (a: number) => `${(120 + R * Math.cos(a)).toFixed(1)},${(120 + R * Math.sin(a)).toFixed(1)}`;
  return `120,120 ${p(a0)} ${p(a1)}`;
});

/** Right panel: trophy scene */
export function ArtTrophy() {
  return (
    <svg viewBox="0 0 240 240" className="block" style={{ height: "100%", maxHeight: 270, width: "100%", maxWidth: 270 }} aria-hidden="true">
      <circle cx={120} cy={118} r={112} fill="url(#cd-glow)" />
      <g opacity={0.2}>
        {RAYS.map((pts, i) => (
          <polygon key={i} points={pts} fill="url(#cd-gold)" />
        ))}
      </g>
      <circle cx={120} cy={120} r={92} fill="none" stroke="#F6DFA4" strokeOpacity={0.22} strokeWidth={1} strokeDasharray="2 6" />
      <circle cx={120} cy={120} r={74} fill="none" stroke="#FF7AB6" strokeOpacity={0.28} strokeWidth={1.6} strokeDasharray="26 60" strokeLinecap="round" />
      <At k="trophy" x={58} y={28} size={124} />
      <At k="white" x={30} y={158} size={52} rot={-10} />
      <At k="queen" x={96} y={176} size={44} />
      <At k="black" x={152} y={160} size={50} rot={14} />
      <At k="spark-cyan" x={24} y={52} size={26} />
      <At k="spark-magenta" x={196} y={40} size={30} />
      <At k="spark-gold" x={198} y={118} size={20} />
      <At k="spark-gold" x={22} y={116} size={18} />
    </svg>
  );
}

/** Left panel: controller scene */
export function ArtArcade() {
  return (
    <svg viewBox="0 0 240 240" className="block" style={{ height: "100%", maxHeight: 250, width: "100%", maxWidth: 250 }} aria-hidden="true">
      <circle cx={120} cy={120} r={108} fill="url(#cd-glow)" />
      <circle cx={120} cy={120} r={90} fill="none" stroke="#5EEAD4" strokeOpacity={0.28} strokeWidth={1.6} strokeDasharray="30 64" strokeLinecap="round" />
      <circle cx={120} cy={120} r={74} fill="none" stroke="#F6DFA4" strokeOpacity={0.2} strokeWidth={1} strokeDasharray="2 6" />
      <At k="pad-cyan" x={34} y={58} size={172} />
      <At k="dice-magenta" x={150} y={14} size={56} rot={14} />
      <At k="striker" x={16} y={154} size={60} />
      <At k="gold" x={170} y={160} size={50} rot={-10} />
      <At k="dice-orange" x={30} y={20} size={38} rot={-16} />
      <At k="spark-gold" x={110} y={26} size={22} />
      <At k="spark-magenta" x={206} y={100} size={22} />
      <At k="spark-cyan" x={108} y={196} size={20} />
    </svg>
  );
}
