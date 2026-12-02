"use client";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Check, Image as ImageIcon, Palette, RefreshCw, Shirt, Users } from "lucide-react";
import { BulkT, useBulkPhotoText } from "./bulkPhotoI18n";
import { BG_SWATCHES, OUTFIT_COLORS } from "./ToolExtras";
import { BULK_ADMISSION_OPTIONS, BULK_SIZE_OPTIONS, ORIGINAL_SIZE_ID, type BulkSizeOption } from "./bulkOutput";
import { CLOTHING_STYLES } from "@/app/ai-editor/_components/clothingStyles";
import { useAiEditorText } from "@/app/ai-editor/_components/aiEditorI18n";
import type { PhotoOverride } from "./types";

interface PhotoSettingsWizardProps {
    override: PhotoOverride | undefined;
    onChange: (next: PhotoOverride | null) => void;
    /** The last "OK, done" of this photo: the tour moves to the next photo. */
    onDone: () => void;
    /** Gives every photo that is still waiting the same outfit and size, and ends the tour. */
    onApplyToRemaining: (next: PhotoOverride) => void;
    /** How many photos come after this one. */
    remainingCount: number;
    /** Sits on the back of the flip card: no own border or shadow, and the content is centred. */
    bare?: boolean;
}

type OutfitMode = "keep" | "change";
type WizardStep = "mode" | "clothes" | "background" | "size";

/** The most used clothes come first; the rest sit behind "show all clothes". Numbers are positions in CLOTHING_STYLES (= icon number - 1). */
const POPULAR_CLOTHES = [0, 1, 2, 3, 6, 4, 5, 11, 8, 14, 13, 7];

const tileBase = "relative flex cursor-pointer flex-col items-center justify-start gap-1 rounded-xl border-2 p-1.5 text-center transition duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40";
const tileOn = "border-[color:var(--t-accent)] bg-[color:var(--t-accent-soft)] shadow-sm";
const tileOff = "border-[color:var(--t-line)] bg-[color:var(--t-card-2)] hover:border-[color:var(--t-accent)]/50 hover:bg-[color:var(--k-FFF8EA)]";

