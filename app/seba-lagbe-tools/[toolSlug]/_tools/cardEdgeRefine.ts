// Auto crop, step 2: makes the four corners of the card exact.
//
// documentCorners.ts (OpenCV) finds the card roughly: its outline can sit a few pixels
// outside or inside the real card edge (shadow, white table, soft mask). This file takes that
// rough outline and, for each of the four sides, looks across the real edge on many lines,
// finds where the picture really changes from "card" to "not card", throws away lines that
// are disturbed (printed lines, a finger, a shadow), fits one straight line through the rest
// and finally uses the crossing points of the four lines as the new, exact corners.
// Pure TypeScript, no OpenCV, runs in a few milliseconds.
//
// If a side has no clear edge (for example a white card on white paper) that side is left as
// it was, so this step can only make the crop better, never worse.

export type EdgePoint = { x: number; y: number };

type Pixels = { data: Uint8ClampedArray; width: number; height: number };

type SideFit = { a: number; b: number; ok: boolean };

/** How many scan lines are laid across each side. */
const SCAN_LINES = 40;
/** Part of each side that is scanned (the ends are skipped: rounded corners live there). */
const SCAN_FROM = 0.18;
const SCAN_TO = 0.82;
/** How far (share of the card's short side) the edge is searched, in and out, in each round. */
const BANDS = [0.05, 0.02];
/** A little inset so no fringe of table / white paper stays on the border (share of the sides). */
const INSET = 0.004;

