import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import GameBotSettings from "@/models/GameBotSettings";
import { DEFAULT_BOT_CONFIG, sanitizeBotConfig } from "@/app/games/carrom/botConfig";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** Public: the game reads the bot settings the admin chose. Nothing secret in here. */
export async function GET() {
  try {
    await connectDB();
    const record = await GameBotSettings.collection.findOne({ key: "carrom" });
    return NextResponse.json({ success: true, config: sanitizeBotConfig(record?.config) }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    console.error("Carrom bot config could not be loaded:", error);
    // The game still works with the built-in defaults.
    return NextResponse.json({ success: false, config: DEFAULT_BOT_CONFIG }, { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } });
  }
}
