"use client";
import { useSebaLagbeToolsI18n } from "@/app/seba-lagbe-tools/_i18n";
import React from "react";
import {
  RotateCw,
  Wand2,
  Sparkles,
  Palette,
  Contrast,
  Check,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/* Shared English ↔ Bangla translation for the NID PDF settings panel        */
/* -------------------------------------------------------------------------- */
const NID_SETTINGS_TRANSLATIONS: Record<string, string> = {
  "auto crop": "স্বয়ংক্রিয় ক্রপ",
  on: "চালু",
  off: "বন্ধ",
  "detecting front card edges…": "সামনের কার্ডের প্রান্ত শনাক্ত করা হচ্ছে…",
  "detecting back card edges…": "পেছনের কার্ডের প্রান্ত শনাক্ত করা হচ্ছে…",
  "new uploads are cropped automatically.":
    "নতুন আপলোড করা ছবিগুলো স্বয়ংক্রিয়ভাবে ক্রপ করা হবে।",
  "upload the photos, pick an option, then press start.":
    "ছবি আপলোড করুন, বিকল্প বেছে “শুরু করুন” চাপুন।",
  start: "শুরু করুন",
  "start again": "আবার শুরু করুন",
  "working…": "কাজ চলছে…",
  "upload the nid photos first.": "আগে NID-এর ছবি আপলোড করুন।",
  "front is cropped first, then the back.":
    "প্রথমে সামনের অংশ, তারপর পেছনের অংশ ক্রপ হবে।",
  "images stay original. use crop manually.":
    "ছবিগুলো মূল অবস্থায় থাকবে। প্রয়োজনে নিজে ক্রপ করুন।",
  "page settings": "পৃষ্ঠার সেটিংস",
  layout: "বিন্যাস",
  switch: "পরিবর্তন করুন",
  rotate: "ঘোরানো",
  "rotate 90°": "৯০° ঘোরান",
  "position on page": "পৃষ্ঠায় অবস্থান",
  top: "উপরে",
  center: "মাঝখানে",
  bottom: "নিচে",
  copies: "কপি সংখ্যা",
  "cleanup style": "পরিষ্কার করার ধরন",
  reset: "রিসেট করুন",
  "plain clean": "সাধারণ পরিষ্কার",
  "colour clean": "রঙ পরিষ্কার",
  "colour scan": "রঙিন স্ক্যান",
  "black & white": "সাদা-কালো",
  "ai does": "AI কী করবে",
  "photo finish": "ছবির ধরন",
  "crop only (fast)": "শুধু ক্রপ (দ্রুত)",
  "restore colour (ai)": "রং ফিরিয়ে আনুন (AI)",
  "no ai is used — done in your browser, fast. for black & white, use cleanup style below.":
    "AI লাগে না — ব্রাউজারেই দ্রুত হয়। সাদা-কালো করতে নিচের “পরিষ্কার করার ধরন” ব্যবহার করুন।",
  "ai is used, so each photo can take up to a minute. the ai never changes what is printed on the card.":
    "AI ব্যবহার হবে, তাই প্রতিটি ছবিতে প্রায় ১ মিনিট লাগতে পারে। কার্ডে যা ছাপা আছে AI তা বদলাবে না।",
  "applies to the next crop. the ai never changes what is printed on the card.":
    "পরের ক্রপ থেকে প্রযোজ্য হবে। কার্ডে যা ছাপা আছে AI তা বদলাবে না।",
  "fine tuning": "সূক্ষ্ম সমন্বয়",
  "remove shadows and stains": "ছায়া ও দাগ সরানো",
  "increase blacks": "কালো অংশ গাঢ় করা",
  "colour intensity": "রঙের তীব্রতা",
  "deepen text": "লেখা আরও গাঢ় করা",
  "turn auto crop off": "স্বয়ংক্রিয় ক্রপ বন্ধ করুন",
  "turn auto crop on": "স্বয়ংক্রিয় ক্রপ চালু করুন",
  portrait: "উল্লম্ব",
  landscape: "আড়াআড়ি",
  "rounded corners": "গোলাকার কোণা",
  "what is it for?": "কী কাজে লাগবে?",
  photocopy: "ফটোকপি",
  "2 copies": "২ কপি",
  "colour print": "রঙিন",
  "online pdf": "অনলাইন PDF",
  "pick one — the other settings are set for you.":
    "একটি বেছে নিন — বাকি সেটিং নিজে থেকে ঠিক হবে।",
  "black & white, 1 copy — for banks, offices and sim shops.":
    "সাদা-কালো, ১ কপি — ব্যাংক, অফিস, সিমে জমা দিতে।",
  "black & white, 2 copies — to submit in two places.":
    "সাদা-কালো, ২ কপি — দুই জায়গায় জমা দিতে।",
  "clean colour copy, 1 copy.": "রঙিন পরিষ্কার কপি, ১টি।",
  "front above back, centred — for uploading to online applications.":
    "সামনে উপরে, পেছনে নিচে, মাঝখানে — অনলাইন আবেদনে আপলোড দিতে।",
  "text on the copy": "কপির ওপর লেখা",
  "(stops misuse)": "(অপব্যবহার ঠেকাতে)",
  "with date": "তারিখসহ",
  examples: "উদাহরণ",
  "e.g. for bank account opening only": "যেমন: শুধু ব্যাংক হিসাব খোলার জন্য",
  "appears as light red text across each card in print and pdf.":
    "প্রিন্ট ও PDF-এ প্রতিটি কার্ডের ওপর হালকা লাল লেখা থাকবে।",
  "for bank account opening only": "শুধু ব্যাংক হিসাব খোলার জন্য",
  "for sim registration only": "শুধু সিম নিবন্ধনের জন্য",
  "for job application only": "শুধু চাকরির আবেদনের জন্য",
  "for admission only": "শুধু ভর্তির জন্য",
  "clear text": "লেখা মুছুন",
};

function normalizeNidSettingsText(value: string) {
  return value
    .replace(/\\r?\\n/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function translateNidSettingsText(
  value: string,
  locale: string | undefined,
  baseL: (value: string) => string,
) {
  const raw = value ?? "";
  if (!locale || !String(locale).toLowerCase().startsWith("bn")) return raw;
  const exact = NID_SETTINGS_TRANSLATIONS[normalizeNidSettingsText(raw)];
  if (exact) {
    const lead = raw.match(/^\s*/)?.[0] ?? "";
    const trail = raw.match(/\s*$/)?.[0] ?? "";
    return `${lead}${exact}${trail}`;
  }

  const dynamicDetect = /^detecting (front|back) card edges…$/i.exec(
    normalizeNidSettingsText(raw),
  );
  if (dynamicDetect) {
    return dynamicDetect[1] === "front"
      ? "সামনের কার্ডের প্রান্ত শনাক্ত করা হচ্ছে…"
      : "পেছনের কার্ডের প্রান্ত শনাক্ত করা হচ্ছে…";
  }

  return raw;
}

function useNidSettingsText() {
  const { locale, L: baseL } = useSebaLagbeToolsI18n();
  const t = React.useCallback(
    (value: string) => translateNidSettingsText(value, locale, baseL),
    [locale, baseL],
  );
  return { t, locale };
}

function NidSettingsT({ children }: { children: React.ReactNode }) {
  const { t } = useNidSettingsText();
  if (typeof children !== "string") return <>{children}</>;
  return <>{t(children)}</>;
}

type FilterPresetId = "plain" | "color" | "scan" | "bw";
type Orientation = "portrait" | "landscape";
type LayoutMode = "side-by-side" | "stacked";
type PagePosition = "top" | "center" | "bottom";

// What each cleanup style sets: [shadowRemoval, blackBoost, saturation, textDeepen].
const CLEANUP_PRESETS: Record<
  FilterPresetId,
  { shadowRemoval: number; blackBoost: number; saturation: number; textDeepen: number }
> = {
  plain: { shadowRemoval: 0, blackBoost: 0, saturation: 0, textDeepen: 0 },
  color: { shadowRemoval: 20, blackBoost: 10, saturation: 30, textDeepen: 10 },
  scan: { shadowRemoval: 40, blackBoost: 30, saturation: 50, textDeepen: 30 },
  bw: { shadowRemoval: 60, blackBoost: 50, saturation: 0, textDeepen: 50 },
};
const CLEANUP_BUTTONS: {
  id: FilterPresetId;
  label: string;
  icon: typeof Wand2;
}[] = [
  { id: "plain", label: "Plain clean", icon: Wand2 },
  { id: "color", label: "Colour clean", icon: Sparkles },
  { id: "scan", label: "Colour scan", icon: Palette },
  { id: "bw", label: "Black & white", icon: Contrast },
];

// One-click setups for the most common real-life uses of an NID copy.
const QUICK_SETUPS: {
  key: string;
  label: string;
  hint: string;
  cleanup: FilterPresetId;
  layout: LayoutMode;
  position: PagePosition;
  copies: number;
}[] = [
  {
    key: "photocopy",
    label: "Photocopy",
    hint: "Black & white, 1 copy \u2014 for banks, offices and SIM shops.",
    cleanup: "bw",
    layout: "side-by-side",
    position: "top",
    copies: 1,
  },
  {
    key: "twoCopies",
    label: "2 copies",
    hint: "Black & white, 2 copies \u2014 to submit in two places.",
    cleanup: "bw",
    layout: "side-by-side",
    position: "top",
    copies: 2,
  },
  {
    key: "colourPrint",
    label: "Colour print",
    hint: "Clean colour copy, 1 copy.",
    cleanup: "color",
    layout: "side-by-side",
    position: "top",
    copies: 1,
  },
  {
    key: "onlinePdf",
    label: "Online PDF",
    hint: "Front above back, centred \u2014 for uploading to online applications.",
    cleanup: "plain",
    layout: "stacked",
    position: "center",
    copies: 1,
  },
];
const WATERMARK_EXAMPLES = [
  "For bank account opening only",
  "For SIM registration only",
  "For job application only",
  "For admission only",
];
const DEFAULT_QUICK_HINT = "Pick one \u2014 the other settings are set for you.";

const SEGMENT_ACTIVE =
  "bg-[color:var(--t-highlight)] text-[color:var(--t-accent-dark)] shadow-sm border border-[color:var(--t-accent)]";
const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40";

interface NidSettingsPanelProps {
  autoCrop: boolean;
  setAutoCrop: (val: boolean) => void;
  /** What the AI does besides cropping. Optional: the selector is hidden when not given. */
  aiFinish?: "crop" | "color" | "bw";
  setAiFinish?: (val: "crop" | "color" | "bw") => void;
  /** Starts the auto crop (front first, then back). Nothing runs until this is pressed. */
  onStartAutoCrop?: () => void;
  /** True when at least one NID photo is uploaded. */
  hasUploads?: boolean;
  /** True when every uploaded photo has already been auto cropped. */
  autoCropDone?: boolean;
  processingSide?: "front" | "back" | null;
  processingError?: string | null;
  orientation: Orientation;
  setOrientation: (val: Orientation) => void;
  layout: LayoutMode;
  setLayout: (val: LayoutMode) => void;
  rotation: number;
  setRotation: React.Dispatch<React.SetStateAction<number>>;
  position: PagePosition;
  setPosition: (val: PagePosition) => void;
  copies: number;
  setCopies: React.Dispatch<React.SetStateAction<number>>;
  roundedCorners: boolean;
  setRoundedCorners: (val: boolean) => void;
  filterPreset: FilterPresetId;
  setFilterPreset: (val: FilterPresetId) => void;
  shadowRemoval: number;
  setShadowRemoval: (val: number) => void;
  blackBoost: number;
  setBlackBoost: (val: number) => void;
  saturation: number;
  setSaturation: (val: number) => void;
  textDeepen: number;
  setTextDeepen: (val: number) => void;
  /** "For ... only" text stamped on the copy; empty = no stamp. */
  watermarkInput: string;
  setWatermarkInput: (val: string) => void;
  watermarkDate: boolean;
  setWatermarkDate: (val: boolean) => void;
  watermarkMaxLength: number;
}
export default function NidSettingsPanel({
  autoCrop,
  setAutoCrop,
  aiFinish = "crop",
  setAiFinish,
  onStartAutoCrop,
  hasUploads = false,
  autoCropDone = false,
  processingSide = null,
  processingError = null,
  orientation,
  setOrientation,
  layout,
  setLayout,
  rotation,
  setRotation,
  position,
  setPosition,
  copies,
  setCopies,
  roundedCorners,
  setRoundedCorners,
  filterPreset,
  setFilterPreset,
  shadowRemoval,
  setShadowRemoval,
  blackBoost,
  setBlackBoost,
  saturation,
  setSaturation,
  textDeepen,
  setTextDeepen,
  watermarkInput,
  setWatermarkInput,
  watermarkDate,
  setWatermarkDate,
  watermarkMaxLength,
}: NidSettingsPanelProps) {
  const { t } = useNidSettingsText();

  const applyCleanup = (id: FilterPresetId) => {
    const values = CLEANUP_PRESETS[id];
    setFilterPreset(id);
    setShadowRemoval(values.shadowRemoval);
    setBlackBoost(values.blackBoost);
    setSaturation(values.saturation);
    setTextDeepen(values.textDeepen);
  };
  const applyQuickSetup = (setup: (typeof QUICK_SETUPS)[number]) => {
    applyCleanup(setup.cleanup);
    setLayout(setup.layout);
    setOrientation("portrait");
    setPosition(setup.position);
    setCopies(setup.copies);
    setRoundedCorners(false);
  };
  // The quick setup that matches every current setting exactly (if any).
  const activeQuickSetup =
    QUICK_SETUPS.find((setup) => {
      const values = CLEANUP_PRESETS[setup.cleanup];
      return (
        filterPreset === setup.cleanup &&
        shadowRemoval === values.shadowRemoval &&
        blackBoost === values.blackBoost &&
        saturation === values.saturation &&
        textDeepen === values.textDeepen &&
        layout === setup.layout &&
        orientation === "portrait" &&
        position === setup.position &&
        copies === setup.copies &&
        !roundedCorners
      );
    }) ?? null;

  const fineTuning: {
    label: string;
    value: number;
    set: (val: number) => void;
  }[] = [
    { label: "Remove shadows and stains", value: shadowRemoval, set: setShadowRemoval },
    { label: "Increase blacks", value: blackBoost, set: setBlackBoost },
    { label: "Colour intensity", value: saturation, set: setSaturation },
    { label: "Deepen text", value: textDeepen, set: setTextDeepen },
  ];

  return (
    <div className="nid-settings-panel lg:col-span-4 bg-[color:var(--t-bg-3)] p-4 rounded-2xl border border-[color:var(--t-line)] shadow-sm space-y-4 text-[color:var(--t-ink)]">
      {/* Quick setup: what is the copy for? */}
      <div className="nid-settings-quick space-y-1.5">
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="text-[15px] font-bold text-[color:var(--t-ink)] shrink-0">
            <NidSettingsT>{"What is it for?"}</NidSettingsT>
          </span>
          <span
            className="text-[12.5px] font-medium text-[color:var(--t-ink-3)] truncate"
            title={t(activeQuickSetup?.hint ?? DEFAULT_QUICK_HINT)}
          >
            <NidSettingsT>
              {activeQuickSetup?.hint ?? DEFAULT_QUICK_HINT}
            </NidSettingsT>
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5 bg-[color:var(--t-card-3)] p-1 rounded-xl border border-[color:var(--t-line)]">
          {QUICK_SETUPS.map((setup) => {
            const isActive = setup.key === activeQuickSetup?.key;
            return (
              <button
                key={setup.key}
                type="button"
                onClick={() => applyQuickSetup(setup)}
                aria-pressed={isActive}
                title={t(setup.hint)}
                className={`min-w-0 px-1 py-1.5 text-[14px] font-bold leading-tight rounded-lg transition-all duration-200 cursor-pointer active:scale-[0.98] ${FOCUS_RING} ${
                  isActive
                    ? SEGMENT_ACTIVE
                    : "text-[color:var(--t-ink-2)] hover:text-[color:var(--t-ink)] hover:bg-[color:var(--t-hover)] border border-transparent"
                }`}
              >
                <NidSettingsT>{setup.label}</NidSettingsT>
              </button>
            );
          })}
        </div>
      </div>

      {/* Auto crop */}
      <div
        className={`nid-settings-auto-crop rounded-xl border p-2.5 transition-all duration-200 ${
          autoCrop
            ? "bg-[color:var(--t-accent)]/10 border-[color:var(--t-accent)]/30"
            : "bg-[color:var(--t-card-2)] border-[color:var(--t-line)]"
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-bold text-[color:var(--t-ink)]">
                <NidSettingsT>{"Auto crop"}</NidSettingsT>
              </span>
              <span
                className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full ${
                  autoCrop
                    ? "bg-emerald-600 text-white"
                    : "bg-[color:var(--t-line)] text-[color:var(--t-ink-2)]"
                }`}
              >
                <NidSettingsT>{autoCrop ? "ON" : "OFF"}</NidSettingsT>
              </span>
            </div>
            <span
              role="status"
              className="text-[13px] text-[color:var(--t-ink-3)] mt-0.5 leading-relaxed flex items-center gap-1.5"
            >
              {processingSide && (
                <RotateCw size={11} className="animate-spin shrink-0" />
              )}
              {processingSide ? (
                <NidSettingsT>{`Detecting ${processingSide} card edges…`}</NidSettingsT>
              ) : autoCrop ? (
                <NidSettingsT>
                  {"Upload the photos, pick an option, then press Start."}
                </NidSettingsT>
              ) : (
                <NidSettingsT>
                  {"Images stay original. Use Crop manually."}
                </NidSettingsT>
              )}
            </span>
          </div>

          <button
            type="button"
            aria-pressed={autoCrop}
            title={t(autoCrop ? "Turn Auto crop off" : "Turn Auto crop on")}
            onClick={() => setAutoCrop(!autoCrop)}
            disabled={processingSide !== null}
            className={`w-12 h-7 rounded-full transition-all duration-200 p-0.5 flex items-center shrink-0 ${FOCUS_RING} ${
              processingSide !== null
                ? "opacity-70 cursor-not-allowed"
                : "cursor-pointer active:scale-[0.98]"
            } ${
              autoCrop
                ? "bg-[color:var(--t-accent)] justify-end shadow-sm"
                : "bg-[color:var(--t-line-2)] justify-start"
            }`}
          >
            <div className="w-6 h-6 rounded-full bg-[color:var(--t-card)] shadow-md" />
          </button>
        </div>

        {autoCrop && setAiFinish && (
          <div className="mt-2.5">
            <span className="text-[13px] font-bold text-[color:var(--t-ink-2)]">
              <NidSettingsT>{"Photo finish"}</NidSettingsT>
            </span>
            <div
              role="radiogroup"
              className="mt-1 grid grid-cols-2 gap-1.5"
            >
              {(
                [
                  { id: "crop", label: "Crop only (fast)" },
                  { id: "color", label: "Restore colour (AI)" },
                ] as const
              ).map((option) => {
                const active = aiFinish === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={processingSide !== null}
                    onClick={() => setAiFinish(option.id)}
                    className={`rounded-lg border px-1.5 py-1.5 text-[13px] font-bold leading-tight transition-all duration-150 ${FOCUS_RING} ${
                      active
                        ? SEGMENT_ACTIVE
                        : "bg-[color:var(--t-card)] border-[color:var(--t-line)] text-[color:var(--t-ink-2)] hover:border-[color:var(--t-line-2)]"
                    } ${
                      processingSide !== null
                        ? "opacity-70 cursor-not-allowed"
                        : "cursor-pointer active:scale-[0.98]"
                    }`}
                  >
                    <NidSettingsT>{option.label}</NidSettingsT>
                  </button>
                );
              })}
            </div>
            <p className="mt-1 text-[12px] leading-relaxed text-[color:var(--t-ink-3)]">
              <NidSettingsT>
                {aiFinish === "color"
                  ? "AI is used, so each photo can take up to a minute. The AI never changes what is printed on the card."
                  : "No AI is used \u2014 done in your browser, fast. For black & white, use Cleanup style below."}
              </NidSettingsT>
            </p>
          </div>
        )}

        {autoCrop && onStartAutoCrop && (
          <div className="mt-2.5">
            <button
              type="button"
              onClick={onStartAutoCrop}
              disabled={!hasUploads || processingSide !== null}
              className={`w-full rounded-lg px-3 py-2 text-[14px] font-extrabold flex items-center justify-center gap-2 transition-all duration-150 ${FOCUS_RING} ${
                !hasUploads || processingSide !== null
                  ? "bg-[color:var(--t-line)] text-[color:var(--t-ink-3)] cursor-not-allowed"
                  : "bg-[color:var(--t-accent)] text-white shadow-sm hover:brightness-95 cursor-pointer active:scale-[0.98]"
              }`}
            >
              {processingSide ? (
                <RotateCw size={13} className="animate-spin shrink-0" />
              ) : (
                <Wand2 size={13} className="shrink-0" />
              )}
              <NidSettingsT>
                {processingSide
                  ? "Working…"
                  : autoCropDone
                    ? "Start again"
                    : "Start"}
              </NidSettingsT>
            </button>
            <p className="mt-1 text-[12px] leading-relaxed text-[color:var(--t-ink-3)]">
              <NidSettingsT>
                {hasUploads
                  ? "Front is cropped first, then the back."
                  : "Upload the NID photos first."}
              </NidSettingsT>
            </p>
          </div>
        )}

        {processingError && (
          <div className="mt-2 rounded-lg bg-[color:var(--t-accent-soft)] border border-[color:var(--t-accent-border)] text-[color:var(--t-accent-dark)] px-2 py-1.5 text-[13px] font-medium leading-relaxed">
            <NidSettingsT>{processingError}</NidSettingsT>
          </div>
        )}
      </div>

      {/* Page orientation */}
      <div className="nid-settings-page space-y-1.5">
        <div className="text-[13px] font-bold text-[color:var(--t-ink-2)]">
          <NidSettingsT>{"Page settings"}</NidSettingsT>
        </div>
        <div className="grid grid-cols-2 gap-1.5 bg-[color:var(--t-card-3)] p-1 rounded-xl border border-[color:var(--t-line)]">
          {(
            [
              { id: "portrait", box: "w-3 h-4" },
              { id: "landscape", box: "w-4 h-3" },
            ] as const
          ).map(({ id, box }) => (
            <button
              key={id}
              type="button"
              onClick={() => setOrientation(id)}
              aria-pressed={orientation === id}
              className={`py-1.5 text-[15px] font-bold rounded-lg transition-all duration-200 flex justify-center items-center gap-1.5 cursor-pointer active:scale-[0.98] ${FOCUS_RING} ${
                orientation === id
                  ? SEGMENT_ACTIVE
                  : "text-[color:var(--t-ink-2)] hover:text-[color:var(--t-ink)] hover:bg-[color:var(--t-hover)]"
              }`}
            >
              <div className={`${box} border-2 border-current rounded-xs`} />
              <NidSettingsT>{id}</NidSettingsT>
            </button>
          ))}
        </div>
      </div>

      {/* Layout */}
      <div className="nid-settings-layout space-y-1.5">
        <div className="flex justify-between items-center text-[13px] font-bold text-[color:var(--t-ink-2)]">
          <span>
            <NidSettingsT>{"Layout"}</NidSettingsT>
          </span>
          <button
            type="button"
            onClick={() =>
              setLayout(layout === "side-by-side" ? "stacked" : "side-by-side")
            }
            className={`text-[13px] text-[color:var(--t-accent)] hover:text-[color:var(--t-accent-dark)] font-bold hover:underline cursor-pointer transition-colors duration-150 rounded ${FOCUS_RING}`}
          >
            <NidSettingsT>{"Switch"}</NidSettingsT>
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2 bg-[color:var(--t-card-3)] p-1 rounded-xl border border-[color:var(--t-line)]">
          <button
            type="button"
            onClick={() => setLayout("side-by-side")}
            aria-pressed={layout === "side-by-side"}
            className={`py-2 text-[15px] font-bold rounded-lg flex justify-center items-center gap-1 transition-all duration-200 cursor-pointer active:scale-[0.98] ${FOCUS_RING} ${
              layout === "side-by-side"
                ? SEGMENT_ACTIVE
                : "text-[color:var(--t-ink-2)] hover:text-[color:var(--t-ink)] hover:bg-[color:var(--t-hover)]"
            }`}
          >
            <div className="flex gap-0.5">
              <div className="w-3 h-4 bg-[color:var(--t-accent)] rounded-xs" />
              <div className="w-3 h-4 bg-[color:var(--t-accent)] rounded-xs" />
            </div>
          </button>
          <button
            type="button"
            onClick={() => setLayout("stacked")}
            aria-pressed={layout === "stacked"}
            className={`py-2 text-[15px] font-bold rounded-lg flex justify-center items-center gap-1 transition-all duration-200 cursor-pointer active:scale-[0.98] ${FOCUS_RING} ${
              layout === "stacked"
                ? SEGMENT_ACTIVE
                : "text-[color:var(--t-ink-2)] hover:text-[color:var(--t-ink)] hover:bg-[color:var(--t-hover)]"
            }`}
          >
            <div className="flex flex-col gap-0.5">
              <div className="w-5 h-2 bg-[color:var(--t-accent)] rounded-xs" />
              <div className="w-5 h-2 bg-[color:var(--t-accent)] rounded-xs" />
            </div>
          </button>
        </div>
      </div>

      {/* Rotate */}
      <div className="nid-settings-rotate space-y-1.5">
        <div className="flex justify-between items-center text-[13px] font-bold text-[color:var(--t-ink-2)]">
          <span>
            <NidSettingsT>{"Rotate"}</NidSettingsT>
          </span>
          <button
            type="button"
            onClick={() => setRotation((prev) => (prev + 90) % 360)}
            className={`text-[13px] text-[color:var(--t-accent)] hover:text-[color:var(--t-accent-dark)] font-bold flex items-center gap-1 hover:underline cursor-pointer transition-colors duration-150 rounded ${FOCUS_RING}`}
          >
            <RotateCw size={12} />
            <NidSettingsT>{"Rotate 90\u00B0"}</NidSettingsT>
          </button>
        </div>
        <div className="grid grid-cols-4 gap-1 bg-[color:var(--t-card-3)] p-1 rounded-xl border border-[color:var(--t-line)] text-[15px] font-bold text-[color:var(--t-ink-2)]">
          {[0, 90, 180, 270].map((deg) => (
            <button
              key={deg}
              type="button"
              onClick={() => setRotation(deg)}
              aria-pressed={rotation === deg}
              className={`py-1.5 rounded-lg transition-all duration-200 cursor-pointer active:scale-[0.98] ${FOCUS_RING} ${
                rotation === deg ? SEGMENT_ACTIVE : "hover:bg-[color:var(--t-hover)]"
              }`}
            >
              {deg}&deg;
            </button>
          ))}
        </div>
      </div>

      {/* Position on page */}
      <div className="nid-settings-position space-y-1.5">
        <span className="text-[13px] font-bold text-[color:var(--t-ink-2)] block">
          <NidSettingsT>{"Position on page"}</NidSettingsT>
        </span>
        <div className="grid grid-cols-3 gap-1.5 bg-[color:var(--t-card-3)] p-1 rounded-xl border border-[color:var(--t-line)] text-[15px] font-bold text-[color:var(--t-ink-2)]">
          {(["top", "center", "bottom"] as const).map((pos) => (
            <button
              key={pos}
              type="button"
              onClick={() => setPosition(pos)}
              aria-pressed={position === pos}
              className={`py-1.5 rounded-lg capitalize transition-all duration-200 cursor-pointer active:scale-[0.98] ${FOCUS_RING} ${
                position === pos ? SEGMENT_ACTIVE : "hover:bg-[color:var(--t-hover)]"
              }`}
            >
              <NidSettingsT>{pos}</NidSettingsT>
            </button>
          ))}
        </div>
      </div>

      {/* Copies */}
      <div className="nid-settings-copies space-y-1.5">
        <span className="text-[13px] font-bold text-[color:var(--t-ink-2)] block">
          <NidSettingsT>{"Copies"}</NidSettingsT>
        </span>
        <div className="grid grid-cols-4 gap-1 bg-[color:var(--t-card-3)] p-1 rounded-xl border border-[color:var(--t-line)] text-[15px] font-bold text-[color:var(--t-ink-2)]">
          {[1, 2, 3, 4].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => setCopies(num)}
              aria-pressed={copies === num}
              className={`py-1.5 rounded-lg transition-all duration-200 cursor-pointer active:scale-[0.98] ${FOCUS_RING} ${
                copies === num ? SEGMENT_ACTIVE : "hover:bg-[color:var(--t-hover)]"
              }`}
            >
              {num}
            </button>
          ))}
        </div>
      </div>

      {/* Rounded corners */}
      <div className="nid-settings-rounded flex items-center justify-between pt-1">
        <span className="text-[15px] font-bold text-[color:var(--t-ink)]">
          <NidSettingsT>{"Rounded corners"}</NidSettingsT>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={roundedCorners}
          aria-label={t("Rounded corners")}
          onClick={() => setRoundedCorners(!roundedCorners)}
          className={`w-11 h-6 rounded-full transition-colors duration-200 p-0.5 flex items-center cursor-pointer active:scale-[0.98] ${FOCUS_RING} ${
            roundedCorners
              ? "bg-[color:var(--t-accent)] justify-end"
              : "bg-[color:var(--t-line-2)] justify-start"
          }`}
        >
          <div className="w-5 h-5 rounded-full bg-[color:var(--t-card)] shadow-md" />
        </button>
      </div>

      {/* Text stamped on the copy, so it cannot be reused for something else */}
      <div className="nid-settings-watermark space-y-1.5 border-t border-[color:var(--t-line)] pt-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="nid-watermark-input"
            className="text-[15px] font-bold text-[color:var(--t-ink)] min-w-0 truncate"
          >
            <NidSettingsT>{"Text on the copy"}</NidSettingsT>{" "}
            <span className="text-[12.5px] font-medium text-[color:var(--t-ink-3)]">
              <NidSettingsT>{"(stops misuse)"}</NidSettingsT>
            </span>
          </label>
          <label className="flex items-center gap-1.5 text-[13px] font-semibold text-[color:var(--t-ink)] cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={watermarkDate}
              onChange={(e) => setWatermarkDate(e.target.checked)}
              disabled={!watermarkInput.trim()}
              className="h-4 w-4 accent-[color:var(--t-accent)]"
            />
            <NidSettingsT>{"With date"}</NidSettingsT>
          </label>
        </div>
        <div className="flex gap-1.5">
          <input
            id="nid-watermark-input"
            type="text"
            value={watermarkInput}
            maxLength={watermarkMaxLength}
            onChange={(e) => setWatermarkInput(e.target.value)}
            placeholder={t("e.g. For bank account opening only")}
            title={t("Appears as light red text across each card in print and PDF.")}
            className={`min-w-0 flex-1 rounded-lg border border-[color:var(--t-line)] bg-white px-2.5 py-1.5 text-[14px] font-medium text-[color:var(--t-ink)] placeholder:text-[#A8977A] ${FOCUS_RING}`}
          />
          <select
            aria-label={t("Examples")}
            value=""
            onChange={(e) => {
              if (e.target.value) setWatermarkInput(t(e.target.value));
            }}
            className={`w-[84px] shrink-0 rounded-lg border border-[color:var(--t-line)] bg-[color:var(--t-card-2)] px-1.5 text-[13px] font-semibold text-[color:var(--t-ink-2)] cursor-pointer ${FOCUS_RING}`}
          >
            <option value="">{t("Examples")}</option>
            {WATERMARK_EXAMPLES.map((example) => (
              <option key={example} value={example}>
                {t(example)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Cleanup style */}
      <div className="nid-settings-cleanup space-y-4 border-t border-[color:var(--t-line)] pt-3">
        <div className="flex justify-between items-center">
          <span className="text-[15px] font-bold text-[color:var(--t-ink)]">
            <NidSettingsT>{"Cleanup style"}</NidSettingsT>
          </span>
          <button
            type="button"
            onClick={() => applyCleanup("plain")}
            className={`text-[15px] text-[color:var(--t-accent)] hover:text-[color:var(--t-accent-dark)] font-bold hover:underline cursor-pointer transition-colors duration-150 rounded ${FOCUS_RING}`}
          >
            <NidSettingsT>{"Reset"}</NidSettingsT>
          </button>
        </div>

        <div className="nid-settings-presets bg-[color:var(--t-card-3)] p-2 rounded-2xl grid grid-cols-2 gap-2">
          {CLEANUP_BUTTONS.map(({ id, label, icon: Icon }) => {
            const isActive = filterPreset === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => applyCleanup(id)}
                aria-pressed={isActive}
                className={`relative py-3 px-2 rounded-xl flex flex-col items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer active:scale-[0.98] ${FOCUS_RING} ${
                  isActive
                    ? `${SEGMENT_ACTIVE} ring-2 ring-[color:var(--t-accent)]/40 font-semibold`
                    : "border border-transparent text-[color:var(--t-ink-2)] hover:bg-[color:var(--t-hover)] hover:-translate-y-0.5 hover:shadow-sm"
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[color:var(--t-accent)] text-white flex items-center justify-center"
                  >
                    <Check size={10} strokeWidth={3} />
                  </span>
                )}
                <Icon
                  size={18}
                  className={isActive ? "text-[color:var(--t-accent)]" : "text-[color:var(--t-ink-2)]"}
                />
                <span className="text-[15px] font-semibold text-center leading-tight">
                  <NidSettingsT>{label}</NidSettingsT>
                </span>
              </button>
            );
          })}
        </div>

        {/* Fine tuning */}
        <div className="nid-settings-fine-tuning space-y-3 pt-1 border-t border-[color:var(--t-line)]">
          <span className="text-[15px] font-bold text-[color:var(--t-ink)] block">
            <NidSettingsT>{"Fine tuning"}</NidSettingsT>
          </span>
          <div className="nid-settings-range-grid space-y-3">
            {fineTuning.map(({ label, value, set }) => (
              <div key={label} className="space-y-1.5">
                <div className="flex justify-between items-center text-[13px] font-bold text-[color:var(--t-ink-2)]">
                  <span>
                    <NidSettingsT>{label}</NidSettingsT>
                  </span>
                  <span className="min-w-[28px] h-6 px-1 rounded bg-[color:var(--t-accent-soft)] text-[color:var(--t-accent)] border border-[color:var(--t-accent-border)] flex items-center justify-center text-[13px] font-bold">
                    {value}
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={value}
                  aria-label={t(label)}
                  onChange={(e) => set(Number(e.target.value))}
                  className="w-full h-2 bg-[color:var(--t-line)] rounded-lg appearance-none cursor-pointer accent-[color:var(--t-accent)]"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
