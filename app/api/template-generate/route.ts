import { getJwtSecret } from "@/lib/jwtSecurity";
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import type { SubscriptionFeature } from "@/app/_lib/subscriptionFeatures";
import { hasActiveSubscription as hasActiveToolAccess } from "@/app/api/_lib/requireActiveSubscription";
import { requireToolAccess } from "@/app/api/_lib/requireActiveSubscription";
import { takeBot } from "@/app/api/_lib/botUrl";
import { acquireGenerationLock, generationBusyResponse } from "@/app/api/_lib/generationLock";
import {
  enforceGenerationLimit,
  markGenerationFailure,
  markGenerationResult,
  type FailedGenerationImage,
} from "@/app/api/_lib/generationGuard";
import { assertFileSizeOk, safeFetchImage } from "@/lib/safeRemoteImage";

export const runtime = "nodejs";

// Gemini / Playwright generation can take some time.
export const maxDuration = 300;

const RENDER_KEY = process.env.GEMINI_RENDER_KEY || "";

const REQUEST_TIMEOUT_MS = 330_000;

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return "Template generation failed.";
}

async function getUserImage(
  formData: FormData,
  key = "image",
): Promise<{
  blob: Blob;
  filename: string;
}> {
  const uploadedImage = formData.get(key);

  if (
    uploadedImage &&
    typeof uploadedImage === "object" &&
    "arrayBuffer" in uploadedImage
  ) {
    const file = uploadedImage as File;

    if (file.type && !file.type.toLowerCase().startsWith("image/")) {
      throw new Error("Uploaded user photo is not an image.");
    }

    if (!file.size) {
      throw new Error("Uploaded user photo is empty.");
    }

    assertFileSizeOk(file.size);

    return {
      blob: file,
      filename: file.name || "user-photo.jpg",
    };
  }

  throw new Error("No user photo was provided.");
}

async function getTemplateImage(
  formData: FormData,
  requestUrl: string,
): Promise<{
  blob: Blob;
  filename: string;
}> {
  const templateImageValue = formData.get("templateImage");

  if (typeof templateImageValue !== "string") {
    throw new Error("No template image was provided.");
  }

  const templateImageUrl = templateImageValue.trim();

  if (!templateImageUrl) {
    throw new Error("Template image URL is empty.");
  }

  // Only this site's own template images (and Cloudinary) are allowed. Private/internal
  // addresses are blocked and redirects are re-checked, so this cannot be used to make
  // the server call internal services (SSRF).
  const { blob, contentType } = await safeFetchImage(templateImageUrl, {
    requestUrl,
    maxBytes: 15 * 1024 * 1024,
  });

  const extension = contentType.includes("png")
    ? ".png"
    : contentType.includes("webp")
      ? ".webp"
      : ".jpg";

  return {
    blob,
    filename: `template${extension}`,
  };
}

// Sends the pictures to the bot that prepared a page for this visitor (or the least busy bot),
// and frees that bot's place in the count when the picture is finished or cancelled.
async function callRenderService(
  userImage: Blob,
  userFilename: string,
  templateImage: Blob,
  templateFilename: string,
  prompt: string,
  secondUserImage?: { blob: Blob; filename: string } | null,
  userKey?: string,
): Promise<string> {
  const bot = await takeBot(userKey);
  try {
    return await callRenderServiceAt(
      bot.url,
      userImage,
      userFilename,
      templateImage,
      templateFilename,
      prompt,
      secondUserImage,
    );
  } finally {
    bot.release();
  }
}

