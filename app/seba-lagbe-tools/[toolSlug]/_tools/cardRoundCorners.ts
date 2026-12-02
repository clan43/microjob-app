/**
 * NID "গোলাকার কোণা" (rounded corners) — measures the REAL corners of a cropped card
 * instead of always cutting a fixed radius from the frame edge.
 *
 * Works on the 856 x 540 card frame (1 px = 0.1 mm, same units as NidToPdf.tsx).
 * Steps:
 *  1. Side margins: if the crop still shows a thin strip of table/paper around the card,
 *     the strip is found (uniform colour, sharp change into the card) and cut away.
 *  2. Corner radius: from each card corner, several rays are shot diagonally inwards.
 *     Where a ray first leaves the corner background it hits the card's arc. For a circle of
 *     radius r the hit distance is s = r (k - sqrt(k^2 - 1)), k = cos(a) + sin(a), so r is
 *     solved per ray, then the median of all rays is taken (robust against noise).
 *  3. Bad / missing measurements (white card on white table, tight crop with no corner
 *     visible, one weird corner) fall back to the median of the good corners, or to the real
 *     ID-1 radius (3.2 mm) — exactly what the page did before.
 */

export const CARD_FRAME_W = 856;
export const CARD_FRAME_H = 540;
export const DEFAULT_RADIUS_PX = 32; // 3.2 mm

export interface CardGeometry {
  /** Margins (px of the 856 x 540 frame) to cut away on each side. */
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** Corner radii in px: top-left, top-right, bottom-right, bottom-left. */
  radii: [number, number, number, number];
  /** true when at least the radii came from the picture itself. */
  measured: boolean;
}

export const DEFAULT_GEOMETRY: CardGeometry = {
  left: 0,
  top: 0,
  right: 0,
  bottom: 0,
  radii: [DEFAULT_RADIUS_PX, DEFAULT_RADIUS_PX, DEFAULT_RADIUS_PX, DEFAULT_RADIUS_PX],
  measured: false,
};

const MIN_RADIUS = 10;
const MAX_RADIUS = 64;
const MAX_MARGIN = 60; // crops from the auto-cropper can keep a ~30 px white strip on one side
const EDGE_THRESHOLD = 22; // RGB distance that counts as "left the background"
const STRIP_SPREAD = 30; // a margin strip is plain: colours barely vary along it
const FRINGE_PX = 1; // cut 1 px more so no grey anti-alias fringe is left

type Px = { data: Uint8ClampedArray; w: number; h: number };

function px(p: Px, x: number, y: number): [number, number, number] {
  // continuous coordinates: pixel i covers [i, i + 1)
  const xi = Math.max(0, Math.min(p.w - 1, Math.floor(x)));
  const yi = Math.max(0, Math.min(p.h - 1, Math.floor(y)));
  const i = (yi * p.w + xi) * 4;
  return [p.data[i], p.data[i + 1], p.data[i + 2]];
}

