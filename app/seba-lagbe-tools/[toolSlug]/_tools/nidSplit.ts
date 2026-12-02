// Splits ONE picture that holds both NID sides (front + back on the same page, like a
// scanned A4 or a screenshot) into the two card pictures. Everything is cut from the
// person's own pixels, nothing is redrawn.
//
// How: the two cards are separated by a clean blank band (white page). We look at the
// rows (cards stacked) or the columns (cards side by side) of a small copy of the picture
// and cut at the biggest blank band. A normal photo of ONE card never has such a band, so
// it is left alone.

const SCAN_SIDE = 360; // working size of the small copy
const MIN_BAND_RATIO = 0.035; // blank band must be at least 3.5 % of the length
const MIN_CARD_RATIO = 1.2; // each piece must look like a card (width / height)
const MAX_CARD_RATIO = 2.4;

type Run = { start: number; end: number };

/** Marks every pixel of a small copy as "content" (not clean white page). */
function contentMask(canvas: HTMLCanvasElement): { mask: Uint8Array; w: number; h: number } | null {
  const scale = Math.min(1, SCAN_SIDE / Math.max(canvas.width, canvas.height));
  const w = Math.max(8, Math.round(canvas.width * scale));
  const h = Math.max(8, Math.round(canvas.height * scale));
  const small = document.createElement("canvas");
  small.width = w;
  small.height = h;
  const ctx = small.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(canvas, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  // Background level = the brightest typical value on the picture border.
  const border: number[] = [];
  const push = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    border.push(Math.min(data[i], data[i + 1], data[i + 2]));
  };
  for (let x = 0; x < w; x++) {
    push(x, 0);
    push(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    push(0, y);
    push(w - 1, y);
  }
  border.sort((a, b) => a - b);
  const bg = border[Math.floor(border.length / 2)];
  // The split only works on a light page (white / near white). A dark or busy background
  // is a normal photo: do not split.
  if (bg < 225) return null;
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const minC = Math.min(data[i], data[i + 1], data[i + 2]);
      let edge = 0;
      if (x + 1 < w) edge = Math.max(edge, Math.abs(data[i] - data[i + 4]));
      if (y + 1 < h) edge = Math.max(edge, Math.abs(data[i] - data[i + w * 4]));
      mask[y * w + x] = minC < bg - 14 || edge > 14 ? 1 : 0;
    }
  }
  return { mask, w, h };
}

/** Content runs along one axis, separated by blank bands. */
function runsOf(profile: number[], minBand: number): Run[] {
  const runs: Run[] = [];
  let start = -1;
  let blank = 0;
  let lastContent = -1;
  for (let i = 0; i < profile.length; i++) {
    if (profile[i] > 0) {
      if (start < 0) start = i;
      lastContent = i;
      blank = 0;
    } else if (start >= 0) {
      blank++;
      if (blank >= minBand) {
        runs.push({ start, end: lastContent });
        start = -1;
      }
    }
  }
  if (start >= 0) runs.push({ start, end: lastContent });
  return runs;
}

function cropRegion(canvas: HTMLCanvasElement, x: number, y: number, w: number, h: number) {
  const pad = Math.round(Math.max(w, h) * 0.015);
  const sx = Math.max(0, Math.round(x - pad));
  const sy = Math.max(0, Math.round(y - pad));
  const ex = Math.min(canvas.width, Math.round(x + w + pad));
  const ey = Math.min(canvas.height, Math.round(y + h + pad));
  const out = document.createElement("canvas");
  out.width = ex - sx;
  out.height = ey - sy;
  out.getContext("2d")?.drawImage(canvas, sx, sy, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

/**
 * Returns [first, second] card pictures when the canvas holds two cards separated by a blank
 * band (top -> bottom, or left -> right). Returns null for a normal single-card photo.
 */
export function splitTwoCardPage(canvas: HTMLCanvasElement): [HTMLCanvasElement, HTMLCanvasElement] | null {
  const ratio = canvas.width / canvas.height;
  // A picture that already has the shape of one card is not a two-card page.
  if (ratio >= 1.15 && ratio <= 2.1) return null;
  const m = contentMask(canvas);
  if (!m) return null;
  const { mask, w, h } = m;
  const rows: number[] = new Array(h).fill(0);
  const cols: number[] = new Array(w).fill(0);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (mask[y * w + x]) {
        rows[y]++;
        cols[x]++;
      }
    }
  }
  // Ignore stray specks: a row / column needs a few content pixels to count.
  const rowProfile = rows.map((n) => (n >= Math.max(2, w * 0.02) ? n : 0));
  const colProfile = cols.map((n) => (n >= Math.max(2, h * 0.02) ? n : 0));
  const fx = canvas.width / w;
  const fy = canvas.height / h;

  const tryAxis = (axis: "rows" | "cols") => {
    const profile = axis === "rows" ? rowProfile : colProfile;
    const len = axis === "rows" ? h : w;
    const runs = runsOf(profile, Math.max(3, Math.round(len * MIN_BAND_RATIO)))
      // a real card is a big block, not a line of text
      .filter((r) => r.end - r.start + 1 >= len * 0.15)
      .sort((a, b) => b.end - b.start - (a.end - a.start))
      .slice(0, 2)
      .sort((a, b) => a.start - b.start);
    if (runs.length !== 2) return null;
    const pieces = runs.map((r) => {
      // tight extent of this run on the other axis
      let min = Infinity;
      let max = -Infinity;
      if (axis === "rows") {
        for (let y = r.start; y <= r.end; y++)
          for (let x = 0; x < w; x++)
            if (mask[y * w + x]) {
              if (x < min) min = x;
              if (x > max) max = x;
            }
        return { x: min * fx, y: r.start * fy, w: (max - min + 1) * fx, h: (r.end - r.start + 1) * fy };
      }
      for (let x = r.start; x <= r.end; x++)
        for (let y = 0; y < h; y++)
          if (mask[y * w + x]) {
            if (y < min) min = y;
            if (y > max) max = y;
          }
      return { x: r.start * fx, y: min * fy, w: (r.end - r.start + 1) * fx, h: (max - min + 1) * fy };
    });
    const ok = pieces.every((p) => {
      const r = p.w / p.h;
      return Number.isFinite(r) && r >= MIN_CARD_RATIO && r <= MAX_CARD_RATIO;
    });
    return ok ? pieces : null;
  };

  const pieces = tryAxis("rows") ?? tryAxis("cols");
  if (!pieces) return null;
  return [
    cropRegion(canvas, pieces[0].x, pieces[0].y, pieces[0].w, pieces[0].h),
    cropRegion(canvas, pieces[1].x, pieces[1].y, pieces[1].w, pieces[1].h),
  ];
}
