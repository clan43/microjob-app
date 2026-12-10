"use client";
import { AiT, useAiEditorText } from "./aiEditorI18n";
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  RefreshCw,
  Sparkles,
  Check,
  Palette,
  X,
  Loader2,
  Ban,
  Search,
  ListChecks,
  ChevronDown,
} from "lucide-react";
import { EDITING_GUIDE_CATEGORIES, EDITING_GUIDES, isOptionEntry } from "./editingGuides";
import TiePicker, { canHaveTie, getTieFromGuides, withTie } from "./TiePicker";
import GuideIcon from "./GuideIcon";
import PhotoSizeIcon from "./PhotoSizeIcon";
import AdmissionPicker from "./AdmissionPicker";
import { CLOTHING_NAMES, CLOTHING_CATEGORIES, clothingIndexesFor, type ClothingCategoryId } from "./clothingStyles";
import { JerseyOptionsPanel } from "./JerseyOptionsPanel";
import { EMPTY_JERSEY, jerseySportOf, type JerseyOptions } from "./jerseyData";
import AiEditorVideoGuide from "./AiEditorVideoGuide";
import { DEFAULT_DUAL_SIZE, DUAL_CUSTOM_ID, DUAL_SIZE_PRESETS, buildCustomDualLabel, isPresetDualLabel, type DualUnit } from "./dualSizes";
import { DEFAULT_PASSPORT_SIZE, PASSPORT_CUSTOM_ID, PASSPORT_SIZE_PRESETS, buildCustomPassportLabel, isPresetPassportLabel, type PassportUnit } from "./passportSizes";
export interface PhotoSizeOption {
  id: string;
  label: string;
  tooltip?: string;
}
export interface VisaSizeOption {
  label: string;
}
export interface BgColorOption {
  type?: string;
  className?: string;
  value?: string;
}
export interface GenerationSettingsProps {
  photoSizes?: PhotoSizeOption[];
  selectedSize?: string;
  handleSizeClick?: (id: string) => void;
  showVisaPopup?: boolean;
  setShowVisaPopup?: (show: boolean) => void;
  visaSizesList?: VisaSizeOption[];
  showAdmissionPopup?: boolean;
  setShowAdmissionPopup?: (show: boolean) => void;
  selectedAdmissionLabel?: string;
  setSelectedAdmissionLabel?: (label: string) => void;
  selectedVisaSize?: string;
  setSelectedVisaSize?: (size: string) => void;
  /** Passport mode: size label of ONE passport photo (e.g. "45×55 mm"). */
  selectedPassportSize?: string;
  setSelectedPassportSize?: (size: string) => void;
  setSelectedSize?: (size: string) => void;
  isDualMode?: boolean;
  exitDualMode?: (nextSize?: string) => void;
  /** Dual mode: size label of the whole two-person photo (e.g. "90×55 mm"). */
  dualSizeLabel?: string;
  setDualSizeLabel?: (label: string) => void;
  /** Dual mode: whether the left / right person's photo has been uploaded (drives the step guide + checklist). */
  hasLeftImage?: boolean;
  hasRightImage?: boolean;
  /** Dual mode: tells the page which guide step is open (so it can highlight the matching photo box). */
  onDualStepChange?: (step: number) => void;
  backgroundColors?: BgColorOption[];
  selectedBg?: number;
  setSelectedBg?: (bg: number) => void;
  /** Optional free-text scene backdrop (e.g. warm home with golden fairy lights). */
  sceneBackground?: string;
  setSceneBackground?: (text: string) => void;
  setShowColorPicker?: React.Dispatch<React.SetStateAction<boolean>>;
  showColorPicker?: boolean;
  customBgColor?: string;
  setCustomBgColor?: (color: string) => void;
  selectedClothing?: number;
  setSelectedClothing?: (clothing: number) => void;
  selectedClothingColor?: string;
  setSelectedClothingColor?: (color: string) => void;
  /** Country jersey choices (country, home/away, name, number) for the Football / Cricket Jersey. */
  jerseyOptions?: JerseyOptions;
  setJerseyOptions?: (value: JerseyOptions) => void;
  leftClothing?: number;
  setLeftClothing?: (clothing: number) => void;
  rightClothing?: number;
  setRightClothing?: (clothing: number) => void;
  /** Readymade couple picked: left clothing = the man's outfit, right clothing = the woman's outfit (by gender, not by side). */
  coupleByRole?: boolean;
  setCoupleByRole?: (value: boolean) => void;
  leftClothingColor?: string;
  setLeftClothingColor?: (color: string) => void;
  rightClothingColor?: string;
  setRightClothingColor?: (color: string) => void;
  colorPickerRef?: React.RefObject<HTMLDivElement | null>;
  visaPopupRef?: React.RefObject<HTMLDivElement | null>;
  onGenerate?: () => void;
  /** Opens the step-by-step setup guide (shown above the Generate button). */
  onOpenSetupWizard?: () => void;
  isGenerating?: boolean;
  onEditingGuidesChange?: (guides: string[]) => void;
  /** Lets another part of the page (the setup wizard) replace the selected editing guides. */
  applyGuidesSignal?: { id: number; guides: string[] } | null;
  onResetSettings?: () => void;
}
// Quick tiles follow the same order as the full library: top of the head -> chin,
// then whole-face and whole-photo essentials. (Change the order here freely.)
const QUICK_EDITING_GUIDES = [
  // Only situational choices live here. The edits that suit ~90% of photos (clean face in the person's own
  // skin color, bright eyes, stray hair, exposure, head straightening...) are always applied by the backend
  // prompt (see AUTO_APPLIED_GUIDES), so the user never has to tick them. Everything is still in "Browse all".
  "Neat Short Haircut",
  "Black Hair Color",
  "Cover Gray Hair",
  "Clean Shave",
  "Tidy Facial Hair",
  "Enhance Eyebrows",
  "Fair & Bright Skin",
  "Keep Marks",
  "Glow & Makeup",
  "Reduce Glasses Glare",
  "Keep Earrings",
  "Keep Nose Pin",
  "Studio Straight Pose",
];
// When the screen is short, only the most important quick guides stay on the panel (in this order);
// the rest move into the "Browse all editing guides" popup. Change the order here freely.
const GUIDE_PRIORITY = [
  "Fair & Bright Skin",
  "Neat Short Haircut",
  "Clean Shave",
  "Black Hair Color",
  "Cover Gray Hair",
  "Keep Earrings",
  "Keep Nose Pin",
  "Studio Straight Pose",
  "Tidy Facial Hair",
  "Glow & Makeup",
  "Enhance Eyebrows",
  "Keep Marks",
  "Reduce Glasses Glare",
];
const guideRank = (item: string) => {
  const i = GUIDE_PRIORITY.indexOf(item);
  return i === -1 ? 99 : i + 1;
};
export const CLOTHING_COLORS = [
  { name: "White", hex: "#FFFFFF" },
  { name: "Black", hex: "#1E1E1E" },
  { name: "Red", hex: "#EF4444" },
  { name: "Blue", hex: "#3B82F6" },
  { name: "Green", hex: "#22C55E" },
  { name: "Navy", hex: "#1E3A8A" },
  { name: "Gray", hex: "#6B7280" },
  { name: "Brown", hex: "#78350F" },
  { name: "Yellow", hex: "#FACC15" },
  { name: "Pink", hex: "#EC4899" },
  { name: "Purple", hex: "#A855F7" },
  { name: "Orange", hex: "#F97316" },
  { name: "Maroon", hex: "#881337" },
  { name: "Teal", hex: "#0D9488" },
  { name: "Sky Blue", hex: "#0EA5E9" },
  { name: "Olive", hex: "#65A30D" },
  { name: "Beige", hex: "#E5E7EB" },
  { name: "Amber", hex: "#F59E0B" },
  { name: "Magenta", hex: "#C026D3" },
  { name: "Cyan", hex: "#06B6D4" },
];
const RECOLOR_PALETTE: Record<number, string[]> = {
  14: ["#8FAFD6", "#BFD4EE"],
  15: ["#0A0A0F", "#1B1B22"],
  16: ["#374151", "#4B5563"],
  17: ["#1F2937", "#374151"],
  18: ["#4B5563", "#6B7280"],
  19: ["#5B2323", "#7C3A3A"],
  20: ["#6B563D", "#8B7355"],
  21: ["#334155", "#475569"],
  22: ["#3F5F94", "#5B7DB1"],
  23: ["#18181B", "#27272A"],
  24: ["#36402A", "#4D5A3A"],
  25: ["#A88A5E", "#C9A87C"],
  26: ["#27272A", "#3F3F46"],
  27: ["#E39BB4", "#F3C4D4"],
  28: ["#CBD5E1"],
  29: ["#0F766E", "#14B8A6"],
  30: ["#CBD5E1"],
  31: ["#0F2744", "#1E3A5F"],
  32: ["#111A33", "#1E2A4A"],
  33: ["#7DD3FC", "#BAE6FD"],
  34: ["#172554", "#1E3A8A"],
  35: ["#111827", "#1F2937"],
  36: ["#5A1220", "#7C1D2E"],
  37: ["#D9C79F", "#F5E9D0"],
  38: ["#4B5563", "#6B7280"],
  39: ["#5F9276", "#8FB8A0"],
  40: ["#1F3547", "#2F4B63"],
  41: ["#1F6B6B", "#2E8B8B"],
  42: ["#8E1244", "#C2185B"],
  43: ["#5B21B6", "#7C3AED"],
  44: ["#111111", "#1B1B1B"],
  45: ["#94A3B8", "#64748B"],
  46: ["#D1D5DB"],
  47: ["#7F1D1D", "#B91C1C"],
  48: ["#EC4899", "#F9A8D4"],
  49: ["#991B1B", "#DC2626"],
  50: ["#F59E0B", "#FDE68A"],
  51: ["#D6C39A", "#F3E8D0"],
  52: ["#0D9488", "#115E59"],
  53: ["#9A3412", "#EA580C"],
  54: ["#F3E5C0"],
  55: ["#B3121E", "#7E0C14"],
  56: ["#F4F1EA"],
  57: ["#2E7D8C"],
  58: ["#E58A1F", "#B5600E"],
  59: ["#6A0F25", "#3F0716"],
  60: ["#C9971F", "#7A5A0E"],
  61: ["#2F6DB5", "#16406F"],
  62: ["#6D1B7B", "#3E0F47"],
  63: ["#16418C", "#0A2559"],
  64: ["#F4F6F8", "#C3CAD3"],
  65: ["#C9301C", "#8C1B0D"],
  66: ["#1B1B22"],
  67: ["#0F0F14"],
  68: ["#F97316", "#C2570C"],
  69: ["#13294B", "#0B1B33"],
  70: ["#0E8A4F"],
  71: ["#1D4ED8"],
  72: ["#F8F8F5", "#D5D5CE"],
  73: ["#101018"],
  74: ["#7A1030"],
  75: ["#3C4658", "#2A3140"],
  76: ["#2E5D3A"],
  77: ["#F2EEE3"],
  78: ["#9E1B1B", "#5B0F0F"],
  79: ["#B8C2CC", "#7E8A96"],
  80: ["#2B1B3A"],
  81: ["#F5F1E6"],
  82: ["#4F7FB0", "#2F5A85"],
  83: ["#1B1B2E", "#B3122A"],
  0: [
    "#A0B7D8",
    "#6F86AE",
    "#EEEEEE",
    "#ADC2E6",
    "#F4F4F4",
    "#C5D4F3",
    "#F6F6F6",
    "#FBFBFB",
    "#A5BEEA",
    "#DDE8FB",
  ],
  1: ["#E53935"],
  2: [
    "#A0B7D8",
    "#6F86AE",
    "#171D2D",
    "#243056",
    "#ADC2E6",
    "#262D3F",
    "#161D33",
  ],
  3: [
    "#A0B7D8",
    "#6F86AE",
    "#171D2D",
    "#243056",
    "#ADC2E6",
    "#0D1426",
    "#161D33",
    "#272F49",
    "#B7CDED",
    "#9AB6D8",
    "#C7D8FF",
    "#97AED3",
    "#AABDE2",
    "#DEE9FF",
    "#C4D5F7",
  ],
  4: ["#6F0D0C", "#951C1E", "#1B0B0C"],
  5: [
    "#121212",
    "#8D0307",
    "#0F0F0E",
    "#8C0005",
    "#0A0B0A",
    "#A23034",
    "#A63B3E",
    "#8E050A",
    "#0A0A0A",
    "#A83D41",
    "#131311",
    "#080806",
    "#930F14",
    "#050505",
    "#050605",
    "#A12E32",
    "#040403",
    "#A43639",
    "var(--k-131211)",
    "#070706",
  ],
  6: ["#EAEAEA", "#D6D6D6"],
  7: ["#6F0D0C", "#951C1E"],
  8: ["#243056", "#3B5BDB"],
  9: ["#AED3FF", "#91C2F2", "#1A5B87", "#3776AA", "#D4ECFF", "#2E81AF"],
  10: ["#444A51", "#383D44", "#1C222B", "#080C14", "#20252B", "#DAE1E5"],
  11: ["#B969FF", "#5C5CFF", "#CB83FF"],
  12: ["#3131DB", "#3B3BEA", "#5C5CFF", "#4E4EF9"],
  13: [
    "#A7A9AB",
    "#3776AA",
    "#2F3033",
    "#AED3FF",
    "#134B70",
    "#D8D8D8",
    "#6FA6DD",
  ],
};
const rawSvgCache = new Map<number, string>();
const recoloredSvgCache = new Map<string, string>();
function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
function hexToRgb(hex: string) {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}
function rgbToHex(r: number, g: number, b: number) {
  const toHex = (value: number) =>
    Math.round(clamp(value, 0, 255))
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}
function rgbToHsl(r: number, g: number, b: number) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
  if (delta !== 0) {
    switch (max) {
      case r:
        h = 60 * (((g - b) / delta) % 6);
        break;
      case g:
        h = 60 * ((b - r) / delta + 2);
        break;
      default:
        h = 60 * ((r - g) / delta + 4);
        break;
    }
  }
  if (h < 0) h += 360;
  return { h, s, l };
}
function hslToRgb(h: number, s: number, l: number) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = c;
    g = x;
    b = 0;
  } else if (h < 120) {
    r = x;
    g = c;
    b = 0;
  } else if (h < 180) {
    r = 0;
    g = c;
    b = x;
  } else if (h < 240) {
    r = 0;
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    g = 0;
    b = c;
  } else {
    r = c;
    g = 0;
    b = x;
  }
  return {
    r: (r + m) * 255,
    g: (g + m) * 255,
    b: (b + m) * 255,
  };
}
function recolorHex(sourceHex: string, targetHex: string) {
  const source = hexToRgb(sourceHex);
  const target = hexToRgb(targetHex);
  const sourceHsl = rgbToHsl(source.r, source.g, source.b);
  const targetHsl = rgbToHsl(target.r, target.g, target.b);
  const saturation = targetHsl.s === 0 ? 0 : clamp(targetHsl.s * 0.96, 0, 1);
  const rgb = hslToRgb(targetHsl.h, saturation, clamp(sourceHsl.l, 0.08, 0.97));
  return rgbToHex(rgb.r, rgb.g, rgb.b);
}
function recolorSvgMarkup(
  svg: string,
  clothingIndex: number,
  targetColor: string,
) {
  const palette = RECOLOR_PALETTE[clothingIndex] ?? [];
  let result = svg;
  for (const sourceColor of palette) {
    const replacement = recolorHex(sourceColor, targetColor);
    const safeSource = sourceColor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    result = result.replace(new RegExp(safeSource, "gi"), replacement);
  }
  return result;
}
const MAX_RECOLORED_SVG_CACHE_ENTRIES = 24;
function svgToObjectUrl(svg: string) {
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  return URL.createObjectURL(blob);
}
async function getRecoloredSvgUrl(clothingIndex: number, targetColor: string) {
  const cacheKey = `${clothingIndex}:${targetColor.toUpperCase()}`;
  const cachedUrl = recoloredSvgCache.get(cacheKey);
  if (cachedUrl) {
    // Refresh insertion order so this small cache behaves like an LRU cache.
    recoloredSvgCache.delete(cacheKey);
    recoloredSvgCache.set(cacheKey, cachedUrl);
    return cachedUrl;
  }
  let rawSvg = rawSvgCache.get(clothingIndex);
  if (!rawSvg) {
    const response = await fetch(`/icons/clothing-${clothingIndex + 1}.svg`, {
      cache: "force-cache",
    });
    if (!response.ok) {
      throw new Error(`Could not load clothing-${clothingIndex + 1}.svg`);
    }
    rawSvg = await response.text();
    rawSvgCache.set(clothingIndex, rawSvg);
  }
  const recolored = recolorSvgMarkup(rawSvg, clothingIndex, targetColor);
  const objectUrl = svgToObjectUrl(recolored);
  if (recoloredSvgCache.size >= MAX_RECOLORED_SVG_CACHE_ENTRIES) {
    const oldestEntry = recoloredSvgCache.entries().next().value;
    if (oldestEntry) {
      const [oldestKey, oldestUrl] = oldestEntry;
      recoloredSvgCache.delete(oldestKey);
      URL.revokeObjectURL(oldestUrl);
    }
  }
  recoloredSvgCache.set(cacheKey, objectUrl);
  return objectUrl;
}

