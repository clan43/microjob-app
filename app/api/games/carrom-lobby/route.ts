import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getVerifiedRequestSession } from "@/lib/serverAuth";
import User from "@/models/User";
import CarromPresence from "@/models/CarromPresence";
import CarromChallenge from "@/models/CarromChallenge";
import CarromMatch from "@/models/CarromMatch";
import CarromWallet from "@/models/CarromWallet";
import { PRESENCE_STALE_AFTER_MS } from "@/lib/presenceConstants";
import { getAdminCredentials } from "@/lib/adminCredentials";
import { ENTRY_FEE, POT, START_COINS } from "@/app/games/carrom/walletRules";
import { releaseOnlineEntry } from "@/lib/carromOnlineEscrow";
import { baseYOf, createCoins, makeBody, newMatch, SIZE, type Side } from "@/app/games/carrom/carromEngine";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const ONLINE_MS = 20_000; // no ping for this long = gone
const CHALLENGE_MS = 60_000; // time to answer (a player on another page of the site sees the alert within ~15 s)
const COOLDOWN_MS = 60_000; // after "no", the same person can not be asked again for this long

const fail = (status: number, reason: string) => NextResponse.json({ success: false, reason }, { status });
const since = (ms: number) => new Date(Date.now() - ms);

async function latestOutgoing(userId: string) {
  const latest = (await CarromChallenge.findOne({ fromId: userId })
    .sort({ createdAt: -1 })
    .select("toName status matchId createdAt failReason failedSide")
    .lean()) as any;
  if (!latest || latest.status === "finished") return null;
  const acceptedMatch = latest.status === "accepted" && !!latest.matchId;
  const recentChallenge = latest.createdAt && new Date(latest.createdAt).getTime() >= Date.now() - CHALLENGE_MS;
  return acceptedMatch || recentChallenge ? latest : null;
}

async function nameOf(userId: string) {
  if (!mongoose.isValidObjectId(userId)) return "Administrator";
  const user = (await User.findById(userId).select("fullName").lean()) as { fullName?: string } | null;
  return user?.fullName?.trim().slice(0, 40) || "Player"; // never the email or phone number
}

async function ensureGameWallet(userId: string) {
  await CarromWallet.updateOne(
    { userId },
    { $setOnInsert: { userId, balance: START_COINS, openMatch: "", onlineMatch: "", onlineMatchAt: null } },
    { upsert: true },
  );
}

async function reserveOnlineEntry(userId: string, matchId: string) {
  await ensureGameWallet(userId);
  return CarromWallet.findOneAndUpdate(
    {
      userId,
      balance: { $gte: ENTRY_FEE },
      $and: [
        { $or: [{ openMatch: "" }, { openMatch: { $exists: false } }] },
        { $or: [{ onlineMatch: "" }, { onlineMatch: { $exists: false } }] },
      ],
    },
    { $inc: { balance: -ENTRY_FEE }, $set: { onlineMatch: matchId, onlineMatchAt: new Date() } },
    { new: true },
  ).select("userId balance onlineMatch").lean();
}

/** "coins" = not enough game coins, "busy" = already inside another match */
async function whyEntryFailed(userId: string): Promise<"coins" | "busy"> {
  const wallet = (await CarromWallet.findOne({ userId }).select("balance").lean()) as { balance?: number } | null;
  return (wallet?.balance ?? 0) < ENTRY_FEE ? "coins" : "busy";
}

/**
 * { action: "ping", busy }             I am here; returns the online list and my challenges
 * { action: "search", q }            find a player who is online on the site, by name or exact e-mail
 * { action: "challenge-user", to }    to = a user id from the search result
 * { action: "challenge", to }          to = the id from the online list
 * { action: "respond", id, accept }
 * { action: "cancel", id }
 * { action: "hide", hidden }
 */
