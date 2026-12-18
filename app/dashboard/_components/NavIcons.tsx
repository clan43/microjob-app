// app/dashboard/_components/NavIcons.tsx
// Shared by the top navbar and the sidebar so both show exactly the same icons.
"use client";
import { useId, type ReactElement } from "react";

/* ------------------------------------------------------------------ */
/* Navbar icons: refined duotone line icons (24px grid, thin round    */
/* strokes + a soft tinted fill). No colored boxes, no gradients -    */
/* the restrained style premium products use.                         */
/* ------------------------------------------------------------------ */
type NavIcon = (props: { size?: number; className?: string }) => ReactElement;

const GLYPH = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;
/** Soft tinted fill used for the "second tone" of each icon. */
const DUO = { fill: "currentColor", fillOpacity: 0.18 } as const;
const DUO_STRONG = { fill: "currentColor", fillOpacity: 0.38 } as const;

/* My Files - folder */
const MyFilesMono: NavIcon = ({ size = 22, className }) => (
  <svg {...GLYPH} width={size} height={size} className={className}>
    <path
      {...DUO}
      d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2.5h7.5A2.5 2.5 0 0 1 21 10v8.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5z"
    />
    <path d="M3 11h18" />
  </svg>
);

/* AI Editor - photo with a sparkle */
const AIEditorMono: NavIcon = ({ size = 22, className }) => (
  <svg {...GLYPH} width={size} height={size} className={className}>
    <path
      {...DUO}
      d="M20 12v5.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-11A2.5 2.5 0 0 1 6.5 4H12"
    />
    <path d="m4 16 4.5-4.5 3.5 3.5 2-2 4.5 4.5" />
    <circle cx="8.5" cy="8.5" r="1.3" fill="currentColor" stroke="none" />
    <path
      fill="currentColor"
      d="M18 2.6l.95 2.15 2.15.95-2.15.95L18 8.8l-.95-2.15-2.15-.95 2.15-.95z"
    />
  </svg>
);

/* Manual Editor - adjustment sliders */
const ManualEditorMono: NavIcon = ({ size = 22, className }) => (
  <svg {...GLYPH} width={size} height={size} className={className}>
    <path d="M4 7h8.6M17.4 7H20M4 17h2.6M11.4 17H20" />
    <circle {...DUO_STRONG} cx="15" cy="7" r="2.4" />
    <circle {...DUO_STRONG} cx="9" cy="17" r="2.4" />
  </svg>
);

/* Bulk Photo Edit - stack of photos */
const BulkPhotoMono: NavIcon = ({ size = 22, className }) => (
  <svg {...GLYPH} width={size} height={size} className={className}>
    <path d="M7 4.5h11.5A2.5 2.5 0 0 1 21 7v11.5" />
    <rect {...DUO} x="3" y="7.5" width="15" height="13" rx="2.5" />
    <circle cx="7.8" cy="12" r="1.2" fill="currentColor" stroke="none" />
    <path d="m3.5 18 4.2-4 3 2.8 2.3-2.3 4.5 3.5" />
  </svg>
);

/* AI Template - ready-made layout */
const AITemplateMono: NavIcon = ({ size = 22, className }) => (
  <svg {...GLYPH} width={size} height={size} className={className}>
    <rect {...DUO} x="3" y="3" width="18" height="18" rx="3" />
    <path
      {...DUO_STRONG}
      stroke="none"
      d="M3 9V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v3z"
    />
    <path d="M3 9h18M9.5 21V9" />
  </svg>
);

/* AI Design - vector pen nib drawing a bezier curve on an artboard */
const AIDesignMono: NavIcon = ({ size = 22, className }) => {
  const u = useGid();
  const nibBody = "M0 6.2L-3.3-.9Q-4-3.3-2.3-4.7H2.3Q4-3.3 3.3-.9Z";
  return (
    <svg {...GLYPH} width={size} height={size} className={className}>
      <defs>
        {/* Cuts a clean gap around the nib so it never tangles with the artboard outline. */}
        <mask id={`${u}mk`} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
          <rect width="24" height="24" fill="#fff" />
          <g transform="translate(15.5 15.5) rotate(135)" fill="#000" stroke="#000" strokeWidth="3.4">
            <path d={nibBody} />
            <rect x="-2.9" y="-7.3" width="5.8" height="2.6" rx=".9" />
          </g>
        </mask>
      </defs>
      <g mask={`url(#${u}mk)`}>
        <rect {...DUO} x="3" y="4" width="14.6" height="14.6" rx="4" />
        <path d="M6.4 14.9C5.3 7.8 12.7 6 10.9 11" />
        <rect x="4.9" y="13.4" width="2.8" height="2.8" rx=".7" fill="currentColor" stroke="none" />
      </g>
      <g transform="translate(15.5 15.5) rotate(135)">
        <path {...DUO_STRONG} d={nibBody} />
        <path d="M0 6.2V.7" />
        <circle cx="0" cy="-1.1" r=".9" fill="currentColor" stroke="none" />
        <rect {...DUO_STRONG} x="-2.9" y="-7.3" width="5.8" height="2.6" rx=".9" />
      </g>
      <path
        fill="currentColor"
        stroke="none"
        d="M20 1.6l.6 1.35 1.35.6-1.35.6-.6 1.35-.6-1.35-1.35-.6 1.35-.6z"
      />
    </svg>
  );
};

