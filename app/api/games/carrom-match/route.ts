import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getVerifiedRequestSession } from "@/lib/serverAuth";
import CarromMatch from "@/models/CarromMatch";
import CarromChallenge from "@/models/CarromChallenge";
import { settleOnlineCarromMatch } from "@/lib/carromOnlineEscrow";
import { checkShotTransition, MIN_SHOT_GAP_MS } from "@/lib/carromShotRules";
import { BASE_MAX, BASE_MIN, SIZE, type Body, type MatchState } from "@/app/games/carrom/carromEngine";
import type { OnlineGameSnapshot } from "@/app/games/carrom/onlineMatch";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const DISCONNECT_GRACE_MS = 90_000;
const HEARTBEAT_WRITE_MS = 5_000;
const fail = (status: number, reason: string) => NextResponse.json({ success: false, reason }, { status });
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const validPair = (pair: any, min = 0, max = 1000) =>
  pair && Number.isInteger(pair.you) && pair.you >= min && pair.you <= max && Number.isInteger(pair.bot) && pair.bot >= min && pair.bot <= max;

function validBody(value: unknown, striker = false): value is Body {
  if (!value || typeof value !== "object") return false;
  const body = value as Record<string, unknown>;
  const kinds = striker ? ["striker"] : ["white", "black", "queen"];
  return (
    kinds.includes(String(body.kind)) &&
    finite(body.x) && body.x >= 0 && body.x <= SIZE &&
    finite(body.y) && body.y >= 0 && body.y <= SIZE &&
    finite(body.vx) && Math.abs(body.vx) <= 0.001 &&
    finite(body.vy) && Math.abs(body.vy) <= 0.001 &&
    finite(body.r) && body.r > 0 && body.r < 40 &&
    finite(body.m) && body.m > 0 && body.m < 20 &&
    typeof body.alive === "boolean" &&
    (body.fr === undefined || (finite(body.fr) && body.fr > 0 && body.fr <= 1.1))
  );
}

function validMatch(value: unknown): value is MatchState {
  if (!value || typeof value !== "object") return false;
  const match = value as Record<string, any>;
  const validSide = (side: unknown) => side === "you" || side === "bot";

  return (
    validSide(match.turn) &&
    match.color && ["white", "black"].includes(match.color.you) && ["white", "black"].includes(match.color.bot) &&
    match.color.you !== match.color.bot &&
    validPair(match.scored, 0, 9) && validPair(match.due, 0, 9) && validPair(match.totals, 0, 1000) &&
    ["board", "pending", "covered"].includes(match.queen) &&
    (match.queenBy === null || validSide(match.queenBy)) &&
    Number.isInteger(match.board) && match.board >= 1 && match.board <= 8 &&
    typeof match.over === "boolean" &&
    (match.winner === null || validSide(match.winner))
  );
}

function validSnapshot(value: unknown): value is OnlineGameSnapshot {
  if (!value || typeof value !== "object") return false;
  const state = value as Record<string, any>;
  if (!Array.isArray(state.coins) || state.coins.length !== 19 || !state.coins.every((body: unknown) => validBody(body))) return false;
  if (!validBody(state.striker, true) || !validMatch(state.match)) return false;
  if (!Number.isInteger(state.shots) || state.shots < 0 || state.shots > 5000) return false;
  if (!finite(state.score) || state.score < 0 || state.score > 100000) return false;
  if (state.lastResult !== undefined && state.lastResult !== null) {
    const result = state.lastResult as Record<string, any>;
    if (
      (result.winner !== "you" && result.winner !== "bot") ||
      !Number.isInteger(result.points) || result.points < 0 ||
      !Number.isInteger(result.penalty) || result.penalty < 0 ||
      (result.penalised !== null && result.penalised !== "you" && result.penalised !== "bot") ||
      !validPair(result.totals, 0, 1000) ||
      typeof result.board !== "number" || !Number.isInteger(result.board) ||
      typeof result.over !== "boolean" ||
      (result.matchWinner !== null && result.matchWinner !== "you" && result.matchWinner !== "bot") ||
      !result.reason || typeof result.reason.en !== "string" || typeof result.reason.bn !== "string"
    ) return false;
  }
  return true;
}