export async function POST(request: Request) {
  try {
    const session = await getVerifiedRequestSession(request);
    if (!session || session.isBanned) return fail(401, "login");
    const me: string = session.userId;
    const body = await request.json().catch(() => null);
    await connectDB();
    const fresh = () => ({ $gte: since(CHALLENGE_MS) });

    if (body?.action === "ping") {
      await CarromPresence.updateOne(
        { userId: me },
        { $set: { lastSeen: new Date(), busy: !!body.busy, name: await nameOf(me) } },
        { upsert: true },
      );
      const [mine, others, incoming, outgoing, acceptedIncoming, runningMatch] = (await Promise.all([
        CarromPresence.findOne({ userId: me }).select("hidden").lean(),
        CarromPresence.find({ userId: { $ne: me }, hidden: false, lastSeen: { $gte: since(ONLINE_MS) } }).sort({ busy: 1, lastSeen: -1 }).limit(30).select("name busy").lean(),
        CarromChallenge.findOne({ toId: me, status: "pending", createdAt: fresh() }).sort({ createdAt: -1 }).select("fromName").lean(),
        latestOutgoing(me),
        CarromChallenge.findOne({ toId: me, status: "accepted", matchId: { $ne: "" } }).sort({ createdAt: -1 }).select("fromName matchId").lean(),
        // the way back into a running match, whatever happened to the old challenge record
        CarromMatch.findOne({ status: "active", $or: [{ player1Id: me }, { player2Id: me }] }).sort({ updatedAt: -1 }).select("player1Id player1Name player2Name").lean(),
      ])) as any[];
      return NextResponse.json({
        success: true,
        hidden: !!mine?.hidden,
        // the list carries its own ids, not user ids
        players: others.map((p: any) => ({ id: String(p._id), name: p.name, busy: !!p.busy })),
        incoming: incoming && !mine?.hidden ? { id: String(incoming._id), name: incoming.fromName } : null,
        outgoing: outgoing ? { id: String(outgoing._id), name: outgoing.toName, status: outgoing.status, matchId: outgoing.matchId || "", failReason: outgoing.failReason || "", failedSide: outgoing.failedSide || "" } : null,
        runningMatch: runningMatch
          ? { id: String(runningMatch._id), opponentName: (runningMatch.player1Id === me ? runningMatch.player2Name : runningMatch.player1Name) || "Player" }
          : null,
        acceptedIncoming: acceptedIncoming ? { id: acceptedIncoming.matchId, opponentName: acceptedIncoming.fromName || "Player" } : null,
      });
    }

    if (body?.action === "search") {
      // Everyone who is online ON THE SITE (the same list the admin sees), not only the people who
      // already have the carrom page open. Found by part of the name, or by the exact full e-mail
      // (the e-mail itself is never sent back, only the name).
      const q = typeof body.q === "string" ? body.q.trim().slice(0, 80) : "";
      if (q.length < 2) return NextResponse.json({ success: true, players: [] });
      const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); // the text is a name, never a pattern
      const or: Record<string, unknown>[] = [{ fullName: { $regex: safe, $options: "i" } }];
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(q)) or.push({ email: q.toLowerCase() });
      const filter: Record<string, unknown> = {
        isBanned: { $ne: true },
        lastSeenAt: { $gte: since(PRESENCE_STALE_AFTER_MS) },
        $or: or,
      };
      if (mongoose.isValidObjectId(me)) filter._id = { $ne: me };
      const mainAdminEmail = getAdminCredentials().email;
      if (mainAdminEmail) filter.email = { $ne: mainAdminEmail };
      const users = (await User.find(filter).sort({ lastSeenAt: -1 }).limit(20).select("fullName").lean()) as any[];
      const ids = users.map((u) => String(u._id));
      const [presence, matches] = (await Promise.all([
        CarromPresence.find({ userId: { $in: ids } }).select("userId hidden busy lastSeen").lean(),
        CarromMatch.find({ status: "active", $or: [{ player1Id: { $in: ids } }, { player2Id: { $in: ids } }] }).select("player1Id player2Id").lean(),
      ])) as any[][];
      const inMatch = new Set<string>();
      for (const m of matches) { inMatch.add(m.player1Id); inMatch.add(m.player2Id); }
      const presenceOf = new Map<string, any>(presence.map((r: any) => [r.userId, r]));
      const players = users
        .filter((u) => !presenceOf.get(String(u._id))?.hidden) // "do not show me" is respected
        .map((u) => {
          const id = String(u._id);
          const row = presenceOf.get(id);
          const onCarrom = !!row && new Date(row.lastSeen).getTime() >= Date.now() - ONLINE_MS;
          return {
            id,
            name: (u.fullName || "Player").trim().slice(0, 40),
            busy: inMatch.has(id) || (onCarrom && !!row.busy),
            onCarrom,
          };
        });
      return NextResponse.json({ success: true, players });
    }

    if (body?.action === "challenge-user" && mongoose.isValidObjectId(body.to)) {
      // A friend who is online on the site (maybe on another page): he gets an alert and can join.
      const to = String(body.to);
      if (to === me) return fail(400, "gone");
      const target = (await User.findOne({ _id: to, isBanned: { $ne: true }, lastSeenAt: { $gte: since(PRESENCE_STALE_AFTER_MS) } }).select("fullName").lean()) as any;
      if (!target) return fail(400, "gone");
      const theirPresence = (await CarromPresence.findOne({ userId: to }).select("hidden").lean()) as any;
      if (theirPresence?.hidden) return fail(400, "gone");
      if (await CarromMatch.exists({ status: "active", $or: [{ player1Id: to }, { player2Id: to }] })) return fail(400, "opponent-busy");
      if (await CarromMatch.exists({ status: "active", $or: [{ player1Id: me }, { player2Id: me }] })) return fail(400, "busy");
      if (await CarromChallenge.exists({ fromId: me, status: "pending", createdAt: fresh() })) return fail(400, "waiting");
      if (await CarromChallenge.exists({ fromId: me, toId: to, status: "declined", createdAt: { $gte: since(COOLDOWN_MS) } })) return fail(400, "declined");
      await CarromChallenge.create({ fromId: me, fromName: await nameOf(me), toId: to, toName: (target.fullName || "Player").trim().slice(0, 40) });
      return NextResponse.json({ success: true });
    }

    if (body?.action === "challenge" && mongoose.isValidObjectId(body.to)) {
      const target = (await CarromPresence.findOne({ _id: body.to, hidden: false, busy: false, lastSeen: { $gte: since(ONLINE_MS) } }).lean()) as any;
      if (!target || target.userId === me) return fail(400, "gone");
      if (await CarromMatch.exists({ status: "active", $or: [{ player1Id: me }, { player2Id: me }] })) return fail(400, "busy");
      if (await CarromChallenge.exists({ fromId: me, status: "pending", createdAt: fresh() })) return fail(400, "waiting");
      if (await CarromChallenge.exists({ fromId: me, toId: target.userId, status: "declined", createdAt: { $gte: since(COOLDOWN_MS) } })) return fail(400, "declined");
      await CarromChallenge.create({ fromId: me, fromName: await nameOf(me), toId: target.userId, toName: target.name });
      return NextResponse.json({ success: true });
    }

    if ((body?.action === "respond" || body?.action === "cancel") && mongoose.isValidObjectId(body.id)) {
      const respond = body.action === "respond";
      if (!respond) {
        const changed = await CarromChallenge.findOneAndUpdate(
          { _id: body.id, fromId: me, status: "pending", createdAt: fresh() },
          { $set: { status: "cancelled" } },
        );
        return changed ? NextResponse.json({ success: true }) : fail(400, "gone");
      }

      if (body.accept !== true) {
        const changed = await CarromChallenge.findOneAndUpdate(
          { _id: body.id, toId: me, status: "pending", createdAt: fresh() },
          { $set: { status: "declined" } },
        );
        return changed ? NextResponse.json({ success: true }) : fail(400, "gone");
      }

      // Claim the invitation once so two rapid clicks cannot create two matches.
      const challenge = (await CarromChallenge.findOneAndUpdate(
        { _id: body.id, toId: me, status: "pending", createdAt: fresh() },
        { $set: { status: "starting" } },
        { new: true },
      ).lean()) as any;
      if (!challenge) {
        const already = (await CarromChallenge.findOne({ _id: body.id, toId: me, status: "accepted" }).select("matchId").lean()) as any;
        return already?.matchId ? NextResponse.json({ success: true, matchId: already.matchId }) : fail(400, "gone");
      }

      const matchId = new mongoose.Types.ObjectId();
      const matchIdText = String(matchId);
      let reservedFrom = false;
      let reservedTo = false;
      try {
        // Both entry fees are reserved before the shared match becomes visible.
        // The wallet filters are atomic and prevent double entry or a negative balance.
        const fromWallet = await reserveOnlineEntry(challenge.fromId, matchIdText);
        if (!fromWallet) {
          const why = await whyEntryFailed(challenge.fromId);
          await CarromChallenge.updateOne({ _id: challenge._id, status: "starting" }, { $set: { status: "declined", failReason: why, failedSide: "from" } });
          return fail(400, why === "coins" ? "opponent-coins" : "opponent-busy");
        }
        reservedFrom = true;

        const toWallet = await reserveOnlineEntry(challenge.toId, matchIdText);
        if (!toWallet) {
          const why = await whyEntryFailed(challenge.toId);
          await releaseOnlineEntry(challenge.fromId, matchIdText);
          reservedFrom = false;
          await CarromChallenge.updateOne({ _id: challenge._id, status: "starting" }, { $set: { status: "declined", failReason: why, failedSide: "to" } });
          return fail(400, why);
        }
        reservedTo = true;

        const first: Side = Math.random() < 0.5 ? "you" : "bot";
        const matchState = newMatch(first);
        const initialState = {
          coins: createCoins(),
          striker: makeBody(SIZE / 2, baseYOf(first), "striker"),
          match: matchState,
          shots: 0,
          score: 0,
          lastResult: null,
        };
        const now = new Date();
        await CarromMatch.create({
          _id: matchId,
          challengeId: String(challenge._id),
          player1Id: challenge.fromId,
          player1Name: challenge.fromName || "Player 1",
          player2Id: challenge.toId,
          player2Name: challenge.toName || "Player 2",
          version: 0,
          status: "active",
          state: initialState,
          player1LastSeenAt: now,
          player2LastSeenAt: now,
          entryFee: ENTRY_FEE,
          pot: POT,
          escrowStatus: "held",
          finishReason: "",
        });
        const accepted = await CarromChallenge.updateOne(
          { _id: challenge._id, status: "starting" },
          { $set: { status: "accepted", matchId: matchIdText } },
        );
        if (!accepted.modifiedCount) {
          const created = await CarromMatch.findById(matchId).lean();
          if (created) {
            const draw = { ...(created as any).state, match: { ...(created as any).state.match, over: true, winner: null } };
            await CarromMatch.updateOne({ _id: matchId, status: "active" }, { $set: { state: draw, status: "finished", finishReason: "challenge-race" } });
            const ended = await CarromMatch.findById(matchId).lean();
            if (ended) await import("@/lib/carromOnlineEscrow").then((m) => m.settleOnlineCarromMatch(ended));
          }
          return fail(409, "gone");
        }
        return NextResponse.json({ success: true, matchId: matchIdText, entryFee: ENTRY_FEE, prize: POT });
      } catch (error) {
        if (reservedFrom) await releaseOnlineEntry(challenge.fromId, matchIdText);
        if (reservedTo) await releaseOnlineEntry(challenge.toId, matchIdText);
        await CarromMatch.deleteOne({ _id: matchId, status: "active" });
        await CarromChallenge.updateOne({ _id: challenge._id, status: "starting" }, { $set: { status: "pending" } });
        throw error;
      }
    }

    if (body?.action === "hide") {
      await CarromPresence.updateOne({ userId: me }, { $set: { hidden: !!body.hidden }, $setOnInsert: { lastSeen: new Date() } }, { upsert: true });
      return NextResponse.json({ success: true });
    }

    return fail(400, "request");
  } catch (error) {
    console.error("Carrom lobby failed:", error);
    return fail(500, "server");
  }
}
