import { useState } from "react";
import { BulkT, useBulkPhotoText } from "./bulkPhotoI18n";
import { AlertCircle, CheckCircle2, Download, FileText, ImagePlus, LoaderCircle, MousePointerClick, Printer, RotateCcw, Ruler, Upload, } from "lucide-react";
import BeforeAfterSlider from "./BeforeAfterSlider";
import { BulkVideoCard } from "./BulkVideoGuide";
import type { PhotoItem } from "./types";
import { GateOverlay } from "../../_components/GateOverlay";
import { blockImageMenu } from "@/app/_lib/imageProtect";

interface BulkPhotoStageProps {
    photos: PhotoItem[];
    onAddPhotos: (files: File[]) => void;
    onDownloadResult: (photo: PhotoItem) => void;
    onDownloadAll: () => void;
    onDownloadPdf: () => void;
    onPrintSheet: () => void;
    /** True while a ZIP / PDF / print sheet is being prepared. */
    isExporting: boolean;
    /** Chosen output size, e.g. "Passport · 45×55 mm". Empty when the AI result is kept as it is. */
    sizeSummary: string;
    onRetryPhoto: (photoId: string) => void;
    isProcessing: boolean;
    processedCount: number;
}

const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>, onAddPhotos: (files: File[]) => void) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length)
        onAddPhotos(files);
    event.target.value = "";
};

const BULK_GATE_STAGES = [
    "Measuring your photo",
    "Detecting face and landmarks",
    "Applying selected AI tools",
    "Refining the details",
];

const HOW_IT_WORKS = [
    { icon: ImagePlus, title: "Upload your photos", text: "Add 2 to 20 photos in one go." },
    { icon: MousePointerClick, title: "Pick outfit & size", text: "Keep your clothes or change them, then choose the photo size." },
    { icon: Download, title: "Download results", text: "Each photo is edited separately and saved to My Files." },
];

