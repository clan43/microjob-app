import { createHmac, timingSafeEqual } from "node:crypto";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Subscription from "@/models/Subscription";
import CyberPaySettings from "@/models/CyberPaySettings";
import { decryptCyberPayApiKey } from "@/lib/serverPipraPaySettings";
import { SUBSCRIPTION_PLAN_BY_ID } from "@/app/_lib/subscriptionPlans";

/**
 * Cyber Pay (self-hosted gateway) integration — official docs: https://pay.devprobd.top
 *  - Create payment : POST {base}/api/create-payment   (Authorization: Bearer <API_KEY>)
 *  - Verify payment : POST {base}/api/verify-payment   body { pp_id }
 *  - Webhook        : POST to our webhook_url with X-PP-Timestamp + X-PP-Signature
 *                     (= "sha256=" + hex HMAC-SHA256("<timestamp>.<rawBody>", apiKey)); reject if older than 5 minutes.
 * Subscription access is ONLY ever granted after a server-side verify call returns
 * status === "completed" and the pp_id / owner / amount / currency all match our own order.
 * NOTE: the order's `invoiceId` field stores the Cyber Pay `pp_id`.
 */

type ProviderRecord = Record<string, any>;
type RuntimeConfig = { baseUrl: string; apiKey: string; configured: boolean; enabled: boolean };

export type CyberPayCheckoutInput = {
  fullName: string;
  email: string;
  mobile?: string;
  amount: number;
  planName: string;
  metadata: ProviderRecord;
  redirectUrl: string;
  cancelUrl: string;
  webhookUrl: string;
};

export type CyberPayCheckoutResult = {
  providerOk: boolean;
  httpStatus: number;
  checkoutUrl: string;
  invoiceId: string;
  message: string;
};

export type CyberPayVerificationResult = {
  providerOk: boolean;
  httpStatus: number;
  payment: ProviderRecord | null;
  message: string;
};

export type CyberPayActivationResult = {
  ok: boolean;
  httpStatus: number;
  paymentStatus?: string;
  message: string;
  payment?: ProviderRecord;
  subscription?: {
    id: string;
    planId: string;
    planName: string;
    accessStatus: string;
    paymentStatus: string;
    startedAt?: Date | null;
    expiresAt?: Date | null;
  };
  alreadyCompleted?: boolean;
};

export async function getCyberPayConfig(): Promise<RuntimeConfig> {
  await connectDB();
  const saved = await CyberPaySettings.findOne({ key: "primary" })
    .select("+apiKeyEncrypted baseUrl enabled")
    .lean();

  const baseUrl = String(saved?.baseUrl || "").trim().replace(/\/+$/, "");
  let apiKey = "";
  if (saved?.apiKeyEncrypted) {
    try {
      apiKey = decryptCyberPayApiKey(saved.apiKeyEncrypted).trim();
    } catch {
      throw new Error("The saved Cyber Pay API key could not be decrypted. Save the API key again in Admin settings.");
    }
  }
  return { baseUrl, apiKey, configured: Boolean(baseUrl && apiKey), enabled: Boolean(saved?.enabled) };
}

function isHttpsUrl(value: string): boolean {
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}

async function parseJson(response: Response): Promise<ProviderRecord> {
  const raw = await response.text();
  try {
    const parsed = raw ? JSON.parse(raw) : {};
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as ProviderRecord;
  } catch { /* fall through */ }
  return { message: raw.slice(0, 300) };
}

/** Gateways often send errors as objects ({error:{message}} / {errors:{field:[..]}}); turn them into readable text. */
function errorText(value: unknown, depth = 0): string {
  if (depth > 4 || value === null || value === undefined || typeof value === "boolean") return "";
  if (typeof value === "string") return value.trim().startsWith("<") ? "" : value.trim().slice(0, 300);
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map((item) => errorText(item, depth + 1)).filter(Boolean).join(", ").slice(0, 300);
  const record = value as ProviderRecord;
  for (const key of ["message", "error", "detail", "errors"]) {
    const text = errorText(record[key], depth + 1);
    if (text) return text;
  }
  return Object.entries(record)
    .map(([key, item]) => { const text = errorText(item, depth + 1); return text ? `${key}: ${text}` : ""; })
    .filter(Boolean).join("; ").slice(0, 300);
}

function providerMessage(payload: ProviderRecord): string {
  return errorText(payload.error) || errorText(payload.errors) || errorText(payload.message);
}