/** The start of a shot (striker position + velocity). Opponent replays it with the same physics. */
function parseLiveShot(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const s = value as Record<string, any>;
  const ok =
    finite(s.x) && s.x >= 0 && s.x <= SIZE &&
    finite(s.y) && s.y >= 0 && s.y <= SIZE &&
    finite(s.vx) && Math.abs(s.vx) <= 60 &&
    finite(s.vy) && Math.abs(s.vy) <= 60 &&
    finite(s.m) && s.m > 0 && s.m < 20 &&
    (s.fr === undefined || s.fr === null || (finite(s.fr) && s.fr > 0 && s.fr <= 1.1)) &&
    finite(s.power) && s.power >= 0 && s.power <= 1 &&
    finite(s.pocketBonus) && s.pocketBonus >= 0 && s.pocketBonus <= 20 &&
    Array.isArray(s.bonusKinds) && s.bonusKinds.length <= 3 &&
    s.bonusKinds.every((k: unknown) => k === "white" || k === "black" || k === "queen");
  if (!ok) return null;
  return {
    x: s.x, y: s.y, vx: s.vx, vy: s.vy, m: s.m,
    fr: s.fr ?? null, power: s.power, pocketBonus: s.pocketBonus, bonusKinds: [...s.bonusKinds],
  };
}

/** Push a live signal to a player over the WebSocket (best effort; polling still works without it). */
function pushLive(matchId: string, userId: string | undefined, payload: Record<string, unknown>) {
  if (!userId) return;
  try {
    (globalThis as any).__carromPush?.(matchId, userId, payload);
  } catch {
    // ignore
  }
}

async function requestUser(request: Request) {
  const session = await getVerifiedRequestSession(request);
  return session && !session.isBanned ? session.userId : null;
}

function challengeFinished(match: any) {
  if (match.challengeId) {
    return CarromChallenge.updateOne(
      { _id: match.challengeId, status: "accepted" },
      { $set: { status: "finished" } },
    );
  }
  return Promise.resolve();
}

/** Finish an active match by forfeit/disconnect, using one atomic status change. */
async function endByForfeit(
  match: any,
  winner: "you" | "bot" | null,
  reason: "forfeit" | "disconnect" | "double-disconnect",
  staleFields: string[] = [],
) {
  const nextState = {
    ...match.state,
    match: {
      ...match.state.match,
      over: true,
      winner,
    },
    lastResult: {
      winner: winner || "you",
      points: 0,
      penalty: 0,
      penalised: null,
      totals: { ...(match.state?.match?.totals || { you: 0, bot: 0 }) },
      board: Number(match.state?.match?.board) || 1,
      over: true,
      matchWinner: winner,
      reason: reason === "double-disconnect"
        ? { en: "Both players disconnected. The entry fees have been returned.", bn: "দুই খেলোয়াড়ের সংযোগ বিচ্ছিন্ন হয়েছে। দুজনের এন্ট্রি ফি ফেরত দেওয়া হয়েছে।" }
        : reason === "disconnect"
          ? { en: "A player was disconnected for 90 seconds. The opponent wins by forfeit.", bn: "একজন খেলোয়াড় ৯০ সেকেন্ড সংযোগ বিচ্ছিন্ন ছিলেন। প্রতিপক্ষ ওয়াকওভার জিতেছেন।" }
          : { en: "A player left the match. The opponent wins by forfeit.", bn: "একজন খেলোয়াড় ম্যাচ ছেড়ে দিয়েছেন। প্রতিপক্ষ ওয়াকওভার জিতেছেন।" },
    },
  };
  const now = new Date();
  const finishFilter: any = { _id: match._id, status: "active" };
  const staleBefore = new Date(Date.now() - DISCONNECT_GRACE_MS);
  for (const field of staleFields) finishFilter[field] = { $lte: staleBefore };
  const ended = (await CarromMatch.findOneAndUpdate(
    finishFilter,
    {
      $set: { state: nextState, status: "finished", finishReason: reason, updatedAt: now, createdAt: now },
      $inc: { version: 1 },
    },
    { new: true },
  ).lean()) as any;
  const latest = ended || (await CarromMatch.findById(match._id).lean()) as any;
  if (latest?.status === "finished") {
    await settleOnlineCarromMatch(latest);
    await challengeFinished(latest);
  }
  return latest;
}

