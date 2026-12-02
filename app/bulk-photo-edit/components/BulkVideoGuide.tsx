"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Play, X } from "lucide-react";
import { BulkT, useBulkPhotoText } from "./bulkPhotoI18n";

// Video tutorial for Bulk Photo Edit: https://youtu.be/WQPwJMkftrk
const VIDEO_ID = "WQPwJMkftrk";
const EMBED_SRC = `https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
const THUMB_MAX = `https://img.youtube.com/vi/${VIDEO_ID}/maxresdefault.jpg`;
// hqdefault is 4:3 with black bars; object-cover inside a 16:9 box crops those bars away.
const THUMB_HQ = `https://img.youtube.com/vi/${VIDEO_ID}/hqdefault.jpg`;

/** Popup player. The iframe only exists while open, so closing it also stops the video. */
function VideoModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useBulkPhotoText();

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div
      className="page-font fixed inset-0 z-[1100] flex items-center justify-center bg-stone-950/70 p-3 backdrop-blur-sm animate-in fade-in duration-200 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={t("Video tutorial")}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-2xl border border-white/15 bg-stone-950 shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-white">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">
              <BulkT>{"How to use Bulk Photo Edit"}</BulkT>
            </p>
            <p className="text-[11px] text-stone-400">
              <BulkT>{"Video tutorial"}</BulkT>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close video")}
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
          >
            <X size={18} />
          </button>
        </div>
        <div className="aspect-video w-full bg-black">
          <iframe
            src={EMBED_SRC}
            title={t("How to use Bulk Photo Edit")}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Compact "Video tutorial" pill for the page header (always visible). */
export default function BulkVideoGuide() {
  const { t } = useBulkPhotoText();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={t("Watch the Bulk Photo Edit video tutorial")}
        aria-label={t("Watch the Bulk Photo Edit video tutorial")}
        className="group inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[color:var(--t-accent)]/30 bg-white py-1 pl-1 pr-3 text-[13px] font-bold text-[color:var(--t-accent-dark)] shadow-sm transition hover:border-[color:var(--t-accent)]/60 hover:bg-[#FEF2F2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]"
      >
        <span className="relative flex h-6 w-6 items-center justify-center">
          <span aria-hidden className="absolute inset-0 rounded-full bg-[color:var(--t-accent)]/40 motion-safe:animate-ping [animation-duration:2.4s]" />
          <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-[color:var(--t-accent)] text-white">
            <Play size={11} className="ml-px fill-current" />
          </span>
        </span>
        <span className="whitespace-nowrap">
          <BulkT>{"Video tutorial"}</BulkT>
        </span>
      </button>
      <VideoModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/**
 * Compact video strip (small thumbnail + text) shown under the empty upload box.
 * Kept short so it never pushes the upload box or the 3 steps out of view.
 * Hidden on short screens, where the header pill remains available.
 */
export function BulkVideoCard() {
  const { t } = useBulkPhotoText();
  const [open, setOpen] = useState(false);
  const [thumb, setThumb] = useState(THUMB_MAX);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("Watch the Bulk Photo Edit video tutorial")}
        className="group flex w-full max-w-2xl shrink-0 cursor-pointer items-center gap-3 rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-2 text-left shadow-sm transition hover:border-[color:var(--t-accent)]/50 hover:bg-[color:var(--k-FFF8EA)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/50 [@media(max-height:760px)]:hidden"
      >
        <span className="relative aspect-video h-[60px] shrink-0 overflow-hidden rounded-xl bg-stone-900">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={thumb}
            alt=""
            draggable={false}
            loading="lazy"
            onLoad={(e) => {
              // YouTube answers a missing maxres thumbnail with a tiny grey placeholder.
              if (thumb === THUMB_MAX && e.currentTarget.naturalWidth < 400) setThumb(THUMB_HQ);
            }}
            onError={() => thumb === THUMB_MAX && setThumb(THUMB_HQ)}
            className="absolute inset-0 h-full w-full object-cover"
          />
          <span className="absolute inset-0 flex items-center justify-center bg-stone-950/25">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[color:var(--t-accent)] shadow transition-transform group-hover:scale-110">
              <Play size={13} className="ml-px fill-current" />
            </span>
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-bold text-[color:var(--t-ink)]">
            <BulkT>{"Learn how to use Bulk Photo Edit"}</BulkT>
          </span>
          <span className="block text-[12px] text-[color:var(--t-ink-3)]">
            <BulkT>{"Tap to watch the tutorial"}</BulkT>
          </span>
        </span>
        <span className="mr-1 inline-flex shrink-0 items-center gap-1 rounded-full bg-[color:var(--t-accent)] px-2.5 py-1 text-[11px] font-bold text-white">
          <Play size={10} className="fill-current" />
          <BulkT>{"Video tutorial"}</BulkT>
        </span>
      </button>
      <VideoModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
