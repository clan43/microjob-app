import { Check } from "lucide-react";
import { CLOTHING_STYLES } from "@/app/ai-editor/_components/clothingStyles";
import { BulkT, useBulkPhotoText } from "./bulkPhotoI18n";
import type { BulkExtras } from "./types";

/** Most used first: colours that passport, visa, ID and government / job forms normally ask for. */
export const BG_SWATCHES: Array<{ name: string; hex: string; use: string }> = [
    { name: "White", hex: "#FFFFFF", use: "Passport, visa, NID" },
    { name: "Light grey", hex: "#E5E7EB", use: "Visa, office files" },
    { name: "Light blue", hex: "#BFDBFE", use: "Job, admission forms" },
    { name: "Sky blue", hex: "#38BDF8", use: "ID card" },
    { name: "Blue", hex: "#2563EB", use: "Student, office ID" },
    { name: "Red", hex: "var(--t-accent)", use: "Some ID cards" },
];

export const OUTFIT_COLORS: Array<{ name: string; hex: string }> = [
    { name: "Black", hex: "#111827" },
    { name: "White", hex: "#FFFFFF" },
    { name: "Navy", hex: "#1E3A8A" },
    { name: "Grey", hex: "#6B7280" },
    { name: "Maroon", hex: "#7F1D1D" },
    { name: "Green", hex: "#166534" },
    { name: "Sky blue", hex: "#7DD3FC" },
    { name: "Beige", hex: "var(--k-D6C3A1)" },
];

