// AI helper for the NID Joiner's Auto crop.
//
// The photo of ONE NID card side + one text prompt go to /api/image-generate (the same route
// and Gemini bot that the Document Scanner, AI Editor and AI Template use). The AI only crops
// the card to its four corners and straightens it (like a flat scan). It may also bring back
// faded colours or make a clean black-and-white copy, if the person picked that.
// It must never change anything that is printed on the card.
//
// If the AI cannot be used (no subscription, hourly limit, busy bot, odd result) the caller
// falls back to the normal OpenCV auto crop, so Auto crop never gets worse than before.

import { canvasToAiBlob } from "./documentAi";
import { composeTextSafe } from "./documentComposite";

export type NidAiFinish = "crop" | "color" | "bw";
export const NID_AI_FINISH_KEYS: NidAiFinish[] = ["crop", "color", "bw"];

/** Why the AI could not be used. `fallback` = the caller should quietly use the OpenCV crop. */
export class NidAiError extends Error {
  readonly reason: "subscription" | "limit" | "failed" | "shape";
  constructor(reason: NidAiError["reason"], message: string) {
    super(message);
    this.name = "NidAiError";
    this.reason = reason;
  }
}

// Same idea as the Document Scanner prompt: a short, friendly "edit my own photo" request.
// Long all-caps rule lists make the image bot answer with text or refuse. The one rule that
// matters (never change what is written) is stated once, clearly, and again in the last check.
const CARD_RULE = [
  "Do not create a new picture and do not redraw the card. Work only on my photo itself: cut it, straighten it and, only if asked below, clean its colours. Go through the card line by line, from the top line to the bottom line, and treat every line as a picture, not as text to be read or written. Every name, number, date, barcode, QR code, stamp, signature and the portrait photo must stay exactly as in my photo: the same letters (Bangla and English), the same digits, the same punctuation, the same place, the same size and the same colours of the printed design. Do not retype, rewrite, translate, correct, move, add or remove anything, and do not guess parts that are hard to read: keep their own strokes as they are, only a little clearer.",
  "Never replace a letter or a digit with a similar-looking one (for example Bangla ফ must not become ধ, ব must not become র, ন must not become ল, ত must not become ভ, and a digit must not become another digit). Never change the face in the portrait photo. Never add a word, a line or a caption that is not on the card, and never remove one that is.",
].join("\n\n");

const TASKS: Record<NidAiFinish, string> = {
  crop: "Only crop and straighten: cut the image exactly along the four corners of the card, remove everything around the card (table, hand, background, shadows outside the card) and straighten the card so it looks flat and front-facing, as if it was scanned. Do not change the colours, the brightness or the sharpness of the card.",
  color:
    "Crop and straighten the card exactly along its four corners (remove everything around it, make it look flat and front-facing, as if scanned) and then bring back the original printed colours of the card: remove the yellow or grey tint, the faded look and uneven light, so the card looks clean and new. Do not add colour to parts that were black and white.",
  bw: "Crop and straighten the card exactly along its four corners (remove everything around it, make it look flat and front-facing, as if scanned) and then make it a clean black-and-white photocopy-style scan: pure white background of the card, solid black text and lines, no grey or coloured tint. Keep thin lines, small text and the portrait photo clearly visible.",
};

export function buildNidAiPrompt(finish: NidAiFinish): string {
  return [
    "Please edit the attached photo of my own National ID card (one side of it) into a clean, flat scan copy for my personal records, and give me the edited image back. The photo shows one side of the card only.",
    "",
    "This is only a cosmetic edit. Keep everything that is printed on the card exactly as it is.",
    "",
    CARD_RULE,
    "",
    "What to do (only this):",
    `- ${TASKS[finish]}`,
    "- Show the card upright and in landscape, with the text reading normally. The result must contain the card only, filling the whole image edge to edge, with no border and no background.",
    "",
    "Last check: before you give me the image, compare it once more with my photo: every name, number, date and letter must be identical. If any part differs, put that part back exactly as it looks in my photo. If you are unsure about a part, leave it as it is.",
    "",
    "Give me exactly one finished image of this one card side, as sharp as possible: not a collage, not a before-and-after, and with no added text, captions, borders or watermarks. Reply with the image only.",
  ].join("\n");
}

async function dataToBlob(image: string): Promise<Blob> {
  if (image.startsWith("data:")) {
    const response = await fetch(image);
    return response.blob();
  }
  // A normal URL: draw it on a canvas (works for same-origin / CORS-enabled images).
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = "anonymous";
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("AI image could not be loaded."));
    el.src = image;
  });
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  canvas.getContext("2d")?.drawImage(img, 0, 0);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("AI image encode failed."))),
      "image/png",
    ),
  );
}