async function loadForViewer(matchId: string, userId: string) {
  let match = (await CarromMatch.findById(matchId).lean()) as any;
  if (!match || (match.player1Id !== userId && match.player2Id !== userId)) return null;

  if (match.status === "active") {
    const now = new Date();
    // Older step-3 matches did not store presence timestamps. Initialize them
    // together once so deploying step 4 does not instantly forfeit a player.
    if (!match.player1LastSeenAt || !match.player2LastSeenAt) {
      await CarromMatch.updateOne(
        { _id: match._id, status: "active" },
        {
          $set: {
            player1LastSeenAt: match.player1LastSeenAt || now,
            player2LastSeenAt: match.player2LastSeenAt || now,
          },
        },
      );
      match = (await CarromMatch.findById(matchId).lean()) as any;
      if (!match) return null;
    }

    const isPlayer1 = match.player1Id === userId;
    const ownSeen = new Date(isPlayer1 ? match.player1LastSeenAt : match.player2LastSeenAt).getTime();
    const opponentSeen = new Date(isPlayer1 ? match.player2LastSeenAt : match.player1LastSeenAt).getTime();
    const ownWasStale = now.getTime() - ownSeen > DISCONNECT_GRACE_MS;
    const opponentIsStale = now.getTime() - opponentSeen > DISCONNECT_GRACE_MS;
    const ownField = isPlayer1 ? "player1LastSeenAt" : "player2LastSeenAt";
    const opponentField = isPlayer1 ? "player2LastSeenAt" : "player1LastSeenAt";

    if (opponentIsStale) {
      const winner = ownWasStale ? null : isPlayer1 ? "you" : "bot";
      match = await endByForfeit(
        match,
        winner,
        ownWasStale ? "double-disconnect" : "disconnect",
        ownWasStale ? [ownField, opponentField] : [opponentField],
      );
    } else if (now.getTime() - ownSeen >= HEARTBEAT_WRITE_MS) {
      await CarromMatch.updateOne(
        { _id: match._id, status: "active" },
        { $set: { [ownField]: now, updatedAt: now, createdAt: now } },
      );
      match = (await CarromMatch.findById(matchId).lean()) as any;
    }
  }

  if (match?.status === "finished") {
    await settleOnlineCarromMatch(match);
    await challengeFinished(match);
    // Settlement status may have changed while finalizing the wallets.
    match.escrowStatus = match.escrowStatus === "held" ? "settled" : match.escrowStatus;
  }
  return match;
}

function responseFor(match: any, userId: string) {
  const playerSide = match.player1Id === userId ? "player1" : "player2";
  return {
    success: true,
    matchId: String(match._id),
    version: match.version,
    status: match.status,
    finishReason: match.finishReason || "",
    playerSide,
    opponentName: playerSide === "player1" ? match.player2Name : match.player1Name,
    entryFee: Number(match.entryFee) || 0,
    prize: Number(match.pot) || 0,
    state: match.state,
    // A released shot is replayed on the other board.
    liveShot: match.status === "active" && match.liveShot && match.liveShot.base === match.version ? match.liveShot : null,
    // The opponent's baseline position and live aim (pull-back arrow) are shared so both boards look the same.
    // An aim that stopped updating (lost connection) is dropped after a few seconds.
    liveStriker:
      match.status === "active" &&
      match.liveStriker &&
      match.liveStriker.base === match.version &&
      match.liveStriker.by !== playerSide
        ? {
            ...match.liveStriker,
            aim: match.liveStriker.aim && Date.now() - (Number(match.liveStriker.at) || 0) < 4000 ? match.liveStriker.aim : null,
          }
        : null,
  };
}

export async function GET(request: Request) {
  try {
    const userId = await requestUser(request);
    if (!userId) return fail(401, "login");
    const matchId = new URL(request.url).searchParams.get("matchId");
    if (!matchId || !mongoose.isValidObjectId(matchId)) return fail(400, "match");

    await connectDB();
    const match = await loadForViewer(matchId, userId);
    if (!match) return fail(404, "match");
    return NextResponse.json(responseFor(match, userId));
  } catch (error) {
    console.error("Carrom match could not be read:", error);
    return fail(500, "server");
  }
}

