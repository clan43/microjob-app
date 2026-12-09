import { NextResponse } from "next/server";
import { getCyberPayConfig, verifyAndActivateCyberPaySubscription, verifyCyberPaySignature } from "@/app/api/cyberpay/_lib/cyberpay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const config = await getCyberPayConfig();
    if (!config.configured) return NextResponse.json({ success: false, message: "Cyber Pay is not configured." }, { status: 503 });

    // The HMAC is computed over the exact raw body, so read text first and parse afterwards.
    const rawBody = await request.text();
    if (!verifyCyberPaySignature(rawBody, request.headers.get("x-pp-timestamp"), request.headers.get("x-pp-signature"), config.apiKey)) {
      console.warn("[CyberPay Webhook] Invalid or stale X-PP-Signature; request rejected.");
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    let payload: Record<string, any> = {};
    try { const parsed = rawBody ? JSON.parse(rawBody) : {}; if (parsed && typeof parsed === "object") payload = parsed; } catch { /* handled below */ }
    const invoiceId = String(payload.pp_id || "").trim();
    if (!invoiceId) return NextResponse.json({ success: false, message: "Webhook received without a pp_id." }, { status: 400 });

    // Only completed payments matter. Acknowledge everything else with 200 so Cyber Pay stops retrying.
    if (String(payload.status || "").toLowerCase() !== "completed") {
      return NextResponse.json({ received: true });
    }

    // Never trust the webhook body for status/amount: re-verify with Cyber Pay, then activate idempotently.
    const result = await verifyAndActivateCyberPaySubscription(invoiceId);
    console.info("[CyberPay Webhook]", { invoiceId, ok: result.ok, alreadyCompleted: Boolean(result.alreadyCompleted), paymentStatus: result.paymentStatus || null });
    const retry = !result.ok && (result.httpStatus >= 500 || result.paymentStatus === "PENDING" || result.paymentStatus === "UNKNOWN");
    if (retry) return NextResponse.json({ received: false, message: result.message }, { status: 503 });
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[CyberPay Webhook] processing error:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ received: false, message: "Cyber Pay webhook processing failed." }, { status: 503 });
  }
}