/**
 * Sanity gate for the AI picture: a CR80 card is about 1.585 : 1. A picture that is not a card
 * shape (a whole page, a square, a collage) would be stretched into the card frame, so it is
 * refused and the OpenCV crop is used instead. A card that came back upright is turned.
 */
async function ensureLandscapeCard(blob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  const w = bitmap.width;
  const h = bitmap.height;
  const ratio = w / h;
  if (ratio >= 1.3 && ratio <= 1.9) {
    bitmap.close();
    return blob;
  }
  if (ratio >= 1 / 1.9 && ratio <= 1 / 1.3) {
    const canvas = document.createElement("canvas");
    canvas.width = h;
    canvas.height = w;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      throw new NidAiError("shape", "AI picture could not be turned.");
    }
    ctx.translate(h, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    return new Promise((resolve, reject) =>
      canvas.toBlob(
        (out) => (out ? resolve(out) : reject(new NidAiError("shape", "AI picture could not be saved."))),
        "image/png",
      ),
    );
  }
  bitmap.close();
  console.warn("[NID AI] AI picture is not a card shape:", { width: w, height: h });
  throw new NidAiError("shape", "AI picture is not a card shape.");
}

/** Sends one card side to the AI and returns the cropped (and optionally restored) card. */
export async function requestNidAiCrop(
  canvas: HTMLCanvasElement,
  finish: NidAiFinish,
  signal?: AbortSignal,
): Promise<Blob> {
  const blob = await canvasToAiBlob(canvas);
  const prompt = buildNidAiPrompt(finish);
  const startedAt = Date.now();
  let retried = false;
  let response: Response;
  let result: {
    success?: boolean;
    image?: string;
    error?: string;
    code?: string;
    retryAfter?: number;
  } | null = null;

  while (true) {
    const formData = new FormData();
    formData.append("image", blob, "nid-card.jpg");
    formData.append("prompt", prompt);
    response = await fetch("/api/image-generate", {
      method: "POST",
      headers: { "x-seba-tool": "nid_ai" },
      body: formData,
      signal,
      cache: "no-store",
      credentials: "include",
    });
    result = await response.json().catch(() => null);
    const retryAfterSeconds =
      Number(result?.retryAfter) || Number(response.headers.get("retry-after")) || 0;
    const canRetry =
      !response.ok &&
      [502, 503, 504].includes(response.status) &&
      result?.code !== "SUBSCRIPTION_REQUIRED" &&
      retryAfterSeconds <= 30 &&
      Date.now() - startedAt < 150000;
    if (canRetry && !retried) {
      retried = true;
      await new Promise((resolve) => window.setTimeout(resolve, 3000));
      if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
      continue;
    }
    break;
  }

  if (!response.ok || !result?.success || typeof result.image !== "string") {
    // Visible in the browser console (F12) so a failing AI call can be diagnosed.
    console.warn("[NID AI] /api/image-generate did not return an image:", {
      status: response.status,
      code: result?.code,
      error: result?.error,
    });
    if (response.status === 403 && result?.code === "SUBSCRIPTION_REQUIRED") {
      throw new NidAiError("subscription", "An active subscription is required to use AI.");
    }
    if (response.status === 429) {
      throw new NidAiError("limit", "AI limit reached for now.");
    }
    throw new NidAiError("failed", "AI could not finish this time.");
  }
  return ensureLandscapeCard(await dataToBlob(result.image));
}


async function blobToCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
  bitmap.close();
  return canvas;
}

/**
 * Text-safe result for "colour" and "black & white":
 *  - `own` is the card cut out of the person's OWN photo (OpenCV corners, no AI),
 *  - `ai`  is the AI's cleaned card.
 * The AI picture is used only as the clean paper / colours. Every letter, digit, line, barcode
 * and the portrait come from `own`, so the AI can never change what is printed (same method
 * as the Document Scanner).
 */
export async function composeNidTextSafe(own: Blob, ai: Blob, finish: NidAiFinish): Promise<Blob> {
  const ownCanvas = await blobToCanvas(own);
  const aiBitmap = await createImageBitmap(ai);
  try {
    const out = composeTextSafe(ownCanvas, aiBitmap, {
      colorMode: finish === "bw" ? "bw" : "color",
      restoreColor: finish === "color",
    });
    return await new Promise<Blob>((resolve, reject) =>
      out.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new NidAiError("failed", "Result could not be saved."))),
        "image/png",
      ),
    );
  } finally {
    aiBitmap.close();
  }
}
