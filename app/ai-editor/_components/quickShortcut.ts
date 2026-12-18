// app/ai-editor/_components/quickShortcut.ts
// Shared by the dashboard "Quick photo" shortcut and the AI Editor page that receives its photo.
import { ADMISSION_PRESETS, presetLabel } from "./admissionSizes";
import { PASSPORT_SIZE_PRESETS } from "./passportSizes";

/** sessionStorage key used to hand the chosen size + photo from the dashboard to the AI Editor. */
export const QUICK_SHORTCUT_KEY = "sebalagbe:quick-photo-shortcut";

/** sessionStorage key: the dashboard result popup hands the finished photo to the AI Editor (opens it for edit + print). */
export const QUICK_OPEN_RESULT_KEY = "sebalagbe:quick-photo-open-result";

export type QuickSizeGroup = "passport" | "epass" | "visa" | "birth" | "admission";

export interface QuickSizeOption {
  /** Unique <option> value. */
  value: string;
  group: QuickSizeGroup;
  /** The size id the AI Editor understands (photoSizes[].id). */
  size: "Passport" | "E-Pass" | "Visa" | "Birth" | "Admission";
  /** Size text, e.g. "45×55 mm". */
  dims: string;
  passportSize?: string;
  visaSize?: string;
  admissionSize?: string;
}

// Same visa list as the AI Editor (visaSizesList in ai-editor/page.tsx).
const VISA_SIZES = ["35×45 mm", "2×2 inch", "40×60 mm", "40×50 mm", "40×40 mm", "50×50 mm", "50×70 mm", "33×48 mm", "35×50 mm", "36×47 mm", "38×48 mm", "50×60 mm"];

export const QUICK_SIZE_OPTIONS: QuickSizeOption[] = [
  ...PASSPORT_SIZE_PRESETS.map((preset): QuickSizeOption => ({
    value: `passport:${preset.label}`,
    group: "passport",
    size: "Passport",
    dims: preset.label,
    passportSize: preset.label,
  })),
  { value: "epass", group: "epass", size: "E-Pass", dims: "25×30 mm" },
  { value: "birth", group: "birth", size: "Birth", dims: "35×45 mm" },
  ...VISA_SIZES.map((label): QuickSizeOption => ({
    value: `visa:${label}`,
    group: "visa",
    size: "Visa",
    dims: label,
    visaSize: label,
  })),
  ...ADMISSION_PRESETS.map((preset): QuickSizeOption => ({
    value: `admission:${preset.id}`,
    group: "admission",
    size: "Admission",
    dims: `${preset.title} · ${preset.widthPx}×${preset.heightPx} px`,
    admissionSize: presetLabel(preset),
  })),
];