/* Question Papers - paper with a question mark */
const QuestionPaperMono: NavIcon = ({ size = 22, className }) => (
  <svg {...GLYPH} width={size} height={size} className={className}>
    <path
      {...DUO}
      d="M14 3H7.5A2.5 2.5 0 0 0 5 5.5v13A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V8z"
    />
    <path d="M14 3v4a1 1 0 0 0 1 1h4" />
    <path d="M10 12.2a2 2 0 1 1 2.8 1.8c-.5.3-.8.7-.8 1.3" />
    <path d="M12 17.8h.01" />
  </svg>
);

/* Print Media - printer */
const PrintMediaMono: NavIcon = ({ size = 22, className }) => (
  <svg {...GLYPH} width={size} height={size} className={className}>
    <path d="M7 9V3.5h10V9" />
    <path
      {...DUO}
      d="M7 17H5.5A2.5 2.5 0 0 1 3 14.5v-3A2.5 2.5 0 0 1 5.5 9h13a2.5 2.5 0 0 1 2.5 2.5v3a2.5 2.5 0 0 1-2.5 2.5H17"
    />
    <rect x="7" y="14" width="10" height="6.5" rx="1" fill="#fff" />
  </svg>
);

/* All Tools - toolbox */
const AllToolsMono: NavIcon = ({ size = 22, className }) => (
  <svg {...GLYPH} width={size} height={size} className={className}>
    <rect {...DUO} x="3" y="7.5" width="18" height="12.5" rx="2.5" />
    <path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5" />
    <path d="M3 13h18M10.5 13v2h3v-2" />
  </svg>
);

/* ------------------------------------------------------------------ */
/* Realistic full-colour navbar icons: pure SVG, 48px grid, layered    */
/* gradients, bevels, gloss and soft shadows. Every instance gets its  */
/* own gradient ids via useId so they never collide. On the active     */
/* (blue) nav item the mono duotone version above is shown instead.    */
/* ------------------------------------------------------------------ */
const SVG_BASE = { viewBox: "0 0 48 48", fill: "none", "aria-hidden": true } as const;
function useGid() {
  return useId().replace(/[^a-zA-Z0-9]/g, "");
}
type Stop = [number, string, number?];
function Lin({ id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1 }: { id: string; stops: Stop[]; x1?: number; y1?: number; x2?: number; y2?: number }) {
  return (
    <linearGradient id={id} x1={x1} y1={y1} x2={x2} y2={y2}>
      {stops.map(([o, c, a], i) => (
        <stop key={i} offset={o} stopColor={c} stopOpacity={a ?? 1} />
      ))}
    </linearGradient>
  );
}
function Rad({ id, stops, cx = 0.5, cy = 0.5, r = 0.5 }: { id: string; stops: Stop[]; cx?: number; cy?: number; r?: number }) {
  return (
    <radialGradient id={id} cx={cx} cy={cy} r={r}>
      {stops.map(([o, c, a], i) => (
        <stop key={i} offset={o} stopColor={c} stopOpacity={a ?? 1} />
      ))}
    </radialGradient>
  );
}
/** Soft contact shadow under every icon. */
function Floor({ u }: { u: string }) {
  return (
    <>
      <defs>
        <Rad id={`${u}fl`} stops={[[0, "#0F172A", 0.38], [1, "#0F172A", 0]]} />
      </defs>
      <ellipse cx="24" cy="44" rx="18.5" ry="3" fill={`url(#${u}fl)`} />
    </>
  );
}
const star = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r}l${r * 0.26} ${r * 0.74} ${r * 0.74} ${r * 0.26}-${r * 0.74} ${r * 0.26}-${r * 0.26} ${r * 0.74}-${r * 0.26}-${r * 0.74}-${r * 0.74}-${r * 0.26} ${r * 0.74}-${r * 0.26}z`;

/* My Files - manila folder with papers */
const MyFilesColor: NavIcon = ({ size = 22, className }) => {
  const u = useGid();
  return (
    <svg {...SVG_BASE} width={size} height={size} className={className}>
      <defs>
        <Lin id={`${u}b`} stops={[[0, "#F2A93B"], [1, "#B35E08"]]} />
        <Lin id={`${u}f`} stops={[[0, "var(--k-FFE593)"], [0.55, "#F8B02A"], [1, "#E08A0B"]]} />
        <Lin id={`${u}p`} stops={[[0, "#FFFFFF"], [1, "#E6EDF7"]]} />
      </defs>
      <Floor u={u} />
      <path d="M4 12.5A4.5 4.5 0 0 1 8.5 8h10.2a3.4 3.4 0 0 1 2.6 1.2L24 12.5h15.5A4.5 4.5 0 0 1 44 17v21a4.5 4.5 0 0 1-4.5 4.5h-31A4.5 4.5 0 0 1 4 38z" fill={`url(#${u}b)`} />
      <g transform="rotate(-4 24 24)">
        <rect x="9" y="11" width="29" height="22" rx="2" fill="#C9DAF3" />
      </g>
      <g transform="rotate(2.5 24 24)">
        <rect x="10" y="12.5" width="29" height="22" rx="2" fill={`url(#${u}p)`} stroke="#CBD6E6" strokeWidth=".8" />
        <path d="M14 18h14M14 22.5h20M14 27h11" stroke="#9FB1C9" strokeWidth="1.7" strokeLinecap="round" />
      </g>
      <path d="M4 22A4.5 4.5 0 0 1 8.5 17.5h31A4.5 4.5 0 0 1 44 22v16a4.5 4.5 0 0 1-4.5 4.5h-31A4.5 4.5 0 0 1 4 38z" fill={`url(#${u}f)`} />
      <path d="M4 22A4.5 4.5 0 0 1 8.5 17.5h31A4.5 4.5 0 0 1 44 22v5.5C32 31 16 31 4 27.5z" fill="#fff" fillOpacity=".16" />
      <path d="M6 21.8a3 3 0 0 1 3-3h30a3 3 0 0 1 3 3" stroke="#fff" strokeOpacity=".75" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M5 38.5a3.5 3.5 0 0 0 3.5 3h31a3.5 3.5 0 0 0 3.5-3" stroke="#B35E08" strokeOpacity=".5" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
};

