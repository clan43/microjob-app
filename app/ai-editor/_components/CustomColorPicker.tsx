"use client";
import React, { useEffect, useState } from "react";
import { Pipette } from "lucide-react";

type Hsv = { h: number; s: number; v: number };
const HEX = /^#[0-9A-F]{6}$/i;

const hexToRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const rgbToHex = (rgb: number[]) => "#" + rgb.map((n) => Math.round(n).toString(16).padStart(2, "0")).join("").toUpperCase();

function hexToHsv(hex: string): Hsv {
  const [r, g, b] = hexToRgb(hex).map((n) => n / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
}

function hsvToHex({ h, s, v }: Hsv) {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)));
  };
  return rgbToHex([f(5), f(3), f(1)]);
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** Full colour picker shown inline (dropdown style), no second browser popup needed. */
export default function CustomColorPicker({ value, onChange, onDone }: { value: string; onChange: (hex: string) => void; onDone: () => void }) {
  const valid = HEX.test(value);
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(valid ? value : "#8B1E1E"));
  const [hasDropper, setHasDropper] = useState(false);

  useEffect(() => setHasDropper("EyeDropper" in window), []);
  // Follow outside changes, but keep the hue while dragging through grey/black.
  useEffect(() => {
    if (HEX.test(value)) setHsv((cur) => (hsvToHex(cur) === value.toUpperCase() ? cur : hexToHsv(value)));
  }, [value]);

  const apply = (next: Hsv) => {
    setHsv(next);
    onChange(hsvToHex(next));
  };
  const pickArea = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    apply({ h: hsv.h, s: clamp((e.clientX - box.left) / box.width), v: 1 - clamp((e.clientY - box.top) / box.height) });
  };
  const useDropper = async () => {
    try {
      const Dropper = (window as any).EyeDropper;
      const result = await new Dropper().open();
      onChange(String(result.sRGBHex).toUpperCase());
    } catch {
      // The user pressed Escape: keep the current colour.
    }
  };
  const rgb = hexToRgb(valid ? value : hsvToHex(hsv));
  const field = "w-full min-w-0 rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-center text-sm text-stone-900 focus:border-[color:var(--t-accent)] focus:outline-none";

  return (
    <div className="mt-2 rounded-2xl border border-stone-200 bg-white/70 p-2.5">
      <div
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pickArea(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) pickArea(e);
        }}
        className="relative h-[150px] w-full cursor-crosshair touch-none rounded-xl"
        style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hsv.h} 100% 50%))` }}
      >
        <span
          className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_3px_rgba(0,0,0,0.7)]"
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }}
        />
      </div>

      <div className="mt-2.5 flex items-center gap-2.5">
        {hasDropper && (
          <button type="button" onClick={useDropper} title="ছবি থেকে রং তুলুন" aria-label="ছবি থেকে রং তুলুন" className="shrink-0 cursor-pointer rounded-lg border border-stone-200 bg-white p-1.5 text-stone-700 hover:border-stone-400">
            <Pipette size={16} />
          </button>
        )}
        <span className="h-8 w-8 shrink-0 rounded-full border border-stone-300" style={{ backgroundColor: rgbToHex(rgb) }} />
        <input
          type="range"
          min={0}
          max={359}
          value={Math.round(hsv.h)}
          onChange={(e) => apply({ ...hsv, h: Number(e.target.value) })}
          aria-label="রঙের ধরন"
          className="h-3 w-full cursor-pointer appearance-none rounded-full [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-stone-800"
          style={{ background: "linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)" }}
        />
      </div>

      <div className="mt-2.5 grid grid-cols-[1.6fr_1fr_1fr_1fr] gap-1.5 text-center text-[11px] font-semibold text-stone-500">
        <label>
          <input
            value={value}
            onChange={(e) => {
              const next = e.target.value.toUpperCase().replace(/^#?/, "#");
              if (/^#[0-9A-F]{0,6}$/.test(next)) onChange(next);
            }}
            onBlur={() => {
              if (!HEX.test(value)) onChange(hsvToHex(hsv));
            }}
            className={`${field} font-mono`}
          />
          HEX
        </label>
        {["R", "G", "B"].map((name, i) => (
          <label key={name}>
            <input
              inputMode="numeric"
              value={rgb[i]}
              onChange={(e) => {
                const next = [...rgb];
                next[i] = Math.min(255, Number(e.target.value.replace(/\D/g, "")));
                onChange(rgbToHex(next));
              }}
              className={field}
            />
            {name}
          </label>
        ))}
      </div>

      <button type="button" onClick={onDone} className="mt-2 w-full cursor-pointer rounded-xl bg-[color:var(--t-accent)] py-2 text-sm font-bold text-white">
        ঠিক আছে
      </button>
    </div>
  );
}
