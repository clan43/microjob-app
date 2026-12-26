// app/games/carrom/carromEngine.ts
// Pure game logic (no React, no DOM): board constants, physics and the match rules.
// The same code runs in the browser game and in the bot's "what if" simulations, so a shot the bot
// plans plays out exactly the same way on the real board.

/* ------------------------------------------------------------------ */
/* Board constants (logical units, the canvas is scaled to any size)   */
/* ------------------------------------------------------------------ */
export const SIZE = 600;
export const FRAME = 30;
export const L = FRAME;
export const R = SIZE - FRAME;
export const T = FRAME;
export const B = SIZE - FRAME;

export const COIN_R = 14; // was 11.5 - bigger coins so they are easy to see and hit on phones
export const STRIKER_R = 18; // was 15 - bigger striker for phones
export const POCKET_R = 22; // was 25 - slightly smaller pockets, closer to a real carrom board
export const POCKETS: [number, number][] = [
  [36, 36],
  [SIZE - 36, 36],
  [36, SIZE - 36],
  [SIZE - 36, SIZE - 36],
];

export const BASE_Y = 504; // striker baseline of the human player (bottom)
export const BOT_BASE_Y = SIZE - BASE_Y; // striker baseline of the opponent (top)
export const BASE_MIN = 120;
export const BASE_MAX = 480;

export const MAX_SPEED = 24; // px per 1/60s at full power
export const MAX_DRAG = 150; // px of pull-back for full power
export const FRICTION = 0.978; // velocity kept per 1/60s
export const WALL_E = 0.78; // wall bounciness
export const COIN_E = 0.95; // coin bounciness
export const SUB = 4; // physics sub-steps per frame

export const POINTS = { white: 20, black: 10, queen: 50 } as const; // practice mode only
export const FOUL_PENALTY = 10; // practice mode only

export type Kind = "white" | "black" | "queen" | "striker";
export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  m: number;
  /** optional own friction (speed kept per frame). Only the player's special strikers use it */
  fr?: number;
  kind: Kind;
  alive: boolean;
}
/** a body that just fell into a pocket (only for the sinking animation) */
export interface Sink {
  x: number;
  y: number;
  px: number;
  py: number;
  r: number;
  kind: Kind;
  t: number; // 0..1
}
/** one thing that should be heard: who hit what, how hard and where */
export interface Hit {
  type: "coin" | "striker" | "wall" | "pocket";
  v: number; // impact speed (board units per frame)
  x: number; // where, for left / right sound
  at: number; // 0..1 moment inside the frame
}
/** everything the physics needs; the game state and the bot's simulations both fit this */
export interface PhysWorld {
  coins: Body[];
  striker: Body;
  sinks: Sink[];
  score: number;
  events: string[];
  /** special strikers: the pocket catches these coin kinds this many px earlier (never the striker) */
  pocketBonus?: number;
  bonusKinds?: Kind[];
  /** filled with collisions when present (the real board only, never the bot's simulations) */
  hits?: Hit[];
}

/* ------------------------------------------------------------------ */
/* Setup                                                               */
/* ------------------------------------------------------------------ */
export function makeBody(x: number, y: number, kind: Kind): Body {
  const striker = kind === "striker";
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    r: striker ? STRIKER_R : COIN_R,
    m: striker ? 2.4 : 1,
    kind,
    alive: true,
  };
}

export function createCoins(): Body[] {
  const c = SIZE / 2;
  const coins: Body[] = [makeBody(c, c, "queen")];
  // inner ring: 6 coins, alternating
  for (let i = 0; i < 6; i++) {
    const a = (i * 60 * Math.PI) / 180;
    coins.push(makeBody(c + Math.cos(a) * COIN_R * (24 / 11.5), c + Math.sin(a) * COIN_R * (24 / 11.5), i % 2 === 0 ? "black" : "white"));
  }
  // outer ring: 12 coins, alternating, rotated 15deg so they sit between the inner ones
  for (let i = 0; i < 12; i++) {
    const a = ((15 + i * 30) * Math.PI) / 180;
    coins.push(makeBody(c + Math.cos(a) * COIN_R * 4, c + Math.sin(a) * COIN_R * 4, i % 2 === 0 ? "white" : "black"));
  }
  return coins;
}

/** is the striker allowed to stand at x on the baseline (no coin underneath)? */
export function baselineFree(coins: Body[], x: number, baseY: number): boolean {
  for (const c of coins) {
    if (!c.alive) continue;
    const dx = c.x - x;
    const dy = c.y - baseY;
    if (dx * dx + dy * dy < (STRIKER_R + COIN_R + 1) * (STRIKER_R + COIN_R + 1)) return false;
  }
  return true;
}

