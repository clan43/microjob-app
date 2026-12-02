"use client";
import { useSebaLagbeToolsI18n } from "@/app/seba-lagbe-tools/_i18n";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import Link from "next/link";
import {
  CreditCard,
  Star,
  Share2,
  ArrowLeft,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Upload,
  Trash2,
  ArrowLeftRight,
  Copy,
  RefreshCw,
  FileText,
  Crop,
  X,
  Minimize2,
  ChevronRight,
  Eye,
  CheckCircle2,
} from "lucide-react";
import jsPDF from "jspdf";
import { useActiveBrand } from "@/app/_components/useActiveBrand";
import { addBrandWatermarkToPdfPage, buildPrintBrandMarkup, prepareOutputBranding, type PreparedOutputBrand } from "@/app/_lib/outputBranding";
import { createPortal } from "react-dom";
import NidSettingsPanel from "@/components/nidToPdfComponent/NidSettingsPanel";
// Same client-side card/document corner detection (OpenCV.js) that the
// Document Scanner page uses. If this file lives in another folder, change the
// path below (or copy documentCorners.ts next to this file).
import { detectDocumentCornersCv } from "./documentCorners";

/* -------------------------------------------------------------------------- */
/* Page-specific, hydration-safe English ↔ Bangla translation                */
/* -------------------------------------------------------------------------- */
const NID_TRANSLATIONS: Record<string, string> = {
  "passport joiner": "পাসপোর্ট ছবি সংযুক্তকারী",
  "front passport page": "পাসপোর্টের সামনের পাতা",
  "back passport page": "পাসপোর্টের পেছনের পাতা",
  "passport photo…": "পাসপোর্ট ছবির প্রক্রিয়া চলছে…",
  "passport page": "পাসপোর্টের পাতা",
  "turn passport front and back page photos into a clean a4 pdf — icao 88×125 mm layout, all in your browser.":
    "ব্রাউজারেই পাসপোর্টের সামনের ও পেছনের পাতার ছবি একত্র করে ICAO ৮৮×১২৫ মিমি মাপে পরিষ্কার A4 PDF তৈরি করুন।",
  "front passport image is not available.":
    "সামনের পাতার ছবিটি পাওয়া যাচ্ছে না।",
  "back passport image is not available.":
    "পেছনের পাতার ছবিটি পাওয়া যাচ্ছে না।",
  "final cropped front of passport page":
    "পাসপোর্টের সামনের চূড়ান্ত ক্রপ করা ছবি",
  "final cropped back of passport page":
    "পাসপোর্টের পেছনের চূড়ান্ত ক্রপ করা ছবি",
  "crop —": "ক্রপ —",
  "drag all four orange corner handles onto the card edges. the selected area will be straightened to a cr80-sized rectangle.":
    "কমলার চারটি কোণার হ্যান্ডেল কার্ডের প্রান্তে টেনে বসান। নির্বাচিত অংশটি CR80 আকারের একটি সোজা আয়তক্ষেত্রে রূপান্তরিত হবে।",
  "loading image…": "ছবি লোড হচ্ছে…",
  "cropping…": "ক্রপ করা হচ্ছে…",
  "reset corners": "কোণাগুলো রিসেট করুন",
  cancel: "বাতিল করুন",
  "apply crop": "ক্রপ প্রয়োগ করুন",
  "crop preview —": "ক্রপের পূর্বরূপ —",
  "this is the exact cropped image that will be used in your pdf.":
    "আপনার PDF-এ যে ক্রপ করা ছবিটি ব্যবহার হবে, এটি সেটির হুবহু পূর্বরূপ।",
  "loading final crop…": "চূড়ান্ত ক্রপ লোড হচ্ছে…",
  "review the final crop": "চূড়ান্ত ক্রপটি যাচাই করুন",
  "check that the full nid card is visible, all four corners are included, and no important text or edge is cut off.":
    "পুরো পাসপোর্ট পাতাটি দেখা যাচ্ছে কি না, চারটি কোণই আছে কি না এবং গুরুত্বপূর্ণ কোনো লেখা বা প্রান্ত কেটে গেছে কি না তা যাচাই করুন।",
  "output size:": "আউটপুটের আকার:",
  px: "পিক্সেল",
  "not correct? crop manually": "ঠিক হয়নি? নিজে ক্রপ করুন",
  "adjust all 4 card corners yourself": "চারটি কার্ডের কোণা নিজে ঠিক করুন",
  "looks correct — use this crop": "ঠিক আছে — এই ক্রপটি ব্যবহার করুন",
  "keep this image and continue to pdf": "এই ছবিটি রেখে PDF তৈরিতে এগিয়ে যান",
  "choose auto crop": "স্বয়ংক্রিয় ক্রপ বেছে নিন",
  "you uploaded both sides. which image should be auto-cropped?":
    "আপনি কার্ডের দুই পাশের ছবি আপলোড করেছেন। কোন ছবিটিতে স্বয়ংক্রিয় ক্রপ করা হবে?",
  "front only": "শুধু সামনের পাশ",
  "auto-crop only the front side.":
    "শুধু সামনের পাশের ছবিতে স্বয়ংক্রিয় ক্রপ করুন।",
  "back only": "শুধু পেছনের পাশ",
  "auto-crop only the back side.":
    "শুধু পেছনের পাশের ছবিতে স্বয়ংক্রিয় ক্রপ করুন।",
  "both sides": "দুই পাশই",
  "auto-crop front and back sequentially.":
    "সামনের ও পেছনের ছবি ধারাবাহিকভাবে স্বয়ংক্রিয় ক্রপ করুন।",
  "back to tools": "টুলসে ফিরে যান",
  "image tools": "ছবি সংক্রান্ত টুল",
  "nid joiner": "NID সংযুক্তকারী",
  free: "বিনামূল্যে",
  "turn nid card front and back photos into a clean a4 pdf — all in your browser.":
    "NID কার্ডের সামনের ও পেছনের ছবি একত্র করে ব্রাউজারেই পরিষ্কার A4 PDF তৈরি করুন।",
  "live preview": "লাইভ পূর্বরূপ",
  "a4 — 210 × 297 mm": "A4 — 210 × 297 মিমি",
  pages: "পৃষ্ঠা",
  "auto cropping": "স্বয়ংক্রিয়ভাবে ক্রপ করা হচ্ছে",
  "front and back": "সামনে ও পেছনে",
  "auto cropping front…": "সামনের ছবি স্বয়ংক্রিয়ভাবে ক্রপ করা হচ্ছে…",
  "auto crop applied · click to verify":
    "স্বয়ংক্রিয় ক্রপ প্রয়োগ হয়েছে · যাচাই করতে ক্লিক করুন",
  "manual crop applied · click to verify":
    "ম্যানুয়াল ক্রপ প্রয়োগ হয়েছে · যাচাই করতে ক্লিক করুন",
  "upload front side photo": "সামনের পাশের ছবি আপলোড করুন",
  "jpg · png · heic": "JPG · PNG · HEIC",
  "auto cropping back…": "পেছনের ছবি স্বয়ংক্রিয়ভাবে ক্রপ করা হচ্ছে…",
  "upload back side photo": "পেছনের পাশের ছবি আপলোড করুন",
  "both card photos added — ready to create pdf":
    "দুই পাশের কার্ডের ছবি যোগ করা হয়েছে — PDF তৈরির জন্য প্রস্তুত",
  "upload front and back photos to create pdf":
    "PDF তৈরি করতে সামনের ও পেছনের ছবি আপলোড করুন",
  reset: "রিসেট করুন",
  "creating...": "তৈরি করা হচ্ছে...",
  "create pdf": "PDF তৈরি করুন",
  "tools in the same category": "একই বিভাগের অন্যান্য টুল",
  "image size reducer": "ছবির আকার কমানো",
  "shrink jpg, png, and webp photos in your browser.":
    "ব্রাউজারেই JPG, PNG ও WebP ছবির আকার কমিয়ে দিন।",
  "remove background": "ব্যাকগ্রাউন্ড সরান",
  "erase portrait, product, or logo backgrounds easily.":
    "মানুষ, পণ্য বা লোগোর ছবির ব্যাকগ্রাউন্ড সহজেই মুছে দিন।",
  "turn passport photos into a clean a4 pdf.":
    "পাসপোর্টের ছবি একত্র করে পরিষ্কার A4 PDF তৈরি করুন।",
  "close manual crop": "ম্যানুয়াল ক্রপ বন্ধ করুন",
  "crop target": "ক্রপ করার ছবি",
  "close crop preview": "ক্রপের পূর্বরূপ বন্ধ করুন",
  "close auto crop selection": "স্বয়ংক্রিয় ক্রপ নির্বাচন বন্ধ করুন",
  "zoom in": "জুম বাড়ান",
  "rotate canvas": "ক্যানভাস ঘোরান",
  "zoom out": "জুম কমান",
  "reset zoom": "জুম রিসেট করুন",
  "swap front and back": "সামনের ও পেছনের ছবি অদলবদল করুন",
  "add copy": "আরেকটি কপি যোগ করুন",
  "rotate all 90°": "সবগুলো ৯০° ঘোরান",
  crop: "ক্রপ",
  "change image": "ছবি পরিবর্তন করুন",
  "rotate 90°": "৯০° ঘোরান",
  delete: "মুছে দিন",
  "click to verify this cropped image": "ক্রপ করা ছবিটি যাচাই করতে ক্লিক করুন",
  "auto crop could not find the nid card edges. you can turn auto crop off and use manual crop instead.":
    "স্বয়ংক্রিয় ক্রপ পাসপোর্ট পাতার প্রান্ত খুঁজে পায়নি। Auto crop বন্ধ করে ম্যানুয়াল Crop ব্যবহার করুন।",
  "opencv could not be loaded. check your internet connection or use manual crop.":
    "OpenCV লোড করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন অথবা ম্যানুয়াল Crop ব্যবহার করুন।",
  "auto crop was cancelled or timed out. please try again.":
    "স্বয়ংক্রিয় ক্রপ বাতিল হয়েছে বা নির্ধারিত সময় পেরিয়ে গেছে। আবার চেষ্টা করুন।",
  "could not prepare the print job. please try again.":
    "প্রিন্টের কাজ প্রস্তুত করা যায়নি। আবার চেষ্টা করুন।",
  "could not generate the pdf. please try again.":
    "PDF তৈরি করা যায়নি। আবার চেষ্টা করুন।",
  "could not load card image.": "কার্ডের ছবি লোড করা যায়নি।",
  "canvas context unavailable.": "ক্যানভাস প্রসেসিং সুবিধা পাওয়া যায়নি।",
  "canvas export failed.": "ক্যানভাস থেকে ফাইল তৈরি ব্যর্থ হয়েছে।",
  "could not create cropped image.": "ক্রপ করা ছবি তৈরি করা যায়নি।",
  "could not create destination crop canvas.":
    "চূড়ান্ত ক্রপের ক্যানভাস তৈরি করা যায়নি।",
  "could not create source crop canvas.":
    "উৎস ছবির ক্রপ ক্যানভাস তৈরি করা যায়নি।",
  "could not finalize the auto-cropped image.":
    "স্বয়ংক্রিয়ভাবে ক্রপ করা ছবিটি চূড়ান্ত করা যায়নি।",
  "could not normalize the auto-cropped image.":
    "স্বয়ংক্রিয়ভাবে ক্রপ করা ছবির অনুপাত ঠিক করা যায়নি।",
  "could not prepare the auto-cropped image.":
    "স্বয়ংক্রিয়ভাবে ক্রপ করা ছবি প্রস্তুত করা যায়নি।",
  "could not prepare the image for manual crop.":
    "ম্যানুয়াল ক্রপের জন্য ছবি প্রস্তুত করা যায়নি।",
  "crop area is too small. move the corner handles farther apart.":
    "ক্রপের এলাকা খুব ছোট। চারটি কোণার হ্যান্ডেল আরও দূরে সরান।",
  "crop corners are too close together. move each handle to a different card corner.":
    "ক্রপের কোণাগুলো খুব কাছাকাছি। প্রতিটি হ্যান্ডেল আলাদা কার্ডের কোণায় সরান।",
  "crop corners crossed. keep the four corners in clockwise or counter-clockwise order.":
    "ক্রপের কোণাগুলো পরস্পর অতিক্রম করেছে। চারটি কোণ ঘড়ির কাঁটার দিকে বা বিপরীত দিকে সঠিক ক্রমে রাখুন।",
  "crop points do not form a valid perspective shape.":
    "ক্রপের পয়েন্টগুলো বৈধ পার্সপেক্টিভ আকৃতি তৈরি করছে না।",
  "exactly four crop points are required.":
    "ক্রপের জন্য ঠিক চারটি পয়েন্ট প্রয়োজন।",
  "print frame unavailable.": "প্রিন্ট ফ্রেম পাওয়া যায়নি।",
  "unable to load image for auto crop.":
    "স্বয়ংক্রিয় ক্রপের জন্য ছবি লোড করা যায়নি।",
  "invalid crop image dimensions or points.": "ক্রপ ছবির আকার বা পয়েন্ট অবৈধ।",
  "invalid homography system.": "পার্সপেক্টিভ গণনার তথ্য অবৈধ।",
  "invalid image dimensions.": "ছবির আকার অবৈধ।",
  "manual crop could not be completed. please adjust the corners and try again.":
    "ম্যানুয়াল ক্রপ সম্পন্ন করা যায়নি। কোণাগুলো ঠিক করে আবার চেষ্টা করুন।",
  "manual crop failed.": "ম্যানুয়াল ক্রপ ব্যর্থ হয়েছে।",
  "auto crop returned an invalid image.":
    "স্বয়ংক্রিয় ক্রপ থেকে একটি অবৈধ ছবি পাওয়া গেছে।",
  "auto crop returned an unreadable image.":
    "স্বয়ংক্রিয় ক্রপ থেকে পড়া যায় না এমন ছবি পাওয়া গেছে।",
};

