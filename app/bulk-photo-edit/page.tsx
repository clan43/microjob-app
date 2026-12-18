"use client";
import { BulkT, useBulkPhotoText } from "./components/bulkPhotoI18n";
import { buildImageUploadRequest } from "@/lib/clientUpload";
import { notifyMyFilesSaved } from "@/app/_lib/myFilesNotice";
import useWarmPing from "@/app/ai-editor/_components/useWarmPing";
import { PhotoCropWorkspace } from "../_components/PhotoCropWorkspace";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Sparkles, X } from "lucide-react";
import DashboardNavbar from "../dashboard/_components/DashboardNavbar";
import { getClientSession } from "@/lib/clientAuth";
import SubscriptionLock from "./components/SubscriptionLock";
import BulkPhotoStage from "./components/BulkPhotoStage";
import PhotoUploader from "./components/PhotoUploader";
import BulkOptionsPanel from "./components/BulkOptionsPanel";
import BulkRecentResults from "./components/BulkRecentResults";
import { BULK_RESULT_SAVED_EVENT } from "./components/BulkRecentResults";
import PhotoSetupTour from "./components/PhotoSetupTour";
import { buildUniversalBulkPrompt } from "./components/bulkUniversalPrompt";
import RetentionNotice from "@/app/_components/RetentionNotice";
import { useActiveBrand } from "@/app/_components/useActiveBrand";
import { applyBrandWatermarkToBlob, prepareOutputBranding } from "@/app/_lib/outputBranding";
import GenerationQuotaNotice from "@/app/_components/GenerationQuotaNotice";
import { buildPrintStudioPayload } from "@/app/ai-editor/_components/photoExport";
import { buildBulkPrintSources, downloadPdf, downloadSizedPhoto, downloadZip, findSizeOption, type BulkOutputFormat, type BulkPrintSource, } from "./components/bulkOutput";
import { EMPTY_EXTRAS, type BulkExtras, type PhotoItem, type PhotoOverride, type PhotoProcessingStatus, } from "./components/types";

// The same Print Studio the AI Editor uses. Loaded only when the person opens it.
const AiPrintStudioModal = dynamic(() => import("@/app/ai-editor/_components/AiPrintStudioModal"), { ssr: false, loading: () => null });

// Never show raw server/bot text (it can mention Gemini, Playwright, page URLs...).
// Same wording as the AI Editor page.
const FRIENDLY_AI_ERROR =
    "একটু অপেক্ষা করুন, ছবিটি তৈরি হতে সাধারণের চেয়ে বেশি সময় লাগছে। কিছুক্ষণ পর আবার চেষ্টা করুন।";
