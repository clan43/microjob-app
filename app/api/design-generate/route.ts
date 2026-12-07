import { getJwtSecret } from "@/lib/jwtSecurity";
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { deflateSync } from "node:zlib";
import type { SubscriptionFeature } from "@/app/_lib/subscriptionFeatures";
import { hasActiveSubscription as hasActiveToolAccess } from "@/app/api/_lib/requireActiveSubscription";
import { requireToolAccess } from "@/app/api/_lib/requireActiveSubscription";
import { takeBot } from "@/app/api/_lib/botUrl";
import { acquireGenerationLock, generationBusyResponse } from "@/app/api/_lib/generationLock";
import { enforceGenerationLimit, markGenerationFailure, markGenerationResult } from "@/app/api/_lib/generationGuard";
import { DESIGN_TYPES_BY_ID, buildDesignPrompt, sanitizeDesignForm, validateForm } from "@/app/ai-design/designData";

/**
 * AI Design (logo, banner, poster, ...).
 *
 * Same image bot, same endpoint (/edit-image) and same protections as /api/image-generate:
 * subscription check, one generation at a time per account, hourly/daily limit, fair bot choice.
 * The only difference: there is NO customer picture and NO customer prompt. A plain white canvas of
 * the right shape is sent, and the prompt is built HERE on the server from the form's fixed options
 * and a few short, cleaned text boxes (shop name, tagline, offer, contact). Whatever the browser
 * sends as "prompt" or "image" is ignored, so the tool cannot be turned into a general image maker.
 */

export const runtime = "nodejs";

// Gemini can take a while, and the image server may have a line of requests.
export const maxDuration = 300;

const RENDER_KEY = process.env.GEMINI_RENDER_KEY || "";

// Kept a little below maxDuration so we can answer with a clean error before the platform kills us.
const REQUEST_TIMEOUT_MS = 290_000;

class ServiceError extends Error {
  status: number;
  retryAfter: number;
  detail: string;

  constructor(message: string, status = 500, retryAfter = 0, detail = "") {
    super(message);
    this.name = "ServiceError";
    this.status = status;
    this.retryAfter = retryAfter;
    this.detail = detail;
  }
}

function combineSignals(...signals: Array<AbortSignal | undefined>): AbortSignal {
  const controller = new AbortController();

  for (const signal of signals) {
    if (!signal) continue;

    if (signal.aborted) {
      controller.abort(signal.reason);
      break;
    }

    signal.addEventListener("abort", () => controller.abort(signal.reason), { once: true });
  }

  return controller.signal;
}

// Only messages we wrote ourselves (ServiceError) are shown to visitors.
function getErrorMessage(error: unknown): string {
  if (error instanceof ServiceError) return error.message;
  return "Please wait a moment and try again.";
}

/* ---------- blank canvas (no extra package needed) ---------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

/** A plain white 8-bit grayscale PNG. Compresses to a few KB even at 1640x624. */
function blankCanvasPng(width: number, height: number): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 0; // grayscale
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  const rowSize = width + 1; // 1 filter byte + pixels
  const raw = Buffer.alloc(rowSize * height, 255);
  for (let y = 0; y < height; y++) raw[y * rowSize] = 0; // filter: none

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(raw, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

/* ---------- bot call ---------- */

async function callRenderService(
  blob: Blob,
  filename: string,
  prompt: string,
  clientSignal?: AbortSignal,
  userKey?: string,
): Promise<string> {
  const bot = await takeBot(userKey);
  try {
    return await callRenderServiceAt(bot.url, blob, filename, prompt, clientSignal);
  } finally {
    bot.release();
  }
}

async function callRenderServiceAt(
  RENDER_URL: string,
  blob: Blob,
  filename: string,
  prompt: string,
  clientSignal?: AbortSignal,
): Promise<string> {
  if (!RENDER_URL) {
    throw new Error("The Gemini bot URL is not set (Global Config botUrl / GEMINI_RENDER_URL).");
  }

  const body = new FormData();
  body.append("image", blob, filename);
  body.append("prompt", prompt);

  const headers: Record<string, string> = {};

  if (RENDER_KEY) headers["x-api-key"] = RENDER_KEY;

  // Answer right away and keep the connection alive while the image is made (Cloudflare tunnel
  // cuts requests longer than ~100 s otherwise). The real status then travels inside the JSON.
  headers["x-keepalive"] = "1";

  const signal = combineSignals(AbortSignal.timeout(REQUEST_TIMEOUT_MS), clientSignal);

  let response: Response;
  let rawText: string;

  try {
    response = await fetch(`${RENDER_URL}/edit-image`, {
      method: "POST",
      headers,
      body,
      signal,
    });

    rawText = await response.text();
  } catch (error) {
    if (clientSignal?.aborted) throw new ServiceError("Request was cancelled.", 499);

    if (error instanceof Error && error.name === "TimeoutError") {
      throw new ServiceError("Image generation took too long. Please try again.", 504, 0, `Timeout: no answer within ${Math.round(REQUEST_TIMEOUT_MS / 1000)}s`);
    }

    throw error;
  }

  let data: {
    success?: boolean;
    image?: string;
    error?: string;
    code?: string;
    status?: number;
    retryAfter?: number;
  } | null = null;

  try {
    data = JSON.parse(rawText);
  } catch {
    // Not JSON (for example an HTML error page while the service is waking up)
  }

  if (!response.ok || !data?.success || !data.image) {
    const detail = data?.error || `Image service returned ${response.status}. ${rawText.slice(0, 200)}`;

    if (data?.code === "GEMINI_REFUSED") {
      throw new ServiceError(
        "We could not create this design this time. This is not your fault, it sometimes happens. Please press Generate again.",
        422,
        0,
        `Gemini refused / could not make this design (GEMINI_REFUSED). ${detail}`,
      );
    }

    const botStatus = typeof data?.status === "number" ? data.status : response.status;

    const retryAfter =
      typeof data?.retryAfter === "number"
        ? data.retryAfter
        : Number(response.headers.get("retry-after")) || 0;

    const status =
      botStatus === 503 || botStatus === 504 ? botStatus : botStatus === 524 ? 504 : 500;

    // Technical details from the bot stay in the server log only.
    console.error("Design service failure:", botStatus, detail);
    throw new ServiceError(
      status === 503 && data?.error
        ? data.error
        : "Please wait a moment, the design is taking longer than usual. Try again in a little while.",
      status,
      retryAfter,
      `Image server error (status ${botStatus}): ${detail}`,
    );
  }

  return data.image;
}

/* ---------- auth ---------- */

const JWT_SECRET = getJwtSecret();

function getTokenFromRequest(request: Request): string | null {
  const authorization = request.headers.get("authorization");

  if (authorization?.startsWith("Bearer ")) {
    const token = authorization.slice(7).trim();
    if (token) return token;
  }

  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader.match(/(?:^|;\s*)token=([^;]+)/);

  return match ? decodeURIComponent(match[1]) : null;
}

async function requireActiveSubscription(request: Request, feature: SubscriptionFeature) {
  const accountAccess = await requireToolAccess(request);
  if (!accountAccess.ok) return accountAccess.response;
  const token = getTokenFromRequest(request);

  if (!token) {
    return NextResponse.json({ success: false, error: "Authentication required." }, { status: 401 });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] }) as { userId?: string };

    if (!decoded?.userId || !mongoose.isValidObjectId(decoded.userId)) {
      return NextResponse.json({ success: false, error: "Invalid user session." }, { status: 401 });
    }

    if (!(await hasActiveToolAccess(decoded.userId, feature))) {
      return NextResponse.json(
        {
          success: false,
          code: "SUBSCRIPTION_REQUIRED",
          error: "An active subscription that includes this feature is required.",
        },
        { status: 403 },
      );
    }

    return decoded.userId;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError || error instanceof jwt.JsonWebTokenError) {
      return NextResponse.json({ success: false, error: "Invalid or expired token." }, { status: 401 });
    }

    throw error;
  }
}

