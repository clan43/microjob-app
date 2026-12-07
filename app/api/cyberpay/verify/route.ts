import { getJwtSecret } from "@/lib/jwtSecurity";
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Subscription from "@/models/Subscription";
import { verifyAndActivateCyberPaySubscription } from "@/app/api/cyberpay/_lib/cyberpay";
import { setSubscriptionAccessCookie } from "@/app/api/_lib/requireActiveSubscription";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const JWT_SECRET = getJwtSecret();
type JwtPayload = { userId?: string; exp?: number };
function getToken(request: Request) {
  const pair = request.headers.get("cookie")?.split(";").map((part) => part.trim()).find((part) => part.startsWith("token="));
  if (!pair) return null;
  try { return decodeURIComponent(pair.slice("token=".length)); } catch { return null; }
}

export async function POST(request: Request) {
  try {
    if (!JWT_SECRET) return NextResponse.json({ success: false, message: "Authentication is not configured on the server." }, { status: 500 });
    const token = getToken(request);
    if (!token) return NextResponse.json({ success: false, message: "Please log in before verifying this payment." }, { status: 401 });
    let decoded: JwtPayload;
    try { decoded = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] }) as JwtPayload; } catch { return NextResponse.json({ success: false, message: "Your login session has expired." }, { status: 401 }); }
    if (!decoded.userId) return NextResponse.json({ success: false, message: "Invalid login token." }, { status: 401 });

    const body = await request.json().catch(() => null);
    let invoiceId = String(body?.invoice_id || body?.invoiceId || "").trim();
    const subscriptionId = String(body?.subscription_id || body?.subscriptionId || "").trim();
    if (subscriptionId && !mongoose.isValidObjectId(subscriptionId)) return NextResponse.json({ success: false, message: "Invalid subscription reference." }, { status: 400 });

    // Cyber Pay may not append invoice_id to the redirect; we stored it on the order at checkout.
    let order: any = null;
    if (subscriptionId) {
      await connectDB();
      order = await Subscription.findOne({ _id: subscriptionId, userId: decoded.userId, paymentProvider: "CyberPay" }).select("invoiceId paymentStatus accessStatus expiresAt");
      if (!order) return NextResponse.json({ success: false, message: "This Cyber Pay order was not found for your account." }, { status: 404 });
      if (!invoiceId) invoiceId = String(order.invoiceId || "").trim();
      if (order.paymentStatus === "COMPLETED" && order.accessStatus === "ACTIVE") {
        const response = NextResponse.json({ success: true, alreadyCompleted: true, paymentStatus: "COMPLETED", message: "Cyber Pay payment has already been confirmed and your subscription is active.", payment: { invoice_id: order.invoiceId }, subscription: { id: String(order._id), accessStatus: order.accessStatus, paymentStatus: order.paymentStatus, expiresAt: order.expiresAt } });
        if (order.expiresAt) setSubscriptionAccessCookie(response, String(decoded.userId), order.expiresAt);
        return response;
      }
      if (order.invoiceId && invoiceId && String(order.invoiceId) !== invoiceId) return NextResponse.json({ success: false, message: "This invoice does not match the selected subscription." }, { status: 409 });
    }
    if (!invoiceId) return NextResponse.json({ success: false, paymentStatus: "PENDING", message: "Cyber Pay has not returned an invoice_id yet. This page will check again automatically." }, { status: 202 });

    const result = await verifyAndActivateCyberPaySubscription(invoiceId, { expectedUserId: String(decoded.userId), expectedSubscriptionId: subscriptionId || undefined });
    const response = NextResponse.json({
      success: result.ok,
      alreadyCompleted: Boolean(result.alreadyCompleted),
      paymentStatus: result.paymentStatus || null,
      message: result.message,
      payment: result.payment ? {
        invoice_id: result.payment.invoice_id || invoiceId,
        trx_id: result.payment.trx_id || null,
        sender_phone: result.payment.sender_phone || null,
        payment_method: result.payment.payment_method || result.payment.method || "CyberPay",
        status: result.payment.status || null,
        amount: result.payment.amount ?? null,
      } : null,
      subscription: result.subscription || null,
    }, { status: result.ok ? 200 : result.httpStatus });
    if (result.ok && result.subscription?.expiresAt) setSubscriptionAccessCookie(response, String(decoded.userId), result.subscription.expiresAt);
    return response;
  } catch (error) {
    console.error("Cyber Pay verification error:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ success: false, message: "Cyber Pay payment verification failed. Please try again." }, { status: 500 });
  }
}
