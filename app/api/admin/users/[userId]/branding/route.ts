import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { requireAdmin } from "../../../_lib/adminAuth";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ userId: string }> };

/**
 * Admin switch for a user's Branding Unlock.
 *  - action "disable": the saved brand stops being applied (screens, print, PDF).
 *  - action "enable":  branding works again (only if the paid package is still running).
 * Payment and subscription records are never changed. The user's saved brand is kept.
 */
export async function PATCH(request: Request, context: RouteContext) {
  const authorization = await requireAdmin(request);
  if (authorization.response) return authorization.response;

  try {
    const { userId } = await context.params;
    if (!mongoose.isValidObjectId(userId)) {
      return NextResponse.json({ success: false, message: "Invalid user ID." }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const action = body?.action;
    if (action !== "disable" && action !== "enable") {
      return NextResponse.json(
        { success: false, message: "Choose whether to disable or enable branding." },
        { status: 400 },
      );
    }

    await connectDB();
    const user = await User.findById(userId);
    if (!user) {
      return NextResponse.json({ success: false, message: "User not found." }, { status: 404 });
    }

    if (action === "disable") {
      user.brandingDisabledByAdmin = true;
      user.brandingDisabledAt = new Date();
      user.brandingDisabledBy = authorization.admin?.email || "Administrator";
      await user.save();
      return NextResponse.json(
        {
          success: true,
          message: "Branding has been turned off for this user. Payment records and the saved brand were not changed.",
        },
        { headers: { "Cache-Control": "no-store, max-age=0" } },
      );
    }

    user.brandingDisabledByAdmin = false;
    user.brandingDisabledAt = null;
    user.brandingDisabledBy = "";
    await user.save();
    return NextResponse.json(
      { success: true, message: "Branding has been turned on again for this user." },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (error) {
    console.error("Admin branding switch error:", error);
    return NextResponse.json(
      { success: false, message: "Could not update branding access." },
      { status: 500 },
    );
  }
}