function sampleRgb(
  px: Pixels,
  x: number,
  y: number,
  out: [number, number, number],
): void {
  const cx = Math.max(0, Math.min(px.width - 1, x));
  const cy = Math.max(0, Math.min(px.height - 1, y));
  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  const x1 = Math.min(x0 + 1, px.width - 1);
  const y1 = Math.min(y0 + 1, px.height - 1);
  const dx = cx - x0;
  const dy = cy - y0;
  const i00 = (y0 * px.width + x0) * 4;
  const i10 = (y0 * px.width + x1) * 4;
  const i01 = (y1 * px.width + x0) * 4;
  const i11 = (y1 * px.width + x1) * 4;
  const d = px.data;
  for (let c = 0; c < 3; c++) {
    out[c] =
      d[i00 + c] * (1 - dx) * (1 - dy) +
      d[i10 + c] * dx * (1 - dy) +
      d[i01 + c] * (1 - dx) * dy +
      d[i11 + c] * dx * dy;
  }
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((p, q) => p - q);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Least squares u = a + b*t through the points. */
function fitOffsetLine(
  pts: Array<{ t: number; u: number }>,
): { a: number; b: number } | null {
  const n = pts.length;
  if (n < 2) return null;
  let st = 0;
  let su = 0;
  let stt = 0;
  let stu = 0;
  for (const p of pts) {
    st += p.t;
    su += p.u;
    stt += p.t * p.t;
    stu += p.t * p.u;
  }
  const den = n * stt - st * st;
  if (Math.abs(den) < 1e-9) return null;
  const b = (n * stu - st * su) / den;
  const a = (su - b * st) / n;
  return { a, b };
}

function intersect(
  p1: EdgePoint,
  p2: EdgePoint,
  p3: EdgePoint,
  p4: EdgePoint,
): EdgePoint | null {
  const d1x = p2.x - p1.x;
  const d1y = p2.y - p1.y;
  const d2x = p4.x - p3.x;
  const d2y = p4.y - p3.y;
  const cross = d1x * d2y - d1y * d2x;
  if (Math.abs(cross) < 1e-9) return null;
  const s = ((p3.x - p1.x) * d2y - (p3.y - p1.y) * d2x) / cross;
  return { x: p1.x + d1x * s, y: p1.y + d1y * s };
}

function refineOnce(
  px: Pixels,
  quad: EdgePoint[],
  band: number,
): { corners: EdgePoint[]; refinedSides: number } | null {
  const cx = (quad[0].x + quad[1].x + quad[2].x + quad[3].x) / 4;
  const cy = (quad[0].y + quad[1].y + quad[2].y + quad[3].y) / 4;
  const sideLen = (i: number) =>
    Math.hypot(
      quad[(i + 1) % 4].x - quad[i].x,
      quad[(i + 1) % 4].y - quad[i].y,
    );
  const avgW = (sideLen(0) + sideLen(2)) / 2;
  const avgH = (sideLen(1) + sideLen(3)) / 2;
  const minDim = Math.min(avgW, avgH);
  if (minDim < 40) return null;

  const bandPx = band * minDim;
  const step = Math.max(0.75, minDim / 540);
  const nSteps = Math.ceil((bandPx * 2) / step);
  // Half width of the window the colour change is measured over.
  const halfWin = Math.max(2, Math.round(Math.max(2 * step, minDim * 0.006) / step));
  const rgb: [number, number, number] = [0, 0, 0];

  const fitSide = (iA: number, iB: number): SideFit => {
    const A = quad[iA];
    const B = quad[iB];
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const L = Math.hypot(dx, dy);
    const none: SideFit = { a: 0, b: 0, ok: false };
    if (L < 40) return none;
    const ux = dx / L;
    const uy = dy / L;
    let nx = uy;
    let ny = -ux;
    const mx = (A.x + B.x) / 2;
    const my = (A.y + B.y) / 2;
    // The normal must point away from the middle of the card.
    if ((mx - cx) * nx + (my - cy) * ny < 0) {
      nx = -nx;
      ny = -ny;
    }
    // Averaging along the edge makes thin printed lines disappear and the edge stay.
    const stripHalf = Math.max(2, L * 0.006);
    const stripOffsets = [-1, -0.5, 0, 0.5, 1].map((f) => f * stripHalf);

    const found: Array<{ t: number; u: number }> = [];
    const prof: Float32Array[] = [
      new Float32Array(nSteps + 1),
      new Float32Array(nSteps + 1),
      new Float32Array(nSteps + 1),
    ];
    const grad = new Float32Array(nSteps + 1);

    for (let k = 0; k < SCAN_LINES; k++) {
      const t = SCAN_FROM + ((SCAN_TO - SCAN_FROM) * k) / (SCAN_LINES - 1);
      const bx = A.x + dx * t;
      const by = A.y + dy * t;
      for (let s = 0; s <= nSteps; s++) {
        const u = -bandPx + s * step;
        let r = 0;
        let g = 0;
        let b = 0;
        for (const off of stripOffsets) {
          sampleRgb(px, bx + nx * u + ux * off, by + ny * u + uy * off, rgb);
          r += rgb[0];
          g += rgb[1];
          b += rgb[2];
        }
        prof[0][s] = r / stripOffsets.length;
        prof[1][s] = g / stripOffsets.length;
        prof[2][s] = b / stripOffsets.length;
      }
      const inside: number[] = [];
      for (let s = halfWin; s <= nSteps - halfWin; s++) {
        const d0 = prof[0][s + halfWin] - prof[0][s - halfWin];
        const d1 = prof[1][s + halfWin] - prof[1][s - halfWin];
        const d2 = prof[2][s + halfWin] - prof[2][s - halfWin];
        const g = Math.sqrt(d0 * d0 + d1 * d1 + d2 * d2);
        grad[s] = g;
        inside.push(g);
      }
      const typical = median(inside);
      let bestS = -1;
      let bestScore = 0;
      for (let s = halfWin; s <= nSteps - halfWin; s++) {
        const u = -bandPx + s * step;
        // A slight preference for the place where OpenCV already thought the edge was.
        const score = grad[s] * (1 - 0.08 * (Math.abs(u) / bandPx));
        if (score > bestScore) {
          bestScore = score;
          bestS = s;
        }
      }
      if (bestS < 0) continue;
      const peak = grad[bestS];
      if (peak < 5 || peak / (typical + 2) < 2.2) continue;
      // Exact position: centre of the strong part of the peak (a soft edge gives a wide peak,
      // a sharp edge a narrow one; the centre is right for both).
      let lo = bestS;
      let hi = bestS;
      while (lo - 1 >= halfWin && grad[lo - 1] >= peak * 0.8) lo--;
      while (hi + 1 <= nSteps - halfWin && grad[hi + 1] >= peak * 0.8) hi++;
      let wSum = 0;
      let sSum = 0;
      for (let s = lo; s <= hi; s++) {
        wSum += grad[s];
        sSum += grad[s] * s;
      }
      const sub = wSum > 0 ? sSum / wSum - bestS : 0;
      found.push({ t, u: -bandPx + (bestS + sub) * step });
    }
    if (found.length < 10) return none;

    // Straight line through the good points; points far from it are dropped, a few rounds.
    let kept = found;
    let fit = fitOffsetLine(kept);
    for (let round = 0; round < 4 && fit; round++) {
      const resid = kept.map((p) => Math.abs(p.u - (fit!.a + fit!.b * p.t)));
      const limit = Math.max(1.2 * step, 2.5 * 1.4826 * median(resid));
      const next = kept.filter(
        (p) => Math.abs(p.u - (fit!.a + fit!.b * p.t)) <= limit,
      );
      if (next.length < 8 || next.length === kept.length) break;
      kept = next;
      fit = fitOffsetLine(kept);
    }
    if (!fit || kept.length < 10) return none;
    const tMin = Math.min(...kept.map((p) => p.t));
    const tMax = Math.max(...kept.map((p) => p.t));
    if (tMax - tMin < 0.3) return none;
    const rms = Math.sqrt(
      kept.reduce((sum, p) => sum + (p.u - (fit!.a + fit!.b * p.t)) ** 2, 0) /
        kept.length,
    );
    if (rms > Math.max(2.5 * step, minDim * 0.01)) return none;
    // An edge found at the very end of the search band is most likely not the card edge.
    const uA = fit.a;
    const uB = fit.a + fit.b;
    if (Math.abs(uA) > bandPx * 0.96 || Math.abs(uB) > bandPx * 0.96) return none;
    // Keep the normal inside the result by storing the offset along it.
    return { a: uA, b: fit.b, ok: true };
  };

  const sides: Array<[number, number]> = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
  ];
  const fits = sides.map(([i, j]) => fitSide(i, j));
  const refinedSides = fits.filter((f) => f.ok).length;
  if (refinedSides < 2) return null;

  // The two points that describe each refined line (original line when a side was not refined).
  const lineOf = (index: number): [EdgePoint, EdgePoint] => {
    const [iA, iB] = sides[index];
    const A = quad[iA];
    const B = quad[iB];
    const f = fits[index];
    if (!f.ok) return [A, B];
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const L = Math.hypot(dx, dy);
    let nx = dy / L;
    let ny = -dx / L;
    const mx = (A.x + B.x) / 2;
    const my = (A.y + B.y) / 2;
    if ((mx - cx) * nx + (my - cy) * ny < 0) {
      nx = -nx;
      ny = -ny;
    }
    return [
      { x: A.x + nx * f.a, y: A.y + ny * f.a },
      { x: B.x + nx * (f.a + f.b), y: B.y + ny * (f.a + f.b) },
    ];
  };
  const lines = [0, 1, 2, 3].map(lineOf);
  // Corner i is where side (i-1) meets side i (TL = side 3 x side 0, TR = side 0 x side 1, ...).
  const corners: EdgePoint[] = [];
  for (let i = 0; i < 4; i++) {
    const prev = lines[(i + 3) % 4];
    const cur = lines[i];
    const hit = intersect(prev[0], prev[1], cur[0], cur[1]);
    const tooFar =
      !hit || Math.hypot(hit.x - quad[i].x, hit.y - quad[i].y) > bandPx * 1.6;
    corners.push(tooFar || !hit ? quad[i] : hit);
  }
  return { corners, refinedSides };
}