function Swatch({ hex, label, active, disabled, onClick }: { hex: string; label: string; active: boolean; disabled?: boolean; onClick: () => void }) {
    const light = hex.toUpperCase() === "#FFFFFF" || hex.toUpperCase() === "#FEF3C7";
    return (<button type="button" onClick={onClick} disabled={disabled} aria-pressed={active} aria-label={label} title={label} className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 transition duration-200 hover:scale-110 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 ${active ? "border-[color:var(--t-accent)] ring-2 ring-[color:var(--t-accent)]/30" : "border-[color:var(--t-line-2)]"}`} style={{ backgroundColor: hex }}>
      {active && <Check size={13} strokeWidth={3} className={light ? "text-[color:var(--t-accent)]" : "text-white"}/>}
    </button>);
}

interface ToolExtrasProps {
    extras: BulkExtras;
    onChange: (next: BulkExtras) => void;
    disabled?: boolean;
}

/** Background colour for every photo in the batch: common official colours first, then a custom colour. */
export function BackgroundColorOptions({ extras, onChange, disabled = false }: ToolExtrasProps) {
    const { t } = useBulkPhotoText();
    const current = (extras.bgHex || "#FFFFFF").toUpperCase();
    const custom = !BG_SWATCHES.some((swatch) => swatch.hex.toUpperCase() === current);
    return (<div className="rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-3">
      <p className="text-[13.5px] font-bold text-[color:var(--t-ink)]"><BulkT>{"Background colour"}</BulkT></p>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {BG_SWATCHES.map((swatch) => {
            const active = current === swatch.hex.toUpperCase();
            return (<button key={swatch.hex} type="button" disabled={disabled} aria-pressed={active} title={t(swatch.use)} onClick={() => onChange({ ...extras, bgHex: swatch.hex })} className={`flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 px-1 py-1.5 text-center transition disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 ${active ? "border-[color:var(--t-accent)] bg-[color:var(--t-accent-soft)]" : "border-[color:var(--t-line)] bg-[color:var(--t-card-2)] hover:border-[color:var(--t-accent)]/50"}`}>
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[color:var(--k-C9B88F)]" style={{ backgroundColor: swatch.hex }}>
                {active && <Check size={13} strokeWidth={3} className={swatch.hex === "#FFFFFF" || swatch.hex === "#E5E7EB" || swatch.hex === "#BFDBFE" ? "text-[color:var(--t-accent)]" : "text-white"}/>}
              </span>
              <span className="text-[12px] font-bold leading-tight text-[color:var(--t-ink)]"><BulkT>{swatch.name}</BulkT></span>
              <span className="text-[10.5px] leading-tight text-[color:var(--t-ink-3)]"><BulkT>{swatch.use}</BulkT></span>
            </button>);
        })}
      </div>
      <label className={`relative mt-2 flex cursor-pointer items-center gap-2 rounded-lg border-2 bg-[color:var(--t-card-2)] px-3 py-2 text-[13px] font-bold text-[color:var(--t-ink-2)] transition hover:bg-[color:var(--t-hover)] ${custom ? "border-[color:var(--t-accent)] ring-2 ring-[color:var(--t-accent)]/20" : "border-[color:var(--t-line)]"} ${disabled ? "cursor-not-allowed opacity-60" : ""}`}>
        <span className="h-5 w-5 rounded-full border border-[color:var(--k-C9B88F)]" style={{ backgroundColor: custom ? current : "#FFFFFF" }}/>
        <BulkT>{"Your own custom colour"}</BulkT>
        {custom && <span className="ml-auto font-mono text-[12px] font-semibold text-[color:var(--t-ink-3)]">{current}</span>}
        <input type="color" disabled={disabled} value={/^#[0-9A-F]{6}$/i.test(current) ? current : "#FFFFFF"} onChange={(event) => onChange({ ...extras, bgHex: event.target.value.toUpperCase() })} className="absolute inset-0 h-full w-full cursor-pointer opacity-0"/>
      </label>
      <p className="mt-1.5 text-[11.5px] leading-snug text-[color:var(--t-ink-3)]"><BulkT>{"The colour is applied when you press Enhance."}</BulkT></p>
    </div>);
}

/** Shown under "Dress Style" when "Outfit Color Change" is ticked. */
export function OutfitOptions({ extras, onChange, disabled = false }: ToolExtrasProps) {
    const { t } = useBulkPhotoText();
    return (<div className="border-t border-[color:var(--t-line)] bg-[color:var(--t-card)] px-3 py-2.5">
      <p className="text-[12.5px] font-bold text-[color:var(--t-ink)]"><BulkT>{"Outfit"}</BulkT></p>
      <p className="text-[12px] leading-snug text-[color:var(--t-ink-3)]"><BulkT>{"Choose a clothing style and its colour, or leave them empty to keep the outfit."}</BulkT></p>
      <select value={extras.outfitStyle} disabled={disabled} onChange={(event) => onChange({ ...extras, outfitStyle: event.target.value })} aria-label={t("Clothing style")} className="mt-2 w-full cursor-pointer rounded-lg border border-[color:var(--t-line)] bg-[color:var(--t-card-2)] px-2 py-1.5 text-[13px] font-semibold text-[color:var(--t-ink-2)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 disabled:cursor-not-allowed disabled:opacity-60">
        <option value="">{t("Keep the current outfit style")}</option>
        {CLOTHING_STYLES.map((style) => (<option key={style.name} value={style.name}>{style.name}</option>))}
      </select>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {OUTFIT_COLORS.map((color) => (<Swatch key={color.name} hex={color.hex} label={t(color.name)} disabled={disabled} active={extras.outfitColor === color.name} onClick={() => onChange({ ...extras, outfitColor: extras.outfitColor === color.name ? "" : color.name })}/>))}
        {(extras.outfitColor || extras.outfitStyle) && (<button type="button" disabled={disabled} onClick={() => onChange({ ...extras, outfitStyle: "", outfitColor: "" })} className="cursor-pointer rounded-md px-1.5 py-0.5 text-[12px] font-semibold text-[color:var(--t-accent-dark)] transition hover:bg-[color:var(--t-accent-soft)] disabled:cursor-not-allowed"><BulkT>{"Clear"}</BulkT></button>)}
      </div>
    </div>);
}
