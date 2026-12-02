import { NextResponse } from "next/server";
import { requireToolAccess } from "@/app/api/_lib/requireActiveSubscription";
import { getBrandingAccess } from "@/app/api/_lib/brandingAccess";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

/**
 * Tells the logged-in user's own browser whether the Branding Unlock package is
 * currently active on their account. It only reports; the real enforcement
 * happens in every route that saves or applies a brand (requireBrandingUnlocked).
 */
export async function GET(request: Request) {
  const toolAccess = await requireToolAccess(request);
  if (!toolAccess.ok) return toolAccess.response;

  try {
    const access = await getBrandingAccess(toolAccess.userId);
    return NextResponse.json(
      {
        success: true,
        unlocked: access.unlocked,
        expiresAt: access.expiresAt ? access.expiresAt.toISOString() : null,
        planName: access.planName,
      },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("[branding-access] GET failed:", error);
    return NextResponse.json(
      { success: false, message: "Could not verify branding access." },
      { status: 503, headers: NO_STORE },
    );
  }
}
