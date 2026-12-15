import { randomUUID } from "crypto";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getVerifiedRequestSession } from "@/lib/serverAuth";
import CarromWallet from "@/models/CarromWallet";
import CarromMatch from "@/models/CarromMatch";
import { settleOnlineCarromMatch } from "@/lib/carromOnlineEscrow";
import { ENTRY_FEE, POT, REFILL_COINS, START_COINS } from "@/app/games/carrom/walletRules";
import { STRIKERS, STRIKER_MATCH_LIMIT } from "@/app/games/carrom/strikers";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const DAY = 24 * 60 * 60 * 1000;
const fail = (status: number, reason: string) => NextResponse.json({ success: false, reason }, { status });

type WalletRow = { balance: number; openMatch?: string; onlineMatch?: string; strikers?: string[]; trialUsed?: Record<string, number>; matchStrikers?: string[] };

const PAID = STRIKERS.filter((sp) => sp.price > 0);

/** strikers = usable now; unlimited = unlocked by the admin; strikerUses = free matches left */
function shape(w: WalletRow | null) {
  const unlimited: string[] = [];
  const strikers: string[] = [];
  const strikerUses: Record<string, number> = {};
  for (const sp of PAID) {
    if ((w?.strikers ?? []).includes(sp.id)) {
      unlimited.push(sp.id);
      strikers.push(sp.id);
      continue;
    }
    const left = Math.max(0, STRIKER_MATCH_LIMIT - Number(w?.trialUsed?.[sp.id] ?? 0));
    strikerUses[sp.id] = left;
    if (left > 0) strikers.push(sp.id);
  }
  return { balance: w?.balance ?? 0, strikers, unlimited, strikerUses, matchStrikers: w?.openMatch ? (w.matchStrikers ?? []) : [], activeMatch: !!(w?.openMatch || w?.onlineMatch), botMatch: !!w?.openMatch };
}

const FIELDS = "balance openMatch onlineMatch onlineMatchAt strikers trialUsed matchStrikers";

async function loadWallet(userId: string) {
  await connectDB();
  await CarromWallet.updateOne(
    { userId },
    { $setOnInsert: { userId, balance: START_COINS, openMatch: "", onlineMatch: "", onlineMatchAt: null } },
    { upsert: true },
  );

  // Recover an entry lock if a very old active match disappeared from MongoDB's
  // six-hour match TTL. If it still exists and is finished, retry its settlement.
  const current = (await CarromWallet.findOne({ userId }).select("onlineMatch onlineMatchAt").lean()) as { onlineMatch?: string; onlineMatchAt?: Date | null } | null;
  if (current?.onlineMatch) {
    const oldMatch = mongoose.isValidObjectId(current.onlineMatch)
      ? await CarromMatch.findById(current.onlineMatch).lean()
      : null;
    const reservedAt = current.onlineMatchAt ? new Date(current.onlineMatchAt).getTime() : 0;
    const reservationIsStale = !reservedAt || Date.now() - reservedAt > 2 * 60 * 1000;
    if (!oldMatch && reservationIsStale) {
      await CarromWallet.updateOne(
        { userId, onlineMatch: current.onlineMatch },
        { $inc: { balance: ENTRY_FEE }, $set: { onlineMatch: "", onlineMatchAt: null } },
      );
    } else if ((oldMatch as any)?.status === "finished") {
      await settleOnlineCarromMatch(oldMatch);
    }
  }

  // Out of coins: a small free refill, at most once a day, only outside a match.
  await CarromWallet.updateOne(
    {
      userId,
      balance: { $lt: ENTRY_FEE },
      $and: [
        { $or: [{ openMatch: "" }, { openMatch: { $exists: false } }] },
        { $or: [{ onlineMatch: "" }, { onlineMatch: { $exists: false } }] },
      ],
      $or: [{ refilledAt: null }, { refilledAt: { $lt: new Date(Date.now() - DAY) } }],
    },
    { $set: { balance: REFILL_COINS, refilledAt: new Date() } },
  );
  return (await CarromWallet.findOne({ userId }).select(FIELDS).lean()) as WalletRow | null;
}

async function userIdOf(request: Request) {
  const session = await getVerifiedRequestSession(request);
  return session && !session.isBanned ? session.userId : null;
}