/** Save one completed shot or forfeit the match. Only the player whose turn it is may submit a shot. */
export async function POST(request: Request) {
  try {
    const userId = await requestUser(request);
    if (!userId) return fail(401, "login");
    const body = await request.json().catch(() => null);
    if (!body || !mongoose.isValidObjectId(body.matchId)) return fail(400, "request");

    await connectDB();
    let match = (await CarromMatch.findById(body.matchId).lean()) as any;
    if (!match || (match.player1Id !== userId && match.player2Id !== userId)) return fail(404, "match");

    if (body.action === "leave") {
      if (match.status === "finished") {
        await settleOnlineCarromMatch(match);
        return NextResponse.json(responseFor(match, userId));
      }
      const leavingPlayer1 = match.player1Id === userId;
      const winner = leavingPlayer1 ? "bot" : "you";
      const ended = await endByForfeit(match, winner, "forfeit");
      return ended ? NextResponse.json(responseFor(ended, userId)) : fail(409, "finished");
    }

    if (body.action === "strikerMove") {
      if (
        !Number.isInteger(body.expectedVersion) || body.expectedVersion < 0 ||
        !finite(body.x) || body.x < BASE_MIN || body.x > BASE_MAX
      ) return fail(400, "position");

      const isPlayer1 = match.player1Id === userId;
      const myTurn = isPlayer1 ? "you" : "bot";
      let cleanAim: { ox: number; oy: number } | null = null;
      if (body.aim && finite(body.aim.ox) && finite(body.aim.oy)) {
        const len = Math.hypot(body.aim.ox, body.aim.oy);
        const k = len > 600 ? 600 / len : 1; // keep the number sane
        cleanAim = {
          ox: Math.round(body.aim.ox * k * 10) / 10,
          oy: Math.round((isPlayer1 ? body.aim.oy : -body.aim.oy) * k * 10) / 10,
        };
      }
      const moved = await CarromMatch.updateOne(
        {
          _id: body.matchId,
          version: body.expectedVersion,
          status: "active",
          "state.match.turn": myTurn,
          liveShot: null,
        },
        {
          $set: {
            liveStriker: {
              x: body.x,
              base: body.expectedVersion,
              by: isPlayer1 ? "player1" : "player2",
              // pull-back offset of the aiming hand, stored in player-1 view (player 2's board is mirrored)
              aim: cleanAim,
              at: Date.now(),
            },
          },
        },
      );
      return moved.modifiedCount ? NextResponse.json({ success: true }) : fail(409, "version");
    }

    if (body.action === "shotStart") {
      if (!Number.isInteger(body.expectedVersion) || body.expectedVersion < 0) return fail(400, "request");
      const shot = parseLiveShot(body.shot);
      if (!shot) return fail(400, "state");
      const isPlayer1 = match.player1Id === userId;
      const myTurn = isPlayer1 ? "you" : "bot";
      const startedAt = new Date();
      const started = await CarromMatch.updateOne(
        {
          _id: body.matchId,
          version: body.expectedVersion,
          status: "active",
          "state.match.turn": myTurn,
        },
        {
          $set: { liveShot: { ...shot, base: body.expectedVersion, by: isPlayer1 ? "player1" : "player2", at: startedAt.getTime() } },
          $unset: { liveStriker: "" },
        },
      );
      if (started.modifiedCount) {
        // the shot has been validated: tell the opponent at once so the replay starts without waiting for a poll
        pushLive(String(body.matchId), isPlayer1 ? match.player2Id : match.player1Id, {
          type: "shot",
          liveShot: { ...shot, base: body.expectedVersion, by: isPlayer1 ? "player1" : "player2", at: startedAt.getTime() },
        });
        return NextResponse.json({ success: true });
      }
      return fail(409, "version");
    }

    if (body.action !== "shot") return fail(400, "request");
    if (!Number.isInteger(body.expectedVersion) || body.expectedVersion < 0 || !validSnapshot(body.state)) return fail(400, "state");

    // Check the opponent's heartbeat before accepting a shot. This prevents a
    // late shot from beating the 90-second disconnect-forfeit rule.
    match = await loadForViewer(String(body.matchId), userId);
    if (!match) return fail(404, "match");
    if (match.status !== "active") return fail(409, "finished");
    if (match.version !== body.expectedVersion) return fail(409, "version");

    const currentTurn = match.state?.match?.turn;
    const myTurn = match.player1Id === userId ? "you" : "bot";
    if (currentTurn !== myTurn) return fail(403, "turn");

    // Anti-cheat: the saved state must be something the rules can really produce.
    if (match.lastShotAt && Date.now() - new Date(match.lastShotAt).getTime() < MIN_SHOT_GAP_MS) return fail(429, "rate");
    const invalid = checkShotTransition(match.state, body.state, myTurn);
    if (invalid) {
      console.warn("Carrom shot refused:", invalid, { matchId: String(match._id), userId });
      return fail(400, "state");
    }

    const now = new Date();
    const heartbeatField = match.player1Id === userId ? "player1LastSeenAt" : "player2LastSeenAt";
    const updated = await CarromMatch.findOneAndUpdate(
      {
        _id: body.matchId,
        version: body.expectedVersion,
        status: "active",
        player1Id: match.player1Id,
        player2Id: match.player2Id,
        "state.match.turn": myTurn,
      },
      {
        $set: {
          state: body.state,
          status: body.state.match.over ? "finished" : "active",
          finishReason: body.state.match.over ? "completed" : "",
          [heartbeatField]: now,
          lastShotAt: now,
          liveShot: null,
          liveStriker: null,
          updatedAt: now,
          createdAt: now,
        },
        $inc: { version: 1 },
      },
      { new: true },
    ).lean() as any;

    if (!updated) return fail(409, "version");
    if (updated.status === "finished") {
      await settleOnlineCarromMatch(updated);
      await challengeFinished(updated);
    }
    // the new board is saved: the opponent fetches it immediately instead of waiting for the next poll
    pushLive(String(body.matchId), match.player1Id === userId ? match.player2Id : match.player1Id, {
      type: "version",
      version: updated.version,
    });
    return NextResponse.json({ success: true, version: updated.version, status: updated.status });
  } catch (error) {
    console.error("Carrom match could not be updated:", error);
    return fail(500, "server");
  }
}
