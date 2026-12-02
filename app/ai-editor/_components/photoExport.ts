import { applyBrandWatermarkToCanvas, type PreparedOutputBrand } from "@/app/_lib/outputBranding";
import type jsPDF from "jspdf";
import { parseAdmissionLabel, resolveExportFormat } from "./admissionSizes";

export const EXPORT_DPI = 300;
export type PhysicalSize = {
    width: number;
    height: number;
    unit: "mm" | "in";
};
export function parsePhysicalSizeLabel(label: string): PhysicalSize {
    const normalized = String(label || "").trim();
    // Exact-pixel admission labels ("470×610 px · ≤200KB · JPG"): stored as mm at 300 dpi,
    // so physicalToPixels(..., 300) gives back the exact pixel size.
    const admission = parseAdmissionLabel(normalized);
    if (admission) {
        return {
            width: (admission.widthPx / 300) * 25.4,
            height: (admission.heightPx / 300) * 25.4,
            unit: "mm",
        };
    }
    const inchMatch = normalized.match(/(\d+(?:\.\d+)?)\s*[×x]\s*(\d+(?:\.\d+)?)\s*inch/i);
    if (inchMatch) {
        return {
            width: Number(inchMatch[1]),
            height: Number(inchMatch[2]),
            unit: "in",
        };
    }
    const mmMatch = normalized.match(/(\d+(?:\.\d+)?)\s*[×x]\s*(\d+(?:\.\d+)?)\s*mm/i);
    if (mmMatch) {
        return {
            width: Number(mmMatch[1]),
            height: Number(mmMatch[2]),
            unit: "mm",
        };
    }
    return {
        width: 45,
        height: 55,
        unit: "mm",
    };
}
/** Admission photos are generated at a high "master" size and only shrunk to the exact portal pixels at export. */
export const ADMISSION_MASTER_LONG_SIDE_PX = 1500;
export function admissionMasterScale(widthPx: number, heightPx: number): number {
    return Math.max(2, Math.ceil(ADMISSION_MASTER_LONG_SIDE_PX / Math.max(1, widthPx, heightPx)));
}
/**
 * Shrinks a canvas in gentle steps (never more than 2x at a time) so fine detail such as
 * hair, eyebrows and beard stays crisp instead of turning soft or blotchy.
 */
export function resizeCanvasSmooth(source: HTMLCanvasElement, width: number, height: number): HTMLCanvasElement {
    let current = source;
    let curW = source.width;
    let curH = source.height;
    const made: HTMLCanvasElement[] = [];
    while (curW / 2 >= width && curH / 2 >= height) {
        const nextW = Math.max(width, Math.floor(curW / 2));
        const nextH = Math.max(height, Math.floor(curH / 2));
        const step = document.createElement("canvas");
        step.width = nextW;
        step.height = nextH;
        const ctx = step.getContext("2d");
        if (!ctx)
            break;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(current, 0, 0, curW, curH, 0, 0, nextW, nextH);
        made.push(step);
        current = step;
        curW = nextW;
        curH = nextH;
    }
    const out = document.createElement("canvas");
    out.width = width;
    out.height = height;
    const outCtx = out.getContext("2d");
    if (!outCtx)
        return current;
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = "high";
    outCtx.drawImage(current, 0, 0, curW, curH, 0, 0, width, height);
    made.forEach((c) => {
        c.width = 0;
        c.height = 0;
    });
    return out;
}
/** Gentle unsharp mask (RGB only, transparent pixels untouched) to restore crispness after shrinking. */
export function sharpenCanvasDetail(context: CanvasRenderingContext2D, width: number, height: number, amount = 0.35) {
    try {
        const imageData = context.getImageData(0, 0, width, height);
        const src = imageData.data;
        const copy = new Uint8ClampedArray(src);
        const stride = width * 4;
        for (let y = 1; y < height - 1; y += 1) {
            for (let x = 1; x < width - 1; x += 1) {
                const i = y * stride + x * 4;
                if (copy[i + 3] === 0)
                    continue;
                for (let c = 0; c < 3; c += 1) {
                    const center = copy[i + c];
                    const blur = (copy[i + c - 4] + copy[i + c + 4] + copy[i + c - stride] + copy[i + c + stride]) / 4;
                    const diff = center - blur;
                    if (diff > 2 || diff < -2) {
                        src[i + c] = center + diff * amount;
                    }
                }
            }
        }
        context.putImageData(imageData, 0, 0);
    }
    catch {
        // Pixel access blocked: keep the unsharpened image.
    }
}
export function isOriginalSizeLabel(label: string) {
    return /^original size$/i.test(String(label || "").trim());
}
export function getExportPhysicalSize(label: string, aspectOption: string, aspectRatio?: number): PhysicalSize {
    const base = parsePhysicalSizeLabel(label);
    if (aspectOption === "original" ||
        !aspectRatio ||
        !Number.isFinite(aspectRatio) ||
        aspectRatio <= 0) {
        return base;
    }
    return {
        width: base.width,
        height: base.width / aspectRatio,
        unit: base.unit,
    };
}
export function physicalToPixels(physical: PhysicalSize, dpi = EXPORT_DPI) {
    return {
        widthPx: Math.max(1, Math.round(physical.unit === "in"
            ? physical.width * dpi
            : (physical.width / 25.4) * dpi)),
        heightPx: Math.max(1, Math.round(physical.unit === "in"
            ? physical.height * dpi
            : (physical.height / 25.4) * dpi)),
        dpi,
    };
}
function crc32(bytes: Uint8Array): number {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) {
        crc ^= bytes[i];
        for (let bit = 0; bit < 8; bit += 1) {
            crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
        }
    }
    return (crc ^ 0xffffffff) >>> 0;
}
/**
 * Creates a standalone ArrayBuffer for BlobPart compatibility.
 * Recent TypeScript DOM definitions reject Uint8Array<ArrayBufferLike>
 * because its backing buffer could be a SharedArrayBuffer.
 */