export default function BulkPhotoStage({ photos, onAddPhotos, onDownloadResult, onDownloadAll, onDownloadPdf, onPrintSheet, isExporting, sizeSummary, onRetryPhoto, isProcessing, processedCount, }: BulkPhotoStageProps) {
    const { t } = useBulkPhotoText();
    const [dragging, setDragging] = useState(false);

    if (photos.length === 0) {
        return (<div className="scroll flex min-h-[420px] flex-1 flex-col items-center [justify-content:safe_center] gap-5 overflow-auto p-4 sm:p-8 xl:min-h-0 xl:gap-3 xl:p-4">
        <label
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => { event.preventDefault(); setDragging(false); const files = Array.from(event.dataTransfer.files ?? []); if (files.length) onAddPhotos(files); }}
          className={`flex w-full max-w-2xl cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-8 py-10 text-center shadow-sm xl:py-5 transition duration-200 ease-out focus-within:ring-2 focus-within:ring-[color:var(--t-accent)]/30 ${dragging ? "border-[color:var(--t-accent)] bg-[color:var(--t-accent-soft)]" : "border-[color:var(--t-muted-2)] bg-[color:var(--t-card)] hover:border-[color:var(--t-accent)]/60 hover:bg-[color:var(--k-FFF8EA)]"}`}>
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(event) => handleInputChange(event, onAddPhotos)}/>
          <div className="mb-4 flex h-16 w-16 xl:mb-2 xl:h-11 xl:w-11 items-center justify-center rounded-full bg-[color:var(--t-accent-soft)] text-[color:var(--t-accent)] shadow-sm">
            <Upload size={26}/>
          </div>
          <h3 className="text-[20px] font-bold text-[color:var(--t-ink)]"><BulkT>{"Add 2 or more photos"}</BulkT></h3>
          <p className="mt-2 max-w-md text-[14px] leading-[1.7] xl:mt-1 xl:leading-[1.5] text-[color:var(--t-ink-3)]"><BulkT>{"Add your photos, select the exact AI operations you need, and process the batch one photo at a time."}</BulkT></p>
          <span className="mt-5 xl:mt-3 inline-flex items-center gap-2 rounded-xl bg-[color:var(--k-D42020)] px-5 py-2.5 text-[15px] font-bold text-white shadow-sm transition hover:bg-[#AE1717]">
            <ImagePlus size={17}/><BulkT>{"Add photos"}</BulkT>
          </span>
          <span className="mt-3 xl:mt-2 hidden rounded-lg border border-[color:var(--t-line)] bg-[color:var(--t-card-2)] px-2.5 py-1 font-mono lg:inline-block text-[13px] font-semibold text-[color:var(--t-ink-3)]">Ctrl+U</span>
        </label>

        <BulkVideoCard />

        <div className="grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-3">
          {HOW_IT_WORKS.map((item, index) => {
            const Icon = item.icon;
            return (<div key={item.title} className="rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-3.5 xl:p-2.5 shadow-sm">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[color:var(--t-accent-soft)] text-[color:var(--t-accent)]"><Icon size={15}/></span>
                <span className="text-[12px] font-extrabold text-[color:var(--t-accent)]">{index + 1}</span>
              </div>
              <p className="mt-2 xl:mt-1 text-[14.5px] font-bold text-[color:var(--t-ink)]"><BulkT>{item.title}</BulkT></p>
              <p className="mt-0.5 text-[12.5px] leading-[1.5] text-[color:var(--t-ink-3)]"><BulkT>{item.text}</BulkT></p>
            </div>);
          })}
        </div>
      </div>);
    }

    const completedCount = photos.filter((photo) => photo.status === "success").length;
    const processingCount = photos.filter((photo) => photo.status === "processing").length;
    const failedCount = photos.filter((photo) => photo.status === "error").length;
    const progress = photos.length > 0 ? Math.round((processedCount / photos.length) * 100) : 0;

    return (<>
      <div className="shrink-0 border-b border-[color:var(--t-line)] px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="h-8 w-1 rounded-full bg-[color:var(--t-accent)]"/>
            <div>
              <h3 className="text-[17px] font-bold leading-tight text-[color:var(--t-ink)]"><BulkT>{"Bulk AI results"}</BulkT></h3>
              <p className="flex flex-wrap items-center gap-x-2 text-[12.5px] text-[color:var(--t-ink-3)]"><span><BulkT>{`${completedCount}/${photos.length} done`}</BulkT></span>{sizeSummary && (<span className="inline-flex items-center gap-1 rounded-full bg-[color:var(--t-accent-soft)] px-2 py-0.5 text-[11.5px] font-bold text-[color:var(--t-accent-dark)]"><Ruler size={11}/>{sizeSummary}</span>)}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {processingCount > 0 && (<span className="rounded-full border border-[color:var(--t-accent-border)] bg-[color:var(--t-accent-soft)] px-2.5 py-1 text-[12.5px] font-bold text-[color:var(--t-accent-dark)]">
                <BulkT>{`${processingCount} processing`}</BulkT></span>)}

            {failedCount > 0 && (<span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[12.5px] font-bold text-red-700">
                <BulkT>{`${failedCount} failed`}</BulkT></span>)}

            <label className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[14px] font-semibold transition duration-200 ease-out focus-within:ring-2 focus-within:ring-[color:var(--t-accent)]/40 ${isProcessing
            ? "cursor-not-allowed border-[color:var(--t-line)] bg-[color:var(--t-card-2)] text-[color:var(--t-ink-3)] opacity-70"
            : "cursor-pointer border-[color:var(--t-line)] bg-[color:var(--t-card)] text-[color:var(--t-ink-2)] hover:border-[color:var(--t-accent)]/40 hover:bg-[color:var(--t-hover)] active:scale-[0.98]"}`}>
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" disabled={isProcessing} onChange={(event) => handleInputChange(event, onAddPhotos)}/>
              <Upload size={14}/><BulkT>{"Add more"}</BulkT></label>

            <button type="button" onClick={onDownloadAll} disabled={completedCount === 0 || isProcessing || isExporting} className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[color:var(--k-D42020)] px-3.5 py-1.5 text-[14px] font-bold text-white shadow-sm transition duration-200 ease-out hover:bg-[#AE1717] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--t-bg-3)]">
              {isExporting ? <LoaderCircle size={14} className="animate-spin"/> : <Download size={14}/>}<BulkT>{"Download all (ZIP)"}</BulkT>
            </button>

            <button type="button" onClick={onDownloadPdf} disabled={completedCount === 0 || isProcessing || isExporting} className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] px-3 py-1.5 text-[14px] font-semibold text-[color:var(--t-ink-2)] transition duration-200 ease-out hover:border-[color:var(--t-accent)]/40 hover:bg-[color:var(--t-hover)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40">
              <FileText size={14}/><BulkT>{"PDF"}</BulkT>
            </button>

            <button type="button" onClick={onPrintSheet} disabled={completedCount === 0 || isProcessing || isExporting} className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[color:var(--t-accent)]/40 bg-[color:var(--k-FEF1E0)] px-3 py-1.5 text-[14px] font-bold text-[color:var(--t-accent-dark)] transition duration-200 ease-out hover:bg-[color:var(--t-accent-soft)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40">
              <Printer size={14}/><BulkT>{"Print sheet"}</BulkT>
            </button>
          </div>
        </div>

        {isProcessing && (<div className="mt-3" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[color:var(--t-line)]">
              <div className="h-full rounded-full bg-gradient-to-r from-[color:var(--t-accent-light)] to-[color:var(--t-accent)] transition-all duration-500" style={{ width: `${Math.max(progress, 4)}%` }}/>
            </div>
          </div>)}
      </div>

      <div className="scroll min-h-0 flex-1 overflow-auto p-4 pb-16 sm:p-5 sm:pb-16">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3">
          {photos.map((photo, index) => {
            const isResult = photo.status === "success" && Boolean(photo.resultUrl);
            const displayUrl = isResult ? (photo.resultUrl as string) : photo.preview;
            return (<article key={photo.id} className="overflow-hidden rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] shadow-sm transition duration-200 hover:shadow-md">
                <div data-bulk-photo-id={photo.id} className="relative aspect-[4/4.4] overflow-hidden bg-[color:var(--t-line)]">
                  {isResult
                    ? <BeforeAfterSlider beforeSrc={photo.preview} afterSrc={displayUrl} alt={t(`AI edited photo ${index + 1}`)}/>
                    : <img {...blockImageMenu} src={displayUrl} alt={t(`Bulk preview ${index + 1}`)} className="h-full w-full object-cover"/>}

                  <div className="pointer-events-none absolute inset-x-2 top-2 flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[color:var(--t-ink)]/80 px-2.5 py-1 text-[12px] font-bold text-white"><BulkT>{`Photo ${index + 1}`}</BulkT>
                    </span>

                    {photo.status === "pending" && (<span className="rounded-full bg-[color:var(--t-ink)]/70 px-2.5 py-1 text-[12px] font-bold text-white"><BulkT>{"Waiting"}</BulkT></span>)}
                  </div>
                  {isResult && (<span className="pointer-events-none absolute inset-x-0 top-10 flex justify-center"><span className="rounded-full bg-[color:var(--t-card)]/90 px-2.5 py-0.5 text-[11.5px] font-semibold text-[color:var(--t-ink-2)] shadow-sm"><BulkT>{"Drag to compare"}</BulkT></span></span>)}

                  {/* Same generating animation as the AI Editor (doors close, photo is processed, doors open). */}
                  <GateOverlay active={photo.status === "processing"} image={displayUrl} background="var(--t-card-3)" t={t} stages={BULK_GATE_STAGES}/>

                  {photo.status === "error" && (<div className="scroll absolute inset-x-2 bottom-2 max-h-[65%] overflow-y-auto rounded-xl border border-red-200 bg-[color:var(--t-card)]/95 p-3 shadow-sm backdrop-blur">
                      <div className="flex items-start gap-2">
                        <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-500"/>
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-bold text-red-700"><BulkT>{"AI edit failed"}</BulkT></p>
                          <p className="mt-1 break-words text-[12.5px] leading-[1.5] text-red-700">
                            <BulkT>{photo.error || "Unknown error."}</BulkT>
                          </p>
                        </div>
                      </div>
                    </div>)}
                </div>

                <div className="border-t border-[color:var(--t-line)] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-[color:var(--t-ink)]">
                        {photo.file.name}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-[12.5px] text-[color:var(--t-ink-3)]">
                        {photo.status === "success"
                ? <><CheckCircle2 size={12} className="text-emerald-600"/><BulkT>{"Ready to download"}</BulkT></> : photo.status === "processing"
                ? <BulkT>{"This photo is being edited"}</BulkT>
                : photo.status === "error"
                    ? <BulkT>{"Retry this photo"}</BulkT>
                    : <BulkT>{"Waiting for the AI queue"}</BulkT>}
                      </p>
                    </div>

                    {photo.status === "success" && photo.resultUrl && (<button type="button" onClick={() => onDownloadResult(photo)} className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[color:var(--t-accent)] px-3 py-2 text-[14px] font-semibold text-white transition duration-200 ease-out hover:bg-[color:var(--t-accent-dark)] active:scale-[0.98] active:bg-[color:var(--t-accent-darker)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--t-card)]">
                        <Download size={14}/><BulkT>{"Download"}</BulkT></button>)}

                    {photo.status === "error" && (<button type="button" onClick={() => onRetryPhoto(photo.id)} disabled={isProcessing} className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[color:var(--t-accent-border)] bg-[color:var(--t-card)] px-3 py-2 text-[14px] font-semibold text-[color:var(--t-accent-dark)] transition duration-200 ease-out hover:bg-[color:var(--t-accent-soft)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 disabled:cursor-not-allowed disabled:opacity-70">
                        <RotateCcw size={14}/><BulkT>{"Retry"}</BulkT></button>)}
                  </div>
                </div>
              </article>);
        })}
        </div>

        <style jsx>{`
          @keyframes bulkScan {
            0% {
              transform: translateY(0);
              opacity: 0.35;
            }
            45% {
              transform: translateY(calc(100% + 220px));
              opacity: 1;
            }
            50% {
              transform: translateY(calc(100% + 220px));
              opacity: 1;
            }
            100% {
              transform: translateY(0);
              opacity: 0.35;
            }
          }
        `}</style>
      </div>
    </>);
}
