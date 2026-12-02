"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { BulkT, useBulkPhotoText } from "./bulkPhotoI18n";
import PhotoSettingsWizard from "./PhotoSettingsWizard";
import { blockImageMenu } from "@/app/_lib/imageProtect";
import type { PhotoItem, PhotoOverride } from "./types";

interface PhotoSetupTourProps {
    photos: PhotoItem[];
    overrides: Record<string, PhotoOverride>;
    onOverrideChange: (photoId: string, next: PhotoOverride | null) => void;
    /** Every photo is done: start the AI editing. */
    onFinish: () => void;
    /** The person closed the tour: nothing is edited. */
    onCancel: () => void;
}

type Box = { left: number; top: number; width: number; height: number };

const TOUR_STYLES = `
@keyframes tourBackdrop { from { opacity: 0; } to { opacity: 1; } }
.tour-backdrop { animation: tourBackdrop 0.35s ease-out both; }
`;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const px = (box: Box) => ({ left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });

/** Where the big card rests in the middle of the screen. */
function getFinalBox(): Box {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(440, vw * 0.94);
    const height = Math.min(vh * 0.82, 640);
    return { left: (vw - width) / 2, top: Math.max(56, (vh - height) / 2), width, height };
}

/** Where the photo sits now in the results grid (the card rises from, and goes back to, this spot). */
function getSourceBox(photoId: string): { box: Box; article: HTMLElement | null } {
    const node = document.querySelector<HTMLElement>(`[data-bulk-photo-id="${photoId}"]`);
    if (node) {
        const rect = node.getBoundingClientRect();
        return { box: { left: rect.left, top: rect.top, width: rect.width, height: rect.height }, article: node.closest("article") };
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    return { box: { left: vw / 2 - 60, top: vh + 20, width: 120, height: 132 }, article: null };
}

/**
 * After "Enhance": each photo card rises from its own place, comes to the front and turns around.
 * The choices (clothes, colour, size) are on the back of the card. Then it turns back, flies home and the next card comes.
 */
export default function PhotoSetupTour({ photos, overrides, onOverrideChange, onFinish, onCancel }: PhotoSetupTourProps) {
    const { t } = useBulkPhotoText();
    const [index, setIndex] = useState<number>(0);
    const [flipped, setFlipped] = useState<boolean>(false);
    const [ready, setReady] = useState<boolean>(false);
    const [finalBox, setFinalBox] = useState<Box | null>(() => (typeof window === "undefined" ? null : getFinalBox()));
    const cardRef = useRef<HTMLDivElement | null>(null);
    const busyRef = useRef<boolean>(false);
    const total = photos.length;
    const photo = photos[index];

    useEffect(() => {
        const update = () => setFinalBox(getFinalBox());
        update();
        window.addEventListener("resize", update);
        return () => window.removeEventListener("resize", update);
    }, []);

    useEffect(() => {
        const handleKey = (event: KeyboardEvent) => {
            if (event.key === "Escape")
                onCancel();
        };
        document.addEventListener("keydown", handleKey);
        return () => document.removeEventListener("keydown", handleKey);
    }, [onCancel]);

    // The card rises from the grid, comes to the front, then turns around to show its back.
    useLayoutEffect(() => {
        const card = cardRef.current;
        if (!card || !photo)
            return;
        let alive = true;
        busyRef.current = false;
        const speed = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0.02 : 1;
        const source = getSourceBox(photo.id);
        const target = getFinalBox();
        if (source.article)
            source.article.style.visibility = "hidden";
        setFlipped(false);
        setReady(false);
        const rise = card.animate([
            { ...px(source.box), transform: "translateY(0) scale(1)", offset: 0 },
            { transform: "translateY(-46px) scale(1.07)", offset: 0.45 },
            { ...px(target), transform: "translateY(0) scale(1)", offset: 1 },
        ], { duration: 1000 * speed, easing: "cubic-bezier(0.3, 0.8, 0.3, 1)", fill: "backwards" });
        void (async () => {
            try {
                await rise.finished;
            }
            catch {
                return;
            }
            if (!alive)
                return;
            await sleep(180 * speed);
            if (!alive)
                return;
            setFlipped(true);
            await sleep(900 * speed);
            if (!alive)
                return;
            setReady(true);
        })();
        return () => {
            alive = false;
            rise.cancel();
            if (source.article)
                source.article.style.visibility = "";
        };
    }, [index, photo?.id, Boolean(finalBox)]);

    // "OK, done": the card turns back, flies home to its place in the grid, then the next card comes.
    const leave = useCallback(async (afterApply?: () => void) => {
        const card = cardRef.current;
        if (!card || !photo || busyRef.current)
            return;
        busyRef.current = true;
        setReady(false);
        const speed = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0.02 : 1;
        setFlipped(false);
        await sleep(880 * speed);
        const source = getSourceBox(photo.id);
        const start = getFinalBox();
        const back = card.animate([
            { ...px(start), transform: "translateY(0) scale(1)", offset: 0 },
            { transform: "translateY(-30px) scale(1.05)", offset: 0.3 },
            { ...px(source.box), transform: "translateY(0) scale(1)", offset: 1 },
        ], { duration: 800 * speed, easing: "cubic-bezier(0.5, 0, 0.3, 1)", fill: "forwards" });
        try {
            await back.finished;
        }
        catch {
            return;
        }
        if (afterApply || index >= total - 1) {
            onFinish();
            return;
        }
        setIndex(index + 1);
    }, [photo, index, total, onFinish]);

    const applyToRemaining = useCallback((next: PhotoOverride) => {
        for (let position = index + 1; position < total; position += 1) {
            const id = photos[position].id;
            onOverrideChange(id, next.outfit || next.sizeId || next.bgHex ? { ...next, outfit: next.outfit ? { ...next.outfit } : undefined } : null);
        }
        void leave(() => undefined);
    }, [index, total, photos, onOverrideChange, leave]);

    if (!photo || !finalBox)
        return null;

    const faceStyle = { backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" } as const;

    return (<div role="dialog" aria-modal="true" aria-label={t("Choose clothes and size for each photo")} className="tour-backdrop fixed inset-0 z-[90] bg-[color:var(--k-2B2113)]/70 backdrop-blur-sm">
      <style>{TOUR_STYLES}</style>

      <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-[color:var(--t-card)] px-3.5 py-1.5 text-[14px] font-extrabold text-[color:var(--t-ink)] shadow">{<BulkT>{`Photo ${index + 1}`}</BulkT>} / {total}</span>
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {photos.map((item, position) => (<span key={item.id} className={`h-2.5 rounded-full transition-all duration-300 ${position === index ? "w-7 bg-[color:var(--t-accent)]" : position < index ? "w-2.5 bg-[#16A34A]" : "w-2.5 bg-white/50"}`}/>))}
          </div>
        </div>
        <button type="button" onClick={onCancel} aria-label={t("Close")} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[color:var(--t-card)] text-[color:var(--t-ink)] shadow transition hover:bg-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"><X size={18}/></button>
      </div>

      {/* The card: front = the photo, back = the choices. */}
      <div key={photo.id} ref={cardRef} className="fixed" style={{ ...px(finalBox), perspective: "1600px" }}>
        <div className="relative h-full w-full" style={{ transformStyle: "preserve-3d", transition: "transform 0.85s cubic-bezier(0.4, 0.1, 0.2, 1)", transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}>
          <div className="absolute inset-0 overflow-hidden rounded-2xl border-[5px] border-[color:var(--t-card)] bg-[color:var(--t-line)] shadow-2xl" style={faceStyle}>
            <img {...blockImageMenu} src={photo.preview} alt={`${index + 1}`} draggable={false} className="h-full w-full object-cover"/>
            <span className="absolute left-3 top-3 rounded-full bg-[color:var(--t-ink)]/85 px-3 py-1 text-[13px] font-bold text-white"><BulkT>{`Photo ${index + 1}`}</BulkT></span>
          </div>
          <div className="absolute inset-0 overflow-hidden rounded-2xl border-[5px] border-[color:var(--t-card)] bg-[color:var(--t-card)] shadow-2xl" style={{ ...faceStyle, transform: "rotateY(180deg)", pointerEvents: ready ? "auto" : "none" }}>
            <PhotoSettingsWizard key={photo.id} bare override={overrides[photo.id]} onChange={(next) => onOverrideChange(photo.id, next)} onDone={() => void leave()} onApplyToRemaining={applyToRemaining} remainingCount={total - index - 1}/>
          </div>
        </div>
      </div>
    </div>);
}