/* AI Editor - glossy photo frame with landscape and magic sparkles */
const AIEditorColor: NavIcon = ({ size = 22, className }) => {
  const u = useGid();
  return (
    <svg {...SVG_BASE} width={size} height={size} className={className}>
      <defs>
        <Lin id={`${u}fr`} stops={[[0, "#BBA4FF"], [0.5, "#7048E8"], [1, "#4527B0"]]} />
        <Lin id={`${u}sk`} stops={[[0, "#6EC1FF"], [1, "#EAF7FF"]]} />
        <Rad id={`${u}sn`} stops={[[0, "#FFF7B8"], [0.45, "#FFD54A", 0.9], [1, "#FFD54A", 0]]} />
        <Lin id={`${u}gr`} stops={[[0, "#52D9A0"], [1, "#139B6B"]]} />
        <Lin id={`${u}st`} stops={[[0, "var(--k-FFF0A8)"], [1, "#F59E0B"]]} />
        <clipPath id={`${u}cp`}>
          <rect x="9" y="10" width="26" height="26" rx="3.6" />
        </clipPath>
      </defs>
      <Floor u={u} />
      <rect x="5" y="6" width="34" height="34" rx="7.5" fill={`url(#${u}fr)`} />
      <rect x="5.6" y="6.6" width="32.8" height="32.8" rx="6.9" stroke="#fff" strokeOpacity=".45" strokeWidth="1" />
      <g clipPath={`url(#${u}cp)`}>
        <rect x="9" y="10" width="26" height="26" fill={`url(#${u}sk)`} />
        <circle cx="16" cy="18" r="9" fill={`url(#${u}sn)`} />
        <circle cx="16" cy="18" r="3.3" fill="#FFD23F" />
        <path d="M9 33l9.5-12 5.5 6.5 5-5 6 8.5V36H9z" fill="#8C75F2" />
        <path d="M18.5 21l3.2 3.8-1.7-.9-1.5 1.7-1.5-1.7-1.7.9z" fill="#fff" fillOpacity=".92" />
        <path d="M9 36l6.5-8 6 6.5 6-7.5L35 36z" fill="#5B3CC9" />
        <path d="M9 36v-3.4c8.5-3.6 17-1 26 .8V36z" fill={`url(#${u}gr)`} />
        <path d="M9 10h26v8.5C26 22 16 17.5 9 22z" fill="#fff" fillOpacity=".2" />
      </g>
      <path d={star(37, 10, 8.5)} fill={`url(#${u}st)`} stroke="#fff" strokeWidth="1.1" strokeLinejoin="round" />
      <path d={star(42.2, 24, 4.2)} fill="#FFE27A" stroke="#fff" strokeWidth=".8" strokeLinejoin="round" />
    </svg>
  );
};