function toBlobArrayBuffer(bytes: Uint8Array): ArrayBuffer {
    const buffer = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(buffer).set(bytes);
    return buffer;
}

async function addJpegDpi(blob: Blob, dpi: number): Promise<Blob> {
    const input = new Uint8Array(await blob.arrayBuffer());
    if (input.length < 2 || input[0] !== 0xff || input[1] !== 0xd8) {
        return blob;
    }
    const density = Math.max(1, Math.min(65535, Math.round(dpi)));
    let offset = 2;
    while (offset + 4 <= input.length) {
        if (input[offset] !== 0xff) {
            offset += 1;
            continue;
        }
        const marker = input[offset + 1];
        if (marker === 0xda || marker === 0xd9) {
            break;
        }
        if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7)) {
            offset += 2;
            continue;
        }
        const segmentLength = (input[offset + 2] << 8) | input[offset + 3];
        if (segmentLength < 2 || offset + 2 + segmentLength > input.length) {
            break;
        }
        const isJfif = marker === 0xe0 &&
            segmentLength >= 16 &&
            input[offset + 4] === 0x4a &&
            input[offset + 5] === 0x46 &&
            input[offset + 6] === 0x49 &&
            input[offset + 7] === 0x46 &&
            input[offset + 8] === 0x00;
        if (isJfif) {
            input[offset + 11] = 1;
            input[offset + 12] = (density >> 8) & 0xff;
            input[offset + 13] = density & 0xff;
            input[offset + 14] = (density >> 8) & 0xff;
            input[offset + 15] = density & 0xff;
            return new Blob([toBlobArrayBuffer(input)], {
                type: "image/jpeg",
            });
        }
        offset += 2 + segmentLength;
    }
    const app0 = new Uint8Array(18);
    app0[0] = 0xff;
    app0[1] = 0xe0;
    app0[2] = 0x00;
    app0[3] = 0x10;
    app0[4] = 0x4a;
    app0[5] = 0x46;
    app0[6] = 0x49;
    app0[7] = 0x46;
    app0[8] = 0x00;
    app0[9] = 0x01;
    app0[10] = 0x02;
    app0[11] = 0x01;
    app0[12] = (density >> 8) & 0xff;
    app0[13] = density & 0xff;
    app0[14] = (density >> 8) & 0xff;
    app0[15] = density & 0xff;
    app0[16] = 0x00;
    app0[17] = 0x00;
    const output = new Uint8Array(input.length + app0.length);
    output.set(input.slice(0, 2), 0);
    output.set(app0, 2);
    output.set(input.slice(2), 2 + app0.length);
    return new Blob([toBlobArrayBuffer(output)], {
        type: "image/jpeg",
    });
}
async function addPngDpi(blob: Blob, dpi: number): Promise<Blob> {
    const input = new Uint8Array(await blob.arrayBuffer());
    const pngSignature = new Uint8Array([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    if (input.length < 33 ||
        !pngSignature.every((value, index) => input[index] === value)) {
        return blob;
    }
    const ihdrType = String.fromCharCode(input[12], input[13], input[14], input[15]);
    if (ihdrType !== "IHDR") {
        return blob;
    }
    const pixelsPerMeter = Math.max(1, Math.round(dpi / 0.0254));
    const physData = new Uint8Array(9);
    physData[0] = (pixelsPerMeter >>> 24) & 0xff;
    physData[1] = (pixelsPerMeter >>> 16) & 0xff;
    physData[2] = (pixelsPerMeter >>> 8) & 0xff;
    physData[3] = pixelsPerMeter & 0xff;
    physData[4] = (pixelsPerMeter >>> 24) & 0xff;
    physData[5] = (pixelsPerMeter >>> 16) & 0xff;
    physData[6] = (pixelsPerMeter >>> 8) & 0xff;
    physData[7] = pixelsPerMeter & 0xff;
    physData[8] = 1;
    const chunkData = new Uint8Array(13);
    chunkData.set(new Uint8Array([0x70, 0x48, 0x59, 0x73]), 0);
    chunkData.set(physData, 4);
    const crc = crc32(chunkData);
    const chunk = new Uint8Array(21);
    chunk[0] = 0x00;
    chunk[1] = 0x00;
    chunk[2] = 0x00;
    chunk[3] = 0x09;
    chunk.set(chunkData, 4);
    chunk[17] = (crc >>> 24) & 0xff;
    chunk[18] = (crc >>> 16) & 0xff;
    chunk[19] = (crc >>> 8) & 0xff;
    chunk[20] = crc & 0xff;
    const insertAt = 8 + 25;
    const output = new Uint8Array(input.length + chunk.length);
    output.set(input.slice(0, insertAt), 0);
    output.set(chunk, insertAt);
    output.set(input.slice(insertAt), insertAt + chunk.length);
    return new Blob([toBlobArrayBuffer(output)], {
        type: "image/png",
    });
}
export async function addDpiMetadata(blob: Blob, format: "jpg" | "png", dpi: number): Promise<Blob> {
    return format === "jpg" ? addJpegDpi(blob, dpi) : addPngDpi(blob, dpi);
}
/** JPEG bytes with a COM (comment) segment of padding added so the file reaches `minBytes`. */
function padJpegToMinBytes(blob: Blob, bytes: Uint8Array, minBytes: number): Blob {
    if (bytes.length >= minBytes || bytes[0] !== 0xff || bytes[1] !== 0xd8)
        return blob;
    const need = minBytes - bytes.length;
    const parts: Uint8Array[] = [bytes.subarray(0, 2)];
    let remaining = need;
    while (remaining > 0) {
        const payload = Math.min(65533 - 2, Math.max(1, remaining - 4));
        const seg = new Uint8Array(4 + payload);
        seg[0] = 0xff;
        seg[1] = 0xfe;
        const len = payload + 2;
        seg[2] = (len >> 8) & 0xff;
        seg[3] = len & 0xff;
        seg.fill(0x20, 4);
        parts.push(seg);
        remaining -= seg.length;
    }
    parts.push(bytes.subarray(2));
    return new Blob(parts.map(toBlobArrayBuffer), { type: "image/jpeg" });
}
/**
 * Encodes the canvas so the file is as sharp as possible but inside the portal's KB limit.
 * Used for exact-pixel admission sizes. Tries JPEG qualities from high to low.
 */
async function encodeWithinKB(canvas: HTMLCanvasElement, spec: { maxKB?: number; minKB?: number; format: "jpg" | "png" | "any" }): Promise<Blob> {
    const flattened = document.createElement("canvas");
    flattened.width = canvas.width;
    flattened.height = canvas.height;
    const context = flattened.getContext("2d");
    if (!context)
        throw new Error("Could not create JPG export canvas.");
    context.fillStyle = "#FFFFFF";
    context.fillRect(0, 0, flattened.width, flattened.height);
    context.drawImage(canvas, 0, 0);
    const toJpeg = (quality: number) => new Promise<Blob | null>((resolve) => flattened.toBlob(resolve, "image/jpeg", quality));
    // Stay a little under the limit: portals count KB as 1000 or 1024 bytes, and DPI metadata is added afterwards.
    const maxBytes = spec.maxKB ? spec.maxKB * 1000 - 1024 : Number.POSITIVE_INFINITY;
    const minBytes = spec.minKB ? spec.minKB * 1024 + 2048 : 0;
    let best: Blob | null = await toJpeg(0.95);
    if (!best)
        throw new Error("Could not encode the image for export.");
    if (best.size > maxBytes) {
        let lo = 0.05;
        let hi = 0.95;
        let fit: Blob | null = null;
        for (let i = 0; i < 9; i += 1) {
            const mid = (lo + hi) / 2;
            const candidate = await toJpeg(mid);
            if (!candidate)
                break;
            if (candidate.size <= maxBytes) {
                fit = candidate;
                lo = mid;
            }
            else {
                hi = mid;
            }
        }
        best = fit ?? (await toJpeg(0.05)) ?? best;
    }
    if (minBytes && best.size < minBytes) {
        const bytes = new Uint8Array(await best.arrayBuffer());
        best = padJpegToMinBytes(best, bytes, minBytes);
    }
    flattened.width = 0;
    flattened.height = 0;
    return best;
}
export async function canvasToBlob(canvas: HTMLCanvasElement, format: "jpg" | "png", sizeLabel?: string): Promise<Blob> {
    const admission = sizeLabel ? parseAdmissionLabel(sizeLabel) : null;
    if (admission && format === "jpg" && (admission.maxKB || admission.minKB)) {
        return encodeWithinKB(canvas, admission);
    }
    const mimeType = format === "jpg" ? "image/jpeg" : "image/png";
    const quality = format === "jpg" ? 0.95 : undefined;
    let exportCanvas = canvas;
    if (format === "jpg") {
        const flattened = document.createElement("canvas");
        flattened.width = canvas.width;
        flattened.height = canvas.height;
        const context = flattened.getContext("2d");
        if (!context) {
            throw new Error("Could not create JPG export canvas.");
        }
        context.fillStyle = "#FFFFFF";
        context.fillRect(0, 0, flattened.width, flattened.height);
        context.drawImage(canvas, 0, 0);
        exportCanvas = flattened;
    }
    const blob = await new Promise<Blob | null>((resolve) => {
        exportCanvas.toBlob(resolve, mimeType, quality);
    });
    if (!blob) {
        throw new Error("Could not encode the image for export.");
    }
    return blob;
}
export function downloadBlob(blob: Blob, filename: string) {
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export type ExportableImage = {
    url: string;
    size?: string;
    bgColor?: string;
    dpi?: number;
    widthPx?: number;
    heightPx?: number;
    [key: string]: unknown;
};
export async function loadImageElement(src: string): Promise<HTMLImageElement> {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.src = src;
    await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Unable to load image for editing."));
    });
    return img;
}
/**
 * Returns a copy of the photo with CSS-style filters (brightness, contrast, ...) baked into its pixels.
 * The original object is returned untouched when no filter is set, so unedited photos export exactly as before.
 */
export async function applyFiltersToExportable<T extends ExportableImage>(image: T, filterCss: string | null | undefined): Promise<T> {
    if (!filterCss)
        return image;
    const img = await loadImageElement(image.url);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height)
        throw new Error("Invalid image dimensions.");
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    try {
        const ctx = canvas.getContext("2d");
        if (!ctx)
            throw new Error("Canvas is not supported by this browser.");
        ctx.filter = filterCss;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, width, height);
        const keepAlpha = image.bgColor === "transparent";
        const url = keepAlpha ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", 0.97);
        return { ...image, url };
    }
    finally {
        canvas.width = 0;
        canvas.height = 0;
        img.onload = null;
        img.onerror = null;
        img.src = "";
    }
}
/**
 * Renders a generated photo at its exact export size (no filters / crop edits).
 * Mirrors what the Recent Generations preview modal exports for an unedited photo.
 */
