import { NextResponse } from "next/server";
import { getUserFeatures, requireToolAccess } from "@/app/api/_lib/requireActiveSubscription";
import { getPremiumTemplateIds, getPrintMediaRules } from "@/app/api/_lib/printMediaAccess";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

/**
 * Tells the logged-in user's browser which Print Media templates are Premium and
 * whether THIS account may open them. The answer is computed on the server from the
 * account's running plans; the browser only displays it.
 */
export async function GET(request: Request) {
  const toolAccess = await requireToolAccess(request);
  if (!toolAccess.ok) return toolAccess.response;

  try {
    const [rules, features] = await Promise.all([
      getPrintMediaRules(),
      toolAccess.role === "admin" ? Promise.resolve(null) : getUserFeatures(toolAccess.userId),
    ]);
    const canUsePremium = toolAccess.role === "admin" || features?.has("print_media_premium") === true;
    return NextResponse.json(
      { success: true, premiumIds: getPremiumTemplateIds(rules), canUsePremium },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("[print-media-access] GET failed:", error);
    return NextResponse.json(
      { success: false, message: "Could not verify Print Media access." },
      { status: 503, headers: NO_STORE },
    );
  }
}