/* ---------- route ---------- */

export async function POST(req: Request) {
  const subscriptionGuard = await requireActiveSubscription(req, "ai_design");
  if (!subscriptionGuard) {
    return NextResponse.json({ success: false, error: "Invalid user session." }, { status: 401 });
  }
  if (typeof subscriptionGuard !== "string") return subscriptionGuard;

  const userId = subscriptionGuard;

  // One image at a time per account (covers several tabs/devices).
  const releaseLock = await acquireGenerationLock(userId);
  if (!releaseLock) return generationBusyResponse();

  let generationLogId: string | null = null;
  try {
    // 1) Read and validate the form first, so a bad request never uses up the user's quota.
    const formData = await req.formData();

    let rawDesign: unknown = null;
    const designValue = formData.get("design");
    if (typeof designValue === "string" && designValue.length <= 4000) {
      try {
        rawDesign = JSON.parse(designValue);
      } catch {
        rawDesign = null;
      }
    }

    // Everything is re-checked here: unknown options become safe defaults, free text is cleaned.
    const form = sanitizeDesignForm(rawDesign);
    if (!form) {
      return NextResponse.json({ success: false, error: "Unknown design type." }, { status: 400 });
    }
    if (validateForm(form)) {
      return NextResponse.json({ success: false, error: "দোকানের নাম লিখুন।" }, { status: 400 });
    }

    const designType = DESIGN_TYPES_BY_ID[form.type];
    // The prompt is ALWAYS written by the server. Any "prompt" / "image" in the request is ignored.
    const prompt = buildDesignPrompt(form);

    // 2) Per-account hourly/daily limit + IP/device log (applies to paid users too).
    const guard = await enforceGenerationLimit(req, userId, "design-generate", "ai_design");
    if (guard.response) return guard.response;
    generationLogId = guard.logId;

    // Always a plain white canvas of the right shape; no customer photo is ever sent to the bot.
    const source = {
      blob: new Blob([new Uint8Array(blankCanvasPng(designType.width, designType.height))], {
        type: "image/png",
      }),
      filename: `canvas-${designType.width}x${designType.height}.png`,
    };

    const image = await callRenderService(source.blob, source.filename, prompt, req.signal, userId);

    await markGenerationResult(generationLogId, true);

    return NextResponse.json({
      success: true,
      provider: "gemini-playwright-design",
      image,
    });
  } catch (error) {
    const status = error instanceof ServiceError ? error.status : 500;
    if (status !== 499) {
      await markGenerationFailure(generationLogId, userId, {
        reason: error instanceof ServiceError ? error.detail || error.message : error instanceof Error ? error.message : String(error),
        status,
        // AI Design sends only a blank canvas, so there is no customer picture to keep.
      });
    }

    if (status === 499) {
      // The visitor left; nobody is waiting for a response.
      return NextResponse.json({ success: false, error: "Request was cancelled." }, { status: 499 });
    }

    console.error("Gemini design-generation route error:", error);

    const headers: Record<string, string> = {};

    if (error instanceof ServiceError && error.retryAfter) {
      headers["Retry-After"] = String(error.retryAfter);
    }

    return NextResponse.json(
      {
        success: false,
        error: getErrorMessage(error),
        retryAfter: error instanceof ServiceError && error.retryAfter ? error.retryAfter : undefined,
      },
      { status, headers },
    );
  } finally {
    await releaseLock();
  }
}
