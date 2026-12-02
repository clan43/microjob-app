"use client";
import { ManualT as T, useManualEditorText } from "./manualEditorI18n";
import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { createPortal } from "react-dom";
import ReactCrop, { type Crop, type PixelCrop, centerCrop, } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import { Check, Crop as CropIcon, FlipHorizontal2, Minus, Plus, RotateCcw, ScanLine, X, } from "lucide-react";
import { useManualEditor } from "./EditorProvider";
import { useActiveBrand } from "@/app/_components/useActiveBrand";
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
function centerFreeCrop(mediaWidth: number, mediaHeight: number) {
    // Whole photo selected from the start: nothing is dimmed or cut until the person drags a handle.
    return centerCrop({
        unit: "%",
        x: 0,
        y: 0,
        width: 100,
        height: 100,
    }, mediaWidth, mediaHeight);
}
export default function CropEditor() {
  const userBrand = useActiveBrand();
  const brandSite = userBrand.brand?.website.trim().replace(/^https?:\/\//i, "").replace(/\/$/, "") || "";
    const { t } = useManualEditorText();
    const { activePhoto, rotation, flipX, applyCroppedDataUrl, cropAvailable, consumeCrop, cropRequestId, } = useManualEditor();
    const [open, setOpen] = useState(false);
    const [zoom, setZoom] = useState(100);
    const [crop, setCrop] = useState<Crop>();
    const [completedCrop, setCompletedCrop] = useState<PixelCrop | null>(null);
    const [processedSrc, setProcessedSrc] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [editorRotation, setEditorRotation] = useState(rotation);
    const [editorFlipX, setEditorFlipX] = useState(flipX);
    const imgRef = useRef<HTMLImageElement | null>(null);
    const sourceUrlRef = useRef<string | null>(null);
    // Crop is an upload-stage action only. Once consumed, changing the active
    // image because of Background Remove/Object Adjust/etc. never reopens it.
    useEffect(() => {
        if (!activePhoto) {
            setOpen(false);
            setProcessedSrc(null);
            setCrop(undefined);
            setCompletedCrop(null);
            sourceUrlRef.current = null;
            return;
        }
        if (!cropAvailable) {
            setOpen(false);
            sourceUrlRef.current = activePhoto.url;
            return;
        }
        if (sourceUrlRef.current !== activePhoto.url) {
            sourceUrlRef.current = activePhoto.url;
            setOpen(true);
            setZoom(100);
            setEditorRotation(rotation);
            setEditorFlipX(flipX);
            setProcessedSrc(null);
            setCompletedCrop(null);
            setCrop(undefined);
        }
    }, [activePhoto?.url, cropAvailable, flipX, rotation, activePhoto]);
    // "Crop again" from the wizard.
    const lastRequestRef = useRef(cropRequestId);
    useEffect(() => {
        if (cropRequestId === lastRequestRef.current)
            return;
        lastRequestRef.current = cropRequestId;
        if (!activePhoto)
            return;
        sourceUrlRef.current = activePhoto.url;
        setOpen(true);
        setZoom(100);
        setEditorRotation(rotation);
        setEditorFlipX(flipX);
        setProcessedSrc(null);
        setCompletedCrop(null);
        setCrop(undefined);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cropRequestId]);
    // Rebuild the temporary crop source only when the user changes rotate/mirror
    // inside the editor. This does not affect the one-time crop availability.
    useEffect(() => {
        if (!open || !activePhoto) {
            return;
        }
        let cancelled = false;
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            if (cancelled)
                return;
            const canvas = document.createElement("canvas");
            const normalizedRotation = ((editorRotation % 360) + 360) % 360;
            const radians = (editorRotation * Math.PI) / 180;
            const swap = normalizedRotation === 90 || normalizedRotation === 270;
            canvas.width = swap ? img.naturalHeight : img.naturalWidth;
            canvas.height = swap ? img.naturalWidth : img.naturalHeight;
            const ctx = canvas.getContext("2d");
            if (!ctx) {
                setProcessedSrc(null);
                return;
            }
            ctx.save();
            ctx.translate(canvas.width / 2, canvas.height / 2);
            ctx.rotate(radians);
            ctx.scale(editorFlipX ? -1 : 1, 1);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
            ctx.restore();
            setProcessedSrc(canvas.toDataURL("image/png"));
        };
        img.onerror = () => {
            if (!cancelled)
                setProcessedSrc(null);
        };
        img.src = activePhoto.url;
        return () => {
            cancelled = true;
        };
    }, [open, activePhoto?.url, editorRotation, editorFlipX]);
    useEffect(() => {
        if (!open || !imgRef.current)
            return;
        const { width, height } = imgRef.current;
        if (!width || !height)
            return;
        setCrop(centerFreeCrop(width, height));
        setCompletedCrop(null);
    }, [open, processedSrc]);
    const onImageLoad = (event: SyntheticEvent<HTMLImageElement>) => {
        const { width, height } = event.currentTarget;
        setCrop(centerFreeCrop(width, height));
    };
    const closeCrop = () => {
        consumeCrop();
        setOpen(false);
    };
    const handleRotate = () => {
        setEditorRotation((current) => (current + 90) % 360);
    };
    const handleMirror = () => {
        setEditorFlipX((current) => !current);
    };
    const applyCrop = async () => {
        const image = imgRef.current;
        if (!image || !completedCrop)
            return;
        setBusy(true);
        try {
            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d");
            if (!ctx)
                return;
            const scaleX = image.naturalWidth / image.width;
            const scaleY = image.naturalHeight / image.height;
            const cropX = completedCrop.x * scaleX;
            const cropY = completedCrop.y * scaleY;
            const cropWidth = completedCrop.width * scaleX;
            const cropHeight = completedCrop.height * scaleY;
            const outputWidth = Math.max(1, Math.round(cropWidth));
            const outputHeight = Math.max(1, Math.round(cropHeight));
            canvas.width = outputWidth;
            canvas.height = outputHeight;
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(image, cropX, cropY, cropWidth, cropHeight, 0, 0, outputWidth, outputHeight);
            const dataUrl = canvas.toDataURL("image/png");
            await applyCroppedDataUrl(dataUrl, "cropped-photo.png");
            consumeCrop();
            setOpen(false);
        }
        catch (error) {
            console.error("Failed to crop image:", error);
        }
        finally {
            setBusy(false);
        }
    };
    if (!open || !activePhoto) {
        return null;
    }
    // Rendered on <body>: inside the page it sat under the side panels (they are sticky and paint over it).
    if (typeof document === "undefined")
        return null;
    return createPortal(<div className="fixed inset-0 z-[1000] flex flex-col bg-black text-white">
      <style>{`
        .sebalagbe-crop-canvas .ReactCrop__crop-selection {
          border: 2px solid #ffffff !important;
          box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.8), inset 0 0 0 1px rgba(255, 255, 255, 0.18) !important;
          cursor: move;
          touch-action: none;
        }
        .sebalagbe-crop-canvas .ReactCrop__drag-handle {
          display: block !important;
          opacity: 1 !important;
          width: 16px !important;
          height: 16px !important;
          border: 2px solid #ffffff !important;
          border-radius: 3px !important;
          background: #2563eb !important;
          box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.45), 0 2px 7px rgba(0, 0, 0, 0.25) !important;
          touch-action: none;
        }
        .sebalagbe-crop-canvas .ReactCrop__child-wrapper,
        .sebalagbe-crop-canvas .ReactCrop__child-wrapper img {
          user-select: none;
          -webkit-user-select: none;
          -webkit-user-drag: none;
        }
      `}</style>
      <div className="h-[56px] shrink-0 bg-[color:var(--t-bg-3)] text-[color:var(--t-ink)] border-b border-[color:var(--t-line)] flex items-center justify-between">
        <div className="h-full flex items-center">
          <div className="pl-5 pr-4 flex items-center gap-2">
            <div className="h-[30px] w-[30px] rounded-full bg-[color:var(--t-accent)] text-white flex items-center justify-center font-extrabold text-base leading-none"><T>{"X\r\n            "}</T></div>
            <div className="leading-none">
              <div className="text-[16px] font-extrabold tracking-tight text-[color:var(--t-ink)]">{userBrand.on && userBrand.name ? userBrand.name : <T>{"সেবা লাগবে\r\n              "}</T>}</div>
              <div className="text-[11px] uppercase tracking-[0.16em] text-[color:var(--t-ink-3)] mt-[2px]">{userBrand.on && userBrand.name ? brandSite : <T>{"WWW.SEBALAGBE.COM\r\n              "}</T>}</div>
            </div>
          </div>
          <div className="h-7 w-px bg-[color:var(--t-line-2)]"/>
          <div className="ml-3 flex items-center gap-3">
            <div className="h-[34px] w-[34px] rounded-xl bg-[color:var(--t-accent-soft)] text-[color:var(--t-accent)] flex items-center justify-center">
              <CropIcon size={16} strokeWidth={2.3}/>
            </div>
            <div className="flex flex-col">
              <div className="text-[16px] font-extrabold tracking-tight text-[color:var(--t-ink)]"><T>{"Crop &amp; Rotate Image\r\n              "}</T></div>
              <div className="text-[11px] text-[color:var(--t-ink-3)] font-bold"><T>{"Independent photo crop \u2022 canvas fit after crop\r\n              "}</T></div>
            </div>
          </div>
        </div>

        <button type="button" aria-label={t("Close crop editor")} onClick={closeCrop} className="h-[56px] w-[60px] bg-[color:var(--k-D42020)] hover:bg-[#AE1717] text-white flex items-center justify-center transition-colors cursor-pointer">
          <X size={22} strokeWidth={2.2}/>
        </button>
      </div>

      <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden bg-black">
        <div className="flex items-center justify-center origin-center transition-transform duration-75" style={{ transform: `scale(${zoom / 100})` }}>
          {processedSrc ? (<ReactCrop crop={crop} onChange={(_, percentCrop) => setCrop(percentCrop)} onComplete={(value) => setCompletedCrop(value)} className="sebalagbe-crop-canvas max-w-[82vw] max-h-[72vh]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img ref={imgRef} alt={t("Crop preview")} src={processedSrc} onLoad={onImageLoad} className="max-w-[82vw] max-h-[72vh] w-auto h-auto object-contain block"/>
            </ReactCrop>) : (<div className="text-base text-white/60"><T>{"Preparing image\u2026"}</T></div>)}
        </div>
      </div>

      <div className="h-[56px] shrink-0 bg-[color:var(--t-bg-3)] text-[color:var(--t-ink)] border-t border-[color:var(--t-line)] flex items-stretch justify-between">
        <div className="flex items-stretch">
          <button type="button" aria-label={t("Zoom out")} onClick={() => setZoom((value) => clamp(value - 10, 100, 300))} className="w-[55px] bg-[color:var(--t-accent)] text-white flex items-center justify-center hover:bg-[color:var(--t-accent-dark)] transition-colors cursor-pointer">
            <Minus size={17} strokeWidth={2.2}/>
          </button>
          <div className="w-[56px] bg-[color:var(--t-card-2)] flex items-center justify-center text-[14px] font-extrabold border-r border-[color:var(--t-line)] text-[color:var(--t-ink)]">
            {zoom}<T>{"%\r\n          "}</T></div>
          <button type="button" aria-label={t("Zoom in")} onClick={() => setZoom((value) => clamp(value + 10, 100, 300))} className="w-[55px] bg-[color:var(--t-accent)] text-white flex items-center justify-center hover:bg-[color:var(--t-accent-dark)] transition-colors cursor-pointer">
            <Plus size={17} strokeWidth={2.2}/>
          </button>
          <button type="button" aria-label={t("Rotate image")} onClick={handleRotate} className="w-[116px] bg-[color:var(--t-accent)] text-white flex items-center justify-center gap-2 text-[14px] font-extrabold hover:bg-[color:var(--t-accent-dark)] transition-colors cursor-pointer">
            <RotateCcw size={15} strokeWidth={2}/><T>{"Rotate\r\n          "}</T></button>
          <button type="button" aria-label={t("Mirror image")} onClick={handleMirror} className="w-[116px] bg-[color:var(--t-accent)] text-white flex items-center justify-center gap-2 text-[14px] font-extrabold hover:bg-[color:var(--t-accent-dark)] transition-colors cursor-pointer">
            <FlipHorizontal2 size={15} strokeWidth={2}/><T>{"Mirror\r\n          "}</T></button>
        </div>

        <div className="flex items-stretch ml-auto">
          <button type="button" onClick={closeCrop} className="w-[176px] px-4 bg-[color:var(--t-card)] text-[color:var(--t-ink)] flex items-center justify-center gap-2 text-[14px] font-extrabold border-l border-[color:var(--t-line)] hover:bg-[color:var(--t-hover)] transition-colors cursor-pointer">
            <ScanLine size={15} strokeWidth={2} className="text-[color:var(--t-ink-2)]"/><T>{"No Crop Needed\r\n          "}</T></button>
          <button type="button" disabled={busy || !completedCrop} onClick={() => void applyCrop()} className="w-[196px] bg-[color:var(--k-D42020)] hover:bg-[#AE1717] active:scale-[0.98] disabled:opacity-60 text-white flex items-center justify-center gap-2 text-[14px] font-extrabold transition-colors cursor-pointer disabled:cursor-not-allowed">
            <Check size={14} strokeWidth={2.4}/>
            {busy ? <T>{"Cropping…"}</T> : <T>{"Crop"}</T>}
          </button>
        </div>
      </div>
    </div>, document.body);
}