function parseMetadata(value: unknown): ProviderRecord {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as ProviderRecord;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as ProviderRecord;
    } catch { /* invalid metadata */ }
  }
  return {};
}

/**
 * Constant-time check of the Cyber Pay webhook signature:
 *   X-PP-Signature = "sha256=" + hex HMAC-SHA256("<X-PP-Timestamp>.<rawBody>", apiKey)
 * Stale timestamps (> 5 minutes) are rejected to stop replays.
 */
export function verifyCyberPaySignature(rawBody: string, timestamp: string | null, signature: string | null, apiKey: string): boolean {
  if (!signature || !timestamp || !apiKey) return false;
  const ts = timestamp.trim();
  if (!/^\d{9,13}$/.test(ts)) return false;
  const tsSeconds = ts.length > 10 ? Math.floor(Number(ts) / 1000) : Number(ts);
  if (!Number.isFinite(tsSeconds) || Math.abs(Math.floor(Date.now() / 1000) - tsSeconds) > 300) return false;
  const expected = "sha256=" + createHmac("sha256", apiKey).update(`${ts}.${rawBody}`).digest("hex");
  const received = Buffer.from(signature.trim().toLowerCase());
  const expectedBuf = Buffer.from(expected);
  return received.length === expectedBuf.length && timingSafeEqual(received, expectedBuf);
}