async function callRenderServiceAt(
  RENDER_URL: string,
  userImage: Blob,
  userFilename: string,
  templateImage: Blob,
  templateFilename: string,
  prompt: string,
  secondUserImage?: { blob: Blob; filename: string } | null,
): Promise<string> {
  if (!RENDER_URL) {
    throw new Error("The Gemini bot URL is not set (Global Config botUrl / GEMINI_RENDER_URL).");
  }

  const body = new FormData();

  // User's own photo
  body.append("image", userImage, userFilename);

  // Selected AI template/reference image
  body.append("templateImage", templateImage, templateFilename);

  // Couple templates: the second person's own photo, sent separately (person 1 = image, person 2 = image2).
  if (secondUserImage) {
    body.append("image2", secondUserImage.blob, secondUserImage.filename);
  }

  body.append("prompt", prompt);

  const headers: Record<string, string> = {};

  if (RENDER_KEY) {
    headers["x-api-key"] = RENDER_KEY;
  }

  const response = await fetch(`${RENDER_URL}/template-edit`, {
    method: "POST",
    headers,
    body,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  const rawText = await response.text();

  let data: {
    success?: boolean;
    image?: string;
    error?: string;
  } | null = null;

  try {
    data = JSON.parse(rawText);
  } catch {
    // Render service may return HTML/text while waking up.
  }

  if (!response.ok || !data?.success || !data.image) {
    const detail =
      data?.error ||
      `Render service returned ${response.status}. ${rawText.slice(0, 300)}`;

    throw new Error(detail);
  }

  return data.image;
}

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
    return NextResponse.json(
      { success: false, error: "Authentication required." },
      { status: 401 },
    );
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] }) as { userId?: string };

    if (!decoded?.userId || !mongoose.isValidObjectId(decoded.userId)) {
      return NextResponse.json(
        { success: false, error: "Invalid user session." },
        { status: 401 },
      );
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
      return NextResponse.json(
        { success: false, error: "Invalid or expired token." },
        { status: 401 },
      );
    }

    throw error;
  }
}

export async function POST(req: Request) {
  const subscriptionGuard = await requireActiveSubscription(req, "ai_template");
  if (subscriptionGuard && typeof subscriptionGuard !== "string") return subscriptionGuard;
  const userId = subscriptionGuard as string;

  // One image at a time per account (covers several tabs/devices).
  const releaseLock = await acquireGenerationLock(userId);
  if (!releaseLock) return generationBusyResponse();

  let generationLogId: string | null = null;
  // The pictures sent - kept only if this generation fails, so the admin can see them.
  const sentImages: FailedGenerationImage[] = [];
  try {
    // Per-account hourly/daily limit + IP/device log (applies to paid users too).
    const guard = await enforceGenerationLimit(req, userId, "template-generate", "ai_template");
    if (guard.response) return guard.response;
    generationLogId = guard.logId;

    const formData = await req.formData();

    const promptValue = formData.get("prompt");
    const prompt = typeof promptValue === "string" ? promptValue.trim() : "";

    if (!prompt) {
      return NextResponse.json(
        {
          success: false,
          error: "No template generation prompt was provided.",
        },
        { status: 400 },
      );
    }

    const userImage = await getUserImage(formData);
    sentImages.push({ blob: userImage.blob, label: "User photo" });
    const templateImage = await getTemplateImage(formData, req.url);
    sentImages.push({ blob: templateImage.blob, label: "Template" });
    const secondUserImage = formData.has("image2")
      ? await getUserImage(formData, "image2")
      : null;
    if (secondUserImage) sentImages.push({ blob: secondUserImage.blob, label: "Second user photo" });

    const image = await callRenderService(
      userImage.blob,
      userImage.filename,
      templateImage.blob,
      templateImage.filename,
      prompt,
      secondUserImage,
      userId,
    );

    await markGenerationResult(generationLogId, true);

    return NextResponse.json({
      success: true,
      provider: "gemini-playwright-template",
      image,
    });
  } catch (error) {
    console.error("Gemini template-generation route error:", error);
    await markGenerationFailure(generationLogId, userId, {
      reason: getErrorMessage(error),
      status: 500,
      images: sentImages,
    });

    return NextResponse.json(
      {
        success: false,
        error: getErrorMessage(error),
      },
      { status: 500 },
    );
  } finally {
    await releaseLock();
  }
}
