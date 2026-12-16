"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { Loader2, X } from "lucide-react";

export type BannerCropLayout = "image-half" | "image-full";

type LayoutSpec = {
  id: BannerCropLayout;
  bn: string;
  en: string;
  sizeBn: string;
  sizeEn: string;
  ratio: number;
  outW: number;
  recommendedW: number;
};

const LAYOUTS: LayoutSpec[] = [
  { id: "image-half", bn: "ডান পাশে ছবি", en: "Image on the right", sizeBn: "১০০০ × ৪৪০ px", sizeEn: "1000 × 440 px", ratio: 1000 / 440, outW: 2000, recommendedW: 1000 },
  { id: "image-full", bn: "পুরো প্রস্থের ব্যানার", en: "Full-width banner", sizeBn: "১৮০০ × ৩৪০ px", sizeEn: "1800 × 340 px", ratio: 1800 / 340, outW: 2400, recommendedW: 1800 },
];

const MAX_OUTPUT_BYTES = 3.8 * 1024 * 1024;

type Props = {
  file: File;
  initialLayout: BannerCropLayout;
  isBn: boolean;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (cropped: File, layout: BannerCropLayout) => void;
};

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality));
}

/**
 * Lets the user position and zoom any picture inside a fixed banner frame.
 * The result is always a JPEG with exactly the banner's shape, so the dashboard can never be stretched.
 */
