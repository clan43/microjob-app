"use client";
import { ManualT as T } from "./manualEditorI18n";
import { useManualEditor } from "./EditorProvider";

type AdjustmentRow = {
  label: string;
  value: number;
  setter: (value: number) => void;
  min: number;
  max: number;
  suffix?: string;
};

/** Step 4: simple sliders. 0 always means "no change". The download part lives in DownloadPanel. */
export default function AdjustmentsPanel() {
  const {
    brightness,
    contrast,
    saturation,
    sharp,
    hue,
    sepia,
    grayscale,
    setBrightness,
    setContrast,
    setSaturation,
    setSharp,
    setHue,
    setSepia,
    setGrayscale,
  } = useManualEditor();

  const rows: AdjustmentRow[] = [
    { label: "Brightness", value: brightness, setter: setBrightness, min: -100, max: 100, suffix: "%" },
    { label: "Contrast", value: contrast, setter: setContrast, min: -100, max: 100, suffix: "%" },
    { label: "Saturation", value: saturation, setter: setSaturation, min: -100, max: 100, suffix: "%" },
    { label: "Sharpness", value: sharp, setter: setSharp, min: -100, max: 100, suffix: "%" },
    { label: "Hue", value: hue, setter: setHue, min: -180, max: 180, suffix: "°" },
  ];

  const changed = brightness || contrast || saturation || sharp || hue || sepia || grayscale;

  const resetAdjustments = () => {
    setBrightness(0);
    setContrast(0);
    setSaturation(0);
    setSharp(0);
    setHue(0);
    setSepia(0);
    setGrayscale(0);
  };

  return (
    <div className="text-[color:var(--t-ink)]">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[12.5px] text-[color:var(--t-ink-3)]"><T>Slide left or right. 0 means no change.</T></p>
        <button
          type="button"
          onClick={resetAdjustments}
          disabled={!changed}
          className="shrink-0 rounded-lg border border-[color:var(--t-line)] bg-[color:var(--t-card)] px-2.5 py-1 text-[12px] font-extrabold text-[color:var(--t-accent-dark)] hover:bg-[color:var(--t-hover)] disabled:opacity-40"
        >
          <T>Reset</T>
        </button>
      </div>

      {rows.map(({ label, value, setter, min, max, suffix }) => (
        <div key={label} className="mb-3">
          <div className="flex items-center justify-between text-[14px] font-bold text-[color:var(--t-ink)]">
            <span><T>{label}</T></span>
            <span className={value === 0 ? "text-[#8A7A5E]" : "text-[color:var(--t-accent)]"}>{value}{suffix}</span>
          </div>
          <input type="range" min={min} max={max} step={1} value={value} onChange={(event) => setter(Number(event.target.value))} className="h-5 w-full cursor-pointer accent-[color:var(--t-accent)]" />
        </div>
      ))}

      <details className="rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-3">
        <summary className="text-[14px] font-extrabold text-[color:var(--t-ink-2)]"><T>Creative filters</T></summary>
        <div className="mt-3 space-y-3">
          <div>
            <div className="flex items-center justify-between text-[14px] font-bold text-[color:var(--t-ink)]"><label htmlFor="manual-sepia"><T>Sepia</T></label><span className="text-[color:var(--t-accent)]">{sepia}%</span></div>
            <input id="manual-sepia" type="range" min={0} max={100} value={sepia} onChange={(event) => setSepia(Number(event.target.value))} className="h-5 w-full accent-[color:var(--t-accent)]" />
          </div>
          <div>
            <div className="flex items-center justify-between text-[14px] font-bold text-[color:var(--t-ink)]"><label htmlFor="manual-grayscale"><T>Black &amp; White</T></label><span className="text-[color:var(--t-accent)]">{grayscale}%</span></div>
            <input id="manual-grayscale" type="range" min={0} max={100} value={grayscale} onChange={(event) => setGrayscale(Number(event.target.value))} className="h-5 w-full accent-[color:var(--t-accent)]" />
          </div>
        </div>
      </details>
    </div>
  );
}
