// app/dashboard/_components/QuickPhotoShortcut.tsx
"use client";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, Sparkles, X, Zap } from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { DT } from "./DashboardText";
import { QUICK_SIZE_OPTIONS, type QuickSizeGroup } from "@/app/ai-editor/_components/quickShortcut";
import { startQuickPhotoJob, useQuickJob, warmQuickPhoto } from "@/app/_lib/quickPhotoJob";

const MAX_FILE_BYTES = 12 * 1024 * 1024;
const GROUP_TITLES: Record<QuickSizeGroup, string> = {
  passport: "Passport",
  epass: "E-Passport",
  birth: "Birth certificate",
  visa: "Visa",
  admission: "Admission / job",
};

/** Shrinks a big phone photo so it fits in sessionStorage; the AI Editor still gets plenty of detail. */
async function photoToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("The photo could not be read."));
      el.src = objectUrl;
    });
    const attempts: Array<[number, number]> = [[2400, 0.92], [1800, 0.85], [1400, 0.8]];
    for (const [maxSide, quality] of attempts) {
      const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("The photo could not be prepared.");
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      canvas.width = 0;
      canvas.height = 0;
      if (dataUrl.length < 3_500_000) return dataUrl;
    }
    throw new Error("The photo is too large.");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Dashboard shortcut: pick a photo size, add a photo, press Generate.
 * The AI Editor then makes the studio photo (straight pose, white background, own clothes kept).
 */
