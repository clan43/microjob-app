"use client";
import { useState } from "react";
import { Check, X } from "lucide-react";
import { BulkT, useBulkPhotoText } from "./bulkPhotoI18n";
import { OutfitOptions } from "./ToolExtras";
import { BULK_ADMISSION_OPTIONS, BULK_SIZE_OPTIONS, findSizeOption } from "./bulkOutput";
import type { BulkExtras, PhotoOverride } from "./types";

interface PhotoSettingsModalProps {
    preview: string;
    index: number;
    override: PhotoOverride | undefined;
    sharedExtras: BulkExtras;
    sharedSizeId: string;
    onSave: (next: PhotoOverride | null) => void;
    onClose: () => void;
}

type OutfitMode = "shared" | "keep" | "change";

function Choice({ active, title, hint, onClick }: { active: boolean; title: string; hint?: string; onClick: () => void }) {
    return (<button type="button" role="radio" aria-checked={active} onClick={onClick} className={`flex w-full cursor-pointer items-start gap-2.5 rounded-xl border p-2.5 text-left transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]/40 ${active ? "border-[#DC2626] bg-[#FEF1E0] ring-1 ring-[#DC2626]/30" : "border-[#E3D6B8] bg-[#FBF6E8] hover:border-[#DC2626]/40 hover:bg-[#EFE3C8]"}`}>
      <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${active ? "border-[#DC2626] bg-[#DC2626] text-white" : "border-[#D8C9A6] bg-[#FBF6E8] text-transparent"}`}><Check size={12} strokeWidth={3}/></span>
      <span className="min-w-0">
        <span className="block text-[14.5px] font-bold leading-snug text-[#3B2F1E]">{title}</span>
        {hint && (<span className="mt-0.5 block text-[12.5px] leading-[1.45] text-[#6B5A40]">{hint}</span>)}
      </span>
    </button>);
}

/** A layer that opens on top of one photo: its own outfit and its own size. */
export default function PhotoSettingsModal({ preview, index, override, sharedExtras, sharedSizeId, onSave, onClose }: PhotoSettingsModalProps) {
    const { t } = useBulkPhotoText();
    const [outfitMode, setOutfitMode] = useState<OutfitMode>(override?.outfit ? (override.outfit.style || override.outfit.color ? "change" : "keep") : "shared");
    const [draft, setDraft] = useState<BulkExtras>({ ...sharedExtras, outfitStyle: override?.outfit?.style ?? "", outfitColor: override?.outfit?.color ?? "" });
    const [ownSize, setOwnSize] = useState<boolean>(Boolean(override?.sizeId));
    const [sizeId, setSizeId] = useState<string>(override?.sizeId ?? sharedSizeId);

    const sharedOutfitText = sharedExtras.outfitStyle || sharedExtras.outfitColor
        ? [sharedExtras.outfitStyle, sharedExtras.outfitColor].filter(Boolean).join(" · ")
        : t("Own clothes");
    const sharedSizeText = t(findSizeOption(sharedSizeId).label);
    const isAdmission = BULK_ADMISSION_OPTIONS.some((option) => option.id === sizeId);

    const save = () => {
        const next: PhotoOverride = {};
        if (outfitMode === "keep")
            next.outfit = { style: "", color: "" };
        if (outfitMode === "change" && (draft.outfitStyle || draft.outfitColor))
            next.outfit = { style: draft.outfitStyle, color: draft.outfitColor };
        if (outfitMode === "change" && !draft.outfitStyle && !draft.outfitColor)
            next.outfit = { style: "", color: "" };
        if (ownSize)
            next.sizeId = sizeId;
        onSave(next.outfit || next.sizeId ? next : null);
    };

    return (<div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-3" onClick={onClose} role="dialog" aria-modal="true">
      <div onClick={(event) => event.stopPropagation()} className="scroll flex max-h-[92vh] w-full max-w-[560px] flex-col overflow-y-auto rounded-2xl bg-[#F2E8D2] text-[#3B2F1E] shadow-2xl">
        <div className="flex items-center gap-3 border-b border-[#D8C9A6] p-4">
          <img src={preview} alt="" className="h-16 w-16 shrink-0 rounded-xl border border-[#E3D6B8] object-cover"/>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold uppercase tracking-wide text-[#DC2626]"><BulkT>{`Photo ${index + 1}`}</BulkT></p>
            <h3 className="text-[17px] font-bold leading-tight"><BulkT>{"Settings for this photo only"}</BulkT></h3>
            <p className="mt-0.5 text-[12.5px] leading-snug text-[#6B5A40]"><BulkT>{"Leave a choice on 'Same as all photos' to use the shared setting."}</BulkT></p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#5A4A32] transition hover:bg-[#DC2626] hover:text-white"><X size={16}/></button>
        </div>

        <div className="space-y-4 p-4">
          <div>
            <h4 className="mb-2 text-[15.5px] font-bold"><BulkT>{"Outfit"}</BulkT></h4>
            <div role="radiogroup" aria-label="Outfit" className="grid gap-2">
              <Choice active={outfitMode === "shared"} onClick={() => setOutfitMode("shared")} title={t("Same as all photos")} hint={sharedOutfitText}/>
              <Choice active={outfitMode === "keep"} onClick={() => setOutfitMode("keep")} title={t("Keep this photo's own clothes")}/>
              <Choice active={outfitMode === "change"} onClick={() => setOutfitMode("change")} title={t("Change the clothes")} hint={t("Choose a style and colour for this photo.")}/>
            </div>
            {outfitMode === "change" && (<div className="mt-2 overflow-hidden rounded-xl border border-[#DC2626]/40">
                <OutfitOptions extras={draft} onChange={setDraft}/>
              </div>)}
          </div>

          <div className="border-t border-[#D8C9A6] pt-4">
            <h4 className="mb-2 text-[15.5px] font-bold"><BulkT>{"Photo size"}</BulkT></h4>
            <div role="radiogroup" aria-label="Photo size" className="grid gap-2">
              <Choice active={!ownSize} onClick={() => setOwnSize(false)} title={t("Same as all photos")} hint={sharedSizeText}/>
              <Choice active={ownSize} onClick={() => setOwnSize(true)} title={t("A different size for this photo")}/>
            </div>
            {ownSize && (<div className="mt-2 rounded-xl border border-[#DC2626]/40 bg-[#FBF6E8] p-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {BULK_SIZE_OPTIONS.map((option) => {
                    const active = option.id === sizeId;
                    return (<button key={option.id} type="button" aria-pressed={active} onClick={() => setSizeId(option.id)} title={option.value ? option.hint : t(option.hint)} className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[13px] font-semibold transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]/40 ${active ? "border-[#DC2626] bg-[#DC2626] text-white shadow-sm" : "border-[#E3D6B8] bg-[#F6EEDB] text-[#5A4A32] hover:border-[#DC2626]/40 hover:bg-[#EFE3C8]"}`}><BulkT>{option.label}</BulkT></button>);
                  })}
                </div>
                <select value={isAdmission ? sizeId : ""} onChange={(event) => { if (event.target.value) setSizeId(event.target.value); }} aria-label={t("University / job portal size")} className={`mt-1.5 w-full cursor-pointer rounded-lg border px-2 py-1.5 text-[13px] font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]/40 ${isAdmission ? "border-[#DC2626] bg-[#FEF1E0] text-[#B91C1C]" : "border-[#E3D6B8] bg-[#F6EEDB] text-[#5A4A32]"}`}>
                  <option value="">{t("University / job portal size…")}</option>
                  {BULK_ADMISSION_OPTIONS.map((option) => (<option key={option.id} value={option.id}>{option.label}</option>))}
                </select>
              </div>)}
          </div>
        </div>

        <div className="sticky bottom-0 flex items-center justify-between gap-2 border-t border-[#D8C9A6] bg-[#F2E8D2] p-4">
          <button type="button" onClick={() => onSave(null)} className="cursor-pointer rounded-xl border border-[#E3D6B8] bg-[#F6EEDB] px-3.5 py-2 text-[14px] font-bold text-[#5A4A32] transition hover:bg-[#EFE3C8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]/40"><BulkT>{"Reset to shared"}</BulkT></button>
          <button type="button" onClick={save} className="cursor-pointer rounded-xl bg-[#DC2626] px-5 py-2 text-[14.5px] font-bold text-white shadow-sm transition hover:bg-[#B91C1C] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]/40"><BulkT>{"Save"}</BulkT></button>
        </div>
      </div>
    </div>);
}