/* ---- Background scene picker: options + SVG artwork (no emoji) ---- */
const SCENE_OPTIONS: { id: string; bn: string; text: string }[] = [
  { id: "studio", bn: "স্টুডিও আলো", text: "a professional photo studio with a soft warm-grey backdrop, gentle light falloff and a smooth blurred studio glow" },
  { id: "fairy", bn: "ফেয়ারি লাইট", text: "a cozy warm living room at golden hour with soft golden fairy lights and warm bokeh glowing in the background, with a blurred sofa and a small round table" },
  { id: "wedding", bn: "বিয়ের মঞ্চ", text: "an elegant Bengali wedding stage decorated with marigold and jasmine flowers and warm golden string lights, softly blurred" },
  { id: "flowerwall", bn: "ফুলের দেয়াল", text: "a beautiful wall covered with fresh pink and white flowers and green leaves, softly blurred" },
  { id: "garden", bn: "সবুজ বাগান", text: "a lush green garden in soft morning light with gently blurred trees and flowers" },
  { id: "sunset", bn: "সূর্যাস্ত", text: "a romantic sunset sky in warm orange and pink tones with a softly blurred horizon" },
  { id: "sky", bn: "নীল আকাশ", text: "a bright clear blue sky with soft white clouds and gentle daylight, softly blurred" },
  { id: "river", bn: "নদীর ধার", text: "a calm riverside in soft golden afternoon light with gently blurred water, green banks and trees" },
];

