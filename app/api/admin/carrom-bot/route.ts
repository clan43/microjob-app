import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import GameBotSettings from "@/models/GameBotSettings";
import { requireAdmin } from "@/app/api/admin/_lib/adminAuth";
import { sanitizeBotConfig } from "@/app/games/carrom/botConfig";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

function readStats(raw: unknown) {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  return { boards: n(r.boards), botWins: n(r.botWins), humanWins: n(r.humanWins), since: typeof r.since === "string" ? r.since : null };
}

export async function GET(request: Request) {
  const { response } = await requireAdmin(request);
  if (response) return response;
  try {
    await connectDB();
    const record = await GameBotSettings.collection.findOne({ key: "carrom" });
    return NextResponse.json(
      { success: true, config: sanitizeBotConfig(record?.config), stats: readStats(record?.stats), updatedAt: record?.updatedAt ?? null, updatedBy: record?.updatedBy ?? "" },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("Carrom bot settings read failed:", error);
    return NextResponse.json({ success: false, message: "Carrom bot settings could not be loaded. Check the database connection." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const { admin, response } = await requireAdmin(request);
  if (response) return response;
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || !body.config || typeof body.config !== "object") {
      return NextResponse.json({ success: false, message: "Valid bot settings are required." }, { status: 400 });
    }
    const config = sanitizeBotConfig(body.config);
    await connectDB();
    await GameBotSettings.collection.updateOne(
      { key: "carrom" },
      { $set: { config, updatedBy: admin?.email || "administrator", updatedAt: new Date() }, $setOnInsert: { key: "carrom" } },
      { upsert: true },
    );
    return NextResponse.json({ success: true, message: "Carrom bot settings saved. New matches use them right away.", config }, { headers: NO_STORE });
  } catch (error) {
    console.error("Carrom bot settings save failed:", error);
    return NextResponse.json({ success: false, message: "Changes could not be saved. Check the database connection and try again." }, { status: 500 });
  }
}

/** POST { action: "reset-stats" } clears the win counters */
export async function POST(request: Request) {
  const { admin, response } = await requireAdmin(request);
  if (response) return response;
  try {
    const body = await request.json().catch(() => null);
    if (!body || body.action !== "reset-stats") {
      return NextResponse.json({ success: false, message: "Unknown action." }, { status: 400 });
    }
    await connectDB();
    const stats = { boards: 0, botWins: 0, humanWins: 0, since: new Date().toISOString() };
    await GameBotSettings.collection.updateOne(
      { key: "carrom" },
      { $set: { stats, updatedBy: admin?.email || "administrator" }, $setOnInsert: { key: "carrom" } },
      { upsert: true },
    );
    return NextResponse.json({ success: true, message: "Win counters reset.", stats }, { headers: NO_STORE });
  } catch (error) {
    console.error("Carrom bot stats reset failed:", error);
    return NextResponse.json({ success: false, message: "Counters could not be reset." }, { status: 500 });
  }
}