export async function renderPhotoToExportCanvas(image: ExportableImage) {
    const img = await loadImageElement(image.url);
    const sourceWidth = img.naturalWidth || img.width;
    const sourceHeight = img.naturalHeight || img.height;
    if (!sourceWidth || !sourceHeight)
        throw new Error("Invalid image dimensions.");
    const sourceCanvas = document.createElement("canvas");
    sourceCanvas.width = sourceWidth;
    sourceCanvas.height = sourceHeight;
    const sourceCtx = sourceCanvas.getContext("2d");
    if (!sourceCtx)
        throw new Error("Canvas is not supported by this browser.");
    sourceCtx.imageSmoothingEnabled = true;
    sourceCtx.imageSmoothingQuality = "high";
    sourceCtx.drawImage(img, 0, 0, sourceWidth, sourceHeight);
    img.onload = null;
    img.onerror = null;
    img.src = "";
    const photoSizeLabel = image.size || "35×45 mm";
    const isAdmission = !!parseAdmissionLabel(photoSizeLabel);
    // Admission labels are exact pixels at 300 dpi; the stored dpi belongs to the large master image.
    const dpi = isAdmission ? 300 : Number(image.dpi) || EXPORT_DPI;
    if (isOriginalSizeLabel(photoSizeLabel)) {
        return {
            canvas: sourceCanvas,
            widthPx: sourceCanvas.width,
            heightPx: sourceCanvas.height,
            dpi,
            physical: {
                width: (sourceCanvas.width / dpi) * 25.4,
                height: (sourceCanvas.height / dpi) * 25.4,
                unit: "mm" as const,
            },
        };
    }
    const physical = getExportPhysicalSize(photoSizeLabel, "original");
    const target = { physical, ...physicalToPixels(physical, dpi) };
    const scale = Math.min(target.widthPx / sourceCanvas.width, target.heightPx / sourceCanvas.height);
    const drawWidth = Math.max(1, Math.round(sourceCanvas.width * scale));
    const drawHeight = Math.max(1, Math.round(sourceCanvas.height * scale));
    const drawX = Math.round((target.widthPx - drawWidth) / 2);
    const drawY = Math.max(0, target.heightPx - drawHeight);
    const outputCanvas = document.createElement("canvas");
    outputCanvas.width = target.widthPx;
    outputCanvas.height = target.heightPx;
    const context = outputCanvas.getContext("2d");
    if (!context)
        throw new Error("Could not create exact-size export canvas.");
    const fill = image.bgColor || "#FFFFFF";
    if (fill === "transparent") {
        context.clearRect(0, 0, target.widthPx, target.heightPx);
    }
    else {
        context.fillStyle = /^#[0-9A-F]{6}$/i.test(fill) ? fill : "#FFFFFF";
        context.fillRect(0, 0, target.widthPx, target.heightPx);
    }
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    if (isAdmission && drawWidth < sourceCanvas.width) {
        const shrunk = resizeCanvasSmooth(sourceCanvas, drawWidth, drawHeight);
        context.drawImage(shrunk, 0, 0, drawWidth, drawHeight, drawX, drawY, drawWidth, drawHeight);
        shrunk.width = 0;
        shrunk.height = 0;
        sharpenCanvasDetail(context, target.widthPx, target.heightPx, 0.35);
    }
    else {
        context.drawImage(sourceCanvas, 0, 0, sourceCanvas.width, sourceCanvas.height, drawX, drawY, drawWidth, drawHeight);
    }
    // The output canvas now owns the finished pixels; discard the full-source backing store.
    sourceCanvas.width = 0;
    sourceCanvas.height = 0;
    return {
        canvas: outputCanvas,
        widthPx: target.widthPx,
        heightPx: target.heightPx,
        dpi: target.dpi,
        physical: target.physical,
    };
}
export async function downloadPhotoFormat(image: ExportableImage, format: "jpg" | "png", brand: PreparedOutputBrand | null = null) {
    const exported = await renderPhotoToExportCanvas(image);
    try {
        await applyBrandWatermarkToCanvas(exported.canvas, brand);
        const fmt = resolveExportFormat(format, image.size);
        const rawBlob = await canvasToBlob(exported.canvas, fmt, image.size);
        const finalBlob = await addDpiMetadata(rawBlob, fmt, exported.dpi);
        const sizeToken = image.size
            ?.replace(/[×x]/g, "x")
            .replace(/\s+/g, "")
            .replace(/[^a-zA-Z0-9._-]/g, "") || "photo";
        downloadBlob(finalBlob, `${sizeToken}-${exported.widthPx}x${exported.heightPx}-${exported.dpi}dpi-${Date.now()}.${fmt}`);
    }
    finally {
        exported.canvas.width = 0;
        exported.canvas.height = 0;
    }
}
function drawContain(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, width: number, height: number) {
    const scale = Math.min(width / img.naturalWidth, height / img.naturalHeight);
    const drawWidth = img.naturalWidth * scale;
    const drawHeight = img.naturalHeight * scale;
    ctx.drawImage(img, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight);
}
export async function downloadPhotoPrintSheet(image: ExportableImage, brand: PreparedOutputBrand | null = null) {
    const editedCanvas = await renderPhotoToExportCanvas(image).then((result) => result.canvas);
    let source: HTMLImageElement | null = null;
    let printCanvas: HTMLCanvasElement | null = null;
    try {
        const sourceData = editedCanvas.toDataURL("image/png");
        editedCanvas.width = 0;
        editedCanvas.height = 0;
        source = new Image();
        source.decoding = "async";
        await new Promise<void>((resolve, reject) => {
            source!.onload = () => resolve();
            source!.onerror = () => reject(new Error("Unable to build print sheet."));
            source!.src = sourceData;
        });
        printCanvas = document.createElement("canvas");
        printCanvas.width = 1800;
        printCanvas.height = 1200;
        const ctx = printCanvas.getContext("2d");
        if (!ctx)
            throw new Error("Canvas is not supported by this browser.");
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, printCanvas.width, printCanvas.height);
        const cols = 4;
        const rows = 2;
        const gap = 24;
        const cellWidth = (printCanvas.width - gap * (cols + 1)) / cols;
        const cellHeight = (printCanvas.height - gap * (rows + 1)) / rows;
        for (let row = 0; row < rows; row += 1) {
            for (let col = 0; col < cols; col += 1) {
                const x = gap + col * (cellWidth + gap);
                const y = gap + row * (cellHeight + gap);
                ctx.fillStyle = "#FFFFFF";
                ctx.fillRect(x, y, cellWidth, cellHeight);
                drawContain(ctx, source, x, y, cellWidth, cellHeight);
                ctx.strokeStyle = "#D1D5DB";
                ctx.lineWidth = 2;
                ctx.strokeRect(x, y, cellWidth, cellHeight);
            }
        }
        await applyBrandWatermarkToCanvas(printCanvas, brand);
        const rawBlob = await canvasToBlob(printCanvas, "jpg");
        const finalBlob = await addDpiMetadata(rawBlob, "jpg", 300);
        downloadBlob(finalBlob, `print-sheet-4x6in-1800x1200-300dpi-${Date.now()}.jpg`);
    }
    finally {
        editedCanvas.width = 0;
        editedCanvas.height = 0;
        if (printCanvas) {
            printCanvas.width = 0;
            printCanvas.height = 0;
        }
        if (source) {
            source.onload = null;
            source.onerror = null;
            source.src = "";
        }
    }
}