export async function createCyberPayInvoice(input: CyberPayCheckoutInput): Promise<CyberPayCheckoutResult> {
  const fail = (httpStatus: number, message: string): CyberPayCheckoutResult => ({ providerOk: false, httpStatus, checkoutUrl: "", invoiceId: "", message });
  const config = await getCyberPayConfig();
  if (!config.configured) return fail(503, "Save the Cyber Pay Base URL and API Key in Admin → Payment Gateway first.");
  if (!config.enabled) return fail(503, "Cyber Pay checkout is disabled. An administrator must test and enable it first.");
  if (!Number.isFinite(input.amount) || input.amount <= 0) return fail(400, "Cyber Pay requires a positive amount.");
  if (![input.redirectUrl, input.cancelUrl, input.webhookUrl].every(isHttpsUrl)) {
    return fail(400, "Cyber Pay callback and webhook URLs must use HTTPS.");
  }

  const customerName = String(input.fullName || "").trim();
  const customerEmail = String(input.email || "").trim();
  const customerMobile = String(input.mobile || "").trim();
  const body: Record<string, unknown> = {
    amount: Number(input.amount),
    currency: "BDT",
    return_url: input.redirectUrl,
    webhook_url: input.webhookUrl,
    metadata: { ...input.metadata, plan_name: input.planName },
  };
  if (customerName) body.full_name = customerName;
  if (customerEmail) body.email_address = customerEmail;
  if (customerMobile) body.mobile_number = customerMobile;

  const response = await fetch(`${config.baseUrl}/api/create-payment`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const payload = await parseJson(response);
  const invoiceId = String(payload.pp_id || "").trim();
  const rawUrl = String(payload.checkout_url || payload.pp_url || "").trim();

  let checkoutUrl = "";
  if (isHttpsUrl(rawUrl)) {
    try {
      // The hosted checkout must stay on the configured Cyber Pay host (fail closed otherwise).
      if (new URL(rawUrl).hostname.toLowerCase() === new URL(config.baseUrl).hostname.toLowerCase()) checkoutUrl = new URL(rawUrl).toString();
    } catch { /* keep blank */ }
  }
  const accepted = payload.status === true;
  const providerOk = response.ok && accepted && Boolean(checkoutUrl) && Boolean(invoiceId);
  const apiMessage = providerMessage(payload);
  if (!providerOk) console.error("[CyberPay] create-payment failed:", response.status, JSON.stringify(payload).slice(0, 600));
  return {
    providerOk,
    httpStatus: response.status,
    checkoutUrl,
    invoiceId,
    message: providerOk ? "Cyber Pay payment created." : apiMessage ? `Cyber Pay (HTTP ${response.status}): ${apiMessage}` :
      (response.status === 401 || response.status === 403 ? "Cyber Pay rejected the API key (check its scopes: Create Payment, Verify Payment)." :
        !response.ok ? `Cyber Pay checkout request failed (${response.status}).` :
        !accepted ? "Cyber Pay did not accept the checkout request." :
        "Cyber Pay did not return a secure payment URL on its configured host."),
  };
}

export async function verifyCyberPayPayment(invoiceId: string): Promise<CyberPayVerificationResult> {
  const config = await getCyberPayConfig();
  if (!config.configured) return { providerOk: false, httpStatus: 503, payment: null, message: "Cyber Pay is not configured." };
  const normalized = String(invoiceId || "").trim();
  if (!normalized || normalized.length > 120) return { providerOk: false, httpStatus: 400, payment: null, message: "A valid Cyber Pay pp_id is required." };

  const response = await fetch(`${config.baseUrl}/api/verify-payment`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
    body: JSON.stringify({ pp_id: normalized }),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const payload = await parseJson(response);
  const message = providerMessage(payload);
  // A real verify response carries the pp_id back; error bodies have status:false / a message instead.
  const providerOk = response.ok && payload.status !== false && Boolean(String(payload.pp_id || "").trim());
  return {
    providerOk,
    httpStatus: response.status,
    payment: payload,
    message: message || (response.ok ? "Cyber Pay verification response received." :
      response.status === 404 ? "Cyber Pay could not find this payment (it may have expired)." :
      response.status === 401 || response.status === 403 ? "Cyber Pay rejected the API key." :
      `Cyber Pay verification failed (${response.status}).`),
  };
}

function getDurationDays(planId: string, storedDays?: number): number {
  if (Number.isInteger(storedDays) && Number(storedDays) > 0) return Number(storedDays);
  const plan = SUBSCRIPTION_PLAN_BY_ID[planId];
  if (plan?.days) return plan.days;
  return planId === "3-month" ? 90 : 0;
}

function asSubscription(subscription: any) {
  return {
    id: String(subscription._id),
    planId: String(subscription.planId),
    planName: String(subscription.planName),
    accessStatus: String(subscription.accessStatus),
    paymentStatus: String(subscription.paymentStatus),
    startedAt: subscription.startedAt || null,
    expiresAt: subscription.expiresAt || null,
  };
}

/** Amount actually credited to the merchant for the plan (base amount, gateway charge excluded). */
function paidBaseAmount(payment: ProviderRecord): number {
  // Cyber Pay returns the invoice amount in `amount` (fee/total are separate fields).
  return Number(payment.amount);
}

/**
 * Customer submitted a TrxID but Cyber Pay has not auto-matched the SMS yet (status still pending).
 * Save the details on the still-PENDING order so an admin can review/approve it manually.
 */
async function savePendingCyberPayDetails(payment: ProviderRecord, invoiceId: string) {
  try {
    const transactionId = String(payment.transaction_id || "").trim().slice(0, 64);
    const senderNumber = String(payment.sender || "").trim().slice(0, 32);
    const paymentMethod = String(payment.gateway || "").trim().slice(0, 64);
    const set: Record<string, any> = {};
    if (transactionId) { set.transactionId = transactionId; set.submittedAt = new Date(); }
    if (senderNumber) set.senderNumber = senderNumber;
    if (paymentMethod) set.paymentMethod = paymentMethod;
    if (!Object.keys(set).length) return;
    await connectDB();
    await Subscription.updateOne(
      { invoiceId, paymentProvider: "CyberPay", paymentStatus: "PENDING", accessStatus: "PENDING" },
      { $set: set },
    );
  } catch (error) {
    console.error("[CyberPay] Could not save pending payment details:", error instanceof Error ? error.message : "Unknown error");
  }
}

/** Only a successful server-side verify response (status "completed") may activate a subscription. */
export async function verifyAndActivateCyberPaySubscription(
  invoiceId: string,
  options?: { expectedUserId?: string; expectedSubscriptionId?: string },
): Promise<CyberPayActivationResult> {
  const normalizedInvoiceId = String(invoiceId || "").trim();
  if (!normalizedInvoiceId || normalizedInvoiceId.length > 120) {
    return { ok: false, httpStatus: 400, message: "A valid Cyber Pay pp_id is required." };
  }

  const provider = await verifyCyberPayPayment(normalizedInvoiceId);
  if (!provider.providerOk || !provider.payment) {
    // 404 = unknown/expired/rejected invoice: final answer, no point polling forever.
    const httpStatus = provider.httpStatus >= 500 ? 503 : provider.httpStatus;
    return { ok: false, httpStatus, message: provider.message, payment: provider.payment || undefined };
  }
  const payment = provider.payment;
  const status = String(payment.status || "").trim().toLowerCase();
  if (status !== "completed") {
    if (status === "pending") await savePendingCyberPayDetails(payment, normalizedInvoiceId);
    return {
      ok: false,
      httpStatus: 200,
      paymentStatus: status ? status.toUpperCase() : "UNKNOWN",
      message: status === "pending" ? "Cyber Pay still reports this payment as pending." : "Cyber Pay has not confirmed this payment as completed.",
      payment,
    };
  }

  const returnedInvoiceId = String(payment.pp_id || "").trim();
  if (!returnedInvoiceId || returnedInvoiceId !== normalizedInvoiceId) {
    return { ok: false, httpStatus: 409, message: "Verified Cyber Pay pp_id does not match the submitted pp_id.", payment };
  }

  await connectDB();
  const metadata = parseMetadata(payment.metadata);
  const metadataSubscriptionId = String(metadata.subscription_id || metadata.order_id || "").trim();
  const metadataUserId = String(metadata.user_id || "").trim();
  const metadataPlanId = String(metadata.plan_id || "").trim();
  const expectedUserId = String(options?.expectedUserId || "").trim();
  const expectedSubscriptionId = String(options?.expectedSubscriptionId || "").trim();

  // Primary link: the invoice_id we stored when the invoice was created. Metadata is a cross-check.
  let subscription: any = await Subscription.findOne({ invoiceId: normalizedInvoiceId, paymentProvider: "CyberPay" });
  if (!subscription && mongoose.isValidObjectId(metadataSubscriptionId)) {
    const byMeta: any = await Subscription.findById(metadataSubscriptionId);
    if (byMeta && String(byMeta.paymentProvider || "") === "CyberPay" && (!byMeta.invoiceId || String(byMeta.invoiceId) === normalizedInvoiceId)) subscription = byMeta;
  }
  if (!subscription) {
    return { ok: false, httpStatus: 404, message: "No Cyber Pay subscription order is linked to this invoice.", payment };
  }
  if (expectedSubscriptionId && String(subscription._id) !== expectedSubscriptionId) {
    return { ok: false, httpStatus: 409, message: "Payment does not match the selected subscription.", payment };
  }
  if (expectedUserId && String(subscription.userId) !== expectedUserId) {
    return { ok: false, httpStatus: 403, message: "This Cyber Pay payment does not belong to the logged-in user.", payment };
  }
  if (metadataSubscriptionId && metadataSubscriptionId !== String(subscription._id)) {
    return { ok: false, httpStatus: 409, message: "Verified payment metadata does not match the subscription order.", payment };
  }
  if (metadataUserId && metadataUserId !== String(subscription.userId)) {
    return { ok: false, httpStatus: 409, message: "Verified payment metadata does not match the subscription owner.", payment };
  }
  if (metadataPlanId && metadataPlanId !== String(subscription.planId)) {
    return { ok: false, httpStatus: 409, message: "Verified payment metadata does not match the subscription plan.", payment };
  }

  const paidAmount = paidBaseAmount(payment);
  const expectedAmount = Number(subscription.amount);
  if (!Number.isFinite(paidAmount) || !Number.isFinite(expectedAmount) || Math.round(paidAmount * 100) !== Math.round(expectedAmount * 100)) {
    return { ok: false, httpStatus: 409, message: "Verified Cyber Pay amount does not match the selected subscription price.", payment };
  }

  const paidCurrency = String(payment.currency || "BDT").trim().toUpperCase();
  if (paidCurrency !== "BDT") {
    return { ok: false, httpStatus: 409, message: "Verified Cyber Pay currency does not match the subscription currency.", payment };
  }

  if (subscription.paymentStatus === "COMPLETED" && subscription.accessStatus === "ACTIVE") {
    return { ok: true, httpStatus: 200, alreadyCompleted: true, message: "This Cyber Pay payment has already been verified and subscription access is active.", payment, subscription: asSubscription(subscription) };
  }
  // A verified completed payment must unlock access even if the order was flagged CANCELLED/ERROR earlier
  // (customer pressed back, timeout...). Orders an admin REJECTED are never reopened.
  const activatablePayment = ["PENDING", "CANCELLED", "ERROR"].includes(String(subscription.paymentStatus));
  const activatableAccess = ["PENDING", "CANCELLED"].includes(String(subscription.accessStatus));
  if (!activatablePayment || !activatableAccess) {
    return { ok: false, httpStatus: 409, message: "This subscription payment is no longer pending.", payment };
  }

  const days = getDurationDays(String(subscription.planId), Number(subscription.planDays));
  if (!days) return { ok: false, httpStatus: 409, message: "Unknown subscription plan duration.", payment };

  const now = new Date();
  const activeSubscription = await Subscription.findOne({
    userId: subscription.userId,
    _id: { $ne: subscription._id },
    paymentStatus: "COMPLETED",
    accessStatus: "ACTIVE",
    expiresAt: { $gt: now },
    isAddon: (subscription as { isAddon?: boolean }).isAddon === true ? true : { $ne: true },
  }).sort({ expiresAt: -1 }).select("expiresAt").lean();
  const currentExpiry = activeSubscription?.expiresAt ? new Date(activeSubscription.expiresAt) : null;
  const startedAt = currentExpiry && currentExpiry.getTime() > now.getTime() ? currentExpiry : now;
  const expiresAt = new Date(startedAt);
  expiresAt.setDate(expiresAt.getDate() + days);

  const transactionId = String(payment.transaction_id || "").trim();
  const paymentMethod = String(payment.gateway || "CyberPay").trim();
  const senderNumber = String(payment.sender || "").trim();

  // Atomic, idempotent transition: a repeated webhook/return can never activate (or extend) twice.
  const activated = await Subscription.findOneAndUpdate(
    {
      _id: subscription._id,
      paymentProvider: "CyberPay",
      paymentStatus: { $in: ["PENDING", "CANCELLED", "ERROR"] },
      accessStatus: { $in: ["PENDING", "CANCELLED"] },
      $or: [{ invoiceId: "" }, { invoiceId: normalizedInvoiceId }, { invoiceId: { $exists: false } }],
    },
    { $set: {
      invoiceId: normalizedInvoiceId,
      transactionId,
      paymentMethod,
      senderNumber,
      paymentStatus: "COMPLETED",
      accessStatus: "ACTIVE",
      reviewStatus: "APPROVED",
      reviewedAt: now,
      reviewedBy: "Cyber Pay automatic verification",
      reviewNote: "Automatically activated after successful server-side Cyber Pay verification.",
      startedAt,
      expiresAt,
    } },
    { new: true },
  );
  if (!activated) {
    const latest: any = await Subscription.findById(subscription._id);
    if (latest?.paymentStatus === "COMPLETED" && latest?.accessStatus === "ACTIVE") {
      return { ok: true, httpStatus: 200, alreadyCompleted: true, message: "This Cyber Pay payment was already applied.", payment, subscription: asSubscription(latest) };
    }
    return { ok: false, httpStatus: 409, message: "The subscription was updated by another request. Refresh and check its status.", payment };
  }
  return { ok: true, httpStatus: 200, message: "Cyber Pay payment verified and subscription access activated.", payment, subscription: asSubscription(activated) };
}

/**
 * Read-only probe: verify-payment with an unknown pp_id.
 * Valid key  -> 404 (invoice not found). Bad key -> 401/403. No charge is ever created.
 */
export async function testCyberPayConnection() {
  const config = await getCyberPayConfig();
  if (!config.configured) return { success: false, status: "not-configured", message: "Save the Cyber Pay Base URL and API Key before testing." };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 18_000);
  try {
    const response = await fetch(`${config.baseUrl}/api/verify-payment`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
      body: JSON.stringify({ pp_id: "SEBALAGBE-TEST-PROBE" }),
      cache: "no-store",
      signal: controller.signal,
    });
    const payload = await parseJson(response);
    const message = providerMessage(payload);
    if (response.status === 401 || response.status === 403) {
      return { success: false, status: "auth-denied", httpStatus: response.status, message: "Cyber Pay rejected the API key. Check that the key is correct and has the Create Payment + Verify Payment scopes enabled." };
    }
    if (response.status === 429) {
      return { success: false, status: "rate-limited", httpStatus: response.status, message: "Cyber Pay rate limit hit. Wait 60 seconds and test again." };
    }
    const isJson = (response.headers.get("content-type") || "").toLowerCase().includes("json");
    if (isJson && (response.status === 404 || response.status === 400)) {
      return { success: true, status: "connected", httpStatus: response.status, message: "Cyber Pay API connection confirmed. The dummy invoice was rejected as expected; no real payment was created." };
    }
    return { success: false, status: "unconfirmed", httpStatus: response.status, message: `Cyber Pay responded, but the probe was inconclusive (HTTP ${response.status}). ${message}`.trim() };
  } catch (error) {
    const aborted = error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
    return { success: false, status: aborted ? "timeout" : "connection-error", message: aborted ? "Cyber Pay did not respond within 18 seconds." : "Could not connect to Cyber Pay. Check the Base URL, DNS and server availability." };
  } finally {
    clearTimeout(timeout);
  }
}