function dist(a: number[], b: number[]) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function median(v: number[]) {
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Finds a uniform strip along one side. `get(i, j)` = pixel at depth i, position j along the side. */
function findMargin(
  get: (depth: number, pos: number) => [number, number, number],
  length: number,
): number {
  const from = Math.round(length * 0.2);
  const to = Math.round(length * 0.8);
  const step = Math.max(1, Math.floor((to - from) / 40));
  const colourAt = (d: number) => {
    const rs: number[] = [];
    const gs: number[] = [];
    const bs: number[] = [];
    for (let j = from; j < to; j += step) {
      const c = get(d, j);
      rs.push(c[0]);
      gs.push(c[1]);
      bs.push(c[2]);
    }
    const spread = Math.max(
      Math.max(...rs) - Math.min(...rs),
      Math.max(...gs) - Math.min(...gs),
      Math.max(...bs) - Math.min(...bs),
    );
    return { c: [median(rs), median(gs), median(bs)], spread };
  };
  const base = colourAt(0);
  if (base.spread > STRIP_SPREAD) return 0; // not a plain strip
  for (let d = 1; d <= MAX_MARGIN + 2; d++) {
    const here = colourAt(d);
    if (dist(here.c, base.c) > EDGE_THRESHOLD) {
      // strip must be at least 3 px, and plain all the way
      return d >= 3 && d <= MAX_MARGIN ? d : 0;
    }
    if (here.spread > STRIP_SPREAD) return 0;
  }
  return 0;
}

/** Radius of one corner. (cx, cy) = card corner, (sx, sy) = direction pointing into the card. */
function measureCorner(
  p: Px,
  cx: number,
  cy: number,
  sx: 1 | -1,
  sy: 1 | -1,
): number | null {
  // background colour = average of the tip (3 x 3 block just inside the corner)
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let dy = 0; dy < 3; dy++) {
    for (let dx = 0; dx < 3; dx++) {
      const c = px(p, cx + sx * (dx + 0.5), cy + sy * (dy + 0.5));
      r += c[0];
      g += c[1];
      b += c[2];
      n++;
    }
  }
  const bg = [r / n, g / n, b / n];

  const radii: number[] = [];
  for (let deg = 22; deg <= 68; deg += 6) {
    const a = (deg * Math.PI) / 180;
    const ux = Math.cos(a) * sx;
    const uy = Math.sin(a) * sy;
    const maxS = MAX_RADIUS * 0.6;
    let hit: number | null = null;
    let run = 0;
    for (let s = 0.5; s <= maxS; s += 0.5) {
      const c = px(p, cx + ux * s, cy + uy * s);
      if (dist(c, bg) > EDGE_THRESHOLD) {
        run++;
        if (run >= 3) {
          hit = s - 1; // first of the 3 samples
          break;
        }
      } else {
        run = 0;
      }
    }
    if (hit === null || hit < 0.8) continue; // nothing found or no wedge at all
    const k = Math.cos(a) + Math.sin(a);
    radii.push(hit / (k - Math.sqrt(k * k - 1)));
  }
  if (radii.length < 5) return null;
  const rad = median(radii);
  const sorted = [...radii].sort((x, y) => x - y);
  const spread = sorted[sorted.length - 2] - sorted[1]; // ignore the 2 extremes
  if (spread > rad * 0.45) return null; // rays disagree -> not a clean arc
  if (rad < MIN_RADIUS || rad > MAX_RADIUS) return null;
  return rad;
}

/** Pure pixel version (easy to test). The picture must already be 856 x 540. */
export function measureCardGeometryFromPixels(
  data: Uint8ClampedArray,
  w = CARD_FRAME_W,
  h = CARD_FRAME_H,
): CardGeometry {
  const p: Px = { data, w, h };

  // 1) side margins (candidates only — a pale card on white paper can fake a strip)
  const cand = {
    left: findMargin((d, j) => px(p, d + 0.5, j), h),
    right: findMargin((d, j) => px(p, w - 1 - d + 0.5, j), h),
    top: findMargin((d, j) => px(p, j, d + 0.5), w),
    bottom: findMargin((d, j) => px(p, j, h - 1 - d + 0.5), w),
  };
  const zero = { left: 0, top: 0, right: 0, bottom: 0 };
  const hasStrip = cand.left + cand.right + cand.top + cand.bottom > 0;

  // 2) corner radii, measured from the card corner (after the margins)
  const corners = (m: typeof zero) => {
    const x0 = m.left;
    const y0 = m.top;
    const x1 = w - m.right;
    const y1 = h - m.bottom;
    return [
      measureCorner(p, x0, y0, 1, 1),
      measureCorner(p, x1, y0, -1, 1),
      measureCorner(p, x1, y1, -1, -1),
      measureCorner(p, x0, y1, 1, -1),
    ];
  };
  // A strip is only believed when the corners behind it show a clean arc;
  // otherwise it was probably the pale card itself, so measure from the frame instead.
  let m = zero;
  let found = hasStrip ? corners(cand) : [];
  if (hasStrip && found.filter((v) => v !== null).length >= 2) {
    m = cand;
  } else {
    found = corners(zero);
  }
  const good = found.filter((v): v is number => v !== null);

  if (good.length < 2) {
    // not enough proof -> standard ID-1 radius from the frame edge (the old behaviour)
    return { ...DEFAULT_GEOMETRY };
  }
  // All four corners of a real card have the same radius (ISO ID-1). A pale card edge makes a
  // ray hit late, so errors only ever make a radius too BIG: use the two smallest readings.
  const two = [...good].sort((a, b) => a - b).slice(0, 2);
  const one = Math.max(0, two.reduce((a, b) => a + b, 0) / two.length - FRINGE_PX);
  const radii: CardGeometry["radii"] = [one, one, one, one];
  return {
    left: m.left + FRINGE_PX,
    top: m.top + FRINGE_PX,
    right: m.right + FRINGE_PX,
    bottom: m.bottom + FRINGE_PX,
    radii,
    measured: true,
  };
}