/** Prepares the data the Print Studio needs (image data URL + physical size in mm). */
export async function buildPrintStudioPayload(image: ExportableImage) {
    const img = await loadImageElement(image.url);
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    try {
        const ctx = canvas.getContext("2d");
        if (!ctx)
            throw new Error("Canvas is not supported by this browser.");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pixelWidth = canvas.width;
        const pixelHeight = canvas.height;
        const dataUrl = canvas.toDataURL("image/png");
        const dpi = Number(image.dpi) || 0;
        const wPx = Number(image.widthPx) || 0;
        const hPx = Number(image.heightPx) || 0;
        let widthMm: number;
        let heightMm: number;
        // The saved size label (e.g. "45×55 mm", "90×55 mm") is the exact document size the user chose,
        // so it wins over the value re-computed from pixels/DPI (which drifts, e.g. 47.5×59.4 mm).
        const labelMatch = typeof image.size === "string"
            ? /(\d+(?:\.\d+)?)\s*[×xX]\s*(\d+(?:\.\d+)?)\s*(mm|inch|in)\b/i.exec(image.size)
            : null;
        if (labelMatch) {
            const factor = labelMatch[3].toLowerCase() === "mm" ? 1 : 25.4;
            widthMm = Math.round(parseFloat(labelMatch[1]) * factor * 10) / 10;
            heightMm = Math.round(parseFloat(labelMatch[2]) * factor * 10) / 10;
        }
        else if (dpi > 0 && wPx > 0 && hPx > 0) {
            widthMm = (wPx / dpi) * 25.4;
            heightMm = (hPx / dpi) * 25.4;
        }
        else {
            widthMm = 100;
            heightMm = (100 * pixelHeight) / Math.max(1, pixelWidth);
        }
        return {
            dataUrl,
            preset: { id: image.side === "dual" ? "ai-dual" : "ai-photo", label: image.side === "dual" ? "Dual" : "Photo", widthMm, heightMm },
        };
    }
    finally {
        canvas.width = 0;
        canvas.height = 0;
        img.onload = null;
        img.onerror = null;
        img.src = "";
    }
}