export async function GET(request: Request) {
  try {
    const userId = await userIdOf(request);
    if (!userId) return fail(401, "login");
    const wallet = await loadWallet(userId);
    return NextResponse.json({ success: true, ...shape(wallet) });
  } catch (error) {
    console.error("Carrom wallet could not be read:", error);
    return fail(500, "server");
  }
}

/**
 * { action: "start" }                     pays the entry fee
 * { action: "use", matchId, striker }     first shot with a paid striker in this match: takes one free match
 * { action: "finish", matchId, winner }   pays the prize once
 * { action: "abandon" }                   closes a left-over bot match (counts as a loss)
 */
export async function POST(request: Request) {
  try {
    const userId = await userIdOf(request);
    if (!userId) return fail(401, "login");
    const body = await request.json().catch(() => null);
    await loadWallet(userId);

    if (body?.action === "start") {
      const matchId = randomUUID();
      // one atomic step: the balance can never go below zero, even with two tabs
      const wallet = (await CarromWallet.findOneAndUpdate(
        {
          userId,
          balance: { $gte: ENTRY_FEE },
          $and: [
            { $or: [{ openMatch: "" }, { openMatch: { $exists: false } }] },
            { $or: [{ onlineMatch: "" }, { onlineMatch: { $exists: false } }] },
          ],
        },
        { $inc: { balance: -ENTRY_FEE }, $set: { openMatch: matchId, matchStrikers: [] } },
        { new: true },
      ).lean()) as WalletRow | null;
      if (!wallet) {
        const current = await loadWallet(userId);
        return NextResponse.json({ success: false, reason: current?.openMatch || current?.onlineMatch ? "active" : "coins", ...shape(current) }, { status: 400 });
      }
      return NextResponse.json({ success: true, ...shape(wallet), matchId });
    }

    // A bot match lives only in the browser, so after a reload it can never be resumed or finished.
    // This releases the lock. The entry fee stays paid (same as losing). Online matches are not touched.
    if (body?.action === "abandon") {
      await CarromWallet.updateOne({ userId }, { $set: { openMatch: "", matchStrikers: [] } });
      return NextResponse.json({ success: true, ...shape(await loadWallet(userId)) });
    }

    if (body?.action === "use" && typeof body.matchId === "string" && body.matchId) {
      const sp = PAID.find((s) => s.id === body.striker);
      if (!sp) return fail(400, "request");
      // atomic: counted once per match, never more than the limit. Admin-unlocked strikers are not counted
      const counted = (await CarromWallet.findOneAndUpdate(
        {
          userId,
          openMatch: body.matchId,
          strikers: { $ne: sp.id },
          matchStrikers: { $ne: sp.id },
          $or: [{ [`trialUsed.${sp.id}`]: { $exists: false } }, { [`trialUsed.${sp.id}`]: { $lt: STRIKER_MATCH_LIMIT } }],
        },
        { $inc: { [`trialUsed.${sp.id}`]: 1 }, $push: { matchStrikers: sp.id } },
        { new: true },
      ).lean()) as WalletRow | null;
      if (counted) return NextResponse.json({ success: true, ...shape(counted) });
      const now = await loadWallet(userId);
      const allowed = now?.openMatch === body.matchId && ((now?.strikers ?? []).includes(sp.id) || (now?.matchStrikers ?? []).includes(sp.id));
      return NextResponse.json({ success: allowed, reason: allowed ? undefined : "striker", ...shape(now) }, { status: allowed ? 200 : 400 });
    }

    if (body?.action === "finish" && typeof body.matchId === "string" && body.matchId) {
      // NOTE: the winner is reported by the browser. Fine for free game coins; before tournaments
      // with real value, the server has to verify the match itself.
      const prize = body.winner === "you" ? POT : body.winner === "bot" ? 0 : ENTRY_FEE; // draw = fee back
      const wallet = (await CarromWallet.findOneAndUpdate(
        { userId, openMatch: body.matchId },
        { $inc: { balance: prize }, $set: { openMatch: "" } },
        { new: true },
      ).lean()) as WalletRow | null;
      if (!wallet) return fail(400, "match");
      return NextResponse.json({ success: true, ...shape(wallet) });
    }

    return fail(400, "request");
  } catch (error) {
    console.error("Carrom wallet could not be changed:", error);
    return fail(500, "server");
  }
}
