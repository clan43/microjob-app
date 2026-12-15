import { SIZE, type Body, type MatchState, type Side, type Msg } from "./carromEngine";

export type OnlinePlayerSide = "player1" | "player2";

export interface OnlineBoardResult {
  winner: Side;
  points: number;
  penalty: number;
  penalised: Side | null;
  reason: Msg;
  totals: Record<Side, number>;
  board: number;
  over: boolean;
  matchWinner: Side | null;
}

export interface OnlineGameSnapshot {
  coins: Body[];
  striker: Body;
  match: MatchState;
  shots: number;
  score: number;
  lastResult?: OnlineBoardResult | null;
}

const swapSide = (side: Side): Side => (side === "you" ? "bot" : "you");

function mapMatch(match: MatchState, mirrored: boolean): MatchState {
  if (!mirrored) {
    return {
      ...match,
      color: { ...match.color },
      scored: { ...match.scored },
      due: { ...match.due },
      totals: { ...match.totals },
    };
  }

  return {
    ...match,
    turn: swapSide(match.turn),
    color: { you: match.color.bot, bot: match.color.you },
    scored: { you: match.scored.bot, bot: match.scored.you },
    due: { you: match.due.bot, bot: match.due.you },
    queenBy: match.queenBy ? swapSide(match.queenBy) : null,
    totals: { you: match.totals.bot, bot: match.totals.you },
    winner: match.winner ? swapSide(match.winner) : null,
  };
}

function mapBody(body: Body, mirrored: boolean): Body {
  return mirrored ? { ...body, y: SIZE - body.y, vy: -body.vy } : { ...body };
}

function mapResult(result: OnlineBoardResult | null | undefined, mirrored: boolean): OnlineBoardResult | null {
  if (!result) return null;
  const localMatchWinner = result.matchWinner
    ? mirrored ? swapSide(result.matchWinner) : result.matchWinner
    : null;
  const sourceReason = result.reason?.en || "";
  let reason = mirrored
    ? { en: "The board has ended.", bn: "বোর্ডের খেলা শেষ হয়েছে।" }
    : { ...result.reason };

  if (sourceReason.startsWith("Both players disconnected")) {
    reason = {
      en: "Both players disconnected. The entry fees have been returned.",
      bn: "দুই খেলোয়াড়ের সংযোগ বিচ্ছিন্ন হয়েছে। দুজনের এন্ট্রি ফি ফেরত দেওয়া হয়েছে।",
    };
  } else if (sourceReason.startsWith("A player was disconnected")) {
    reason = localMatchWinner === "you"
      ? { en: "Your opponent was disconnected for 90 seconds. You win by forfeit.", bn: "আপনার প্রতিপক্ষ ৯০ সেকেন্ড সংযোগ বিচ্ছিন্ন ছিলেন। আপনি ওয়াকওভার জিতেছেন।" }
      : { en: "You were disconnected for 90 seconds. Your opponent wins by forfeit.", bn: "আপনি ৯০ সেকেন্ড সংযোগ বিচ্ছিন্ন ছিলেন। প্রতিপক্ষ ওয়াকওভার জিতেছেন।" };
  } else if (sourceReason.startsWith("A player left the match")) {
    reason = localMatchWinner === "you"
      ? { en: "Your opponent left the match. You win by forfeit.", bn: "আপনার প্রতিপক্ষ ম্যাচ ছেড়ে দিয়েছেন। আপনি ওয়াকওভার জিতেছেন।" }
      : { en: "You left the match. Your opponent wins by forfeit.", bn: "আপনি ম্যাচ ছেড়ে দিয়েছেন। প্রতিপক্ষ ওয়াকওভার জিতেছেন।" };
  }

  if (!mirrored) {
    return { ...result, totals: { ...result.totals }, reason };
  }
  return {
    ...result,
    winner: swapSide(result.winner),
    penalised: result.penalised ? swapSide(result.penalised) : null,
    totals: { you: result.totals.bot, bot: result.totals.you },
    matchWinner: localMatchWinner,
    reason,
  };
}

/** Converts the canonical player-1 board into the current player's view. */
export function toLocalOnlineSnapshot(snapshot: OnlineGameSnapshot, playerSide: OnlinePlayerSide): OnlineGameSnapshot {
  const mirrored = playerSide === "player2";
  return {
    coins: snapshot.coins.map((body) => mapBody(body, mirrored)),
    striker: mapBody(snapshot.striker, mirrored),
    match: mapMatch(snapshot.match, mirrored),
    shots: snapshot.shots,
    score: snapshot.score,
    lastResult: mapResult(snapshot.lastResult, mirrored),
  };
}

/** Converts the current player's local board back to the canonical player-1 view. */
export function toCanonicalOnlineSnapshot(snapshot: OnlineGameSnapshot, playerSide: OnlinePlayerSide): OnlineGameSnapshot {
  // Mirroring and side swapping are both their own inverse.
  return toLocalOnlineSnapshot(snapshot, playerSide);
}