/**
 * Browser version: draws the card exactly like the sheet does (cover / contain inside the
 * 856 x 540 frame) and measures that picture, so preview and PDF always agree.
 */
export function measureCardGeometry(
  img: CanvasImageSource & { naturalWidth: number; naturalHeight: number },
  fit: "cover" | "contain",
): CardGeometry {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = CARD_FRAME_W;
    canvas.height = CARD_FRAME_H;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return DEFAULT_GEOMETRY;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, CARD_FRAME_W, CARD_FRAME_H);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    const k =
      fit === "cover"
        ? Math.max(CARD_FRAME_W / img.naturalWidth, CARD_FRAME_H / img.naturalHeight)
        : Math.min(CARD_FRAME_W / img.naturalWidth, CARD_FRAME_H / img.naturalHeight);
    const dw = img.naturalWidth * k;
    const dh = img.naturalHeight * k;
    ctx.drawImage(img, (CARD_FRAME_W - dw) / 2, (CARD_FRAME_H - dh) / 2, dw, dh);
    const { data } = ctx.getImageData(0, 0, CARD_FRAME_W, CARD_FRAME_H);
    return measureCardGeometryFromPixels(data);
  } catch {
    return DEFAULT_GEOMETRY;
  }
}

/** Rounded rectangle with a different radius per corner, in any unit (scaled by `scale`). */
export function cardClipPath(
  ctx: CanvasRenderingContext2D,
  g: CardGeometry,
  scale: number,
) {
  const x = g.left * scale;
  const y = g.top * scale;
  const w = (CARD_FRAME_W - g.left - g.right) * scale;
  const h = (CARD_FRAME_H - g.top - g.bottom) * scale;
  const cap = Math.min(w, h) / 2;
  const [tl, tr, br, bl] = g.radii.map((r) => Math.min(r * scale, cap));
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.arcTo(x + w, y, x + w, y + tr, tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.arcTo(x + w, y + h, x + w - br, y + h, br);
  ctx.lineTo(x + bl, y + h);
  ctx.arcTo(x, y + h, x, y + h - bl, bl);
  ctx.lineTo(x, y + tl);
  ctx.arcTo(x, y, x + tl, y, tl);
  ctx.closePath();
}

/** Same shape for the on-screen preview (CSS clip-path on a box of cardWidthPx wide). */
export function cardClipCss(g: CardGeometry, cardWidthPx: number): string {
  const s = cardWidthPx / CARD_FRAME_W;
  const f = (v: number) => `${(v * s).toFixed(2)}px`;
  const [tl, tr, br, bl] = g.radii;
  return `inset(${f(g.top)} ${f(g.right)} ${f(g.bottom)} ${f(g.left)} round ${f(tl)} ${f(tr)} ${f(br)} ${f(bl)})`;
}

/** Same clip, in percentages, for boxes whose size is not known in px (the full-screen review). */
export function cardClipCssPercent(g: CardGeometry): string {
  const x = (v: number) => `${((v / CARD_FRAME_W) * 100).toFixed(3)}%`;
  const y = (v: number) => `${((v / CARD_FRAME_H) * 100).toFixed(3)}%`;
  const [tl, tr, br, bl] = g.radii;
  return `inset(${y(g.top)} ${x(g.right)} ${y(g.bottom)} ${x(g.left)} round ${x(tl)} ${x(tr)} ${x(br)} ${x(bl)} / ${y(tl)} ${y(tr)} ${y(br)} ${y(bl)})`;
}
