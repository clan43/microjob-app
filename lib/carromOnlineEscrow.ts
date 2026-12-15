import { ENTRY_FEE, POT } from "@/app/games/carrom/walletRules";
import CarromWallet from "@/models/CarromWallet";
import CarromMatch from "@/models/CarromMatch";

export async function releaseOnlineEntry(userId: string, matchId: string) {
  return CarromWallet.updateOne(
    { userId, onlineMatch: matchId },
    { $inc: { balance: ENTRY_FEE }, $set: { onlineMatch: "", onlineMatchAt: null } },
  );
}

/**
 * Settle an online match once. The wallet's onlineMatch field is the per-player
 * idempotency key: even if a request is retried after a partial DB failure, a
 * player can receive the pot/refund only once.
 */
export async function settleOnlineCarromMatch(match: any) {
  if (!match || match.status !== "finished" || match.escrowStatus !== "held") return;
  const matchId = String(match._id);
  const winner = match.state?.match?.winner as "you" | "bot" | null | undefined;

  if (winner === "you") {
    await CarromWallet.updateOne(
      { userId: match.player1Id, onlineMatch: matchId },
      { $inc: { balance: Number(match.pot) || POT }, $set: { onlineMatch: "", onlineMatchAt: null } },
    );
    await CarromWallet.updateOne(
      { userId: match.player2Id, onlineMatch: matchId },
      { $set: { onlineMatch: "", onlineMatchAt: null } },
    );
  } else if (winner === "bot") {
    await CarromWallet.updateOne(
      { userId: match.player2Id, onlineMatch: matchId },
      { $inc: { balance: Number(match.pot) || POT }, $set: { onlineMatch: "", onlineMatchAt: null } },
    );
    await CarromWallet.updateOne(
      { userId: match.player1Id, onlineMatch: matchId },
      { $set: { onlineMatch: "", onlineMatchAt: null } },
    );
  } else {
    // A draw (including both players disconnecting) returns each entry fee.
    await Promise.all([
      releaseOnlineEntry(match.player1Id, matchId),
      releaseOnlineEntry(match.player2Id, matchId),
    ]);
  }

  await CarromMatch.updateOne(
    { _id: match._id, escrowStatus: "held" },
    { $set: { escrowStatus: "settled", settledAt: new Date() } },
  );
}