function normalizeNidText(value: string) {
  return value.replace(/\\n/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}

function translateNidText(
  value: string,
  locale: string | undefined,
  baseL: (value: string) => string,
): string {
  const raw = value ?? "";
  const normalized = normalizeNidText(raw);
  if (!locale || !String(locale).toLowerCase().startsWith("bn")) return raw;

  const exact = NID_TRANSLATIONS[normalized];
  if (exact) {
    const lead = raw.match(/^\s*/)?.[0] ?? "";
    const trail = raw.match(/\s*$/)?.[0] ?? "";
    return `${lead}${exact}${trail}`;
  }

  const finalCrop = /^final cropped (front|back) of passport page$/i.exec(
    normalized,
  );
  if (finalCrop) {
    return finalCrop[1] === "front"
      ? "পাসপোর্টের সামনের চূড়ান্ত ক্রপ করা ছবি"
      : "পাসপোর্টের পেছনের চূড়ান্ত ক্রপ করা ছবি";
  }

  const dynamicAuto = /^detecting (front|back) card edges…$/i.exec(normalized);
  if (dynamicAuto) {
    return dynamicAuto[1] === "front"
      ? "সামনের কার্ডের প্রান্ত শনাক্ত করা হচ্ছে…"
      : "পেছনের কার্ডের প্রান্ত শনাক্ত করা হচ্ছে…";
  }

  const pages = /^· (\d+) pages$/i.exec(normalized);
  if (pages) return `· ${pages[1]} পৃষ্ঠা`;

  // Use the shared translator only when it returns a complete translation.
  const translated = baseL(raw);
  if (translated && translated !== raw) {
    const hasBangla = /[\u0980-\u09FF]/.test(translated);
    const hasLatin = /[A-Za-z]/.test(translated);
    if (!hasBangla || !hasLatin) return translated;
  }
  return raw;
}

function useNidText() {
  const { locale, L: baseL } = useSebaLagbeToolsI18n();
  const t = useCallback(
    (value: string) => translateNidText(value, locale, baseL),
    [locale, baseL],
  );
  return { t, locale };
}

function NidT({ children }: { children: ReactNode }) {
  const { t } = useNidText();
  if (typeof children !== "string") return <>{children}</>;
  return <>{t(children)}</>;
}

const AUTO_CROP_ERROR =
  "Auto crop could not find the passport page edges. You can turn Auto crop off and use manual Crop instead.";
// Auto crop runs fully in the browser with OpenCV.js (no backend request).
// Same script id / URL as the Document Scanner page, so it is shared.
const OPENCV_SCRIPT_ID = "opencv-js";
// Served from /public/opencv.js (OpenCV 4.8.0), so there is no slow download from another site.
const OPENCV_SCRIPT_URL = "/opencv.js";
const OPENCV_WAIT_TIMEOUT_MS = 80000;
// Auto crop gives up after this long (covers a slow first OpenCV download).
const AUTO_CROP_TIMEOUT_MS = 90000;
let openCvScriptFailed = false;
const getOpenCv = () =>
  (
    window as unknown as {
      cv?: {
        Mat?: unknown;
      };
    }
  ).cv;
const isOpenCvReady = () => Boolean(getOpenCv()?.Mat);
function injectOpenCvScript() {
  openCvScriptFailed = false;
  const script = document.createElement("script");
  script.id = OPENCV_SCRIPT_ID;
  script.src = OPENCV_SCRIPT_URL;
  script.async = true;
  script.onerror = () => {
    openCvScriptFailed = true;
  };
  document.body.appendChild(script);
}
/** Loads OpenCV.js if needed and waits until it is ready to use. */
async function waitForOpenCv(signal?: AbortSignal): Promise<void> {
  if (isOpenCvReady()) return;
  const existing = document.getElementById(OPENCV_SCRIPT_ID);
  if (!existing) {
    injectOpenCvScript();
  } else if (openCvScriptFailed) {
    // The first download failed: try once more.
    existing.remove();
    injectOpenCvScript();
  }
  const startedAt = Date.now();
  while (!isOpenCvReady()) {
    if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
    if (openCvScriptFailed || Date.now() - startedAt > OPENCV_WAIT_TIMEOUT_MS) {
      throw new Error(
        "OpenCV could not be loaded. Check your internet connection or use manual Crop.",
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
const NID_CROP_WIDTH = 704; // 88 x 8 px per mm
const NID_CROP_HEIGHT = 1000; // 125 x 8 px per mm
const NID_CROP_ASPECT_RATIO = NID_CROP_WIDTH / NID_CROP_HEIGHT;
const CROP_MAX_SIDE_PX = 1000;
/** Output size of a warped page. The data page is always ICAO 125 x 88 mm,
 *  so the crop is made at exactly that ratio (in the page's own orientation).
 *  This removes the white bands that appeared when the crop's ratio drifted
 *  from the box, and it also corrects small perspective errors. */
function cropOutputSize(corners: CropPoint[]): {
  width: number;
  height: number;
} {
  const [a, b, c, d] = corners;
  const dist = (p: CropPoint, q: CropPoint) => Math.hypot(q.x - p.x, q.y - p.y);
  const width = (dist(a, b) + dist(d, c)) / 2;
  const height = (dist(a, d) + dist(b, c)) / 2;
  const long = CROP_MAX_SIDE_PX;
  const short = Math.round(
    (CROP_MAX_SIDE_PX * ICAO_DATA_PAGE_SHORT_MM) / ICAO_DATA_PAGE_LONG_MM,
  );
  return width >= height
    ? { width: long, height: short }
    : { width: short, height: long };
}
// ============================================================================
// PRINT / PDF ENGINE — shared by handlePrint and handleCreatePdf
// ============================================================================
type SheetOrientation = "portrait" | "landscape";
type SheetLayoutMode = "side-by-side" | "stacked";
type SheetPosition = "top" | "center" | "bottom";
type CardSide = "front" | "back";
type CardFit = "cover" | "contain";
const MM_PER_INCH = 25.4;
const PAGE_SIZE_MM = { width: 210, height: 297 } as const; // A4 portrait
// Passport data page: ICAO 9303 size 88 x 125 mm, printed at real size.
const CARD_SIZE_MM = {
  width: 88,
  height: 125,
} as const;
const PAGE_MARGIN_MM = 15; // safe for printers' unprintable edge
const CARD_GAP_MM = 6; // front <-> back
const ROW_GAP_MM = 8; // between copies
const CARD_RADIUS_MM = (14 * 25.4) / 96; // 14px rounded corners
const CARD_BORDER_MM = 0.2;
const CARD_BORDER_COLOR = "#d1d5db";
const EXPORT_DPI = 300;
const JPEG_QUALITY = 0.95;
// The on-screen sheet stays 540px wide (portrait); everything scales from this.
const PREVIEW_PX_PER_MM = 540 / PAGE_SIZE_MM.width;
interface CardFilter {
  brightness: number; // percentages, same meaning as the CSS filter functions
  contrast: number;
  saturate: number;
  grayscale: number;
}
interface CardInput {
  file: File;
  rotation: number;
  fit: CardFit;
  size: PageSizeMm;
}
interface PageSizeMm {
  width: number;
  height: number;
}
/** ICAO 9303 passport data page is 125 x 88 mm in every country. Only its
 *  orientation depends on the photo: landscape pages use 125 x 88, upright
 *  pages use 88 x 125. */
const ICAO_DATA_PAGE_LONG_MM = 125;
const ICAO_DATA_PAGE_SHORT_MM = 88;
const DEFAULT_PAGE_ASPECT = ICAO_DATA_PAGE_LONG_MM / ICAO_DATA_PAGE_SHORT_MM;
function pageSizeMm(aspect: number): PageSizeMm {
  return aspect >= 1
    ? { width: ICAO_DATA_PAGE_LONG_MM, height: ICAO_DATA_PAGE_SHORT_MM }
    : { width: ICAO_DATA_PAGE_SHORT_MM, height: ICAO_DATA_PAGE_LONG_MM };
}
const DEFAULT_PAGE_SIZE_MM = pageSizeMm(DEFAULT_PAGE_ASPECT);
/** Reads a picture's real width/height ratio and reports it (null -> default). */
function measureImageAspect(
  file: File | null,
  apply: (aspect: number) => void,
): () => void {
  if (!file) {
    apply(DEFAULT_PAGE_ASPECT);
    return () => undefined;
  }
  let alive = true;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    if (alive && img.naturalWidth && img.naturalHeight) {
      apply(img.naturalWidth / img.naturalHeight);
    }
    URL.revokeObjectURL(url);
  };
  img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
  return () => {
    alive = false;
  };
}
interface SheetExportOptions {
  orientation: SheetOrientation;
  layout: SheetLayoutMode;
  position: SheetPosition;
  copies: number;
  roundedCorners: boolean;
  filter: CardFilter;
  front: CardInput | null;
  back: CardInput | null;
}
interface Placement {
  side: CardSide;
  x: number; // mm from page top-left
  y: number;
  width: number;
  height: number;
}
interface SheetLayout {
  pageWidth: number;
  pageHeight: number;
  pages: Placement[][];
  scale: number;
}
const normalizeSheetRotation = (deg: number) => ((deg % 360) + 360) % 360;
const isQuarterTurn = (deg: number) => normalizeSheetRotation(deg) % 180 !== 0;
/** Pure layout: where every card goes on every page, in millimetres. */
function computeSheetLayout(
  o: Pick<
    SheetExportOptions,
    "orientation" | "layout" | "position" | "copies"
  > & {
    frontRotation: number;
    backRotation: number;
    frontSize?: PageSizeMm;
    backSize?: PageSizeMm;
  },
): SheetLayout {
  const landscape = o.orientation === "landscape";
  const pageWidth = landscape ? PAGE_SIZE_MM.height : PAGE_SIZE_MM.width;
  const pageHeight = landscape ? PAGE_SIZE_MM.width : PAGE_SIZE_MM.height;
  const availW = pageWidth - PAGE_MARGIN_MM * 2;
  const availH = pageHeight - PAGE_MARGIN_MM * 2;
  const dims = (rot: number, base: PageSizeMm) =>
    isQuarterTurn(rot)
      ? { w: base.height, h: base.width }
      : { w: base.width, h: base.height };
  const f = dims(o.frontRotation, o.frontSize ?? DEFAULT_PAGE_SIZE_MM);
  const b = dims(o.backRotation, o.backSize ?? DEFAULT_PAGE_SIZE_MM);
  const stacked = o.layout === "stacked";
  const rowW = stacked ? Math.max(f.w, b.w) : f.w + CARD_GAP_MM + b.w;
  const rowH = stacked ? f.h + CARD_GAP_MM + b.h : Math.max(f.h, b.h);
  // Uniform shrink only if a single row can't fit the printable area.
  const s = Math.min(1, availW / rowW, availH / rowH);
  const gap = CARD_GAP_MM * s;
  const rowGap = ROW_GAP_MM * s;
  const rowHs = rowH * s;
  const rowWs = rowW * s;
  const copies = Math.max(1, Math.floor(o.copies));
  const rowsPerPage = Math.max(
    1,
    Math.floor((availH + rowGap) / (rowHs + rowGap) + 1e-9),
  );
  const singlePage = copies <= rowsPerPage;
  const pages: Placement[][] = [];
  for (let start = 0; start < copies; start += rowsPerPage) {
    const rows = Math.min(rowsPerPage, copies - start);
    const contentH = rows * rowHs + (rows - 1) * rowGap;
    // Vertical position is honoured only when everything fits on one page.
    let top = PAGE_MARGIN_MM;
    if (singlePage && o.position === "center") {
      top += (availH - contentH) / 2;
    }
    if (singlePage && o.position === "bottom") {
      top += availH - contentH;
    }
    const placements: Placement[] = [];
    for (let r = 0; r < rows; r++) {
      const y0 = top + r * (rowHs + rowGap);
      const x0 = PAGE_MARGIN_MM + (availW - rowWs) / 2;
      if (stacked) {
        placements.push({
          side: "front",
          x: PAGE_MARGIN_MM + (availW - f.w * s) / 2,
          y: y0,
          width: f.w * s,
          height: f.h * s,
        });
        placements.push({
          side: "back",
          x: PAGE_MARGIN_MM + (availW - b.w * s) / 2,
          y: y0 + f.h * s + gap,
          width: b.w * s,
          height: b.h * s,
        });
      } else {
        placements.push({
          side: "front",
          x: x0,
          y: y0 + (rowHs - f.h * s) / 2,
          width: f.w * s,
          height: f.h * s,
        });
        placements.push({
          side: "back",
          x: x0 + f.w * s + gap,
          y: y0 + (rowHs - b.h * s) / 2,
          width: b.w * s,
          height: b.h * s,
        });
      }
    }
    pages.push(placements);
  }
  return { pageWidth, pageHeight, pages, scale: s };
}
function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not load card image."));
    };
    img.src = url;
  });
}
/**
 * Same maths as the CSS brightness/contrast/saturate/grayscale functions.
 * Done per-pixel because ctx.filter is missing in Safari and html2canvas
 * ignores CSS filters.
 */