export async function printSinglePhoto(image: ExportableImage, preExported?: { canvas: HTMLCanvasElement; physical: { width: number; height: number; unit: "mm" | "in" } }) {
    let printRoot: HTMLDivElement | null = null;
    let printStyle: HTMLStyleElement | null = null;
    let cleanupTimer: number | null = null;
    let printStartTimer: number | null = null;
    let cleanedUp = false;
    const cleanupPrintDocument = () => {
        if (cleanedUp)
            return;
        cleanedUp = true;
        if (cleanupTimer !== null) {
            window.clearTimeout(cleanupTimer);
            cleanupTimer = null;
        }
        if (printStartTimer !== null) {
            window.clearTimeout(printStartTimer);
            printStartTimer = null;
        }
        window.removeEventListener("afterprint", cleanupPrintDocument);
        window.removeEventListener("pagehide", cleanupPrintDocument);
        window.removeEventListener("beforeunload", cleanupPrintDocument);
        if (printRoot?.parentNode) {
            const printImage = printRoot.querySelector("img");
            if (printImage)
                printImage.removeAttribute("src");
            printRoot.parentNode.removeChild(printRoot);
        }
        if (printStyle?.parentNode) {
            printStyle.parentNode.removeChild(printStyle);
        }
    };
    try {
        const exported = preExported ?? await renderPhotoToExportCanvas(image);
        const imageData = exported.canvas.toDataURL("image/jpeg", 0.95);
        if (!preExported) {
            exported.canvas.width = 0;
            exported.canvas.height = 0;
        }
        const unit = exported.physical.unit;
        const widthText = `${exported.physical.width}${unit}`;
        const heightText = `${exported.physical.height}${unit}`;
        printStyle = document.createElement("style");
        printStyle.setAttribute("data-sohoz-print-style", "true");
        printStyle.textContent = `
@page {
  size: ${widthText} ${heightText};
  margin: 0;
}

@media screen {
  #__sohoz_print_root {
position: fixed;
inset: 0;
z-index: 2147483647;
display: flex;
align-items: center;
justify-content: center;
padding: 24px;
background: rgba(15, 23, 42, 0.96);
  }

  #__sohoz_print_preview {
width: min(92vw, 520px);
height: min(92vh, 720px);
display: flex;
align-items: center;
justify-content: center;
background: #111827;
border-radius: 16px;
overflow: hidden;
box-shadow: 0 24px 80px rgba(0, 0, 0, 0.45);
  }
}

@media print {
  html,
  body {
margin: 0 !important;
padding: 0 !important;
width: ${widthText} !important;
height: ${heightText} !important;
background: #fff !important;
overflow: hidden !important;
  }

  body > *:not(#__sohoz_print_root) {
display: none !important;
  }

  #__sohoz_print_root {
position: static !important;
display: block !important;
width: ${widthText} !important;
height: ${heightText} !important;
margin: 0 !important;
padding: 0 !important;
background: #fff !important;
overflow: hidden !important;
  }

  #__sohoz_print_preview {
width: ${widthText} !important;
height: ${heightText} !important;
margin: 0 !important;
padding: 0 !important;
background: #fff !important;
overflow: hidden !important;
  }

  #__sohoz_print_image {
display: block !important;
width: ${widthText} !important;
height: ${heightText} !important;
max-width: none !important;
max-height: none !important;
object-fit: fill !important;
margin: 0 !important;
padding: 0 !important;
page-break-inside: avoid !important;
break-inside: avoid !important;
  }
}
`;
        document.head.appendChild(printStyle);
        printRoot = document.createElement("div");
        printRoot.id = "__sohoz_print_root";
        printRoot.setAttribute("aria-hidden", "true");
        const printPreview = document.createElement("div");
        printPreview.id = "__sohoz_print_preview";
        const printImage = document.createElement("img");
        printImage.id = "__sohoz_print_image";
        printImage.src = imageData;
        printImage.alt = "Photo for printing";
        printImage.decoding = "sync";
        printImage.style.width = widthText;
        printImage.style.height = heightText;
        printImage.style.objectFit = "fill";
        printPreview.appendChild(printImage);
        printRoot.appendChild(printPreview);
        document.body.appendChild(printRoot);
        window.addEventListener("afterprint", cleanupPrintDocument, { once: true });
        window.addEventListener("pagehide", cleanupPrintDocument, { once: true });
        window.addEventListener("beforeunload", cleanupPrintDocument, { once: true });
        // Fallback for browsers that do not dispatch afterprint consistently.
        cleanupTimer = window.setTimeout(cleanupPrintDocument, 10 * 60 * 1000);
        const printImageReady = () => {
            if (!printImage.naturalWidth || !printImage.naturalHeight) {
                cleanupPrintDocument();
                return;
            }
            printStartTimer = window.setTimeout(() => {
                printStartTimer = null;
                if (!cleanedUp)
                    window.print();
            }, 50);
        };
        if (printImage.complete) {
            if (!printImage.naturalWidth || !printImage.naturalHeight)
                throw new Error("Unable to prepare the photo for printing.");
            printImageReady();
        }
        else {
            printImage.addEventListener("load", printImageReady, { once: true });
            printImage.addEventListener("error", cleanupPrintDocument, { once: true });
        }
    }
    catch (error) {
        cleanupPrintDocument();
        console.error("Print failed:", error);
        throw error;
    }
    }


