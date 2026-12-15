// app/games/carrom/TakaArt.tsx
// Game money drawn as SVG: a bank note and a banded bundle. Our own design (not a copy of a real note).
"use client";

import { useId, type CSSProperties } from "react";

interface Look {
  paper: [string, string];
  ink: string;
}
const GREEN: Look = { paper: ["#D9F2D5", "#86C79A"], ink: "#14603A" };

function Note({ id, look = GREEN }: { id: string; look?: Look }) {
  const { ink } = look;
  return (
    <g>
      <rect x="1" y="1" width="118" height="62" rx="5" fill={`url(#${id})`} stroke={ink} strokeWidth="1.6" />
      <rect x="6" y="6" width="108" height="52" rx="3" fill="none" stroke={ink} strokeWidth="0.8" strokeDasharray="2.5 1.5" />
      {/* fine engraved rings behind the seal */}
      {[22, 18.5, 15].map((r) => (
        <ellipse key={r} cx="60" cy="32" rx={r * 1.35} ry={r} fill="none" stroke={ink} strokeWidth="0.45" opacity="0.45" />
      ))}
      <circle cx="60" cy="32" r="13" fill="#F4FBEF" stroke={ink} strokeWidth="1.4" />
      <text x="60" y="38.5" textAnchor="middle" fontSize="19" fontWeight="800" fill={ink}>
        ৳
      </text>
      {[
        [14, 17],
        [106, 17],
        [14, 53],
        [106, 53],
      ].map(([x, y]) => (
        <text key={`${x}-${y}`} x={x} y={y} textAnchor="middle" fontSize="10" fontWeight="800" fill={ink}>
          ৳
        </text>
      ))}
      {/* side ornaments and the security thread */}
      <circle cx="24" cy="32" r="7" fill="none" stroke={ink} strokeWidth="0.9" />
      <circle cx="24" cy="32" r="3.5" fill={ink} opacity="0.35" />
      <circle cx="96" cy="32" r="7" fill="none" stroke={ink} strokeWidth="0.9" />
      <circle cx="96" cy="32" r="3.5" fill={ink} opacity="0.35" />
      <rect x="81" y="6" width="2.6" height="52" fill="#E8C24A" opacity="0.85" />
    </g>
  );
}

function Paper({ id, look = GREEN }: { id: string; look?: Look }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={look.paper[0]} />
        <stop offset="1" stopColor={look.paper[1]} />
      </linearGradient>
    </defs>
  );
}

export function TakaNote({ width = 32, className, style }: { width?: number; className?: string; style?: CSSProperties }) {
  const id = useId();
  return (
    <svg aria-hidden="true" viewBox="0 0 120 64" width={width} height={(width * 64) / 120} className={className} style={style}>
      <Paper id={id} />
      <Note id={id} />
    </svg>
  );
}

/** a bundle of notes with a paper band */
export function TakaStack({ width = 56, className }: { width?: number; className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden="true" viewBox="0 -9 144 99" width={width} height={(width * 99) / 144} className={className}>
      <Paper id={id} />
      {/* loose notes fanned behind the bundle */}
      <g transform="translate(12 2) rotate(8 60 32)">
        <Note id={id} />
      </g>
      <g transform="translate(5 9) rotate(-5 60 32)">
        <Note id={id} />
      </g>
      {/* thickness of the bundle */}
      {[84, 80.5, 77].map((y) => (
        <rect key={y} x="8" y={y - 8} width="120" height="10" rx="3" fill="#EAF6E4" stroke="#2F7A4F" strokeWidth="0.9" />
      ))}
      <g transform="translate(8 15)">
        <Note id={id} />
      </g>
      <path d="M86 15.5h17v69h-17z" fill="#F6DFA4" stroke="#9A6209" strokeWidth="1.2" />
      <path d="M90 15.5v69M99 15.5v69" stroke="#C99A45" strokeWidth="0.9" />
    </svg>
  );
}