function applyCardFilter(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  f: CardFilter,
) {
  const b = f.brightness / 100;
  const k = f.contrast / 100;
  const s = f.saturate / 100;
  const g = Math.min(1, Math.max(0, f.grayscale / 100));
  if (b === 1 && k === 1 && s === 1 && g === 0) return;
  const image = ctx.getImageData(0, 0, width, height);
  const d = image.data;
  const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);
  const gi = 1 - g;
  for (let i = 0; i < d.length; i += 4) {
    let r = clamp(d[i] * b);
    let gr = clamp(d[i + 1] * b);
    let bl = clamp(d[i + 2] * b);
    r = clamp((r - 127.5) * k + 127.5);
    gr = clamp((gr - 127.5) * k + 127.5);
    bl = clamp((bl - 127.5) * k + 127.5);
    const sr = clamp(
      (0.213 + 0.787 * s) * r +
        (0.715 - 0.715 * s) * gr +
        (0.072 - 0.072 * s) * bl,
    );
    const sg = clamp(
      (0.213 - 0.213 * s) * r +
        (0.715 + 0.285 * s) * gr +
        (0.072 - 0.072 * s) * bl,
    );
    const sb = clamp(
      (0.213 - 0.213 * s) * r +
        (0.715 - 0.715 * s) * gr +
        (0.072 + 0.928 * s) * bl,
    );
    d[i] = clamp(
      (0.2126 + 0.7874 * gi) * sr +
        (0.7152 - 0.7152 * gi) * sg +
        (0.0722 - 0.0722 * gi) * sb,
    );
    d[i + 1] = clamp(
      (0.2126 - 0.2126 * gi) * sr +
        (0.7152 + 0.2848 * gi) * sg +
        (0.0722 - 0.0722 * gi) * sb,
    );
    d[i + 2] = clamp(
      (0.2126 - 0.2126 * gi) * sr +
        (0.7152 - 0.7152 * gi) * sg +
        (0.0722 + 0.9278 * gi) * sb,
    );
  }
  ctx.putImageData(image, 0, 0);
}
function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
function createWhiteCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas context unavailable.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  return { canvas, ctx };
}
/** Renders ONE card at print resolution: fit -> filter -> rounded corners -> border -> rotation. */
async function renderCardCanvas(
  input: CardInput,
  filter: CardFilter,
  rounded: boolean,
): Promise<HTMLCanvasElement> {
  const img = await loadImageFromFile(input.file);
  const pxPerMm = EXPORT_DPI / MM_PER_INCH;
  const w = Math.round(input.size.width * pxPerMm);
  const h = Math.round(input.size.height * pxPerMm);
  // 1) image fitted like the preview (object-cover / object-contain)
  const base = createWhiteCanvas(w, h);
  base.ctx.imageSmoothingEnabled = true;
  base.ctx.imageSmoothingQuality = "high";
  const k =
    input.fit === "cover"
      ? Math.max(w / img.naturalWidth, h / img.naturalHeight)
      : Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * k;
  const dh = img.naturalHeight * k;
  base.ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  // 2) filters
  applyCardFilter(base.ctx, w, h, filter);
  // 3) rounded clip + border on a white card
  const radius = rounded ? CARD_RADIUS_MM * pxPerMm : 0;
  const borderPx = Math.max(1, Math.round(CARD_BORDER_MM * pxPerMm));
  const card = createWhiteCanvas(w, h);
  card.ctx.save();
  roundedRectPath(card.ctx, 0, 0, w, h, radius);
  card.ctx.clip();
  card.ctx.drawImage(base.canvas, 0, 0);
  card.ctx.restore();
  card.ctx.lineWidth = borderPx;
  card.ctx.strokeStyle = CARD_BORDER_COLOR;
  roundedRectPath(
    card.ctx,
    borderPx / 2,
    borderPx / 2,
    w - borderPx,
    h - borderPx,
    Math.max(0, radius - borderPx / 2),
  );
  card.ctx.stroke();
  // 4) rotation (multiples of 90)
  const rot = normalizeSheetRotation(input.rotation);
  if (rot === 0) return card.canvas;
  const swap = rot % 180 !== 0;
  const out = createWhiteCanvas(swap ? h : w, swap ? w : h);
  out.ctx.translate(out.canvas.width / 2, out.canvas.height / 2);
  out.ctx.rotate((rot * Math.PI) / 180);
  out.ctx.drawImage(card.canvas, -w / 2, -h / 2);
  return out.canvas;
}
async function renderCards(o: SheetExportOptions) {
  const [front, back] = await Promise.all([
    o.front ? renderCardCanvas(o.front, o.filter, o.roundedCorners) : null,
    o.back ? renderCardCanvas(o.back, o.filter, o.roundedCorners) : null,
  ]);
  return { front, back } as Record<CardSide, HTMLCanvasElement | null>;
}
function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number,
) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("Canvas export failed.")),
      type,
      quality,
    ),
  );
}
/** PDF: exact A4, 300 DPI cards at mm coordinates, multi-page, images embedded once per side. */
async function exportSheetToPdf(
  o: SheetExportOptions,
  filename = "nid-card.pdf",
  brand: PreparedOutputBrand | null = null,
) {
  const layout = computeSheetLayout({
    ...o,
    frontRotation: o.front?.rotation ?? 0,
    backRotation: o.back?.rotation ?? 0,
    frontSize: o.front?.size ?? DEFAULT_PAGE_SIZE_MM,
    backSize: o.back?.size ?? DEFAULT_PAGE_SIZE_MM,
  });
  const cards = await renderCards(o);
  const pdf = new jsPDF({
    orientation: o.orientation,
    unit: "mm",
    format: "a4",
    compress: true,
  });
  pdf.setProperties({ title: "Passport Joiner" });
  const dataUrls: Partial<Record<CardSide, string>> = {};
  (["front", "back"] as const).forEach((side) => {
    const c = cards[side];
    if (c) {
      dataUrls[side] = c.toDataURL("image/jpeg", JPEG_QUALITY);
    }
  });
  layout.pages.forEach((placements, pageIndex) => {
    if (pageIndex > 0) {
      pdf.addPage("a4", o.orientation);
    }
    placements.forEach((placement) => {
      const url = dataUrls[placement.side];
      if (!url) return;
      // Same alias => jsPDF stores the JPEG once, however many copies are placed.
      pdf.addImage(
        url,
        "JPEG",
        placement.x,
        placement.y,
        placement.width,
        placement.height,
        `nid-${placement.side}`,
        "NONE",
      );
    });
    // The official card/passport image remains untouched; the brand sits in the page footer.
    addBrandWatermarkToPdfPage(pdf, brand);
  });
  pdf.save(filename);
}
/** Print: isolated hidden iframe, @page A4, mm-positioned images. Never touches the React tree. */
async function printSheet(o: SheetExportOptions, brand: PreparedOutputBrand | null = null) {
  const layout = computeSheetLayout({
    ...o,
    frontRotation: o.front?.rotation ?? 0,
    backRotation: o.back?.rotation ?? 0,
    frontSize: o.front?.size ?? DEFAULT_PAGE_SIZE_MM,
    backSize: o.back?.size ?? DEFAULT_PAGE_SIZE_MM,
  });
  const cards = await renderCards(o);
  const blobUrls: Partial<Record<CardSide, string>> = {};
  for (const side of ["front", "back"] as const) {
    const c = cards[side];
    if (c) {
      blobUrls[side] = URL.createObjectURL(
        await canvasToBlob(c, "image/jpeg", JPEG_QUALITY),
      );
    }
  }
  const mm = (v: number) => `${v.toFixed(3)}mm`;
  const pagesHtml = layout.pages
    .map(
      (placements) =>
        `<section class="page">${placements
          .filter((placement) => blobUrls[placement.side])
          .map(
            (placement) =>
              `<img class="card" alt="Passport page" src="${blobUrls[placement.side]}" style="left:${mm(placement.x)};top:${mm(placement.y)};width:${mm(placement.width)};height:${mm(placement.height)}">`,
          )
          .join("")}${buildPrintBrandMarkup(brand)}</section>`,
    )
    .join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Passport Joiner</title>
<style>
  @page { size: A4 ${o.orientation}; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; }
  body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  /* 1mm shorter than the sheet so sub-pixel rounding never spawns a blank extra page */
  .page { position: relative; width: ${mm(layout.pageWidth)}; height: ${mm(layout.pageHeight - 1)};
          overflow: hidden; break-after: page; page-break-after: always; }
  .page:last-child { break-after: auto; page-break-after: auto; }
  .card { position: absolute; display: block; }
  .user-brand-print { position: absolute; right: 2mm; bottom: 1mm; max-width: 34mm; opacity: .56; pointer-events: none; }
  .user-brand-print img { display: block; width: 100%; height: auto; }
</style></head><body>${pagesHtml}</body></html>`;
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.tabIndex = -1;
  Object.assign(iframe.style, {
    position: "fixed",
    left: "-10000px",
    top: "0",
    width: mm(layout.pageWidth),
    height: mm(layout.pageHeight),
    border: "0",
    opacity: "0",
    pointerEvents: "none",
  });
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    iframe.remove();
    Object.values(blobUrls).forEach((url) => url && URL.revokeObjectURL(url));
  };
  try {
    // srcdoc + onload are set BEFORE attaching (avoids the about:blank load quirk in Firefox)
    await new Promise<void>((resolve) => {
      iframe.onload = () => resolve();
      iframe.srcdoc = html;
      document.body.appendChild(iframe);
    });
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    if (!win || !doc) {
      throw new Error("Print frame unavailable.");
    }
    await Promise.all(
      Array.from(doc.images).map((img) => img.decode().catch(() => undefined)),
    );
    win.addEventListener("afterprint", cleanup, { once: true });
    window.setTimeout(cleanup, 5 * 60 * 1000); // Safari may not fire afterprint
    win.focus();
    win.print();
  } catch (error) {
    cleanup();
    throw error;
  }
}
async function canvasToPngFile(
  canvas: HTMLCanvasElement,
  filename: string,
): Promise<File> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((value) => resolve(value), "image/png"),
  );
  if (!blob) {
    throw new Error("Could not prepare the image for manual crop.");
  }
  return new File([blob], filename, {
    type: "image/png",
    lastModified: Date.now(),
  });
}
function normalizeCropResultToCardRatio(
  blob: Blob,
  filename: string,
): Promise<File> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      try {
        if (!image.naturalWidth || !image.naturalHeight) {
          throw new Error("Auto crop returned an invalid image.");
        }
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          throw new Error("Could not prepare the auto-cropped image.");
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        // The passport page frame is fixed to CR80 (85.6 × 54 mm).
        // Normalizing the auto-crop result here keeps Auto Crop visually
        // identical to Manual Crop and makes the whole card fill the frame.
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((normalizedBlob) => {
          if (!normalizedBlob) {
            reject(new Error("Could not finalize the auto-cropped image."));
            return;
          }
          resolve(
            new File([normalizedBlob], filename, {
              type: "image/png",
              lastModified: Date.now(),
            }),
          );
        }, "image/png");
      } catch (error) {
        reject(
          error instanceof Error
            ? error
            : new Error("Could not normalize the auto-cropped image."),
        );
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Auto crop returned an unreadable image."));
    };
    image.src = url;
  });
}
function useObjectUrl(file: File | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) {
      setUrl(null);
      return;
    }
    const nextUrl = URL.createObjectURL(file);
    setUrl(nextUrl);
    return () => {
      URL.revokeObjectURL(nextUrl);
    };
  }, [file]);
  return url;
}
async function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error("Unable to load image for auto crop."));
    img.src = src;
  });
}
function normalizeRotation(angle: number): number {
  return ((angle % 360) + 360) % 360;
}
function createRotatedCanvas(
  img: HTMLImageElement,
  angle: number,
): HTMLCanvasElement {
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  if (!width || !height) {
    throw new Error("Invalid image dimensions.");
  }
  const normalizedAngle = normalizeRotation(angle);
  const swap = normalizedAngle === 90 || normalizedAngle === 270;
  const canvas = document.createElement("canvas");
  canvas.width = swap ? height : width;
  canvas.height = swap ? width : height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas context unavailable.");
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((normalizedAngle * Math.PI) / 180);
  ctx.drawImage(img, -width / 2, -height / 2, width, height);
  ctx.restore();
  return canvas;
}
/**
 * Puts the four detected corners in top-left, top-right, bottom-right,
 * bottom-left order, keeping the page exactly as it sits in the photo.
 * Nothing is turned here: an upright page stays upright, and the user
 * fixes direction with Rotate.
 */
function orderCardCorners(points: CropPoint[]): CropPoint[] {
  const cx = points.reduce((sum, p) => sum + p.x, 0) / 4;
  const cy = points.reduce((sum, p) => sum + p.y, 0) / 4;
  const clockwise = [...points].sort(
    (a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx),
  );
  let start = 0;
  clockwise.forEach((p, index) => {
    if (p.x + p.y < clockwise[start].x + clockwise[start].y) start = index;
  });
  return [0, 1, 2, 3].map((step) => clockwise[(start + step) % 4]);
}
/**
 * Auto crop, 100% client-side: finds the card corners with OpenCV.js
 * (documentCorners.ts) and straightens the card to the fixed NID frame.
 * Returns the cropped PNG, like the old backend call did.
 */
async function autoCropCanvas(
  canvas: HTMLCanvasElement,
  signal?: AbortSignal,
): Promise<Blob> {
  await waitForOpenCv(signal);
  if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
  // Let the processing indicator paint before the heavy work starts.
  await new Promise((resolve) => setTimeout(resolve, 0));
  const detected = detectDocumentCornersCv(getOpenCv(), canvas);
  if (!detected) throw new Error(AUTO_CROP_ERROR);
  const corners = orderCardCorners(
    detected.map((point: { x: number; y: number }) => ({
      x: point.x * canvas.width,
      y: point.y * canvas.height,
    })),
  );
  try {
    const size = cropOutputSize(corners);
    return await warpPerspective(canvas, corners, size.width, size.height);
  } catch {
    throw new Error(AUTO_CROP_ERROR);
  }
}
// --- PERSPECTIVE WARP HELPER FUNCTIONS ---
type CropPoint = {
  x: number;
  y: number;
};
function solveLinearSystem(A: number[][], B: number[]): number[] {
  const n = A.length;
  if (n === 0 || B.length !== n || A.some((row) => row.length !== n)) {
    throw new Error("Invalid homography system.");
  }
  const augmented = A.map((row, rowIndex) => [...row, B[rowIndex]]);
  const EPSILON = 1e-10;
  for (let column = 0; column < n; column++) {
    let pivotRow = column;
    let pivotValue = Math.abs(augmented[column][column]);
    for (let row = column + 1; row < n; row++) {
      const value = Math.abs(augmented[row][column]);
      if (value > pivotValue) {
        pivotValue = value;
        pivotRow = row;
      }
    }
    if (pivotValue < EPSILON) {
      throw new Error("Crop points do not form a valid perspective shape.");
    }
    if (pivotRow !== column) {
      [augmented[column], augmented[pivotRow]] = [
        augmented[pivotRow],
        augmented[column],
      ];
    }
    const pivot = augmented[column][column];
    for (let j = column; j <= n; j++) {
      augmented[column][j] /= pivot;
    }
    for (let row = 0; row < n; row++) {
      if (row === column) continue;
      const factor = augmented[row][column];
      if (Math.abs(factor) < EPSILON) continue;
      for (let j = column; j <= n; j++) {
        augmented[row][j] -= factor * augmented[column][j];
      }
    }
  }
  return augmented.map((row) => row[n]);
}
function getHomographyMatrix(src: CropPoint[], dst: CropPoint[]): number[] {
  if (src.length !== 4 || dst.length !== 4) {
    throw new Error("Exactly four crop points are required.");
  }
  const A: number[][] = [];
  const B: number[] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i];
    const { x: u, y: v } = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    B.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    B.push(v);
  }
  return [...solveLinearSystem(A, B), 1];
}
function polygonArea(points: CropPoint[]): number {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const current = points[i];
    const next = points[(i + 1) % points.length];
    area += current.x * next.y - next.x * current.y;
  }
  return Math.abs(area) / 2;
}
function crossProduct(a: CropPoint, b: CropPoint, c: CropPoint): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}
function validateCropPoints(
  points: CropPoint[],
  width: number,
  height: number,
): void {
  if (
    points.length !== 4 ||
    !width ||
    !height ||
    !Number.isFinite(width) ||
    !Number.isFinite(height)
  ) {
    throw new Error("Invalid crop image dimensions or points.");
  }
  const ordered = points.map((point) => ({
    x: Math.max(0, Math.min(width, point.x)),
    y: Math.max(0, Math.min(height, point.y)),
  }));
  const area = polygonArea(ordered);
  const minimumArea = width * height * 0.003;
  if (area < minimumArea) {
    throw new Error(
      "Crop area is too small. Move the corner handles farther apart.",
    );
  }
  const crossValues = [
    crossProduct(ordered[0], ordered[1], ordered[2]),
    crossProduct(ordered[1], ordered[2], ordered[3]),
    crossProduct(ordered[2], ordered[3], ordered[0]),
    crossProduct(ordered[3], ordered[0], ordered[1]),
  ];
  const positive = crossValues.filter((value) => value > 1e-7);
  const negative = crossValues.filter((value) => value < -1e-7);
  if (positive.length > 0 && negative.length > 0) {
    throw new Error(
      "Crop corners crossed. Keep the four corners in clockwise or counter-clockwise order.",
    );
  }
  const edgeLengths = ordered.map((point, index) => {
    const next = ordered[(index + 1) % ordered.length];
    return Math.hypot(next.x - point.x, next.y - point.y);
  });
  const minimumEdge = Math.max(8, Math.min(width, height) * 0.02);
  if (edgeLengths.some((length) => length < minimumEdge)) {
    throw new Error(
      "Crop corners are too close together. Move each handle to a different card corner.",
    );
  }
}
function warpPerspective(
  img: HTMLImageElement | HTMLCanvasElement,
  corners: CropPoint[],
  outWidth = 704,
  outHeight = 1000,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const isCanvas = img instanceof HTMLCanvasElement;
    const naturalWidth = isCanvas ? img.width : img.naturalWidth;
    const naturalHeight = isCanvas ? img.height : img.naturalHeight;
    try {
      validateCropPoints(corners, naturalWidth, naturalHeight);
      const sourceCanvas = document.createElement("canvas");
      sourceCanvas.width = naturalWidth;
      sourceCanvas.height = naturalHeight;
      const sourceCtx = sourceCanvas.getContext("2d", {
        willReadFrequently: true,
      });
      if (!sourceCtx) {
        throw new Error("Could not create source crop canvas.");
      }
      sourceCtx.imageSmoothingEnabled = true;
      sourceCtx.imageSmoothingQuality = "high";
      sourceCtx.drawImage(img, 0, 0, naturalWidth, naturalHeight);
      const srcData = sourceCtx.getImageData(0, 0, naturalWidth, naturalHeight);
      const destinationCanvas = document.createElement("canvas");
      destinationCanvas.width = outWidth;
      destinationCanvas.height = outHeight;
      const destinationCtx = destinationCanvas.getContext("2d");
      if (!destinationCtx) {
        throw new Error("Could not create destination crop canvas.");
      }
      const dstCorners: CropPoint[] = [
        { x: 0, y: 0 },
        { x: outWidth - 1, y: 0 },
        { x: outWidth - 1, y: outHeight - 1 },
        { x: 0, y: outHeight - 1 },
      ];
      // Inverse mapping: output rectangle -> selected quadrilateral.
      const H = getHomographyMatrix(dstCorners, corners);
      const outData = destinationCtx.createImageData(outWidth, outHeight);
      const outPixels = outData.data;
      const srcPixels = srcData.data;
      const sample = (x: number, y: number, channel: number): number => {
        const clampedX = Math.max(0, Math.min(naturalWidth - 1, x));
        const clampedY = Math.max(0, Math.min(naturalHeight - 1, y));
        const x0 = Math.floor(clampedX);
        const y0 = Math.floor(clampedY);
        const x1 = Math.min(x0 + 1, naturalWidth - 1);
        const y1 = Math.min(y0 + 1, naturalHeight - 1);
        const dx = clampedX - x0;
        const dy = clampedY - y0;
        const i00 = (y0 * naturalWidth + x0) * 4 + channel;
        const i10 = (y0 * naturalWidth + x1) * 4 + channel;
        const i01 = (y1 * naturalWidth + x0) * 4 + channel;
        const i11 = (y1 * naturalWidth + x1) * 4 + channel;
        return (
          srcPixels[i00] * (1 - dx) * (1 - dy) +
          srcPixels[i10] * dx * (1 - dy) +
          srcPixels[i01] * (1 - dx) * dy +
          srcPixels[i11] * dx * dy
        );
      };
      for (let y = 0; y < outHeight; y++) {
        for (let x = 0; x < outWidth; x++) {
          const denominator = H[6] * x + H[7] * y + H[8];
          if (Math.abs(denominator) < 1e-10) continue;
          const sourceX = (H[0] * x + H[1] * y + H[2]) / denominator;
          const sourceY = (H[3] * x + H[4] * y + H[5]) / denominator;
          const outputIndex = (y * outWidth + x) * 4;
          outPixels[outputIndex] = Math.round(sample(sourceX, sourceY, 0));
          outPixels[outputIndex + 1] = Math.round(sample(sourceX, sourceY, 1));
          outPixels[outputIndex + 2] = Math.round(sample(sourceX, sourceY, 2));
          outPixels[outputIndex + 3] = Math.round(sample(sourceX, sourceY, 3));
        }
      }
      destinationCtx.putImageData(outData, 0, 0);
      destinationCanvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Could not create cropped image."));
        }
      }, "image/png");
    } catch (error) {
      reject(error instanceof Error ? error : new Error("Manual crop failed."));
    }
  });
}
// --- FULLSCREEN INTERACTIVE CROP MODAL COMPONENT ---
interface CropModalProps {
  file: File;
  sideTitle: string;
  onClose: () => void;
  onApply: (croppedFile: File) => void;
}
function CropModal({ file, sideTitle, onClose, onApply }: CropModalProps) {
  const { t } = useNidText();
  const imgRef = useRef<HTMLImageElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const [isImageLoading, setIsImageLoading] = useState(true);
  const [imageError, setImageError] = useState<string | null>(null);
  const [points, setPoints] = useState<CropPoint[]>([
    { x: 0.05, y: 0.05 },
    { x: 0.95, y: 0.05 },
    { x: 0.95, y: 0.95 },
    { x: 0.05, y: 0.95 },
  ]);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [dispSize, setDispSize] = useState({ width: 0, height: 0 });
  const [cropError, setCropError] = useState<string | null>(null);
  const imageUrl = useObjectUrl(file);
  useEffect(() => {
    setIsImageLoading(true);
    setImageError(null);
    setCropError(null);
    setActiveIdx(null);
    activePointerIdRef.current = null;
    setPoints([
      { x: 0.05, y: 0.05 },
      { x: 0.95, y: 0.05 },
      { x: 0.95, y: 0.95 },
      { x: 0.05, y: 0.95 },
    ]);
  }, [file]);
  const updateDisplaySize = useCallback(() => {
    const image = imgRef.current;
    if (!image) return;
    const rect = image.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setDispSize({ width: rect.width, height: rect.height });
    }
  }, []);
  useEffect(() => {
    if (!imageUrl) return;
    const image = imgRef.current;
    if (!image) return;
    let observer: ResizeObserver | null = null;
    const handleLoaded = () => {
      setIsImageLoading(false);
      setImageError(null);
      updateDisplaySize();
      observer = new ResizeObserver(updateDisplaySize);
      observer.observe(image);
    };
    const handleError = () => {
      setIsImageLoading(false);
      setImageError("The image could not be loaded for manual crop.");
    };
    image.addEventListener("load", handleLoaded);
    image.addEventListener("error", handleError);
    if (image.complete) {
      if (image.naturalWidth > 0) {
        handleLoaded();
      } else {
        handleError();
      }
    }
    window.addEventListener("resize", updateDisplaySize);
    return () => {
      image.removeEventListener("load", handleLoaded);
      image.removeEventListener("error", handleError);
      observer?.disconnect();
      window.removeEventListener("resize", updateDisplaySize);
    };
  }, [imageUrl, updateDisplaySize]);
  const getPointFromClientPosition = useCallback(
    (clientX: number, clientY: number): CropPoint => {
      const image = imgRef.current;
      if (!image) return { x: 0, y: 0 };
      const rect = image.getBoundingClientRect();
      if (!rect.width || !rect.height) return { x: 0, y: 0 };
      return {
        x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
        y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
      };
    },
    [],
  );
  const updatePoint = useCallback(
    (idx: number, clientX: number, clientY: number) => {
      const nextPoint = getPointFromClientPosition(clientX, clientY);
      setPoints((prev) => {
        const next = [...prev];
        next[idx] = nextPoint;
        return next;
      });
    },
    [getPointFromClientPosition],
  );
  const handlePointerDown = (
    idx: number,
    e: ReactPointerEvent<SVGCircleElement>,
  ) => {
    if (isProcessing || isImageLoading || imageError) return;
    e.preventDefault();
    e.stopPropagation();
    activePointerIdRef.current = e.pointerId;
    setActiveIdx(idx);
    setCropError(null);
    const stage = stageRef.current;
    if (stage) {
      try {
        stage.setPointerCapture(e.pointerId);
      } catch {
        // Pointer capture is not available in every embedded browser.
      }
    }
  };
  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (
      activeIdx === null ||
      activePointerIdRef.current !== e.pointerId ||
      isProcessing
    ) {
      return;
    }
    e.preventDefault();
    updatePoint(activeIdx, e.clientX, e.clientY);
  };
  const releasePointer = useCallback(() => {
    const stage = stageRef.current;
    const pointerId = activePointerIdRef.current;
    if (stage && pointerId !== null) {
      try {
        if (stage.hasPointerCapture(pointerId)) {
          stage.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignore browsers that do not expose pointer-capture state.
      }
    }
    activePointerIdRef.current = null;
    setActiveIdx(null);
  }, []);
  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (
      activePointerIdRef.current !== null &&
      e.pointerId !== activePointerIdRef.current
    ) {
      return;
    }
    releasePointer();
  };
  const handlePointerCancel = () => {
    releasePointer();
  };
  const handleResetPoints = () => {
    if (isProcessing) return;
    setPoints([
      { x: 0.05, y: 0.05 },
      { x: 0.95, y: 0.05 },
      { x: 0.95, y: 0.95 },
      { x: 0.05, y: 0.95 },
    ]);
    setCropError(null);
  };
  const handleApplyCrop = async () => {
    const image = imgRef.current;
    if (!image || !image.naturalWidth || !image.naturalHeight || isProcessing) {
      return;
    }
    setIsProcessing(true);
    setCropError(null);
    const actualCorners = points.map((point) => ({
      x: point.x * image.naturalWidth,
      y: point.y * image.naturalHeight,
    }));
    try {
      const size = cropOutputSize(actualCorners);
      const blob = await warpPerspective(
        image,
        actualCorners,
        size.width,
        size.height,
      );
      const croppedFile = new File(
        [blob],
        file.name.replace(/\.[^.]+$/, ".png"),
        {
          type: "image/png",
          lastModified: Date.now(),
        },
      );
      onApply(croppedFile);
    } catch (error) {
      console.error("Manual crop failed:", error);
      setCropError(
        error instanceof Error
          ? error.message
          : "Manual crop could not be completed. Please adjust the corners and try again.",
      );
    } finally {
      setIsProcessing(false);
    }
  };
  const pPx = points.map((point) => ({
    x: point.x * dispSize.width,
    y: point.y * dispSize.height,
  }));
  const modal = (
    <div className="passport-pdf-modal-font fixed inset-0 z-[9998] w-screen h-[100dvh] min-h-[100svh] bg-gradient-to-b from-[color:var(--t-bg)] to-[color:var(--t-bg-2)] flex flex-col font-sans select-none overflow-hidden">
      <div className="bg-[color:var(--t-card)] border-b border-[color:var(--t-line)] px-4 sm:px-6 py-3 flex items-center justify-between shadow-xs shrink-0">
        <div className="min-w-0 pr-3">
          <div className="flex items-center gap-2">
            <Crop size={16} className="text-[color:var(--t-accent)] shrink-0" />
            <h2 className="text-base font-bold text-[color:var(--t-ink)] truncate">
              <NidT>{"Crop \u2014 "}</NidT>
              {sideTitle}
            </h2>
          </div>
          <p className="text-[13px] text-[color:var(--t-muted)] font-medium ml-6 truncate">
            {file.name}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          disabled={isProcessing}
          className="p-1.5 text-[color:var(--t-muted)] hover:text-[color:var(--t-ink)] bg-[color:var(--t-card-2)] hover:bg-[color:var(--t-card-3)] rounded-lg border border-[color:var(--t-line)] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
          aria-label={t("Close manual crop")}
        >
          <X size={16} />
        </button>
      </div>

      <div className="px-4 sm:px-6 py-2 bg-[color:var(--t-card-2)] text-[13px] text-[color:var(--t-ink-3)] font-medium border-b border-[color:var(--t-line)] shrink-0">
        <NidT>
          {
            "Drag all four orange corner handles onto the card edges. The selected\n        area will be straightened to a CR80-sized rectangle.\n      "
          }
        </NidT>
      </div>

      <div
        ref={stageRef}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={() => {
          // Pointer capture keeps an active drag alive even after leaving the stage.
        }}
        className="flex-1 min-h-0 w-full flex items-center justify-center p-3 sm:p-4 relative overflow-auto touch-none"
      >
        <div className="relative inline-block max-w-full max-h-full shadow-lg rounded-sm bg-white touch-none">
          {imageUrl && (
            <img
              ref={imgRef}
              src={imageUrl}
              alt={t("Crop target")}
              draggable={false}
              onLoad={updateDisplaySize}
              className="max-w-[calc(100vw-24px)] sm:max-w-[calc(100vw-48px)] max-h-[calc(100vh-170px)] object-contain block pointer-events-none select-none"
            />
          )}

          {!isImageLoading && !imageError && dispSize.width > 0 && (
            <svg
              className="absolute inset-0 w-full h-full touch-none"
              width={dispSize.width}
              height={dispSize.height}
              viewBox={`0 0 ${dispSize.width} ${dispSize.height}`}
              preserveAspectRatio="none"
            >
              <polygon
                points={pPx.map((point) => `${point.x},${point.y}`).join(" ")}
                fill="rgba(59, 130, 246, 0.12)"
                stroke="#0088ff"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />

              {pPx.map((point, idx) => (
                <g key={idx}>
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r="15"
                    fill="transparent"
                    stroke="transparent"
                    className="cursor-grab active:cursor-grabbing pointer-events-auto"
                    onPointerDown={(e) => handlePointerDown(idx, e)}
                    role="button"
                    tabIndex={0}
                    aria-label={`${sideTitle} crop corner ${idx + 1}`}
                  />
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r="8"
                    fill="#2563EB"
                    stroke="#ffffff"
                    strokeWidth="2.5"
                    vectorEffect="non-scaling-stroke"
                    className="cursor-grab active:cursor-grabbing pointer-events-none"
                  />
                </g>
              ))}
            </svg>
          )}

          {isImageLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-[color:var(--t-card)] text-[13px] font-semibold text-[color:var(--t-ink-3)] min-w-[280px] min-h-[180px]">
              <NidT>{"Loading image\u2026\n            "}</NidT>
            </div>
          )}

          {imageError && (
            <div className="absolute inset-0 flex items-center justify-center bg-[color:var(--t-card)] p-6 text-center text-[13px] font-semibold text-red-600 min-w-[280px] min-h-[180px]">
              <NidT>{imageError}</NidT>
            </div>
          )}

          {isProcessing && !imageError && (
            <div className="absolute inset-0 bg-[color:var(--t-card)]/45 backdrop-blur-[1px] flex items-center justify-center pointer-events-none">
              <div className="rounded-full bg-slate-900 text-white px-3 py-1.5 text-[12px] font-bold shadow-lg">
                <NidT>{"Cropping\u2026\n              "}</NidT>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="bg-[color:var(--t-card)] border-t border-[color:var(--t-line)] px-4 sm:px-6 py-3 shrink-0">
        {cropError && (
          <div className="mb-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[13px] font-semibold text-red-700">
            <NidT>{cropError}</NidT>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={handleResetPoints}
            disabled={isProcessing || isImageLoading || !!imageError}
            className="px-4 py-2 border border-[color:var(--t-line)] text-[color:var(--t-ink)] text-sm font-bold rounded-xl hover:bg-[color:var(--t-card-2)] transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <NidT>{"Reset corners\n          "}</NidT>
          </button>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isProcessing}
              className="px-5 py-2 border border-[color:var(--t-line)] text-[color:var(--t-ink)] text-sm font-bold rounded-xl hover:bg-[color:var(--t-card-2)] transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <NidT>{"Cancel\n            "}</NidT>
            </button>
            <button
              type="button"
              onClick={handleApplyCrop}
              disabled={
                isProcessing ||
                isImageLoading ||
                !!imageError ||
                dispSize.width === 0
              }
              className="px-5 py-2 bg-[color:var(--t-accent)] hover:bg-[color:var(--t-accent-dark)] text-white text-sm font-bold rounded-xl transition-all shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isProcessing ? (
                <NidT>{"Cropping…"}</NidT>
              ) : (
                <NidT>{"Apply crop"}</NidT>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
  return createPortal(modal, document.body);
}
// --- CROPPED RESULT REVIEW MODAL ---
interface CropReviewModalProps {
  file: File;
  sideTitle: string;
  size: PageSizeMm;
  onClose: () => void;
  onManualCrop: () => void;
}
function CropReviewModal({
  file,
  sideTitle,
  size,
  onClose,
  onManualCrop,
}: CropReviewModalProps) {
  const { t } = useNidText();
  const imageUrl = useObjectUrl(file);
  const [imageLoading, setImageLoading] = useState(true);
  const [imageError, setImageError] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  useEffect(() => {
    setImageLoading(true);
    setImageError(null);
    setDimensions({ width: 0, height: 0 });
  }, [file]);
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);
  const handleImageLoad = (event: SyntheticEvent<HTMLImageElement>) => {
    const image = event.currentTarget;
    setDimensions({ width: image.naturalWidth, height: image.naturalHeight });
    setImageLoading(false);
    setImageError(null);
  };
  const handleImageError = () => {
    setImageLoading(false);
    setImageError("The cropped image could not be loaded for preview.");
  };
  const modal = (
    <div
      className="passport-pdf-modal-font fixed inset-0 z-[9999] w-screen h-[100dvh] min-h-[100svh] bg-slate-950/95 backdrop-blur-md flex flex-col font-sans overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nid-crop-review-title"
    >
      <div className="bg-[color:var(--t-card)] border-b border-[color:var(--t-line)] px-4 sm:px-6 py-3 flex items-center justify-between shadow-lg shrink-0">
        <div className="min-w-0 pr-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[color:var(--t-accent-soft)] text-[color:var(--t-accent)] border border-[color:var(--t-accent-border)] flex items-center justify-center shrink-0">
              <Eye size={16} />
            </div>
            <div className="min-w-0">
              <h2
                id="nid-crop-review-title"
                className="text-base sm:text-lg font-extrabold text-[color:var(--t-ink)] truncate"
              >
                <NidT>{"Crop Preview \u2014 "}</NidT>
                {sideTitle}
              </h2>
              <p className="text-[12px] sm:text-[13px] text-[color:var(--t-muted)] font-medium truncate mt-0.5">
                <NidT>
                  {
                    "This is the exact cropped image that will be used in your PDF.\n              "
                  }
                </NidT>
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-2 text-[color:var(--t-muted)] hover:text-[color:var(--t-ink)] bg-[color:var(--t-card-2)] hover:bg-[color:var(--t-card-3)] rounded-xl border border-[color:var(--t-line)] transition-colors cursor-pointer shrink-0"
          aria-label={t("Close crop preview")}
        >
          <X size={17} />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-auto px-4 py-5 sm:px-6 sm:py-7">
        <div className="w-full min-h-full flex flex-col items-center justify-center">
          <div className="w-full max-w-7xl rounded-3xl border border-white/15 bg-[color:var(--t-card)]/10 p-2 sm:p-4 shadow-2xl">
            <div className="w-full rounded-2xl bg-[color:var(--t-card-3)] border border-white/20 flex items-center justify-center overflow-hidden relative [background-image:radial-gradient(var(--t-muted-2)_1px,transparent_1px)] [background-size:16px_16px]">
              <div
                className="relative w-[min(96vw,1240px)] max-h-[74vh] aspect-[856/540] rounded-xl bg-white overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.28)]"
                style={{
                  aspectRatio: `${size.width} / ${size.height}`,
                }}
              >
                {imageUrl && (
                  <img
                    src={imageUrl}
                    alt={t(`Final cropped ${sideTitle}`)}
                    onLoad={handleImageLoad}
                    onError={handleImageError}
                    draggable={false}
                    className="absolute inset-0 block w-full h-full max-w-none max-h-none object-contain select-none bg-white"
                  />
                )}

                {imageLoading && !imageError && (
                  <div className="absolute inset-0 flex items-center justify-center bg-[color:var(--t-card)]/90">
                    <div className="rounded-full bg-slate-900/90 text-white px-4 py-2 text-[13px] font-bold shadow-xl">
                      <NidT>
                        {"Loading final crop\u2026\n                    "}
                      </NidT>
                    </div>
                  </div>
                )}

                {imageError && (
                  <div className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm sm:text-base font-semibold text-red-600 bg-[color:var(--t-card)]">
                    <NidT>{imageError}</NidT>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="w-full max-w-7xl mt-4 rounded-2xl border border-white/10 bg-[color:var(--t-card)]/95 shadow-xl px-4 py-3.5 sm:px-5 sm:py-4 shrink-0">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <CheckCircle2
                    size={16}
                    className="text-emerald-600 shrink-0"
                  />
                  <p className="text-sm sm:text-base font-extrabold text-[color:var(--t-ink)]">
                    <NidT>{"Review the final crop\n                  "}</NidT>
                  </p>
                </div>
                <p className="text-[12px] sm:text-[13px] text-[color:var(--t-ink-3)] font-medium mt-1.5 leading-relaxed">
                  <NidT>
                    {
                      "Check that the full passport page is visible, all four corners are\n                  included, and no important text or edge is cut off.\n                "
                    }
                  </NidT>
                </p>
                {dimensions.width > 0 && dimensions.height > 0 && (
                  <p className="text-[12px] text-[color:var(--t-muted)] font-semibold mt-1">
                    <NidT>{"Output size: "}</NidT>
                    {dimensions.width}
                    <NidT>{"\u00D7 "}</NidT>
                    {dimensions.height}
                    <NidT>{"px\n                  "}</NidT>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full lg:w-auto lg:min-w-[430px] shrink-0">
                <button
                  type="button"
                  onClick={onManualCrop}
                  disabled={imageLoading || !!imageError}
                  className="group rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card-2)] px-4 py-3 text-left hover:bg-[color:var(--t-card-3)] hover:border-[color:var(--t-accent)] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-[color:var(--t-card)] text-[color:var(--t-accent)] border border-[color:var(--t-line)] flex items-center justify-center shrink-0 shadow-xs">
                      <Crop size={15} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13px] font-extrabold text-[color:var(--t-ink)]">
                        <NidT>
                          {"Not correct? Crop manually\n                      "}
                        </NidT>
                      </span>
                      <span className="block text-[11px] font-semibold text-[color:var(--t-accent)]/80 mt-0.5">
                        <NidT>
                          {
                            "Adjust all 4 card corners yourself\n                      "
                          }
                        </NidT>
                      </span>
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  disabled={imageLoading || !!imageError}
                  className="group rounded-2xl bg-[color:var(--t-accent)] hover:bg-[color:var(--t-accent-dark)] px-4 py-3 text-left transition-all duration-200 active:scale-[0.98] cursor-pointer shadow-sm disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  <span className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-[color:var(--t-card)]/15 text-white border border-white/20 flex items-center justify-center shrink-0">
                      <CheckCircle2 size={15} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13px] font-extrabold text-white">
                        <NidT>
                          {
                            "Looks correct \u2014 use this crop\n                      "
                          }
                        </NidT>
                      </span>
                      <span className="block text-[11px] font-semibold text-emerald-50/90 mt-0.5">
                        <NidT>
                          {
                            "Keep this image and continue to PDF\n                      "
                          }
                        </NidT>
                      </span>
                    </span>
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
  return createPortal(modal, document.body);
}
// --- MAIN NID TO PDF PAGE ---
export default function PassportToPdf() {
  const activeBrand = useActiveBrand();
  const { t } = useNidText();
  const [autoCrop, setAutoCrop] = useState(false);
  const [orientation, setOrientation] = useState<"portrait" | "landscape">(
    "portrait",
  );
  const [layout, setLayout] = useState<"side-by-side" | "stacked">("stacked");
  const [position, setPosition] = useState<"top" | "center" | "bottom">("top");
  const [copies, setCopies] = useState<number>(1);
  const [roundedCorners, setRoundedCorners] = useState(false);
  const [frontRotation, setFrontRotation] = useState<number>(0);
  const [backRotation, setBackRotation] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(100);
  const [filterPreset, setFilterPreset] = useState<
    "plain" | "color" | "scan" | "bw"
  >("plain");
  const [shadowRemoval, setShadowRemoval] = useState<number>(0);
  const [blackBoost, setBlackBoost] = useState<number>(0);
  const [saturation, setSaturation] = useState<number>(0);
  const [textDeepen, setTextDeepen] = useState<number>(0);
  const [watermarkInput, setWatermarkInput] = useState<string>("");
  const [watermarkDate, setWatermarkDate] = useState<boolean>(false);
  const WATERMARK_MAX_LENGTH = 60;
  const [frontImage, setFrontImage] = useState<File | null>(null);
  const [frontAspect, setFrontAspect] = useState<number>(DEFAULT_PAGE_ASPECT);
  const [backAspect, setBackAspect] = useState<number>(DEFAULT_PAGE_ASPECT);
  const frontSize = useMemo(() => pageSizeMm(frontAspect), [frontAspect]);
  const backSize = useMemo(() => pageSizeMm(backAspect), [backAspect]);
  const [backImage, setBackImage] = useState<File | null>(null);
  useEffect(() => measureImageAspect(frontImage, setFrontAspect), [frontImage]);
  useEffect(() => measureImageAspect(backImage, setBackAspect), [backImage]);
  const [frontCropSource, setFrontCropSource] = useState<File | null>(null);
  const [backCropSource, setBackCropSource] = useState<File | null>(null);
  const [croppingSide, setCroppingSide] = useState<"front" | "back" | null>(
    null,
  );
  const [cropReviewSide, setCropReviewSide] = useState<"front" | "back" | null>(
    null,
  );
  const [autoCropChoiceOpen, setAutoCropChoiceOpen] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [processingSide, setProcessingSide] = useState<"front" | "back" | null>(
    null,
  );
  const [processingBoth, setProcessingBoth] = useState(false);
  const [processingError, setProcessingError] = useState<string | null>(null);
  const [frontAutoCropped, setFrontAutoCropped] = useState(false);
  const [backAutoCropped, setBackAutoCropped] = useState(false);
  const [frontCropReviewReady, setFrontCropReviewReady] = useState(false);
  const [backCropReviewReady, setBackCropReviewReady] = useState(false);
  const autoCropAbortRef = useRef<AbortController | null>(null);
  const autoCropRequestIdRef = useRef(0);
  const isPrintingRef = useRef(false);
  const imageCount = (frontImage ? 1 : 0) + (backImage ? 1 : 0);
  const frontImageUrl = useObjectUrl(frontImage);
  const backImageUrl = useObjectUrl(backImage);
  const cancelAutoCropProcessing = useCallback(() => {
    autoCropRequestIdRef.current += 1;
    if (autoCropAbortRef.current) {
      autoCropAbortRef.current.abort();
      autoCropAbortRef.current = null;
    }
    setProcessingSide(null);
    setProcessingBoth(false);
  }, []);
  useEffect(() => {
    return () => {
      if (autoCropAbortRef.current) {
        autoCropAbortRef.current.abort();
        autoCropAbortRef.current = null;
      }
    };
  }, []);
  // Start downloading OpenCV.js as soon as Auto crop is switched on, so the
  // first crop does not have to wait for it.
  useEffect(() => {
    if (!autoCrop) return;
    const controller = new AbortController();
    void waitForOpenCv(controller.signal).catch(() => undefined);
    return () => controller.abort();
  }, [autoCrop]);
  const processAutoCropSides = useCallback(
    async (
      sides: Array<"front" | "back">,
      sourceOverrides?: Partial<Record<"front" | "back", File | null>>,
    ) => {
      if (sides.length === 0) return;
      const requestId = ++autoCropRequestIdRef.current;
      if (autoCropAbortRef.current) {
        autoCropAbortRef.current.abort();
      }
      const controller = new AbortController();
      autoCropAbortRef.current = controller;
      const timeoutId = window.setTimeout(
        () => controller.abort(),
        AUTO_CROP_TIMEOUT_MS,
      );
      setProcessingError(null);
      setProcessingBoth(sides.length === 2);
      setProcessingSide(sides[0]);
      try {
        for (const side of sides) {
          if (
            requestId !== autoCropRequestIdRef.current ||
            controller.signal.aborted
          ) {
            return;
          }
          setProcessingSide(side);
          const sourceFile =
            sourceOverrides?.[side] ??
            (side === "front" ? frontImage : backImage);
          if (!sourceFile) continue;
          const sourceUrl = URL.createObjectURL(sourceFile);
          try {
            const img = await loadImageElement(sourceUrl);
            if (
              requestId !== autoCropRequestIdRef.current ||
              controller.signal.aborted
            ) {
              return;
            }
            const sideRotation =
              side === "front" ? frontRotation : backRotation;
            // Match the Document Editor pipeline exactly:
            // File -> Image -> baked rotation canvas -> OpenCV corners -> warp.
            const workingCanvas = createRotatedCanvas(img, sideRotation);
            const rotatedSourceFile = await canvasToPngFile(
              workingCanvas,
              `${side}-manual-source.png`,
            );
            const responseBlob = await autoCropCanvas(
              workingCanvas,
              controller.signal,
            );
            const croppedFile = await normalizeCropResultToCardRatio(
              responseBlob,
              sourceFile.name.replace(/\.[^.]+$/, ".png"),
            );
            if (
              requestId !== autoCropRequestIdRef.current ||
              controller.signal.aborted
            ) {
              return;
            }
            if (side === "front") {
              setFrontImage(croppedFile);
              setFrontCropSource(rotatedSourceFile);
              setFrontAutoCropped(true);
              setFrontCropReviewReady(true);
              // Rotation was baked into the image before auto crop.
              setFrontRotation(0);
            } else {
              setBackImage(croppedFile);
              setBackCropSource(rotatedSourceFile);
              setBackAutoCropped(true);
              setBackCropReviewReady(true);
              // Rotation was baked into the image before auto crop.
              setBackRotation(0);
            }
          } finally {
            URL.revokeObjectURL(sourceUrl);
          }
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          if (requestId === autoCropRequestIdRef.current) {
            setProcessingError(
              "Auto crop was cancelled or timed out. Please try again.",
            );
          }
          return;
        }
        if (requestId === autoCropRequestIdRef.current) {
          console.error("Auto crop failed:", error);
          setProcessingError(
            error instanceof Error ? error.message : AUTO_CROP_ERROR,
          );
          if (sides.includes("front")) setFrontAutoCropped(false);
          if (sides.includes("back")) setBackAutoCropped(false);
        }
      } finally {
        window.clearTimeout(timeoutId);
        if (autoCropAbortRef.current === controller) {
          autoCropAbortRef.current = null;
        }
        if (requestId === autoCropRequestIdRef.current) {
          setProcessingSide(null);
          setProcessingBoth(false);
        }
      }
    },
    [frontImage, backImage, frontRotation, backRotation],
  );
  const openAutoCropChoice = useCallback(() => {
    if (imageCount < 2) return;
    setProcessingError(null);
    setAutoCropChoiceOpen(true);
  }, [imageCount]);
  const handleAutoCropToggle = useCallback(
    (enabled: boolean) => {
      setProcessingError(null);
      if (!enabled) {
        setAutoCrop(false);
        setAutoCropChoiceOpen(false);
        cancelAutoCropProcessing();
        return;
      }
      setAutoCrop(true);
      if (!frontImage && !backImage) return;
      if (frontImage && backImage) {
        openAutoCropChoice();
        return;
      }
      void processAutoCropSides([frontImage ? "front" : "back"]);
    },
    [
      frontImage,
      backImage,
      openAutoCropChoice,
      processAutoCropSides,
      cancelAutoCropProcessing,
    ],
  );
  const handleAutoCropChoice = useCallback(
    (choice: "front" | "back" | "both") => {
      setAutoCropChoiceOpen(false);
      setProcessingError(null);
      if (choice === "front") {
        if (!frontImage) {
          setProcessingError("Front passport page image is not available.");
          return;
        }
        void processAutoCropSides(["front"]);
        return;
      }
      if (choice === "back") {
        if (!backImage) {
          setProcessingError("Back passport page image is not available.");
          return;
        }
        void processAutoCropSides(["back"]);
        return;
      }
      const sides: Array<"front" | "back"> = [];
      if (frontImage) sides.push("front");
      if (backImage) sides.push("back");
      void processAutoCropSides(sides);
    },
    [frontImage, backImage, processAutoCropSides],
  );
  const handleFrontImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setProcessingError(null);
    setCropReviewSide(null);
    setFrontAutoCropped(false);
    setFrontCropReviewReady(false);
    setFrontCropSource(file);
    setFrontImage(file);
    if (autoCrop) {
      void processAutoCropSides(["front"], { front: file });
    }
  };
  const handleBackImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setProcessingError(null);
    setCropReviewSide(null);
    setBackAutoCropped(false);
    setBackCropReviewReady(false);
    setBackCropSource(file);
    setBackImage(file);
    if (autoCrop) {
      void processAutoCropSides(["back"], { back: file });
    }
  };
  const handleSwap = () => {
    cancelAutoCropProcessing();
    setAutoCropChoiceOpen(false);
    setProcessingError(null);
    const temp = frontImage;
    const tempCropSource = frontCropSource;
    setFrontImage(backImage);
    setBackImage(temp);
    setFrontCropSource(backCropSource);
    setBackCropSource(tempCropSource);
    const tempRot = frontRotation;
    setFrontRotation(backRotation);
    setBackRotation(tempRot);
    const tempAutoCropped = frontAutoCropped;
    setFrontAutoCropped(backAutoCropped);
    setBackAutoCropped(tempAutoCropped);
    const tempCropReviewReady = frontCropReviewReady;
    setFrontCropReviewReady(backCropReviewReady);
    setBackCropReviewReady(tempCropReviewReady);
    setCropReviewSide(null);
  };
  const openManualCropFromReview = useCallback((side: "front" | "back") => {
    setCropReviewSide(null);
    setCroppingSide(side);
  }, []);
  const handleReset = () => {
    cancelAutoCropProcessing();
    setAutoCropChoiceOpen(false);
    setProcessingError(null);
    setProcessingSide(null);
    setCropReviewSide(null);
    setFrontImage(null);
    setBackImage(null);
    setFrontCropSource(null);
    setBackCropSource(null);
    setFrontAutoCropped(false);
    setBackAutoCropped(false);
    setFrontCropReviewReady(false);
    setBackCropReviewReady(false);
    setFrontRotation(0);
    setBackRotation(0);
    setFilterPreset("plain");
    setShadowRemoval(0);
    setBlackBoost(0);
    setSaturation(0);
    setTextDeepen(0);
    setOrientation("portrait");
    setLayout("stacked");
    setPosition("top");
    setCopies(1);
    setRoundedCorners(false);
    setZoom(100);
  };
  const handleGlobalRotate = () => {
    const nextRot = (frontRotation + 90) % 360;
    setFrontRotation(nextRot);
    setBackRotation(nextRot);
  };
  const imageFilterParams = useMemo<CardFilter>(() => {
    let brightness = 100 + shadowRemoval * 0.4;
    let contrast = 100 + blackBoost * 0.6 + textDeepen * 0.5;
    let saturate = 100 + saturation;
    let grayscale = 0;
    if (filterPreset === "bw") {
      grayscale = 100;
      contrast += 40;
      saturate = 0;
    }
    return { brightness, contrast, saturate, grayscale };
  }, [shadowRemoval, blackBoost, saturation, textDeepen, filterPreset]);
  // Preview still uses the CSS string, so the JSX using imageFilterStyle keeps working.
  const imageFilterStyle = useMemo(
    () =>
      `brightness(${imageFilterParams.brightness}%) contrast(${imageFilterParams.contrast}%) saturate(${imageFilterParams.saturate}%) grayscale(${imageFilterParams.grayscale}%)`,
    [imageFilterParams],
  );
  // Real 85.6x54mm card at the preview scale. Identical in print and PDF.
  // A4-exact preview sheet metrics.
  const sheetPx = useMemo(() => {
    const landscape = orientation === "landscape";
    return {
      width:
        (landscape ? PAGE_SIZE_MM.height : PAGE_SIZE_MM.width) *
        PREVIEW_PX_PER_MM,
      height:
        (landscape ? PAGE_SIZE_MM.width : PAGE_SIZE_MM.height) *
        PREVIEW_PX_PER_MM,
      margin: PAGE_MARGIN_MM * PREVIEW_PX_PER_MM,
      rowGap: ROW_GAP_MM * PREVIEW_PX_PER_MM,
      cardGap: CARD_GAP_MM * PREVIEW_PX_PER_MM,
    };
  }, [orientation]);
  // Page count for the preview badge when many copies overflow.
  const sheetLayout = useMemo(
    () =>
      computeSheetLayout({
        orientation,
        layout,
        position,
        copies,
        frontRotation,
        backRotation,
        frontSize,
        backSize,
      }),
    [
      orientation,
      layout,
      position,
      copies,
      frontRotation,
      backRotation,
      frontSize,
      backSize,
    ],
  );
  // Preview boxes use the same shrink factor as PDF/print, so they never leave the sheet.
  const frontCardDim = useMemo(
    () => ({
      width: frontSize.width * PREVIEW_PX_PER_MM * sheetLayout.scale,
      height: frontSize.height * PREVIEW_PX_PER_MM * sheetLayout.scale,
    }),
    [frontSize, sheetLayout.scale],
  );
  const backCardDim = useMemo(
    () => ({
      width: backSize.width * PREVIEW_PX_PER_MM * sheetLayout.scale,
      height: backSize.height * PREVIEW_PX_PER_MM * sheetLayout.scale,
    }),
    [backSize, sheetLayout.scale],
  );
  const isFrontPortrait = frontRotation % 180 !== 0;
  const isBackPortrait = backRotation % 180 !== 0;
  const frontWrapperWidth = isFrontPortrait
    ? frontCardDim.height
    : frontCardDim.width;
  const frontWrapperHeight = isFrontPortrait
    ? frontCardDim.width
    : frontCardDim.height;
  const backWrapperWidth = isBackPortrait
    ? backCardDim.height
    : backCardDim.width;
  const backWrapperHeight = isBackPortrait
    ? backCardDim.width
    : backCardDim.height;
  const buildSheetExportOptions = (): SheetExportOptions => ({
    orientation,
    layout,
    position,
    copies,
    roundedCorners,
    filter: imageFilterParams,
    front: frontImage
      ? {
          file: frontImage,
          rotation: frontRotation,
          fit: "contain",
          size: frontSize,
        }
      : null,
    back: backImage
      ? {
          file: backImage,
          rotation: backRotation,
          fit: "contain",
          size: backSize,
        }
      : null,
  });
  const handlePrint = async () => {
    if (isPrintingRef.current || (!frontImage && !backImage)) return;
    isPrintingRef.current = true;
    try {
      const outputBrand = await prepareOutputBranding(activeBrand);
      await printSheet(buildSheetExportOptions(), outputBrand);
    } catch (error) {
      console.error("Error preparing print:", error);
      setProcessingError("Could not prepare the print job. Please try again.");
    } finally {
      isPrintingRef.current = false;
    }
  };
  const handleCreatePdf = async () => {
    if (isGeneratingPdf || (!frontImage && !backImage)) return;
    setIsGeneratingPdf(true);
    try {
      const outputBrand = await prepareOutputBranding(activeBrand);
      await exportSheetToPdf(buildSheetExportOptions(), undefined, outputBrand);
    } catch (error) {
      console.error("Error generating PDF:", error);
      setProcessingError("Could not generate the PDF. Please try again.");
    } finally {
      setIsGeneratingPdf(false);
    }
  };
  return (
    <div className="passport-pdf-page page-font relative isolate min-h-screen w-full space-y-5 text-[color:var(--t-ink)] font-sans">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        .passport-pdf-page { position: relative; isolation: isolate; min-height: 100vh; color: var(--t-ink); }
        .passport-pdf-page::before { content: ""; position: fixed; inset: 0; z-index: -1; pointer-events: none; background: linear-gradient(180deg, var(--t-bg) 0%, var(--t-bg-2) 100%); }
        .passport-pdf-page, .passport-pdf-page *:not(.font-mono):not(svg):not(svg *), .passport-pdf-modal-font, .passport-pdf-modal-font *:not(.font-mono):not(svg):not(svg *) { font-family: "Plus Jakarta Sans", "Hind Siliguri", "Noto Sans Bengali", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; font-optical-sizing: auto; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; text-rendering: optimizeLegibility; }
        .passport-pdf-page h1, .passport-pdf-page h2, .passport-pdf-page h3, .passport-pdf-page h4, .passport-pdf-modal-font h1, .passport-pdf-modal-font h2, .passport-pdf-modal-font h3, .passport-pdf-modal-font h4 { letter-spacing: -0.01em; }
        .passport-pdf-page input:not([type=file]):not([type=color]):not([type=range]), .passport-pdf-page select, .passport-pdf-page textarea, .passport-pdf-modal-font input:not([type=file]):not([type=color]):not([type=range]), .passport-pdf-modal-font select, .passport-pdf-modal-font textarea { font-size: max(15px, 1em); color: var(--t-ink); }
        .passport-pdf-page :is(input, select, textarea):focus-visible, .passport-pdf-modal-font :is(input, select, textarea):focus-visible { outline: 2px solid color-mix(in srgb, var(--t-accent) 22%, transparent); outline-offset: 1px; border-color: var(--t-accent); }
        .passport-pdf-page button:not(:disabled), .passport-pdf-modal-font button:not(:disabled) { transition-property: color, background-color, border-color, box-shadow, transform; transition-duration: 180ms; }
        .passport-pdf-page button:not(:disabled):active, .passport-pdf-modal-font button:not(:disabled):active { transform: scale(.98); }
        .passport-pdf-page button:disabled, .passport-pdf-modal-font button:disabled { cursor: not-allowed; opacity: .7; }
        .passport-pdf-page .scroll, .passport-pdf-modal-font .scroll { scrollbar-width: thin; scrollbar-color: var(--t-accent-light) transparent; }
        .passport-pdf-page .scroll::-webkit-scrollbar, .passport-pdf-modal-font .scroll::-webkit-scrollbar { width: 12px; }
        .passport-pdf-page .scroll::-webkit-scrollbar-track, .passport-pdf-modal-font .scroll::-webkit-scrollbar-track { background: rgba(148,113,67,.12); border-radius: 999px; margin: 10px 0; }
        .passport-pdf-page .scroll::-webkit-scrollbar-thumb, .passport-pdf-modal-font .scroll::-webkit-scrollbar-thumb { background: linear-gradient(180deg,var(--t-accent-light),var(--t-accent)); border-radius: 999px; border: 3px solid var(--t-bg-3); min-height: 48px; }
        .passport-pdf-page .scroll::-webkit-scrollbar-thumb:hover, .passport-pdf-modal-font .scroll::-webkit-scrollbar-thumb:hover { background: linear-gradient(180deg,#EF4444,var(--t-accent-dark)); }
        .passport-pdf-page [class~="bg-blue-600"], .passport-pdf-page [class~="bg-blue-700"], .passport-pdf-page [class~="bg-indigo-600"], .passport-pdf-page [class~="bg-indigo-700"], .passport-pdf-page [class~="bg-sky-600"], .passport-pdf-page [class~="bg-sky-700"], .passport-pdf-page [class~="bg-violet-600"], .passport-pdf-page [class~="bg-violet-700"] { background-color: #D42020 !important; color: #FFFFFF !important; border-color: var(--t-accent) !important; }
        .passport-pdf-page [class*="hover:bg-blue-"]:hover, .passport-pdf-page [class*="hover:bg-indigo-"]:hover, .passport-pdf-page [class*="hover:bg-sky-"]:hover, .passport-pdf-page [class*="hover:bg-violet-"]:hover { background-color: var(--t-accent-dark) !important; color: #FFFFFF !important; }
        .passport-pdf-page [class~="bg-blue-50"], .passport-pdf-page [class~="bg-indigo-50"], .passport-pdf-page [class~="bg-sky-50"], .passport-pdf-page [class~="bg-violet-50"] { background-color: var(--t-accent-soft) !important; }
        .passport-pdf-page [class*="text-blue-"], .passport-pdf-page [class*="text-indigo-"], .passport-pdf-page [class*="text-sky-"], .passport-pdf-page [class*="text-violet-"] { color: var(--t-accent) !important; }
        .passport-pdf-page [class*="border-blue-"], .passport-pdf-page [class*="border-indigo-"], .passport-pdf-page [class*="border-sky-"], .passport-pdf-page [class*="border-violet-"] { border-color: var(--t-accent) !important; }
      `}</style>
      {croppingSide === "front" && frontImage && (
        <CropModal
          file={frontCropSource ?? frontImage}
          sideTitle="Front passport page"
          onClose={() => setCroppingSide(null)}
          onApply={(croppedFile) => {
            cancelAutoCropProcessing();
            setAutoCropChoiceOpen(false);
            setProcessingError(null);
            setCropReviewSide(null);
            setFrontImage(croppedFile);
            setFrontCropSource((current) => current ?? frontImage);
            setFrontAutoCropped(false);
            setFrontCropReviewReady(true);
            setCroppingSide(null);
          }}
        />
      )}

      {croppingSide === "back" && backImage && (
        <CropModal
          file={backCropSource ?? backImage}
          sideTitle="Back passport page"
          onClose={() => setCroppingSide(null)}
          onApply={(croppedFile) => {
            cancelAutoCropProcessing();
            setAutoCropChoiceOpen(false);
            setProcessingError(null);
            setCropReviewSide(null);
            setBackImage(croppedFile);
            setBackCropSource((current) => current ?? backImage);
            setBackAutoCropped(false);
            setBackCropReviewReady(true);
            setCroppingSide(null);
          }}
        />
      )}

      {cropReviewSide === "front" && frontImage && (
        <CropReviewModal
          file={frontImage}
          sideTitle="Front passport page"
          size={frontSize}
          onClose={() => setCropReviewSide(null)}
          onManualCrop={() => openManualCropFromReview("front")}
        />
      )}

      {cropReviewSide === "back" && backImage && (
        <CropReviewModal
          file={backImage}
          sideTitle="Back passport page"
          size={backSize}
          onClose={() => setCropReviewSide(null)}
          onManualCrop={() => openManualCropFromReview("back")}
        />
      )}

      {autoCropChoiceOpen && imageCount === 2 && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="nid-auto-crop-choice-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setAutoCropChoiceOpen(false);
              setAutoCrop(false);
              cancelAutoCropProcessing();
            }
          }}
        >
          <div
            className="w-full max-w-md bg-[color:var(--t-card)] rounded-2xl border border-[color:var(--t-line)] shadow-2xl overflow-hidden"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[color:var(--t-line)] flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-[color:var(--t-accent-soft)] text-[color:var(--t-accent)] border border-[color:var(--t-accent-border)] flex items-center justify-center shrink-0">
                    <Crop size={16} />
                  </div>
                  <div>
                    <h2
                      id="nid-auto-crop-choice-title"
                      className="text-base font-extrabold text-[color:var(--t-ink)]"
                    >
                      <NidT>{"Choose Auto Crop\n                    "}</NidT>
                    </h2>
                    <p className="text-[13px] text-[color:var(--t-muted)] font-medium mt-0.5">
                      <NidT>
                        {
                          "You uploaded both sides. Which image should be\n                      auto-cropped?\n                    "
                        }
                      </NidT>
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setAutoCropChoiceOpen(false);
                  setAutoCrop(false);
                  cancelAutoCropProcessing();
                }}
                className="p-1.5 rounded-lg bg-[color:var(--t-card-2)] border border-[color:var(--t-line)] text-[color:var(--t-muted)] hover:text-[color:var(--t-ink)] hover:bg-[color:var(--t-card-3)] transition-colors cursor-pointer shrink-0"
                aria-label={t("Close auto crop selection")}
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-5 space-y-2.5">
              <button
                type="button"
                onClick={() => handleAutoCropChoice("front")}
                disabled={processingSide !== null || !frontImage}
                className="w-full flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] hover:border-[color:var(--t-accent)] hover:bg-[color:var(--t-card-2)] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[color:var(--t-card-3)] flex items-center justify-center text-[color:var(--t-ink)] text-sm font-extrabold">
                    <NidT>{"F\n                  "}</NidT>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[color:var(--t-ink)]">
                      <NidT>{"Front only\n                    "}</NidT>
                    </p>
                    <p className="text-[12px] text-[color:var(--t-muted)] mt-0.5">
                      <NidT>
                        {"Auto-crop only the front side.\n                    "}
                      </NidT>
                    </p>
                  </div>
                </div>
                <ChevronRight size={15} className="text-[color:var(--t-muted)]" />
              </button>

              <button
                type="button"
                onClick={() => handleAutoCropChoice("back")}
                disabled={processingSide !== null || !backImage}
                className="w-full flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] hover:border-[color:var(--t-accent)] hover:bg-[color:var(--t-card-2)] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[color:var(--t-card-3)] flex items-center justify-center text-[color:var(--t-ink)] text-sm font-extrabold">
                    <NidT>{"B\n                  "}</NidT>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[color:var(--t-ink)]">
                      <NidT>{"Back only\n                    "}</NidT>
                    </p>
                    <p className="text-[12px] text-[color:var(--t-muted)] mt-0.5">
                      <NidT>
                        {"Auto-crop only the back side.\n                    "}
                      </NidT>
                    </p>
                  </div>
                </div>
                <ChevronRight size={15} className="text-[color:var(--t-muted)]" />
              </button>

              <button
                type="button"
                onClick={() => handleAutoCropChoice("both")}
                disabled={processingSide !== null}
                className="w-full flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card-2)] hover:bg-[color:var(--t-card-3)]/70 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[color:var(--t-card-3)] text-[color:var(--t-accent)] flex items-center justify-center text-sm font-extrabold">
                    <NidT>{"FB\n                  "}</NidT>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[color:var(--t-ink)]">
                      <NidT>{"Both sides\n                    "}</NidT>
                    </p>
                    <p className="text-[12px] text-[color:var(--t-muted)] mt-0.5">
                      <NidT>
                        {
                          "Auto-crop front and back sequentially.\n                    "
                        }
                      </NidT>
                    </p>
                  </div>
                </div>
                <ChevronRight size={15} className="text-[color:var(--t-accent)]" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setAutoCropChoiceOpen(false);
                  setAutoCrop(false);
                  cancelAutoCropProcessing();
                }}
                className="w-full py-2.5 mt-1 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card-2)] text-[color:var(--t-ink)] hover:bg-[color:var(--t-card-3)] text-sm font-bold transition-colors cursor-pointer"
              >
                <NidT>{"Cancel\n              "}</NidT>
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 text-sm text-[color:var(--t-ink-3)]">
        <Link
          href="/seba-lagbe-tools"
          className="flex items-center gap-1 hover:text-[color:var(--t-ink)] transition-colors"
        >
          <ArrowLeft size={14} />
          <span>
            <NidT>{"Back to Tools"}</NidT>
          </span>
        </Link>
        <span>
          <NidT>{"/"}</NidT>
        </span>
        <span>
          <NidT>{"Image Tools"}</NidT>
        </span>
        <span>
          <NidT>{"/"}</NidT>
        </span>
        <span className="font-semibold text-[color:var(--t-ink)]">
          <NidT>{"Passport Joiner"}</NidT>
        </span>
      </div>

      <div className="bg-[color:var(--t-card)] p-5 rounded-2xl border border-[color:var(--t-line)] shadow-xs flex items-center justify-between">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 bg-[color:var(--t-accent-soft)] text-[color:var(--t-accent)] rounded-xl flex items-center justify-center shrink-0 border border-[color:var(--t-accent-border)]">
            <CreditCard size={24} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-[color:var(--t-ink)]">
                <NidT>{"Passport Joiner"}</NidT>
              </h1>
              <span className="bg-emerald-100 text-emerald-700 text-[12px] font-bold px-2 py-0.5 rounded-full">
                <NidT>{"Free\n              "}</NidT>
              </span>
            </div>
            <p className="text-sm text-[color:var(--t-ink-3)] font-medium mt-0.5">
              <NidT>
                {
                  "Turn passport front and back page photos into a clean A4 PDF \u2014\n              ICAO 88\u00D7125 mm layout, all in your browser.\n            "
                }
              </NidT>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button className="p-2 text-[color:var(--t-muted)] hover:text-[color:var(--t-ink-2)] bg-[color:var(--t-card-2)] hover:bg-[color:var(--t-card-3)] rounded-xl transition-all border border-[color:var(--t-line)] cursor-pointer">
            <Star size={16} />
          </button>
          <button className="p-2 text-[color:var(--t-muted)] hover:text-[color:var(--t-ink-2)] bg-[color:var(--t-card-2)] hover:bg-[color:var(--t-card-3)] rounded-xl transition-all border border-[color:var(--t-line)] cursor-pointer">
            <Share2 size={16} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <NidSettingsPanel
          autoCrop={autoCrop}
          setAutoCrop={handleAutoCropToggle}
          processingSide={processingSide}
          processingError={processingError ? t(processingError) : null}
          orientation={orientation}
          setOrientation={setOrientation}
          layout={layout}
          setLayout={setLayout}
          rotation={frontRotation}
          setRotation={(val) => {
            if (typeof val === "function") {
              setFrontRotation(val);
              setBackRotation(val);
            } else {
              setFrontRotation(val);
              setBackRotation(val);
            }
          }}
          position={position}
          setPosition={setPosition}
          copies={copies}
          setCopies={setCopies}
          roundedCorners={roundedCorners}
          setRoundedCorners={setRoundedCorners}
          filterPreset={filterPreset}
          setFilterPreset={setFilterPreset}
          shadowRemoval={shadowRemoval}
          setShadowRemoval={setShadowRemoval}
          blackBoost={blackBoost}
          setBlackBoost={setBlackBoost}
          saturation={saturation}
          setSaturation={setSaturation}
          textDeepen={textDeepen}
          setTextDeepen={setTextDeepen}
          watermarkInput={watermarkInput}
          setWatermarkInput={setWatermarkInput}
          watermarkDate={watermarkDate}
          setWatermarkDate={setWatermarkDate}
          watermarkMaxLength={WATERMARK_MAX_LENGTH}
        />

        <div className="lg:col-span-8 bg-[color:var(--t-card)] p-5 rounded-2xl border border-[color:var(--t-line)] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-[color:var(--t-line)] pb-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-[color:var(--t-ink)]">
                <NidT>{"Live preview"}</NidT>
              </h2>
              <span className="text-[12px] text-[color:var(--t-muted)] font-medium">
                <NidT>{"A4 \u2014 210 \u00D7 297 mm\n                "}</NidT>
                {sheetLayout.pages.length > 1 ? (
                  <NidT>{` · ${sheetLayout.pages.length} pages`}</NidT>
                ) : (
                  <NidT>{""}</NidT>
                )}
              </span>
            </div>

            <div className="flex items-center gap-3 text-sm text-[color:var(--t-ink-3)] font-bold">
              <span>
                {zoom}
                <NidT>{"%"}</NidT>
              </span>
              <button
                onClick={() => setZoom((prev) => Math.min(prev + 10, 150))}
                className="hover:text-[color:var(--t-ink)] p-1 cursor-pointer"
                title={t("Zoom In")}
              >
                <ZoomIn size={14} />
              </button>
              <button
                onClick={handleGlobalRotate}
                className="hover:text-[color:var(--t-ink)] p-1 cursor-pointer"
                title={t("Rotate Canvas")}
              >
                <RefreshCw size={13} />
              </button>
              <button
                onClick={() => setZoom((prev) => Math.max(prev - 10, 50))}
                className="hover:text-[color:var(--t-ink)] p-1 cursor-pointer"
                title={t("Zoom Out")}
              >
                <ZoomOut size={14} />
              </button>
              <button
                onClick={() => setZoom(100)}
                className="hover:text-[color:var(--t-ink)] p-1 cursor-pointer"
                title={t("Reset Zoom")}
              >
                <Maximize2 size={14} />
              </button>
            </div>
          </div>

          {(processingSide || processingError) && (
            <div className="mt-3 space-y-2">
              {processingSide && (
                <div className="flex items-center gap-2 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card-2)] px-3 py-2 text-[13px] font-semibold text-[color:var(--t-accent)]">
                  <RefreshCw size={13} className="animate-spin shrink-0" />
                  <span>
                    <NidT>{"Auto cropping"}</NidT>
                    {<NidT> </NidT>}
                    {processingBoth ? (
                      <NidT>{"front and back"}</NidT>
                    ) : (
                      <NidT>
                        {processingSide === "front" ? "front" : "back"}
                      </NidT>
                    )}
                    {<NidT> </NidT>}
                    <NidT>{"passport photo\u2026\n                  "}</NidT>
                  </span>
                </div>
              )}

              {processingError && !processingSide && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[13px] font-semibold text-red-700"
                >
                  <NidT>{processingError}</NidT>
                </div>
              )}
            </div>
          )}

          <div className="relative bg-[color:var(--t-card-3)] border border-[color:var(--t-line)]/80 rounded-2xl p-8 my-4 flex-1 flex justify-center items-start min-h-[620px] overflow-auto [background-image:radial-gradient(var(--t-muted-2)_1.2px,transparent_1.2px)] [background-size:16px_16px]">
            <div
              id="printable-sheet"
              className="bg-white shadow-[0_10px_30px_rgba(0,0,0,0.08)] border border-[color:var(--t-line)]/60 transition-all duration-300 flex flex-col items-center shrink-0"
              style={{
                width: sheetPx.width,
                minHeight: sheetPx.height,
                padding: sheetPx.margin,
                boxSizing: "border-box",
                justifyContent:
                  position === "top"
                    ? "flex-start"
                    : position === "center"
                      ? "center"
                      : "flex-end",
                transform: `scale(${zoom / 100})`,
                transformOrigin: "top center",
              }}
            >
              <div
                className="w-full flex flex-col items-center"
                style={{ rowGap: sheetPx.rowGap }}
              >
                {Array.from({ length: copies }).map((_, copyIndex) => (
                  <div
                    key={copyIndex}
                    className={`relative w-full flex justify-center items-center ${layout === "side-by-side" ? "flex-row" : "flex-col"}`}
                    style={{ gap: sheetPx.cardGap }}
                  >
                    {copyIndex === 0 && imageCount > 0 && (
                      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-slate-900/90 text-white rounded-full p-1 flex items-center gap-1 shadow-xl border border-slate-700/50 z-20 backdrop-blur-xs print:hidden">
                        {imageCount === 2 && (
                          <>
                            <button
                              onClick={handleSwap}
                              className="w-6 h-6 rounded-full bg-[color:var(--t-accent)] hover:bg-[color:var(--t-accent-dark)] text-white flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
                              title={t("Swap Front and Back")}
                            >
                              <ArrowLeftRight size={12} />
                            </button>
                            <button
                              onClick={() =>
                                setCopies((c) => Math.min(c + 1, 4))
                              }
                              className="w-6 h-6 rounded-full bg-[color:var(--t-accent)] hover:bg-[color:var(--t-accent-dark)] text-white flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
                              title={t("Add Copy")}
                            >
                              <Copy size={12} />
                            </button>
                          </>
                        )}

                        <button
                          onClick={handleGlobalRotate}
                          className="w-6 h-6 rounded-full bg-[color:var(--t-accent)] hover:bg-[color:var(--t-accent)] text-white flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
                          title={t("Rotate All 90°")}
                        >
                          <RotateCw size={12} />
                        </button>
                      </div>
                    )}

                    {/* FRONT CARD CONTAINER */}
                    <div
                      className="relative flex justify-center items-center shrink-0 transition-all duration-300"
                      style={{
                        width: frontWrapperWidth,
                        height: frontWrapperHeight,
                      }}
                    >
                      <div
                        className={`absolute overflow-hidden transition-all duration-300 ${roundedCorners ? "rounded-[8px]" : "rounded-none"}`}
                        style={{
                          width: frontCardDim.width,
                          height: frontCardDim.height,
                          transform: `rotate(${frontRotation}deg)`,
                        }}
                      >
                        {frontImageUrl ? (
                          <div
                            className={`relative group w-full h-full overflow-hidden flex justify-center items-center bg-transparent border border-[color:var(--t-line)] ${
                              frontCropReviewReady && processingSide !== "front"
                                ? "cursor-zoom-in hover:ring-2 hover:ring-emerald-400/70"
                                : ""
                            }`}
                            role={frontCropReviewReady ? "button" : undefined}
                            tabIndex={frontCropReviewReady ? 0 : undefined}
                            title={
                              frontCropReviewReady
                                ? t("Click to verify this cropped image")
                                : undefined
                            }
                            onClick={() => {
                              if (
                                frontCropReviewReady &&
                                processingSide !== "front"
                              ) {
                                setCropReviewSide("front");
                              }
                            }}
                            onKeyDown={(event) => {
                              if (
                                frontCropReviewReady &&
                                processingSide !== "front" &&
                                (event.key === "Enter" || event.key === " ")
                              ) {
                                event.preventDefault();
                                setCropReviewSide("front");
                              }
                            }}
                          >
                            {(processingSide === "front" || processingBoth) && (
                              <div className="absolute inset-0 z-20 bg-[color:var(--t-card)]/70 backdrop-blur-[1px] flex items-center justify-center">
                                <div className="flex items-center gap-2 rounded-full bg-slate-900 text-white px-3 py-1.5 text-[12px] font-bold shadow-lg">
                                  <RefreshCw
                                    size={12}
                                    className="animate-spin"
                                  />
                                  <NidT>
                                    {
                                      "Auto cropping front\u2026\n                                "
                                    }
                                  </NidT>
                                </div>
                              </div>
                            )}

                            {frontCropReviewReady &&
                              processingSide !== "front" && (
                                <span className="absolute top-2 left-2 z-10 rounded-full bg-emerald-600 text-white px-2 py-1 text-[11px] font-bold shadow-md print:hidden flex items-center gap-1">
                                  <Eye size={10} />
                                  {frontAutoCropped ? (
                                    <NidT>
                                      {"Auto crop applied · Click to verify"}
                                    </NidT>
                                  ) : (
                                    <NidT>
                                      {"Manual crop applied · Click to verify"}
                                    </NidT>
                                  )}
                                </span>
                              )}

                            <img
                              src={frontImageUrl}
                              alt={t("Front passport page")}
                              className={`block w-full h-full max-w-none max-h-none bg-white ${
                                frontCropReviewReady
                                  ? "object-contain"
                                  : "object-contain"
                              }`}
                              style={{ filter: imageFilterStyle }}
                            />

                            <div
                              className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-slate-900/90 text-white rounded-full px-2.5 py-1 flex items-center gap-2 shadow-xl border border-slate-700/50 z-30 backdrop-blur-xs opacity-0 group-hover:opacity-100 transition-all duration-200 print:hidden"
                              onClick={(event) => event.stopPropagation()}
                              onMouseDown={(event) => event.stopPropagation()}
                            >
                              <button
                                onClick={() => setCroppingSide("front")}
                                className="p-1 hover:text-[color:var(--t-accent)] transition-colors cursor-pointer"
                                title={t("Crop")}
                              >
                                <Crop size={13} />
                              </button>
                              <label
                                htmlFor="front-change-input"
                                onClick={(event) => event.stopPropagation()}
                                className="p-1 hover:text-[color:var(--t-accent)] transition-colors cursor-pointer"
                                title={t("Change Image")}
                              >
                                <Upload size={13} />
                              </label>
                              <button
                                onClick={() =>
                                  setFrontRotation((prev) => (prev + 90) % 360)
                                }
                                className="p-1 hover:text-[color:var(--t-accent)] transition-colors cursor-pointer"
                                title={t("Rotate 90°")}
                              >
                                <RotateCw size={13} />
                              </button>
                              <button
                                onClick={() => {
                                  cancelAutoCropProcessing();
                                  setAutoCropChoiceOpen(false);
                                  setCropReviewSide(null);
                                  setFrontImage(null);
                                  setFrontCropSource(null);
                                  setFrontAutoCropped(false);
                                  setFrontCropReviewReady(false);
                                }}
                                className="p-1 text-red-400 hover:text-red-300 transition-colors cursor-pointer"
                                title={t("Delete")}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>

                            <input
                              id="front-change-input"
                              type="file"
                              accept="image/jpeg, image/jpg, image/png, image/heic, image/heif"
                              onChange={handleFrontImage}
                              className="hidden"
                            />
                          </div>
                        ) : (
                          <label className="border-2 border-dashed border-[color:var(--t-accent)] bg-[color:var(--t-card-2)]/60 hover:bg-[color:var(--t-card-2)] rounded-xl p-4 flex flex-col items-center justify-center text-center cursor-pointer w-full h-full transition-all">
                            <div className="w-8 h-8 bg-[color:var(--t-card-3)] text-[color:var(--t-accent)] rounded-full flex items-center justify-center mb-2">
                              <Upload size={16} />
                            </div>
                            <span className="text-sm font-bold text-[color:var(--t-ink)]">
                              <NidT>
                                {
                                  "Front passport page\n                            "
                                }
                              </NidT>
                            </span>
                            <span className="text-[12px] text-[color:var(--t-muted)] mt-0.5">
                              <NidT>
                                {
                                  "Upload front side photo\n                            "
                                }
                              </NidT>
                            </span>
                            <span className="bg-[color:var(--t-card-2)] text-[color:var(--t-accent)] font-semibold text-[11px] px-2 py-0.5 rounded-full mt-2">
                              <NidT>
                                {
                                  "JPG \u00B7 PNG \u00B7 HEIC\n                            "
                                }
                              </NidT>
                            </span>
                            <input
                              type="file"
                              accept="image/jpeg, image/jpg, image/png, image/heic, image/heif"
                              onChange={handleFrontImage}
                              className="hidden"
                            />
                          </label>
                        )}
                      </div>
                    </div>

                    {/* BACK CARD CONTAINER */}
                    <div
                      className="relative flex justify-center items-center shrink-0 transition-all duration-300"
                      style={{
                        width: backWrapperWidth,
                        height: backWrapperHeight,
                      }}
                    >
                      <div
                        className={`absolute overflow-hidden transition-all duration-300 ${roundedCorners ? "rounded-[8px]" : "rounded-none"}`}
                        style={{
                          width: backCardDim.width,
                          height: backCardDim.height,
                          transform: `rotate(${backRotation}deg)`,
                        }}
                      >
                        {backImageUrl ? (
                          <div
                            className={`relative group w-full h-full overflow-hidden flex justify-center items-center bg-transparent border border-[color:var(--t-line)] ${
                              backCropReviewReady && processingSide !== "back"
                                ? "cursor-zoom-in hover:ring-2 hover:ring-emerald-400/70"
                                : ""
                            }`}
                            role={backCropReviewReady ? "button" : undefined}
                            tabIndex={backCropReviewReady ? 0 : undefined}
                            title={
                              backCropReviewReady
                                ? t("Click to verify this cropped image")
                                : undefined
                            }
                            onClick={() => {
                              if (
                                backCropReviewReady &&
                                processingSide !== "back"
                              ) {
                                setCropReviewSide("back");
                              }
                            }}
                            onKeyDown={(event) => {
                              if (
                                backCropReviewReady &&
                                processingSide !== "back" &&
                                (event.key === "Enter" || event.key === " ")
                              ) {
                                event.preventDefault();
                                setCropReviewSide("back");
                              }
                            }}
                          >
                            {(processingSide === "back" || processingBoth) && (
                              <div className="absolute inset-0 z-20 bg-[color:var(--t-card)]/70 backdrop-blur-[1px] flex items-center justify-center">
                                <div className="flex items-center gap-2 rounded-full bg-slate-900 text-white px-3 py-1.5 text-[12px] font-bold shadow-lg">
                                  <RefreshCw
                                    size={12}
                                    className="animate-spin"
                                  />
                                  <NidT>
                                    {
                                      "Auto cropping back\u2026\n                                "
                                    }
                                  </NidT>
                                </div>
                              </div>
                            )}

                            {backCropReviewReady &&
                              processingSide !== "back" && (
                                <span className="absolute top-2 left-2 z-10 rounded-full bg-emerald-600 text-white px-2 py-1 text-[11px] font-bold shadow-md print:hidden flex items-center gap-1">
                                  <Eye size={10} />
                                  {backAutoCropped ? (
                                    <NidT>
                                      {"Auto crop applied · Click to verify"}
                                    </NidT>
                                  ) : (
                                    <NidT>
                                      {"Manual crop applied · Click to verify"}
                                    </NidT>
                                  )}
                                </span>
                              )}

                            <img
                              src={backImageUrl}
                              alt={t("Back passport page")}
                              className={`block w-full h-full max-w-none max-h-none bg-white ${
                                backCropReviewReady
                                  ? "object-contain"
                                  : "object-contain"
                              }`}
                              style={{ filter: imageFilterStyle }}
                            />

                            <div
                              className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-slate-900/90 text-white rounded-full px-2.5 py-1 flex items-center gap-2 shadow-xl border border-slate-700/50 z-30 backdrop-blur-xs opacity-0 group-hover:opacity-100 transition-all duration-200 print:hidden"
                              onClick={(event) => event.stopPropagation()}
                              onMouseDown={(event) => event.stopPropagation()}
                            >
                              <button
                                onClick={() => setCroppingSide("back")}
                                className="p-1 hover:text-[color:var(--t-accent)] transition-colors cursor-pointer"
                                title={t("Crop")}
                              >
                                <Crop size={13} />
                              </button>
                              <label
                                htmlFor="back-change-input"
                                onClick={(event) => event.stopPropagation()}
                                className="p-1 hover:text-[color:var(--t-accent)] transition-colors cursor-pointer"
                                title={t("Change Image")}
                              >
                                <Upload size={13} />
                              </label>
                              <button
                                onClick={() =>
                                  setBackRotation((prev) => (prev + 90) % 360)
                                }
                                className="p-1 hover:text-[color:var(--t-accent)] transition-colors cursor-pointer"
                                title={t("Rotate 90°")}
                              >
                                <RotateCw size={13} />
                              </button>
                              <button
                                onClick={() => {
                                  cancelAutoCropProcessing();
                                  setAutoCropChoiceOpen(false);
                                  setCropReviewSide(null);
                                  setBackImage(null);
                                  setBackCropSource(null);
                                  setBackAutoCropped(false);
                                  setBackCropReviewReady(false);
                                }}
                                className="p-1 text-red-400 hover:text-red-300 transition-colors cursor-pointer"
                                title={t("Delete")}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>

                            <input
                              id="back-change-input"
                              type="file"
                              accept="image/jpeg, image/jpg, image/png, image/heic, image/heif"
                              onChange={handleBackImage}
                              className="hidden"
                            />
                          </div>
                        ) : (
                          <label className="border-2 border-dashed border-[color:var(--t-accent)] bg-[color:var(--t-card-2)]/60 hover:bg-[color:var(--t-card-2)] rounded-xl p-4 flex flex-col items-center justify-center text-center cursor-pointer w-full h-full transition-all">
                            <div className="w-8 h-8 bg-[color:var(--t-card-3)] text-[color:var(--t-accent)] rounded-full flex items-center justify-center mb-2">
                              <Upload size={16} />
                            </div>
                            <span className="text-sm font-bold text-[color:var(--t-ink)]">
                              <NidT>
                                {
                                  "Back passport page\n                            "
                                }
                              </NidT>
                            </span>
                            <span className="text-[12px] text-[color:var(--t-muted)] mt-0.5">
                              <NidT>
                                {
                                  "Upload back side photo\n                            "
                                }
                              </NidT>
                            </span>
                            <span className="bg-[color:var(--t-card-2)] text-[color:var(--t-accent)] font-semibold text-[11px] px-2 py-0.5 rounded-full mt-2">
                              <NidT>
                                {
                                  "JPG \u00B7 PNG \u00B7 HEIC\n                            "
                                }
                              </NidT>
                            </span>
                            <input
                              type="file"
                              accept="image/jpeg, image/jpg, image/png, image/heic, image/heif"
                              onChange={handleBackImage}
                              className="hidden"
                            />
                          </label>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-[color:var(--t-card)] p-3.5 rounded-2xl border border-[color:var(--t-line)] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-medium text-[color:var(--t-ink-2)]">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${frontImage && backImage ? "bg-[color:var(--t-accent)]" : "bg-red-500"}`}
          />
          <span>
            {frontImage && backImage ? (
              <NidT>{"Both card photos added — ready to create PDF"}</NidT>
            ) : (
              <NidT>{"Upload front and back photos to create PDF"}</NidT>
            )}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleReset}
            className="px-4 py-2 border border-[color:var(--t-line)] text-[color:var(--t-ink)] text-sm font-bold rounded-xl hover:bg-[color:var(--t-card-2)] transition-all cursor-pointer"
          >
            <NidT>{"Reset\n          "}</NidT>
          </button>

          <button
            onClick={handleCreatePdf}
            disabled={
              (!frontImage && !backImage) ||
              isGeneratingPdf ||
              processingSide !== null
            }
            className={`px-5 py-2 text-sm font-bold rounded-xl flex items-center gap-1.5 transition-all ${
              frontImage || backImage
                ? "bg-[color:var(--t-accent)] text-white shadow-xs hover:bg-[color:var(--t-accent-dark)] cursor-pointer"
                : "bg-[color:var(--t-card-3)] text-[color:var(--t-muted)] cursor-not-allowed"
            } ${isGeneratingPdf ? "opacity-75 !cursor-wait" : ""}`}
          >
            {isGeneratingPdf ? (
              <>
                <RefreshCw size={14} className="animate-spin" />
                <span>
                  <NidT>{"Creating..."}</NidT>
                </span>
              </>
            ) : (
              <span>
                <NidT>{"Create PDF"}</NidT>
              </span>
            )}
          </button>
        </div>
      </div>

      <div className="pt-3 space-y-3">
        <h3 className="text-sm font-bold text-[color:var(--t-ink)]">
          <NidT>{"Tools in the same category\n        "}</NidT>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            href="/seba-lagbe-tools/image-size-reducer"
            className="bg-[color:var(--t-card)] p-4 rounded-2xl border border-[color:var(--t-line)] shadow-xs hover:border-[color:var(--t-line)] transition-all flex flex-col gap-3 group"
          >
            <div className="w-8 h-8 bg-[color:var(--t-card-2)] text-[color:var(--t-accent)] rounded-xl flex items-center justify-center border border-[color:var(--t-line)] group-hover:scale-105 transition-transform">
              <Minimize2 size={16} />
            </div>
            <div>
              <h4 className="text-sm font-bold text-[color:var(--t-ink)] group-hover:text-[color:var(--t-accent)] transition-colors">
                <NidT>{"Image Size Reducer\n              "}</NidT>
              </h4>
              <p className="text-[13px] text-[color:var(--t-ink-3)] mt-1 leading-relaxed">
                <NidT>
                  {
                    "Shrink JPG, PNG, and WebP photos in your browser.\n              "
                  }
                </NidT>
              </p>
            </div>
          </Link>

          <Link
            href="/seba-lagbe-tools/remove-background"
            className="bg-[color:var(--t-card)] p-4 rounded-2xl border border-[color:var(--t-line)] shadow-xs hover:border-[color:var(--t-line)] transition-all flex flex-col gap-3 group"
          >
            <div className="w-8 h-8 bg-[color:var(--t-card-2)] text-[color:var(--t-accent)] rounded-xl flex items-center justify-center border border-[color:var(--t-line)] group-hover:scale-105 transition-transform"></div>
            <div>
              <h4 className="text-sm font-bold text-[color:var(--t-ink)] group-hover:text-[color:var(--t-accent)] transition-colors">
                <NidT>{"Remove Background\n              "}</NidT>
              </h4>
              <p className="text-[13px] text-[color:var(--t-ink-3)] mt-1 leading-relaxed">
                <NidT>
                  {
                    "Erase portrait, product, or logo backgrounds easily.\n              "
                  }
                </NidT>
              </p>
            </div>
          </Link>

          <Link
            href="/seba-lagbe-tools/nid-joiner"
            className="bg-[color:var(--t-card)] p-4 rounded-2xl border border-[color:var(--t-line)] shadow-xs hover:border-[color:var(--t-line)] transition-all flex flex-col gap-3 group"
          >
            <div className="w-8 h-8 bg-[color:var(--t-card-2)] text-[color:var(--t-accent)] rounded-xl flex items-center justify-center border border-[color:var(--t-line)] group-hover:scale-105 transition-transform">
              <FileText size={16} />
            </div>
            <div>
              <h4 className="text-sm font-bold text-[color:var(--t-ink)] group-hover:text-[color:var(--t-accent)] transition-colors">
                <NidT>{"NID Joiner\n              "}</NidT>
              </h4>
              <p className="text-[13px] text-[color:var(--t-ink-3)] mt-1 leading-relaxed">
                <NidT>
                  {
                    "Turn NID card front and back photos into a clean A4 PDF.\n              "
                  }
                </NidT>
              </p>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}
