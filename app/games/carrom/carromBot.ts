// app/games/carrom/carromBot.ts
// The carrom bot. It never guesses: it works out every sensible shot with geometry, plays each one on a
// copy of the board with the real physics + the real rules, and picks the best result. Because the
// physics is exactly the same on the real board, the shot it picked plays out exactly as planned.
//
// What it takes into account
//   - pockets its own coins (and keeps the turn), never pockets the striker or the opponent's coins
//   - the queen: only goes for it when it has checked that it can cover it straight after
//   - never pockets its last coin before the queen is covered, never pockets the opponent's last coin
//   - looks one shot ahead, so it prefers shots that leave another easy coin
//   - when nothing can be pocketed it plays a safe shot that leaves you the hardest position

import {
  B,
  BASE_MAX,
  BASE_MIN,
  COIN_R,
  L,
  MAX_SPEED,
  POCKETS,
  POCKET_R,
  R,
  STRIKER_R,
  T,
  baseYOf,
  baselineFree,
  cloneMatch,
  other,
  resolveShot,
  simulateShot,
  type Body,
  type MatchState,
  type ShotResult,
  type Side,
} from "./carromEngine";

export interface BotShot {
  /** where the striker stands on the bot's baseline */
  x: number;
  vx: number;
  vy: number;
  /** 0..1 of full power */
  power: number;
  /** how hard the shot is to play (0 easy ... ~1.3 very hard); used to decide how likely a human-like miss is */
  difficulty: number;
  /** what the bot expects to happen (for tests / debugging) */
  expect: ShotResult;
}

export interface BotOptions {
  /** the bot stops looking for better shots after this long (it still always answers) */
  budgetMs?: number;
  /** called every few milliseconds so the page stays smooth while the bot thinks */
  yieldFn?: () => Promise<void>;
  /** return true to abandon the search (new game started, page left ...) */
  cancelled?: () => boolean;
  rng?: () => number;
}

interface Cand {
  x: number;
  vx: number;
  vy: number;
  power: number;
  pre: number; // cheap guess of how good it is (lower = better), used to decide what to simulate first
  diff: number; // how hard it is to play (0 easy ... 1.3 very hard)
}
interface Scored extends Cand {
  value: number;
  coins: Body[];
  striker: Body;
  match: MatchState;
  res: ShotResult;
}

const SPEED_LOSS = 0.022; // a sliding coin loses this much speed per unit of distance (1 - friction)
const HIT_GAIN = 1.376; // speed a coin gets from a head-on hit by the striker (restitution and masses)
const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

class Clock {
  private last = now();
  private start = now();
  constructor(
    readonly budget: number,
    private yieldFn: () => Promise<void>,
    private isCancelled: () => boolean,
  ) {}
  get cancelled() {
    return this.isCancelled();
  }
  get spent() {
    return now() - this.start;
  }
  get over() {
    return this.spent > this.budget;
  }
  async tick() {
    if (now() - this.last > 9) {
      await this.yieldFn();
      this.last = now();
    }
  }
}

/* ------------------------------------------------------------------ */
/* Geometry                                                            */
/* ------------------------------------------------------------------ */
function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + dx * t;
  const cy = ay + dy * t;
  return Math.hypot(px - cx, py - cy);
}

function freeXs(coins: Body[], baseY: number, step: number): number[] {
  const xs: number[] = [];
  for (let x = BASE_MIN; x <= BASE_MAX + 0.01; x += step) if (baselineFree(coins, x, baseY)) xs.push(x);
  return xs;
}

/** how easy are these coins to pocket right now (straight line to a pocket)? Only used to break ties. */
function potential(coins: Body[], kind: string): number {
  let sum = 0;
  for (const t of coins) {
    if (!t.alive || t.kind !== kind) continue;
    let best = 0;
    for (const [px, py] of POCKETS) {
      const d = Math.hypot(px - t.x, py - t.y);
      let clear = true;
      for (const c of coins) {
        if (!c.alive || c === t) continue;
        if (segDist(c.x, c.y, t.x, t.y, px, py) < COIN_R * 2 - 1) {
          clear = false;
          break;
        }
      }
      if (clear) best = Math.max(best, 1 / (1 + d / 170));
    }
    sum += best;
  }
  return sum;
}