/** Puts the striker on a baseline at x, moving to the nearest free spot if coins are in the way. */
export function placeStriker(g: { coins: Body[]; striker: Body }, wantedX: number, baseY: number = BASE_Y): number {
  const clamp = (v: number) => Math.min(BASE_MAX, Math.max(BASE_MIN, v));
  const start = clamp(wantedX);
  let x = start;
  for (let d = 0; d <= BASE_MAX - BASE_MIN; d += 6) {
    const a = clamp(start + d);
    const b = clamp(start - d);
    if (baselineFree(g.coins, a, baseY)) {
      x = a;
      break;
    }
    if (baselineFree(g.coins, b, baseY)) {
      x = b;
      break;
    }
  }
  g.striker.x = x;
  g.striker.y = baseY;
  g.striker.vx = 0;
  g.striker.vy = 0;
  g.striker.alive = true;
  return x;
}

/* ------------------------------------------------------------------ */
/* Physics                                                             */
/* ------------------------------------------------------------------ */
export function stepPhysics(g: PhysWorld) {
  const bodies: Body[] = [];
  if (g.striker.alive) bodies.push(g.striker);
  for (const c of g.coins) if (c.alive) bodies.push(c);
  const h = 1 / SUB;
  const damp = Math.pow(FRICTION, h);
  const bonusPr2 = (POCKET_R + (g.pocketBonus ?? 0)) ** 2;
  const pr2 = POCKET_R * POCKET_R;

  for (let s = 0; s < SUB; s++) {
    for (const b of bodies) {
      if (!b.alive) continue;
      b.x += b.vx * h;
      b.y += b.vy * h;
      const dm = b.fr ? Math.pow(b.fr, h) : damp;
      b.vx *= dm;
      b.vy *= dm;
      if (b.vx * b.vx + b.vy * b.vy < 0.0009) {
        b.vx = 0;
        b.vy = 0;
      }
      // walls
      const inVx = b.vx;
      const inVy = b.vy;
      if (b.x < L + b.r) {
        b.x = L + b.r;
        b.vx = Math.abs(b.vx) * WALL_E;
      } else if (b.x > R - b.r) {
        b.x = R - b.r;
        b.vx = -Math.abs(b.vx) * WALL_E;
      }
      if (b.y < T + b.r) {
        b.y = T + b.r;
        b.vy = Math.abs(b.vy) * WALL_E;
      } else if (b.y > B - b.r) {
        b.y = B - b.r;
        b.vy = -Math.abs(b.vy) * WALL_E;
      }
      if (g.hits) {
        // a bounce flips the direction: report how hard it was
        const v = Math.max(inVx * b.vx < 0 ? Math.abs(inVx) : 0, inVy * b.vy < 0 ? Math.abs(inVy) : 0);
        if (v > 0.35) g.hits.push({ type: "wall", v, x: b.x, at: s * h });
      }
      // pockets
      for (let p = 0; p < 4; p++) {
        const px = POCKETS[p][0];
        const py = POCKETS[p][1];
        const ddx = b.x - px;
        const ddy = b.y - py;
        if (ddx * ddx + ddy * ddy < (g.bonusKinds?.includes(b.kind) ? bonusPr2 : pr2)) {
          g.hits?.push({ type: "pocket", v: Math.hypot(b.vx, b.vy), x: px, at: s * h });
          g.sinks.push({ x: b.x, y: b.y, px, py, r: b.r, kind: b.kind, t: 0 });
          b.alive = false;
          b.vx = 0;
          b.vy = 0;
          if (b.kind === "striker") {
            g.score = Math.max(0, g.score - FOUL_PENALTY);
            g.events.push("foul");
          } else {
            g.score += POINTS[b.kind];
            g.events.push(b.kind);
          }
          break;
        }
      }
    }
    // coin / striker collisions
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < bodies.length; j++) {
        const c = bodies[j];
        if (!c.alive) continue;
        const dx = c.x - a.x;
        const dy = c.y - a.y;
        const min = a.r + c.r;
        if (dx > min || dx < -min || dy > min || dy < -min) continue;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist >= min || dist === 0) continue;
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = min - dist;
        const inv = 1 / a.m + 1 / c.m;
        a.x -= nx * overlap * (1 / a.m / inv);
        a.y -= ny * overlap * (1 / a.m / inv);
        c.x += nx * overlap * (1 / c.m / inv);
        c.y += ny * overlap * (1 / c.m / inv);
        const vn = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
        if (vn > 0) {
          if (vn > 0.35) g.hits?.push({ type: a.kind === "striker" || c.kind === "striker" ? "striker" : "coin", v: vn, x: a.x, at: s * h });
          const imp = (-(1 + COIN_E) * -vn) / inv;
          a.vx -= (imp * nx) / a.m;
          a.vy -= (imp * ny) / a.m;
          c.vx += (imp * nx) / c.m;
          c.vy += (imp * ny) / c.m;
        }
      }
    }
  }
}

