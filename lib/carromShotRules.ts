import { MATCH_TARGET, MAX_BOARDS, QUEEN_POINTS, type Side } from "@/app/games/carrom/carromEngine";
import type { OnlineGameSnapshot } from "@/app/games/carrom/onlineMatch";

/** the shortest time one real shot can take (aim + the coins rolling) */
export const MIN_SHOT_GAP_MS = 800;

const MAX_GAIN = 9 + QUEEN_POINTS; // all opponent coins left + queen

/**
 * Server-side sanity check of one saved shot. The server does not re-run the physics, but it refuses
 * every state that the rules can never produce: a forged "I won", a score that jumps, the opponent's
 * points being changed by the shooter, a match that ends before a board ended, coins that change kind.
 * Returns null when the move is acceptable, otherwise a short reason.
 */
export function checkShotTransition(prevRaw: unknown, nextRaw: OnlineGameSnapshot, mover: Side): string | null {
  const prev = prevRaw as OnlineGameSnapshot | null;
  if (!prev?.match || !Array.isArray(prev.coins)) return null; // nothing to compare with (old match record)
  const next = nextRaw;
  const opp: Side = mover === "you" ? "bot" : "you";

  if (prev.match.over) return "already-over";

  // coins: same pieces in the same order (they can be pocketed or come back, never change kind)
  if (prev.coins.length !== next.coins.length) return "coins";
  for (let i = 0; i < prev.coins.length; i++) if (prev.coins[i].kind !== next.coins[i].kind) return "coins";

  // boards only go forward, one at a time
  const sameBoard = next.match.board === prev.match.board;
  if (!sameBoard && next.match.board !== prev.match.board + 1) return "board";
  if (sameBoard && (next.match.color.you !== prev.match.color.you || next.match.color.bot !== prev.match.color.bot)) return "color";
  if (next.shots > prev.shots + 1) return "shots";

  // points never go down; one shot can add points to only one side (the other side scores when the shooter loses a board)
  const gain = next.match.totals[mover] - prev.match.totals[mover];
  const oppGain = next.match.totals[opp] - prev.match.totals[opp];
  if (gain < 0 || gain > MAX_GAIN || oppGain < 0 || oppGain > MAX_GAIN) return "score";
  if (gain > 0 && oppGain > 0) return "score";
  if (next.match.totals.you < 0 || next.match.totals.bot < 0) return "score";

  // the game ends only when a board has just ended and the end rule is really met
  if (next.match.over) {
    const reached = next.match.totals.you >= MATCH_TARGET || next.match.totals.bot >= MATCH_TARGET;
    const lastBoard = prev.match.board >= MAX_BOARDS;
    if (!reached && !lastBoard) return "early-end";
    if (!next.lastResult || next.lastResult.over !== true) return "early-end";
    const { you, bot } = next.match.totals;
    const expected: Side | null = you === bot ? null : you > bot ? "you" : "bot";
    if (next.match.winner !== expected) return "winner";
  } else if (next.match.winner !== null) {
    return "winner";
  }
  return null;
}
