import { Ruler } from "lucide-react";
import { BulkT, useBulkPhotoText } from "./bulkPhotoI18n";
import { BULK_ADMISSION_OPTIONS, BULK_SIZE_OPTIONS, ORIGINAL_SIZE_ID, findSizeOption, type BulkOutputFormat } from "./bulkOutput";

interface OutputSizePickerProps {
    sizeId: string;
    onSizeChange: (id: string) => void;
    format: BulkOutputFormat;
    onFormatChange: (format: BulkOutputFormat) => void;
    disabled?: boolean;
    /** Show the JPG / PNG choice even when the shared size is "Original" (some photos may have their own size). */
    alwaysShowFormat?: boolean;
}

/** "Photo size" step: pick an exact output size once, for every photo in the batch. */
export default function OutputSizePicker({ sizeId, onSizeChange, format, onFormatChange, disabled = false, alwaysShowFormat = false }: OutputSizePickerProps) {
    const { t } = useBulkPhotoText();
    const selected = findSizeOption(sizeId);
    const isAdmission = BULK_ADMISSION_OPTIONS.some((option) => option.id === sizeId);
    const sized = sizeId !== ORIGINAL_SIZE_ID;
    return (<div className="mb-2.5 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-2.5">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-[color:var(--t-ink-3)]">
          <Ruler size={13} className="text-[color:var(--t-accent)]"/><BulkT>{"Photo size (optional)"}</BulkT>
        </p>
        {sized && (<span className="rounded-full bg-[color:var(--t-accent-soft)] px-2 py-0.5 text-[11.5px] font-bold text-[color:var(--t-accent-dark)]">{selected.hint}</span>)}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {BULK_SIZE_OPTIONS.map((option) => {
            const active = option.id === sizeId;
            return (<button key={option.id} type="button" disabled={disabled} aria-pressed={active} onClick={() => onSizeChange(option.id)} title={option.value ? option.hint : t(option.hint)} className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[13px] font-semibold transition duration-200 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 ${active
                ? "border-[color:var(--t-accent)] bg-[color:var(--t-accent)] text-white shadow-sm"
                : "border-[color:var(--t-line)] bg-[color:var(--t-card-2)] text-[color:var(--t-ink-2)] hover:border-[color:var(--t-accent)]/40 hover:bg-[color:var(--t-hover)]"}`}>
              <BulkT>{option.label}</BulkT>
            </button>);
        })}
      </div>

      <select value={isAdmission ? sizeId : ""} disabled={disabled} onChange={(event) => { if (event.target.value) onSizeChange(event.target.value); }} aria-label={t("University / job portal size")} className={`mt-1.5 w-full cursor-pointer rounded-lg border px-2 py-1.5 text-[13px] font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 disabled:cursor-not-allowed disabled:opacity-60 ${isAdmission ? "border-[color:var(--t-accent)] bg-[color:var(--k-FEF1E0)] text-[color:var(--t-accent-dark)]" : "border-[color:var(--t-line)] bg-[color:var(--t-card-2)] text-[color:var(--t-ink-2)]"}`}>
        <option value="">{t("University / job portal size…")}</option>
        {BULK_ADMISSION_OPTIONS.map((option) => (<option key={option.id} value={option.id}>{option.label}</option>))}
      </select>

      {sized || alwaysShowFormat ? (<div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12px] leading-snug text-[color:var(--t-ink-3)]">{sized ? <BulkT>{"Every result is cropped to this size when you download or print."}</BulkT> : <BulkT>{"Photos with their own size use that size."}</BulkT>}</p>
          <div role="radiogroup" aria-label={t("Download format")} className="flex shrink-0 gap-1 rounded-lg border border-[color:var(--t-line)] bg-[color:var(--t-card-2)] p-0.5">
            {(["jpg", "png"] as const).map((item) => (<button key={item} type="button" role="radio" aria-checked={format === item} disabled={disabled} onClick={() => onFormatChange(item)} className={`cursor-pointer rounded-md px-2 py-0.5 text-[12px] font-bold uppercase transition disabled:cursor-not-allowed ${format === item ? "bg-[color:var(--t-accent)] text-white" : "text-[color:var(--t-ink-2)] hover:bg-[color:var(--t-hover)]"}`}>{item}</button>))}
          </div>
        </div>) : (<p className="mt-2 text-[12px] leading-snug text-[color:var(--t-ink-3)]"><BulkT>{"Pick a size to get passport, visa or admission-ready photos in one go."}</BulkT></p>)}
    </div>);
}
