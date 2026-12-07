import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getUserFileFlow } from "@/app/_lib/fileDeletionTracking";
import { requireAdmin } from "@/app/api/admin/_lib/adminAuth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = { params: Promise<{ userId: string }> };

/** Generated / deleted by user / auto-deleted / still saved for one user (admin only). */
export async function GET(request: Request, context: RouteContext) {
  const authorization = await requireAdmin(request);
  if (authorization.response) return authorization.response;

  const { userId } = await context.params;
  if (!mongoose.isValidObjectId(userId)) {
    return NextResponse.json({ success: false, message: "Invalid user ID." }, { status: 400 });
  }

  try {
    await connectDB();
    const flow = await getUserFileFlow(userId);
    return NextResponse.json({ success: true, flow });
  } catch (error) {
    console.error("[admin/file-activity]", error);
    return NextResponse.json({ success: false, message: "Could not load file activity." }, { status: 500 });
  }
}