function Tick() {
    return (<span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[color:var(--t-accent)] text-white shadow"><Check size={12} strokeWidth={3.5}/></span>);
}

/** Draws the real shape of the photo (e.g. 45x55 is a little taller than wide), so the size can be chosen by looking. */
function SizeShape({ option }: { option: BulkSizeOption }) {
    const match = option.hint.match(/(\d+(?:\.\d+)?)\s*[×x]\s*(\d+(?:\.\d+)?)/);
    if (!option.value)
        return (<span className="flex h-12 w-12 items-center justify-center rounded-md border-2 border-dashed border-[color:var(--t-muted-2)] text-[color:var(--t-ink-3)]"><ImageIcon size={22}/></span>);
    const ratio = match ? Number(match[1]) / Number(match[2]) : 0.8;
    const height = 46;
    const width = Math.max(22, Math.min(60, Math.round(height * ratio)));
    return (<span className="flex h-12 items-center justify-center"><span className="flex items-end justify-center overflow-hidden rounded-[3px] border-2 border-[color:var(--k-8A7550)] bg-[color:var(--t-line)]" style={{ width, height }}><span className="mb-0 h-[62%] w-[52%] rounded-t-full bg-[color:var(--k-8A7550)]/70"/></span></span>);
}

/** Step-by-step choices for ONE photo (clothes, colour, size). Shown by the Enhance tour, one photo at a time. */
export default function PhotoSettingsWizard({ override, onChange, onDone, onApplyToRemaining, remainingCount, bare = false }: PhotoSettingsWizardProps) {
    const { t, locale } = useBulkPhotoText();
    const { t: aiT } = useAiEditorText();
    const [allClothes, setAllClothes] = useState<boolean>(false);
    const [moreSizes, setMoreSizes] = useState<boolean>(false);
    const [outfitMode, setOutfitMode] = useState<OutfitMode>(override?.outfit && (override.outfit.style || override.outfit.color) ? "change" : "keep");
    const [step, setStep] = useState<WizardStep>("mode");
    const panelRef = useRef<HTMLDivElement | null>(null);
    const colorRef = useRef<HTMLDivElement | null>(null);
    const [hexDraft, setHexDraft] = useState<string>(/^#[0-9A-F]{6}$/i.test(override?.outfit?.color ?? "") ? String(override?.outfit?.color).toUpperCase() : "#8B1E1E");

    useEffect(() => {
        if (panelRef.current)
            panelRef.current.scrollTo({ top: 0 });
    }, [step]);

    const pickedStyle = override?.outfit?.style ?? "";
    useEffect(() => {
        if (step === "clothes" && pickedStyle && colorRef.current)
            colorRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, [pickedStyle, step]);

    const clothName = (name: string): string => (String(locale).toLowerCase().startsWith("bn") ? aiT(name) : name);

    const emit = (next: PhotoOverride) => {
        onChange(next.outfit || next.sizeId || next.bgHex ? next : null);
    };
    const customized = Boolean(override?.outfit || override?.sizeId || override?.bgHex);
    const bgValue = (override?.bgHex || "#FFFFFF").toUpperCase();
    const bgIsCustom = !BG_SWATCHES.some((swatch) => swatch.hex.toUpperCase() === bgValue);
    const [bgDraft, setBgDraft] = useState<string>(/^#[0-9A-F]{6}$/i.test(override?.bgHex ?? "") ? String(override?.bgHex).toUpperCase() : "#FFFFFF");
    // White is the normal backdrop, so it is stored as "nothing chosen".
    const chooseBackground = (hex: string) => emit({ ...override, bgHex: hex.toUpperCase() === "#FFFFFF" ? undefined : hex.toUpperCase() });
    const ownStyle = override?.outfit?.style ?? "";
    const ownColor = override?.outfit?.color ?? "";

    const changeOutfitMode = (mode: OutfitMode) => {
        setOutfitMode(mode);
        if (mode === "keep")
            emit({ ...override, outfit: undefined });
        else
            emit({ ...override, outfit: { style: ownStyle, color: ownColor } });
    };

    const chooseMode = (mode: OutfitMode) => {
        changeOutfitMode(mode);
    };

    const continueFromMode = () => {
        setStep(outfitMode === "change" ? "clothes" : "background");
    };

    const goBack = () => {
        if (step === "size")
            setStep("background");
        else if (step === "background")
            setStep(outfitMode === "change" ? "clothes" : "mode");
        else if (step === "clothes")
            setStep("mode");
    };

    const reset = () => {
        setOutfitMode("keep");
        setStep("mode");
        onChange(null);
    };

    const visibleClothes = allClothes ? CLOTHING_STYLES.map((style, index) => ({ style, index })) : POPULAR_CLOTHES.map((index) => ({ style: CLOTHING_STYLES[index], index }));

    const sizeValue = override?.sizeId && override.sizeId !== ORIGINAL_SIZE_ID ? override.sizeId : "";
    const modeCards: Array<{ mode: OutfitMode; icon: ReactNode; title: string }> = [
        { mode: "keep", icon: <Shirt size={26}/>, title: t("Own clothes stay") },
        { mode: "change", icon: <RefreshCw size={26}/>, title: t("Change the clothes") },
    ];

    const footer = (customized || remainingCount > 0) && (<div className="mt-2 grid grid-cols-1 gap-1.5">
                  {remainingCount > 0 && (<button type="button" onClick={() => onApplyToRemaining({ outfit: override?.outfit, sizeId: override?.sizeId, bgHex: override?.bgHex })} className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-[color:var(--t-accent)]/50 bg-[color:var(--k-FFF8EA)] py-2 text-[13.5px] font-extrabold text-[color:var(--t-accent-dark)] transition hover:bg-[color:var(--t-accent-soft)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"><Users size={16}/><BulkT>{"Give all remaining photos this"}</BulkT></button>)}
                  {customized && (<button type="button" onClick={reset} className="w-full cursor-pointer rounded-lg py-1.5 text-[12.5px] font-bold text-[color:var(--t-ink-3)] underline-offset-2 transition hover:text-[color:var(--t-accent-dark)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"><BulkT>{"Back to normal"}</BulkT></button>)}
                </div>);

    return (<div ref={panelRef} className={bare ? "scroll flex h-full flex-col overflow-y-auto p-4 text-[color:var(--t-ink)]" : "scroll max-h-full overflow-y-auto rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-3 text-[color:var(--t-ink)] shadow-xl"}>
<div className={bare ? "my-auto" : ""}>
          {step !== "mode" && (<div className="mb-3 flex items-center">
            <button type="button" onClick={goBack} aria-label={t("Back")} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[color:var(--t-line)] bg-[color:var(--t-card-2)] text-[color:var(--t-ink-2)] transition hover:bg-[color:var(--t-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"><ArrowLeft size={16}/></button>
          </div>)}

          {/* Step 1: only two big choices */}
          {step === "mode" && (<div>
              <div className="grid grid-cols-2 gap-3">
                {modeCards.map((card) => (<button key={card.mode} type="button" onClick={() => chooseMode(card.mode)} aria-pressed={outfitMode === card.mode} className={`${tileBase} min-h-[140px] justify-center ${outfitMode === card.mode ? tileOn : tileOff}`}>
                    {outfitMode === card.mode && <Tick/>}
                    <span className={outfitMode === card.mode ? "text-[color:var(--t-accent)]" : "text-[color:var(--t-ink-3)]"}>{card.icon}</span>
                    <span className="text-[14px] font-extrabold leading-tight">{card.title}</span>
                  </button>))}
              </div>
              <button type="button" onClick={continueFromMode} className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#16A34A] py-3 text-[16px] font-extrabold text-white shadow-sm transition hover:bg-[#15803D] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A]/50"><Check size={18} strokeWidth={3.5}/><BulkT>{"OK, done"}</BulkT></button>
            </div>)}

          {/* Step 2 (only when changing clothes): pick the clothes and colour */}
          {step === "clothes" && (<div>
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[color:var(--t-accent)] text-white"><Shirt size={15}/></span>
                <div>
                  <p className="text-[14px] font-extrabold leading-tight"><BulkT>{"Choose the clothes and colour"}</BulkT></p>
                  <p className="text-[11.5px] font-semibold text-[color:var(--t-ink-3)]"><BulkT>{"Tap a picture to choose the clothes"}</BulkT></p>
                </div>
              </div>
              <div className="rounded-xl border border-[color:var(--t-accent)]/30 bg-[color:var(--k-FFF8EA)] p-2">
                <div className="grid grid-cols-3 gap-2">
                  {visibleClothes.map(({ style, index }, position) => {
                      const active = ownStyle === style.name;
                      const activePosition = visibleClothes.findIndex((item) => item.style.name === ownStyle);
                      const panelAfter = activePosition < 0 ? -1 : Math.min(Math.floor(activePosition / 3) * 3 + 2, visibleClothes.length - 1);
                      return (<Fragment key={style.name}>
                        <button type="button" onClick={() => emit({ ...override, outfit: { style: active ? "" : style.name, color: ownColor } })} aria-pressed={active} className={`${tileBase} ${active ? tileOn : tileOff}`}>
                          {active && <Tick/>}
                          <img src={`/icons/clothing-${index + 1}.svg`} alt="" draggable={false} loading="lazy" className="h-14 w-14 object-contain"/>
                          <span className="text-[12px] font-bold leading-tight">{clothName(style.name)}</span>
                        </button>
                        {position === panelAfter && (<div ref={colorRef} className="col-span-3 rounded-xl border-2 border-[color:var(--t-accent)]/40 bg-[color:var(--t-card)] p-2.5 shadow-sm">
                            <p className="mb-2 text-[12.5px] font-extrabold text-[color:var(--t-ink)]"><BulkT>{"Choose a colour"}</BulkT></p>
                            <div className="flex flex-wrap items-center gap-2">
                              {OUTFIT_COLORS.map((color) => {
                                  const activeColor = ownColor === color.name;
                                  const light = color.hex.toUpperCase() === "#FFFFFF";
                                  return (<button key={color.name} type="button" title={t(color.name)} aria-label={t(color.name)} aria-pressed={activeColor} onClick={() => emit({ ...override, outfit: { style: ownStyle, color: activeColor ? "" : color.name } })} className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 transition duration-150 hover:scale-110 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 ${activeColor ? "border-[color:var(--t-accent)] ring-2 ring-[color:var(--t-accent)]/30" : "border-[color:var(--t-line-2)]"}`} style={{ backgroundColor: color.hex }}>
                                      {activeColor && <Check size={16} strokeWidth={3.5} className={light ? "text-[color:var(--t-accent)]" : "text-white"}/>}
                                    </button>);
                              })}
                            </div>
                            <div className="mt-2.5 flex items-center gap-2">
                              <label title={t("Own colour")} className={`relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 ${/^#/.test(ownColor) ? "border-[color:var(--t-accent)] ring-2 ring-[color:var(--t-accent)]/30" : "border-[color:var(--t-line-2)]"}`} style={{ background: /^#/.test(ownColor) ? ownColor : "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)" }}>
                                <input type="color" value={/^#[0-9A-F]{6}$/i.test(hexDraft) ? hexDraft : "#8B1E1E"} onChange={(event) => { const value = event.target.value.toUpperCase(); setHexDraft(value); emit({ ...override, outfit: { style: ownStyle, color: value } }); }} className="absolute inset-0 h-full w-full cursor-pointer opacity-0"/>
                                {/^#/.test(ownColor) && <Check size={16} strokeWidth={3.5} className="text-white drop-shadow"/>}
                              </label>
                              <div className="min-w-0 flex-1">
                                <p className="text-[12px] font-bold leading-tight text-[color:var(--t-ink-3)]"><BulkT>{"Own colour"}</BulkT></p>
                                <input type="text" value={hexDraft} maxLength={7} onChange={(event) => { const value = event.target.value.toUpperCase(); if (!/^#?[0-9A-F]{0,6}$/.test(value)) return; const withHash = value.startsWith("#") ? value : `#${value}`; setHexDraft(withHash); if (/^#[0-9A-F]{6}$/.test(withHash)) emit({ ...override, outfit: { style: ownStyle, color: withHash } }); }} className="mt-0.5 w-full rounded-md border border-[color:var(--t-line)] bg-white px-2 py-1 text-[13px] font-semibold text-[color:var(--t-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"/>
                              </div>
                              <button type="button" onClick={() => setStep("background")} className="flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] px-3 text-[14px] font-extrabold text-white shadow-sm transition hover:bg-[#15803D] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A]/50"><Check size={16} strokeWidth={3.5}/><BulkT>{"OK, done"}</BulkT></button>
                            </div>
                          </div>)}
                      </Fragment>);
                  })}
                </div>
                <button type="button" onClick={() => setAllClothes((current) => !current)} className="mt-2 w-full cursor-pointer rounded-lg border border-[color:var(--t-line)] bg-[color:var(--t-card-2)] py-2 text-[13px] font-bold text-[color:var(--t-ink-2)] transition hover:bg-[color:var(--t-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"><BulkT>{allClothes ? "Show fewer clothes" : "Show all clothes"}</BulkT></button>
              </div>
              <button type="button" onClick={() => setStep("background")} className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#16A34A] py-3 text-[16px] font-extrabold text-white shadow-sm transition hover:bg-[#15803D] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A]/50"><Check size={18} strokeWidth={3.5}/><BulkT>{"OK, done"}</BulkT></button>
            </div>)}

          {/* Background colour: the usual last step. Passport-size output is already prepared, so only the backdrop is asked. */}
          {step === "background" && (<div>
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[color:var(--t-accent)] text-white"><Palette size={15}/></span>
                <div>
                  <p className="text-[14px] font-extrabold leading-tight"><BulkT>{"Choose the background colour"}</BulkT></p>
                  <p className="text-[11.5px] font-semibold text-[color:var(--t-ink-3)]"><BulkT>{"Tap a colour to choose the background"}</BulkT></p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {BG_SWATCHES.map((swatch) => {
                    const active = bgValue === swatch.hex.toUpperCase();
                    const lightSwatch = ["#FFFFFF", "#E5E7EB", "#BFDBFE"].includes(swatch.hex);
                    return (<button key={swatch.hex} type="button" onClick={() => chooseBackground(swatch.hex)} aria-pressed={active} className={`${tileBase} ${active ? tileOn : tileOff}`}>
                      {active && <Tick/>}
                      <span className="mt-1 flex h-10 w-10 items-center justify-center rounded-full border-2 border-[color:var(--k-C9B88F)]" style={{ backgroundColor: swatch.hex }}>
                        {active && <Check size={16} strokeWidth={3.5} className={lightSwatch ? "text-[color:var(--t-accent)]" : "text-white"}/>}
                      </span>
                      <span className="text-[12px] font-extrabold leading-tight"><BulkT>{swatch.name}</BulkT></span>
                      <span className="text-[10.5px] font-semibold leading-tight text-[color:var(--t-ink-3)]"><BulkT>{swatch.use}</BulkT></span>
                    </button>);
                })}
              </div>

              <div className={`mt-2 flex items-center gap-2 rounded-xl border-2 bg-[color:var(--t-card-2)] p-2 ${bgIsCustom ? "border-[color:var(--t-accent)] ring-2 ring-[color:var(--t-accent)]/20" : "border-[color:var(--t-line)]"}`}>
                <label title={t("Your own custom colour")} className="relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-[color:var(--t-line-2)]" style={{ background: bgIsCustom ? bgValue : "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)" }}>
                  <input type="color" value={/^#[0-9A-F]{6}$/i.test(bgDraft) ? bgDraft : "#FFFFFF"} onChange={(event) => { const value = event.target.value.toUpperCase(); setBgDraft(value); chooseBackground(value); }} className="absolute inset-0 h-full w-full cursor-pointer opacity-0"/>
                  {bgIsCustom && <Check size={16} strokeWidth={3.5} className="text-white drop-shadow"/>}
                </label>
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-bold leading-tight text-[color:var(--t-ink-3)]"><BulkT>{"Your own custom colour"}</BulkT></p>
                  <input type="text" value={bgDraft} maxLength={7} onChange={(event) => { const value = event.target.value.toUpperCase(); if (!/^#?[0-9A-F]{0,6}$/.test(value)) return; const withHash = value.startsWith("#") ? value : `#${value}`; setBgDraft(withHash); if (/^#[0-9A-F]{6}$/.test(withHash)) chooseBackground(withHash); }} aria-label={t("Your own custom colour")} className="mt-0.5 w-full rounded-md border border-[color:var(--t-line)] bg-white px-2 py-1 font-mono text-[13px] font-semibold text-[color:var(--t-ink)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"/>
                </div>
              </div>

              <button type="button" onClick={() => onDone()} className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#16A34A] py-3 text-[16px] font-extrabold text-white shadow-sm transition hover:bg-[#15803D] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A]/50"><Check size={18} strokeWidth={3.5}/><BulkT>{"OK, done"}</BulkT></button>

              <button type="button" onClick={() => setStep("size")} className="mt-2 w-full cursor-pointer rounded-lg py-1.5 text-[12.5px] font-bold text-[color:var(--t-ink-3)] underline underline-offset-2 transition hover:text-[color:var(--t-accent-dark)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"><BulkT>{"Change the photo size"}</BulkT></button>

              {footer}
            </div>)}

          {/* Optional step: photo size (reached from the background step) */}
          {step === "size" && (<div>
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[color:var(--t-accent)] text-white"><ImageIcon size={15}/></span>
                <div>
                  <p className="text-[14px] font-extrabold leading-tight"><BulkT>{"What photo size do you want?"}</BulkT></p>
                  <p className="text-[11.5px] font-semibold text-[color:var(--t-ink-3)]"><BulkT>{"Tap a picture to choose the size"}</BulkT></p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {BULK_SIZE_OPTIONS.map((option) => {
                    const isOriginal = option.id === ORIGINAL_SIZE_ID;
                    const active = isOriginal ? !sizeValue : sizeValue === option.id;
                    return (<button key={option.id} type="button" onClick={() => emit({ ...override, sizeId: isOriginal ? undefined : option.id })} aria-pressed={active} className={`${tileBase} ${active ? tileOn : tileOff}`}>
                      {active && <Tick/>}
                      <SizeShape option={option}/>
                      <span className="text-[12px] font-extrabold leading-tight">{t(option.label)}</span>
                      {option.value && (<span className="text-[11px] font-semibold leading-tight text-[color:var(--t-ink-3)]">{option.hint}</span>)}
                    </button>);
                })}
              </div>

              <button type="button" onClick={() => setMoreSizes((current) => !current)} className="mt-2 w-full cursor-pointer rounded-lg border border-[color:var(--t-line)] bg-[color:var(--t-card-2)] py-2 text-[13px] font-bold text-[color:var(--t-ink-2)] transition hover:bg-[color:var(--t-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"><BulkT>{moreSizes ? "Show fewer sizes" : "More sizes (university / job portal)"}</BulkT></button>
              {moreSizes && (<div className="mt-2 grid grid-cols-2 gap-2">
                  {BULK_ADMISSION_OPTIONS.map((option) => {
                      const active = sizeValue === option.id;
                      return (<button key={option.id} type="button" onClick={() => emit({ ...override, sizeId: option.id })} aria-pressed={active} className={`${tileBase} justify-center py-2 ${active ? tileOn : tileOff}`}>
                        {active && <Tick/>}
                        <span className="text-[12.5px] font-extrabold leading-tight">{option.label}</span>
                        <span className="text-[11px] font-semibold leading-tight text-[color:var(--t-ink-3)]">{option.hint}</span>
                      </button>);
                  })}
                </div>)}


              <button type="button" onClick={() => onDone()} className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#16A34A] py-3 text-[16px] font-extrabold text-white shadow-sm transition hover:bg-[#15803D] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A]/50"><Check size={18} strokeWidth={3.5}/><BulkT>{"OK, done"}</BulkT></button>

              {footer}
            </div>)}
        </div>
</div>);
}
