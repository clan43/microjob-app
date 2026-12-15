// app/games/carrom/botConfig.ts
// Settings of the carrom bot (edited by the admin in Admin -> Carrom Bot) and the code that turns
// the bot's perfect plan into a human-like shot: the bot still works out the best shot, then "hands
// shake" a little. The shakier the shot is to play (big cut angle, long distance, hard power) the more
// it can go wrong, and the more coins in a row the bot has pocketed the more tired it gets.
// No React / DOM / engine imports, so the admin panel, the API and the game can all use it.

export interface CarromBotConfig {
  /** "human" = makes mistakes like a good player, "perfect" = never misses (for testing only) */
  mode: "human" | "perfect";
  /** 0..100 overall skill. 100 = never misses, 60 = good club player, 30 = beginner */
  skill: number;
  /** aim error in degrees on a difficult shot at skill 60 (smaller = more accurate) */
  aimNoiseDeg: number;
  /** power error in percent on a difficult shot at skill 60 */
  powerNoisePct: number;
  /** extra error (in %) added for every coin the bot has pocketed in a row in this turn */
  chainFatigue: number;
  /** chance (in %) that the bot simply plays a bad shot (too hard, wild aim) */
  blunderPct: number;
  /** make the bot easier when it keeps winning and harder when it keeps losing */
  adaptive: boolean;
  /** the bot's win rate (in %) the adaptive mode tries to reach */
  targetWinRate: number;
  /** how strongly the adaptive mode reacts (0 = not at all, 100 = a lot) */
  adaptStrength: number;
  /** how long the bot "thinks" before it moves (milliseconds) */
  thinkingMs: number;
}

export const DEFAULT_BOT_CONFIG: CarromBotConfig = {
  mode: "human",
  skill: 62,
  aimNoiseDeg: 1.3,
  powerNoisePct: 7,
  chainFatigue: 30,
  blunderPct: 5,
  adaptive: true,
  targetWinRate: 50,
  adaptStrength: 50,
  thinkingMs: 900,
};

export const BOT_PRESETS: { id: string; label: string; labelBn: string; patch: Partial<CarromBotConfig> }[] = [
  { id: "easy", label: "Easy", labelBn: "সহজ", patch: { mode: "human", skill: 35, aimNoiseDeg: 1.6, powerNoisePct: 9, chainFatigue: 45, blunderPct: 10 } },
  { id: "medium", label: "Medium", labelBn: "মাঝারি", patch: { mode: "human", skill: 52, aimNoiseDeg: 1.4, powerNoisePct: 8, chainFatigue: 35, blunderPct: 7 } },
  { id: "pro", label: "Pro (like a champion)", labelBn: "প্রো (চ্যাম্পিয়নের মতো)", patch: { mode: "human", skill: 78, aimNoiseDeg: 1.1, powerNoisePct: 6, chainFatigue: 22, blunderPct: 3 } },
  { id: "perfect", label: "Perfect (testing only)", labelBn: "পারফেক্ট (শুধু টেস্টের জন্য)", patch: { mode: "perfect" } },
];

const num = (v: unknown, min: number, max: number, fallback: number): number => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

/** takes anything (a database record, a form) and returns a safe, complete config */
export function sanitizeBotConfig(raw: unknown): CarromBotConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_BOT_CONFIG;
  return {
    mode: r.mode === "perfect" ? "perfect" : "human",
    skill: Math.round(num(r.skill, 0, 100, d.skill)),
    aimNoiseDeg: Math.round(num(r.aimNoiseDeg, 0, 6, d.aimNoiseDeg) * 100) / 100,
    powerNoisePct: Math.round(num(r.powerNoisePct, 0, 30, d.powerNoisePct) * 10) / 10,
    chainFatigue: Math.round(num(r.chainFatigue, 0, 100, d.chainFatigue)),
    blunderPct: Math.round(num(r.blunderPct, 0, 40, d.blunderPct) * 10) / 10,
    adaptive: typeof r.adaptive === "boolean" ? r.adaptive : d.adaptive,
    targetWinRate: Math.round(num(r.targetWinRate, 20, 80, d.targetWinRate)),
    adaptStrength: Math.round(num(r.adaptStrength, 0, 100, d.adaptStrength)),
    thinkingMs: Math.round(num(r.thinkingMs, 200, 4000, d.thinkingMs)),
  };
}