function quadArea(q: EdgePoint[]): number {
  let sum = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i];
    const b = q[(i + 1) % 4];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

/**
 * `quad` = rough corners in top-left, top-right, bottom-right, bottom-left order (pixels).
 * Returns the exact corners, in the same order. Never throws; returns `quad` unchanged if
 * the edges cannot be located.
 */
export function refineCardCornersFromPixels(
  px: Pixels,
  quad: EdgePoint[],
): EdgePoint[] {
  try {
    let current = quad.map((p) => ({ ...p }));
    let any = false;
    for (const band of BANDS) {
      const next = refineOnce(px, current, band);
      if (!next) continue;
      const before = quadArea(current);
      const after = quadArea(next.corners);
      // The card does not change size by a lot in a round; if it does, something is wrong.
      if (before <= 0 || after < before * 0.8 || after > before * 1.25) continue;
      current = next.corners;
      any = true;
    }
    if (!any) return quad;
    // Tiny inset towards the middle.
    const cx = (current[0].x + current[1].x + current[2].x + current[3].x) / 4;
    const cy = (current[0].y + current[1].y + current[2].y + current[3].y) / 4;
    return current.map((p) => ({
      x: cx + (p.x - cx) * (1 - INSET),
      y: cy + (p.y - cy) * (1 - INSET),
    }));
  } catch {
    return quad;
  }
}