function toFriendlyAiError(raw: unknown): string {
    const text = typeof raw === "string" ? raw : raw instanceof Error ? raw.message : "";
    const looksTechnical = !text ||
        text.length > 300 ||
        /gemini|google|playwright|failed to fetch|networkerror|unreadable response|ai service|ai editing failed|\[page:|signInVisible|buttons:|\bsession\b|\bbot\b|https?:\/\//i.test(text);
    return looksTechnical ? FRIENDLY_AI_ERROR : text;
}

const PAGE_STYLES = `
@import url('https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
.page-font.page-font, .page-font.page-font *:not(.font-mono):not(svg):not(svg *) {
  font-family: "Plus Jakarta Sans", "Hind Siliguri", "Noto Sans Bengali", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  font-optical-sizing: auto;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-rendering: optimizeLegibility;
}
.page-font h1, .page-font h2, .page-font h3, .page-font h4 { letter-spacing: -0.01em; }
@keyframes bulkToastIn { from { opacity: 0; transform: translateY(14px) scale(0.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes bulkToastShimmer { 0% { transform: translateX(-100%); } 100% { transform: translateX(260%); } }
.bulk-toast { animation: bulkToastIn 0.45s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
.bulk-toast-shimmer { animation: bulkToastShimmer 1.8s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .bulk-toast, .bulk-toast-shimmer { animation: none; } }
.scroll { scrollbar-width: thin; scrollbar-color: var(--t-accent-light) transparent; }
.scroll::-webkit-scrollbar { width: 12px; }
.scroll::-webkit-scrollbar-track { background: rgba(148,163,184,0.18); border-radius: 999px; margin: 10px 0; }
.scroll::-webkit-scrollbar-thumb { background: linear-gradient(180deg,var(--t-accent-light),var(--t-accent)); border-radius: 999px; border: 3px solid var(--t-bg-3); min-height: 48px; }
.scroll::-webkit-scrollbar-thumb:hover { background: linear-gradient(180deg,#EF4444,var(--t-accent-dark)); }
`;
const MAX_FILE_SIZE = 15 * 1024 * 1024;
const MAX_PHOTOS = 20;
const getDataUrlExtension = (dataUrl: string) => {
    const match = dataUrl.match(/^data:image\/([a-zA-Z0-9.+-]+);base64,/);
    if (!match)
        return "png";
    const raw = match[1].toLowerCase();
    if (raw === "jpeg")
        return "jpg";
    return raw === "webp" ? "webp" : "png";
};
const getBaseName = (fileName: string) => fileName.replace(/\.[^.]+$/, "").replace(/[^\w-]+/g, "-") || "photo";
async function persistBulkResult(image: string, name: string): Promise<void> {
    try {
        let url = image;
        let publicId = "";
        if (image.startsWith("data:")) {
            const uploadRequest = buildImageUploadRequest(image);
            const uploadResponse = await fetch("/api/upload", {
                method: "POST",
                headers: uploadRequest.headers,
                credentials: "include",
                body: uploadRequest.body,
            });
            const upload = await uploadResponse.json().catch(() => null);
            if (!uploadResponse.ok || !upload?.success || !upload?.url)
                return;
            url = upload.url;
            publicId = upload.publicId || "";
        }
        const saveResponse = await fetch("/api/my-files", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({
                name,
                category: "bulk-photo-edit",
                toolName: "Bulk Photo Edit",
                workspace: "creative",
                group: "image",
                url,
                publicId,
            }),
        });
        // Tell the user where the image went, but only once it is really saved.
        if (saveResponse.ok) {
            notifyMyFilesSaved();
            window.dispatchEvent(new Event(BULK_RESULT_SAVED_EVENT));
        }
    }
    catch (error) {
        console.error("Failed to save Bulk Photo Edit result to My Files:", error);
    }
}
type BulkMessageKind = "info" | "success" | "error";
function getMessageKind(message: string): BulkMessageKind {
    const failed = /(\d+)\s+failed/i.exec(message);
    if (failed && Number(failed[1]) > 0)
        return "error";
    if (!failed && /fail|could not|couldn't|unreadable|try again|error|পারা যায়নি/i.test(message))
        return "error";
    if (/successfully|finished|completed/i.test(message))
        return "success";
    return "info";
}
const MESSAGE_THEME: Record<BulkMessageKind, { label: string; badge: string; line: string; glow: string }> = {
    info: { label: "In progress", badge: "from-[color:var(--k-F7D774)] to-[#C9961A] text-[#3B2A00]", line: "via-[color:var(--k-F7D774)]", glow: "color-mix(in srgb, var(--k-F7D774) 35%, transparent)" },
    success: { label: "All done", badge: "from-[#6EE7B7] to-[#059669] text-[#04281D]", line: "via-[#6EE7B7]", glow: "rgba(110,231,183,0.35)" },
    error: { label: "Something went wrong", badge: "from-[#FCA5A5] to-[color:var(--t-accent)] text-white", line: "via-[#FCA5A5]", glow: "rgba(252,165,165,0.35)" },
};
export default function BulkPhotoEditPage() {
    const { t } = useBulkPhotoText();
    const [isAuthenticated, setIsAuthenticated] = useState<boolean>(true);
    const [loading, setLoading] = useState<boolean>(false);
    const [photos, setPhotos] = useState<PhotoItem[]>([]);
    // Tells the image server a visitor is here / has chosen photos, so it can get a Gemini page ready.
    useWarmPing(photos.length > 0);
    const [message, setMessage] = useState<string>("");
    // Good news fades away by itself; progress and problems stay until they change or are closed.
    useEffect(() => {
        if (!message || getMessageKind(message) !== "success")
            return;
        const timer = setTimeout(() => setMessage(""), 7000);
        return () => clearTimeout(timer);
    }, [message]);
    // Output size, extra tool choices and ZIP / PDF / print-sheet state.
    const [extras, setExtras] = useState<BulkExtras>(EMPTY_EXTRAS);
    const [sizeId, setSizeId] = useState<string>("original");
    const [outputFormat, setOutputFormat] = useState<BulkOutputFormat>("jpg");
    const [isExporting, setIsExporting] = useState<boolean>(false);
    const [printSources, setPrintSources] = useState<BulkPrintSource[]>([]);
    // Photos saved in "My Files" (AI Editor, Manual Editor and Bulk Photo Edit results), offered inside the print studio.
    const [myFilePhotos, setMyFilePhotos] = useState<Array<{ key: string; url: string }>>([]);
    // Settings that belong to one photo only (outfit / size). A photo without an entry follows the shared settings.
    const [overrides, setOverrides] = useState<Record<string, PhotoOverride>>({});
    const sizeOption = findSizeOption(sizeId);
    const sizeFor = useCallback((photoId: string): string => findSizeOption(overrides[photoId]?.sizeId ?? sizeId).value, [overrides, sizeId]);
    // Always read the newest per-photo choices, even from a callback that was made a moment earlier (the tour ends with a short delay).
    const overridesRef = useRef<Record<string, PhotoOverride>>(overrides);
    overridesRef.current = overrides;
    const extrasFor = useCallback((photoId: string): BulkExtras => {
        const override = overridesRef.current[photoId];
        const own = override?.outfit;
        const withOutfit = own ? { ...extras, outfitStyle: own.style, outfitColor: own.color } : extras;
        return { ...withOutfit, bgHex: override?.bgHex || "#FFFFFF" };
    }, [extras]);
    const hasOwnSizes = (Object.values(overrides) as PhotoOverride[]).some((item) => item.sizeId && item.sizeId !== sizeId);
    const sizeSummary = hasOwnSizes ? t("Different sizes") : sizeOption.value ? `${t(sizeOption.label)} · ${sizeOption.hint}` : "";
    const changeOverride = useCallback((photoId: string, next: PhotoOverride | null) => {
        setOverrides((current) => {
            if (!next) {
                const { [photoId]: _removed, ...rest } = current;
                return rest;
            }
            return { ...current, [photoId]: next };
        });
    }, []);
    // The step-by-step tour that starts when "Enhance" is pressed.
    const [tourOpen, setTourOpen] = useState<boolean>(false);
    useEffect(() => {
        if (printSources.length === 0 || myFilePhotos.length > 0)
            return;
        let cancelled = false;
        void (async () => {
            try {
                const token = localStorage.getItem("token");
                const response = await fetch("/api/my-files", {
                    method: "GET",
                    headers: token ? { Authorization: `Bearer ${token}` } : {},
                    credentials: "include",
                    cache: "no-store",
                });
                const result = await response.json().catch(() => null);
                if (!response.ok || !result?.success || !Array.isArray(result.data?.files))
                    return;
                const wanted = new Set(["ai-photo-edit", "manually-edited", "bulk-photo-edit"]);
                const seen = new Set<string>();
                const list: Array<{ key: string; url: string }> = [];
                for (const file of result.data.files as Array<{ category?: string; url?: string }>) {
                    const url = typeof file.url === "string" ? file.url : "";
                    if (!url || !wanted.has(String(file.category)) || seen.has(url))
                        continue;
                    seen.add(url);
                    list.push({ key: url, url });
                    if (list.length >= 60)
                        break;
                }
                if (!cancelled)
                    setMyFilePhotos(list);
            }
            catch {
                // The print studio still works without this list.
            }
        })();
        return () => { cancelled = true; };
    }, [printSources.length, myFilePhotos.length]);
    // A photo picked from My Files: start at a passport-like width (45 mm) and keep its own shape.
    const resolveMyFilePhoto = useCallback(async (key: string) => {
        const payload = await buildPrintStudioPayload({ url: key });
        const ratio = payload.preset.widthMm > 0 ? payload.preset.heightMm / payload.preset.widthMm : 1.22;
        return {
            image: payload.dataUrl,
            preset: { id: "my-file-photo", label: "Photo", widthMm: 45, heightMm: Math.round(45 * ratio * 10) / 10 },
        };
    }, []);
    const [isProcessing, setIsProcessing] = useState<boolean>(false);
    const [processedCount, setProcessedCount] = useState<number>(0);
    const [cropSession, setCropSession] = useState<{ file: File; preview: string } | null>(null);
    const cropSessionRef = useRef<{ file: File; preview: string } | null>(null);
    const cropQueueRef = useRef<File[]>([]);
    const cropResultsRef = useRef<File[]>([]);
    const cropWarningRef = useRef<string>("");
    useEffect(() => {
        let mounted = true;
        void getClientSession().then((session) => {
            if (!mounted)
                return;
            if (!session.authenticated) {
                window.location.replace("/login?callbackUrl=%2Fbulk-photo-edit");
                return;
            }
            setIsAuthenticated(true);
            setLoading(false);
        });
        return () => {
            mounted = false;
        };
    }, []);
    const photosRef = useRef<PhotoItem[]>([]);
    const resultsRef = useRef<HTMLElement | null>(null);
    // On phones and small tablets the results sit below the tool panel, so bring them into view when processing starts.
    useEffect(() => {
        if (!isProcessing || typeof window === "undefined")
            return;
        if (window.matchMedia("(min-width: 1280px)").matches)
            return;
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, [isProcessing]);
    useEffect(() => {
        photosRef.current = photos;
    }, [photos]);
    useEffect(() => {
        return () => {
            photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.preview));
            if (cropSessionRef.current?.preview) {
                URL.revokeObjectURL(cropSessionRef.current.preview);
            }
        };
    }, []);
    const commitPhotos = useCallback((files: File[]) => {
        setMessage("");
        const validFiles: File[] = [];
        let skippedInvalid = false;
        let skippedOversize = false;
        for (const file of files) {
            if (!file.type.toLowerCase().startsWith("image/")) {
                skippedInvalid = true;
                continue;
            }
            if (file.size > MAX_FILE_SIZE) {
                skippedOversize = true;
                continue;
            }
            validFiles.push(file);
        }
        let addedCount = 0;
        let hitMaxPhotos = false;
        setPhotos((current) => {
            const remainingSlots = Math.max(0, MAX_PHOTOS - current.length);
            const nextFiles = validFiles.slice(0, remainingSlots);
            addedCount = nextFiles.length;
            hitMaxPhotos = validFiles.length > nextFiles.length;
            const nextItems = nextFiles.map<PhotoItem>((file) => ({
                id: `${file.name}-${file.size}-${file.lastModified}-${crypto.randomUUID()}`,
                file,
                preview: URL.createObjectURL(file),
                status: "pending",
                resultUrl: null,
                error: null,
            }));
            return [...current, ...nextItems];
        });
        if (skippedInvalid || skippedOversize) {
            const reasons = [
                skippedInvalid ? "non-image files were skipped" : "",
                skippedOversize ? "files over 15 MB were skipped" : "",
            ].filter(Boolean);
            setMessage(`${reasons.join(" and ")}.`);
        }
        else if (hitMaxPhotos) {
            setMessage(`Only ${MAX_PHOTOS} photos can be kept in one batch.`);
        }
        else if (addedCount > 0) {
            setMessage("");
        }
    }, []);
    const openCropSession = useCallback((file: File) => {
        const session = { file, preview: URL.createObjectURL(file) };
        cropSessionRef.current = session;
        setCropSession(session);
    }, []);

    // Every upload source (sidebar, drag/drop and phone QR) passes through this crop queue.
    const addPhotos = useCallback((files: File[]) => {
        if (isProcessing) return;
        if (cropSessionRef.current) {
            setMessage("Finish the current crop before adding more photos.");
            return;
        }

        const validFiles: File[] = [];
        let skippedInvalid = false;
        let skippedOversize = false;
        for (const file of files) {
            if (!file.type.toLowerCase().startsWith("image/")) {
                skippedInvalid = true;
                continue;
            }
            if (file.size > MAX_FILE_SIZE) {
                skippedOversize = true;
                continue;
            }
            validFiles.push(file);
        }

        const remainingSlots = Math.max(0, MAX_PHOTOS - photosRef.current.length);
        const filesToCrop = validFiles.slice(0, remainingSlots);
        const hitMaxPhotos = validFiles.length > filesToCrop.length;
        const warnings = [
            skippedInvalid ? "non-image files were skipped" : "",
            skippedOversize ? "files over 15 MB were skipped" : "",
            hitMaxPhotos ? `Only ${MAX_PHOTOS} photos can be kept in one batch` : "",
        ].filter(Boolean);
        cropWarningRef.current = warnings.length ? `${warnings.join(" and ")}.` : "";
        setMessage("");

        if (filesToCrop.length === 0) {
            setMessage(cropWarningRef.current || `Only ${MAX_PHOTOS} photos can be kept in one batch.`);
            cropWarningRef.current = "";
            return;
        }

        cropQueueRef.current = filesToCrop.slice(1);
        cropResultsRef.current = [];
        openCropSession(filesToCrop[0]);
    }, [isProcessing, openCropSession]);

    const finishCurrentCrop = useCallback((result: File | null) => {
        const current = cropSessionRef.current;
        if (!current) return;
        if (result) cropResultsRef.current.push(result);
        URL.revokeObjectURL(current.preview);
        cropSessionRef.current = null;

        const nextFile = cropQueueRef.current.shift();
        if (nextFile) {
            openCropSession(nextFile);
            return;
        }

        setCropSession(null);
        const completedFiles = cropResultsRef.current.slice();
        cropResultsRef.current = [];
        const warning = cropWarningRef.current;
        cropWarningRef.current = "";
        if (completedFiles.length) commitPhotos(completedFiles);
        if (warning) setMessage(warning);
    }, [commitPhotos, openCropSession]);

    const handleBulkCropApplied = useCallback((blob: Blob) => {
        const current = cropSessionRef.current;
        if (!current) return;
        const baseName = current.file.name.replace(/\.[^.]+$/, "") || "photo";
        const croppedFile = new File([blob], `${baseName}-cropped.jpg`, {
            type: blob.type || "image/jpeg",
            lastModified: Date.now(),
        });
        finishCurrentCrop(croppedFile);
    }, [finishCurrentCrop]);

    const handleBulkUseOriginal = useCallback((file: File) => {
        finishCurrentCrop(file);
    }, [finishCurrentCrop]);

    const cancelCropBatch = useCallback(() => {
        const current = cropSessionRef.current;
        if (current?.preview) URL.revokeObjectURL(current.preview);
        cropSessionRef.current = null;
        cropQueueRef.current = [];
        cropResultsRef.current = [];
        cropWarningRef.current = "";
        setCropSession(null);
        setMessage("Photo crop cancelled. No new photos were added.");
    }, []);

    const removePhoto = useCallback((id: string) => {
        if (isProcessing)
            return;
        setPhotos((current) => {
            const target = current.find((photo) => photo.id === id);
            if (target)
                URL.revokeObjectURL(target.preview);
            return current.filter((photo) => photo.id !== id);
        });
        setOverrides((current) => {
            if (!(id in current))
                return current;
            const { [id]: _removed, ...rest } = current;
            return rest;
        });
        setMessage("");
    }, [isProcessing]);
    const clearPhotos = useCallback(() => {
        if (isProcessing)
            return;
        setPhotos((current) => {
            current.forEach((photo) => URL.revokeObjectURL(photo.preview));
            return [];
        });
        setOverrides({});
        setProcessedCount(0);
        setMessage("");
    }, [isProcessing]);
    const updatePhoto = useCallback((id: string, patch: Partial<Pick<PhotoItem, "status" | "resultUrl" | "error">>) => {
        setPhotos((current) => current.map((photo) => photo.id === id ? { ...photo, ...patch } : photo));
    }, []);
    const runEnhance = useCallback(async () => {
        if (isProcessing)
            return;
        if (photos.length < 2) {
            setMessage("Bulk editing requires at least 2 photos.");
            return;
        }
        setIsProcessing(true);
        setProcessedCount(0);
        setMessage(`Starting AI bulk editing for ${photos.length} photos. Each photo is processed separately to preserve its own identity and details.`);
        setPhotos((current) => current.map((photo) => ({
            ...photo,
            status: "pending" as PhotoProcessingStatus,
            resultUrl: null,
            error: null,
        })));
        let successCount = 0;
        let failedCount = 0;
        let subscriptionBlocked = false;
        for (let index = 0; index < photos.length; index += 1) {
            const photo = photos[index];
            const prompt = buildUniversalBulkPrompt(extrasFor(photo.id));
            updatePhoto(photo.id, {
                status: "processing",
                resultUrl: null,
                error: null,
            });
            try {
                const formData = new FormData();
                formData.append("image", photo.file);
                formData.append("prompt", prompt);
                const response = await fetch("/api/image-generate", {
                    method: "POST",
                    headers: { "x-seba-feature": "bulk_photo_edit" },
                    body: formData,
                });
                const raw = await response.text();
                window.dispatchEvent(new Event("sohozkaj:generation-finished"));
                let data: {
                    success?: boolean;
                    image?: string;
                    error?: string;
                    code?: string;
                } = {};
                try {
                    data = JSON.parse(raw);
                }
                catch {
                    throw new Error(`AI service returned an unreadable response (${response.status}).`);
                }
                if (!response.ok || !data.success || !data.image) {
                    if (response.status === 403 && data.code === "SUBSCRIPTION_REQUIRED") {
                        subscriptionBlocked = true;
                        window.dispatchEvent(new Event("sohozkaj:subscription-required"));
                    }
                    throw new Error(toFriendlyAiError(data.error));
                }
                updatePhoto(photo.id, {
                    status: "success",
                    resultUrl: data.image,
                    error: null,
                });
                void persistBulkResult(data.image, `${getBaseName(photo.file.name)}-ai-edited`);
                successCount += 1;
            }
            catch (error) {
                const errorMessage = toFriendlyAiError(error);
                updatePhoto(photo.id, {
                    status: "error",
                    resultUrl: null,
                    error: errorMessage,
                });
                failedCount += 1;
                if (subscriptionBlocked) {
                    break;
                }
            }
            finally {
                setProcessedCount(index + 1);
            }
        }
        setIsProcessing(false);
        if (subscriptionBlocked) {
            const subscriptionMessage = "An active subscription is required to use this feature.";
            setPhotos((current) => current.map((photo) => photo.status === "pending"
                ? { ...photo, status: "error", resultUrl: null, error: subscriptionMessage }
                : photo));
            setMessage(subscriptionMessage);
            return;
        }
        if (failedCount === 0) {
            setMessage(`Completed successfully: ${successCount}/${photos.length} photos were AI edited.`);
        }
        else {
            setMessage(`Bulk editing finished: ${successCount} completed and ${failedCount} failed. You can run the batch again after checking the failed photos.`);
        }
    }, [
        isProcessing,
        photos,
        updatePhoto,
        extrasFor,
    ]);
    // Pressing "Enhance" first walks through the photos one by one (clothes, colour, size), then edits them.
    const startEnhance = useCallback(() => {
        if (isProcessing)
            return;
        if (photos.length < 2) {
            setMessage("Bulk editing requires at least 2 photos.");
            return;
        }
        setMessage("");
        setTourOpen(true);
    }, [isProcessing, photos.length]);
    const finishTour = useCallback(() => {
        setTourOpen(false);
        void runEnhance();
    }, [runEnhance]);
    const activeBrand = useActiveBrand();
    const downloadResult = useCallback(async (photo: PhotoItem) => {
        if (!photo.resultUrl)
            return;
        // A size was chosen: crop to it and export exact pixels (same code as the AI Editor).
        const ownSize = sizeFor(photo.id);
        if (ownSize) {
            try {
                await downloadSizedPhoto(photo.resultUrl, ownSize, outputFormat, getBaseName(photo.file.name), await prepareOutputBranding(activeBrand));
            }
            catch (error) {
                setMessage(error instanceof Error ? error.message : "The photo could not be downloaded. Please try again.");
            }
            return;
        }
        const extension = getDataUrlExtension(photo.resultUrl);
        const anchor = document.createElement("a");
        let objectHref = "";
        anchor.href = photo.resultUrl;
        // Branding Unlock: stamp the user's brand on the plain download too (falls back to the original on any problem).
        if (activeBrand.on) {
            try {
                const brand = await prepareOutputBranding(activeBrand);
                if (brand) {
                    const source = await (await fetch(photo.resultUrl)).blob();
                    const stamped = await applyBrandWatermarkToBlob(source, brand, extension === "png" ? "image/png" : "image/jpeg");
                    objectHref = URL.createObjectURL(stamped);
                    anchor.href = objectHref;
                }
            }
            catch { /* keep the original download */ }
        }
        anchor.download = `${getBaseName(photo.file.name)}-ai-edited.${extension}`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        if (objectHref) setTimeout(() => URL.revokeObjectURL(objectHref), 2000);
    }, [sizeFor, outputFormat, activeBrand]);
    const getReadyResults = useCallback(() => photosRef.current.filter((photo) => photo.status === "success" && photo.resultUrl), []);
    // One ZIP instead of many separate downloads (browsers often block those).
    const downloadAllResults = useCallback(async () => {
        const ready = getReadyResults();
        if (ready.length === 0 || isExporting)
            return;
        setIsExporting(true);
        setMessage("");
        try {
            await downloadZip(ready.map((photo) => ({ url: photo.resultUrl as string, sizeValue: sizeFor(photo.id) })), outputFormat, await prepareOutputBranding(activeBrand));
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : "The ZIP could not be created. Please try again.");
        }
        finally {
            setIsExporting(false);
        }
    }, [getReadyResults, isExporting, sizeFor, outputFormat, activeBrand]);
    const downloadPdfResults = useCallback(async () => {
        const ready = getReadyResults();
        if (ready.length === 0 || isExporting)
            return;
        setIsExporting(true);
        setMessage("");
        try {
            await downloadPdf(ready.map((photo) => ({ url: photo.resultUrl as string, sizeValue: sizeFor(photo.id) })), await prepareOutputBranding(activeBrand));
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : "The PDF could not be created. Please try again.");
        }
        finally {
            setIsExporting(false);
        }
    }, [getReadyResults, isExporting, sizeFor, activeBrand]);
    // Opens the AI Editor's Print Studio with every finished photo placed on the sheets.
    const openPrintSheet = useCallback(async () => {
        const ready = getReadyResults();
        if (ready.length === 0 || isExporting)
            return;
        setIsExporting(true);
        setMessage("");
        try {
            const sources = await buildBulkPrintSources(ready.map((photo) => ({ key: photo.id, url: photo.resultUrl as string, sizeValue: sizeFor(photo.id) })));
            setPrintSources(sources);
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : "The print sheet could not be prepared. Please try again.");
        }
        finally {
            setIsExporting(false);
        }
    }, [getReadyResults, isExporting, sizeFor]);
    // Prints photos picked from "Recent results" (already saved, so they keep their own shape).
    const printRecentResults = useCallback(async (urls: string[]) => {
        const sources: BulkPrintSource[] = [];
        for (const url of urls) {
            const payload = await buildPrintStudioPayload({ url });
            const ratio = payload.preset.widthMm > 0 ? payload.preset.heightMm / payload.preset.widthMm : 1.22;
            sources.push({
                image: payload.dataUrl,
                sourceKey: url,
                preset: { id: "my-file-photo", label: "Photo", widthMm: 45, heightMm: Math.round(45 * ratio * 10) / 10 },
            });
        }
        if (sources.length)
            setPrintSources(sources);
    }, []);
    const retryFailedPhoto = useCallback(async (photoId: string) => {
        if (isProcessing)
            return;
        const photo = photos.find((item) => item.id === photoId);
        if (!photo)
            return;
        const prompt = buildUniversalBulkPrompt(extrasFor(photo.id));
        setIsProcessing(true);
        setMessage(`Retrying ${photo.file.name}...`);
        updatePhoto(photo.id, { status: "processing", error: null });
        try {
            const formData = new FormData();
            formData.append("image", photo.file);
            formData.append("prompt", prompt);
            const response = await fetch("/api/image-generate", {
                method: "POST",
                headers: { "x-seba-feature": "bulk_photo_edit" },
                body: formData,
            });
            const raw = await response.text();
                window.dispatchEvent(new Event("sohozkaj:generation-finished"));
            let data: {
                success?: boolean;
                image?: string;
                error?: string;
                code?: string;
            } = {};
            try {
                data = JSON.parse(raw);
            }
            catch {
                throw new Error(`AI service returned an unreadable response (${response.status}).`);
            }
            if (!response.ok || !data.success || !data.image) {
                if (response.status === 403 && data.code === "SUBSCRIPTION_REQUIRED") {
                    window.dispatchEvent(new Event("sohozkaj:subscription-required"));
                }
                throw new Error(toFriendlyAiError(data.error));
            }
            updatePhoto(photo.id, {
                status: "success",
                resultUrl: data.image,
                error: null,
            });
            void persistBulkResult(data.image, `${getBaseName(photo.file.name)}-ai-edited`);
            setMessage(`${photo.file.name} was edited successfully.`);
        }
        catch (error) {
            const errorMessage = toFriendlyAiError(error);
            updatePhoto(photo.id, {
                status: "error",
                resultUrl: null,
                error: errorMessage,
            });
            setMessage(`Retry failed for ${photo.file.name}: ${errorMessage}`);
        }
        finally {
            setIsProcessing(false);
        }
    }, [isProcessing, photos, updatePhoto, extrasFor]);
    if (!isAuthenticated) {
        return (
          <div className="page-font flex min-h-screen items-center justify-center bg-gradient-to-b from-[color:var(--t-bg)] to-[color:var(--t-bg-2)] text-[color:var(--t-ink)]">
            <style>{PAGE_STYLES}</style>
            <main className="flex items-center justify-center px-4">
              <div role="status" aria-live="polite" className="flex items-center gap-3 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] px-5 py-4 text-base font-medium text-[color:var(--t-ink-2)] shadow-sm">
                <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-[color:var(--t-accent)] border-t-transparent" />
                <BulkT>{"Verifying your login..."}</BulkT>
              </div>
            </main>
          </div>
        );
    }
    return (<div
      className="page-font flex min-h-screen select-none flex-col bg-gradient-to-b from-[color:var(--t-bg)] to-[color:var(--t-bg-2)] text-[color:var(--t-ink)] "
      aria-hidden={Boolean(cropSession)}
      style={{ display: cropSession ? "none" : undefined }}
    >
      <style>{PAGE_STYLES}</style>
      <DashboardNavbar />
      <SubscriptionLock />

      <div className="flex flex-1 flex-col gap-3 p-2 sm:p-4 xl:px-4 xl:py-3">
        {/* উপরের অংশ: বড় স্ক্রিনে পুরো পেজ (নেভবার বাদে) জুড়ে থাকে; "সাম্প্রতিক তৈরি ছবি" এর নিচে নামানো */}
        <section className="flex flex-col gap-3 xl:h-[calc(100dvh-5.5rem)] xl:min-h-[560px]">
        <div className="flex shrink-0 flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center">
          <RetentionNotice variant="compact" className="min-w-0 flex-1" />
          <GenerationQuotaNotice />
        </div>

        <div className="flex flex-col gap-4 lg:flex-row lg:flex-wrap xl:min-h-0 xl:flex-1 xl:flex-nowrap">
          <PhotoUploader photos={photos} onAddPhotos={addPhotos} onRemovePhoto={removePhoto} onClearPhotos={clearPhotos} disabled={isProcessing} maxPhotos={MAX_PHOTOS}/>

          <main ref={resultsRef} className="relative order-3 flex min-h-[420px] min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-[color:var(--t-bg-3)] shadow-sm lg:w-full lg:flex-none xl:order-2 xl:w-auto xl:min-h-0 xl:flex-1 scroll-mt-16">
            <BulkPhotoStage photos={photos} onAddPhotos={addPhotos} onDownloadResult={downloadResult} onDownloadAll={downloadAllResults} onDownloadPdf={downloadPdfResults} onPrintSheet={openPrintSheet} isExporting={isExporting} sizeSummary={sizeSummary} onRetryPhoto={retryFailedPhoto} isProcessing={isProcessing} processedCount={processedCount}/>

            {message && (() => {
                const kind = getMessageKind(message);
                const theme = MESSAGE_THEME[kind];
                const Icon = kind === "success" ? CheckCircle2 : kind === "error" ? AlertCircle : Sparkles;
                return (<div className="pointer-events-none absolute inset-x-3 bottom-4 z-[60] flex justify-center">
                <div key={message} role="status" aria-live="polite" className="bulk-toast pointer-events-auto relative z-[60] flex w-full max-w-2xl items-center gap-3 overflow-hidden rounded-2xl border border-[color:var(--k-E7C56B)]/35 bg-gradient-to-br from-[color:var(--k-2B2113)]/95 via-[color:var(--t-ink)]/95 to-[color:var(--k-2B2113)]/95 py-3 pl-3.5 pr-3 text-[color:var(--t-card)] backdrop-blur-md" style={{ boxShadow: `0 18px 40px -14px color-mix(in srgb, var(--k-2B2113) 65%, transparent), 0 0 0 1px rgba(255,255,255,0.04) inset, 0 0 28px -8px ${theme.glow}` }}>
                  <span aria-hidden="true" className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent"/>
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-b shadow-md ${theme.badge}`}><Icon size={19} strokeWidth={2.4}/></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[color:var(--k-E7C56B)]"><BulkT>{theme.label}</BulkT></p>
                    <p className="mt-0.5 text-[13.5px] font-medium leading-[1.55] text-[color:var(--t-card)]/95"><BulkT>{message}</BulkT></p>
                  </div>
                  <button type="button" onClick={() => setMessage("")} aria-label="Close" className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[color:var(--t-card)]/70 transition hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--k-E7C56B)]/60">
                    <X size={14}/>
                  </button>
                  {kind === "info" && (<span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden bg-white/10"><span className={`bulk-toast-shimmer block h-full w-1/3 bg-gradient-to-r from-transparent to-transparent ${theme.line}`}/></span>)}
                </div>
              </div>);
              })()}
          </main>

          <BulkOptionsPanel photosCount={photos.length} onEnhance={startEnhance} isProcessing={isProcessing} processedCount={processedCount} extras={extras} onExtrasChange={setExtras} sizeId={sizeId} onSizeChange={setSizeId} outputFormat={outputFormat} onOutputFormatChange={setOutputFormat}/>
        </div>
        </section>

        <BulkRecentResults onPrint={printRecentResults} onNotify={setMessage}/>
      </div>
      {tourOpen && (<PhotoSetupTour photos={photos} overrides={overrides} onOverrideChange={changeOverride} onFinish={finishTour} onCancel={() => setTourOpen(false)}/>)}
      {printSources.length > 0 && (<AiPrintStudioModal open image={printSources[0]?.image ?? null} preset={printSources[0]?.preset ?? null} images={printSources} recentImages={myFilePhotos} onResolveRecent={resolveMyFilePhoto} onClose={() => setPrintSources([])}/>)}
      {cropSession && (
        <PhotoCropWorkspace
          key={cropSession.preview}
          imageSrc={cropSession.preview}
          originalFile={cropSession.file}
          onCancel={cancelCropBatch}
          onApply={handleBulkCropApplied}
          onUseOriginal={handleBulkUseOriginal}
          translate={t}
        />
      )}
    </div>);
}