/* Manual Editor - glossy control panel with 3D slider knobs */
const ManualEditorColor: NavIcon = ({ size = 22, className }) => {
  const u = useGid();
  const rows: [number, number][] = [[12, 28], [22, 19], [32, 31]];
  return (
    <svg {...SVG_BASE} width={size} height={size} className={className}>
      <defs>
        <Lin id={`${u}pn`} stops={[[0, "#FFA3CF"], [0.5, "#E6408F"], [1, "#B01C69"]]} />
        <Rad id={`${u}kn`} cx={0.38} cy={0.32} r={0.75} stops={[[0, "#FFFFFF"], [0.6, "#EEF1F7"], [1, "#BFC7D6"]]} />
        <Lin id={`${u}gv`} stops={[[0, "#7E0F4A"], [1, "#B7266F"]]} />
        <Lin id={`${u}fi`} stops={[[0, "#FFFFFF"], [1, "#FFD3E8"]]} />
        <filter id={`${u}bl`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation=".9" />
        </filter>
      </defs>
      <Floor u={u} />
      <rect x="5" y="5" width="38" height="38" rx="9.5" fill={`url(#${u}pn)`} />
      <rect x="5.6" y="5.6" width="36.8" height="36.8" rx="8.9" stroke="#fff" strokeOpacity=".5" strokeWidth="1" />
      <path d="M5 15a9.5 9.5 0 0 1 9.5-10h19A9.5 9.5 0 0 1 43 15v5C32 25 16 25 5 20z" fill="#fff" fillOpacity=".16" />
      {rows.map(([y, kx]) => (
        <g key={y}>
          <rect x="10.5" y={y - 2.5} width="27" height="5" rx="2.5" fill={`url(#${u}gv)`} />
          <rect x="10.5" y={y - 2.5} width={kx - 10.5} height="5" rx="2.5" fill={`url(#${u}fi)`} />
          <circle cx={kx + 0.7} cy={y + 1.8} r="5.2" fill="#3A0522" fillOpacity=".45" filter={`url(#${u}bl)`} />
          <circle cx={kx} cy={y} r="5.2" fill={`url(#${u}kn)`} stroke="#fff" strokeOpacity=".8" strokeWidth=".8" />
          <circle cx={kx} cy={y} r="2.1" fill={`url(#${u}pn)`} />
          <circle cx={kx - 0.6} cy={y - 0.7} r=".7" fill="#fff" fillOpacity=".7" />
        </g>
      ))}
    </svg>
  );
};

/* Bulk Photo Edit - fanned stack of instant photos */
const BulkPhotoColor: NavIcon = ({ size = 22, className }) => {
  const u = useGid();
  return (
    <svg {...SVG_BASE} width={size} height={size} className={className}>
      <defs>
        <Lin id={`${u}a`} stops={[[0, "#8EE3FF"], [1, "#1E9BE0"]]} />
        <Lin id={`${u}c`} stops={[[0, "var(--k-FFC49B)"], [1, "#FF6B5E"]]} />
        <Lin id={`${u}sk`} stops={[[0, "#5FBCFF"], [1, "#E8F6FF"]]} />
        <Lin id={`${u}gr`} stops={[[0, "#4FD99B"], [1, "#0F9A66"]]} />
        <Lin id={`${u}pp`} stops={[[0, "#FFFFFF"], [1, "#EEF2F8"]]} />
        <Rad id={`${u}sn`} stops={[[0, "#FFF4A8"], [1, "#FFD23F", 0]]} />
        <filter id={`${u}bl`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1" />
        </filter>
      </defs>
      <Floor u={u} />
      <g transform="rotate(-13 24 27)">
        <rect x="8.8" y="10.5" width="24" height="29" rx="2.3" fill="#0F172A" fillOpacity=".3" filter={`url(#${u}bl)`} />
        <rect x="8" y="9" width="24" height="29" rx="2.3" fill={`url(#${u}pp)`} stroke="#D3DBE7" strokeWidth=".8" />
        <rect x="10.5" y="11.5" width="19" height="18" rx="1.2" fill={`url(#${u}a)`} />
      </g>
      <g transform="rotate(11 24 27)">
        <rect x="16.8" y="10.5" width="24" height="29" rx="2.3" fill="#0F172A" fillOpacity=".3" filter={`url(#${u}bl)`} />
        <rect x="16" y="9" width="24" height="29" rx="2.3" fill={`url(#${u}pp)`} stroke="#D3DBE7" strokeWidth=".8" />
        <rect x="18.5" y="11.5" width="19" height="18" rx="1.2" fill={`url(#${u}c)`} />
      </g>
      <rect x="12.8" y="9.5" width="24" height="31" rx="2.5" fill="#0F172A" fillOpacity=".32" filter={`url(#${u}bl)`} />
      <rect x="12" y="8" width="24" height="31" rx="2.5" fill={`url(#${u}pp)`} stroke="#D3DBE7" strokeWidth=".8" />
      <rect x="14.5" y="10.5" width="19" height="19" rx="1.2" fill={`url(#${u}sk)`} />
      <circle cx="20" cy="15.5" r="5" fill={`url(#${u}sn)`} />
      <circle cx="20" cy="15.5" r="2.1" fill="#FFD23F" />
      <path d="M14.5 29.5v-4l5-5.5 4 4 3-3 6.5 7.5v1z" fill="#7B66E8" />
      <path d="M14.5 29.5v-2.2c6-2.6 12-1.4 19 .4v1.8z" fill={`url(#${u}gr)`} />
      <path d="M14.5 10.5h19v6C27 19 20 15.5 14.5 18z" fill="#fff" fillOpacity=".22" />
      <path d="M16 34h10" stroke="#C3CCDA" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
};

/* AI Template - design window with hero image, text blocks and sparkle */
const AITemplateColor: NavIcon = ({ size = 22, className }) => {
  const u = useGid();
  return (
    <svg {...SVG_BASE} width={size} height={size} className={className}>
      <defs>
        <Lin id={`${u}tb`} stops={[[0, "#93A3FF"], [1, "#4B43E0"]]} />
        <Lin id={`${u}hr`} x2={1} stops={[[0, "#8B7CFA"], [0.55, "#D46AE8"], [1, "#FF8FA3"]]} />
        <Lin id={`${u}bt`} stops={[[0, "#7C8BFF"], [1, "#3F37C9"]]} />
        <Lin id={`${u}wd`} stops={[[0, "#FFFFFF"], [1, "#EDF1F9"]]} />
        <Lin id={`${u}st`} stops={[[0, "var(--k-FFF0A8)"], [1, "#F59E0B"]]} />
      </defs>
      <Floor u={u} />
      <rect x="4.5" y="6" width="37" height="35.5" rx="5.5" fill={`url(#${u}wd)`} stroke="#B9C4F5" strokeWidth="1" />
      <path d="M4.5 11.5A5.5 5.5 0 0 1 10 6h26a5.5 5.5 0 0 1 5.5 5.5V15h-37z" fill={`url(#${u}tb)`} />
      <path d="M10 6.6h26" stroke="#fff" strokeOpacity=".5" strokeWidth="1" strokeLinecap="round" />
      <circle cx="9.6" cy="10.8" r="1.3" fill="#FF6B6B" />
      <circle cx="14" cy="10.8" r="1.3" fill="#FFD23F" />
      <circle cx="18.4" cy="10.8" r="1.3" fill="#4ADE80" />
      <rect x="8.5" y="18.5" width="29" height="11.5" rx="2.5" fill={`url(#${u}hr)`} />
      <circle cx="16" cy="23" r="2.2" fill="#fff" fillOpacity=".9" />
      <path d="M8.5 30v-1.5l8-5.5 5.5 4 5-3.5 10.5 6.5V30z" fill="#fff" fillOpacity=".35" />
      <rect x="8.5" y="33" width="15" height="2.8" rx="1.4" fill="#C2CBE0" />
      <rect x="8.5" y="37.3" width="10" height="2.8" rx="1.4" fill="#DCE2EF" />
      <rect x="26" y="33" width="11.5" height="7.2" rx="3.6" fill={`url(#${u}bt)`} />
      <path d="M28.5 34h6.5" stroke="#fff" strokeOpacity=".55" strokeWidth="1" strokeLinecap="round" />
      <path d={star(40.5, 35.5, 7.5)} fill={`url(#${u}st)`} stroke="#fff" strokeWidth="1.1" strokeLinejoin="round" />
    </svg>
  );
};

/* AI Design - gradient artboard, bezier curve + anchor, glossy gold pen nib and an AI sparkle */
const AIDesignColor: NavIcon = ({ size = 22, className }) => {
  const u = useGid();
  const curve = "M11.5 32C8.5 13 30 9.5 25.4 25.4";
  return (
    <svg {...SVG_BASE} width={size} height={size} className={className}>
      <defs>
        <Lin id={`${u}tl`} x1={0} y1={0} x2={1} y2={1} stops={[[0, "#FF92C8"], [0.48, "#C13EE6"], [1, "#4F2FD3"]]} />
        <Lin id={`${u}sh`} stops={[[0, "#FFFFFF", 0.5], [1, "#FFFFFF", 0]]} />
        <Lin id={`${u}nb`} x1={0} y1={0} x2={1} y2={0} stops={[[0, "#FFF4BC"], [0.42, "#FABF3C"], [1, "#C47506"]]} />
        <Lin id={`${u}cl`} stops={[[0, "#FFE680"], [1, "#D68608"]]} />
        <Lin id={`${u}st`} stops={[[0, "var(--k-FFF0A8)"], [1, "#F59E0B"]]} />
        <clipPath id={`${u}cp`}>
          <rect x="4.5" y="7" width="33" height="33" rx="9" />
        </clipPath>
      </defs>
      <Floor u={u} />
      <rect x="4.5" y="7" width="33" height="33" rx="9" fill={`url(#${u}tl)`} />
      <g clipPath={`url(#${u}cp)`}>
        <path d="M4.5 7h33v12.5C27.5 25 14 17.5 4.5 23z" fill={`url(#${u}sh)`} />
        <path d="M4.5 40h33V30C28 34 15 36 4.5 31z" fill="#1E0A6B" fillOpacity=".16" />
        <path d="M11 11v26M4.5 31h33" stroke="#fff" strokeOpacity=".16" strokeWidth=".9" strokeDasharray="1.6 2.4" />
      </g>
      <rect x="5.1" y="7.6" width="31.8" height="31.8" rx="8.4" stroke="#fff" strokeOpacity=".45" strokeWidth="1" />
      <path d={curve} stroke="#2A0A6A" strokeOpacity=".3" strokeWidth="4.6" strokeLinecap="round" transform="translate(0 1.3)" />
      <path d={curve} stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
      <rect x="8.6" y="29.1" width="5.8" height="5.8" rx="1.3" fill="#fff" stroke="#5B2FD6" strokeWidth="1.1" />
      <g transform="translate(35.2 35.2) rotate(135)" opacity=".3">
        <path d="M0 11.5L-6.8-1.2Q-8.6-6-4.8-9.2H4.8Q8.6-6 6.8-1.2Z" fill="#1E0A6B" />
      </g>
      <g transform="translate(33.6 33.6) rotate(135)">
        <path
          d="M0 11.5L-6.8-1.2Q-8.6-6-4.8-9.2H4.8Q8.6-6 6.8-1.2Z"
          fill={`url(#${u}nb)`}
          stroke="#8F5304"
          strokeOpacity=".55"
          strokeWidth=".9"
          strokeLinejoin="round"
        />
        <path d="M-4.9-7.4L-3.6-1.8" stroke="#fff" strokeOpacity=".75" strokeWidth="1.1" strokeLinecap="round" />
        <path d="M0 11.5V1.8" stroke="#7A4403" strokeWidth="1.1" strokeLinecap="round" />
        <circle cx="0" cy="-1.4" r="1.9" fill="#7A4403" />
        <circle cx="-.5" cy="-1.9" r=".55" fill="#fff" fillOpacity=".7" />
        <rect x="-5.7" y="-13.2" width="11.4" height="4.8" rx="1.7" fill={`url(#${u}cl)`} stroke="#8F5304" strokeOpacity=".55" strokeWidth=".8" />
        <path d="M-4.2-11.7h8.4" stroke="#fff" strokeOpacity=".7" strokeWidth="1" strokeLinecap="round" />
      </g>
      <path d={star(37.6, 9.8, 8.2)} fill={`url(#${u}st)`} stroke="#fff" strokeWidth="1.1" strokeLinejoin="round" />
      <path d={star(43.2, 23.2, 4)} fill="#FFE27A" stroke="#fff" strokeWidth=".8" strokeLinejoin="round" />
    </svg>
  );
};

/* Question Papers - exam sheet with MCQ rows and a glossy red question badge */
const QuestionPaperColor: NavIcon = ({ size = 22, className }) => {
  const u = useGid();
  return (
    <svg {...SVG_BASE} width={size} height={size} className={className}>
      <defs>
        <Lin id={`${u}pp`} stops={[[0, "#FFFFFF"], [1, "#E9EEF6"]]} />
        <Lin id={`${u}fd`} x1={0} y1={0} x2={1} y2={1} stops={[[0, "#E7ECF4"], [1, "#AEB9CC"]]} />
        <Rad id={`${u}bd`} cx={0.35} cy={0.3} r={0.8} stops={[[0, "#FF9A9A"], [0.55, "#E5242F"], [1, "#9E0C18"]]} />
        <filter id={`${u}bl`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1" />
        </filter>
      </defs>
      <Floor u={u} />
      <path d="M12 5h18.5l9 9v25a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4z" fill={`url(#${u}pp)`} stroke="#CBD5E3" strokeWidth="1" strokeLinejoin="round" />
      <path d="M30.5 5v6a3 3 0 0 0 3 3h6z" fill={`url(#${u}fd)`} />
      <rect x="12.5" y="11" width="13" height="3.2" rx="1.6" fill="#E5434F" />
      <circle cx="15" cy="21.5" r="2.5" fill="#22C55E" />
      <path d="M13.8 21.5l.9.9 1.7-1.8" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 21.5h12" stroke="#BCC7D8" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="15" cy="28" r="2.2" stroke="#9FB0C9" strokeWidth="1.2" />
      <path d="M20 28h9" stroke="#BCC7D8" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="15" cy="34.5" r="2.2" stroke="#9FB0C9" strokeWidth="1.2" />
      <path d="M20 34.5h6" stroke="#BCC7D8" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="35.8" cy="36.5" r="9" fill="#2A0508" fillOpacity=".4" filter={`url(#${u}bl)`} />
      <circle cx="35" cy="35" r="9" fill={`url(#${u}bd)`} stroke="#fff" strokeWidth="1.8" />
      <ellipse cx="32.4" cy="30.2" rx="4.8" ry="2.6" transform="rotate(-25 32.4 30.2)" fill="#fff" fillOpacity=".4" />
      <path d="M32.1 32.6a2.9 2.9 0 1 1 4.7 2.3c-1.2.9-1.8 1.4-1.8 2.8" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="35" cy="41" r="1.4" fill="#fff" />
    </svg>
  );
};

/* Print Media - desktop printer with colour print coming out */
const PrintMediaColor: NavIcon = ({ size = 22, className }) => {
  const u = useGid();
  return (
    <svg {...SVG_BASE} width={size} height={size} className={className}>
      <defs>
        <Lin id={`${u}bd`} stops={[[0, "#F7F9FC"], [0.55, "#CBD5E2"], [1, "#8C9DB3"]]} />
        <Lin id={`${u}tp`} stops={[[0, "#FFFFFF"], [1, "#E1E8F1"]]} />
        <Lin id={`${u}pp`} stops={[[0, "#FFFFFF"], [1, "#EEF2F8"]]} />
        <Lin id={`${u}ac`} x2={1} stops={[[0, "#2FB7F5"], [1, "#1470C9"]]} />
        <Rad id={`${u}gl`} stops={[[0, "#7CFFC2"], [1, "#22C55E", 0]]} />
      </defs>
      <Floor u={u} />
      <path d="M14.5 4h19a1.8 1.8 0 0 1 1.8 1.8V17H12.7V5.8A1.8 1.8 0 0 1 14.5 4z" fill={`url(#${u}pp)`} stroke="#C6D0DE" strokeWidth=".9" />
      <path d="M17 8.5h14M17 12h9" stroke="#C3CCDA" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="4" y="15" width="40" height="21" rx="6.5" fill={`url(#${u}bd)`} />
      <path d="M4 21.5A6.5 6.5 0 0 1 10.5 15h27a6.5 6.5 0 0 1 6.5 6.5V24H4z" fill={`url(#${u}tp)`} />
      <path d="M9 15.9h30" stroke="#fff" strokeOpacity=".85" strokeWidth="1" strokeLinecap="round" />
      <rect x="8.5" y="26" width="14" height="5.5" rx="1.6" fill="#10263F" />
      <path d="M10.5 28.7h6" stroke="#4FD1F5" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="29" cy="28.8" r="2" fill={`url(#${u}ac)`} />
      <circle cx="37" cy="28.8" r="3.6" fill={`url(#${u}gl)`} />
      <circle cx="37" cy="28.8" r="1.7" fill="#3BE08C" />
      <rect x="9" y="33" width="30" height="3" rx="1.5" fill="#1F3248" />
      <rect x="12" y="34" width="24" height="9.5" rx="1.3" fill={`url(#${u}pp)`} stroke="#C6D0DE" strokeWidth=".9" />
      <rect x="14.2" y="36.2" width="5.2" height="3.4" rx=".8" fill="#22C5F0" />
      <rect x="21.4" y="36.2" width="5.2" height="3.4" rx=".8" fill="#EC4899" />
      <rect x="28.6" y="36.2" width="5.2" height="3.4" rx=".8" fill="#FBBF24" />
      <path d="M14.2 41.6h12" stroke="#C3CCDA" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
};

/* All Tools - metal toolbox */
const AllToolsColor: NavIcon = ({ size = 22, className }) => {
  const u = useGid();
  return (
    <svg {...SVG_BASE} width={size} height={size} className={className}>
      <defs>
        <Lin id={`${u}bd`} stops={[[0, "#FF7E5B"], [0.5, "#E23F20"], [1, "#A9230E"]]} />
        <Lin id={`${u}ld`} stops={[[0, "#FFA282"], [1, "#EE5532"]]} />
        <Lin id={`${u}mt`} stops={[[0, "#FAFBFD"], [0.5, "#B3BECD"], [1, "#6F7B8C"]]} />
        <Lin id={`${u}hd`} x2={1} y2={0} stops={[[0, "#8793A5"], [0.45, "#F2F5F9"], [1, "#7C889A"]]} />
      </defs>
      <Floor u={u} />
      <path d="M16.5 15V10.5a4 4 0 0 1 4-4h7a4 4 0 0 1 4 4V15" stroke="#4D5868" strokeWidth="4.4" strokeLinecap="round" />
      <path d="M16.5 15V10.5a4 4 0 0 1 4-4h7a4 4 0 0 1 4 4V15" stroke={`url(#${u}hd)`} strokeWidth="3" strokeLinecap="round" />
      <rect x="4" y="14" width="40" height="28" rx="5.5" fill={`url(#${u}bd)`} />
      <path d="M4 19.5A5.5 5.5 0 0 1 9.5 14h29a5.5 5.5 0 0 1 5.5 5.5V27H4z" fill={`url(#${u}ld)`} />
      <path d="M8 15.4h32" stroke="#fff" strokeOpacity=".6" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M4 27h40" stroke="#8A1C0A" strokeOpacity=".7" strokeWidth="1.3" />
      <path d="M4 28.1h40" stroke="#fff" strokeOpacity=".28" strokeWidth="1" />
      <rect x="18.5" y="22.5" width="11" height="10" rx="2.2" fill={`url(#${u}mt)`} stroke="#59657A" strokeWidth=".9" />
      <rect x="22.2" y="26" width="3.6" height="4" rx="1.1" fill="#3E4858" />
      <circle cx="9.2" cy="20" r="1.4" fill="#FFD0C0" stroke="#A12512" strokeWidth=".7" />
      <circle cx="38.8" cy="20" r="1.4" fill="#FFD0C0" stroke="#A12512" strokeWidth=".7" />
      <circle cx="9.2" cy="36.5" r="1.4" fill="#FFB49E" stroke="#8E1D0A" strokeWidth=".7" />
      <circle cx="38.8" cy="36.5" r="1.4" fill="#FFB49E" stroke="#8E1D0A" strokeWidth=".7" />
    </svg>
  );
};

/* Seba Lagbe Games - game controller */
const GamesMono: NavIcon = ({ size = 22, className }) => (
  <svg {...GLYPH} width={size} height={size} className={className}>
    <path
      {...DUO}
      d="M7.2 7h9.6a4.2 4.2 0 0 1 4.1 3.3l1 4.6a3 3 0 0 1-5 2.7L15 16.2H9l-1.9 1.4a3 3 0 0 1-5-2.7l1-4.6A4.2 4.2 0 0 1 7.2 7z"
    />
    <path d="M8 10v3M6.5 11.5h3" />
    <circle cx="15.5" cy="10.6" r=".9" fill="currentColor" stroke="none" />
    <circle cx="17.7" cy="12.7" r=".9" fill="currentColor" stroke="none" />
  </svg>
);

/* Seba Lagbe Games - glossy game controller */
const GamesColor: NavIcon = ({ size = 22, className }) => {
  const u = useGid();
  return (
    <svg {...SVG_BASE} width={size} height={size} className={className}>
      <defs>
        <Lin id={`${u}bd`} stops={[[0, "#B79CFF"], [0.5, "#7A4DF0"], [1, "#4A27B8"]]} />
        <Lin id={`${u}gp`} stops={[[0, "#2B2F4A"], [1, "#12142A"]]} />
        <Lin id={`${u}st`} stops={[[0, "var(--k-FFF0A8)"], [1, "#F59E0B"]]} />
        <Rad id={`${u}bt`} cx={0.35} cy={0.3} r={0.8} stops={[[0, "#FFFFFF"], [0.55, "#FFD54A"], [1, "#E08A0B"]]} />
        <Rad id={`${u}br`} cx={0.35} cy={0.3} r={0.8} stops={[[0, "#FFB0B0"], [0.55, "#F43F5E"], [1, "#9F1239"]]} />
        <Rad id={`${u}bg`} cx={0.35} cy={0.3} r={0.8} stops={[[0, "#B8FFD9"], [0.55, "#22C55E"], [1, "#0F7A3C"]]} />
      </defs>
      <Floor u={u} />
      <path d="M13 12h22a8.5 8.5 0 0 1 8.3 6.8l2 10.2a6 6 0 0 1-10 5.6L31 32H17l-4.3 2.6a6 6 0 0 1-10-5.6l2-10.2A8.5 8.5 0 0 1 13 12z" fill={`url(#${u}bd)`} />
      <path d="M13 12h22a8.5 8.5 0 0 1 8.3 6.8l.6 3C34 26 14 26 4.1 21.8l.6-3A8.5 8.5 0 0 1 13 12z" fill="#fff" fillOpacity=".2" />
      <path d="M8 18.5a6.5 6.5 0 0 1 5-4" stroke="#fff" strokeOpacity=".6" strokeWidth="1.2" strokeLinecap="round" />
      <rect x="11.2" y="17.8" width="10.4" height="3.6" rx="1.4" fill={`url(#${u}gp)`} />
      <rect x="14.6" y="14.4" width="3.6" height="10.4" rx="1.4" fill={`url(#${u}gp)`} />
      <circle cx="31.5" cy="17.5" r="2.6" fill={`url(#${u}bt)`} />
      <circle cx="37.2" cy="21.8" r="2.6" fill={`url(#${u}br)`} />
      <circle cx="31.5" cy="26.1" r="2.6" fill={`url(#${u}bg)`} />
      <path d={star(40.5, 9, 7.5)} fill={`url(#${u}st)`} stroke="#fff" strokeWidth="1.1" strokeLinejoin="round" />
    </svg>
  );
};

/** Pairs a colour icon with its mono duotone twin; CSS on the active nav item swaps them. */
const dual =
  (Color: NavIcon, Mono: NavIcon): NavIcon =>
  ({ size = 22, className }) => (
    <span className="inline-flex leading-none">
      <span className="nv-color inline-flex">
        <Color size={size} className={className} />
      </span>
      <span className="nv-mono hidden">
        <Mono size={size} className={className} />
      </span>
    </span>
  );
const MyFilesIcon = dual(MyFilesColor, MyFilesMono);
const AIEditorIcon = dual(AIEditorColor, AIEditorMono);
const ManualEditorIcon = dual(ManualEditorColor, ManualEditorMono);
const BulkPhotoIcon = dual(BulkPhotoColor, BulkPhotoMono);
const AITemplateIcon = dual(AITemplateColor, AITemplateMono);
const AIDesignIcon = dual(AIDesignColor, AIDesignMono);
const QuestionPaperIcon = dual(QuestionPaperColor, QuestionPaperMono);
const PrintMediaIcon = dual(PrintMediaColor, PrintMediaMono);
const AllToolsIcon = dual(AllToolsColor, AllToolsMono);
const GamesIcon = dual(GamesColor, GamesMono);

export { MyFilesIcon, MyFilesColor, AIEditorIcon, AIEditorColor, ManualEditorIcon, ManualEditorColor, BulkPhotoIcon, BulkPhotoColor, AITemplateIcon, AITemplateColor, AIDesignIcon, AIDesignColor, QuestionPaperIcon, QuestionPaperColor, PrintMediaIcon, PrintMediaColor, AllToolsIcon, AllToolsColor, GamesIcon, GamesColor };
export type { NavIcon };
