import { NextResponse } from "next/server";
import { requireAdmin } from "@/app/api/admin/_lib/adminAuth";
import { getPrintMediaRules, savePrintMediaRules } from "@/app/api/_lib/printMediaAccess";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

export async function GET(request: Request) {
  const { response } = await requireAdmin(request);
  if (response) return response;
  try {
    const rules = await getPrintMediaRules();
    return NextResponse.json({ success: true, rules }, { headers: NO_STORE });
  } catch (error) {
    console.error("Admin print media rules load failed:", error);
    return NextResponse.json({ success: false, message: "Print Media settings could not be loaded." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const { admin, response } = await requireAdmin(request);
  if (response) return response;
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, message: "Invalid request." }, { status: 400 });
    }
    const rules = await savePrintMediaRules(body, admin?.email || "administrator");
    return NextResponse.json({ success: true, message: "Print Media settings saved.", rules }, { headers: NO_STORE });
  } catch (error) {
    console.error("Admin print media rules save failed:", error);
    return NextResponse.json({ success: false, message: "Print Media settings could not be saved." }, { status: 500 });
  }
}