export default function BannerImageCropper({ file, initialLayout, isBn, busy, onCancel, onConfirm }: Props) {
  const [layoutId, setLayoutId] = useState<BannerCropLayout>(initialLayout);
  const layout = LAYOUTS.find((item) => item.id === layoutId) ?? LAYOUTS[0];

  const [imgUrl, setImgUrl] = useState("");
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [frameW, setFrameW] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState({ x: 0.5, y: 0.5 });
  const [working, setWorking] = useState(false);
  const [mounted, setMounted] = useState(false);

  const frameRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ id: number; x: number; y: number } | null>(null);

  useEffect(() => setMounted(true), []);

  /* load the chosen file */
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setImgUrl(url);
    setImgEl(null);
    setLoadError(false);
    const img = new Image();
    img.onload = () => setImgEl(img);
    img.onerror = () => setLoadError(true);
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  /* lock page scroll + Esc to close */
  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [busy, onCancel]);

  /* measure the crop frame */
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const measure = () => setFrameW(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [mounted, imgEl]);

  const frameH = frameW / layout.ratio;
  const nw = imgEl?.naturalWidth ?? 0;
  const nh = imgEl?.naturalHeight ?? 0;
  const baseScale = nw && nh && frameW ? Math.max(frameW / nw, frameH / nh) : 1;
  const scale = baseScale * zoom;

  const clampCenter = useCallback(
    (cx: number, cy: number, sc: number) => {
      if (!nw || !nh || !frameW) return { x: 0.5, y: 0.5 };
      const halfX = frameW / 2 / (nw * sc);
      const halfY = frameH / 2 / (nh * sc);
      return {
        x: Math.min(Math.max(cx, halfX), 1 - halfX),
        y: Math.min(Math.max(cy, halfY), 1 - halfY),
      };
    },
    [nw, nh, frameW, frameH],
  );

  const safe = clampCenter(center.x, center.y, scale);
  const left = frameW / 2 - safe.x * nw * scale;
  const top = frameH / 2 - safe.y * nh * scale;

  /* the part of the original picture that ends up inside the frame (in real pixels) */
  const sourceCropW = scale ? frameW / scale : 0;
  const tooSmall = sourceCropW > 0 && sourceCropW < layout.recommendedW * 0.7;

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!imgEl) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId || !nw || !nh) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    dragRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    setCenter(clampCenter(safe.x - dx / (nw * scale), safe.y - dy / (nh * scale), scale));
  };
  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.id === event.pointerId) dragRef.current = null;
  };

  const changeZoom = (next: number) => {
    const value = Math.min(Math.max(next, 1), 4);
    setZoom(value);
    setCenter(clampCenter(safe.x, safe.y, baseScale * value));
  };

  const changeLayout = (id: BannerCropLayout) => {
    setLayoutId(id);
    setZoom(1);
    setCenter({ x: 0.5, y: 0.5 });
  };

  const confirm = async () => {
    if (!imgEl || !frameW || working || busy) return;
    setWorking(true);
    try {
      const outW = layout.outW;
      const outH = Math.round(outW / layout.ratio);
      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no canvas");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, outW, outH);
      ctx.imageSmoothingQuality = "high";
      const sx = -left / scale;
      const sy = -top / scale;
      ctx.drawImage(imgEl, sx, sy, frameW / scale, frameH / scale, 0, 0, outW, outH);

      let quality = 0.92;
      let blob = await canvasToBlob(canvas, quality);
      while (blob && blob.size > MAX_OUTPUT_BYTES && quality > 0.5) {
        quality -= 0.1;
        blob = await canvasToBlob(canvas, quality);
      }
      if (!blob) throw new Error("no blob");
      onConfirm(new File([blob], "dashboard-banner.jpg", { type: "image/jpeg" }), layoutId);
    } catch {
      setLoadError(true);
    } finally {
      setWorking(false);
    }
  };

  if (!mounted) return null;

  const outputHint = isBn
    ? `ক্রপ করা ছবি ${layout.sizeBn}-এর অনুপাতে সেভ হবে।`
    : `The cropped picture is saved in the ${layout.sizeEn} shape.`;

  return createPortal(
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 p-3"
      role="dialog"
      aria-modal="true"
      aria-label={isBn ? "ব্যানার ছবি ক্রপ করুন" : "Crop banner image"}
    >
      <div className="flex max-h-[96vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-neutral-200 px-4 py-3">
          <div className="min-w-0">
            <h3 className="text-[15px] font-extrabold text-neutral-900">
              {isBn ? "ছবিটি ব্যানারের মাপে সাজিয়ে নিন" : "Fit your picture to the banner"}
            </h3>
            <p className="mt-0.5 text-[12.5px] leading-5 text-neutral-600">
              {isBn
                ? "ছবির সাইজ যাই হোক, নিচের ফ্রেমের ভেতরে ছবি টেনে সরান ও জুম করুন। ফ্রেমের ভেতরের অংশটুকুই ড্যাশবোর্ডে দেখাবে। ছবিটা ওই সাইজে কাটলে ড্যাশবোর্ড আর বিগড়াবে না।"
                : "Whatever the picture's size, drag it inside the frame and zoom. Only the part inside the frame shows on your dashboard, so it can never stretch the layout."}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy || working}
            aria-label={isBn ? "বন্ধ করুন" : "Close"}
            className="shrink-0 rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <div className="mb-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label={isBn ? "ব্যানারের ধরন" : "Banner layout"}>
            {LAYOUTS.map((item) => {
              const selected = item.id === layoutId;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => changeLayout(item.id)}
                  className={`rounded-xl border px-3 py-2 text-left transition ${selected ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-200" : "border-neutral-200 bg-white hover:border-neutral-400"}`}
                >
                  <span className="block text-[13px] font-extrabold text-neutral-900">{isBn ? item.bn : item.en}</span>
                  <span className="block text-[12px] font-semibold text-neutral-600">
                    {isBn ? "সঠিক সাইজ: " : "Best size: "}
                    {isBn ? item.sizeBn : item.sizeEn}
                  </span>
                </button>
              );
            })}
          </div>

          {loadError ? (
            <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-[13px] font-semibold text-red-700">
              {isBn ? "ছবিটি খোলা যায়নি। অন্য একটি PNG, JPG বা WEBP ছবি চেষ্টা করুন।" : "This picture could not be opened. Try another PNG, JPG or WEBP image."}
            </p>
          ) : !imgEl ? (
            <div className="flex h-40 items-center justify-center text-neutral-500">
              <Loader2 size={22} className="animate-spin" />
            </div>
          ) : (
            <>
              <div
                ref={frameRef}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onWheel={(event) => changeZoom(zoom - event.deltaY * 0.0015)}
                className="relative w-full cursor-grab touch-none select-none overflow-hidden rounded-lg border-2 border-indigo-500 bg-neutral-200 active:cursor-grabbing"
                style={{ aspectRatio: String(layout.ratio) }}
              >
                {frameW > 0 ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imgUrl}
                    alt=""
                    draggable={false}
                    className="pointer-events-none absolute max-w-none"
                    style={{ width: nw * scale, height: nh * scale, left, top }}
                  />
                ) : null}
              </div>

              <div className="mt-3 flex items-center gap-3">
                <span className="text-[12.5px] font-bold text-neutral-700">{isBn ? "জুম" : "Zoom"}</span>
                <button type="button" onClick={() => changeZoom(zoom - 0.25)} className="h-8 w-8 rounded-lg border border-neutral-300 text-[16px] font-bold hover:bg-neutral-100" aria-label={isBn ? "ছোট করুন" : "Zoom out"}>
                  −
                </button>
                <input
                  type="range"
                  min={1}
                  max={4}
                  step={0.01}
                  value={zoom}
                  onChange={(event) => changeZoom(Number(event.target.value))}
                  className="min-w-0 flex-1"
                  aria-label={isBn ? "জুম" : "Zoom"}
                />
                <button type="button" onClick={() => changeZoom(zoom + 0.25)} className="h-8 w-8 rounded-lg border border-neutral-300 text-[16px] font-bold hover:bg-neutral-100" aria-label={isBn ? "বড় করুন" : "Zoom in"}>
                  +
                </button>
              </div>

              <p className="mt-2 text-[12px] leading-5 text-neutral-600">
                {isBn ? "ছবির যে অংশ রাখতে চান সেটা ফ্রেমের ভেতরে টেনে আনুন। " : "Drag the part you want to keep into the frame. "}
                {outputHint}
              </p>
              {tooSmall ? (
                <p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-[12.5px] font-semibold leading-5 text-[#6B4515]">
                  {isBn
                    ? `এই অংশটা ছোট হওয়ায় ড্যাশবোর্ডে ছবি একটু ঝাপসা দেখাতে পারে। জুম কমান, অথবা ${layout.sizeBn} বা তার বড় ছবি ব্যবহার করুন।`
                    : `This part is small, so it may look a little blurry on the dashboard. Zoom out, or use a picture of ${layout.sizeEn} or larger.`}
                </p>
              ) : null}
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-neutral-200 px-4 py-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy || working}
            className="min-h-10 rounded-xl border border-neutral-300 px-4 py-2 text-[13px] font-bold text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
          >
            {isBn ? "বাতিল" : "Cancel"}
          </button>
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={!imgEl || loadError || busy || working}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-neutral-900 px-5 py-2 text-[13px] font-extrabold text-white hover:bg-neutral-700 disabled:opacity-50"
          >
            {busy || working ? <Loader2 size={15} className="animate-spin" /> : null}
            {busy || working ? (isBn ? "আপলোড হচ্ছে..." : "Uploading...") : isBn ? "ক্রপ করে আপলোড করুন" : "Crop & upload"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
