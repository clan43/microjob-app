import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import CarromWallet from "@/models/CarromWallet";
import CarromAdminLog from "@/models/CarromAdminLog";
import { requireAdmin } from "@/app/api/admin/_lib/adminAuth";
import { ENV_ADMIN_USER_ID } from "@/lib/adminCredentials";
import { STRIKERS, STRIKER_MATCH_LIMIT } from "@/app/games/carrom/strikers";
import { ENTRY_FEE, START_COINS } from "@/app/games/carrom/walletRules";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const MAX_COINS = 1_000_000_000;
const PAID_IDS = STRIKERS.filter((s) => s.price > 0).map((s) => s.id);
const bad = (status: number, message: string) => NextResponse.json({ success: false, message }, { status });

async function writeLog(entry: { userId: string; by: string; action: string; amount?: number; balanceAfter: number; added?: string[]; removed?: string[] }) {
  try {
    await CarromAdminLog.create(entry);
  } catch (error) {
    console.error("Carrom admin log could not be written:", error);
  }
}

type Wallet = { strikers?: string[]; trialUsed?: Record<string, number> } | null | undefined;

/** strikers the admin has unlocked (no match limit) */
const unlockedOf = (w: Wallet) => PAID_IDS.filter((id) => (w?.strikers ?? []).includes(id));
/** free matches the player still has per paid striker */
const trialOf = (w: Wallet) => Object.fromEntries(PAID_IDS.map((id) => [id, Math.max(0, STRIKER_MATCH_LIMIT - Number(w?.trialUsed?.[id] ?? 0))]));
const strikerData = (w: Wallet) => ({ strikers: unlockedOf(w), trial: trialOf(w) });

type Row = { id: string; fullName: string; email: string; phoneNumber: string; balance: number | null; strikers: string[]; trial: Record<string, number>; isMe?: boolean };

async function walletsFor(ids: string[]) {
  const wallets = (await CarromWallet.find({ userId: { $in: ids } }).select("userId balance strikers trialUsed").lean()) as { userId: string; balance: number; strikers?: string[]; trialUsed?: Record<string, number> }[];
  return new Map(wallets.map((w) => [w.userId, w]));
}

/** GET ?q=name/email/phone -> players with their game coins and unlocked strikers. GET with no q -> the 12 newest players. */
export async function GET(request: Request) {
  const { admin, response } = await requireAdmin(request);
  if (response) return response;
  try {
    await connectDB();
    const params = new URL(request.url).searchParams;
    if (params.get("history") === "1") {
      const uid = (params.get("userId") || "").trim();
      const logs = (await CarromAdminLog.find(uid ? { userId: uid } : {}).sort({ createdAt: -1 }).limit(uid ? 30 : 60).lean()) as any[];
      const objectIds = [...new Set(logs.map((l) => l.userId).filter((id) => mongoose.isValidObjectId(id)))];
      const people = (await User.find({ _id: { $in: objectIds } }).select("_id fullName email").lean()) as any[];
      const nameById = new Map<string, string>(people.map((u) => [String(u._id), u.fullName || u.email || String(u._id)]));
      nameById.set(ENV_ADMIN_USER_ID, admin?.fullName || "Administrator");
      return NextResponse.json(
        {
          success: true,
          logs: logs.map((l) => ({
            id: String(l._id),
            userId: l.userId,
            player: nameById.get(l.userId) || l.userId,
            by: l.by || "",
            action: l.action,
            amount: l.amount || 0,
            balanceAfter: l.balanceAfter || 0,
            added: l.added || [],
            removed: l.removed || [],
            at: l.createdAt,
          })),
        },
        { headers: NO_STORE },
      );
    }
    const q = (params.get("q") || "").trim().slice(0, 120);
    const unlockedOnly = params.get("unlocked") === "1";
    const filter: Record<string, unknown> = {};
    if (unlockedOnly) {
      // only the players who have at least one paid striker unlocked
      const owners = (await CarromWallet.find({ "strikers.0": { $exists: true } }).limit(100).select("userId").lean()) as { userId: string }[];
      filter._id = { $in: owners.map((o) => o.userId).filter((id) => mongoose.isValidObjectId(id)) };
    } else if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ fullName: regex }, { email: regex }, { phoneNumber: regex }];
    }
    const users = (await User.find(filter).sort({ createdAt: -1 }).limit(unlockedOnly ? 100 : 12).select("_id fullName email phoneNumber").lean()) as any[];
    const meId = admin?.isRootAdmin ? ENV_ADMIN_USER_ID : admin?.id || "";
    const ids = users.map((u) => String(u._id));
    if (meId) ids.push(meId);
    const wallets = await walletsFor(ids);
    const toRow = (id: string, fullName: string, email: string, phoneNumber: string, isMe = false): Row => {
      const w = wallets.get(id);
      return { id, fullName, email, phoneNumber, balance: w ? w.balance : null, ...strikerData(w), isMe };
    };
    const me = meId ? toRow(meId, admin?.fullName || "Administrator", admin?.email || "", admin?.phoneNumber || "", true) : null;
    const rows = users.map((u) => toRow(String(u._id), u.fullName || "", u.email || "", u.phoneNumber || "")).filter((r) => r.id !== meId);
    return NextResponse.json(
      {
        success: true,
        me,
        players: rows,
        paidStrikers: STRIKERS.filter((s) => s.price > 0).map((s) => ({
          id: s.id,
          name: s.name,
          nameBn: s.nameBn,
          price: s.price,
          power: Math.round((s.speed - 1) * 100),
          assist: s.assist,
          pocket: s.pocket,
        })),
        matchLimit: STRIKER_MATCH_LIMIT,
        entryFee: ENTRY_FEE,
        startCoins: START_COINS,
      },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("Carrom players could not be loaded:", error);
    return bad(500, "Players could not be loaded. Check the database connection.");
  }
}

