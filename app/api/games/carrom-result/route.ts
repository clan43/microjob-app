import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import GameBotSettings from "@/models/GameBotSettings";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * The game reports who won a board against the bot. Only anonymous counters are stored
 * (boards / bot wins / player wins), so the admin can see whether the bot is balanced.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const winner = body && typeof body === "object" ? (body as { winner?: unknown }).winner : null;
    if (winner !== "bot" && winner !== "you") {
      return NextResponse.json({ success: false, message: "Invalid result." }, { status: 400 });
    }
    await connectDB();
    await GameBotSettings.collection.updateOne(
      { key: "carrom" },
      { $inc: { "stats.boards": 1, [winner === "bot" ? "stats.botWins" : "stats.humanWins"]: 1 }, $setOnInsert: { key: "carrom" } },
      { upsert: true },
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Carrom result could not be saved:", error);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
