/** দোকানের স্ক্যানার পোস্টার (A4 অনুপাত)। সব কিছু SVG, তাই যত বড়ই প্রিন্ট হোক ঝাপসা হয় না। */
export const POSTER_W = 1240;
export const POSTER_H = 1754;

export type PosterData = { qrPath: string; qrExtent: number; shopName: string };
export type PosterDesign = { id: string; name: string; build: (data: PosterData) => string };

const FONT = "'Hind Siliguri','Noto Sans Bengali','Nirmala UI','Vrinda',sans-serif";

const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function text(x: number, y: number, size: number, fill: string, value: string, weight = 700, extra = ""): string {
  return `<text x="${x}" y="${y}" text-anchor="middle" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}" ${extra}>${esc(value)}</text>`;
}

/** লম্বা দোকানের নাম হলে ফন্ট ছোট হয়, যেন কাগজের বাইরে না যায়। */
function shopName(y: number, fill: string, name: string, base = 70): string {
  const value = name.trim().slice(0, 60);
  const size = Math.max(34, Math.min(base, Math.floor(1650 / Math.max(value.length, 1))));
  return text(620, y, size, fill, value);
}

const qr = (d: PosterData, x: number, y: number, size: number) =>
  `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 ${d.qrExtent} ${d.qrExtent}" shape-rendering="crispEdges"><rect width="${d.qrExtent}" height="${d.qrExtent}" fill="#ffffff"/><path d="${d.qrPath}" fill="#111111"/></svg>`;

const wrap = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${POSTER_W} ${POSTER_H}" width="${POSTER_W}" height="${POSTER_H}">${body}</svg>`;

/** তিন ধাপ: এটা সত্যিই একটার পর একটা কাজ, তাই নম্বর দেওয়া। */
function steps(y: number, circle: string, num: string, label: string): string {
  return [["১", "ক্যামেরা ধরুন"], ["২", "ছবি বাছুন"], ["৩", "পাঠিয়ে দিন"]]
    .map(([n, t], i) => {
      const x = 240 + i * 380;
      return `<circle cx="${x}" cy="${y}" r="52" fill="${circle}"/>${text(x, y + 21, 60, num, n)}${text(x, y + 125, 44, label, t, 600)}`;
    })
    .join("");
}

export const POSTER_DESIGNS: PosterDesign[] = [
  {
    id: "red",
    name: "লাল ক্লাসিক",
    build: (d) => wrap(
      `<rect width="1240" height="1754" fill="#ffffff"/>` +
      `<path d="M0 0H1240V500Q620 620 0 500Z" fill="#d92323"/>` +
      text(620, 190, 112, "#ffffff", "ছবি পাঠাতে") +
      text(620, 340, 132, "#ffffff", "স্ক্যান করুন") +
      text(620, 440, 46, "#ffe3e3", "WhatsApp বা Messenger লাগবে না", 600) +
      `<rect x="260" y="610" width="720" height="720" rx="44" fill="#ffffff" stroke="#d92323" stroke-width="14"/>` +
      qr(d, 290, 640, 660) +
      steps(1420, "#d92323", "#ffffff", "#1f1f1f") +
      `<rect y="1610" width="1240" height="144" fill="#1f1f1f"/>` +
      shopName(1706, "#ffffff", d.shopName, 68),
    ),
  },
  {
    id: "frame",
    name: "স্টুডিও ফ্রেম",
    build: (d) => wrap(
      `<rect width="1240" height="1754" fill="#f6ecd9"/>` +
      shopName(150, "#8c1d1d", d.shopName, 80) +
      text(620, 370, 116, "#1d1a17", "মোবাইলের ছবি") +
      text(620, 510, 116, "#1d1a17", "সরাসরি দোকানে") +
      `<g fill="none" stroke="#d92323" stroke-width="26" stroke-linecap="round"><path d="M180 730V610H300"/><path d="M940 610H1060V730"/><path d="M1060 1370V1490H940"/><path d="M300 1490H180V1370"/></g>` +
      `<rect x="240" y="670" width="760" height="760" rx="30" fill="#ffffff"/>` +
      qr(d, 260, 690, 720) +
      text(620, 1590, 56, "#8c1d1d", "ক্যামেরা ধরুন, ছবি বাছুন, পাঠিয়ে দিন") +
      text(620, 1680, 40, "#6b625a", "পাসপোর্ট সাইজ ছবি, ডকুমেন্ট প্রিন্ট, সব", 600),
    ),
  },
  {
    id: "green",
    name: "গাঢ় সবুজ",
    build: (d) => wrap(
      `<rect width="1240" height="1754" fill="#063f35"/>` +
      text(620, 230, 150, "#ffd23f", "স্ক্যান করুন") +
      text(620, 350, 62, "#ffffff", "আপনার ছবি চলে আসবে আমাদের কম্পিউটারে", 600, `textLength="1100" lengthAdjust="spacingAndGlyphs"`) +
      `<rect x="180" y="440" width="880" height="880" rx="56" fill="#ffffff"/>` +
      qr(d, 220, 480, 800) +
      steps(1420, "#ffd23f", "#063f35", "#ffffff") +
      `<path d="M140 1590H1100" stroke="#ffffff" stroke-opacity="0.3" stroke-width="3"/>` +
      shopName(1690, "#ffffff", d.shopName, 68),
    ),
  },
];