export default function QuickPhotoShortcut() {
  const { t } = useI18n();
  const job = useQuickJob();
  const inputRef = useRef<HTMLInputElement>(null);
  const [sizeValue, setSizeValue] = useState<string>(QUICK_SIZE_OPTIONS[0].value);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>("");
  const [preparing, setPreparing] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  // The photo is made in the background (hidden AI Editor, see QuickPhotoHost), also while the user visits other pages.
  const working = job.phase === "working";
  const busy = preparing || working;

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const pickFile = (next: File | undefined) => {
    if (!next) return;
    if (!next.type.toLowerCase().startsWith("image/")) {
      setError(t("Please choose an image file."));
      return;
    }
    if (next.size > MAX_FILE_BYTES) {
      setError(t("Image is too large. Please choose an image under 12 MB."));
      return;
    }
    setError("");
    setFile(next);
    setPreview(URL.createObjectURL(next));
    warmQuickPhoto(); // load the hidden AI Editor now, so Generate starts instantly
  };

  const clearFile = () => {
    setFile(null);
    setPreview("");
    setError("");
  };

  const generate = async () => {
    if (!file || busy) return;
    const option = QUICK_SIZE_OPTIONS.find((item) => item.value === sizeValue) ?? QUICK_SIZE_OPTIONS[0];
    setPreparing(true);
    setError("");
    try {
      const image = await photoToDataUrl(file);
      startQuickPhotoJob({
        size: option.size,
        passportSize: option.passportSize,
        visaSize: option.visaSize,
        admissionSize: option.admissionSize,
        image,
      });
      // Done here: the button now shows the scan animation; the popup comes when the photo is ready.
      clearFile();
    } catch {
      setError(t("This photo could not be sent. Please upload it in the AI Editor."));
    } finally {
      setPreparing(false);
    }
  };

  const groups = (Object.keys(GROUP_TITLES) as QuickSizeGroup[]).map((group) => ({
    group,
    items: QUICK_SIZE_OPTIONS.filter((item) => item.group === group),
  })).filter((entry) => entry.items.length > 0);

  return (
    <div className="relative w-full">
      <div className="flex w-full flex-wrap items-center gap-2 rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-1.5 shadow-sm sm:flex-nowrap">
        <span className="hidden shrink-0 items-center gap-1.5 pl-2 pr-1 text-[14px] font-bold text-[color:var(--t-accent)] xl:flex">
          <Zap size={16} />
          <DT>{"Quick photo\n          "}</DT>
        </span>

        <select
          value={sizeValue}
          onChange={(event) => setSizeValue(event.target.value)}
          disabled={preparing}
          aria-label={t("Photo size")}
          className="h-11 min-w-0 flex-1 cursor-pointer rounded-xl border border-[color:var(--t-line-2)] bg-[color:var(--t-card-2)] px-3 text-[14.5px] font-semibold text-[color:var(--t-ink)] outline-none transition-colors hover:border-[color:var(--t-accent)]/50 focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {groups.map((entry) => (
            <optgroup key={entry.group} label={t(GROUP_TITLES[entry.group])}>
              {entry.items.map((item) => (
                <option key={item.value} value={item.value}>
                  {entry.group === "epass" || entry.group === "birth" ? `${t(GROUP_TITLES[entry.group])} · ${item.dims}` : entry.group === "admission" ? item.dims : `${t(GROUP_TITLES[entry.group])} · ${item.dims}`}
                </option>
              ))}
            </optgroup>
          ))}
        </select>

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(event) => {
            pickFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        {file ? (
          <div className="flex h-11 min-w-0 shrink-0 items-center gap-2 rounded-xl border border-[color:var(--t-line-2)] bg-[color:var(--t-card-2)] pl-1.5 pr-1 sm:max-w-[190px]">
            <img src={preview} alt="" className="h-8 w-8 shrink-0 rounded-lg object-cover" />
            <span className="hidden min-w-0 truncate text-[13.5px] font-semibold text-[color:var(--t-ink-2)] sm:block">{file.name}</span>
            <button
              type="button"
              onClick={clearFile}
              disabled={preparing}
              aria-label={t("Remove photo")}
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[color:var(--t-muted)] transition-colors hover:bg-[color:var(--t-hover)] hover:text-red-600 disabled:cursor-not-allowed"
            >
              <X size={15} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={preparing}
            className="flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[color:var(--t-muted-2)] bg-[color:var(--t-card-2)] px-3.5 text-[14.5px] font-semibold text-[color:var(--t-ink-2)] transition-colors hover:border-[color:var(--t-accent)]/60 hover:text-[color:var(--t-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
          >
            <ImagePlus size={18} />
            <DT>{"Add photo\n            "}</DT>
          </button>
        )}

        <button
          type="button"
          onClick={generate}
          disabled={!file || busy}
          aria-busy={busy}
          className={`relative flex h-11 shrink-0 items-center gap-2 overflow-hidden rounded-xl bg-gradient-to-b from-[#E53935] to-[#C81D1D] px-4 text-[15px] font-bold text-white shadow-sm transition duration-200 hover:from-[color:var(--k-D42020)] hover:to-[#AE1717] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 ${
            busy ? "cursor-progress" : "cursor-pointer active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55 disabled:active:scale-100"
          }`}
        >
          <Sparkles size={17} className={busy ? "animate-pulse" : ""} />
          <DT>{"Generate\n          "}</DT>
          {busy && (
            <>
              <span aria-hidden="true" className="qp-scan-beam pointer-events-none absolute inset-y-0 left-0 w-10" />
              <span aria-hidden="true" className="qp-scan-line pointer-events-none absolute inset-y-0 left-0 w-[3px]" />
            </>
          )}
        </button>
        <style>{`
          @keyframes qp-scan-move { 0% { transform: translateX(-60px); } 100% { transform: translateX(260px); } }
          .qp-scan-beam { background: linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent); animation: qp-scan-move 1.25s ease-in-out infinite; }
          .qp-scan-line { background: rgba(255,255,255,0.95); box-shadow: 0 0 10px 2px rgba(255,255,255,0.8); animation: qp-scan-move 1.25s ease-in-out infinite; margin-left: 18px; }
        `}</style>
      </div>
      {error && (
        <p role="alert" className="absolute left-2 top-full z-10 mt-1 text-[12.5px] font-semibold text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