function SceneArt({ id }: { id: string }) {
  const common = { viewBox: "0 0 120 74", width: "100%", height: "100%", preserveAspectRatio: "xMidYMid slice", "aria-hidden": true } as const;
  switch (id) {
    case "studio":
      return (
        <svg {...common}>
          <defs><radialGradient id="sc-studio" cx="50%" cy="40%" r="70%"><stop offset="0" stopColor="#f3ece1" /><stop offset="1" stopColor="#b9b0a3" /></radialGradient></defs>
          <rect width="120" height="74" fill="url(#sc-studio)" />
          <ellipse cx="60" cy="74" rx="55" ry="10" fill="#9d9488" opacity=".35" />
          <circle cx="60" cy="30" r="12" fill="#d9cfc0" /><path d="M36 74c2-20 14-26 24-26s22 6 24 26z" fill="#d9cfc0" />
        </svg>
      );
    case "fairy":
      return (
        <svg {...common}>
          <rect width="120" height="74" fill="#5a3b25" />
          <rect width="120" height="74" fill="#8a5a33" opacity=".55" />
          <path d="M0 14 Q30 30 60 14 T120 14" fill="none" stroke="#3a2415" strokeWidth="1.2" />
          {[8, 24, 40, 56, 72, 88, 104].map((x, i) => (
            <g key={x}><circle cx={x} cy={i % 2 ? 26 : 22} r="9" fill="#ffd36b" opacity=".25" /><circle cx={x} cy={i % 2 ? 26 : 22} r="3.4" fill="#ffe08a" /></g>
          ))}
          <rect x="6" y="48" width="44" height="26" rx="6" fill="#3d2514" opacity=".8" />
          <circle cx="92" cy="54" r="12" fill="#3d2514" opacity=".8" />
        </svg>
      );
    case "wedding":
      return (
        <svg {...common}>
          <rect width="120" height="74" fill="#7a1f2b" />
          <path d="M20 74V30a40 40 0 0 1 80 0v44" fill="none" stroke="#f4b63e" strokeWidth="4" />
          <path d="M30 74V32a30 30 0 0 1 60 0v42" fill="#a52a3a" />
          {Array.from({ length: 13 }).map((_, i) => (
            <circle key={i} cx={20 + i * 6.7} cy={i < 6 ? 52 - i * 7 : 10 + (i - 6) * 7} r="3.4" fill="#ffb627" />
          ))}
          <rect x="0" y="62" width="120" height="12" fill="#f4b63e" opacity=".85" />
        </svg>
      );
    case "flowerwall":
      return (
        <svg {...common}>
          <rect width="120" height="74" fill="#6aa56a" />
          {[[12,12],[34,8],[58,14],[82,8],[106,14],[22,34],[46,30],[70,36],[94,30],[10,56],[34,58],[58,54],[82,60],[108,54]].map(([x,y],i)=> (
            <g key={i}>
              {[0,72,144,216,288].map((a)=> <ellipse key={a} cx={x} cy={y-6} rx="3.6" ry="5.6" fill={i%2? "#fff4f6":"#f7a8c0"} transform={`rotate(${a} ${x} ${y})`} />)}
              <circle cx={x} cy={y} r="2.6" fill="#f6c84c" />
            </g>
          ))}
        </svg>
      );
    case "garden":
      return (
        <svg {...common}>
          <defs><linearGradient id="sc-garden" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#bfe3f2" /><stop offset=".55" stopColor="#dff0c8" /></linearGradient></defs>
          <rect width="120" height="74" fill="url(#sc-garden)" />
          <circle cx="30" cy="30" r="20" fill="#4e9a52" /><rect x="28" y="40" width="4" height="22" fill="#6b4a2b" />
          <circle cx="86" cy="26" r="24" fill="#3f8a47" /><rect x="84" y="40" width="4" height="24" fill="#6b4a2b" />
          <rect y="58" width="120" height="16" fill="#5fae5a" />
          {[14,36,58,78,100].map((x)=> <circle key={x} cx={x} cy="66" r="2.6" fill="#f06a8f" />)}
        </svg>
      );
    case "sunset":
      return (
        <svg {...common}>
          <defs><linearGradient id="sc-sunset" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6a4c93" /><stop offset=".5" stopColor="#f58a5b" /><stop offset="1" stopColor="#ffd38a" /></linearGradient></defs>
          <rect width="120" height="74" fill="url(#sc-sunset)" />
          <circle cx="60" cy="52" r="15" fill="#fff0b8" />
          <rect y="54" width="120" height="20" fill="#3a2a4d" opacity=".85" />
        </svg>
      );
    case "sky":
      return (
        <svg {...common}>
          <defs><linearGradient id="sc-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2f7fd1" /><stop offset="1" stopColor="#a9d8f5" /></linearGradient></defs>
          <rect width="120" height="74" fill="url(#sc-sky)" />
          <g fill="#fff"><ellipse cx="30" cy="30" rx="18" ry="8" /><ellipse cx="44" cy="26" rx="12" ry="8" /><ellipse cx="86" cy="48" rx="22" ry="9" /><ellipse cx="100" cy="43" rx="12" ry="8" /></g>
        </svg>
      );
    case "river":
      return (
        <svg {...common}>
          <defs><linearGradient id="sc-river" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe6a8" /><stop offset="1" stopColor="#bfe0ee" /></linearGradient></defs>
          <rect width="120" height="74" fill="url(#sc-river)" />
          <path d="M0 30 L22 18 L44 30 L70 14 L96 30 L120 20 V40 H0z" fill="#6fae7a" />
          <rect y="38" width="120" height="36" fill="#6db7d6" />
          <path d="M8 50h28M52 58h40M20 66h24M76 48h30" stroke="#e8f6fb" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    default:
      return <svg {...common}><rect width="120" height="74" fill="#e7e0d5" /></svg>;
  }
}

export function RawSvgClothingPreview({
  index,
  selected,
  color,
  alt,
}: {
  index: number;
  selected: boolean;
  color?: string;
  alt: string;
}) {
  const originalSrc = `/icons/clothing-${index + 1}.svg`;
  const [displaySrc, setDisplaySrc] = useState(originalSrc);
  const [isReady, setIsReady] = useState(!selected);
  useEffect(() => {
    let cancelled = false;
    if (!selected || !color) {
      setDisplaySrc(originalSrc);
      setIsReady(true);
      return;
    }
    setIsReady(false);
    getRecoloredSvgUrl(index, color)
      .then((url) => {
        if (!cancelled) {
          setDisplaySrc(url);
          setIsReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDisplaySrc(originalSrc);
          setIsReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [index, originalSrc, selected, color]);
  return (
    <div className="relative w-full h-full overflow-hidden rounded-lg bg-transparent">
      <img
        src={displaySrc}
        alt={alt}
        draggable={false}
        className={`w-full h-full object-contain rounded-lg transition-opacity duration-150 ${isReady ? "opacity-100" : "opacity-80"}`}
      />
    </div>
  );
}
export default function GenerationSettings({
  photoSizes = [],
  selectedSize = "",
  handleSizeClick = () => {},
  showVisaPopup = false,
  setShowVisaPopup = () => {},
  visaSizesList = [],
  showAdmissionPopup = false,
  setShowAdmissionPopup = () => {},
  selectedAdmissionLabel = "",
  setSelectedAdmissionLabel = () => {},
  selectedVisaSize = "",
  setSelectedVisaSize = () => {},
  selectedPassportSize = DEFAULT_PASSPORT_SIZE,
  setSelectedPassportSize = () => {},
  setSelectedSize = () => {},
  isDualMode = false,
  exitDualMode = () => {},
  dualSizeLabel = DEFAULT_DUAL_SIZE,
  setDualSizeLabel = () => {},
  hasLeftImage = true,
  hasRightImage = true,
  onDualStepChange,
  backgroundColors = [],
  selectedBg = 0,
  setSelectedBg = () => {},
  sceneBackground = "",
  setSceneBackground = () => {},
  setShowColorPicker = () => {},
  showColorPicker = false,
  customBgColor = "#FFFFFF",
  setCustomBgColor = () => {},
  selectedClothing = 0,
  setSelectedClothing = () => {},
  selectedClothingColor = "#EF4444",
  setSelectedClothingColor,
  jerseyOptions = EMPTY_JERSEY,
  setJerseyOptions,
  leftClothing = 0,
  setLeftClothing = () => {},
  rightClothing = 0,
  setRightClothing = () => {},
  coupleByRole = false,
  setCoupleByRole = () => {},
  leftClothingColor = "#EF4444",
  setLeftClothingColor,
  rightClothingColor = "#EF4444",
  setRightClothingColor,
  colorPickerRef,
  visaPopupRef,
  onGenerate = () => {},
  onOpenSetupWizard,
  isGenerating = false,
  onEditingGuidesChange,
  applyGuidesSignal = null,
  onResetSettings,
}: GenerationSettingsProps) {
  const { t } = useAiEditorText();
  // Size popups (Visa / Admission) open right under the button that was clicked.
  const sizeBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const getSizePopupPos = (id: string, maxWidth: number) => {
    const btn = sizeBtnRefs.current[id];
    const parent = btn?.offsetParent as HTMLElement | null;
    if (!btn || !parent) return { left: 0, top: 85, width: maxWidth, arrow: 40 };
    const width = Math.min(maxWidth, parent.clientWidth);
    const center = btn.offsetLeft + btn.offsetWidth / 2;
    const left = Math.max(0, Math.min(parent.clientWidth - width, center - width / 2));
    return { left, top: btn.offsetTop + btn.offsetHeight + 8, width, arrow: center - left };
  };
  const [showClothingColorPicker, setShowClothingColorPicker] = useState(false);
  const [sceneOpen, setSceneOpen] = useState(false);
  useEffect(() => {
    const clearEditorPreviewCache = () => {
      // These blob URLs are editor-local previews, not persistent user files.
      for (const objectUrl of recoloredSvgCache.values()) {
        URL.revokeObjectURL(objectUrl);
      }
      recoloredSvgCache.clear();
      rawSvgCache.clear();
    };
    window.addEventListener("beforeunload", clearEditorPreviewCache);
    return () => {
      window.removeEventListener("beforeunload", clearEditorPreviewCache);
      clearEditorPreviewCache();
    };
  }, []);
  // Where the colour popup sits: right next to the clothing tile that was clicked.
  const [clothingPopupPos, setClothingPopupPos] = useState<{
    left: number;
    top?: number;
    bottom?: number;
    caretX: number;
    above: boolean;
  }>({ left: 0, top: 0, caretX: 24, above: false });
  const clothingPopupRef = useRef<HTMLDivElement>(null);
  const popupScrollTopRef = useRef(0);
  const [internalClothingColor, setInternalClothingColor] = useState("#EF4444");
  const [activeGuides, setActiveGuides] = useState<string[]>([]);
  const [showEditingGuideLibrary, setShowEditingGuideLibrary] = useState(false);
  // "Browse all clothing" popup (used when the panel is too short to show every clothing tile).
  const [clothModal, setClothModal] = useState<null | "single" | "left" | "right">(null);
  const [clothTab, setClothTab] = useState<ClothingCategoryId>("all");
  const [guideSearch, setGuideSearch] = useState("");
  const [guideCategory, setGuideCategory] = useState<string>("all");
  const filteredEditingGuides = useMemo(() => {
    const query = guideSearch.trim().toLocaleLowerCase();
    return EDITING_GUIDES.filter((guide) => {
      const category = EDITING_GUIDE_CATEGORIES.find(
        (entry) => entry.id === guide.category,
      );
      const matchesCategory =
        guideCategory === "all" || guide.category === guideCategory;
      const searchableText = [
        guide.label,
        t(guide.label),
        category?.label ?? "",
        category ? t(category.label) : "",
      ]
        .join(" ")
        .toLocaleLowerCase();
      return matchesCategory && (!query || searchableText.includes(query));
    });
  }, [guideSearch, guideCategory, t]);
  // Library results grouped by face part, in head-to-chin order, so every part's options sit together.
  const groupedEditingGuides = useMemo(() => {
    const groups: { id: string; label: string; guides: typeof EDITING_GUIDES }[] = [];
    for (const guide of filteredEditingGuides) {
      const last = groups[groups.length - 1];
      if (last && last.id === guide.category) {
        last.guides.push(guide);
        continue;
      }
      const category = EDITING_GUIDE_CATEGORIES.find((entry) => entry.id === guide.category);
      groups.push({ id: guide.category, label: category?.label ?? guide.category, guides: [guide] });
    }
    return groups;
  }, [filteredEditingGuides]);
  const editingGuideSearchRef = useRef<HTMLInputElement>(null);
  const clothingColorPopupRef = useRef<HTMLDivElement>(null);
  // Dual mode: the colour popup edits the person whose clothing tile was clicked.
  const [dualColorTarget, setDualColorTarget] = useState<"left" | "right">("left");
  // Dual photo size: preset dropdown + custom width/height.
  const [dualCustomOpen, setDualCustomOpen] = useState(() => !isPresetDualLabel(dualSizeLabel));
  const [dualCustomW, setDualCustomW] = useState("90");
  const [dualCustomH, setDualCustomH] = useState("55");
  const [dualCustomUnit, setDualCustomUnit] = useState<DualUnit>("mm");
  useEffect(() => {
    // Reset / reopening a saved photo can bring a preset size back: close the custom inputs then.
    if (isPresetDualLabel(dualSizeLabel)) setDualCustomOpen(false);
  }, [dualSizeLabel]);
  const applyDualCustom = (w: string, h: string, unit: DualUnit) => {
    setDualCustomW(w);
    setDualCustomH(h);
    setDualCustomUnit(unit);
    const label = buildCustomDualLabel(w, h, unit);
    if (label) setDualSizeLabel(label);
  };
  const dualCustomInvalid = dualCustomOpen && !buildCustomDualLabel(dualCustomW, dualCustomH, dualCustomUnit);
  // Passport photo size: preset dropdown (default 45×55 mm) + custom width/height.
  const [passportCustomOpen, setPassportCustomOpen] = useState(() => !isPresetPassportLabel(selectedPassportSize));
  const [passportCustomW, setPassportCustomW] = useState("45");
  const [passportCustomH, setPassportCustomH] = useState("55");
  const [passportCustomUnit, setPassportCustomUnit] = useState<PassportUnit>("mm");
  useEffect(() => {
    if (isPresetPassportLabel(selectedPassportSize)) setPassportCustomOpen(false);
  }, [selectedPassportSize]);
  const applyPassportCustom = (w: string, h: string, unit: PassportUnit) => {
    setPassportCustomW(w);
    setPassportCustomH(h);
    setPassportCustomUnit(unit);
    const label = buildCustomPassportLabel(w, h, unit);
    if (label) setSelectedPassportSize(label);
  };
  const passportCustomInvalid =
    passportCustomOpen && !buildCustomPassportLabel(passportCustomW, passportCustomH, passportCustomUnit);
  const [internalLeftColor, setInternalLeftColor] = useState("#EF4444");
  const [internalRightColor, setInternalRightColor] = useState("#EF4444");
  const dualLeftColor = setLeftClothingColor ? leftClothingColor : internalLeftColor;
  const dualRightColor = setRightClothingColor ? rightClothingColor : internalRightColor;
  const currentColor = isDualMode
    ? dualColorTarget === "left"
      ? dualLeftColor
      : dualRightColor
    : setSelectedClothingColor
      ? selectedClothingColor
      : internalClothingColor;
  const activeClothingIndex = isDualMode
    ? dualColorTarget === "left"
      ? leftClothing
      : rightClothing
    : selectedClothing;
  // Dual mode: which person the one clothing grid edits.
  const [dualTarget, setDualTarget] = useState<"left" | "right" | "both">("left");
  // Dual mode step-by-step guide: 0 size, 1 background, 2 left person, 3 right person, 4 review + generate.
  const [dualStep, setDualStep] = useState(0);
  const [sameDress, setSameDress] = useState(false);
  const [showDualExtras, setShowDualExtras] = useState(false);
  // Dual mode: the user must pick (or confirm) a dress for each person on purpose.
  const [dressChosen, setDressChosen] = useState({ left: false, right: false });
  useEffect(() => {
    if (!isDualMode) {
      setDualStep(0);
      setShowDualExtras(false);
      setSameDress(false);
      setCoupleByRole(false);
      setDressChosen({ left: false, right: false });
      return;
    }
    if (dualStep === 2) {
      setDualTarget(sameDress ? "both" : "left");
      setDualColorTarget("left");
    } else if (dualStep === 3) {
      setDualTarget(sameDress ? "both" : "right");
      setDualColorTarget("right");
    }
  }, [isDualMode, dualStep, sameDress]);
  useEffect(() => {
    onDualStepChange?.(isDualMode ? dualStep : 0);
  }, [dualStep, isDualMode]);
  // The dress popup opens by itself: step 3 = left person, step 4 = right person.
  useEffect(() => {
    if (!isDualMode) return;
    if (dualStep === 2) setClothModal("left");
    else if (dualStep === 3) {
      if (!sameDress && !coupleByRole) setClothModal("right");
    } else setClothModal((prev) => (prev === "left" || prev === "right" ? null : prev));
  }, [isDualMode, dualStep]);
  const dualBgChosen = selectedBg >= 0 || sceneBackground.trim().length > 0;
  const dualMissing: string[] = [];
  if (isDualMode) {
    if (!dualBgChosen) dualMissing.push("ব্যাকগ্রাউন্ডের রং বাছা বাকি");
    if (!dressChosen.left) dualMissing.push("বাম পাশের পোশাক বাছা বাকি");
    if (!dressChosen.right) dualMissing.push("ডান পাশের পোশাক বাছা বাকি");
    if (!hasLeftImage) dualMissing.push("বাম পাশের ছবি আপলোড বাকি");
    if (!hasRightImage) dualMissing.push("ডান পাশের ছবি আপলোড বাকি");
  }
  // The furthest step the user may open right now (a step must be finished before the next one).
  const dualMaxStep = !dualBgChosen ? 1 : !dressChosen.left ? 2 : !dressChosen.right ? 3 : 4;
  const goDualStep = (target: number) => setDualStep(Math.max(0, Math.min(target, dualMaxStep)));
  const dualBlocked = isDualMode && dualMissing.length > 0;
  const DUAL_STEPS = [
    { label: "মাপ", title: "ছবির মাপ বাছুন", hint: "পুরো দুই জনের ছবির মাপ ঠিক করুন। না বুঝলে যেটা দেওয়া আছে সেটাই রাখুন।" },
    { label: "রং", title: "ব্যাকগ্রাউন্ডের রং বাছুন", hint: "পছন্দের রঙে একবার চাপ দিন। এই রঙেই দুজনের ছবির পেছনটা হবে। রং না বাছলে পরের ধাপে যাওয়া যাবে না।" },
    { label: "বাম", title: "বাম পাশের ব্যক্তি", hint: "মাঝের বাম বক্সে ছবি দিন, আর পোশাকের পপআপ থেকে পোশাক বাছুন।" },
    { label: "ডান", title: "ডান পাশের ব্যক্তি", hint: "মাঝের ডান বক্সে ছবি দিন, আর পোশাকের পপআপ থেকে পোশাক বাছুন।" },
    { label: "তৈরি", title: "সব ঠিক আছে? ছবি তৈরি করুন", hint: "নিচের সারাংশ দেখে নিন, তারপর লাল বাটনে চাপ দিন।" },
  ];
  const dualStepDone = (i: number) =>
    i < dualStep &&
    !(i === 1 && !dualBgChosen) &&
    !(i === 2 && (!hasLeftImage || !dressChosen.left)) &&
    !(i === 3 && (!hasRightImage || !dressChosen.right));
  const setBothColors = (hex: string) => {
    (setLeftClothingColor ?? setInternalLeftColor)(hex);
    (setRightClothingColor ?? setInternalRightColor)(hex);
  };
  const pickDualClothing = (idx: number, tile?: HTMLElement) => {
    setCoupleByRole(false);
    if (dualTarget === "both") {
      setLeftClothing(idx);
      setRightClothing(idx);
      setDualColorTarget("left");
      setShowClothingColorPicker(false);
    } else if (idx < 0) {
      (dualTarget === "left" ? setLeftClothing : setRightClothing)(-1);
      setShowClothingColorPicker(false);
    } else {
      handleClothingClick(idx, tile, dualTarget);
    }
  };
  // One click dresses both people. "left" = the MAN's outfit, "right" = the WOMAN's outfit.
  // They are given by gender, not by side: the user's photos may have the woman on the left or the right.
  const coupleSets = [
    { label: "Wedding Full", bn: "বিয়ে (পূর্ণ সাজ)", left: "Bengali Groom Full", right: "Bengali Bride Full", leftColor: "#E5E7EB", rightColor: "#EF4444" },
    { label: "Wedding", bn: "বিয়ে", left: "Bengali Groom", right: "Bridal Saree", leftColor: "#E5E7EB", rightColor: "#EF4444" },
    { label: "Reception", bn: "রিসেপশন", left: "Sherwani", right: "Lehenga Choli", leftColor: "#881337", rightColor: "#881337" },
    { label: "Traditional", bn: "ঐতিহ্যবাহী", left: "Panjabi", right: "Jamdani Saree", leftColor: "#FFFFFF", rightColor: "#EF4444" },
    { label: "Formal", bn: "আনুষ্ঠানিক", left: "Suit", right: "Blazer", leftColor: "#1F2937", rightColor: "#7F1D1D" },
    { label: "Casual", bn: "ক্যাজুয়াল", left: "Shirt", right: "Kurti", leftColor: "#3B82F6", rightColor: "#EC4899" },
    { label: "Family", bn: "পারিবারিক", left: "Panjabi", right: "Saree", leftColor: "#1E3A8A", rightColor: "#059669" },
  ];
  const applyCoupleSet = (set: (typeof coupleSets)[number]) => {
    setDressChosen({ left: true, right: true });
    setCoupleByRole(true);
    setLeftClothing(CLOTHING_NAMES.indexOf(set.left));
    setRightClothing(CLOTHING_NAMES.indexOf(set.right));
    (setLeftClothingColor ?? setInternalLeftColor)(set.leftColor);
    (setRightClothingColor ?? setInternalRightColor)(set.rightColor);
    setShowClothingColorPicker(false);
  };
  const handleColorChange = (hex: string) => {
    const normalized = hex.toUpperCase();
    if (isDualMode) {
      if (dualTarget === "both") {
        setBothColors(normalized);
        return;
      }
      if (dualColorTarget === "left") {
        if (setLeftClothingColor) setLeftClothingColor(normalized);
        else setInternalLeftColor(normalized);
      } else if (setRightClothingColor) {
        setRightClothingColor(normalized);
      } else {
        setInternalRightColor(normalized);
      }
      return;
    }
    if (setSelectedClothingColor) {
      setSelectedClothingColor(normalized);
    } else {
      setInternalClothingColor(normalized);
    }
  };
  const toggleGuide = (guide: string) => {
    setActiveGuides((prev) =>
      prev.includes(guide)
        ? prev.filter((item) => item !== guide)
        : [...prev, guide],
    );
  };
  useEffect(() => {
    if (!showEditingGuideLibrary) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleModalKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowEditingGuideLibrary(false);
      }
    };
    document.addEventListener("keydown", handleModalKeyDown);
    editingGuideSearchRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", handleModalKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [showEditingGuideLibrary]);
  useEffect(() => {
    onEditingGuidesChange?.(activeGuides);
  }, [activeGuides, onEditingGuidesChange]);
  // Setup wizard: apply the guides the user picked there, exactly once per signal.
  const lastApplyGuidesIdRef = useRef(applyGuidesSignal?.id ?? 0);
  useEffect(() => {
    if (!applyGuidesSignal || applyGuidesSignal.id === lastApplyGuidesIdRef.current) return;
    lastApplyGuidesIdRef.current = applyGuidesSignal.id;
    setActiveGuides(applyGuidesSignal.guides);
  }, [applyGuidesSignal]);
  const handleClothingClick = (
    idx: number,
    tile?: HTMLElement | null,
    side?: "left" | "right",
  ) => {
    if (side === "left") {
      setDualColorTarget("left");
      setLeftClothing(idx);
    } else if (side === "right") {
      setDualColorTarget("right");
      setRightClothing(idx);
    } else {
      setSelectedClothing(idx);
    }
    const cont = clothingColorPopupRef.current?.getBoundingClientRect();
    popupScrollTopRef.current =
      (tile?.closest("[data-scroller]") as HTMLElement | null)?.scrollTop ?? 0;
    if (tile && cont) {
      const r = tile.getBoundingClientRect();
      const panelRect = panelRootRef.current?.getBoundingClientRect();
      const popupW = Math.min(280, cont.width);
      const popupH = 215;
      const spaceBelow = (panelRect ? panelRect.bottom : window.innerHeight) - r.bottom;
      const spaceAbove = r.top - (panelRect ? panelRect.top : 0);
      const above = spaceBelow < popupH + 12 && spaceAbove > spaceBelow;
      const centerX = r.left - cont.left + r.width / 2;
      const left = Math.max(0, Math.min(centerX - popupW / 2, cont.width - popupW));
      setClothingPopupPos({
        left,
        caretX: Math.max(16, Math.min(centerX - left, popupW - 16)),
        above,
        ...(above
          ? { bottom: cont.bottom - r.top + 8 }
          : { top: r.bottom - cont.top + 8 }),
      });
    }
    setShowClothingColorPicker(true);
  };
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        clothingColorPopupRef.current &&
        !clothingColorPopupRef.current.contains(target)
      ) {
        setShowClothingColorPicker(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (showClothingColorPicker) {
      clothingPopupRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [showClothingColorPicker, clothingPopupPos]);

  // Drag-to-scroll (grab the panel with the mouse and pull up/down).
  const dragRef = useRef({ active: false, moved: false, startY: 0, startTop: 0 });
  const onPanelMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest("input, textarea, select, [data-no-drag]")) return;
    const root = target.closest("[data-scroller]") as HTMLElement | null;
    if (!root || root.scrollHeight <= root.clientHeight) return;
    // Don't hijack a drag on the native scrollbar itself.
    if (e.clientX > root.getBoundingClientRect().right - 14) return;
    // Stop the browser starting its own text/image drag, which would cancel ours.
    e.preventDefault();
    dragRef.current = { active: true, moved: false, startY: e.clientY, startTop: root.scrollTop };
    const onMove = (ev: MouseEvent) => {
      const d = dragRef.current;
      if (!d.active) return;
      const dy = ev.clientY - d.startY;
      if (!d.moved && Math.abs(dy) > 5) {
        d.moved = true;
        panelRootRef.current?.classList.add("ai-dragging");
      }
      if (d.moved) root.scrollTop = d.startTop - dy;
    };
    const onUp = () => {
      const d = dragRef.current;
      d.active = false;
      panelRootRef.current?.classList.remove("ai-dragging");
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      if (d.moved) {
        // A drag must not count as a click on whatever tile is under the cursor.
        const block = (ev: Event) => {
          ev.stopPropagation();
          ev.preventDefault();
        };
        window.addEventListener("click", block, { capture: true, once: true });
        setTimeout(() => window.removeEventListener("click", block, true), 0);
      }
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  // Layout is pure CSS now (see the <style> block below): fluid sizes + auto-fill grids.
  // The panel scrolls by itself when the screen is too short; nothing is hidden or zoomed by JS.
  const panelRootRef = useRef<HTMLDivElement | null>(null);
  // Category tabs (All / Winter / Wedding). Shared by the inline clothing grid and the "Browse all" popup.
  const clothVisible = clothingIndexesFor(clothTab).map((i) => [CLOTHING_NAMES[i], i] as const);
  // Dual mode shows only the first few styles (plus anything already picked); the rest are behind "all clothing".
  const dualShownClothes = (() => {
    const base = clothVisible.slice(0, 11);
    clothVisible.forEach((entry) => {
      if ((entry[1] === leftClothing || entry[1] === rightClothing) && !base.includes(entry)) base.push(entry);
    });
    return base;
  })();
  const clothTabBar = (wrapClass: string) => (
    <div role="tablist" aria-label={t("Clothing categories")} data-no-drag className={`flex gap-1.5 overflow-x-auto ${wrapClass}`}>
      {CLOTHING_CATEGORIES.map((cat) => {
        const active = clothTab === cat.id;
        const count = clothingIndexesFor(cat.id).length;
        return (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => { setClothTab(cat.id); setShowClothingColorPicker(false); }}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-semibold transition-colors cursor-pointer ${
              active
                ? "border-[color:var(--t-accent)] bg-[color:var(--t-accent)] text-white"
                : "border-[color:var(--t-line)] bg-[color:var(--t-card)] text-stone-700 hover:bg-[color:var(--t-hover)]"
            }`}
          >
            <AiT>{cat.label}</AiT>
            <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${active ? "bg-white/25" : "bg-stone-100"}`}>{count}</span>
          </button>
        );
      })}
    </div>
  );
  const clothMoreButton = (side: "single" | "left" | "right") => (
    <button
      type="button"
      data-no-drag
      onClick={() => {
        setShowClothingColorPicker(false);
        setClothModal(side);
      }}
      className="gs-cloth-more mt-2 w-full min-h-[36px] items-center justify-center gap-1.5 px-2 py-2 rounded-lg border border-[color:var(--t-accent-border)] bg-[color:var(--t-accent-soft)] text-[color:var(--t-accent-dark)] text-[13px] xl:text-[length:0.875rem] font-semibold transition-colors hover:bg-[#FDDADA] cursor-pointer"
    >
      <Search size={16} aria-hidden="true" />
      <AiT>{"Browse all clothing"}</AiT>
      <span className="rounded-full bg-white/80 px-1.5 py-0.5 tabular-nums">{CLOTHING_NAMES.length}</span>
    </button>
  );
  const couplePresetsBlock = (
                <div>
                  <p className="mb-1 text-[13.5px] font-bold text-[color:var(--t-ink)]">
                    রেডিমেড জুটি <span className="font-normal text-stone-600">(এক ক্লিকে দুজনের পোশাক)</span>
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {coupleSets.map((set) => {
                      const li = CLOTHING_NAMES.indexOf(set.left);
                      const ri = CLOTHING_NAMES.indexOf(set.right);
                      const active = leftClothing === li && rightClothing === ri;
                      return (
                        <button key={set.label} type="button" data-no-drag aria-pressed={active}
                          onClick={() => {
                            applyCoupleSet(set);
                            setSameDress(false);
                          }}
                          title={`${t(set.left)} + ${t(set.right)}`}
                          className={`relative flex flex-col items-center gap-0.5 rounded-xl border px-1 py-1.5 cursor-pointer transition-all ${active ? "border-[color:var(--t-accent)] ring-2 ring-[color:var(--t-accent)]/40 bg-[color:var(--t-highlight)]" : "border-[color:var(--t-line)] bg-[color:var(--t-card)] hover:bg-[color:var(--t-hover)]"}`}>
                          <span className="flex items-center justify-center gap-0.5">
                            {li >= 0 && <span className="block h-9 w-9"><RawSvgClothingPreview index={li} selected={active} color={set.leftColor} alt={t(set.left)} /></span>}
                            {ri >= 0 && <span className="block h-9 w-9"><RawSvgClothingPreview index={ri} selected={active} color={set.rightColor} alt={t(set.right)} /></span>}
                          </span>
                          <span className="text-[12.5px] font-semibold leading-tight text-[color:var(--t-ink)]">{set.bn}</span>
                          {active && (
                            <span className="absolute top-1 right-1 rounded-full bg-[color:var(--t-accent)] p-0.5 text-white"><Check size={9} strokeWidth={3} /></span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1 text-[12px] text-stone-600">পছন্দ না হলে নিচ থেকে নিজে বেছে নিতে পারবেন।</p>
                </div>
  );
  const modalGuided = isDualMode && ((clothModal === "left" && dualStep === 2) || (clothModal === "right" && dualStep === 3));
  const modalSelected = clothModal === "left" ? leftClothing : clothModal === "right" ? rightClothing : selectedClothing;
  const modalColor = clothModal === "left" ? dualLeftColor : clothModal === "right" ? dualRightColor : currentColor;
  const pickClothingInModal = (idx: number) => {
    if (isDualMode) {
      setCoupleByRole(false);
      setDressChosen((prev) =>
        dualTarget === "both" ? { left: true, right: true } : clothModal === "left" ? { ...prev, left: true } : clothModal === "right" ? { ...prev, right: true } : prev,
      );
    }
    if (isDualMode && dualTarget === "both") {
      setLeftClothing(idx);
      setRightClothing(idx);
    } else if (clothModal === "left") {
      setDualColorTarget("left");
      setLeftClothing(idx);
    } else if (clothModal === "right") {
      setDualColorTarget("right");
      setRightClothing(idx);
    } else {
      // A country picked for one sport must not follow the user to another clothing.
      const previousSport = selectedClothing >= 0 ? jerseySportOf(CLOTHING_NAMES[selectedClothing] || "") : null;
      const nextSport = idx >= 0 ? jerseySportOf(CLOTHING_NAMES[idx] || "") : null;
      if (previousSport !== nextSport && setJerseyOptions) setJerseyOptions({ ...EMPTY_JERSEY });
      setSelectedClothing(idx);
    }
    setShowClothingColorPicker(false);
  };
  const pickColorInModal = (hex: string) => {
    const normalized = hex.toUpperCase();
    if (isDualMode && dualTarget === "both") {
      setBothColors(normalized);
    } else if (clothModal === "left") {
      setDualColorTarget("left");
      if (setLeftClothingColor) setLeftClothingColor(normalized);
      else setInternalLeftColor(normalized);
    } else if (clothModal === "right") {
      setDualColorTarget("right");
      if (setRightClothingColor) setRightClothingColor(normalized);
      else setInternalRightColor(normalized);
    } else {
      handleColorChange(normalized);
    }
  };
  // Fit-to-screen: on wide screens everything must be visible without scrolling. If the content is taller than
  // the panel, it is scaled down just enough (never below 55%) instead of showing a scrollbar.
  //
  // IMPORTANT (anti-jitter): the scale is a PURE function of (panel size, content). It is found by trying candidate
  // scales synchronously on the DOM node (no React state, no paint in between) and it never looks at the previous
  // scale. The old version fed the wrapper's own scaled width/height back into the next measurement, so around one
  // particular window size the scale kept flipping up and down every frame (the "shaking" users reported).
  const fitRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = panelRootRef.current;
    const wrap = fitRef.current;
    if (!root || !wrap) return;
    let raf = 0;
    const MIN_SCALE = 0.55;
    const apply = (scale: number) => {
      if (scale >= 1) {
        wrap.style.removeProperty("transform");
        wrap.style.removeProperty("transform-origin");
        wrap.style.removeProperty("width");
      } else {
        wrap.style.transform = `scale(${scale})`;
        wrap.style.transformOrigin = "top left";
        wrap.style.width = `${100 / scale}%`;
      }
    };
    const measureNow = () => {
      if (!window.matchMedia("(min-width: 1280px)").matches) { apply(1); return; }
      const cs = getComputedStyle(root);
      const avail = root.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      if (!avail) return;
      // wrap.offsetHeight is the UNSCALED layout height at the tried scale (the transform does not change it).
      const fits = (scale: number) => {
        apply(scale);
        return wrap.offsetHeight * scale <= avail + 0.5;
      };
      let best = 1;
      if (!fits(1)) {
        // binary search in whole percents: largest scale that still fits (deterministic, ~6 tries)
        let lo = Math.round(MIN_SCALE * 100); // assumed to fit (it is the floor)
        let hi = 99;
        while (lo < hi) {
          const mid = Math.ceil((lo + hi) / 2);
          if (fits(mid / 100)) lo = mid; else hi = mid - 1;
        }
        best = lo / 100;
      }
      apply(best);
    };
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measureNow);
    };
    measureNow();
    const ro = new ResizeObserver(schedule);
    ro.observe(root);
    ro.observe(wrap);
    window.addEventListener("resize", schedule);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener("resize", schedule); };
  }, []);
  return (
    <div ref={panelRootRef} onMouseDown={onPanelMouseDown} onDragStart={(e) => e.preventDefault()} className="gs-root ai-scroll w-full max-w-full lg:w-full xl:w-full bg-[color:var(--t-bg-3)] rounded-2xl p-4 xl:p-[clamp(10px,1.5vh,16px)] shadow-sm overflow-visible xl:overflow-hidden xl:h-full xl:min-h-0 max-h-none flex flex-col justify-between relative shrink-0 text-[color:var(--t-ink)]">
      <style>{`
        .ai-scroll [data-grab], .ai-scroll [data-grab] * { cursor: grab; }
        .ai-scroll input, .ai-scroll textarea { cursor: text; }
        .ai-scroll [data-no-drag], .ai-scroll [data-no-drag] * { cursor: pointer; }
        .ai-scroll.ai-dragging, .ai-scroll.ai-dragging * { cursor: grabbing !important; user-select: none; }
        .ai-scroll { scrollbar-width: thin; scrollbar-color: var(--t-accent-light) transparent; }
        .ai-scroll::-webkit-scrollbar { width: 12px; }
        .ai-scroll::-webkit-scrollbar-track { background: rgba(148,163,184,0.18); border-radius: 999px; margin: 10px 0; }
        .ai-scroll::-webkit-scrollbar-thumb { background: linear-gradient(180deg,var(--t-accent-light),var(--t-accent)); border-radius: 999px; border: 3px solid var(--t-bg-3); min-height: 48px; }
        .ai-scroll::-webkit-scrollbar-thumb:hover { background: linear-gradient(180deg,#EF4444,var(--t-accent-dark)); }
        .ai-scroll::-webkit-scrollbar-thumb:active { background: var(--t-accent-darker); }
        /* clothing list is never an inner scroller: it shows a limited number of tiles + a "browse all" popup */
        .gs-wrap .gs-noscroll { overflow: visible; max-height: none; }
        .gs-wrap .gs-cloth-more { display: none; }
        .gs-wrap[data-cap] .gs-cloth-more { display: flex; }
        ${[15].map((n) => `.gs-wrap[data-cap="${n}"] .gs-cloth-grid > button:nth-child(n+${n + 2}) { display: none; }`).join("\n        ")}
        .gs-wrap[data-cap] .gs-cloth-grid > button:has(.gs-sel-badge) { display: flex !important; }
        /* short screens: only the top-priority quick guides stay (selected ones always stay); the rest live in "Browse all" */
        ${[8].map((n) => `.gs-wrap[data-gcap="${n}"] .gs-guide-grid > button:is(${Array.from({ length: 14 - n }, (_, i) => `[data-prio="${n + 1 + i}"]`).join(",")}):not(.gs-guide-on) { display: none; }`).join("\n        ")}
        .gs-wrap[data-gcap] .gs-guide-grid > button[data-prio="99"]:not(.gs-guide-on) { display: none; }
        /* ---- Layout: no JS. Grids auto-fill the available width; sizes are fluid (clamp / vh) with readable minimums. ---- */
        .gs-wrap {
          --gs-cloth-min: 52px; --gs-guide-min: 92px;
          --gs-sec-gap: 0px; --gs-label-gap: 8px; --gs-label-font: 1.0625rem;
          --gs-size-icon: 44px; --gs-size-gap: 4px; --gs-bg: 40px;
          --gs-cloth-gap: 6px; --gs-guide-gap: 8px; --gs-guide-pad: 8px; --gs-guide-icon: 48px;
          --gs-guide-font: 0.8125rem; --gs-guide-lines: 3;
          --gs-btn-h: 36px; --gs-hint-font: 0.8125rem; --gs-hint-gap: 6px; --gs-gen-py: 10px;
        }
        .gs-wrap .gs-cloth-grid { grid-template-columns: repeat(auto-fill, minmax(var(--gs-cloth-min), 1fr)); }
        .gs-wrap .gs-guide-grid { grid-template-columns: repeat(auto-fill, minmax(var(--gs-guide-min), 1fr)); }
        @media (min-width: 1280px) {
          .gs-wrap {
            --gs-sec-gap: clamp(8px, 1.5vh, 20px); --gs-label-gap: clamp(4px, 0.9vh, 8px);
            --gs-size-icon: clamp(34px, 5.4vh, 48px); --gs-size-gap: clamp(1px, 0.4vh, 4px); --gs-bg: clamp(28px, 4.4vh, 40px);
            --gs-cloth-min: clamp(46px, 6.2vh, 58px); --gs-cloth-gap: clamp(3px, 0.6vh, 6px);
            --gs-guide-min: clamp(84px, 7vw, 104px); --gs-guide-gap: clamp(4px, 0.8vh, 8px); --gs-guide-pad: clamp(4px, 0.8vh, 8px); --gs-guide-icon: clamp(28px, 5.6vh, 52px);
            --gs-btn-h: clamp(32px, 4.2vh, 38px); --gs-hint-gap: clamp(3px, 0.6vh, 6px); --gs-gen-py: clamp(7px, 1.2vh, 12px);
          }
          /* fill the panel when the content is shorter than the screen; scroll the panel when it is taller */
          .gs-wrap { flex: 1 0 auto; }
          .gs-wrap .gs-sec, .gs-wrap .gs-head { margin-bottom: var(--gs-sec-gap); }
          .gs-wrap .gs-label { margin-bottom: var(--gs-label-gap); font-size: var(--gs-label-font); }
          .gs-wrap .gs-size-icon { width: var(--gs-size-icon); height: var(--gs-size-icon); margin-bottom: var(--gs-size-gap); }
          .gs-wrap .gs-size-icon svg { width: calc(var(--gs-size-icon) - 8px); height: calc(var(--gs-size-icon) - 8px); }
          .gs-wrap .gs-bgs > button { max-width: var(--gs-bg); }
          .gs-wrap .gs-cloth-grid { gap: var(--gs-cloth-gap); }
          .gs-wrap .gs-guide-grid { gap: var(--gs-guide-gap); }
          .gs-wrap .gs-guide-tile { padding: var(--gs-guide-pad); }
          .gs-wrap .gs-guide-icon { width: var(--gs-guide-icon); height: var(--gs-guide-icon); }
          .gs-wrap .gs-guide-text { font-size: var(--gs-guide-font); -webkit-line-clamp: var(--gs-guide-lines); }
          .gs-wrap .gs-actions > button { min-height: var(--gs-btn-h); padding-top: 2px; padding-bottom: 2px; }
          .gs-wrap .gs-hint { margin-top: var(--gs-hint-gap); font-size: var(--gs-hint-font); }
          .gs-wrap .gs-gen { padding-top: var(--gs-gen-py); padding-bottom: var(--gs-gen-py); }
          /* lists are never inner scrollers on desktop: the whole panel scrolls instead */
          .gs-wrap .gs-noscroll { overflow: visible; max-height: none; height: auto; min-height: 0; flex: 0 0 auto; }
          .ai-scroll .gs-noscroll, .ai-scroll .gs-noscroll * { cursor: auto; }
          .ai-scroll .gs-noscroll button, .ai-scroll .gs-noscroll button * { cursor: pointer; }
        }
      `}</style>
      <div ref={fitRef} className="gs-wrap flex flex-col shrink-0" data-cap="15" data-gcap="8">
      <div className="xl:flex-1 xl:min-h-0 xl:justify-between flex flex-col">
        <div className="gs-head flex items-center justify-between mb-4 xl:mb-[clamp(6px,1.2vh,16px)]">
          <span className="font-semibold text-base xl:text-[length:1.25rem] text-[color:var(--t-ink)] flex items-center gap-2">
            <span className="w-1 h-4 bg-[color:var(--t-accent)] rounded-full" />
            <AiT>{"Generation settings\n          "}</AiT>
          </span>
          <AiEditorVideoGuide />
        </div>

        {isDualMode && (
          <div className="gs-sec mb-3 rounded-2xl border-2 border-[color:var(--t-accent)]/40 bg-[color:var(--t-card)] p-2.5">
            <div className="flex items-start justify-between gap-1">
              {DUAL_STEPS.map((st, i) => {
                const active = dualStep === i;
                const done = dualStepDone(i);
                const warn = i < dualStep && !done;
                return (
                  <button
                    key={st.label}
                    type="button"
                    onClick={() => goDualStep(i)}
                    aria-current={active ? "step" : undefined}
                    className="flex flex-1 flex-col items-center gap-1 cursor-pointer"
                  >
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-[14px] font-bold transition-colors ${
                        active
                          ? "border-[color:var(--t-accent)] bg-[color:var(--t-accent)] text-white"
                          : warn
                            ? "border-amber-500 bg-amber-100 text-amber-700"
                            : done
                              ? "border-emerald-500 bg-emerald-500 text-white"
                              : "border-[color:var(--t-line)] bg-[color:var(--t-card)] text-stone-500"
                      }`}
                    >
                      {warn ? "!" : done ? <Check size={16} strokeWidth={3} /> : i + 1}
                    </span>
                    <span className={`text-[12px] leading-none ${active ? "font-bold text-[color:var(--t-accent)]" : "text-stone-600"}`}>{st.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[15px] font-bold leading-tight text-[color:var(--t-ink)]">
              ধাপ {dualStep + 1}/{DUAL_STEPS.length}: {DUAL_STEPS[dualStep].title}
            </p>
            <p className="mt-0.5 text-[12.5px] leading-snug text-stone-600">{DUAL_STEPS[dualStep].hint}</p>
          </div>
        )}

        {isDualMode && (dualStep === 2 || dualStep === 3) && (() => {
          const side = dualStep === 2 ? "left" : "right";
          const sideBn = dualStep === 2 ? "বাম" : "ডান";
          const has = dualStep === 2 ? hasLeftImage : hasRightImage;
          const idx = dualStep === 2 ? leftClothing : rightClothing;
          const color = dualStep === 2 ? dualLeftColor : dualRightColor;
          const chosen = dressChosen[side];
          return (
            <div className="gs-sec mb-3 space-y-2">
              <div className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[13.5px] font-semibold ${has ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-amber-300 bg-amber-50 text-amber-800"}`}>
                <span className="text-[16px]">{has ? "✓" : "⚠"}</span>
                <span>{has ? `${sideBn} পাশের ছবি দেওয়া হয়েছে` : `মাঝের "${sideBn} পাশের ব্যক্তি" বক্সে ছবি আপলোড করুন`}</span>
              </div>
              {coupleByRole ? (
                <div className="flex items-center gap-3 rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-3">
                  <span className="flex shrink-0 items-center gap-1">
                    {leftClothing >= 0 && <span className="block h-12 w-12 rounded-xl bg-[color:var(--k-F5EDD8)]"><RawSvgClothingPreview index={leftClothing} selected color={dualLeftColor} alt={t(CLOTHING_NAMES[leftClothing] || "")} /></span>}
                    {rightClothing >= 0 && <span className="block h-12 w-12 rounded-xl bg-[color:var(--k-F5EDD8)]"><RawSvgClothingPreview index={rightClothing} selected color={dualRightColor} alt={t(CLOTHING_NAMES[rightClothing] || "")} /></span>}
                  </span>
                  <span className="min-w-0 flex-1 text-[13px] leading-snug text-stone-700">
                    <span className="block text-[12px] text-stone-600">জুটির পোশাক বাছা আছে</span>
                    <span className="block font-bold text-[color:var(--t-ink)]">ছেলে: {t(CLOTHING_NAMES[leftClothing] || "No clothing")} · মেয়ে: {t(CLOTHING_NAMES[rightClothing] || "No clothing")}</span>
                    <span className="block text-[12px] text-stone-600">ছবি বাম-ডান যেদিকেই থাকুক, পোশাক ঠিক জনের গায়ে বসবে।</span>
                  </span>
                  <button type="button" onClick={() => setClothModal("left")} className="shrink-0 rounded-xl bg-[color:var(--t-accent)] px-3 py-2 text-[13.5px] font-bold text-white cursor-pointer">বদলান</button>
                </div>
              ) : dualStep === 3 && sameDress ? (
                <div className="rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] px-3 py-2 text-[13.5px] text-stone-700">
                  দুজনের জন্য একই পোশাক বাছা আছে।{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setSameDress(false);
                      setClothModal("right");
                    }}
                    className="font-bold text-[color:var(--t-accent)] underline cursor-pointer"
                  >
                    আলাদা পোশাক বাছুন
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-3 rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-3">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[color:var(--k-F5EDD8)]">
                    {chosen && idx >= 0 ? (
                      <span className="block h-full w-full"><RawSvgClothingPreview index={idx} selected color={color} alt={t(CLOTHING_NAMES[idx] || "")} /></span>
                    ) : (
                      <Ban size={26} className="text-stone-400" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12px] text-stone-600">{sideBn} পাশের পোশাক</span>
                    <span className="block truncate text-[15px] font-bold text-[color:var(--t-ink)]">
                      {chosen ? (idx >= 0 ? t(CLOTHING_NAMES[idx]) : t("No clothing")) : "এখনো বাছা হয়নি"}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setClothModal(side)}
                    className="shrink-0 rounded-xl bg-[color:var(--t-accent)] px-3 py-2 text-[13.5px] font-bold text-white cursor-pointer"
                  >
                    {chosen ? "বদলান" : "পোশাক বাছুন"}
                  </button>
                </div>
              )}
            </div>
          );
        })()}

        {/* PHOTO SIZE SECTION */}
        <div
          className={`gs-sec mb-6 xl:mb-[clamp(6px,1.3vh,20px)] relative ${isDualMode && dualStep !== 0 ? "hidden" : ""}`}
          ref={visaPopupRef}
        >
          <div className="gs-label flex justify-between items-center text-sm text-stone-500 xl:text-[length:1.0625rem] xl:font-bold xl:text-[color:var(--t-ink)] mb-2">
            <span>
              <AiT>{"PHOTO SIZE"}</AiT>
            </span>
            <button
              type="button"
              onClick={() => {
                setShowClothingColorPicker(false);
                setActiveGuides([]);
                onEditingGuidesChange?.([]);
                onResetSettings?.();
              }}
              title={t("Reset generation settings")}
              className="text-[color:var(--t-accent)] hover:rotate-180 transition-transform duration-300 cursor-pointer"
            >
              <RefreshCw size={14} />
            </button>
          </div>

          <div className="gs-sizes grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-6 gap-2">
            {photoSizes.map((size) => {
              const isActive = selectedSize === size.id;
              return (
                <button
                  key={size.id}
                  ref={(el) => {
                    sizeBtnRefs.current[size.id] = el;
                  }}
                  onClick={() => handleSizeClick(size.id)}
                  title={size.tooltip ? t(size.tooltip) : undefined}
                  type="button"
                  className={`flex flex-col items-center justify-center p-2 xl:p-[clamp(2px,0.55vh,8px)] rounded-xl border text-[12px] xl:text-[length:0.875rem] xl:font-semibold relative transition-all cursor-pointer ${
                    isActive
                      ? "border-[color:var(--t-accent)] bg-[color:var(--t-accent)]/10 text-[color:var(--t-accent)] font-medium"
                      : "border-[color:var(--t-line)] text-[color:var(--t-ink)] hover:border-stone-300"
                  }`}
                >
                  <div
                    className={`gs-size-icon w-12 h-12 mb-1 rounded-xl flex items-center justify-center transition-colors ${
                      isActive
                        ? "bg-[color:var(--t-accent)]/10 text-[color:var(--t-accent)]"
                        : "bg-[color:var(--k-F5EDD8)] text-[color:var(--t-ink-2)]"
                    }`}
                  >
                    <PhotoSizeIcon id={size.id} size={40} />
                  </div>

                  <span className="truncate max-w-full">
                    <AiT>{size.label}</AiT>
                  </span>

                  {isActive && (
                    <span className="absolute -top-1 -right-1 bg-[color:var(--t-accent)] text-white rounded-full p-0.5">
                      <Check size={8} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {isDualMode && (
            <div className="gs-dual-size mt-2 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-2.5">
              <label className="mb-1 block text-[12px] font-semibold text-[color:var(--t-ink)] xl:text-sm">
                <AiT>{"Dual photo size"}</AiT>
              </label>
              <select
                value={dualCustomOpen ? DUAL_CUSTOM_ID : dualSizeLabel}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === DUAL_CUSTOM_ID) {
                    setDualCustomOpen(true);
                    applyDualCustom(dualCustomW, dualCustomH, dualCustomUnit);
                    return;
                  }
                  setDualCustomOpen(false);
                  setDualSizeLabel(value);
                }}
                className="w-full cursor-pointer rounded-lg border border-[color:var(--t-line)] bg-white px-2 py-2 text-[13px] text-[color:var(--t-ink)] outline-none focus:border-[color:var(--t-accent)]"
              >
                {DUAL_SIZE_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.label}>
                    {preset.label} — {t(preset.note)}
                  </option>
                ))}
                <option value={DUAL_CUSTOM_ID}>{t("Custom size")}</option>
              </select>
              {dualCustomOpen && (
                <div className="mt-2 space-y-2">
                  <div className="flex items-center gap-1">
                    {(["mm", "cm", "inch"] as DualUnit[]).map((unit) => (
                      <button
                        key={unit}
                        type="button"
                        onClick={() => applyDualCustom(dualCustomW, dualCustomH, unit)}
                        className={`cursor-pointer rounded-md border px-2.5 py-1 text-[12px] ${
                          dualCustomUnit === unit
                            ? "border-[color:var(--t-accent)] bg-[color:var(--t-accent)]/10 font-medium text-[color:var(--t-accent)]"
                            : "border-[color:var(--t-line)] text-[color:var(--t-ink)] hover:bg-[color:var(--t-hover)]"
                        }`}
                      >
                        {t(unit)}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[11px] text-stone-500">
                      {t("Width")}
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        value={dualCustomW}
                        onChange={(event) => applyDualCustom(event.target.value, dualCustomH, dualCustomUnit)}
                        className="mt-0.5 w-full rounded-lg border border-[color:var(--t-line)] bg-white px-2 py-1.5 text-[13px] text-[color:var(--t-ink)] outline-none focus:border-[color:var(--t-accent)]"
                      />
                    </label>
                    <label className="text-[11px] text-stone-500">
                      {t("Height")}
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        value={dualCustomH}
                        onChange={(event) => applyDualCustom(dualCustomW, event.target.value, dualCustomUnit)}
                        className="mt-0.5 w-full rounded-lg border border-[color:var(--t-line)] bg-white px-2 py-1.5 text-[13px] text-[color:var(--t-ink)] outline-none focus:border-[color:var(--t-accent)]"
                      />
                    </label>
                  </div>
                  {dualCustomInvalid && (
                    <p className="text-[11px] leading-snug text-[color:var(--t-accent)]">
                      <AiT>{"Dual size must be wider than tall, between 20 and 300 mm."}</AiT>
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {!isDualMode && selectedSize === "Passport" && (
            <div className="gs-passport-size mt-2 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-2.5">
              <label className="mb-1 block text-[12px] font-semibold text-[color:var(--t-ink)] xl:text-sm">
                <AiT>{"Passport photo size"}</AiT>
              </label>
              <select
                value={passportCustomOpen ? PASSPORT_CUSTOM_ID : selectedPassportSize}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === PASSPORT_CUSTOM_ID) {
                    setPassportCustomOpen(true);
                    applyPassportCustom(passportCustomW, passportCustomH, passportCustomUnit);
                    return;
                  }
                  setPassportCustomOpen(false);
                  setSelectedPassportSize(value);
                }}
                className="w-full cursor-pointer rounded-lg border border-[color:var(--t-line)] bg-white px-2 py-2 text-[13px] text-[color:var(--t-ink)] outline-none focus:border-[color:var(--t-accent)]"
              >
                {PASSPORT_SIZE_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.label}>
                    {preset.label} — {t(preset.note)}
                  </option>
                ))}
                <option value={PASSPORT_CUSTOM_ID}>{t("Custom size")}</option>
              </select>
              {passportCustomOpen && (
                <div className="mt-2 space-y-2">
                  <div className="flex items-center gap-1">
                    {(["mm", "cm", "inch"] as PassportUnit[]).map((unit) => (
                      <button
                        key={unit}
                        type="button"
                        onClick={() => applyPassportCustom(passportCustomW, passportCustomH, unit)}
                        className={`cursor-pointer rounded-md border px-2.5 py-1 text-[12px] ${
                          passportCustomUnit === unit
                            ? "border-[color:var(--t-accent)] bg-[color:var(--t-accent)]/10 font-medium text-[color:var(--t-accent)]"
                            : "border-[color:var(--t-line)] text-[color:var(--t-ink)] hover:bg-[color:var(--t-hover)]"
                        }`}
                      >
                        {t(unit)}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[11px] text-stone-500">
                      {t("Width")}
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        value={passportCustomW}
                        onChange={(event) => applyPassportCustom(event.target.value, passportCustomH, passportCustomUnit)}
                        className="mt-0.5 w-full rounded-lg border border-[color:var(--t-line)] bg-white px-2 py-1.5 text-[13px] text-[color:var(--t-ink)] outline-none focus:border-[color:var(--t-accent)]"
                      />
                    </label>
                    <label className="text-[11px] text-stone-500">
                      {t("Height")}
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        value={passportCustomH}
                        onChange={(event) => applyPassportCustom(passportCustomW, event.target.value, passportCustomUnit)}
                        className="mt-0.5 w-full rounded-lg border border-[color:var(--t-line)] bg-white px-2 py-1.5 text-[13px] text-[color:var(--t-ink)] outline-none focus:border-[color:var(--t-accent)]"
                      />
                    </label>
                  </div>
                  {passportCustomInvalid && (
                    <p className="text-[11px] leading-snug text-[color:var(--t-accent)]">
                      <AiT>{"Passport size must be between 10 and 150 mm."}</AiT>
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {showVisaPopup && (
            <div
              className="gs-pop absolute bg-[color:var(--t-card)] border-2 border-[color:var(--t-accent)] rounded-2xl shadow-xl p-4 z-50"
              style={(() => {
                const pos = getSizePopupPos("Visa", 300);
                return { left: pos.left, top: pos.top, width: pos.width };
              })()}
            >
              <span
                aria-hidden
                className="absolute -top-[9px] h-4 w-4 rotate-45 border-l-2 border-t-2 border-[color:var(--t-accent)] bg-[color:var(--t-card)]"
                style={{ left: getSizePopupPos("Visa", 300).arrow - 8 }}
              />
              <h4 className="text-sm font-semibold text-[color:var(--t-ink)] mb-3">
                <AiT>{"Visa Photo Size\n              "}</AiT>
              </h4>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {visaSizesList.map((vItem, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setSelectedVisaSize(vItem.label);
                      setSelectedSize("Visa");
                      setShowVisaPopup(false);
                      if (isDualMode) {
                        exitDualMode("Visa");
                      }
                    }}
                    className={`py-2 px-1 text-[13px] rounded-lg border text-center transition-all cursor-pointer ${
                      selectedVisaSize === vItem.label &&
                      selectedSize === "Visa"
                        ? "border-[color:var(--t-accent)] bg-[color:var(--t-accent)]/10 text-[color:var(--t-accent)] font-medium"
                        : "border-[color:var(--t-line)] text-[color:var(--t-ink)] hover:bg-[color:var(--t-hover)]"
                    }`}
                  >
                    {vItem.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {showAdmissionPopup && (
            <div
              className="gs-pop absolute z-50"
              style={(() => {
                const pos = getSizePopupPos("Admission", 340);
                return { left: pos.left, top: pos.top, width: pos.width };
              })()}
            >
              <span
                aria-hidden
                className="absolute -top-[9px] z-10 h-4 w-4 rotate-45 border-l-2 border-t-2 border-[color:var(--t-accent)] bg-[color:var(--t-card)]"
                style={{ left: getSizePopupPos("Admission", 340).arrow - 8 }}
              />
              <div className="relative max-h-[70vh] overflow-y-auto bg-[color:var(--t-card)] border-2 border-[color:var(--t-accent)] rounded-2xl shadow-xl p-4">
              <h4 className="text-sm font-semibold text-[color:var(--t-ink)] mb-3">
                <AiT>{"Admission Photo Size"}</AiT>
              </h4>
              <AdmissionPicker
                selectedLabel={selectedSize === "Admission" ? selectedAdmissionLabel : ""}
                onSelect={(label) => {
                  setSelectedAdmissionLabel(label);
                  setSelectedSize("Admission");
                  setShowAdmissionPopup(false);
                  if (isDualMode) {
                    exitDualMode("Admission");
                  }
                }}
              />
              </div>
            </div>
          )}
        </div>

        {/* BACKGROUND SECTION */}
        <div
          className={`gs-sec gs-bg-sec mb-6 xl:mb-[clamp(6px,1.3vh,20px)] relative ${isDualMode && dualStep !== 1 ? "hidden" : ""}`}
          ref={colorPickerRef}
        >
          <div className="gs-label text-sm text-stone-500 xl:text-[length:1.0625rem] xl:font-bold xl:text-[color:var(--t-ink)] mb-2">
            <AiT>{"BACKGROUND"}</AiT>
          </div>
          {isDualMode && (
            <div className={`mb-2 flex items-center gap-2 rounded-xl border px-3 py-2 text-[13.5px] font-semibold ${dualBgChosen ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-amber-300 bg-amber-50 text-amber-800"}`}>
              {dualBgChosen ? (
                <>
                  <span className="text-[16px]">✓</span>
                  <span>ব্যাকগ্রাউন্ড বাছা হয়েছে, পছন্দ বদলাতে চাইলে অন্য রঙে চাপ দিন</span>
                </>
              ) : (
                <>
                  <span className="text-[16px]">⚠</span>
                  <span>একটা রং বাছুন। এই রঙে দুজনের ছবির পেছনটা ভরে যাবে। রং না বাছলে পরের ধাপে যাওয়া যাবে না।</span>
                </>
              )}
            </div>
          )}

          <div className="gs-bgs grid grid-cols-5 xl:grid-cols-10 gap-x-2 gap-y-3 xl:gap-y-[clamp(4px,0.8vh,12px)] justify-items-center">
            {backgroundColors.map((bg, idx) => {
              const isSelected = selectedBg === idx;
              if (bg.type === "transparent") {
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setSelectedBg(isSelected && !isDualMode ? -1 : idx);
                      setShowColorPicker(false);
                    }}
                    title={t("Transparent background")}
                    aria-label={t("Transparent background")}
                    className={`w-full max-w-[40px] aspect-square rounded-full relative flex items-center justify-center overflow-hidden transition-transform hover:scale-110 cursor-pointer border border-stone-300 ${isSelected ? "ring-2 ring-[color:var(--t-accent)] ring-offset-2 ring-offset-[color:var(--t-bg-3)] shadow-md" : ""}`}
                    style={{
                      backgroundImage:
                        "linear-gradient(45deg, #d1d5db 25%, transparent 25%), linear-gradient(-45deg, #d1d5db 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d1d5db 75%), linear-gradient(-45deg, transparent 75%, #d1d5db 75%)",
                      backgroundSize: "12px 12px",
                      backgroundPosition: "0 0, 0 6px, 6px -6px, -6px 0px",
                      backgroundColor: "#ffffff",
                    }}
                  >
                    <span className="rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white shadow-sm">
                      <AiT>{"PNG\n                    "}</AiT>
                    </span>
                    {isSelected && (
                      <span className="absolute -top-1 -right-1 bg-[color:var(--t-accent)] text-white rounded-full p-0.5">
                        <Check size={8} />
                      </span>
                    )}
                  </button>
                );
              }
              if (bg.type === "custom") {
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      if (isSelected && showColorPicker && !isDualMode) {
                        // Second click while the picker is open clears the choice.
                        setSelectedBg(-1);
                        setShowColorPicker(false);
                        return;
                      }
                      setSelectedBg(idx);
                      setShowColorPicker(true);
                    }}
                    style={{ backgroundColor: customBgColor }}
                    className={`w-full max-w-[40px] aspect-square rounded-full relative flex items-center justify-center transition-transform hover:scale-110 shadow-[0_2px_6px_rgba(60,40,10,0.25)] cursor-pointer ${
                      isSelected
                        ? "ring-2 ring-[color:var(--t-accent)] ring-offset-2 ring-offset-[color:var(--t-bg-3)] shadow-md"
                        : "border border-stone-200"
                    }`}
                  >
                    <span aria-hidden className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.14),transparent_50%)] shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.28)]" />
                    <Palette size={16} className="relative text-white drop-shadow-md" />

                    {isSelected && (
                      <span className="absolute -top-1 -right-1 bg-[color:var(--t-accent)] text-white rounded-full p-0.5">
                        <Check size={8} />
                      </span>
                    )}
                  </button>
                );
              }
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setSelectedBg(isSelected && !isDualMode ? -1 : idx);
                    setShowColorPicker(false);
                  }}
                  className={`w-full max-w-[40px] aspect-square rounded-full ${bg.className || ""} relative flex items-center justify-center transition-transform hover:scale-110 cursor-pointer shadow-[0_2px_6px_rgba(60,40,10,0.25)] ${isSelected ? "ring-2 ring-[color:var(--t-accent)] ring-offset-2 ring-offset-[color:var(--t-bg-3)]" : ""}`}
                >
                  <span aria-hidden className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.14),transparent_50%)] shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.28)]" />
                  {isSelected && (
                    <span className="absolute bg-[color:var(--t-accent)] text-white rounded-full p-1 shadow">
                      <Check size={14} strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Scene background: compact dropdown. Closed by default so the panel stays clean. */}
          <div className="mt-2">
            <button
              type="button"
              onClick={() => setSceneOpen((v) => !v)}
              aria-expanded={sceneOpen}
              className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${sceneBackground.trim() ? "border-[color:var(--t-accent)] bg-white" : "border-stone-200 bg-white/70 hover:border-stone-400"}`}
            >
              <span className="flex min-w-0 items-center gap-2 text-[14px] font-bold text-[color:var(--t-ink)]">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="1.8" /><path d="M3 17l5-4.5 4 3.5 3-2.5 6 4.5" /></svg>
                <span className="truncate">
                  {sceneBackground.trim()
                    ? `ব্যাকগ্রাউন্ডের ছবি: ${SCENE_OPTIONS.find((o) => o.text === sceneBackground)?.bn ?? "বাছা হয়েছে"}`
                    : "ব্যাকগ্রাউন্ডের ছবি (ইচ্ছা হলে)"}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                {sceneBackground.trim() && (
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSceneBackground("");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.stopPropagation();
                        e.preventDefault();
                        setSceneBackground("");
                      }
                    }}
                    className="cursor-pointer rounded-md bg-red-50 px-2 py-0.5 text-[12px] font-bold text-red-600 hover:bg-red-100"
                  >
                    বাদ দিন
                  </span>
                )}
                <ChevronDown size={18} className={`text-stone-500 transition-transform ${sceneOpen ? "rotate-180" : ""}`} />
              </span>
            </button>

            {sceneOpen && (
              <div className="mt-2 rounded-2xl border border-stone-200 bg-white/70 p-2.5">
                <p className="mb-2 text-[12px] leading-snug text-stone-600">পছন্দের ছবিতে একবার চাপ দিন। না চাইলে কিছু চাপবেন না, শুধু উপরের রং থাকবে।</p>
                <div className="grid grid-cols-2 gap-2">
                  {SCENE_OPTIONS.map((opt) => {
                    const active = sceneBackground === opt.text;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSceneBackground(active ? "" : opt.text);
                          if (!active) setSceneOpen(false);
                        }}
                        aria-pressed={active}
                        className={`relative cursor-pointer overflow-hidden rounded-xl border-2 bg-white text-center transition-all ${active ? "border-[color:var(--t-accent)] shadow-md" : "border-stone-200 hover:border-stone-400"}`}
                      >
                        <div className="h-[56px] w-full">
                          <SceneArt id={opt.id} />
                        </div>
                        <div className={`px-1 py-1.5 text-[13px] font-bold leading-tight ${active ? "bg-[color:var(--t-accent)] text-white" : "text-stone-800"}`}>
                          {opt.bn}
                        </div>
                        {active && (
                          <span className="absolute right-1 top-1 rounded-full bg-[color:var(--t-accent)] p-0.5 text-white shadow">
                            <Check size={12} strokeWidth={3} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {showColorPicker && (
            <div className="gs-pop absolute left-0 top-[90px] w-full max-w-[260px] bg-[color:var(--t-card)] border-2 border-[color:var(--t-accent)] rounded-2xl shadow-xl p-4 z-50">
              <div className="flex justify-between items-center mb-3">
                <span className="text-sm font-semibold text-[color:var(--t-ink)]">
                  <AiT>{"Custom Background Color\n                "}</AiT>
                </span>

                <button
                  type="button"
                  onClick={() => setShowColorPicker(false)}
                  className="text-stone-400 hover:text-stone-600 cursor-pointer p-1"
                >
                  <X size={14} />
                </button>
              </div>

              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={customBgColor}
                    onChange={(e) =>
                      setCustomBgColor(e.target.value.toUpperCase())
                    }
                    className="w-12 h-10 rounded-lg cursor-pointer border border-stone-200 p-0 bg-transparent"
                  />

                  <input
                    type="text"
                    value={customBgColor}
                    onChange={(e) => {
                      const value = e.target.value.toUpperCase();
                      if (/^#?[0-9A-F]{0,6}$/.test(value)) {
                        setCustomBgColor(
                          value.startsWith("#") ? value : `#${value}`,
                        );
                      }
                    }}
                    onBlur={() => {
                      if (!/^#[0-9A-F]{6}$/i.test(customBgColor)) {
                        setCustomBgColor("#8B1E1E");
                      }
                    }}
                    className="flex-1 border border-stone-200 rounded-lg px-3 py-1.5 text-sm font-mono text-[color:var(--t-ink)] uppercase focus:outline-none focus:border-[color:var(--t-accent)]"
                    aria-label={t("Custom background hex color")}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* CLOTHING STYLE SECTION */}
        <div
          className={`gs-sec mb-6 xl:mb-[clamp(6px,1.3vh,20px)] relative flex flex-col xl:flex-none ${isDualMode ? "hidden" : ""}`}
          ref={clothingColorPopupRef}
        >
          <div className="gs-label flex justify-between items-center text-sm text-stone-500 xl:text-[length:1.0625rem] xl:font-bold xl:text-[color:var(--t-ink)] mb-2">
            <span>
              <AiT>{"CLOTHING STYLE"}</AiT>
            </span>

            <span className="text-[12px] xl:text-[length:0.875rem] bg-[color:var(--t-line)] text-[color:var(--t-ink)] px-1.5 py-0.5 rounded font-semibold">
              {clothVisible.length}/{CLOTHING_NAMES.length}
            </span>
          </div>

          {clothTabBar("mb-2 pb-0.5")}
          <div
            data-scroller
            data-grab
            onScroll={(e) => {
              if (Math.abs(e.currentTarget.scrollTop - popupScrollTopRef.current) > 6) {
                setShowClothingColorPicker(false);
              }
            }}
            className="gs-noscroll ai-scroll cursor-grab relative rounded-2xl overflow-y-auto overflow-x-hidden p-0.5 pr-1.5 max-h-[340px]"
          >
            {!isDualMode ? (
              <>
              <div className="gs-cloth-grid grid gap-2 xl:gap-1.5 justify-items-stretch">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedClothing(-1);
                    setShowClothingColorPicker(false);
                  }}
                  className={`w-full rounded-xl border flex flex-col items-center justify-start gap-1 relative bg-[color:var(--t-card)] cursor-pointer transition-all hover:bg-[color:var(--t-hover)] hover:shadow-sm hover:-translate-y-0.5 px-1 pt-1.5 pb-1 ${
                    selectedClothing === -1
                      ? "border-[color:var(--t-accent)] ring-2 ring-[color:var(--t-accent)]/40 bg-[color:var(--t-highlight)]"
                      : "border-[color:var(--t-line)]"
                  }`}
                  aria-label={t("No clothing")}
                  title={t("No clothing")}
                >
                  <span className="flex w-full aspect-square items-center justify-center"><Ban size={28} className="text-stone-400" /></span>
                  <span className="gs-cloth-label w-full truncate text-center text-[12px] xl:text-[length:0.75rem] leading-tight font-semibold text-stone-700">{t("No clothing")}</span>
                </button>

                {clothVisible.map(([name, idx]) => {
                  const isSelected = selectedClothing === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={(e) => handleClothingClick(idx, e.currentTarget)}
                      className={`w-full rounded-xl border flex flex-col items-center justify-start gap-1 relative bg-[color:var(--t-card)] cursor-pointer transition-all hover:bg-[color:var(--t-hover)] hover:shadow-sm hover:-translate-y-0.5 px-1 pt-1.5 pb-1 overflow-hidden ${
                        isSelected
                          ? "border-[color:var(--t-accent)] ring-2 ring-[color:var(--t-accent)]/40 bg-[color:var(--t-highlight)]"
                          : "border-[color:var(--t-line)]"
                      }`}
                      aria-label={t(name)}
                    >
                      <span className="block w-full aspect-square"><RawSvgClothingPreview
                        index={idx}
                        selected={isSelected}
                        color={isSelected ? currentColor : undefined}
                        alt={t(name)}
                      /></span>

                      {isSelected && (
                        <span className="gs-sel-badge absolute top-1 right-1 bg-[color:var(--t-accent)] text-white rounded-full p-0.5 shadow-sm z-10">
                          <Check size={10} strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              {clothMoreButton("single")}
              </>
            ) : (
              <div className="space-y-2">
                <div className="hidden">
                  {([["left", "Left"], ["right", "Right"], ["both", "Both"]] as const).map(([id, label]) => (
                    <button key={id} type="button" data-no-drag aria-pressed={dualTarget === id}
                      onClick={() => {
                        setDualTarget(id);
                        setDualColorTarget(id === "right" ? "right" : "left");
                        setShowClothingColorPicker(false);
                      }}
                      className={`rounded-lg py-1.5 text-[13px] font-semibold cursor-pointer ${dualTarget === id ? "bg-[color:var(--t-accent)] text-white" : "text-stone-700"}`}>
                      {t(label)}
                    </button>
                  ))}
                </div>
                <p className="text-[12px] text-stone-600">
                  {t("Left")}: {t(CLOTHING_NAMES[leftClothing] || "No clothing")} · {t("Right")}: {t(CLOTHING_NAMES[rightClothing] || "No clothing")}
                </p>
                <div className={`gs-cloth-grid grid gap-2 xl:gap-1.5 justify-items-stretch ${dualStep === 3 && sameDress ? "hidden" : ""}`}>
                  {[["No clothing", -1] as const, ...dualShownClothes].map(([name, idx]) => {
                    const onLeft = leftClothing === idx;
                    const onRight = rightClothing === idx;
                    const selected = dualTarget === "left" ? onLeft : dualTarget === "right" ? onRight : onLeft && onRight;
                    return (
                      <button key={`dual-${idx}`} type="button" title={t(name)} aria-label={t(name)} aria-pressed={selected}
                        onClick={(e) => pickDualClothing(idx, e.currentTarget)}
                        className={`w-full rounded-xl border flex flex-col items-center justify-start gap-1 relative cursor-pointer transition-all hover:bg-[color:var(--t-hover)] px-1 pt-1.5 pb-1 overflow-hidden ${selected ? "border-[color:var(--t-accent)] ring-2 ring-[color:var(--t-accent)]/40 bg-[color:var(--t-highlight)]" : "border-[color:var(--t-line)] bg-[color:var(--t-card)]"}`}>
                        {idx < 0 ? (
                          <span className="flex w-full aspect-square items-center justify-center"><Ban size={28} className="text-stone-400" /></span>
                        ) : (
                          <span className="block w-full aspect-square"><RawSvgClothingPreview index={idx} selected={selected}
                            color={selected ? (dualTarget === "right" ? dualRightColor : dualLeftColor) : undefined} alt={t(name)} /></span>
                        )}
                        {selected && (
                          <span className="gs-sel-badge absolute top-1 right-1 bg-[color:var(--t-accent)] text-white rounded-full p-0.5 shadow-sm z-10"><Check size={10} strokeWidth={3} /></span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className={dualStep === 3 && sameDress ? "hidden" : ""}>{clothMoreButton(dualTarget === "right" ? "right" : "left")}</div>
              </div>
            )}
          </div>

          {showClothingColorPicker && activeClothingIndex >= 0 && (
            <div
              ref={clothingPopupRef}
              data-no-drag
              style={{
                left: clothingPopupPos.left,
                top: clothingPopupPos.above ? undefined : clothingPopupPos.top,
                bottom: clothingPopupPos.above ? clothingPopupPos.bottom : undefined,
              }}
              className="absolute w-full max-w-[280px] bg-[color:var(--t-pop)] border-2 border-[color:var(--t-accent)] rounded-2xl shadow-xl p-4 z-[60] animate-in fade-in zoom-in-95 duration-150"
            >
              <span
                aria-hidden="true"
                style={{ left: clothingPopupPos.caretX - 7 }}
                className={`absolute h-3.5 w-3.5 rotate-45 bg-[color:var(--t-pop)] border-[color:var(--t-accent)] ${
                  clothingPopupPos.above
                    ? "-bottom-[9px] border-b-2 border-r-2"
                    : "-top-[9px] border-t-2 border-l-2"
                }`}
              />
              <div className="flex justify-between items-center mb-3">
                <span className="text-sm font-semibold text-[color:var(--t-ink)]">
                  <AiT>{CLOTHING_NAMES[activeClothingIndex] || "Clothing"}</AiT>
                  <AiT>
                    {"\u2014 Pick a\n                  Color\n                "}
                  </AiT>
                </span>

                <button
                  type="button"
                  onClick={() => setShowClothingColorPicker(false)}
                  className="text-stone-400 hover:text-stone-600 cursor-pointer p-0.5"
                  aria-label={t("Close clothing color picker")}
                >
                  <X size={14} />
                </button>
              </div>

              <div className="grid grid-cols-6 gap-2.5">
                {CLOTHING_COLORS.map((color) => {
                  const isColorActive =
                    currentColor.toUpperCase() === color.hex.toUpperCase();
                  return (
                    <button
                      key={color.hex}
                      type="button"
                      onClick={() => handleColorChange(color.hex)}
                      title={t(color.name)}
                      style={{ backgroundColor: color.hex }}
                      className={`w-8 h-8 rounded-full border border-stone-400/40 shadow-sm flex items-center justify-center transition-transform hover:scale-110 cursor-pointer relative ${
                        isColorActive
                          ? "ring-2 ring-[color:var(--t-accent)] ring-offset-2 ring-offset-[color:var(--t-pop)]"
                          : ""
                      }`}
                    >
                      {isColorActive && (
                        <Check
                          size={12}
                          className={
                            color.hex === "#FFFFFF" || color.hex === "#E5E7EB"
                              ? "text-stone-900"
                              : "text-white"
                          }
                          strokeWidth={3}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
              {!isDualMode && canHaveTie(CLOTHING_NAMES[activeClothingIndex]) && (
                <TiePicker
                  compact
                  className="mt-3"
                  value={getTieFromGuides(activeGuides)}
                  onChange={(name) => setActiveGuides((prev) => withTie(prev, name))}
                />
              )}
            </div>
          )}
        </div>

        {isDualMode && dualStep === 4 && (
          <div className="gs-sec mb-3 space-y-2">
            <div className="rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-3 text-[13.5px]">
              <p className="mb-1.5 text-[14px] font-bold text-[color:var(--t-ink)]">আপনার পছন্দ</p>
              {[
                { label: "মাপ", value: dualSizeLabel, step: 0 },
                { label: coupleByRole ? "ছেলের পোশাক" : "বাম পাশের পোশাক", value: t(CLOTHING_NAMES[leftClothing] || "No clothing"), step: 2 },
                { label: coupleByRole ? "মেয়ের পোশাক" : "ডান পাশের পোশাক", value: t(CLOTHING_NAMES[rightClothing] || "No clothing"), step: coupleByRole ? 2 : 3 },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-2 border-t border-[color:var(--t-line)] py-1.5 first:border-t-0">
                  <span className="text-stone-600">{row.label}</span>
                  <span className="flex items-center gap-2">
                    <span className="font-semibold text-[color:var(--t-ink)]">{row.value}</span>
                    <button type="button" onClick={() => setDualStep(row.step)} className="text-[12px] font-bold text-[color:var(--t-accent)] underline cursor-pointer">বদলান</button>
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between gap-2 border-t border-[color:var(--t-line)] py-1.5">
                <span className="text-stone-600">ব্যাকগ্রাউন্ড</span>
                <button type="button" onClick={() => setDualStep(1)} className="text-[12px] font-bold text-[color:var(--t-accent)] underline cursor-pointer">বদলান</button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowDualExtras((v) => !v)}
              className="w-full rounded-xl border border-[color:var(--t-accent-border)] bg-[color:var(--t-accent-soft)] px-3 py-2 text-[13.5px] font-semibold text-[color:var(--t-accent-dark)] cursor-pointer"
            >
              {showDualExtras ? "অতিরিক্ত সম্পাদনা লুকান ▲" : "অতিরিক্ত সম্পাদনা (ঐচ্ছিক) ▼"}
            </button>
          </div>
        )}

        {/* EXTRA EDITING GUIDE */}
        <div className={`gs-sec mb-4 xl:mb-[clamp(4px,0.8vh,12px)] relative shrink-0 ${isDualMode && (dualStep !== 4 || !showDualExtras) ? "hidden" : ""}`}>
          <div className="gs-label flex justify-between items-center text-sm text-stone-500 xl:text-[length:1.0625rem] xl:font-bold xl:text-[color:var(--t-ink)] mb-2 pt-1">
            <span className="font-semibold">
              <AiT>{"EXTRA EDITING GUIDE"}</AiT>
            </span>
            <span
              className="text-[12px] xl:text-[length:0.875rem] bg-[color:var(--t-line)] text-[color:var(--t-ink)] px-1.5 py-0.5 rounded font-semibold tabular-nums"
              title={t("Editing presets plus custom instruction")}
            >
              {activeGuides.filter((g) => !isOptionEntry(g)).length}/{EDITING_GUIDES.length}
            </span>
          </div>

          <div className="rounded-2xl p-0.5">
            <div data-guide-scroller data-scroller data-grab className="gs-noscroll rounded-xl p-0.5">
            <div className="gs-guide-grid grid gap-2">
              {QUICK_EDITING_GUIDES.map((item) => {
                const active = activeGuides.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleGuide(item)}
                    title={t(item)}
                    data-prio={guideRank(item)}
                    className={`gs-guide-tile xl:min-h-0 min-h-[50px] flex flex-col items-center justify-center p-2 xl:p-2 rounded-xl border text-[13px] xl:text-[length:0.8125rem] font-semibold text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)] ${
                      active
                        ? "gs-guide-on border-[color:var(--t-accent)] bg-[color:var(--t-accent)]/10 text-[color:var(--t-accent)]"
                        : "border-[color:var(--t-line)] text-[color:var(--t-ink)] hover:bg-[color:var(--t-hover)]"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`gs-guide-icon mb-0.5 flex h-11 w-11 xl:h-[56px] xl:w-[56px] items-center justify-center rounded-lg transition-colors ${
                        active ? "bg-transparent" : "bg-transparent"
                      }`}
                    >
                      <GuideIcon label={item} size="100%" />
                    </span>
                    <span className="gs-guide-text leading-[1.15] line-clamp-2 xl:line-clamp-3 break-words">{t(item)}</span>
                  </button>
                );
              })}
            </div>
            </div>

            <div className="gs-actions grid grid-cols-1 gap-2 mt-2">
              <button
                type="button"
                onClick={() => setShowEditingGuideLibrary(true)}
                className="min-h-[36px] flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border border-[color:var(--t-accent-border)] bg-[color:var(--t-accent-soft)] text-[color:var(--t-accent-dark)] text-[13px] xl:text-[length:0.9375rem] font-semibold transition-colors hover:bg-[color:var(--t-highlight)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]"
              >
                <Search size={18} aria-hidden="true" />
                <AiT>{"Browse all editing guides"}</AiT>
                <span className="rounded-full bg-white/80 px-1.5 py-0.5 tabular-nums">
                  {EDITING_GUIDES.length}
                </span>
              </button>
            </div>
            <p className="gs-hint mt-1.5 text-[13px] xl:text-[length:0.8125rem] leading-snug text-stone-700">
              <AiT>{"Choose a few compatible edits for the best result."}</AiT>
            </p>
          </div>
        </div>
      </div>

      <div className="pt-2 mt-auto">
        {isDualMode && (
          <div className="mb-2 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={dualStep === 0}
                onClick={() => goDualStep(dualStep - 1)}
                className="rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] py-2 text-[14px] font-semibold text-[color:var(--t-ink)] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                ← আগের ধাপ
              </button>
              <button
                type="button"
                disabled={dualStep === DUAL_STEPS.length - 1 || dualStep >= dualMaxStep}
                onClick={() => goDualStep(dualStep + 1)}
                className="rounded-xl bg-[color:var(--t-accent)] py-2 text-[14px] font-bold text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                পরের ধাপ →
              </button>
            </div>
            {dualMissing.length > 0 && (
              <ul className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[13px] font-semibold text-amber-800">
                {dualMissing.map((m) => (
                  <li key={m}>⚠ {m}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        {onOpenSetupWizard && (
          <button
            type="button"
            onClick={onOpenSetupWizard}
            disabled={isGenerating}
            className="mb-2 w-full rounded-xl border-2 border-[color:var(--t-accent)]/70 bg-[color:var(--t-card)] px-3 py-2 xl:py-[clamp(5px,0.9vh,9px)] flex items-center justify-center gap-3 text-left transition-all hover:bg-[color:var(--t-highlight)] hover:shadow-md cursor-pointer active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[color:var(--t-accent)] text-white">
              <ListChecks size={18} />
            </span>
            <span className="min-w-0">
              <span className="block text-[15px] xl:text-[length:1rem] font-bold leading-tight text-[color:var(--t-ink)]">ধাপে ধাপে গাইড নিন</span>
              <span className="block text-[12px] xl:text-[length:0.75rem] leading-tight text-stone-600">কী সিলেক্ট করবেন বুঝতে না পারলে ক্লিক করুন, আমি সাজিয়ে দিচ্ছি</span>
            </span>
          </button>
        )}
        <button
          type="button"
          onClick={onGenerate}
          disabled={isGenerating || dualBlocked}
          className={`gs-gen w-full font-medium py-3 xl:py-[clamp(7px,1.2vh,12px)] rounded-xl shadow-md transition-all text-base xl:text-[length:1.125rem] flex items-center justify-center gap-2 ${
            isGenerating
              ? "bg-[color:var(--k-D42020)]/70 text-white cursor-not-allowed opacity-90"
              : dualBlocked
                ? "bg-stone-300 text-stone-500 cursor-not-allowed"
                : "bg-[color:var(--k-D42020)] hover:bg-[#AE1717] text-white cursor-pointer active:scale-[0.98]"
          }`}
        >
          {isGenerating ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              <span>
                <AiT>{"Generating Photo..."}</AiT>
              </span>
            </>
          ) : (
            <span>
              <AiT>{"Generate Photo"}</AiT>
            </span>
          )}
        </button>
      </div>
      </div>
      {clothModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="ai-editor-font fixed inset-0 z-[1000] flex items-center justify-center bg-stone-950/60 p-3 sm:p-5 backdrop-blur-sm animate-in fade-in duration-200"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setClothModal(null);
            }}
            role="presentation"
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="clothing-library-title"
              className="flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-[color:var(--t-card)] shadow-2xl animate-in zoom-in-95 slide-in-from-bottom-2 duration-200"
            >
              <div className="flex items-start gap-4 border-b border-stone-100 px-5 py-4 sm:px-7 sm:py-5">
                <div className="min-w-0 flex-1">
                  <h2 id="clothing-library-title" className="text-lg sm:text-xl font-semibold tracking-tight text-stone-900">
                    {modalGuided ? (
                      <span>
                        ধাপ {dualStep + 1}/{DUAL_STEPS.length}:{" "}
                        <span className="text-[color:var(--t-accent)]">{coupleByRole ? "জুটির পোশাক বাছা হয়েছে" : `${clothModal === "left" ? "বাম" : "ডান"} পাশের ব্যক্তির পোশাক বাছুন`}</span>
                      </span>
                    ) : (
                      <>
                        <AiT>{"Clothing Library"}</AiT>
                        {isDualMode && (
                          <span className="ml-2 text-base font-semibold text-[color:var(--t-accent)]">
                            — <AiT>{clothModal === "left" ? "Left Person" : "Right Person"}</AiT>
                          </span>
                        )}
                      </>
                    )}
                  </h2>
                  <p className="mt-1 text-sm sm:text-base leading-5 text-stone-500">
                    {modalGuided ? (coupleByRole ? "মেয়ের ছবিতে মেয়ের পোশাক আর ছেলের ছবিতে ছেলের পোশাক নিজে থেকেই বসবে। ছবি বাম বা ডান যেদিকেই থাকুক, কোনো সমস্যা নেই।" : "পোশাকে একবার চাপ দিন, তারপর নিচ থেকে পছন্দের রং বেছে নিন।") : <AiT>{"Choose a clothing style and its color."}</AiT>}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setClothModal(null)}
                  aria-label={t("Close")}
                  className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                >
                  <X size={19} />
                </button>
              </div>

              {clothTabBar("px-4 py-2.5 sm:px-6 border-b border-stone-100")}

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
                {modalGuided && clothModal === "left" && (
                  <div className="mb-4 space-y-2">
                    {couplePresetsBlock}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={sameDress}
                      onClick={() => {
                        const next = !sameDress;
                        setSameDress(next);
                        if (next) {
                          setCoupleByRole(false);
                          setRightClothing(leftClothing);
                          (setRightClothingColor ?? setInternalRightColor)(dualLeftColor);
                          setDressChosen((prev) => ({ ...prev, right: prev.left }));
                        }
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] px-3 py-2 text-left cursor-pointer"
                    >
                      <span className="text-[13.5px] font-semibold text-[color:var(--t-ink)]">দুজনের একই পোশাক (একবার বাছলেই হবে)</span>
                      <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${sameDress ? "bg-[color:var(--t-accent)]" : "bg-stone-300"}`}>
                        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${sameDress ? "left-[22px]" : "left-0.5"}`} />
                      </span>
                    </button>
                    <p className="pt-1 text-[13.5px] font-bold text-[color:var(--t-ink)]">অথবা নিজে বাছুন</p>
                  </div>
                )}
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10">
                  <button
                    type="button"
                    onClick={() => pickClothingInModal(-1)}
                    aria-label={t("No clothing")}
                    title={t("No clothing")}
                    className={`flex w-full flex-col items-center justify-start gap-1 rounded-xl border px-1 pt-1.5 pb-1 transition-all cursor-pointer hover:bg-[color:var(--t-hover)] ${
                      modalSelected === -1 ? "border-[color:var(--t-accent)] ring-2 ring-[color:var(--t-accent)]/40 bg-[color:var(--t-highlight)]" : "border-[color:var(--t-line)] bg-[color:var(--t-card)]"
                    }`}
                  >
                    <span className="flex w-full aspect-square items-center justify-center"><Ban size={26} className="text-stone-400" /></span>
                    <span className="w-full truncate text-center text-[12px] leading-tight font-semibold text-stone-700">{t("No clothing")}</span>
                  </button>
                  {clothingIndexesFor(clothTab).map((idx) => {
                    const name = CLOTHING_NAMES[idx];
                    const picked = modalSelected === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => pickClothingInModal(idx)}
                        aria-label={t(name)}
                        title={t(name)}
                        className={`relative flex w-full flex-col items-center justify-start gap-1 overflow-hidden rounded-xl border px-1 pt-1.5 pb-1 transition-all cursor-pointer hover:bg-[color:var(--t-hover)] ${
                          picked ? "border-[color:var(--t-accent)] ring-2 ring-[color:var(--t-accent)]/40 bg-[color:var(--t-highlight)]" : "border-[color:var(--t-line)] bg-[color:var(--t-card)]"
                        }`}
                      >
                        <span className="block w-full aspect-square">
                          <RawSvgClothingPreview index={idx} selected={picked} color={picked ? modalColor : undefined} alt={t(name)} />
                        </span>
                        {picked && (
                          <span className="absolute top-1 right-1 z-10 rounded-full bg-[color:var(--t-accent)] p-0.5 text-white shadow-sm">
                            <Check size={10} strokeWidth={3} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-stone-100 bg-stone-50/70 px-4 py-3 sm:px-6">
                {clothModal === "single" && modalSelected >= 0 && setJerseyOptions && jerseySportOf(CLOTHING_NAMES[modalSelected] || "") && (
                  <div className="max-h-[42dvh] overflow-y-auto overscroll-contain">
                    <JerseyOptionsPanel
                      sport={jerseySportOf(CLOTHING_NAMES[modalSelected] || "") as "football" | "cricket"}
                      value={jerseyOptions}
                      onChange={setJerseyOptions}
                    />
                  </div>
                )}
                {modalSelected >= 0 && !(clothModal === "single" && jerseyOptions.teamId && jerseySportOf(CLOTHING_NAMES[modalSelected] || "")) && (
                  <div className="mb-3">
                    <p className="mb-2 text-sm font-semibold text-[color:var(--t-ink)]">
                      <AiT>{CLOTHING_NAMES[modalSelected] || "Clothing"}</AiT> <AiT>{"— Pick a Color"}</AiT>
                    </p>
                    <div className="flex flex-wrap gap-2.5">
                      {CLOTHING_COLORS.map((color) => {
                        const active = modalColor.toUpperCase() === color.hex.toUpperCase();
                        return (
                          <button
                            key={color.hex}
                            type="button"
                            onClick={() => pickColorInModal(color.hex)}
                            title={t(color.name)}
                            aria-label={t(color.name)}
                            style={{ backgroundColor: color.hex }}
                            className={`relative flex h-8 w-8 items-center justify-center rounded-full border border-stone-400/40 shadow-sm transition-transform hover:scale-110 cursor-pointer ${
                              active ? "ring-2 ring-[color:var(--t-accent)] ring-offset-2 ring-offset-[color:var(--t-card)]" : ""
                            }`}
                          >
                            {active && (
                              <Check size={12} strokeWidth={3} className={color.hex === "#FFFFFF" || color.hex === "#E5E7EB" ? "text-stone-900" : "text-white"} />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                {modalGuided ? (
                  <button
                    type="button"
                    disabled={!dressChosen[clothModal === "right" ? "right" : "left"]}
                    onClick={() => {
                      const from = clothModal;
                      setClothModal(null);
                      setDualStep(from === "left" ? (sameDress || coupleByRole ? 4 : 3) : 4);
                    }}
                    className="w-full cursor-pointer rounded-xl bg-[color:var(--t-accent)] px-4 py-2.5 text-base font-bold text-white transition hover:bg-[color:var(--t-accent-dark)] disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
                  >
                    {dressChosen[clothModal === "right" ? "right" : "left"]
                      ? clothModal === "left" && !sameDress && !coupleByRole
                        ? "ঠিক আছে, ডান পাশের ব্যক্তির ধাপে যান →"
                        : "ঠিক আছে, শেষ ধাপে যান →"
                      : "আগে একটা পোশাক বাছুন"}
                  </button>
                ) : (
                <button
                  type="button"
                  onClick={() => setClothModal(null)}
                  className="w-full cursor-pointer rounded-xl bg-[color:var(--t-accent)] px-4 py-2.5 text-base font-bold text-white transition hover:bg-[color:var(--t-accent-dark)]"
                >
                  <AiT>{"Done"}</AiT>
                </button>
                )}
              </div>
            </section>
          </div>,
          document.body,
        )}
      {showEditingGuideLibrary &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="ai-editor-font fixed inset-0 z-[1000] flex items-center justify-center bg-stone-950/60 p-3 sm:p-5 backdrop-blur-sm animate-in fade-in duration-200"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget)
                setShowEditingGuideLibrary(false);
            }}
            role="presentation"
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="editing-guide-library-title"
              aria-describedby="editing-guide-library-description"
              className="flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-[color:var(--t-card)] shadow-2xl animate-in zoom-in-95 slide-in-from-bottom-2 duration-200"
            >
              <div className="flex items-start gap-4 border-b border-stone-100 px-5 py-4 sm:px-7 sm:py-5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600">
                  <Sparkles size={20} aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2
                    id="editing-guide-library-title"
                    className="text-lg sm:text-xl font-semibold tracking-tight text-stone-900"
                  >
                    <AiT>{"Editing Guide Library"}</AiT>
                  </h2>
                  <p
                    id="editing-guide-library-description"
                    className="mt-1 text-sm sm:text-base leading-5 text-stone-500"
                  >
                    <AiT>{"Choose compatible edits to apply to your photo."}</AiT>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEditingGuideLibrary(false)}
                  aria-label={t("Close")}
                  className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                >
                  <X size={19} />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 border-b border-stone-100 bg-stone-50/70 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_220px] sm:px-6">
                <div className="relative">
                  <Search
                    size={15}
                    aria-hidden="true"
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none"
                  />
                  <input
                    ref={editingGuideSearchRef}
                    type="search"
                    value={guideSearch}
                    onChange={(event) => setGuideSearch(event.target.value)}
                    placeholder={t("Search editing guides...")}
                    aria-label={t("Search editing guides...")}
                    className="w-full rounded-xl border border-stone-200 bg-[color:var(--t-card)] py-2.5 pl-9 pr-3 text-base text-stone-900 placeholder:text-stone-400 outline-none transition focus:border-red-600 focus:ring-2 focus:ring-red-600/10"
                  />
                </div>
                <select
                  value={guideCategory}
                  onChange={(event) => setGuideCategory(event.target.value)}
                  aria-label={t("Filter editing guides by category")}
                  className="w-full rounded-xl border border-stone-200 bg-[color:var(--t-card)] px-3 py-2.5 text-base text-stone-800 outline-none transition focus:border-red-600 focus:ring-2 focus:ring-red-600/10 cursor-pointer"
                >
                  {EDITING_GUIDE_CATEGORIES.map((category) => (
                    <option key={category.id} value={category.id}>
                      {t(category.label)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
                <div className="mb-3 flex items-center justify-between gap-3 text-sm text-stone-500">
                  <span>
                    {filteredEditingGuides.length} <AiT>{"presets shown"}</AiT>
                  </span>
                  <span className="tabular-nums">
                    {activeGuides.filter((g) => !isOptionEntry(g)).length} <AiT>{"selected"}</AiT>
                  </span>
                </div>
                {filteredEditingGuides.length > 0 ? (
                  <div className="space-y-5">
                    {groupedEditingGuides.map((group) => (
                      <section key={group.id} aria-label={t(group.label)}>
                        <h3 className="sticky top-0 z-[1] -mx-1 mb-2 flex items-center gap-2 bg-[color:var(--t-card)]/95 px-1 py-1.5 text-sm sm:text-base font-bold text-[color:var(--t-ink)] backdrop-blur">
                          <span className="h-4 w-1 rounded-full bg-red-600" aria-hidden="true" />
                          <span>{t(group.label)}</span>
                          <span className="rounded-full bg-[color:var(--t-line)] px-2 py-0.5 text-[12px] font-semibold tabular-nums text-[color:var(--t-ink)]">
                            {group.guides.length}
                          </span>
                        </h3>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                          {group.guides.map((guide) => {
                            const active = activeGuides.includes(guide.label);
                            return (
                              <button
                                key={guide.label}
                                type="button"
                                aria-pressed={active}
                                onClick={() => toggleGuide(guide.label)}
                                title={t(guide.label)}
                                className={`flex min-h-[64px] items-start rounded-xl border p-3 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 ${
                                  active
                                    ? "border-red-600 bg-red-50 ring-1 ring-red-100"
                                    : "border-stone-200 bg-[color:var(--t-card)] hover:border-red-200 hover:bg-[color:var(--t-hover)]"
                                }`}
                              >
                                <span className="flex w-full items-start justify-between gap-2">
                                  <span className="flex min-w-0 items-start gap-2">
                                    <span
                                      aria-hidden="true"
                                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors"
                                    >
                                      <GuideIcon label={guide.label} size={36} />
                                    </span>
                                    <span className={`min-w-0 text-sm sm:text-base font-medium leading-5 ${active ? "text-red-700" : "text-stone-800"}`}>
                                      {t(guide.label)}
                                    </span>
                                  </span>
                                  <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${active ? "border-red-600 bg-red-600 text-white" : "border-stone-300 text-transparent"}`}>
                                    <Check size={10} strokeWidth={3} aria-hidden="true" />
                                  </span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-stone-300 px-4 py-12 text-center text-base text-stone-500">
                    <AiT>{"No matching editing guides."}</AiT>
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-stone-100 bg-[color:var(--t-card)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <p className="text-[13px] leading-5 text-stone-500">
                  <AiT>{"Choose a few compatible edits for the best result."}</AiT>
                </p>
                <button
                  type="button"
                  onClick={() => setShowEditingGuideLibrary(false)}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-2 text-base font-semibold text-white transition-colors hover:bg-red-700 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                >
                  <Check size={16} aria-hidden="true" />
                  <AiT>{"Done"}</AiT>
                </button>
              </div>
            </section>
          </div>,
          document.body,
        )}
    </div>
  );
}
