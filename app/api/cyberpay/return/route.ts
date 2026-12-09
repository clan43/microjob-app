import { NextResponse } from "next/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function handle(request: Request) {
  const url = new URL(request.url);
  const first = (...values: (string | null | undefined)[]) => String(values.find((v) => typeof v === "string" && v.trim()) || "").trim();
  // Tolerate gateways that append "?invoice_id=..." to a URL that already has a query string.
  const rawSubscription = first(url.searchParams.get("subscription_id"));
  const subscriptionId = rawSubscription.match(/[a-f0-9]{24}/i)?.[0] || url.search.match(/subscription_id=([a-f0-9]{24})/i)?.[1] || "";
  let invoiceId = first(url.searchParams.get("pp_id"), url.searchParams.get("invoice_id"), url.searchParams.get("invoiceId"));
  if (!invoiceId) {
    const embedded = rawSubscription.match(/(?:pp_id|invoice_id)=([^&?#]+)/i)?.[1] || url.search.match(/(?:pp_id|invoice_id)=([^&?#]+)/i)?.[1] || "";
    try { invoiceId = decodeURIComponent(embedded).trim(); } catch { invoiceId = embedded.trim(); }
  }
  const site = (process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "").trim();
  let origin = url.origin;
  try { const parsed = new URL(site); if (parsed.protocol === "https:") origin = parsed.origin; } catch { /* Use request origin. */ }
  const destination = new URL("/payment/success", origin);
  destination.searchParams.set("provider", "cyberpay");
  if (subscriptionId) destination.searchParams.set("subscription_id", subscriptionId);
  if (/^[A-Za-z0-9_-]{1,120}$/.test(invoiceId)) destination.searchParams.set("invoice_id", invoiceId);
  return NextResponse.redirect(destination, 303);
}
export async function GET(request: Request) { return handle(request); }
export async function POST(request: Request) { return handle(request); }
