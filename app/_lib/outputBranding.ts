import type jsPDF from "jspdf";

/**
 * Shared client-only output branding helpers.
 * Only pass the active, server-approved brand returned by useActiveBrand().
 * The remote logo is converted to a PNG data URL before it reaches canvas/PDF.
 */
export type OutputBrandSource = {
  on: boolean;
  name?: string;
  logoUrl?: string;
  tagline?: string;
  phone?: string;
  email?: string;
  address?: string;
  website?: string;
  color?: string;
};

export type PreparedOutputBrand = {
  name: string;
  logoDataUrl: string;
  signatureDataUrl: string;
  color: string;
  phone: string;
  email: string;
  address: string;
  website: string;
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load the brand image."));
    image.src = src;
  });
}

async function toPngDataUrl(url: string): Promise<string> {
  if (!url || typeof window === "undefined") return "";
  let objectUrl = "";
  try {
    const response = await fetch(url, { mode: "cors", credentials: "omit", cache: "force-cache" });
    if (!response.ok) return "";
    const blob = await response.blob();
    if (!blob.type.startsWith("image/") || blob.size > 3 * 1024 * 1024) return "";
    objectUrl = URL.createObjectURL(blob);
    const image = await loadImage(objectUrl);
    const scale = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) return "";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  } catch {
    // Text-only output is safer than letting a logo fetch failure break a download.
    return "";
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

async function createSignatureDataUrl(name: string, logoDataUrl: string, color: string, tagline = ""): Promise<string> {
  if (!name && !logoDataUrl) return "";
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 220;
  const context = canvas.getContext("2d");
  if (!context) return "";
  let textX = 24;
  if (logoDataUrl) {
    try {
      const logo = await loadImage(logoDataUrl);
      const ratio = Math.min(170 / logo.naturalWidth, 170 / logo.naturalHeight, 1);
      const width = Math.max(1, logo.naturalWidth * ratio);
      const height = Math.max(1, logo.naturalHeight * ratio);
      context.drawImage(logo, 18, (220 - height) / 2, width, height);
      textX = width + 52;
    } catch {
      // Keep the business name if a browser cannot decode the logo data URL.
    }
  }
  context.fillStyle = color || "#6b7280";
  context.textBaseline = "middle";
  context.font = '700 64px "Hind Siliguri", "Noto Sans Bengali", Arial, sans-serif';
  context.fillText(name.slice(0, 60), textX, tagline ? 95 : 112, 1120 - textX);
  if (tagline) {
    context.globalAlpha = 0.82;
    context.font = '400 34px "Hind Siliguri", "Noto Sans Bengali", Arial, sans-serif';
    context.fillText(tagline.slice(0, 100), textX + 2, 164, 1110 - textX);
  }
  return canvas.toDataURL("image/png");
}

export async function prepareOutputBranding(source: OutputBrandSource | null | undefined): Promise<PreparedOutputBrand | null> {
  if (!source?.on) return null;
  const name = String(source.name || "").trim().slice(0, 60);
  const logoDataUrl = await toPngDataUrl(String(source.logoUrl || ""));
  if (!name && !logoDataUrl) return null;
  const color = /^#[0-9a-f]{6}$/i.test(String(source.color || "")) ? String(source.color) : "#6b7280";
  const signatureDataUrl = await createSignatureDataUrl(name, logoDataUrl, color, String(source.tagline || "").trim());
  return {
    name,
    logoDataUrl,
    signatureDataUrl,
    color,
    phone: String(source.phone || "").trim(),
    email: String(source.email || "").trim(),
    address: String(source.address || "").trim(),
    website: String(source.website || "").trim(),
  };
}

/** Draws a small branded watermark in the bottom-right corner of a photo/sheet canvas. */
export async function applyBrandWatermarkToCanvas(
  canvas: HTMLCanvasElement,
  brand: PreparedOutputBrand | null,
  options: { opacity?: number; maxWidthRatio?: number; marginRatio?: number } = {},
): Promise<void> {
  if (!brand?.signatureDataUrl || !canvas.width || !canvas.height) return;
  try {
    const image = await loadImage(brand.signatureDataUrl);
    const context = canvas.getContext("2d");
    if (!context) return;
    const maxWidth = canvas.width * Math.max(0.08, Math.min(0.5, options.maxWidthRatio ?? 0.22));
    const scale = Math.min(maxWidth / image.naturalWidth, canvas.height * 0.075 / image.naturalHeight);
    const width = Math.max(1, image.naturalWidth * scale);
    const height = Math.max(1, image.naturalHeight * scale);
    const margin = Math.max(8, canvas.width * (options.marginRatio ?? 0.012));
    context.save();
    context.globalAlpha = Math.max(0.12, Math.min(0.9, options.opacity ?? 0.5));
    context.drawImage(image, canvas.width - width - margin, canvas.height - height - margin, width, height);
    context.restore();
  } catch {
    // Branding is optional; output generation should continue even if a logo cannot decode.
  }
}

/** Convert an existing image blob to a newly branded PNG/JPEG blob. */
export async function applyBrandWatermarkToBlob(
  blob: Blob,
  brand: PreparedOutputBrand | null,
  outputType = "image/png",
  quality = 0.95,
): Promise<Blob> {
  if (!brand?.signatureDataUrl || typeof window === "undefined") return blob;
  let url = "";
  try {
    url = URL.createObjectURL(blob);
    const image = await loadImage(url);
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (!context) return blob;
    context.drawImage(image, 0, 0);
    await applyBrandWatermarkToCanvas(canvas, brand);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((next) => next ? resolve(next) : reject(new Error("Could not watermark the image.")), outputType, quality);
    });
  } catch {
    return blob;
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
}

/** Tiny footer watermark for every page in a generated PDF. */
export function addBrandWatermarkToPdfPage(pdf: jsPDF, brand: PreparedOutputBrand | null): void {
  if (!brand?.signatureDataUrl) return;
  try {
    const width = pdf.internal.pageSize.getWidth();
    const height = pdf.internal.pageSize.getHeight();
    const stampWidth = Math.min(34, Math.max(22, width * 0.17));
    const stampHeight = stampWidth * (220 / 1200);
    pdf.addImage(brand.signatureDataUrl, "PNG", width - stampWidth - 3, height - stampHeight - 2, stampWidth, stampHeight, undefined, "FAST");
  } catch {
    // Do not fail a PDF because a watermark could not be embedded.
  }
}

/** Escapes a prepared data URL/name for safe insertion into a small print HTML document. */
export function buildPrintBrandMarkup(brand: PreparedOutputBrand | null): string {
  if (!brand?.signatureDataUrl) return "";
  return `<div class="user-brand-print"><img src="${brand.signatureDataUrl}" alt="" /></div>`;
}