/**
 * POST { userId, action, ... }
 *   add-coins     { amount }    adds (or with a negative amount takes away) game coins; never below 0
 *   set-coins     { amount }    sets the balance exactly
 *   set-strikers  { strikers }  replaces the unlocked paid strikers (ids from strikers.ts)
 */
export async function POST(request: Request) {
  const { admin, response } = await requireAdmin(request);
  if (response) return response;
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") return bad(400, "Invalid request.");
    const userId = typeof body.userId === "string" ? body.userId.trim() : "";
    const action = body.action;
    await connectDB();

    if (userId !== ENV_ADMIN_USER_ID) {
      if (!mongoose.isValidObjectId(userId)) return bad(400, "Choose a player first.");
      if (!(await User.exists({ _id: userId }))) return bad(404, "This user was not found.");
    }
    // the wallet exists from the first moment (same start coins the game gives)
    await CarromWallet.updateOne({ userId }, { $setOnInsert: { userId, balance: START_COINS } }, { upsert: true });

    if (action === "add-coins" || action === "set-coins") {
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || !Number.isInteger(amount) || Math.abs(amount) > MAX_COINS) return bad(400, "Enter a whole number of coins.");
      if (action === "set-coins" && amount < 0) return bad(400, "Balance can not be negative.");
      let wallet: any = null;
      if (action === "set-coins") {
        wallet = await CarromWallet.findOneAndUpdate({ userId }, { $set: { balance: amount } }, { new: true }).lean();
      } else if (amount > 0) {
        // normal case: add; if it would pass the maximum, stop at the maximum
        wallet = await CarromWallet.findOneAndUpdate({ userId, balance: { $lte: MAX_COINS - amount } }, { $inc: { balance: amount } }, { new: true }).lean();
        wallet ??= await CarromWallet.findOneAndUpdate({ userId }, { $set: { balance: MAX_COINS } }, { new: true }).lean();
      } else {
        // taking away: never below 0
        wallet = await CarromWallet.findOneAndUpdate({ userId, balance: { $gte: -amount } }, { $inc: { balance: amount } }, { new: true }).lean();
        wallet ??= await CarromWallet.findOneAndUpdate({ userId }, { $set: { balance: 0 } }, { new: true }).lean();
      }
      console.info(`[carrom-admin] ${admin?.email || "admin"} ${action} ${amount} -> ${userId} (balance ${wallet?.balance})`);
      await writeLog({ userId, by: admin?.email || "admin", action, amount, balanceAfter: wallet?.balance ?? 0 });
      return NextResponse.json({ success: true, balance: wallet?.balance ?? 0, ...strikerData(wallet), message: "Coins updated." }, { headers: NO_STORE });
    }

    if (action === "set-strikers") {
      const list: unknown = body.strikers;
      if (!Array.isArray(list)) return bad(400, "Invalid striker list.");
      const wanted = [...new Set(list.filter((id): id is string => typeof id === "string" && PAID_IDS.includes(id)))];
      const before = unlockedOf((await CarromWallet.findOne({ userId }).select("strikers").lean()) as Wallet);
      const wallet = (await CarromWallet.findOneAndUpdate({ userId }, { $set: { strikers: wanted } }, { new: true }).lean()) as any;
      // make sure it really was stored (an old server copy of the wallet model would silently drop the field)
      const saved = unlockedOf(wallet);
      if (saved.length !== wanted.length || !wanted.every((id) => saved.includes(id))) {
        return bad(500, "Strikers were not stored. Stop the dev server and start it again (npm run dev), then try once more.");
      }
      console.info(`[carrom-admin] ${admin?.email || "admin"} set-strikers [${wanted.join(",")}] -> ${userId}`);
      await writeLog({
        userId,
        by: admin?.email || "admin",
        action: "set-strikers",
        balanceAfter: wallet?.balance ?? 0,
        added: wanted.filter((id) => !before.includes(id)),
        removed: before.filter((id) => !wanted.includes(id)),
      });
      return NextResponse.json({ success: true, balance: wallet?.balance ?? 0, ...strikerData(wallet), message: "Strikers updated." }, { headers: NO_STORE });
    }

    return bad(400, "Unknown action.");
  } catch (error) {
    console.error("Carrom player change failed:", error);
    return bad(500, `The change could not be saved${error instanceof Error && error.message ? `: ${error.message.slice(0, 200)}` : "."}`);
  }
}