export function anyMoving(g: { coins: Body[]; striker: Body }): boolean {
  if (g.striker.alive && (g.striker.vx !== 0 || g.striker.vy !== 0)) return true;
  for (const c of g.coins) if (c.alive && (c.vx !== 0 || c.vy !== 0)) return true;
  return false;
}

export function cloneBody(b: Body): Body {
  return { x: b.x, y: b.y, vx: b.vx, vy: b.vy, r: b.r, m: b.m, fr: b.fr, kind: b.kind, alive: b.alive };
}

export interface SimResult {
  coins: Body[];
  striker: Body;
  events: string[];
  frames: number;
}

/**
 * Plays one shot on a copy of the board, exactly like the real game does, and returns how it ended.
 * The striker starts at (x, baseY) and leaves with speed (vx, vy).
 */
export function simulateShot(coins: Body[], x: number, baseY: number, vx: number, vy: number, maxFrames = 1400): SimResult {
  const world: PhysWorld = {
    coins: coins.map(cloneBody),
    striker: makeBody(x, baseY, "striker"),
    sinks: [],
    score: 0,
    events: [],
  };
  world.striker.vx = vx;
  world.striker.vy = vy;
  let frames = 0;
  do {
    stepPhysics(world);
    frames++;
    world.sinks.length = 0;
  } while (anyMoving(world) && frames < maxFrames);
  return { coins: world.coins, striker: world.striker, events: world.events, frames };
}

/* ------------------------------------------------------------------ */
/* Match rules (International Carrom Federation style, "point carrom") */
/* ------------------------------------------------------------------ */
export type Side = "you" | "bot";
export type Piece = "white" | "black";
export const other = (s: Side): Side => (s === "you" ? "bot" : "you");
export const baseYOf = (s: Side): number => (s === "you" ? BASE_Y : BOT_BASE_Y);

/** a message in both languages (the page picks the one that matches the visitor's language) */
export interface Msg {
  en: string;
  bn: string;
}
const M = (en: string, bn: string): Msg => ({ en, bn });
const joinMsg = (parts: Msg[]): Msg => ({ en: parts.map((p) => p.en).join(" "), bn: parts.map((p) => p.bn).join(" ") });

export const MATCH_TARGET = 25; // a game is won at 25 points ...
export const MAX_BOARDS = 8; // ... or after eight boards, whichever comes first
export const QUEEN_POINTS = 3;
export const QUEEN_STOP = 22; // no more queen points once the winner already has 22
export const LOST_BOARD_POINTS = 3; // board lost by a wrong last coin: the opponent gets these

export interface MatchState {
  turn: Side;
  color: Record<Side, Piece>;
  /** own coins this side has pocketed itself (needed before the queen may be taken) */
  scored: Record<Side, number>;
  /** coins this side still owes because it pocketed the striker with nothing to give back */
  due: Record<Side, number>;
  queen: "board" | "pending" | "covered";
  queenBy: Side | null;
  totals: Record<Side, number>;
  board: number; // 1-based number of the board being played
  over: boolean; // the whole game is decided
  winner: Side | null; // game winner (null = draw / not over)
}

export function newMatch(first: Side): MatchState {
  // the player with white breaks
  return {
    turn: first,
    color: { you: first === "you" ? "white" : "black", bot: first === "bot" ? "white" : "black" },
    scored: { you: 0, bot: 0 },
    due: { you: 0, bot: 0 },
    queen: "board",
    queenBy: null,
    totals: { you: 0, bot: 0 },
    board: 1,
    over: false,
    winner: null,
  };
}

/** next board: fresh state, colours swap so the other player breaks with white */
export function nextBoardMatch(m: MatchState): MatchState {
  const youWhite = m.color.you === "white";
  const first: Side = youWhite ? "bot" : "you";
  const n = newMatch(first);
  n.totals = { ...m.totals };
  n.board = m.board + 1;
  return n;
}