/**
 * Creates a standards-compliant, uncompressed ZIP archive in the browser.
 * Keeping this dependency-free avoids introducing another package to the app.
 */
function createStoredZip(files: Array<{ name: string; bytes: Uint8Array }>): Blob {
    const encoder = new TextEncoder();
    const localParts: Uint8Array[] = [];
    const centralParts: Uint8Array[] = [];
    let localOffset = 0;
    const now = new Date();
    const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
    const dosDate = ((Math.max(1980, now.getFullYear()) - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const write16 = (view: DataView, offset: number, value: number) => view.setUint16(offset, value, true);
    const write32 = (view: DataView, offset: number, value: number) => view.setUint32(offset, value >>> 0, true);

    for (const file of files) {
        const nameBytes = encoder.encode(file.name);
        const crc = crc32(file.bytes);
        const localHeader = new Uint8Array(30 + nameBytes.length);
        const localView = new DataView(localHeader.buffer);
        write32(localView, 0, 0x04034b50);
        write16(localView, 4, 20);
        write16(localView, 6, 0x0800); // UTF-8 filenames
        write16(localView, 8, 0); // Stored (no compression)
        write16(localView, 10, dosTime);
        write16(localView, 12, dosDate);
        write32(localView, 14, crc);
        write32(localView, 18, file.bytes.length);
        write32(localView, 22, file.bytes.length);
        write16(localView, 26, nameBytes.length);
        write16(localView, 28, 0);
        localHeader.set(nameBytes, 30);
        localParts.push(localHeader, file.bytes);

        const centralHeader = new Uint8Array(46 + nameBytes.length);
        const centralView = new DataView(centralHeader.buffer);
        write32(centralView, 0, 0x02014b50);
        write16(centralView, 4, 20);
        write16(centralView, 6, 20);
        write16(centralView, 8, 0x0800);
        write16(centralView, 10, 0);
        write16(centralView, 12, dosTime);
        write16(centralView, 14, dosDate);
        write32(centralView, 16, crc);
        write32(centralView, 20, file.bytes.length);
        write32(centralView, 24, file.bytes.length);
        write16(centralView, 28, nameBytes.length);
        write16(centralView, 30, 0);
        write16(centralView, 32, 0);
        write16(centralView, 34, 0);
        write16(centralView, 36, 0);
        write32(centralView, 38, 0);
        write32(centralView, 42, localOffset);
        centralHeader.set(nameBytes, 46);
        centralParts.push(centralHeader);
        localOffset += localHeader.length + file.bytes.length;
    }

    const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
    const end = new Uint8Array(22);
    const endView = new DataView(end.buffer);
    write32(endView, 0, 0x06054b50);
    write16(endView, 4, 0);
    write16(endView, 6, 0);
    write16(endView, 8, files.length);
    write16(endView, 10, files.length);
    write32(endView, 12, centralSize);
    write32(endView, 16, localOffset);
    write16(endView, 20, 0);
    // BlobPart in newer TypeScript requires ArrayBuffer-backed data. Convert each
    // ZIP segment into a fresh ArrayBuffer instead of passing Uint8Array buffers
    // that may be typed as ArrayBufferLike (and could theoretically be shared).
    const blobParts: ArrayBuffer[] = [
        ...localParts.map(toBlobArrayBuffer),
        ...centralParts.map(toBlobArrayBuffer),
        toBlobArrayBuffer(end),
    ];
    return new Blob(blobParts, { type: "application/zip" });
}

function exportFilenameToken(value?: string): string {
    return String(value || "photo")
        .replace(/[×x]/g, "x")
        .replace(/\s+/g, "")
        .replace(/[^a-zA-Z0-9._-]/g, "") || "photo";
}

/** Downloads all selected photos in one ZIP containing full-resolution images. */
export async function downloadPhotosArchive(images: ExportableImage[], format: "jpg" | "png", brand: PreparedOutputBrand | null = null): Promise<void> {
    if (!images.length) throw new Error("Please select at least one photo.");
    const files: Array<{ name: string; bytes: Uint8Array }> = [];
    for (let index = 0; index < images.length; index += 1) {
        const image = images[index];
        const exported = await renderPhotoToExportCanvas(image);
        try {
            await applyBrandWatermarkToCanvas(exported.canvas, brand);
            const fmt = resolveExportFormat(format, image.size);
            const rawBlob = await canvasToBlob(exported.canvas, fmt, image.size);
            const finalBlob = await addDpiMetadata(rawBlob, fmt, exported.dpi);
            const name = `photo-${String(index + 1).padStart(3, "0")}-${exportFilenameToken(image.size)}.${fmt}`;
            files.push({ name, bytes: new Uint8Array(await finalBlob.arrayBuffer()) });
        }
        finally {
            exported.canvas.width = 0;
            exported.canvas.height = 0;
        }
    }
    downloadBlob(createStoredZip(files), `selected-photos-${format}-${Date.now()}.zip`);
}

/** Exports all selected photos into a single multi-page PDF (one photo per page). */
export async function downloadPhotosPdf(images: ExportableImage[], brand: PreparedOutputBrand | null = null): Promise<void> {
    if (!images.length) throw new Error("Please select at least one photo.");
    // jsPDF is large: it is only loaded when a PDF is really created, not with the page.
    const { default: JsPdfClass } = await import("jspdf");
    let pdf: jsPDF | null = null;
    for (let index = 0; index < images.length; index += 1) {
        const exported = await renderPhotoToExportCanvas(images[index]);
        const widthMm = exported.physical.unit === "in" ? exported.physical.width * 25.4 : exported.physical.width;
        const heightMm = exported.physical.unit === "in" ? exported.physical.height * 25.4 : exported.physical.height;
        const orientation = widthMm > heightMm ? "landscape" : "portrait";
        if (!pdf) {
            pdf = new JsPdfClass({ orientation, unit: "mm", format: [widthMm, heightMm], compress: true });
        }
        else {
            pdf.addPage([widthMm, heightMm], orientation);
        }
        try {
            await applyBrandWatermarkToCanvas(exported.canvas, brand);
            const imageData = exported.canvas.toDataURL("image/jpeg", 0.97);
            pdf.addImage(imageData, "JPEG", 0, 0, widthMm, heightMm);
        }
        finally {
            exported.canvas.width = 0;
            exported.canvas.height = 0;
        }
    }
    pdf?.save(`selected-photos-${Date.now()}.pdf`);
}