/**
 * Every "hit coin T so that it rolls into pocket P" shot, from every free spot on the baseline,
 * with the power needed (and a few stronger versions).
 */
function potCandidates(coins: Body[], baseY: number, targets: Body[], xs: number[]): Cand[] {
  const out: Cand[] = [];
  const inward = baseY > 300 ? -1 : 1; // the striker has to go towards the middle of the board
  for (const t of targets) {
    for (const [px, py] of POCKETS) {
      const dpx = px - t.x;
      const dpy = py - t.y;
      const dPT = Math.hypot(dpx, dpy);
      if (dPT < 1) continue;
      const bx = dpx / dPT;
      const by = dpy / dPT;
      // another coin in the way of the coin's own path to the pocket?
      let blocked = false;
      for (const c of coins) {
        if (!c.alive || c === t) continue;
        if (segDist(c.x, c.y, t.x, t.y, px, py) < COIN_R * 2 - 1.5) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      // First the exact line to the pocket. If that gives no shot at all (a coin against the wall,
      // where the striker can not get behind it) try slightly bent lines: the coin is pushed along
      // the rail and bounces into the pocket, like a player would do.
      const rots = [0];
      let made = 0;
      for (let ri = 0; ri < rots.length; ri++) {
        const rot = rots[ri];
        const cr = Math.cos(rot);
        const sr = Math.sin(rot);
        const ux = bx * cr - by * sr;
        const uy = bx * sr + by * cr;
        // where the striker has to be (centre) when it touches the coin
        const gx = t.x - ux * (STRIKER_R + COIN_R);
        const gy = t.y - uy * (STRIKER_R + COIN_R);
        if (gx >= L + STRIKER_R && gx <= R - STRIKER_R && gy >= T + STRIKER_R && gy <= B - STRIKER_R) {
          const bent = rot !== 0;
          const vcMin = SPEED_LOSS * Math.max(0, dPT - POCKET_R + 4) * (bent ? 1.2 : 1) + 0.05;
          for (const sx of xs) {
            const dx = gx - sx;
            const dy = gy - baseY;
            if (dy * inward <= 0) continue;
            const D = Math.hypot(dx, dy);
            if (D < 1) continue;
            const cos = (dx * ux + dy * uy) / D;
            if (cos < 0.2) continue;
            // anything between the striker and the coin?
            let clear = true;
            for (const c of coins) {
              if (!c.alive || c === t) continue;
              if (segDist(c.x, c.y, sx, baseY, gx, gy) < STRIKER_R + COIN_R - 0.4) {
                clear = false;
                break;
              }
            }
            if (!clear) continue;
            const v0min = Math.max(3, vcMin / (HIT_GAIN * cos) + SPEED_LOSS * D);
            if (v0min > MAX_SPEED) continue;
            const seen = new Set<number>();
            for (const mul of bent ? [1.2, 1.6, 2.2, 3.2] : [1.04, 1.3, 1.75, 2.4, 3.4]) {
              const v0 = Math.min(MAX_SPEED, v0min * mul);
              const key = Math.round(v0 * 4);
              if (seen.has(key)) continue;
              seen.add(key);
              made++;
              out.push({
                x: sx,
                vx: (dx / D) * v0,
                vy: (dy / D) * v0,
                power: v0 / MAX_SPEED,
                pre: (1 - cos) * 140 + D * 0.05 + dPT * 0.12 + mul * 6 + (bent ? 40 : 0),
                diff: 0.45 * ((1 - cos) / 0.8) + 0.3 * Math.min(1, (D + dPT) / 800) + 0.25 * (v0 / MAX_SPEED) + (bent ? 0.25 : 0),
              });
            }
          }
        }
        if (ri === 0 && made === 0) rots.push(0.07, -0.07, 0.14, -0.14, 0.26, -0.26);
      }
    }
  }
  out.sort((a, b) => a.pre - b.pre);
  return out;
}

/** shots straight at a coin (breaks, combinations, clearing the way) plus random ones */
function exploreCandidates(coins: Body[], baseY: number, xs: number[], rng: () => number, count: number): Cand[] {
  const out: Cand[] = [];
  const inward = baseY > 300 ? -1 : 1;
  const push = (x: number, ang: number, power: number) => {
    const v = power * MAX_SPEED;
    const vx = Math.cos(ang) * v;
    const vy = Math.sin(ang) * v;
    if (vy * inward <= 0) return;
    out.push({ x, vx, vy, power, pre: 0, diff: 0.9 }); // combinations and breaks are hard to play
  };
  const live = coins.filter((c) => c.alive);
  for (let i = 0; i < count; i++) {
    const x = xs[Math.floor(rng() * xs.length)];
    const c = live[Math.floor(rng() * live.length)];
    const base = Math.atan2(c.y - baseY, c.x - x);
    const ang = base + (rng() - 0.5) * 0.18;
    push(x, ang, 0.35 + rng() * 0.65);
  }
  return out;
}

/** gentle shots that should not pocket anything (used when there is nothing to pocket) */
function safeCandidates(baseY: number, xs: number[], rng: () => number, count: number, coins: Body[]): Cand[] {
  const out: Cand[] = [];
  const inward = baseY > 300 ? -1 : 1;
  const live = coins.filter((c) => c.alive);
  for (let i = 0; i < count; i++) {
    const x = xs[Math.floor(rng() * xs.length)];
    let ang: number;
    if (rng() < 0.55 && live.length) {
      const c = live[Math.floor(rng() * live.length)];
      ang = Math.atan2(c.y - baseY, c.x - x) + (rng() - 0.5) * 0.5;
    } else {
      ang = (inward < 0 ? -Math.PI / 2 : Math.PI / 2) + (rng() - 0.5) * 2.2;
    }
    const power = 0.12 + rng() * 0.4;
    const v = power * MAX_SPEED;
    const vx = Math.cos(ang) * v;
    const vy = Math.sin(ang) * v;
    if (vy * inward <= 0) continue;
    out.push({ x, vx, vy, power, pre: 0, diff: 0.1 });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Judging a shot                                                      */
/* ------------------------------------------------------------------ */
function valueOf(res: ShotResult, me: Side): number {
  if (res.boardEnd) return res.boardEnd.winner === me ? 1e6 + res.boardEnd.points * 1000 : -1e6;
  let v = 0;
  v += 400 * res.ownScored;
  if (res.queenCovered) v += 500;
  if (res.queenPending) v += 300;
  if (res.foul) v -= 1500;
  v -= 900 * res.theirs;
  if (res.queenReturned) v -= 200;
  if (res.continues) v += 250;
  return v;
}

function evaluate(coins: Body[], m: MatchState, me: Side, c: Cand): Scored {
  const sim = simulateShot(coins, c.x, baseYOf(me), c.vx, c.vy);
  const mm = cloneMatch(m);
  const res = resolveShot({ coins: sim.coins, striker: sim.striker }, mm, me, sim.events);
  return { ...c, value: valueOf(res, me), coins: sim.coins, striker: sim.striker, match: mm, res };
}

function targetsFor(coins: Body[], m: MatchState, me: Side): Body[] {
  const myC = m.color[me];
  const pending = m.queen === "pending" && m.queenBy === me;
  return coins.filter((c) => c.alive && (c.kind === myC || (!pending && c.kind === "queen" && m.scored[me] > 0)));
}

/** the best result of a quick search of one side's pocketing shots (used to look one shot ahead) */
async function bestPot(
  coins: Body[],
  m: MatchState,
  side: Side,
  limit: number,
  clock: Clock,
): Promise<Scored | null> {
  const baseY = baseYOf(side);
  const xs = freeXs(coins, baseY, 12);
  if (!xs.length) return null;
  const cands = potCandidates(coins, baseY, targetsFor(coins, m, side), xs).slice(0, limit);
  let best: Scored | null = null;
  for (const c of cands) {
    if (clock.cancelled) return best;
    await clock.tick();
    const s = evaluate(coins, m, side, c);
    if (!best || s.value > best.value) best = s;
    if (best.res.boardEnd && best.res.boardEnd.winner === side) break; // can not do better than winning
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* The bot's decision                                                  */
/* ------------------------------------------------------------------ */
export async function planShot(coins: Body[], m: MatchState, me: Side, opts: BotOptions = {}): Promise<BotShot | null> {
  const clock = new Clock(opts.budgetMs ?? 3500, opts.yieldFn ?? (async () => {}), opts.cancelled ?? (() => false));
  let seed = 1234567;
  const rng =
    opts.rng ??
    (() => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    });
  const baseY = baseYOf(me);
  const opp = other(me);
  let xs = freeXs(coins, baseY, 8);
  if (!xs.length) xs = freeXs(coins, baseY, 2);
  if (!xs.length) xs = [BASE_MIN + (BASE_MAX - BASE_MIN) / 2];

  const finish = (s: Scored): BotShot => ({ x: s.x, vx: s.vx, vy: s.vy, power: s.power, difficulty: s.diff, expect: s.res });

  /* 1. every pocketing shot geometry can find */
  const targets = targetsFor(coins, m, me);
  const pots = potCandidates(coins, baseY, targets, xs);
  const scored: Scored[] = [];
  for (const c of pots.slice(0, 320)) {
    if (clock.cancelled) return null;
    await clock.tick();
    scored.push(evaluate(coins, m, me, c));
    if (clock.spent > clock.budget * 0.6) break;
  }
  /* 2. some wild ones as well: breaks, combinations, bank shots */
  const pocketing = scored.filter((s) => s.value > 0).length;
  const exploreCount = pocketing > 0 ? 40 : 170;
  for (const c of exploreCandidates(coins, baseY, xs, rng, exploreCount)) {
    if (clock.cancelled) return null;
    await clock.tick();
    if (clock.spent > clock.budget * 0.7) break;
    scored.push(evaluate(coins, m, me, c));
  }

  /* 3. look one shot ahead for the best few that keep the turn */
  const keepers = scored
    .filter((s) => s.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 9);
  let bestTotal = -Infinity;
  let best: Scored | null = null;
  for (const s of keepers) {
    if (clock.cancelled) return null;
    let total = s.value;
    if (!s.res.boardEnd && s.res.continues && s.match.turn === me) {
      let follow = 0;
      if (!clock.over) {
        const f = await bestPot(s.coins, s.match, me, 26, clock);
        follow = f ? f.value : 0;
        const pendingQueen = s.match.queen === "pending" && s.match.queenBy === me;
        if (pendingQueen && follow <= 0) follow = -700; // would not be able to cover the queen
        else if (follow < 0) follow = 0;
      }
      total += 0.75 * follow;
    }
    total += potential(s.coins, m.color[me]) * 15 - potential(s.coins, m.color[opp]) * 6;
    if (total > bestTotal) {
      bestTotal = total;
      best = s;
    }
  }
  if (best && bestTotal > 0) return finish(best);

  /* 4. nothing to pocket: a safe shot that leaves the opponent the worst position */
  const safe: Scored[] = [];
  for (const c of safeCandidates(baseY, xs, rng, 150, coins)) {
    if (clock.cancelled) return null;
    await clock.tick();
    if (clock.spent > clock.budget * 0.85) break;
    const s = evaluate(coins, m, me, c);
    if (!s.res.foul && s.res.theirs === 0 && s.res.ownScored === 0 && !s.res.queenPending && !s.res.boardEnd && !s.res.queenReturned) {
      safe.push(s);
    }
  }
  if (safe.length) {
    const myC = m.color[me];
    const oppC = m.color[opp];
    const stat = new Map<Scored, number>();
    for (const s of safe) stat.set(s, potential(s.coins, oppC) * 10 - potential(s.coins, myC) * 3);
    safe.sort((a, b) => (stat.get(a) ?? 0) - (stat.get(b) ?? 0));
    let pick = safe[0];
    let pickThreat = Infinity;
    for (const s of safe.slice(0, 9)) {
      if (clock.cancelled) return null;
      if (clock.over) break;
      const reply = await bestPot(s.coins, s.match, opp, 22, clock);
      const threat = reply && reply.value > 0 ? reply.value : 0;
      const total = threat * 10 + (stat.get(s) ?? 0);
      if (total < pickThreat) {
        pickThreat = total;
        pick = s;
      }
    }
    return finish(pick);
  }

  /* 5. last resort: the least bad thing found so far */
  if (scored.length) {
    scored.sort((a, b) => b.value - a.value);
    return finish(scored[0]);
  }
  // nothing at all (should not happen): a gentle straight shot
  const x = xs[Math.floor(xs.length / 2)];
  const inward = baseY > 300 ? -1 : 1;
  const v = 0.15 * MAX_SPEED;
  const sim = evaluate(coins, m, me, { x, vx: 0, vy: inward * v, power: 0.15, pre: 0, diff: 0.1 });
  return finish(sim);
}
