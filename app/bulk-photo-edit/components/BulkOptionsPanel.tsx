import { Check, Circle, Shirt, Sparkles } from "lucide-react";
import { BulkT, useBulkPhotoText } from "./bulkPhotoI18n";
import type { BulkOutputFormat } from "./bulkOutput";
import type { BulkExtras } from "./types";

interface BulkOptionsPanelProps {
    photosCount: number;
    onEnhance: () => void | Promise<void>;
    isProcessing: boolean;
    processedCount: number;
    extras: BulkExtras;
    onExtrasChange: (next: BulkExtras) => void;
    sizeId: string;
    onSizeChange: (id: string) => void;
    outputFormat: BulkOutputFormat;
    onOutputFormatChange: (format: BulkOutputFormat) => void;
}

const AUTO_ITEMS = ["Straight studio pose", "Clean, bright, even skin", "Clean solid background", "Sharp, high-quality finish"];

export default function BulkOptionsPanel({ photosCount, onEnhance, isProcessing, processedCount, outputFormat, onOutputFormatChange, }: BulkOptionsPanelProps) {
    const { t } = useBulkPhotoText();
    const hasEnoughPhotos = photosCount >= 2;
    const canEnhance = hasEnoughPhotos && !isProcessing;

    return (<aside className="order-2 flex w-full shrink-0 flex-col rounded-2xl bg-[color:var(--t-bg-3)] p-4 text-[color:var(--t-ink)] shadow-sm lg:w-auto lg:min-w-[360px] lg:flex-[1.3] xl:order-3 xl:min-h-0 xl:w-[400px] xl:flex-none xl:overflow-y-auto scroll">
      <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3">
        <p className="mb-2 flex items-center gap-1.5 text-[13.5px] font-extrabold text-emerald-800"><Sparkles size={15}/><BulkT>{"Done automatically for every photo"}</BulkT></p>
        <ul className="grid grid-cols-2 gap-x-2 gap-y-1.5">
          {AUTO_ITEMS.map((item) => (<li key={item} className="flex items-start gap-1.5 text-[12.5px] font-semibold leading-snug text-emerald-900">
              <Check size={13} strokeWidth={3} className="mt-0.5 shrink-0 text-emerald-600"/>
              <BulkT>{item}</BulkT>
            </li>))}
        </ul>
      </div>

      <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[color:var(--t-accent)] text-white shadow-sm"><Shirt size={18}/></span>
        <p className="text-[13.5px] font-semibold leading-[1.6] text-[color:var(--t-ink)]"><BulkT>{"When you press Enhance, each photo comes forward one by one. Choose its clothes and size, then press OK."}</BulkT></p>
      </div>

      <div className="mb-3 shrink-0">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] px-3 py-2">
          <p className="text-[13.5px] font-bold text-[color:var(--t-ink)]"><BulkT>{"Download format"}</BulkT></p>
          <div role="radiogroup" aria-label={t("Download format")} className="flex shrink-0 gap-1 rounded-lg border border-[color:var(--t-line)] bg-[color:var(--t-card-2)] p-0.5">
            {(["jpg", "png"] as const).map((item) => (<button key={item} type="button" role="radio" aria-checked={outputFormat === item} disabled={isProcessing} onClick={() => onOutputFormatChange(item)} className={`cursor-pointer rounded-md px-3 py-1 text-[13px] font-bold uppercase transition disabled:cursor-not-allowed ${outputFormat === item ? "bg-[color:var(--t-accent)] text-white" : "text-[color:var(--t-ink-2)] hover:bg-[color:var(--t-hover)]"}`}>{item}</button>))}
          </div>
        </div>
      </div>

      <div className="mb-2 shrink-0">
        <ul className="mb-2.5 space-y-1 text-[13px] font-medium">
          <li className={`flex items-center gap-2 ${hasEnoughPhotos ? "text-emerald-700" : "text-[color:var(--t-ink-3)]"}`}>
            {hasEnoughPhotos ? <Check size={14} strokeWidth={3}/> : <Circle size={14}/>}
            <BulkT>{"At least 2 photos added"}</BulkT>
          </li>
        </ul>

        {isProcessing && (<div className="mb-2.5 rounded-xl border border-[color:var(--t-accent-border)] bg-[color:var(--t-accent-soft)] px-3 py-2 text-[13px] font-medium leading-[1.55] text-[color:var(--t-accent-dark)]"><BulkT>{`Processing photo ${Math.min(processedCount + 1, Math.max(photosCount, 1))} of ${photosCount}. Keep this tab open until the batch finishes.`}</BulkT></div>)}
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-1 rounded-b-2xl border-t border-[color:var(--t-line-2)] bg-[color:var(--t-bg-3)] px-4 pb-4 pt-2.5">
        {!canEnhance && !isProcessing && (<p className="mb-1.5 text-center text-[12.5px] font-semibold text-[color:var(--t-accent-dark)]"><BulkT>{`Add ${Math.max(2 - photosCount, 1)} more photo${photosCount === 1 ? "" : "s"} to start.`}</BulkT></p>)}
        <button type="button" onClick={onEnhance} disabled={!canEnhance} className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#E53935] to-[#C81D1D] px-4 text-[16px] font-bold text-white shadow-md transition duration-200 ease-out hover:from-[color:var(--k-D42020)] hover:to-[#AE1717] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55 disabled:shadow-none disabled:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--t-bg-3)]">
          <Sparkles size={18}/>
          {isProcessing ? <BulkT>{`Processing ${processedCount}/${photosCount}`}</BulkT> : <BulkT>{`Enhance ${photosCount} photos`}</BulkT>}
        </button>
      </div>
    </aside>);
}