/** Moves the four corners a hair towards the middle (no fringe of page colour on the border). */
export function insetCorners(corners: EdgePoint[], share = INSET): EdgePoint[] {
  const cx = (corners[0].x + corners[1].x + corners[2].x + corners[3].x) / 4;
  const cy = (corners[0].y + corners[1].y + corners[2].y + corners[3].y) / 4;
  return corners.map((p) => ({
    x: cx + (p.x - cx) * (1 - share),
    y: cy + (p.y - cy) * (1 - share),
  }));
}

export function refineCardCorners(
  source: HTMLCanvasElement,
  quad: EdgePoint[],
): EdgePoint[] {
  const ctx = source.getContext("2d", { willReadFrequently: true });
  if (!ctx || !source.width || !source.height) return quad;
  const image = ctx.getImageData(0, 0, source.width, source.height);
  return refineCardCornersFromPixels(
    { data: image.data, width: image.width, height: image.height },
    quad,
  );
}

/* -------------------------------------------------------------------------- */
/* Card on a white page (scan, screenshot, card photographed on white paper)  */
/* -------------------------------------------------------------------------- */

function boxExtreme(
  src: Uint8Array,
  w: number,
  h: number,
  r: number,
  mode: "max" | "min",
): Uint8Array {
  const pick = mode === "max" ? Math.max : Math.min;
  const tmp = new Uint8Array(w * h);
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = mode === "max" ? 0 : 1;
      for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) {
        v = pick(v, src[y * w + k]);
      }
      tmp[y * w + x] = v;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = mode === "max" ? 0 : 1;
      for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) {
        v = pick(v, tmp[k * w + x]);
      }
      out[y * w + x] = v;
    }
  }
  return out;
}

function convexHull(points: EdgePoint[]): EdgePoint[] {
  const pts = [...points].sort((p, q) => p.x - q.x || p.y - q.y);
  if (pts.length < 3) return pts;
  const cross = (o: EdgePoint, a: EdgePoint, b: EdgePoint) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: EdgePoint[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0)
      lower.pop();
    lower.push(p);
  }
  const upper: EdgePoint[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0)
      upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

/** Smallest (tilted) rectangle around a convex hull. */
function minAreaRect(hull: EdgePoint[]): EdgePoint[] | null {
  if (hull.length < 3) return null;
  let best: { area: number; corners: EdgePoint[] } | null = null;
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i];
    const b = hull[(i + 1) % hull.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 1e-6) continue;
    const ux = (b.x - a.x) / len;
    const uy = (b.y - a.y) / len;
    let minU = Infinity;
    let maxU = -Infinity;
    let minV = Infinity;
    let maxV = -Infinity;
    for (const p of hull) {
      const u = (p.x - a.x) * ux + (p.y - a.y) * uy;
      const v = -(p.x - a.x) * uy + (p.y - a.y) * ux;
      if (u < minU) minU = u;
      if (u > maxU) maxU = u;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
    const area = (maxU - minU) * (maxV - minV);
    if (!best || area < best.area) {
      const at = (u: number, v: number): EdgePoint => ({
        x: a.x + u * ux - v * uy,
        y: a.y + u * uy + v * ux,
      });
      best = {
        area,
        corners: [at(minU, minV), at(maxU, minV), at(maxU, maxV), at(minU, maxV)],
      };
    }
  }
  return best ? best.corners : null;
}

/**
 * For a card lying on a clean white / light page (a scan, a screenshot, a card photographed on
 * white paper). OpenCV's outline often fails there because the card is light too. Here the card
 * is simply "everything that is not page colour": that area is filled, the biggest piece is
 * taken and the smallest tilted rectangle around it gives the four corners (pixels).
 * Returns null when the page is not light or no card-shaped area is found.
 */