export function cloneMatch(m: MatchState): MatchState {
  return {
    turn: m.turn,
    color: { ...m.color },
    scored: { ...m.scored },
    due: { ...m.due },
    queen: m.queen,
    queenBy: m.queenBy,
    totals: { ...m.totals },
    board: m.board,
    over: m.over,
    winner: m.winner,
  };
}

export function countOnBoard(coins: Body[], kind: Kind): number {
  let n = 0;
  for (const c of coins) if (c.alive && c.kind === kind) n++;
  return n;
}

/** nearest free place around the centre spot, used for the queen and for coins that come back */
function freeSpotNearCentre(world: { coins: Body[]; striker: Body }): { x: number; y: number } {
  const cx = SIZE / 2;
  const cy = SIZE / 2;
  const ok = (x: number, y: number) => {
    for (const c of world.coins) {
      if (!c.alive) continue;
      const dx = c.x - x;
      const dy = c.y - y;
      if (dx * dx + dy * dy < (COIN_R * 2 + 0.6) * (COIN_R * 2 + 0.6)) return false;
    }
    if (world.striker.alive) {
      const dx = world.striker.x - x;
      const dy = world.striker.y - y;
      if (dx * dx + dy * dy < (STRIKER_R + COIN_R + 0.6) * (STRIKER_R + COIN_R + 0.6)) return false;
    }
    return true;
  };
  if (ok(cx, cy)) return { x: cx, y: cy };
  for (let ring = 1; ring <= 10; ring++) {
    const r = ring * (COIN_R * 2 + 1);
    const steps = ring * 8;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (ok(x, y)) return { x, y };
    }
  }
  return { x: cx, y: cy };
}

/** puts one pocketed coin of this kind back on the board; false if there is none to put back */
function putBack(world: { coins: Body[]; striker: Body }, kind: Kind): boolean {
  const dead = world.coins.find((c) => !c.alive && c.kind === kind);
  if (!dead) return false;
  const p = freeSpotNearCentre(world);
  dead.x = p.x;
  dead.y = p.y;
  dead.vx = 0;
  dead.vy = 0;
  dead.alive = true;
  return true;
}

export interface BoardEnd {
  winner: Side;
  /** points the winner scored on this board */
  points: number;
  /** kept for the saved/online result shape; official rules never take points away, so this is 0 */
  penalty: number;
  penalised: Side | null;
  reason: Msg;
}

export interface ShotResult {
  /** the same player shoots again */
  continues: boolean;
  next: Side;
  msg: Msg;
  boardEnd: BoardEnd | null;
  // facts about the shot, used by the bot to judge it
  foul: boolean;
  ownScored: number; // own coins pocketed and kept
  theirs: number; // opponent coins pocketed (they stay pocketed, turn is lost)
  queenCovered: boolean;
  queenPending: boolean;
  queenReturned: boolean;
}

/**
 * Applies the rules to a finished shot. `events` is what the physics reported (in order).
 * Changes `m` (turn, scores, queen) and `world` (coins that go back to the board).
 */