/* ------------------------------------------------------------------ */
/* Adaptive difficulty                                                 */
/* ------------------------------------------------------------------ */
/**
 * Multiplier for the bot's shakiness from how the last boards went (`botWins` / `boards` counted
 * by this browser). 1 = unchanged, above 1 = shakier (the bot has been winning too much),
 * below 1 = steadier (the bot has been losing too much).
 */
export function adaptiveMultiplier(cfg: CarromBotConfig, recent: ("bot" | "you")[]): number {
  if (!cfg.adaptive || cfg.mode === "perfect" || recent.length < 2) return 1;
  const last = recent.slice(-10);
  const botRate = last.filter((w) => w === "bot").length / last.length;
  const diff = botRate - cfg.targetWinRate / 100; // +0.5 = the bot wins far too often
  const m = 1 + (cfg.adaptStrength / 100) * diff * 3;
  return Math.min(2.6, Math.max(0.35, m));
}

/* ------------------------------------------------------------------ */
/* Making the shot human                                               */
/* ------------------------------------------------------------------ */
export interface PlannedShot {
  vx: number;
  vy: number;
  /** 0..1 of full power */
  power: number;
  /** how hard the shot is to play: 0 (easy) ... about 1.3 (very hard) */
  difficulty: number;
}

export interface HumanizeContext {
  /** how many coins the bot has pocketed in a row in this turn so far */
  chain: number;
  /** from adaptiveMultiplier() */
  adapt: number;
  rng?: () => number;
}

export interface HumanShot {
  vx: number;
  vy: number;
  power: number;
  /** false when the shot is exactly the planned one */
  changed: boolean;
  blunder: boolean;
}

export function humanizeShot(shot: PlannedShot, cfg: CarromBotConfig, ctx: HumanizeContext): HumanShot {
  const same: HumanShot = { vx: shot.vx, vy: shot.vy, power: shot.power, changed: false, blunder: false };
  if (cfg.mode === "perfect" || cfg.skill >= 100) return same;
  const rng = ctx.rng ?? Math.random;
  const gauss = () => {
    const u = Math.max(1e-9, rng());
    const v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  // skill 60 -> 1.0, 100 -> 0, 20 -> 2.0
  const skillMul = (100 - cfg.skill) / 40;
  const fatigue = 1 + (cfg.chainFatigue / 100) * Math.max(0, ctx.chain);
  const mul = skillMul * ctx.adapt * fatigue;
  // easy shots are nearly safe, hard ones are shaky
  const hard = 0.15 + Math.max(0, shot.difficulty);
  let angSd = cfg.aimNoiseDeg * mul * hard; // degrees
  let powSd = (cfg.powerNoisePct / 100) * mul * hard;
  let powBoost = 1;
  const blunder = rng() * 100 < cfg.blunderPct * Math.min(2, Math.max(0.3, ctx.adapt));
  if (blunder) {
    angSd = Math.max(angSd, 1.2) * 3;
    powBoost = 1.15 + rng() * 0.45; // pushes it too hard: striker/coins fly past or into a pocket
  }
  const speed = Math.hypot(shot.vx, shot.vy);
  if (speed < 1e-6) return same;
  const ang = Math.atan2(shot.vy, shot.vx) + (gauss() * angSd * Math.PI) / 180;
  const power = Math.min(1, Math.max(0.12, shot.power * (1 + gauss() * powSd) * powBoost));
  const newSpeed = speed * (power / shot.power);
  return { vx: Math.cos(ang) * newSpeed, vy: Math.sin(ang) * newSpeed, power, changed: true, blunder };
}