export function findCardOnLightPagePixels(px: Pixels): EdgePoint[] | null {
  try {
    const scale = Math.min(1, 480 / Math.max(px.width, px.height));
    const w = Math.max(16, Math.round(px.width * scale));
    const h = Math.max(16, Math.round(px.height * scale));
    const minc = new Uint8Array(w * h);
    const rgb: [number, number, number] = [0, 0, 0];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        sampleRgb(px, (x + 0.5) / scale - 0.5, (y + 0.5) / scale - 0.5, rgb);
        minc[y * w + x] = Math.min(rgb[0], rgb[1], rgb[2]);
      }
    }
    const border: number[] = [];
    for (let x = 0; x < w; x++) {
      border.push(minc[x], minc[(h - 1) * w + x]);
    }
    for (let y = 0; y < h; y++) {
      border.push(minc[y * w], minc[y * w + w - 1]);
    }
    const bg = median(border);
    if (bg < 225) return null;
    const thr = bg - 7;
    let mask: Uint8Array = new Uint8Array(w * h);
    for (let i = 0; i < mask.length; i++) mask[i] = minc[i] < thr ? 1 : 0;
    // Close small gaps (white parts inside the card, a faint outline).
    const r = Math.max(2, Math.round(Math.max(w, h) * 0.02));
    // The mask is padded with empty page first, so closing cannot spread to the picture edge.
    {
      const pw = w + 2 * r;
      const ph = h + 2 * r;
      const padded = new Uint8Array(pw * ph);
      for (let y = 0; y < h; y++) {
        padded.set(mask.subarray(y * w, y * w + w), (y + r) * pw + r);
      }
      const closed = boxExtreme(boxExtreme(padded, pw, ph, r, "max"), pw, ph, r, "min");
      const cropped = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        cropped.set(closed.subarray((y + r) * pw + r, (y + r) * pw + r + w), y * w);
      }
      mask = cropped;
    }
    // Fill holes: whatever the outside page cannot reach is inside the card.
    const outside = new Uint8Array(w * h);
    const queue: number[] = [];
    const push = (i: number) => {
      if (!mask[i] && !outside[i]) {
        outside[i] = 1;
        queue.push(i);
      }
    };
    for (let x = 0; x < w; x++) {
      push(x);
      push((h - 1) * w + x);
    }
    for (let y = 0; y < h; y++) {
      push(y * w);
      push(y * w + w - 1);
    }
    for (let qi = 0; qi < queue.length; qi++) {
      const i = queue[qi];
      const x = i % w;
      const y = (i - x) / w;
      if (x > 0) push(i - 1);
      if (x < w - 1) push(i + 1);
      if (y > 0) push(i - w);
      if (y < h - 1) push(i + w);
    }
    const filled = new Uint8Array(w * h);
    for (let i = 0; i < filled.length; i++) filled[i] = outside[i] ? 0 : 1;
    // Biggest connected piece.
    const label = new Int32Array(w * h);
    let bestLabel = 0;
    let bestSize = 0;
    let next = 0;
    for (let start = 0; start < filled.length; start++) {
      if (!filled[start] || label[start]) continue;
      next++;
      let size = 0;
      const stack = [start];
      label[start] = next;
      while (stack.length) {
        const i = stack.pop() as number;
        size++;
        const x = i % w;
        const y = (i - x) / w;
        const visit = (j: number) => {
          if (filled[j] && !label[j]) {
            label[j] = next;
            stack.push(j);
          }
        };
        if (x > 0) visit(i - 1);
        if (x < w - 1) visit(i + 1);
        if (y > 0) visit(i - w);
        if (y < h - 1) visit(i + w);
      }
      if (size > bestSize) {
        bestSize = size;
        bestLabel = next;
      }
    }
    if (bestSize < w * h * 0.12) return null;
    const boundary: EdgePoint[] = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (label[i] !== bestLabel) continue;
        const edge =
          x === 0 ||
          y === 0 ||
          x === w - 1 ||
          y === h - 1 ||
          label[i - 1] !== bestLabel ||
          label[i + 1] !== bestLabel ||
          label[i - w] !== bestLabel ||
          label[i + w] !== bestLabel;
        if (edge) boundary.push({ x, y });
      }
    }
    const rect = minAreaRect(convexHull(boundary));
    if (!rect) return null;
    // Back to full-size pixels; the outer side of the border pixels is the card edge.
    const corners = rect.map((p) => ({
      x: (p.x + 0.5) / scale - 0.5,
      y: (p.y + 0.5) / scale - 0.5,
    }));
    const side = (i: number) =>
      Math.hypot(
        corners[(i + 1) % 4].x - corners[i].x,
        corners[(i + 1) % 4].y - corners[i].y,
      );
    const long = Math.max(side(0), side(1));
    const short = Math.min(side(0), side(1));
    if (short < 20 || long / short < 1.2 || long / short > 2.2) return null;
    if (quadArea(corners) < px.width * px.height * 0.25) return null;
    return corners;
  } catch {
    return null;
  }
}

export function findCardOnLightPage(source: HTMLCanvasElement): EdgePoint[] | null {
  const ctx = source.getContext("2d", { willReadFrequently: true });
  if (!ctx || !source.width || !source.height) return null;
  const image = ctx.getImageData(0, 0, source.width, source.height);
  return findCardOnLightPagePixels({
    data: image.data,
    width: image.width,
    height: image.height,
  });
}
