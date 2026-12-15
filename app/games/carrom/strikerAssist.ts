// app/games/carrom/strikerAssist.ts
// The real power of the better strikers: a small correction of the aim when a shot is about to miss.
// It plays the shot on a copy of the board (same physics as the game) at slightly different angles
// and takes the smallest correction that pockets the shooter's coin. Pure code, no React / DOM.
import { anyMoving, cloneBody, stepPhysics, type Body, type Kind, type PhysWorld } from "./carromEngine";

export interface AssistInput {
  coins: Body[];
  striker: Body;
  vx: number;
  vy: number;
  /** biggest correction in degrees (0 = no help) */
  maxDeg: number;
  pocketBonus: number;
  /** coins that count as a success for this shooter */
  good: Kind[];
}

const STEP_DEG = 0.5;

function rate(i: AssistInput, vx: number, vy: number): number {
  const w: PhysWorld = {
    coins: i.coins.map(cloneBody),
    striker: { ...cloneBody(i.striker), vx, vy },
    sinks: [],
    score: 0,
    events: [],
    pocketBonus: i.pocketBonus,
    bonusKinds: i.good,
  };
  let frames = 0;
  do {
    stepPhysics(w);
    w.sinks.length = 0;
  } while (anyMoving(w) && ++frames < 1400);
  let total = 0;
  for (const e of w.events) {
    if (e === "foul") total -= 100;
    else if (i.good.includes(e as Kind)) total += 10;
    else total -= 8; // opponent's coin, or the queen when it may not be taken
  }
  return total;
}

export function assistShot(i: AssistInput): { vx: number; vy: number } {
  const same = { vx: i.vx, vy: i.vy };
  if (i.maxDeg <= 0 || rate(i, i.vx, i.vy) > 0) return same; // already a good shot: do not touch it
  for (let deg = STEP_DEG; deg <= i.maxDeg + 1e-9; deg += STEP_DEG) {
    for (const sign of [1, -1]) {
      const a = (sign * deg * Math.PI) / 180;
      const vx = i.vx * Math.cos(a) - i.vy * Math.sin(a);
      const vy = i.vx * Math.sin(a) + i.vy * Math.cos(a);
      if (rate(i, vx, vy) > 0) return { vx, vy };
    }
  }
  return same;
}