export function resolveShot(world: { coins: Body[]; striker: Body }, m: MatchState, me: Side, events: string[]): ShotResult {
  const opp = other(me);
  const myC = m.color[me] as Kind;
  const opC = m.color[opp] as Kind;
  const Y = me === "you";
  const foul = events.includes("foul");
  const own = events.filter((k) => k === myC).length;
  const theirs = events.filter((k) => k === opC).length;
  const queenIn = events.includes("queen");

  const parts: Msg[] = [];
  let continues = false;
  let ownScored = 0;
  let queenCovered = false;
  let queenPending = false;
  let queenReturned = false;
  let queenEarly = false;
  let owed = false;

  // last own coin went in together with the striker while the queen was still not covered
  const lastWithStriker = foul && own > 0 && m.queen !== "covered" && countOnBoard(world.coins, myC) === 0;

  if (foul) {
    // striker pocketed: the coins pocketed in this very shot come back, and one more of the player's coins
    // goes back to the centre; the queen can not be covered any more, so it goes back too
    if (queenIn || m.queen === "pending") {
      putBack(world, "queen");
      m.queen = "board";
      m.queenBy = null;
      queenReturned = true;
    }
    let giveBack = own + 1;
    while (giveBack-- > 0) {
      if (!putBack(world, myC)) {
        m.due[me] += 1;
        owed = true;
      }
    }
    continues = own > 0 && theirs === 0; // "two coins come back and you shoot again"
  } else {
    let sankOwn = false;
    for (let i = 0; i < own; i++) {
      sankOwn = true;
      if (m.due[me] > 0) {
        m.due[me] -= 1; // pays an old due: the coin goes straight back
        putBack(world, myC);
      } else {
        m.scored[me] += 1;
        ownScored += 1;
      }
    }
    if (m.queen === "pending" && m.queenBy === me) {
      // the queen was pocketed on the previous shot: this shot has to cover it
      if (sankOwn) {
        m.queen = "covered";
        queenCovered = true;
      } else {
        putBack(world, "queen");
        m.queen = "board";
        m.queenBy = null;
        queenReturned = true;
      }
    } else if (queenIn) {
      if (sankOwn) {
        m.queen = "covered"; // pocketed together with an own coin: covered at once
        m.queenBy = me;
        queenCovered = true;
      } else if (m.scored[me] === 0 || theirs > 0) {
        putBack(world, "queen"); // too early (no own coin yet) or an opponent coin went in with it
        queenReturned = true;
        queenEarly = m.scored[me] === 0;
      } else {
        m.queen = "pending";
        m.queenBy = me;
        queenPending = true;
      }
    }
    continues = (sankOwn || queenPending) && theirs === 0;
  }

  // ---- has the board been decided? ----
  const myLeft = countOnBoard(world.coins, myC);
  const opLeft = countOnBoard(world.coins, opC);
  let boardEnd: BoardEnd | null = null;

  // ---- official (ICF) rules: a lost board never cuts points, the other player scores them ----
  const oppHasQueenValue = m.totals[opp] < QUEEN_STOP;
  const lostBoardPts = oppHasQueenValue ? LOST_BOARD_POINTS : 1;
  const win = (side: Side, points: number, reason: Msg): BoardEnd => {
    m.totals[side] += points;
    return { winner: side, points, penalty: 0, penalised: null, reason };
  };

  if (theirs > 0 && opLeft === 0) {
    // pocketed the opponent's last coin
    const coveredByMeBefore = m.queen === "covered" && m.queenBy === me && !queenCovered;
    if (myLeft === 0 && queenCovered) {
      // both last coins in the very shot that covers the queen
      boardEnd = win(me, m.totals[me] < QUEEN_STOP ? QUEEN_POINTS : 1, Y
        ? M("You covered the queen with both last coins — you win the board.", "দুই পক্ষের শেষ গুটির সাথে রানি কভার করেছেন — বোর্ড জিতলেন।")
        : M("Bot covered the queen with both last coins and wins the board.", "দুই পক্ষের শেষ গুটির সাথে রানি কভার করে বট বোর্ড জিতেছে।"));
    } else {
      const pts = myLeft === 0
        ? (coveredByMeBefore ? 1 : lostBoardPts)
        : myLeft + (!coveredByMeBefore && oppHasQueenValue ? QUEEN_POINTS : 0);
      boardEnd = win(opp, pts, Y
        ? M("You pocketed the opponent's last coin — you lose the board.", "আপনি প্রতিপক্ষের শেষ গুটি পকেট করেছেন — বোর্ড হারলেন।")
        : M("Bot pocketed your last coin — bot loses the board.", "বট আপনার শেষ গুটি পকেট করেছে — বট বোর্ড হারল।"));
    }
  } else if (lastWithStriker || (!foul && myLeft === 0 && m.queen !== "covered")) {
    // last own coin gone while the queen is still on the board
    boardEnd = win(opp, lostBoardPts, Y
      ? M("You pocketed your last coin before covering the queen — you lose the board.", "রানি কভার করার আগেই নিজের শেষ গুটি পকেট করেছেন — বোর্ড হারলেন।")
      : M("Bot pocketed its last coin before covering the queen — bot loses the board.", "রানি কভার করার আগেই বট নিজের শেষ গুটি পকেট করেছে — বট বোর্ড হারল।"));
  } else if (!foul && myLeft === 0) {
    const queenPts = m.queenBy === me && m.totals[me] < QUEEN_STOP ? QUEEN_POINTS : 0;
    boardEnd = win(me, opLeft + queenPts, Y
      ? M("You cleared all your coins — you win the board!", "আপনি নিজের সব গুটি পকেট করেছেন — বোর্ড জিতলেন!")
      : M("Bot cleared all its coins and wins the board.", "বট নিজের সব গুটি পকেট করে বোর্ড জিতেছে।"));
  }
  if (boardEnd) {
    continues = false;
    if (m.totals.you >= MATCH_TARGET || m.totals.bot >= MATCH_TARGET || m.board >= MAX_BOARDS) {
      m.over = true;
      m.winner = m.totals.you === m.totals.bot ? null : m.totals.you > m.totals.bot ? "you" : "bot";
    }
  }

  // ---- message for the player ----
  if (!boardEnd) {
    if (foul) {
      parts.push(
        Y
          ? M("Foul! Your striker fell in a pocket — a coin goes back to the centre.", "ফাউল! আপনার স্ট্রাইকার পকেটে পড়েছে — একটি গুটি আবার মাঝখানে ফিরে গেল।")
          : M("Foul! Bot's striker fell in a pocket — a coin goes back to the centre.", "ফাউল! বটের স্ট্রাইকার পকেটে পড়েছে — একটি গুটি আবার মাঝখানে ফিরে গেল।"),
      );
      if (owed)
        parts.push(
          Y
            ? M("(Nothing to give back yet, so you owe one coin.)", "(এখনো ফেরত দেওয়ার মতো গুটি নেই, তাই একটি গুটি বাকি রইল।)")
            : M("(Nothing to give back yet, so bot owes one coin.)", "(এখনো ফেরত দেওয়ার মতো গুটি নেই, তাই বটের একটি গুটি বাকি রইল।)"),
        );
    } else {
      if (queenCovered)
        parts.push(
          Y
            ? M("Queen covered!", "রানি কভার হয়েছে!")
            : M("Bot covered the queen.", "বট রানি কভার করেছে।"),
        );
      if (queenPending)
        parts.push(
          Y
            ? M("Queen pocketed! Now pocket one of your own coins to cover it.", "রানি পকেট হয়েছে! এবার নিজের একটি গুটি পকেট করে রানি কভার করুন।")
            : M("Bot pocketed the queen and must cover it now.", "বট রানি পকেট করেছে, এখন কভার করতে হবে।"),
        );
      if (queenReturned && queenEarly)
        parts.push(
          Y
            ? M("The queen needs one of your own coins pocketed first — it goes back to the centre.", "রানির আগে নিজের একটি গুটি পকেট করতে হয় — রানি মাঝখানে ফিরে গেল।")
            : M("The queen was too early for bot — it goes back to the centre.", "বটের জন্য রানি খুব আগেই পকেট হয়েছে — মাঝখানে ফিরে গেল।"),
        );
      else if (queenReturned)
        parts.push(
          Y
            ? M("Queen not covered — it goes back to the centre.", "রানি কভার হয়নি — আবার মাঝখানে ফিরে গেল।")
            : M("Bot could not cover the queen — it goes back to the centre.", "বট রানি কভার করতে পারেনি — আবার মাঝখানে ফিরে গেল।"),
        );
      if (ownScored > 0 && !queenCovered && !queenPending)
        parts.push(Y ? M("Pocketed!", "পকেট হয়েছে!") : M("Bot pocketed a coin.", "বট একটি গুটি পকেট করেছে।"));
      if (theirs > 0)
        parts.push(
          Y
            ? M("You pocketed the opponent's coin — it stays pocketed and your turn ends.", "প্রতিপক্ষের গুটি পকেট করেছেন — গুটিটা পকেটেই থাকবে, আপনার পালা শেষ।")
            : M("Bot pocketed one of your coins — it stays pocketed and bot's turn ends.", "বট আপনার একটি গুটি পকেট করেছে — সেটা পকেটেই থাকবে, বটের পালা শেষ।"),
        );
    }
    if (parts.length === 0) {
      parts.push(
        Y
          ? M("No coin pocketed.", "কোনো গুটি পকেট হয়নি।")
          : M("Bot played a safe shot.", "বট একটি নিরাপদ শট খেলল।"),
      );
    }
    if (continues) parts.push(Y ? M("Shoot again!", "আবার খেলুন!") : M("Bot shoots again.", "বট আবার খেলবে।"));
    else parts.push(Y ? M("Bot's turn.", "বটের পালা।") : M("Your turn.", "এবার আপনার পালা।"));
  }

  const next: Side = continues ? me : opp;
  m.turn = next;
  return {
    continues,
    next,
    msg: boardEnd ? boardEnd.reason : joinMsg(parts),
    boardEnd,
    foul,
    ownScored,
    theirs,
    queenCovered,
    queenPending,
    queenReturned,
  };
}
