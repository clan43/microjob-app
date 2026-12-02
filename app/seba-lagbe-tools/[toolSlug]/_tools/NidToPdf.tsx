"use client";
import { useSebaLagbeToolsI18n } from "@/app/seba-lagbe-tools/_i18n";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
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
  Crop,
  X,
  ChevronRight,
  Eye,
  CheckCircle2,
  Printer,
  Smartphone,
  ChevronDown,
} from "lucide-react";
import jsPDF from "jspdf";
import { useActiveBrand } from "@/app/_components/useActiveBrand";
// Same phone -> computer QR upload that the AI Editor uses (free tool: login only, no subscription).
import QrCodeSidebar from "@/app/ai-editor/_components/QrCodeSidebar";
import { addBrandWatermarkToPdfPage, buildPrintBrandMarkup, prepareOutputBranding, type PreparedOutputBrand } from "@/app/_lib/outputBranding";
import { createPortal } from "react-dom";
import NidSettingsPanel from "@/components/nidToPdfComponent/NidSettingsPanel";
// Same client-side card/document corner detection (OpenCV.js) that the
// Document Scanner page uses. If this file lives in another folder, change the
// path below (or copy documentCorners.ts next to this file).
import { detectDocumentCornersCv } from "./documentCorners";
// Second step of Auto crop: makes the four corners exact by finding the real card edges.
import {
  findCardOnLightPage,
  insetCorners,
  refineCardCorners,
} from "./cardEdgeRefine";
import { splitTwoCardPage } from "./nidSplit";
// Rounded corners: measures the card's real corners (radius + stray margin) from the picture.
import {
  DEFAULT_GEOMETRY,
  cardClipCss,
  cardClipCssPercent,
  cardClipPath,
  measureCardGeometry,
  type CardGeometry,
} from "./cardRoundCorners";

/* -------------------------------------------------------------------------- */
/* Page-specific, hydration-safe English ↔ Bangla translation                */
/* -------------------------------------------------------------------------- */
const NID_TRANSLATIONS: Record<string, string> = {
  "crop —": "ক্রপ —",
  "click around the card edge, one dot after another (at least 4, as many as you like, e.g. a few dots along each rounded corner). press done or click dot 1 to finish. the four sharp corners are found automatically and the area is straightened to a cr80-sized rectangle.":
    "কার্ডের কিনারা ঘুরে একটার পর একটা ক্লিক করুন (কমপক্ষে ৪টি, এর বেশি যত খুশি, যেমন গোল কোণায় কয়েকটা)। শেষ হলে \"শেষ করুন\" চাপুন বা ১ নম্বর বিন্দুতে ক্লিক করুন। চার কোণা অ্যাপ নিজেই বের করে CR80 আকারের সোজা আয়তক্ষেত্র বানিয়ে দেবে।",
  "now click the next point along the card edge.": "এবার কার্ডের কিনারা বরাবর পরের বিন্দুতে ক্লিক করুন।",
  "keep clicking around the card edge.": "কার্ডের কিনারা ধরে ক্লিক করে যান।",
  "keep clicking around the card edge, or press done if you are finished.":
    "কিনারা ধরে ক্লিক করে যান, শেষ হলে \"শেষ করুন\" চাপুন।",
  "done": "শেষ করুন",
  "tip: a zoom circle follows your pointer so you can hit each corner exactly. to move the photo, press and drag it. drag a placed dot to adjust it. backspace removes the last dot.":
    "পরামর্শ: পয়েন্টারের সাথে একটি জুম গোল চলবে, তাই কোণা নিখুঁতভাবে ধরতে পারবেন। ছবি সরাতে মাউস চেপে টানুন (শুধু ক্লিক করলে বিন্দু বসবে)। বসানো বিন্দু টেনে ঠিক করা যায়। Backspace চাপলে শেষ বিন্দু মুছে যাবে।",
  "click the first corner of the card.": "কার্ডের যেকোনো একটি কোণায় ক্লিক করে ১ নম্বর বিন্দু বসান।",
  "now click the next corner (2 of 4).": "এবার পরের কোণায় ক্লিক করুন (২ / ৪)।",
  "now click the third corner (3 of 4).": "এবার তৃতীয় কোণায় ক্লিক করুন (৩ / ৪)।",
  "last corner: click the fourth corner (4 of 4).": "শেষ কোণা: চতুর্থ কোণায় ক্লিক করুন (৪ / ৪)।",
  "undo last dot": "শেষ বিন্দু মুছুন",
  "crop area looks good": "ক্রপের এলাকা ঠিক আছে",
  "crop area is too small. move the corner handles farther apart.":
    "ক্রপের এলাকা খুব ছোট। বিন্দুগুলো আরও দূরে সরান।",
  "crop corners crossed. keep the four corners in clockwise or counter-clockwise order.":
    "বিন্দুগুলোর রেখা একে অপরকে কেটে গেছে। ১→২→৩→৪ ক্রমে ঘুরিয়ে কার্ডের চার কোণায় বসান।",
  "crop corners are too close together. move each handle to a different card corner.":
    "বিন্দুগুলো খুব কাছাকাছি। প্রতিটি বিন্দু কার্ডের আলাদা কোণায় বসান।",
  "loading image…": "ছবি লোড হচ্ছে…",
  "cropping…": "ক্রপ করা হচ্ছে…",
  "reset corners": "কোণাগুলো রিসেট করুন",
  "preview —": "পূর্বরূপ —",
  "this is your uploaded photo. crop it so the card fills the frame.":
    "এটি আপনার আপলোড করা ছবি। কার্ডটি ফ্রেম জুড়ে আনতে ক্রপ করুন।",
  "check your photo": "ছবিটি দেখে নিন",
  "not cropped yet. press crop manually to select the card edges, or close if the photo is already fine.":
    "এখনো ক্রপ করা হয়নি। কার্ডের প্রান্ত বেছে নিতে নিজে ক্রপ করুন চাপুন, ছবি ঠিক থাকলে বন্ধ করুন।",
  "photo size:": "ছবির আকার:",
  "use as it is": "যেমন আছে তেমন ব্যবহার করুন",
  "keep this photo without cropping": "ক্রপ না করেই এই ছবি রাখুন",
  "crop this photo": "এই ছবি ক্রপ করুন",
  "loading photo…": "ছবি লোড হচ্ছে…",
  "the image could not be loaded for preview.":
    "ছবিটি পূর্বরূপের জন্য লোড করা যায়নি।",
  "click to view this image larger": "ছবিটি বড় করে দেখতে ক্লিক করুন",
  "zoom with the buttons below or ctrl + scroll to place the dots more precisely.":
    "নিখুঁতভাবে বসাতে নিচের বাটন বা Ctrl + স্ক্রল দিয়ে জুম করুন।",
  cancel: "বাতিল করুন",
  "apply crop": "ক্রপ প্রয়োগ করুন",
  "crop preview —": "ক্রপের পূর্বরূপ —",
  "this is the exact cropped image that will be used in your pdf.":
    "আপনার PDF-এ যে ক্রপ করা ছবিটি ব্যবহার হবে, এটি সেটির হুবহু পূর্বরূপ।",
  "loading final crop…": "চূড়ান্ত ক্রপ লোড হচ্ছে…",
  "review the final crop": "চূড়ান্ত ক্রপটি যাচাই করুন",
  "check that the full nid card is visible, all four corners are included, and no important text or edge is cut off.":
    "পুরো NID কার্ডটি দেখা যাচ্ছে কি না, চারটি কোণই আছে কি না এবং গুরুত্বপূর্ণ কোনো লেখা বা প্রান্ত কেটে গেছে কি না তা যাচাই করুন।",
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
  "nid photo…": "NID ছবির প্রক্রিয়া চলছে…",
  "auto cropping front…": "সামনের ছবি স্বয়ংক্রিয়ভাবে ক্রপ করা হচ্ছে…",
  "cancel auto crop": "বাতিল করুন",
  "colour or black & white could not be applied safely, so only the crop was done.":
    "রঙ বা সাদা-কালো নিরাপদে প্রয়োগ করা যায়নি, তাই শুধু ক্রপ করা হয়েছে।",
  "the ai picture was used as it is. please check every name and number on the card.":
    "AI-এর ছবিটি যেমন আছে তেমনই ব্যবহার করা হয়েছে। কার্ডের প্রতিটি নাম ও নম্বর মিলিয়ে দেখুন।",
  "auto crop applied · click to verify":
    "স্বয়ংক্রিয় ক্রপ প্রয়োগ হয়েছে · যাচাই করতে ক্লিক করুন",
  "manual crop applied · click to verify":
    "ম্যানুয়াল ক্রপ প্রয়োগ হয়েছে · যাচাই করতে ক্লিক করুন",
  "front of nid card": "NID কার্ডের সামনের অংশ",
  "upload front side photo": "সামনের পাশের ছবি আপলোড করুন",
  "jpg · png · heic": "JPG · PNG · HEIC",
  "auto cropping back…": "পেছনের ছবি স্বয়ংক্রিয়ভাবে ক্রপ করা হচ্ছে…",
  "back of nid card": "NID কার্ডের পেছনের অংশ",
  "upload back side photo": "পেছনের পাশের ছবি আপলোড করুন",
  "both card photos added — ready to create pdf":
    "দুই পাশের কার্ডের ছবি যোগ করা হয়েছে — PDF তৈরির জন্য প্রস্তুত",
  "upload front and back photos to create pdf":
    "PDF তৈরি করতে সামনের ও পেছনের ছবি আপলোড করুন",
  reset: "রিসেট করুন",
  "creating...": "তৈরি করা হচ্ছে...",
  "create pdf": "PDF তৈরি করুন",
  print: "প্রিন্ট করুন",
  "preparing...": "প্রস্তুত হচ্ছে...",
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
  "front nid": "সামনের NID",
  crop: "ক্রপ",
  "change image": "ছবি পরিবর্তন করুন",
  "rotate 90°": "৯০° ঘোরান",
  delete: "মুছে দিন",
  "click to verify this cropped image": "ক্রপ করা ছবিটি যাচাই করতে ক্লিক করুন",
  "auto crop could not find the nid card edges. you can turn auto crop off and use manual crop instead.":
    "স্বয়ংক্রিয় ক্রপ NID কার্ডের প্রান্ত খুঁজে পায়নি। Auto crop বন্ধ করে ম্যানুয়াল Crop ব্যবহার করুন।",
  "opencv could not be loaded. check your internet connection or use manual crop.":
    "OpenCV লোড করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন অথবা ম্যানুয়াল Crop ব্যবহার করুন।",
  "auto crop was cancelled or timed out. please try again.":
    "স্বয়ংক্রিয় ক্রপ বাতিল হয়েছে বা নির্ধারিত সময় পেরিয়ে গেছে। আবার চেষ্টা করুন।",
  "front nid image is not available.": "সামনের NID ছবিটি পাওয়া যাচ্ছে না।",
  "ai needs an active subscription, and the normal auto crop could not find the card edges either. turn auto crop off and use manual crop.":
    "AI ব্যবহার করতে সক্রিয় সাবস্ক্রিপশন লাগে, আর সাধারণ অটো ক্রপও কার্ডের প্রান্ত খুঁজে পায়নি। Auto crop বন্ধ করে ম্যানুয়াল Crop ব্যবহার করুন।",
  "ai limit reached for now, and the normal auto crop could not find the card edges either. turn auto crop off and use manual crop.":
    "এই মুহূর্তে AI-এর লিমিট শেষ, আর সাধারণ অটো ক্রপও কার্ডের প্রান্ত খুঁজে পায়নি। Auto crop বন্ধ করে ম্যানুয়াল Crop ব্যবহার করুন।",
  "the ai picture did not look like a card, and the normal auto crop could not find the card edges either. turn auto crop off and use manual crop.":
    "AI-এর ছবি কার্ডের মতো আসেনি, আর সাধারণ অটো ক্রপও কার্ডের প্রান্ত খুঁজে পায়নি। Auto crop বন্ধ করে ম্যানুয়াল Crop ব্যবহার করুন।",
  "ai could not finish this time, and the normal auto crop could not find the card edges either. turn auto crop off and use manual crop.":
    "এবার AI কাজ শেষ করতে পারেনি, আর সাধারণ অটো ক্রপও কার্ডের প্রান্ত খুঁজে পায়নি। Auto crop বন্ধ করে ম্যানুয়াল Crop ব্যবহার করুন।",
  "ai may take up to a minute per photo.": "AI-তে প্রতিটি ছবিতে প্রায় ১ মিনিট লাগতে পারে।",
  "ai needs an active subscription, so the normal auto crop was used. colour or black & white was not applied.":
    "AI ব্যবহার করতে সক্রিয় সাবস্ক্রিপশন লাগে, তাই সাধারণ অটো ক্রপ করা হয়েছে। রঙ ফিরিয়ে আনা বা সাদা-কালো করা হয়নি।",
  "ai could not be used this time, so the normal auto crop was used. colour or black & white was not applied.":
    "এবার AI ব্যবহার করা যায়নি, তাই সাধারণ অটো ক্রপ করা হয়েছে। রঙ ফিরিয়ে আনা বা সাদা-কালো করা হয়নি।",
  "back nid image is not available.": "পেছনের NID ছবিটি পাওয়া যাচ্ছে না।",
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
  "crop points do not form a valid perspective shape.":
    "ক্রপের পয়েন্টগুলো বৈধ পার্সপেক্টিভ আকৃতি তৈরি করছে না।",
  "exactly four crop points are required.":
    "ক্রপের জন্য ঠিক চারটি পয়েন্ট প্রয়োজন।",
  "nid card": "NID কার্ড",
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
  "final cropped front of nid card": "NID কার্ডের সামনের চূড়ান্ত ক্রপ করা ছবি",
  "final cropped back of nid card": "NID কার্ডের পেছনের চূড়ান্ত ক্রপ করা ছবি",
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

  const finalCrop = /^final cropped (front|back) of nid card$/i.exec(
    normalized,
  );
  if (finalCrop) {
    return finalCrop[1] === "front"
      ? "NID কার্ডের সামনের চূড়ান্ত ক্রপ করা ছবি"
      : "NID কার্ডের পেছনের চূড়ান্ত ক্রপ করা ছবি";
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
  "Auto crop could not find the NID card edges. You can turn Auto crop off and use manual Crop instead.";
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
const NID_CROP_WIDTH = 856;
const NID_CROP_HEIGHT = 540;
// Largest enlargement applied to a small photo in the crop dialog.
const CROP_MAX_UPSCALE = 6;
// Extra zoom on top of "fit to screen" in the crop dialog (1 = fit).
const CROP_MIN_ZOOM = 1;
const CROP_MAX_ZOOM = 5;
const CROP_ZOOM_STEP = 1.25;
// ============================================================================
// PRINT / PDF ENGINE — shared by handlePrint and handleCreatePdf
// ============================================================================
/* -------------------------------------------------------------------------- */
/* Warm Sand + Red page styles (font + scrollbars). Injected once by the page */
/* root; portal modals carry the same `page-font` class.                      */
/* -------------------------------------------------------------------------- */
const NID_PAGE_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
.page-font.page-font, .page-font.page-font *:not(.font-mono):not(svg):not(svg *) {
  font-family: "Plus Jakarta Sans", "Hind Siliguri", "Noto Sans Bengali", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  font-optical-sizing: auto;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-rendering: optimizeLegibility;
}
.page-font h1, .page-font h2, .page-font h3, .page-font h4 { letter-spacing: -0.01em; }
.scroll { scrollbar-width: thin; scrollbar-color: var(--t-accent-light) transparent; }
.scroll::-webkit-scrollbar { width: 12px; height: 12px; }
.scroll::-webkit-scrollbar-track { background: rgba(148,163,184,0.18); border-radius: 999px; margin: 10px 0; }
.scroll::-webkit-scrollbar-thumb { background: linear-gradient(180deg,var(--t-accent-light),var(--t-accent)); border-radius: 999px; border: 3px solid var(--t-bg-3); min-height: 48px; }
.scroll::-webkit-scrollbar-thumb:hover { background: linear-gradient(180deg,#EF4444,var(--t-accent-dark)); }

/* NID Joiner: keep the complete desktop page inside one viewport. */
.nid-joiner-fit-screen {
  width: 100%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.nid-joiner-fit-screen > div { min-width: 0; }
.nid-joiner-breadcrumb { flex: 0 0 auto; min-height: 18px; line-height: 1.2; }
.nid-joiner-hero { flex: 0 0 auto; }
.nid-joiner-main { min-width: 0; }
.nid-joiner-settings { min-width: 0; min-height: 0; }
.nid-joiner-preview { min-width: 0; min-height: 0; }
.nid-preview-stage { min-width: 0; min-height: 0; }
.nid-sheet-fit-wrap { position: relative; display: block; flex: 0 0 auto; }
.nid-sheet-fit-wrap > #printable-sheet { position: absolute; top: 0; left: 0; }
.nid-joiner-status { flex: 0 0 auto; }

/* Compact settings while keeping every control available. */
.nid-joiner-settings .p-5 { padding: 0.7rem !important; }
.nid-joiner-settings .p-4 { padding: 0.55rem !important; }
.nid-joiner-settings .px-4 { padding-left: 0.6rem !important; padding-right: 0.6rem !important; }
.nid-joiner-settings .py-3 { padding-top: 0.35rem !important; padding-bottom: 0.35rem !important; }
.nid-joiner-settings .gap-4 { gap: 0.5rem !important; }
.nid-joiner-settings .gap-3 { gap: 0.4rem !important; }
.nid-joiner-settings .space-y-4 > :not([hidden]) ~ :not([hidden]) { margin-top: 0.55rem !important; }
.nid-joiner-settings .space-y-3 > :not([hidden]) ~ :not([hidden]) { margin-top: 0.4rem !important; }
.nid-joiner-settings .mt-4 { margin-top: 0.5rem !important; }
.nid-joiner-settings .mt-3 { margin-top: 0.4rem !important; }
.nid-joiner-settings .text-\\[10px\\],
.nid-joiner-settings .text-\\[11px\\] { font-size: 12px !important; }
.nid-joiner-settings button { transition-duration: 150ms; }

@media (min-width: 1200px) and (min-height: 760px) {
  .nid-joiner-fit-screen {
    width: 100% !important;
    max-width: none !important;
    margin-left: 0 !important;
    height: calc(100dvh - 80px);
    max-height: calc(100dvh - 80px);
    min-height: 0;
    overflow: hidden;
    gap: 8px;
  }
  .nid-joiner-fit-screen > div { margin-block: 0 !important; }
  .nid-joiner-breadcrumb { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 13px; }
  .nid-joiner-hero { padding: 10px 14px !important; }
  .nid-joiner-hero .w-12.h-12 { width: 2.25rem; height: 2.25rem; }
  .nid-joiner-main { flex: 1 1 0%; min-height: 0; max-height: 100%; gap: 12px !important; }

  /* The settings no longer have their own scrollbar on the desktop target. */
  .nid-joiner-settings { grid-column: span 4 / span 4; height: 100%; overflow-x: hidden; overflow-y: auto; }
  .nid-joiner-settings > * { min-height: 0; }
  .nid-settings-panel {
    display: grid !important;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-content: start;
    gap: 6px 8px !important;
    min-height: 100%;
    padding: 8px !important;
  }
  .nid-joiner-settings .nid-settings-panel.space-y-4 > :not([hidden]) ~ :not([hidden]) { margin-top: 0 !important; }
  .nid-settings-quick,
  .nid-settings-auto-crop,
  .nid-settings-watermark,
  .nid-settings-cleanup { grid-column: 1 / -1; min-width: 0; }
  .nid-settings-quick { gap: 4px; }
  .nid-settings-quick button { padding-top: 5px !important; padding-bottom: 5px !important; font-size: 12px !important; }
  .nid-settings-quick > div:first-child > span:first-child { font-size: 13px !important; }
  .nid-settings-quick > div:first-child > span:last-child { font-size: 11px !important; }
  .nid-settings-watermark { padding-top: 5px !important; margin-top: 0 !important; }
  .nid-settings-watermark label:first-child { font-size: 12px !important; }
  .nid-settings-watermark label span { font-size: 11px !important; }
  .nid-settings-watermark label { font-size: 12px !important; }
  .nid-settings-watermark input[type="text"],
  .nid-settings-watermark select { padding-top: 4px !important; padding-bottom: 4px !important; font-size: 12px !important; }
  .nid-settings-auto-crop { padding: 7px !important; }
  .nid-settings-auto-crop .mt-2 { margin-top: 4px !important; }
  .nid-settings-auto-crop .text-\\[15px\\] { font-size: 12px !important; }
  .nid-settings-auto-crop .text-\\[13px\\] { font-size: 11px !important; line-height: 1.25 !important; }
  .nid-settings-panel .nid-settings-page,
  .nid-settings-panel .nid-settings-layout,
  .nid-settings-panel .nid-settings-rotate,
  .nid-settings-panel .nid-settings-position,
  .nid-settings-panel .nid-settings-copies,
  .nid-settings-panel .nid-settings-rounded { min-width: 0; margin-top: 0 !important; }
  .nid-settings-panel .nid-settings-page > div:first-child,
  .nid-settings-panel .nid-settings-layout > div:first-child,
  .nid-settings-panel .nid-settings-rotate > div:first-child { font-size: 11px !important; }
  .nid-settings-panel .nid-settings-page button,
  .nid-settings-panel .nid-settings-layout button,
  .nid-settings-panel .nid-settings-rotate button,
  .nid-settings-panel .nid-settings-position button,
  .nid-settings-panel .nid-settings-copies button { padding-top: 4px !important; padding-bottom: 4px !important; font-size: 11px !important; }
  .nid-settings-panel .nid-settings-rounded { padding-top: 0 !important; }
  .nid-settings-rounded > div > span { font-size: 11px !important; }
  .nid-settings-rounded button { width: 36px !important; height: 20px !important; }
  .nid-settings-rounded button > div { width: 16px !important; height: 16px !important; }

  .nid-settings-cleanup { padding-top: 6px !important; border-top-width: 1px; }
  .nid-settings-cleanup > div:first-child { margin-bottom: 4px; }
  .nid-settings-cleanup > div:first-child > span { font-size: 12px !important; }
  .nid-settings-cleanup .nid-settings-presets { grid-template-columns: repeat(4, minmax(0, 1fr)) !important; gap: 4px !important; padding: 4px !important; }
  .nid-settings-cleanup .nid-settings-presets button { padding: 6px 3px !important; gap: 4px !important; min-width: 0; }
  .nid-settings-cleanup .nid-settings-presets button > span:last-child { font-size: 10px !important; overflow-wrap: anywhere; }
  .nid-settings-cleanup .nid-settings-presets svg { width: 14px; height: 14px; }
  .nid-settings-fine-tuning { padding-top: 5px !important; margin-top: 5px !important; }
  .nid-settings-fine-tuning > span { font-size: 12px !important; margin-bottom: 4px; }
  .nid-settings-cleanup .nid-settings-range-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px 10px !important; }
  .nid-joiner-settings .nid-settings-range-grid.space-y-3 > :not([hidden]) ~ :not([hidden]) { margin-top: 0 !important; }
  .nid-settings-range-grid > div { min-width: 0; }
  .nid-settings-range-grid > div > div:first-child { gap: 4px; font-size: 10px !important; line-height: 1.2; }
  .nid-settings-range-grid input[type="range"] { height: 5px; }

  .nid-joiner-preview { grid-column: span 8 / span 8; height: 100%; padding: 10px !important; overflow: hidden; }
  .nid-joiner-preview > :first-child { flex: 0 0 auto; padding-bottom: 7px !important; }
  .nid-preview-stage { flex: 1 1 0%; margin: 7px 0 !important; padding: 10px !important; overflow: hidden; align-items: center !important; }
  .nid-joiner-status { padding: 8px 10px !important; gap: 8px !important; }
  .nid-joiner-status button { padding-top: 6px !important; padding-bottom: 6px !important; }
}

@media (max-width: 1199px), (max-height: 759px) {
  .nid-joiner-settings { overflow: visible; }
  .nid-joiner-main { flex: initial; }
}
`;

type SheetOrientation = "portrait" | "landscape";
type SheetLayoutMode = "side-by-side" | "stacked";
type SheetPosition = "top" | "center" | "bottom";
type CardSide = "front" | "back";
type CardFit = "cover" | "contain";
const MM_PER_INCH = 25.4;
const PAGE_SIZE_MM = { width: 210, height: 297 } as const; // A4 portrait
// 856x540 px crop == ISO/IEC 7810 ID-1 (85.6 x 54 mm), so cards print at real size.
const CARD_SIZE_MM = {
  width: NID_CROP_WIDTH / 10,
  height: NID_CROP_HEIGHT / 10,
} as const;
const PAGE_MARGIN_MM = 15; // safe for printers' unprintable edge
const CARD_GAP_MM = 6; // front <-> back
const ROW_GAP_MM = 8; // between copies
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
}
interface SheetExportOptions {
  orientation: SheetOrientation;
  layout: SheetLayoutMode;
  position: SheetPosition;
  copies: number;
  roundedCorners: boolean;
  filter: CardFilter;
  /** "For ... only" text stamped across each card; empty = none. */
  watermark: string;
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
  },
): SheetLayout {
  const landscape = o.orientation === "landscape";
  const pageWidth = landscape ? PAGE_SIZE_MM.height : PAGE_SIZE_MM.width;
  const pageHeight = landscape ? PAGE_SIZE_MM.width : PAGE_SIZE_MM.height;
  const availW = pageWidth - PAGE_MARGIN_MM * 2;
  const availH = pageHeight - PAGE_MARGIN_MM * 2;
  const dims = (rot: number) =>
    isQuarterTurn(rot)
      ? { w: CARD_SIZE_MM.height, h: CARD_SIZE_MM.width }
      : { w: CARD_SIZE_MM.width, h: CARD_SIZE_MM.height };
  const f = dims(o.frontRotation);
  const b = dims(o.backRotation);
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
// ---- "For ... only" stamp -------------------------------------------------
// Banks, SIM shops and offices keep NID copies, so people stamp the purpose
// across the copy to stop it from being reused. The preview (SVG) and the
// export (canvas) both use the numbers below, so they look the same.
const WATERMARK_MAX_LENGTH = 48;
const WATERMARK_FONT =
  '"Hind Siliguri","Noto Sans Bengali","Noto Sans",system-ui,sans-serif';
const WATERMARK_COLOR = "color-mix(in srgb, var(--t-accent-dark) 30%, transparent)";
const WATERMARK_ANGLE_DEG = -18;
const WATERMARK_ROW_POSITIONS = [0.22, 0.5, 0.78]; // fractions of card height
let watermarkMeasureCtx: CanvasRenderingContext2D | null = null;
/** Font size (in 856 x 540 card units) that keeps the text inside the card. */
function getWatermarkFontSize(text: string): number {
  if (!watermarkMeasureCtx) {
    watermarkMeasureCtx = document.createElement("canvas").getContext("2d");
  }
  const ctx = watermarkMeasureCtx;
  if (!ctx || !text) return 40;
  ctx.font = `700 100px ${WATERMARK_FONT}`;
  const widthAt100 = ctx.measureText(text).width || 1;
  return Math.max(
    14,
    Math.min(
      (NID_CROP_WIDTH * 0.8 * 100) / widthAt100,
      NID_CROP_HEIGHT * 0.13,
    ),
  );
}
async function ensureWatermarkFont(text: string) {
  try {
    await document.fonts?.load(`700 40px ${WATERMARK_FONT}`, text);
  } catch {
    // The stamp still works with a fallback font.
  }
}
function drawWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  text: string,
) {
  const k = width / NID_CROP_WIDTH;
  ctx.save();
  ctx.font = `700 ${getWatermarkFontSize(text) * k}px ${WATERMARK_FONT}`;
  ctx.fillStyle = WATERMARK_COLOR;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const row of WATERMARK_ROW_POSITIONS) {
    ctx.save();
    ctx.translate(width / 2, height * row);
    ctx.rotate((WATERMARK_ANGLE_DEG * Math.PI) / 180);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}
/** Live preview of the stamp; sits on top of one card photo. */
function WatermarkOverlay({ text }: { text: string }) {
  const [, setFontReady] = useState(0);
  useEffect(() => {
    let alive = true;
    void ensureWatermarkFont(text).then(() => {
      if (alive) setFontReady((n) => n + 1);
    });
    return () => {
      alive = false;
    };
  }, [text]);
  const fontSize = getWatermarkFontSize(text);
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${NID_CROP_WIDTH} ${NID_CROP_HEIGHT}`}
      preserveAspectRatio="none"
      className="absolute inset-0 z-[5] w-full h-full pointer-events-none"
    >
      {WATERMARK_ROW_POSITIONS.map((row) => (
        <text
          key={row}
          transform={`translate(${NID_CROP_WIDTH / 2} ${NID_CROP_HEIGHT * row}) rotate(${WATERMARK_ANGLE_DEG})`}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={fontSize}
          fontWeight={700}
          fontFamily={WATERMARK_FONT}
          fill={WATERMARK_COLOR}
        >
          {text}
        </text>
      ))}
    </svg>
  );
}
/** Renders ONE card at print resolution: fit -> filter -> stamp -> rounded corners -> border -> rotation. */
async function renderCardCanvas(
  input: CardInput,
  filter: CardFilter,
  rounded: boolean,
  watermark: string,
): Promise<HTMLCanvasElement> {
  const img = await loadImageFromFile(input.file);
  const pxPerMm = EXPORT_DPI / MM_PER_INCH;
  const w = Math.round(CARD_SIZE_MM.width * pxPerMm);
  const h = Math.round(CARD_SIZE_MM.height * pxPerMm);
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
  // Stamp after the filter, so black-and-white mode does not wash it out.
  if (watermark) drawWatermark(base.ctx, w, h, watermark);
  // 3) rounded clip + border on a white card.
  // The real corners are measured from the picture (radius per corner + any stray margin),
  // so the cut follows the card's own corners; no corner found -> standard 3.2 mm radius.
  const geometry: CardGeometry = rounded
    ? measureCardGeometry(img, input.fit)
    : DEFAULT_GEOMETRY;
  const sc = w / NID_CROP_WIDTH; // frame px -> export px
  const borderPx = Math.max(1, Math.round(CARD_BORDER_MM * pxPerMm));
  const card = createWhiteCanvas(w, h);
  if (rounded) {
    card.ctx.save();
    cardClipPath(card.ctx, geometry, sc);
    card.ctx.clip();
    card.ctx.drawImage(base.canvas, 0, 0);
    card.ctx.restore();
    card.ctx.lineWidth = borderPx;
    card.ctx.strokeStyle = CARD_BORDER_COLOR;
    const half = borderPx / 2;
    cardClipPath(
      card.ctx,
      {
        ...geometry,
        left: geometry.left + half / sc,
        top: geometry.top + half / sc,
        right: geometry.right + half / sc,
        bottom: geometry.bottom + half / sc,
        radii: geometry.radii.map((r) => Math.max(0, r - half / sc)) as CardGeometry["radii"],
      },
      sc,
    );
    card.ctx.stroke();
  } else {
    card.ctx.drawImage(base.canvas, 0, 0);
    card.ctx.lineWidth = borderPx;
    card.ctx.strokeStyle = CARD_BORDER_COLOR;
    card.ctx.strokeRect(borderPx / 2, borderPx / 2, w - borderPx, h - borderPx);
  }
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
  if (o.watermark) await ensureWatermarkFont(o.watermark);
  const [front, back] = await Promise.all([
    o.front
      ? renderCardCanvas(o.front, o.filter, o.roundedCorners, o.watermark)
      : null,
    o.back
      ? renderCardCanvas(o.back, o.filter, o.roundedCorners, o.watermark)
      : null,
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
  });
  const cards = await renderCards(o);
  const pdf = new jsPDF({
    orientation: o.orientation,
    unit: "mm",
    format: "a4",
    compress: true,
  });
  pdf.setProperties({ title: "NID Card" });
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
              `<img class="card" alt="" src="${blobUrls[placement.side]}" style="left:${mm(placement.x)};top:${mm(placement.y)};width:${mm(placement.width)};height:${mm(placement.height)}">`,
          )
          .join("")}${buildPrintBrandMarkup(brand)}</section>`,
    )
    .join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>NID Card</title>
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
        canvas.width = NID_CROP_WIDTH;
        canvas.height = NID_CROP_HEIGHT;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          throw new Error("Could not prepare the auto-cropped image.");
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        // The NID card frame is fixed to CR80 (85.6 × 54 mm).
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
 * Puts four detected corners in top-left, top-right, bottom-right,
 * bottom-left order. The NID frame is landscape (CR80), so if the card is
 * lying upright in the photo the order is turned by 90 degrees (clockwise) to
 * get a landscape result instead of a stretched one.
 */
function orderCardCorners(points: CropPoint[]): CropPoint[] {
  const bySum = [...points].sort((a, b) => a.x + a.y - (b.x + b.y));
  const byDiff = [...points].sort((a, b) => a.x - a.y - (b.x - b.y));
  const tl = bySum[0];
  const br = bySum[bySum.length - 1];
  const bl = byDiff[0];
  const tr = byDiff[byDiff.length - 1];
  const width =
    (Math.hypot(tr.x - tl.x, tr.y - tl.y) +
      Math.hypot(br.x - bl.x, br.y - bl.y)) /
    2;
  const height =
    (Math.hypot(bl.x - tl.x, bl.y - tl.y) +
      Math.hypot(br.x - tr.x, br.y - tr.y)) /
    2;
  return width >= height ? [tl, tr, br, bl] : [bl, tl, tr, br];
}
/** Average colour of the picture border, used to pad a photo whose card touches the edge. */
function borderColour(canvas: HTMLCanvasElement): string {
  const probe = document.createElement("canvas");
  probe.width = 1;
  probe.height = 1;
  const pctx = probe.getContext("2d", { willReadFrequently: true });
  if (!pctx) return "#808080";
  const strip = Math.max(1, Math.round(Math.min(canvas.width, canvas.height) * 0.02));
  const strips: Array<[number, number, number, number]> = [
    [0, 0, canvas.width, strip],
    [0, canvas.height - strip, canvas.width, strip],
    [0, 0, strip, canvas.height],
    [canvas.width - strip, 0, strip, canvas.height],
  ];
  let r = 0;
  let g = 0;
  let b = 0;
  for (const [sx, sy, sw, sh] of strips) {
    pctx.clearRect(0, 0, 1, 1);
    pctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, 1, 1);
    const d = pctx.getImageData(0, 0, 1, 1).data;
    r += d[0];
    g += d[1];
    b += d[2];
  }
  return `rgb(${Math.round(r / 4)},${Math.round(g / 4)},${Math.round(b / 4)})`;
}
/**
 * Auto crop, 100% client-side: finds the card corners with OpenCV.js
 * (documentCorners.ts) and straightens the card to the fixed NID frame.
 * Returns the cropped PNG, like the old backend call did.
 * If the card edges are not found, one more try is made on a copy with a margin
 * around it (helps when the card touches the edge of the photo, common for the back side).
 */
async function autoCropCanvas(
  canvas: HTMLCanvasElement,
  signal?: AbortSignal,
  minCoverage = 0,
): Promise<Blob> {
  await waitForOpenCv(signal);
  if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
  // Let the processing indicator paint before the heavy work starts.
  await new Promise((resolve) => setTimeout(resolve, 0));
  const cv = getOpenCv();
  let points: CropPoint[] | null = null;
  const detected = detectDocumentCornersCv(cv, canvas);
  if (detected) {
    points = detected.map((point: { x: number; y: number }) => ({
      x: point.x * canvas.width,
      y: point.y * canvas.height,
    }));
  } else {
    const pad = Math.round(Math.max(canvas.width, canvas.height) * 0.08);
    const padded = document.createElement("canvas");
    padded.width = canvas.width + pad * 2;
    padded.height = canvas.height + pad * 2;
    const pctx = padded.getContext("2d");
    if (pctx) {
      pctx.fillStyle = borderColour(canvas);
      pctx.fillRect(0, 0, padded.width, padded.height);
      pctx.drawImage(canvas, pad, pad);
      const retry = detectDocumentCornersCv(cv, padded);
      if (retry) {
        points = retry.map((point: { x: number; y: number }) => ({
          x: Math.min(canvas.width, Math.max(0, point.x * padded.width - pad)),
          y: Math.min(canvas.height, Math.max(0, point.y * padded.height - pad)),
        }));
      }
    }
  }
  const quadArea = (q: CropPoint[]) => {
    let twiceArea = 0;
    for (let i = 0; i < q.length; i++) {
      const p1 = q[i];
      const p2 = q[(i + 1) % q.length];
      twiceArea += p1.x * p2.y - p2.x * p1.y;
    }
    return Math.abs(twiceArea) / 2;
  };
  // 1) The outline OpenCV found. When the picture was already cut down to one card (the
  //    "both sides on one page" case) the real card fills almost all of it, so a much smaller
  //    outline is a part of the card (for example the dark barcode block on the back side)
  //    and is not used.
  let openCvCorners: CropPoint[] | null = null;
  if (points) {
    const ordered = orderCardCorners(points);
    const coverage = quadArea(ordered) / (canvas.width * canvas.height);
    if (!(minCoverage > 0 && coverage < minCoverage)) openCvCorners = ordered;
  }
  // 2) A card on a clean white page (scan, screenshot, photo on white paper) is light too, so
  //    OpenCV often misses it or picks only a part of it. Here the card is "everything that is
  //    not page colour", which is exact to about a pixel.
  let pageCorners: CropPoint[] | null = null;
  try {
    const found = findCardOnLightPage(canvas);
    if (found) pageCorners = orderCardCorners(found);
  } catch (pageError) {
    console.warn("White page card search skipped:", pageError);
  }
  let corners: CropPoint[];
  let finalCorners: CropPoint[];
  if (
    pageCorners &&
    (!openCvCorners || quadArea(openCvCorners) < quadArea(pageCorners) * 0.7)
  ) {
    corners = pageCorners;
    finalCorners = insetCorners(pageCorners);
  } else if (openCvCorners) {
    // OpenCV's outline is only rough (a few pixels in or out). Find the real card edges and
    // use exact corners; if that is not possible the rough corners are used as before.
    corners = openCvCorners;
    finalCorners = corners;
    try {
      finalCorners = refineCardCorners(canvas, corners);
    } catch (refineError) {
      console.warn("Card edge refinement skipped:", refineError);
    }
  } else {
    throw new Error(AUTO_CROP_ERROR);
  }
  try {
    return await warpPerspective(canvas, finalCorners);
  } catch {
    try {
      return await warpPerspective(canvas, corners);
    } catch {
      throw new Error(AUTO_CROP_ERROR);
    }
  }
}
/**
 * Cuts the card out of the person's OWN photo with OpenCV (no AI, so not one letter can
 * change). Waits for OpenCV only a short time; returns null when the card edges are not found.
 */
async function ownCardCrop(
  canvas: HTMLCanvasElement,
  signal?: AbortSignal,
  minCoverage = 0,
): Promise<Blob | null> {
  const local = new AbortController();
  const onAbort = () => local.abort();
  signal?.addEventListener("abort", onAbort);
  const timer = window.setTimeout(() => local.abort(), 20000);
  try {
    return await autoCropCanvas(canvas, local.signal, minCoverage);
  } catch (error) {
    if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
    console.warn("Own-photo card crop was not possible:", error);
    return null;
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}
/**
 * Auto crop for ONE card side. The card is cut from the person's own pixels (OpenCV, in the
 * browser, no AI), so the text on the card can never change. Colour clean-up, if wanted, is
 * done by hand with the Cleanup style below.
 */
async function autoCropSmart(
  canvas: HTMLCanvasElement,
  signal?: AbortSignal,
  // true = `canvas` is already one card cut out of a two-card page (see nidSplit.ts).
  alreadyCutToCard = false,
): Promise<{ blob: Blob; notice: string }> {
  let own = await ownCardCrop(canvas, signal, alreadyCutToCard ? 0.75 : 0);
  if (!own && alreadyCutToCard) {
    // The card is already cut out of the person's own page, so if OpenCV cannot improve on
    // it (or picks only a part such as the barcode), the cut piece itself is the crop.
    own = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((value) => resolve(value), "image/png"),
    );
  }
  if (!own) throw new Error(AUTO_CROP_ERROR);
  return { blob: own, notice: "" };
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
  outWidth = 856,
  outHeight = 540,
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
const CROP_MAX_POINTS = 40;
/** Convex hull (Andrew's monotone chain); collinear points are dropped. */
function convexHull(input: CropPoint[]): CropPoint[] {
  const pts = [...input].sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length < 3) return pts;
  const cross = (o: CropPoint, a: CropPoint, b: CropPoint) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: CropPoint[] = [];
  for (const p of pts) {
    while (
      lower.length >= 2 &&
      cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0
    ) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: CropPoint[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (
      upper.length >= 2 &&
      cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0
    ) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}
/**
 * Turns any traced outline (4 or more dots, e.g. dots along a rounded card
 * corner) into the four sharp card corners: the outline's convex hull is
 * reduced to 4 sides by repeatedly dropping the shortest-cost side and
 * extending its neighbours until they meet. Exactly 4 dots are used as they are.
 */
function fitQuadFromPolygon(points: CropPoint[]): CropPoint[] {
  if (points.length <= 4) return points;
  let hull = convexHull(points);
  if (hull.length < 4) return points.slice(0, 4);
  while (hull.length > 4) {
    const n = hull.length;
    let best = -1;
    let bestCost = Infinity;
    let bestPoint: CropPoint | null = null;
    for (let i = 0; i < n; i++) {
      const a = hull[(i - 1 + n) % n];
      const b = hull[i];
      const c = hull[(i + 1) % n];
      const d = hull[(i + 2) % n];
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const cdx = d.x - c.x;
      const cdy = d.y - c.y;
      const den = abx * cdy - aby * cdx;
      if (Math.abs(den) < 1e-9) continue;
      const acx = c.x - a.x;
      const acy = c.y - a.y;
      const t = (acx * cdy - acy * cdx) / den;
      const u = (acx * aby - acy * abx) / den;
      // The meeting point must lie beyond b and before c (outside the hull).
      if (!(t > 1 && u < 0)) continue;
      const p = { x: a.x + abx * t, y: a.y + aby * t };
      const cost =
        Math.abs((c.x - b.x) * (p.y - b.y) - (c.y - b.y) * (p.x - b.x)) / 2;
      if (cost < bestCost) {
        bestCost = cost;
        best = i;
        bestPoint = p;
      }
    }
    if (best === -1 || !bestPoint) {
      // Sides do not meet outside: drop the vertex with the smallest triangle.
      let drop = 0;
      let smallest = Infinity;
      for (let i = 0; i < n; i++) {
        const a = hull[(i - 1 + n) % n];
        const b = hull[i];
        const c = hull[(i + 1) % n];
        const area =
          Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2;
        if (area < smallest) {
          smallest = area;
          drop = i;
        }
      }
      hull = hull.filter((_, k) => k !== drop);
      continue;
    }
    const next: CropPoint[] = [];
    for (let k = 0; k < n; k++) {
      if (k === best) next.push(bestPoint);
      else if (k === (best + 1) % n) continue;
      else next.push(hull[k]);
    }
    hull = next;
  }
  return hull;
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
  // The corners are placed one by one with a click (like the polygon tool in
  // Photoshop): 0 to 4 points. Once all four are placed they can still be
  // dragged or nudged with the arrow keys.
  const [points, setPoints] = useState<CropPoint[]>([]);
  // Where the pointer is right now while the next corner is being placed
  // (drives the zoom loupe, the crosshair and the rubber-band line).
  const [aimPoint, setAimPoint] = useState<CropPoint | null>(null);
  const aimPointerIdRef = useRef<number | null>(null);
  // "closed" = the person finished the outline (Done button, Enter, or a click
  // on dot 1). Until then more dots can be added, up to CROP_MAX_POINTS.
  const [closed, setClosed] = useState(false);
  const isPlacing = !closed && points.length < CROP_MAX_POINTS;
  const canFinish = !closed && points.length >= 4;
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [dispSize, setDispSize] = useState({ width: 0, height: 0 });
  const [cropError, setCropError] = useState<string | null>(null);
  const [focusIdx, setFocusIdx] = useState<number | null>(null);
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [stageBox, setStageBox] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  // Where the pointer was (as a fraction of the photo) when a zoom started, so
  // the same spot stays under the pointer after the photo is resized.
  const zoomAnchorRef = useRef<{
    fx: number;
    fy: number;
    clientX: number;
    clientY: number;
  } | null>(null);
  // Distance between the grabbed spot and the dot centre, so a dot does not
  // jump to the pointer when it is picked up slightly off-centre.
  const dragOffsetRef = useRef({ x: 0, y: 0 });
  const imageUrl = useObjectUrl(file);
  // Size the photo to fill the stage, also enlarging small photos (CSS
  // max-width/height alone never scales an image up), so the card edges are
  // easy to see while placing the four dots.
  const fitSize = useMemo(() => {
    const { width: nw, height: nh } = naturalSize;
    const { width: sw, height: sh } = stageBox;
    if (nw <= 0 || nh <= 0 || sw <= 0 || sh <= 0) return null;
    const scale =
      Math.min(sw / nw, sh / nh, CROP_MAX_UPSCALE) * zoom;
    return { width: Math.floor(nw * scale), height: Math.floor(nh * scale) };
  }, [naturalSize, stageBox, zoom]);
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      const cs = window.getComputedStyle(stage);
      const padX =
        (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      const padY =
        (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
      setStageBox({
        // offsetWidth/Height include scrollbars, so the "fit" size stays the
        // same when zooming makes scrollbars appear.
        width: Math.max(0, stage.offsetWidth - padX - 2),
        height: Math.max(0, stage.offsetHeight - padY - 2),
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);
  // Live feedback: tells the user at once if the four dots form a bad shape,
  // instead of waiting until they press "Apply crop".
  // The four sharp corners that will really be cropped (display pixels); with
  // more than 4 dots they are worked out from the traced outline.
  const fittedQuad = useMemo(
    () =>
      points.length >= 4
        ? fitQuadFromPolygon(
            points.map((p) => ({
              x: p.x * dispSize.width,
              y: p.y * dispSize.height,
            })),
          )
        : [],
    [points, dispSize.width, dispSize.height],
  );
  const liveCropIssue = useMemo<string | null>(() => {
    if (dispSize.width <= 0 || dispSize.height <= 0) return null;
    if (!closed || fittedQuad.length < 4) return null;
    try {
      validateCropPoints(fittedQuad, dispSize.width, dispSize.height);
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : "Invalid crop area.";
    }
  }, [closed, fittedQuad, dispSize.width, dispSize.height]);
  useEffect(() => {
    setIsImageLoading(true);
    setImageError(null);
    setCropError(null);
    setActiveIdx(null);
    setZoom(1);
    activePointerIdRef.current = null;
    aimPointerIdRef.current = null;
    setAimPoint(null);
    setPoints([]);
    setClosed(false);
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
      setNaturalSize({
        width: image.naturalWidth,
        height: image.naturalHeight,
      });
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
  // Changes the zoom and keeps the given screen point (default: the middle of
  // the visible area) fixed on the photo.
  const zoomBy = useCallback(
    (factor: number, at?: { clientX: number; clientY: number }) => {
      const image = imgRef.current;
      const stage = stageRef.current;
      if (!image || !stage) return;
      const rect = image.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const stageRect = stage.getBoundingClientRect();
      const clientX = at?.clientX ?? stageRect.left + stageRect.width / 2;
      const clientY = at?.clientY ?? stageRect.top + stageRect.height / 2;
      zoomAnchorRef.current = {
        fx: (clientX - rect.left) / rect.width,
        fy: (clientY - rect.top) / rect.height,
        clientX,
        clientY,
      };
      setZoom((current) =>
        Math.min(CROP_MAX_ZOOM, Math.max(CROP_MIN_ZOOM, current * factor)),
      );
    },
    [],
  );
  // After the photo is resized, scroll so the anchored spot is back under the
  // pointer, and refresh the overlay size right away (no one-frame lag).
  useLayoutEffect(() => {
    const anchor = zoomAnchorRef.current;
    const image = imgRef.current;
    const stage = stageRef.current;
    zoomAnchorRef.current = null;
    if (!anchor || !image || !stage) return;
    const rect = image.getBoundingClientRect();
    stage.scrollLeft += rect.left + anchor.fx * rect.width - anchor.clientX;
    stage.scrollTop += rect.top + anchor.fy * rect.height - anchor.clientY;
    updateDisplaySize();
  }, [zoom, updateDisplaySize]);
  // Ctrl + scroll (or a trackpad pinch) zooms. This needs a non-passive
  // listener, because React's onWheel cannot call preventDefault.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const handleWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      zoomBy(event.deltaY < 0 ? CROP_ZOOM_STEP : 1 / CROP_ZOOM_STEP, {
        clientX: event.clientX,
        clientY: event.clientY,
      });
    };
    stage.addEventListener("wheel", handleWheel, { passive: false });
    return () => stage.removeEventListener("wheel", handleWheel);
  }, [zoomBy]);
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
      const pointer = getPointFromClientPosition(clientX, clientY);
      const offset = dragOffsetRef.current;
      const nextPoint = {
        x: Math.max(0, Math.min(1, pointer.x + offset.x)),
        y: Math.max(0, Math.min(1, pointer.y + offset.y)),
      };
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
    // Clicking dot 1 again closes the outline (like the polygon tool in Photoshop).
    if (idx === 0 && canFinish) {
      handleFinishShape();
      return;
    }
    activePointerIdRef.current = e.pointerId;
    const grabbed = getPointFromClientPosition(e.clientX, e.clientY);
    dragOffsetRef.current = {
      x: points[idx].x - grabbed.x,
      y: points[idx].y - grabbed.y,
    };
    setActiveIdx(idx);
    // preventDefault() blocks the normal focus, so focus the dot by hand;
    // this lets the arrow keys nudge it right after a click.
    try {
      (e.currentTarget as unknown as HTMLElement).focus({ preventScroll: true });
    } catch {
      // Focus is optional.
    }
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
  // Placing the next corner. Mouse: move shows the loupe, a click drops the
  // dot. Touch: press and slide to aim (the loupe shows above the finger),
  // lift to drop the dot.
  // Mouse: a plain click places the dot, but pressing and DRAGGING moves the
  // photo (pan), so any corner can be reached when zoomed in.
  const panRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
    moved: boolean;
  } | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const handleStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (isProcessing || isImageLoading || imageError) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (dispSize.width <= 0) return;
    const stage = stageRef.current;
    if (!stage) return;
    e.preventDefault();
    if (isPlacing) {
      aimPointerIdRef.current = e.pointerId;
      setAimPoint(getPointFromClientPosition(e.clientX, e.clientY));
      setCropError(null);
    }
    if (e.pointerType === "mouse") {
      panRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        scrollLeft: stage.scrollLeft,
        scrollTop: stage.scrollTop,
        moved: false,
      };
    } else if (!isPlacing) {
      return;
    }
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      // Pointer capture is optional.
    }
  };
  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (isProcessing) return;
    if (activeIdx !== null) {
      if (activePointerIdRef.current !== e.pointerId) return;
      e.preventDefault();
      updatePoint(activeIdx, e.clientX, e.clientY);
      return;
    }
    const pan = panRef.current;
    if (pan && pan.pointerId === e.pointerId) {
      const dx = e.clientX - pan.startX;
      const dy = e.clientY - pan.startY;
      if (!pan.moved && Math.hypot(dx, dy) > 6) {
        pan.moved = true;
        setIsPanning(true);
        setAimPoint(null);
      }
      if (pan.moved) {
        const stage = stageRef.current;
        if (stage) {
          stage.scrollLeft = pan.scrollLeft - dx;
          stage.scrollTop = pan.scrollTop - dy;
        }
        return;
      }
    }
    if (!isPlacing || isImageLoading || imageError) return;
    const aiming = aimPointerIdRef.current === e.pointerId;
    if (e.pointerType === "mouse" || aiming) {
      setAimPoint(getPointFromClientPosition(e.clientX, e.clientY));
    }
  };
  const placeNextPoint = (clientX: number, clientY: number) => {
    const next = getPointFromClientPosition(clientX, clientY);
    setPoints((prev) =>
      prev.length >= CROP_MAX_POINTS ? prev : [...prev, next],
    );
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
    dragOffsetRef.current = { x: 0, y: 0 };
    setActiveIdx(null);
  }, []);
  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const pan = panRef.current;
    if (pan && pan.pointerId === e.pointerId) {
      panRef.current = null;
      setIsPanning(false);
      try {
        stageRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore.
      }
      if (aimPointerIdRef.current === e.pointerId) {
        aimPointerIdRef.current = null;
        if (pan.moved) {
          // It was a drag (moving the photo), not a click: no dot.
          setAimPoint(getPointFromClientPosition(e.clientX, e.clientY));
        } else if (isPlacing && !isProcessing) {
          placeNextPoint(e.clientX, e.clientY);
        }
      }
      return;
    }
    if (aimPointerIdRef.current === e.pointerId) {
      aimPointerIdRef.current = null;
      try {
        stageRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore.
      }
      if (isPlacing && !isProcessing) placeNextPoint(e.clientX, e.clientY);
      if (e.pointerType !== "mouse") setAimPoint(null);
      return;
    }
    if (
      activePointerIdRef.current !== null &&
      e.pointerId !== activePointerIdRef.current
    ) {
      return;
    }
    releasePointer();
  };
  const handlePointerCancel = () => {
    panRef.current = null;
    setIsPanning(false);
    aimPointerIdRef.current = null;
    setAimPoint(null);
    releasePointer();
  };
  const handleResetPoints = () => {
    if (isProcessing) return;
    setPoints([]);
    setClosed(false);
    setAimPoint(null);
    setCropError(null);
  };
  const handleUndoPoint = useCallback(() => {
    if (isProcessing) return;
    setPoints((prev) => prev.slice(0, -1));
    setClosed(false);
    setCropError(null);
  }, [isProcessing]);
  const handleFinishShape = useCallback(() => {
    if (isProcessing) return;
    setClosed(true);
    setAimPoint(null);
    setCropError(null);
  }, [isProcessing]);
  // Backspace / Ctrl+Z removes the last dot; Enter finishes the outline.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Enter" && canFinish) {
        event.preventDefault();
        handleFinishShape();
        return;
      }
      const isUndo =
        event.key === "Backspace" ||
        ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z");
      if (!isUndo) return;
      event.preventDefault();
      handleUndoPoint();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleUndoPoint, handleFinishShape, canFinish]);
  const handleHandleKeyDown = (
    idx: number,
    e: ReactKeyboardEvent<SVGCircleElement>,
  ) => {
    if (isProcessing || isImageLoading || imageError) return;
    if (dispSize.width <= 0 || dispSize.height <= 0) return;
    const step = e.shiftKey ? 10 : 1;
    let dx = 0;
    let dy = 0;
    if (e.key === "ArrowLeft") dx = -step;
    else if (e.key === "ArrowRight") dx = step;
    else if (e.key === "ArrowUp") dy = -step;
    else if (e.key === "ArrowDown") dy = step;
    else return;
    e.preventDefault();
    setCropError(null);
    setPoints((prev) => {
      const next = [...prev];
      next[idx] = {
        x: Math.max(0, Math.min(1, prev[idx].x + dx / dispSize.width)),
        y: Math.max(0, Math.min(1, prev[idx].y + dy / dispSize.height)),
      };
      return next;
    });
  };
  const handleApplyCrop = async () => {
    const image = imgRef.current;
    if (
      !image ||
      !image.naturalWidth ||
      !image.naturalHeight ||
      isProcessing ||
      points.length < 4
    ) {
      return;
    }
    setIsProcessing(true);
    setCropError(null);
    setClosed(true);
    // The dots may be placed in any order or direction (and be more than 4,
    // e.g. along a rounded corner). Work out the four sharp corners, then put
    // them in top-left, top-right, bottom-right, bottom-left order so the card
    // never comes out mirrored or turned.
    const actualCorners = orderCardCorners(
      fitQuadFromPolygon(
        points.map((point) => ({
          x: point.x * image.naturalWidth,
          y: point.y * image.naturalHeight,
        })),
      ),
    );
    try {
      const blob = await warpPerspective(
        image,
        actualCorners,
        NID_CROP_WIDTH,
        NID_CROP_HEIGHT,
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
    <div className="fixed inset-0 z-[9998] w-screen h-[100dvh] min-h-[100svh] bg-gradient-to-b from-[color:var(--t-bg)] to-[color:var(--t-bg-2)] flex flex-col font-sans page-font select-none overflow-hidden">
      <div className="bg-[color:var(--t-card)] border-b border-[color:var(--t-line)] px-4 sm:px-6 py-3 flex items-center justify-between shadow-sm shrink-0">
        <div className="min-w-0 pr-3">
          <div className="flex items-center gap-2">
            <Crop size={16} className="text-[color:var(--t-accent)] shrink-0" />
            <h2 className="text-[17px] font-bold text-[color:var(--t-ink)] truncate">
              <NidT>{"Crop \u2014 "}</NidT>
              {sideTitle}
            </h2>
          </div>
          <p className="text-[13px] text-[color:var(--t-ink-3)] font-medium ml-6 truncate">
            {file.name}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          disabled={isProcessing}
          className="p-1.5 text-[color:var(--t-muted)] hover:text-[color:var(--t-ink)] bg-[color:var(--t-card-2)] hover:bg-[color:var(--t-hover)] rounded-lg border border-[color:var(--t-line)] transition-colors cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 disabled:opacity-70 disabled:cursor-not-allowed shrink-0"
          aria-label={t("Close manual crop")}
        >
          <X size={16} />
        </button>
      </div>

      <div className="px-4 sm:px-6 py-2.5 bg-[color:var(--t-card-2)]/50 text-[color:var(--t-ink-3)] font-medium border-b border-[color:var(--t-line)] shrink-0">
        <p className="text-[14px] font-semibold text-[color:var(--t-ink)]">
          <NidT>
            {
              "Click around the card edge, one dot after another (at least 4, as many as you like, e.g. a few dots along each rounded corner). Press Done or click dot 1 to finish. The four sharp corners are found automatically and the area is straightened to a CR80-sized rectangle."
            }
          </NidT>
        </p>
        <p className="mt-0.5 text-[12.5px]">
          <NidT>
            {
              "Tip: a zoom circle follows your pointer so you can hit each corner exactly. To move the photo, press and drag it. Drag a placed dot to adjust it. Backspace removes the last dot."
            }
          </NidT>{" "}
          <span className="[@media(pointer:coarse)]:hidden">
            <NidT>
              {
                "Zoom with the buttons below or Ctrl + scroll to place the dots more precisely."
              }
            </NidT>
          </span>
        </p>
      </div>

      {(activeIdx !== null || (isPlacing && aimPoint)) &&
        dispSize.width > 0 &&
        imageUrl && (() => {
        const LOUPE = 170;
        const ZOOM = 4;
        const p = (activeIdx !== null ? points[activeIdx] : aimPoint) as CropPoint;
        const onRight = p.x < 0.5;
        return (
          <div
            aria-hidden="true"
            className={`pointer-events-none fixed top-[130px] z-[9999] overflow-hidden rounded-full border-4 border-white bg-white shadow-2xl ring-2 ring-[#2563EB] ${onRight ? "right-4" : "left-4"}`}
            style={{
              width: LOUPE,
              height: LOUPE,
              backgroundImage: `url("${imageUrl}")`,
              backgroundRepeat: "no-repeat",
              backgroundSize: `${dispSize.width * ZOOM}px ${dispSize.height * ZOOM}px`,
              backgroundPosition: `${LOUPE / 2 - p.x * dispSize.width * ZOOM}px ${LOUPE / 2 - p.y * dispSize.height * ZOOM}px`,
            }}
          >
            <span className="absolute left-0 right-0 top-1/2 h-px -translate-y-1/2 bg-[#2563EB]/80" />
            <span className="absolute bottom-0 top-0 left-1/2 w-px -translate-x-1/2 bg-[#2563EB]/80" />
          </div>
        );
      })()}

      <div
        ref={stageRef}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={(e) => {
          // Pointer capture keeps an active drag alive even after leaving the stage.
          if (aimPointerIdRef.current === null && e.pointerType === "mouse") {
            setAimPoint(null);
          }
        }}
        className={`flex-1 min-h-0 w-full flex p-3 sm:p-4 relative overflow-auto scroll touch-none ${isPanning ? "cursor-grabbing" : isPlacing ? "cursor-crosshair" : "cursor-grab"}`}
      >
        <div className="relative m-auto shrink-0 shadow-lg rounded-sm bg-white touch-none">
          {imageUrl && (
            <img
              ref={imgRef}
              src={imageUrl}
              alt={t("Crop target")}
              draggable={false}
              onLoad={updateDisplaySize}
              style={
                fitSize
                  ? { width: fitSize.width, height: fitSize.height }
                  : undefined
              }
              className="max-w-none max-h-none block pointer-events-none select-none"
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
              {closed && pPx.length >= 4 ? (
                <>
                  {/* Darken everything outside the selection so it stands out. */}
                  <path
                    d={`M0,0H${dispSize.width}V${dispSize.height}H0Z M${pPx
                      .map((point) => `${point.x},${point.y}`)
                      .join(" L")}Z`}
                    fill="rgba(15, 23, 42, 0.38)"
                    fillRule="evenodd"
                    pointerEvents="none"
                  />
                  <polygon
                    points={pPx.map((point) => `${point.x},${point.y}`).join(" ")}
                    fill={
                      liveCropIssue
                        ? "color-mix(in srgb, var(--t-accent) 10%, transparent)"
                        : "rgba(59, 130, 246, 0.04)"
                    }
                    stroke={liveCropIssue ? "#DC2626" : "#0088ff"}
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                    pointerEvents="none"
                  />
                  {/* With more than 4 dots, show the 4 sharp corners that are really cropped. */}
                  {pPx.length > 4 && fittedQuad.length === 4 && (
                    <polygon
                      points={fittedQuad.map((p) => `${p.x},${p.y}`).join(" ")}
                      fill="none"
                      stroke="#10B981"
                      strokeWidth="1.5"
                      strokeDasharray="6 4"
                      vectorEffect="non-scaling-stroke"
                      pointerEvents="none"
                    />
                  )}
                </>
              ) : (
                <>
                  {/* Corners so far, joined in click order, plus a rubber-band
                      line to the pointer (and back to dot 1 for the last one). */}
                  {pPx.length > 0 && (
                    <polyline
                      points={[
                        ...pPx,
                        ...(aimPoint
                          ? [
                              {
                                x: aimPoint.x * dispSize.width,
                                y: aimPoint.y * dispSize.height,
                              },
                            ]
                          : []),
                      ]
                        .map((point) => `${point.x},${point.y}`)
                        .join(" ")}
                      fill="none"
                      stroke="#0088ff"
                      strokeWidth="2"
                      strokeDasharray={aimPoint ? "6 4" : undefined}
                      vectorEffect="non-scaling-stroke"
                      pointerEvents="none"
                    />
                  )}
                  {fittedQuad.length === 4 && (
                    <polygon
                      points={fittedQuad.map((p) => `${p.x},${p.y}`).join(" ")}
                      fill="rgba(16, 185, 129, 0.08)"
                      stroke="#10B981"
                      strokeWidth="1.5"
                      strokeDasharray="6 4"
                      vectorEffect="non-scaling-stroke"
                      pointerEvents="none"
                    />
                  )}
                  {pPx.length >= 2 && aimPoint && (
                    <line
                      x1={aimPoint.x * dispSize.width}
                      y1={aimPoint.y * dispSize.height}
                      x2={pPx[0].x}
                      y2={pPx[0].y}
                      stroke="#0088ff"
                      strokeWidth="1.5"
                      strokeDasharray="3 5"
                      vectorEffect="non-scaling-stroke"
                      pointerEvents="none"
                    />
                  )}
                  {aimPoint && (
                    <g pointerEvents="none">
                      <circle
                        cx={aimPoint.x * dispSize.width}
                        cy={aimPoint.y * dispSize.height}
                        r="9"
                        fill="rgba(37, 99, 235, 0.12)"
                        stroke="#2563EB"
                        strokeWidth="1.5"
                        vectorEffect="non-scaling-stroke"
                      />
                      <circle
                        cx={aimPoint.x * dispSize.width}
                        cy={aimPoint.y * dispSize.height}
                        r="1.5"
                        fill="#2563EB"
                      />
                    </g>
                  )}
                </>
              )}

              {pPx.map((point, idx) => {
                const isActive = activeIdx === idx;
                const isFocused = focusIdx === idx;
                return (
                  <g key={idx}>
                    <circle
                      cx={point.x}
                      cy={point.y}
                      r={
                        isPlacing ? (idx === 0 && canFinish ? 14 : 8) : 26
                      }
                      fill="transparent"
                      stroke="transparent"
                      className="cursor-grab active:cursor-grabbing pointer-events-auto outline-none"
                      onPointerDown={(e) => handlePointerDown(idx, e)}
                      onKeyDown={(e) => handleHandleKeyDown(idx, e)}
                      onFocus={() => setFocusIdx(idx)}
                      onBlur={() =>
                        setFocusIdx((current) =>
                          current === idx ? null : current,
                        )
                      }
                      role="button"
                      tabIndex={0}
                      aria-label={`${sideTitle} crop corner ${idx + 1}`}
                    />
                    {(isActive || isFocused) && (
                      <circle
                        cx={point.x}
                        cy={point.y}
                        r="17"
                        fill="rgba(37, 99, 235, 0.18)"
                        stroke="#2563EB"
                        strokeWidth="1.5"
                        vectorEffect="non-scaling-stroke"
                        pointerEvents="none"
                      />
                    )}
                    <circle
                      cx={point.x}
                      cy={point.y}
                      r={pPx.length > 6 ? 8 : 11}
                      fill={isActive ? "#1D4ED8" : "#2563EB"}
                      stroke="#ffffff"
                      strokeWidth="2.5"
                      vectorEffect="non-scaling-stroke"
                      pointerEvents="none"
                    />
                    <text
                      x={point.x}
                      y={point.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={pPx.length > 6 ? 9 : 12}
                      fontWeight="700"
                      fill="#ffffff"
                      pointerEvents="none"
                    >
                      {idx + 1}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}

          {isImageLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-[color:var(--t-card)] text-[13px] font-semibold text-[color:var(--t-ink-3)] min-w-[280px] min-h-[180px]">
              <NidT>{"Loading image\u2026\n            "}</NidT>
            </div>
          )}

          {imageError && (
            <div className="absolute inset-0 flex items-center justify-center bg-[color:var(--t-card)] p-6 text-center text-[13px] font-semibold text-[color:var(--t-accent-dark)] min-w-[280px] min-h-[180px]">
              <NidT>{imageError}</NidT>
            </div>
          )}

          {isProcessing && !imageError && (
            <div className="absolute inset-0 bg-[color:var(--t-card)]/45 backdrop-blur-[1px] flex items-center justify-center pointer-events-none">
              <div className="rounded-full bg-[color:var(--t-ink)] text-white px-3 py-1.5 text-[12px] font-bold shadow-lg">
                <NidT>{"Cropping\u2026\n              "}</NidT>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="bg-[color:var(--t-card)] border-t border-[color:var(--t-line)] px-4 sm:px-6 py-3 shrink-0">
        {cropError && (
          <div className="mb-2 rounded-xl border border-[color:var(--t-accent-border)] bg-[color:var(--t-accent-soft)] px-3 py-2 text-[13px] font-semibold text-[color:var(--t-accent-dark)]">
            <NidT>{cropError}</NidT>
          </div>
        )}
        {!cropError && !isImageLoading && !imageError && closed && liveCropIssue && (
          <div
            role="status"
            className="mb-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] font-semibold text-amber-900"
          >
            <NidT>{liveCropIssue}</NidT>
          </div>
        )}
        {!cropError && !isImageLoading && !imageError && isPlacing && dispSize.width > 0 && (
          <div
            role="status"
            className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-[color:var(--t-ink)]"
          >
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#2563EB] text-[11px] font-bold text-white">
              {points.length + 1}
            </span>
            <NidT>
              {
                [
                  "Click the first corner of the card.",
                  "Now click the next point along the card edge.",
                  "Keep clicking around the card edge.",
                  "Keep clicking around the card edge, or press Done if you are finished.",
                ][Math.min(points.length, 3)]
              }
            </NidT>
          </div>
        )}
        {!cropError && !isImageLoading && !imageError && closed && !liveCropIssue && dispSize.width > 0 && (
          <div
            role="status"
            className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-emerald-700"
          >
            <CheckCircle2 size={15} />
            <NidT>{"Crop area looks good"}</NidT>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            {canFinish && (
              <button
                type="button"
                onClick={handleFinishShape}
                disabled={isProcessing}
                className="px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[15px] font-bold rounded-xl transition-all shadow-sm cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/40 disabled:opacity-60"
              >
                <NidT>{"Done"}</NidT>
              </button>
            )}
            <button
              type="button"
              onClick={handleUndoPoint}
              disabled={isProcessing || isImageLoading || !!imageError || points.length === 0}
              className="px-4 py-2 border border-[color:var(--t-line)] text-[color:var(--t-ink)] text-[15px] font-bold rounded-xl hover:bg-[color:var(--t-hover)] transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <NidT>{"Undo last dot"}</NidT>
            </button>
            <button
              type="button"
              onClick={handleResetPoints}
              disabled={isProcessing || isImageLoading || !!imageError || points.length === 0}
              className="px-4 py-2 border border-[color:var(--t-line)] text-[color:var(--t-ink)] text-[15px] font-bold rounded-xl hover:bg-[color:var(--t-hover)] transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <NidT>{"Reset corners\n          "}</NidT>
            </button>
          </div>

          <div className="flex items-center justify-center gap-1 text-[color:var(--t-ink)] [@media(pointer:coarse)]:hidden">
            <button
              type="button"
              onClick={() => zoomBy(1 / CROP_ZOOM_STEP)}
              disabled={zoom <= CROP_MIN_ZOOM}
              title={t("Zoom Out")}
              aria-label={t("Zoom Out")}
              className="p-2 border border-[color:var(--t-line)] rounded-xl hover:bg-[color:var(--t-hover)] transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ZoomOut size={16} />
            </button>
            <span className="min-w-[48px] text-center text-[13px] font-bold tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => zoomBy(CROP_ZOOM_STEP)}
              disabled={zoom >= CROP_MAX_ZOOM}
              title={t("Zoom In")}
              aria-label={t("Zoom In")}
              className="p-2 border border-[color:var(--t-line)] rounded-xl hover:bg-[color:var(--t-hover)] transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ZoomIn size={16} />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              disabled={zoom === 1}
              title={t("Reset Zoom")}
              aria-label={t("Reset Zoom")}
              className="p-2 border border-[color:var(--t-line)] rounded-xl hover:bg-[color:var(--t-hover)] transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Maximize2 size={16} />
            </button>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isProcessing}
              className="px-5 py-2 border border-[color:var(--t-line)] text-[color:var(--t-ink)] text-[15px] font-bold rounded-xl hover:bg-[color:var(--t-hover)] transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 disabled:opacity-70 disabled:cursor-not-allowed"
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
                dispSize.width === 0 ||
                points.length < 4
              }
              className="px-5 py-2 bg-[color:var(--t-accent)] hover:bg-[color:var(--t-accent-dark)] text-white text-[15px] font-bold rounded-xl transition-all shadow-sm flex items-center gap-2 cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 disabled:opacity-70 disabled:cursor-not-allowed"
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
  /** Same CSS filter as the sheet preview, so the review matches the PDF. */
  filterStyle: string;
  /** "For ... only" stamp shown on the sheet; empty = none. */
  watermark: string;
  /** false = the photo as uploaded (not cropped to the card yet). */
  cropped: boolean;
  /** Rounded-corners switch of the sheet; the review shows the same cut as the PDF. */
  roundedCorners: boolean;
  geometry: CardGeometry;
  onClose: () => void;
  onManualCrop: () => void;
}
function CropReviewModal({
  file,
  sideTitle,
  filterStyle,
  watermark,
  cropped,
  roundedCorners,
  geometry,
  onClose,
  onManualCrop,
}: CropReviewModalProps) {
  const roundedView = roundedCorners && cropped;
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
    setImageError(
      cropped
        ? "The cropped image could not be loaded for preview."
        : "The image could not be loaded for preview.",
    );
  };
  // A cropped card is always 856 x 540; an uploaded photo keeps its own shape.
  const frameAspect =
    cropped || !dimensions.width || !dimensions.height
      ? NID_CROP_WIDTH / NID_CROP_HEIGHT
      : dimensions.width / dimensions.height;
  const modal = (
    <div
      className="fixed inset-0 z-[9999] w-screen h-[100dvh] min-h-[100svh] bg-[color:var(--t-ink)]/95 backdrop-blur-md flex flex-col font-sans page-font overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nid-crop-review-title"
    >
      <div className="bg-[color:var(--t-card)] border-b border-[color:var(--t-line)] px-4 sm:px-6 py-3 flex items-center justify-between shadow-lg shrink-0">
        <div className="min-w-0 pr-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0">
              <Eye size={16} />
            </div>
            <div className="min-w-0">
              <h2
                id="nid-crop-review-title"
                className="text-[17px] sm:text-[18px] font-extrabold text-[color:var(--t-ink)] truncate"
              >
                <NidT>{cropped ? "Crop Preview \u2014 " : "Preview \u2014 "}</NidT>
                {sideTitle}
              </h2>
              <p className="text-[13px] sm:text-[14px] text-[color:var(--t-ink-3)] font-medium truncate mt-0.5">
                <NidT>
                  {cropped
                    ? "This is the exact cropped image that will be used in your PDF."
                    : "This is your uploaded photo. Crop it so the card fills the frame."}
                </NidT>
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-2 text-[color:var(--t-muted)] hover:text-[color:var(--t-ink)] bg-[color:var(--t-card-2)] hover:bg-[color:var(--t-hover)] rounded-xl border border-[color:var(--t-line)] transition-colors cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 shrink-0"
          aria-label={t("Close crop preview")}
        >
          <X size={17} />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-auto scroll px-4 py-5 sm:px-6 sm:py-7">
        <div className="w-full min-h-full flex flex-col items-center justify-center">
          <div className="w-full max-w-7xl rounded-3xl border border-[color:var(--t-card)]/15 bg-[color:var(--t-card)]/10 p-2 sm:p-4 shadow-xl">
            <div className="w-full rounded-2xl bg-[color:var(--t-card-3)] border border-[color:var(--t-card)]/20 flex items-center justify-center overflow-hidden relative [background-image:radial-gradient(var(--t-muted-2)_1px,transparent_1px)] [background-size:16px_16px]">
              <div
                className={`relative overflow-hidden ${
                  roundedView
                    ? ""
                    : "rounded-xl bg-white shadow-[0_18px_50px_color-mix(in_srgb,var(--t-ink)_30%,transparent)]"
                }`}
                style={{
                  clipPath: roundedView ? cardClipCssPercent(geometry) : undefined,
                  aspectRatio: String(frameAspect),
                  // As wide as possible, but never taller than 74% of the screen.
                  width: `min(96vw, 1240px, calc(74vh * ${frameAspect}))`,
                }}
              >
                {imageUrl && (
                  <img
                    src={imageUrl}
                    alt={t(`Final cropped ${sideTitle}`)}
                    onLoad={handleImageLoad}
                    onError={handleImageError}
                    draggable={false}
                    style={{ filter: filterStyle }}
                    className={`absolute inset-0 block w-full h-full max-w-none max-h-none select-none ${roundedView ? "" : "bg-white"} ${
                      cropped ? "object-fill" : "object-contain"
                    }`}
                  />
                )}

                {cropped && watermark && !imageLoading && !imageError && (
                  <WatermarkOverlay text={watermark} />
                )}

                {imageLoading && !imageError && (
                  <div className="absolute inset-0 flex items-center justify-center bg-[color:var(--t-card)]/90">
                    <div className="rounded-full bg-[color:var(--t-ink)]/90 text-white px-4 py-2 text-[13px] font-bold shadow-xl">
                      <NidT>
                        {cropped
                          ? "Loading final crop\u2026"
                          : "Loading photo\u2026"}
                      </NidT>
                    </div>
                  </div>
                )}

                {imageError && (
                  <div className="absolute inset-0 flex items-center justify-center px-6 text-center text-[15px] sm:text-[16px] font-semibold text-[color:var(--t-accent-dark)] bg-[color:var(--t-card)]">
                    <NidT>{imageError}</NidT>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="w-full max-w-7xl mt-4 rounded-2xl border border-[color:var(--t-card)]/10 bg-[color:var(--t-card)]/95 shadow-xl px-4 py-3.5 sm:px-5 sm:py-4 shrink-0">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <CheckCircle2
                    size={16}
                    className="text-emerald-600 shrink-0"
                  />
                  <p className="text-[15px] sm:text-[17px] font-extrabold text-[color:var(--t-ink)]">
                    <NidT>
                      {cropped ? "Review the final crop" : "Check your photo"}
                    </NidT>
                  </p>
                </div>
                <p className="text-[13px] sm:text-[14px] text-[color:var(--t-ink-3)] font-medium mt-1.5 leading-relaxed">
                  <NidT>
                    {cropped
                      ? "Check that the full NID card is visible, all four corners are included, and no important text or edge is cut off."
                      : "Not cropped yet. Press Crop manually to select the card edges, or close if the photo is already fine."}
                  </NidT>
                </p>
                {dimensions.width > 0 && dimensions.height > 0 && (
                  <p className="text-[13px] text-[color:var(--t-ink-3)] font-semibold mt-1">
                    <NidT>{cropped ? "Output size: " : "Photo size: "}</NidT>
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
                  className="group rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card-2)] px-4 py-3 text-left hover:bg-[color:var(--t-hover)] hover:border-[color:var(--t-accent)] transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  <span className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-[color:var(--t-card)] text-[color:var(--t-accent)] border border-[color:var(--t-line)] flex items-center justify-center shrink-0 shadow-sm">
                      <Crop size={15} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[15px] font-extrabold text-[color:var(--t-ink)]">
                        <NidT>
                          {cropped ? "Not correct? Crop manually" : "Crop this photo"}
                        </NidT>
                      </span>
                      <span className="block text-[13px] font-semibold text-[color:var(--t-accent)]/80 mt-0.5">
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
                  className="group rounded-2xl bg-[color:var(--t-accent)] hover:bg-[color:var(--t-accent-dark)] px-4 py-3 text-left transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 shadow-sm disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  <span className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-[color:var(--t-card)]/15 text-white border border-[color:var(--t-card)]/20 flex items-center justify-center shrink-0">
                      <CheckCircle2 size={15} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[15px] font-extrabold text-white">
                        <NidT>
                          {cropped
                            ? "Looks correct \u2014 use this crop"
                            : "Use as it is"}
                        </NidT>
                      </span>
                      <span className="block text-[13px] font-semibold text-white/90 mt-0.5">
                        <NidT>
                          {cropped
                            ? "Keep this image and continue to PDF"
                            : "Keep this photo without cropping"}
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
export default function NidToPdf() {
  const activeBrand = useActiveBrand();
  const { t, locale } = useNidText();
  const isBn = String(locale ?? "").toLowerCase().startsWith("bn");
  const [autoCrop, setAutoCrop] = useState(false);
  // Phone -> computer transfer (QR). `phoneTarget` = which side the next phone photo fills.
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [phoneTarget, setPhoneTarget] = useState<"front" | "back">("front");
  const [phoneLast, setPhoneLast] = useState<"front" | "back" | null>(null);
  const phoneTargetRef = useRef<"front" | "back">("front");
  const [orientation, setOrientation] = useState<"portrait" | "landscape">(
    "portrait",
  );
  const [layout, setLayout] = useState<"side-by-side" | "stacked">(
    "side-by-side",
  );
  const [position, setPosition] = useState<"top" | "center" | "bottom">("top");
  const [copies, setCopies] = useState<number>(1);
  const [roundedCorners, setRoundedCorners] = useState(false);
  const [frontRotation, setFrontRotation] = useState<number>(0);
  const [backRotation, setBackRotation] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(100);
  const previewStageRef = useRef<HTMLDivElement>(null);
  const [previewFitScale, setPreviewFitScale] = useState<number>(1);
  const [filterPreset, setFilterPreset] = useState<
    "plain" | "color" | "scan" | "bw"
  >("plain");
  const [shadowRemoval, setShadowRemoval] = useState<number>(0);
  const [blackBoost, setBlackBoost] = useState<number>(0);
  const [saturation, setSaturation] = useState<number>(0);
  const [textDeepen, setTextDeepen] = useState<number>(0);
  const [watermarkInput, setWatermarkInput] = useState("");
  const [watermarkDate, setWatermarkDate] = useState(false);
  const [frontImage, setFrontImage] = useState<File | null>(null);
  const [backImage, setBackImage] = useState<File | null>(null);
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
  const [isPreparingPrint, setIsPreparingPrint] = useState(false);
  const [processingSide, setProcessingSide] = useState<"front" | "back" | null>(
    null,
  );
  const [, setProcessingBoth] = useState(false);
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
  // Rounded corners: real corner shape of each card, measured from the picture itself
  // (same measuring code as the PDF export, so preview and print match).
  const [frontGeometry, setFrontGeometry] = useState<CardGeometry>(DEFAULT_GEOMETRY);
  const [backGeometry, setBackGeometry] = useState<CardGeometry>(DEFAULT_GEOMETRY);
  useEffect(() => {
    if (!roundedCorners) return;
    let alive = true;
    const run = async (
      file: File | null,
      cropped: boolean,
      set: (g: CardGeometry) => void,
    ) => {
      if (!file) {
        set(DEFAULT_GEOMETRY);
        return;
      }
      try {
        const img = await loadImageFromFile(file);
        if (alive) set(measureCardGeometry(img, cropped ? "cover" : "contain"));
      } catch {
        if (alive) set(DEFAULT_GEOMETRY);
      }
    };
    void run(frontImage, frontCropReviewReady, setFrontGeometry);
    void run(backImage, backCropReviewReady, setBackGeometry);
    return () => {
      alive = false;
    };
  }, [roundedCorners, frontImage, backImage, frontCropReviewReady, backCropReviewReady]);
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
        AUTO_CROP_TIMEOUT_MS * sides.length,
      );
      let aiNotice = "";
      const failedSides: Array<"front" | "back"> = [];
      setProcessingError(null);
      setProcessingBoth(sides.length === 2);
      setProcessingSide(sides[0]);
      try {
        // Sides are always handled one after the other, in the order given (front, then back).
        // A problem with one side never stops the other side.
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
            // One picture that holds BOTH sides (front above/left of back): this slot gets
            // its own card, front = first, back = second.
            const pair = splitTwoCardPage(workingCanvas);
            const cardCanvas = pair
              ? side === "front"
                ? pair[0]
                : pair[1]
              : workingCanvas;
            const smart = await autoCropSmart(
              cardCanvas,
              controller.signal,
              Boolean(pair),
            );
            const responseBlob = smart.blob;
            if (smart.notice) aiNotice = smart.notice;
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
              // Auto crop also switches Rounded corners on (the person can still turn it off).
              setRoundedCorners(true);
              // Rotation was baked into the image before auto crop.
              setFrontRotation(0);
            } else {
              setBackImage(croppedFile);
              setBackCropSource(rotatedSourceFile);
              setBackAutoCropped(true);
              setBackCropReviewReady(true);
              // Auto crop also switches Rounded corners on (the person can still turn it off).
              setRoundedCorners(true);
              // Rotation was baked into the image before auto crop.
              setBackRotation(0);
            }
          } catch (sideError) {
            if (
              sideError instanceof DOMException &&
              sideError.name === "AbortError"
            ) {
              throw sideError;
            }
            console.error(`Auto crop failed for the ${side} side:`, sideError);
            failedSides.push(side);
            if (side === "front") setFrontAutoCropped(false);
            else setBackAutoCropped(false);
          } finally {
            URL.revokeObjectURL(sourceUrl);
          }
        }
        if (requestId === autoCropRequestIdRef.current) {
          if (failedSides.length > 0) {
            const names = failedSides
              .map((side) =>
                isBn
                  ? side === "front"
                    ? "সামনের"
                    : "পেছনের"
                  : side,
              )
              .join(isBn ? " ও " : " and ");
            setProcessingError(
              isBn
                ? `${names} ছবির কার্ডের প্রান্ত খুঁজে পাওয়া যায়নি। ছবিটি আরও পরিষ্কারভাবে তুলুন, অথবা “ক্রপ” বাটন দিয়ে নিজে ক্রপ করুন।`
                : `Could not find the card edges in the ${names} photo. Retake it more clearly, or use the manual Crop button.`,
            );
          } else if (aiNotice) {
            setProcessingError(aiNotice);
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
    [frontImage, backImage, frontRotation, backRotation, isBn],
  );
  // Turning Auto crop on only switches the option on. Nothing starts by itself:
  // the person picks what the AI should do and presses the Start button.
  const handleAutoCropToggle = useCallback(
    (enabled: boolean) => {
      setProcessingError(null);
      setAutoCropChoiceOpen(false);
      if (!enabled) {
        setAutoCrop(false);
        cancelAutoCropProcessing();
        return;
      }
      setAutoCrop(true);
    },
    [cancelAutoCropProcessing],
  );
  // The Start button: front first, then back (only the sides that have a photo).
  // If a side was already cropped, it is redone from its original photo, so a new
  // choice (colour / black & white) can be applied.
  const handleStartAutoCrop = useCallback(() => {
    if (processingSide !== null) return;
    const sides: Array<"front" | "back"> = [];
    const overrides: Partial<Record<"front" | "back", File | null>> = {};
    if (frontImage) {
      sides.push("front");
      overrides.front = frontCropSource ?? frontImage;
    }
    if (backImage) {
      sides.push("back");
      overrides.back = backCropSource ?? backImage;
    }
    if (sides.length === 0) return;
    setProcessingError(null);
    setCropReviewSide(null);
    void processAutoCropSides(sides, overrides);
  }, [
    processingSide,
    frontImage,
    backImage,
    frontCropSource,
    backCropSource,
    processAutoCropSides,
  ]);
  const setFrontFromFile = (file: File) => {
    setProcessingError(null);
    setCropReviewSide(null);
    setFrontAutoCropped(false);
    setFrontCropReviewReady(false);
    setFrontCropSource(file);
    setFrontImage(file);
  };
  const setBackFromFile = (file: File) => {
    setProcessingError(null);
    setCropReviewSide(null);
    setBackAutoCropped(false);
    setBackCropReviewReady(false);
    setBackCropSource(file);
    setBackImage(file);
  };
  const handleFrontImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setFrontFromFile(file);
  };
  const handleBackImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBackFromFile(file);
  };
  // Photos that arrive from the phone (QR) go to the chosen side, then the choice flips to the
  // other side so "front, then back" works without touching the computer.
  const handlePhonePhoto = useCallback((file: File) => {
    const side = phoneTargetRef.current;
    if (side === "front") setFrontFromFile(file);
    else setBackFromFile(file);
    const next = side === "front" ? "back" : "front";
    phoneTargetRef.current = next;
    setPhoneTarget(next);
    setPhoneLast(side);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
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
    setLayout("side-by-side");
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
  const cardDim = useMemo(
    () => ({
      width: CARD_SIZE_MM.width * PREVIEW_PX_PER_MM,
      height: CARD_SIZE_MM.height * PREVIEW_PX_PER_MM,
    }),
    [],
  );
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
  // Fit the A4 preview to the available panel height so the whole sheet is visible.
  useEffect(() => {
    const stage = previewStageRef.current;
    if (!stage) return;

    const updateFitScale = () => {
      const availableWidth = Math.max(1, stage.clientWidth - 24);
      const availableHeight = Math.max(1, stage.clientHeight - 24);
      const nextScale = Math.min(
        availableWidth / sheetPx.width,
        availableHeight / sheetPx.height,
        1,
      );
      if (Number.isFinite(nextScale) && nextScale > 0) {
        setPreviewFitScale((current) =>
          Math.abs(current - nextScale) > 0.003 ? nextScale : current,
        );
      }
    };

    updateFitScale();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateFitScale);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [sheetPx.height, sheetPx.width]);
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
      }),
    [orientation, layout, position, copies, frontRotation, backRotation],
  );
  const isFrontPortrait = frontRotation % 180 !== 0;
  const isBackPortrait = backRotation % 180 !== 0;
  const frontWrapperWidth = isFrontPortrait ? cardDim.height : cardDim.width;
  const frontWrapperHeight = isFrontPortrait ? cardDim.width : cardDim.height;
  const backWrapperWidth = isBackPortrait ? cardDim.height : cardDim.width;
  const backWrapperHeight = isBackPortrait ? cardDim.width : cardDim.height;
  // The text stamped on the copy ("For ... only", plus the date if asked).
  const watermarkText = useMemo(() => {
    const base = watermarkInput.trim();
    if (!base) return "";
    if (!watermarkDate) return base;
    const date = new Date().toLocaleDateString(isBn ? "bn-BD" : "en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    return `${base} · ${date}`;
  }, [watermarkInput, watermarkDate, isBn]);
  const buildSheetExportOptions = (): SheetExportOptions => ({
    orientation,
    layout,
    position,
    copies,
    roundedCorners,
    filter: imageFilterParams,
    watermark: watermarkText,
    front: frontImage
      ? {
          file: frontImage,
          rotation: frontRotation,
          fit: frontCropReviewReady ? "cover" : "contain",
        }
      : null,
    back: backImage
      ? {
          file: backImage,
          rotation: backRotation,
          fit: backCropReviewReady ? "cover" : "contain",
        }
      : null,
  });
  const handlePrint = async () => {
    if (isPrintingRef.current || (!frontImage && !backImage)) return;
    isPrintingRef.current = true;
    setIsPreparingPrint(true);
    try {
      const outputBrand = await prepareOutputBranding(activeBrand);
      await printSheet(buildSheetExportOptions(), outputBrand);
    } catch (error) {
      console.error("Error preparing print:", error);
      setProcessingError("Could not prepare the print job. Please try again.");
    } finally {
      isPrintingRef.current = false;
      setIsPreparingPrint(false);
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
    <div className="nid-joiner-fit-screen w-full text-[color:var(--t-ink)] font-sans page-font">
      <style>{NID_PAGE_CSS}</style>
      {croppingSide === "front" && frontImage && (
        <CropModal
          file={frontCropSource ?? frontImage}
          sideTitle="Front of NID card"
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
          sideTitle="Back of NID card"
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
          sideTitle="Front of NID card"
          filterStyle={imageFilterStyle}
          watermark={watermarkText}
          cropped={frontCropReviewReady}
          roundedCorners={roundedCorners}
          geometry={frontGeometry}
          onClose={() => setCropReviewSide(null)}
          onManualCrop={() => openManualCropFromReview("front")}
        />
      )}

      {cropReviewSide === "back" && backImage && (
        <CropReviewModal
          file={backImage}
          sideTitle="Back of NID card"
          filterStyle={imageFilterStyle}
          watermark={watermarkText}
          cropped={backCropReviewReady}
          roundedCorners={roundedCorners}
          geometry={backGeometry}
          onClose={() => setCropReviewSide(null)}
          onManualCrop={() => openManualCropFromReview("back")}
        />
      )}

      <div className="nid-joiner-breadcrumb flex items-center gap-2 text-[15px] text-[color:var(--t-muted)]">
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
          <NidT>{"NID Joiner"}</NidT>
        </span>
      </div>

      <div className="nid-joiner-hero bg-[color:var(--t-card)] p-5 rounded-2xl border border-[color:var(--t-line)] shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center shrink-0 border border-emerald-100">
            <CreditCard size={24} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[22px] font-bold text-[color:var(--t-ink)]">
                <NidT>{"NID Joiner"}</NidT>
              </h1>
              <span className="bg-emerald-100 text-emerald-700 text-[12px] font-bold px-2 py-0.5 rounded-full">
                <NidT>{"Free\n              "}</NidT>
              </span>
            </div>
            <p className="text-[15px] text-[color:var(--t-muted)] font-medium mt-0.5">
              <NidT>
                {
                  "Turn NID card front and back photos into a clean A4 PDF \u2014 all in\n              your browser.\n            "
                }
              </NidT>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button className="p-2 text-[color:var(--t-muted)] hover:text-[color:var(--t-ink-2)] bg-[color:var(--t-card-2)] hover:bg-[color:var(--t-hover)] rounded-xl transition-all border border-[color:var(--t-line)] cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40">
            <Star size={16} />
          </button>
          <button className="p-2 text-[color:var(--t-muted)] hover:text-[color:var(--t-ink-2)] bg-[color:var(--t-card-2)] hover:bg-[color:var(--t-hover)] rounded-xl transition-all border border-[color:var(--t-line)] cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40">
            <Share2 size={16} />
          </button>
        </div>
      </div>

      <div className="nid-phone-transfer bg-[color:var(--t-card)] rounded-2xl border border-[color:var(--t-line)] shadow-sm">
        <button
          type="button"
          onClick={() => setPhoneOpen((open) => !open)}
          aria-expanded={phoneOpen}
          className="w-full flex items-center gap-3 px-4 py-3 text-left cursor-pointer rounded-2xl hover:bg-[color:var(--t-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
        >
          <span className="w-9 h-9 rounded-xl bg-[color:var(--t-accent-soft)] text-[color:var(--t-accent)] border border-[color:var(--t-accent-border)] flex items-center justify-center shrink-0">
            <Smartphone size={18} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold text-[color:var(--t-ink)]">
              {isBn ? "ফোন থেকে NID-র ছবি আনুন (QR)" : "Bring NID photos from your phone (QR)"}
            </span>
            <span className="block text-[13px] text-[color:var(--t-muted)] font-medium">
              {isBn
                ? "QR স্ক্যান করে ফোনের গ্যালারি থেকে ছবি বেছে নিন — ছবি সরাসরি এখানে চলে আসবে।"
                : "Scan the QR with your phone and pick a photo — it lands here automatically."}
            </span>
          </span>
          <ChevronDown
            size={18}
            className={`shrink-0 text-[color:var(--t-muted)] transition-transform ${phoneOpen ? "rotate-180" : ""}`}
          />
        </button>
        {phoneOpen && (
          <div className="px-4 pb-4 grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <div className="flex flex-col gap-3">
              <div>
                <p className="text-[13px] font-bold text-[color:var(--t-ink)] mb-1.5">
                  {isBn ? "পরের ছবিটা কোন পাশের?" : "Which side is the next photo?"}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(["front", "back"] as const).map((side) => {
                    const active = phoneTarget === side;
                    const filled = side === "front" ? Boolean(frontImage) : Boolean(backImage);
                    return (
                      <button
                        key={side}
                        type="button"
                        onClick={() => {
                          phoneTargetRef.current = side;
                          setPhoneTarget(side);
                        }}
                        className={`px-3 py-2 rounded-xl border text-[14px] font-bold cursor-pointer transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 ${
                          active
                            ? "border-[color:var(--t-accent)] bg-[color:var(--t-accent-soft)] text-[color:var(--t-accent-dark)]"
                            : "border-[color:var(--t-line)] bg-[color:var(--t-card-2)] text-[color:var(--t-ink)] hover:bg-[color:var(--t-hover)]"
                        }`}
                      >
                        {side === "front"
                          ? isBn ? "সামনের পাশ" : "Front"
                          : isBn ? "পেছনের পাশ" : "Back"}
                        {filled ? " ✓" : ""}
                      </button>
                    );
                  })}
                </div>
              </div>
              <p role="status" aria-live="polite" className="text-[13px] font-semibold text-[color:var(--t-muted)] min-h-[18px]">
                {phoneLast === "front" &&
                  (isBn ? "✓ সামনের ছবি এসেছে। এবার পেছনের ছবি পাঠান।" : "✓ Front photo received. Now send the back photo.")}
                {phoneLast === "back" &&
                  (isBn ? "✓ পেছনের ছবি এসেছে। কাজ শেষ হলে এই বক্স বন্ধ করতে পারেন।" : "✓ Back photo received. You can close this box.")}
              </p>
              <p className="text-[12px] text-[color:var(--t-muted-2)] leading-4">
                {isBn
                  ? "প্রতিটা QR একবারই চলে। ছবি পাঠানোর পর নতুন QR নিজে থেকে তৈরি হয়। ছবি সার্ভারে অল্প সময়ের জন্য থাকে, কম্পিউটারে চলে আসার পর মুছে যায়।"
                  : "Each QR works once; a new one appears after every photo. The photo is kept on the server only briefly and is removed once it reaches your computer."}
              </p>
            </div>
            <QrCodeSidebar freeAccess compact onPhotoReceived={handlePhonePhoto} />
          </div>
        )}
      </div>

      <div className="nid-joiner-main grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="nid-joiner-settings lg:col-span-4 scroll">
        <NidSettingsPanel
          autoCrop={autoCrop}
          setAutoCrop={handleAutoCropToggle}
          onStartAutoCrop={handleStartAutoCrop}
          hasUploads={imageCount > 0}
          autoCropDone={
            imageCount > 0 &&
            (!frontImage || frontAutoCropped) &&
            (!backImage || backAutoCropped)
          }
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
        </div>

        <div className="nid-joiner-preview lg:col-span-8 bg-[color:var(--t-card)] p-5 rounded-2xl border border-[color:var(--t-line)] shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-[color:var(--t-line)] pb-3">
            <div className="flex items-center gap-2">
              <h2 className="text-[17px] font-bold text-[color:var(--t-ink)]">
                <NidT>{"Live preview"}</NidT>
              </h2>
              <span className="text-[13px] text-[color:var(--t-ink-3)] font-medium">
                <NidT>{"A4 \u2014 210 \u00D7 297 mm\n                "}</NidT>
                {sheetLayout.pages.length > 1 ? (
                  <NidT>{` · ${sheetLayout.pages.length} pages`}</NidT>
                ) : (
                  <NidT>{""}</NidT>
                )}
              </span>
            </div>

            <div className="flex items-center gap-3 text-[15px] text-[color:var(--t-muted)] font-bold">
              <span>
                {zoom}
                <NidT>{"%"}</NidT>
              </span>
              <button
                onClick={() => setZoom((prev) => Math.min(prev + 10, 150))}
                className="hover:text-[color:var(--t-ink)] p-1 cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
                title={t("Zoom In")}
              >
                <ZoomIn size={14} />
              </button>
              <button
                onClick={handleGlobalRotate}
                className="hover:text-[color:var(--t-ink)] p-1 cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
                title={t("Rotate Canvas")}
              >
                <RefreshCw size={13} />
              </button>
              <button
                onClick={() => setZoom((prev) => Math.max(prev - 10, 50))}
                className="hover:text-[color:var(--t-ink)] p-1 cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
                title={t("Zoom Out")}
              >
                <ZoomOut size={14} />
              </button>
              <button
                onClick={() => setZoom(100)}
                className="hover:text-[color:var(--t-ink)] p-1 cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
                title={t("Reset Zoom")}
              >
                <Maximize2 size={14} />
              </button>
            </div>
          </div>

          {(processingSide || processingError) && (
            <div className="mt-3 space-y-2">
              {processingSide && (
                <div className="flex items-center gap-2 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card-2)] px-3 py-2 text-[14px] font-semibold text-[color:var(--t-accent)]">
                  <RefreshCw size={13} className="animate-spin shrink-0" />
                  <span>
                    <NidT>{"Auto cropping"}</NidT>
                    {<NidT> </NidT>}
                    <NidT>
                      {processingSide === "front" ? "front" : "back"}
                    </NidT>
                    {<NidT> </NidT>}
                    <NidT>{"NID photo\u2026\n                  "}</NidT>
                  </span>
                  <button
                    type="button"
                    onClick={cancelAutoCropProcessing}
                    className="ml-auto shrink-0 rounded-lg border border-[color:var(--t-line)] bg-[color:var(--t-card)] px-2.5 py-1 text-[13px] font-bold text-[color:var(--t-ink)] hover:bg-[color:var(--t-accent-soft)]"
                  >
                    <NidT>{"Cancel auto crop"}</NidT>
                  </button>
                </div>
              )}

              {processingError && !processingSide && (
                <div
                  role="alert"
                  className="rounded-xl border border-[color:var(--t-accent-border)] bg-[color:var(--t-accent-soft)] px-3 py-2 text-[14px] font-semibold text-[color:var(--t-accent-dark)]"
                >
                  <NidT>{processingError}</NidT>
                </div>
              )}
            </div>
          )}

          <div ref={previewStageRef} className="nid-preview-stage relative bg-[color:var(--t-card-3)] border border-[color:var(--t-line)]/80 rounded-2xl p-8 my-4 flex-1 flex justify-center items-start min-h-0 overflow-auto scroll [background-image:radial-gradient(var(--t-muted-2)_1.2px,transparent_1.2px)] [background-size:16px_16px]">
            <div
              className="nid-sheet-fit-wrap shrink-0"
              style={{
                width: sheetPx.width * previewFitScale * (zoom / 100),
                height: sheetPx.height * previewFitScale * (zoom / 100),
              }}
            >
            <div
              id="printable-sheet"
              className="bg-white shadow-[0_10px_30px_color-mix(in_srgb,var(--t-ink)_12%,transparent)] border border-[color:var(--t-line)]/60 transition-all duration-300 flex flex-col items-center shrink-0"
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
                transform: `scale(${(zoom / 100) * previewFitScale})`,
                transformOrigin: "top left",
              }}
            >
              <div
                className="w-full flex flex-col items-center"
                style={{ rowGap: sheetPx.rowGap }}
              >
                {Array.from({ length: copies }).map((_, copyIndex) => (
                  <div
                    key={copyIndex}
                    className={`group/row relative w-full flex justify-center items-center ${layout === "side-by-side" ? "flex-row" : "flex-col"}`}
                    style={{ gap: sheetPx.cardGap }}
                  >
                    {copyIndex === 0 && imageCount > 0 && (
                      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-[color:var(--t-ink)]/90 text-white rounded-full p-1 flex items-center gap-1 shadow-xl border border-[color:var(--t-ink-hover)]/50 z-20 backdrop-blur-xs print:hidden opacity-0 group-hover/row:opacity-100 focus-within:opacity-100 transition-opacity duration-200 [@media(hover:none)]:opacity-100">
                        {imageCount === 2 && (
                          <>
                            <button
                              onClick={handleSwap}
                              className="w-6 h-6 rounded-full bg-[color:var(--t-accent)] hover:bg-[#EF4444] text-white flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
                              title={t("Swap Front and Back")}
                            >
                              <ArrowLeftRight size={12} />
                            </button>
                            <button
                              onClick={() =>
                                setCopies((c) => Math.min(c + 1, 4))
                              }
                              className="w-6 h-6 rounded-full bg-[color:var(--t-accent)] hover:bg-[#EF4444] text-white flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
                              title={t("Add Copy")}
                            >
                              <Copy size={12} />
                            </button>
                          </>
                        )}

                        <button
                          onClick={handleGlobalRotate}
                          className="w-6 h-6 rounded-full bg-[color:var(--t-accent)] hover:bg-[#EF4444] text-white flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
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
                        className="absolute overflow-hidden transition-all duration-300"
                        style={{
                          width: cardDim.width,
                          height: cardDim.height,
                          transform: `rotate(${frontRotation}deg)`,
                          clipPath: roundedCorners
                            ? cardClipCss(frontGeometry, cardDim.width)
                            : undefined,
                        }}
                      >
                        {frontImageUrl ? (
                          <div
                            className={`relative group w-full h-full overflow-hidden flex justify-center items-center bg-transparent border border-[color:var(--t-line)] ${
                              processingSide !== "front"
                                ? "cursor-zoom-in hover:ring-2 hover:ring-[color:var(--t-accent)]/40"
                                : ""
                            }`}
                            role="button"
                            tabIndex={0}
                            title={
                              frontCropReviewReady
                                ? t("Click to verify this cropped image")
                                : t("Click to view this image larger")
                            }
                            onClick={() => {
                              if (processingSide !== "front") {
                                setCropReviewSide("front");
                              }
                            }}
                            onKeyDown={(event) => {
                              if (
                                processingSide !== "front" &&
                                (event.key === "Enter" || event.key === " ")
                              ) {
                                event.preventDefault();
                                setCropReviewSide("front");
                              }
                            }}
                          >
                            {processingSide === "front" && (
                              <div className="absolute inset-0 z-20 bg-[color:var(--t-card)]/70 backdrop-blur-[1px] flex items-center justify-center">
                                <div className="flex items-center gap-2 rounded-full bg-[color:var(--t-ink)] text-white px-3 py-1.5 text-[12px] font-bold shadow-lg">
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

                            {processingSide !== "front" && (
                              <span
                                title={
                                  frontCropReviewReady
                                    ? frontAutoCropped
                                      ? t("Auto crop applied · Click to verify")
                                      : t("Manual crop applied · Click to verify")
                                    : t("Click to view this image larger")
                                }
                                className="absolute top-1.5 right-1.5 z-10 w-5 h-5 rounded-full bg-emerald-600 text-white shadow-md print:hidden flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 [@media(hover:none)]:opacity-80"
                              >
                                <Eye size={11} />
                              </span>
                            )}

                            <img
                              src={frontImageUrl}
                              alt={t("Front NID")}
                              className={`block w-full h-full max-w-none max-h-none bg-white ${
                                frontCropReviewReady
                                  ? "object-cover"
                                  : "object-contain"
                              }`}
                              style={{ filter: imageFilterStyle }}
                            />

                            {watermarkText && (
                              <WatermarkOverlay text={watermarkText} />
                            )}

                            <div
                              className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-[color:var(--t-ink)]/90 text-white rounded-full px-2.5 py-1 flex items-center gap-2 shadow-xl border border-[color:var(--t-ink-hover)]/50 z-30 backdrop-blur-xs opacity-0 group-hover:opacity-100 transition-all duration-200 print:hidden"
                              onClick={(event) => event.stopPropagation()}
                              onMouseDown={(event) => event.stopPropagation()}
                            >
                              <button
                                onClick={() => setCroppingSide("front")}
                                className="p-1 hover:text-[color:var(--t-accent-light)] transition-colors cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
                                title={t("Crop")}
                              >
                                <Crop size={13} />
                              </button>
                              <label
                                htmlFor="front-change-input"
                                onClick={(event) => event.stopPropagation()}
                                className="p-1 hover:text-[color:var(--t-accent-light)] transition-colors cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
                                title={t("Change Image")}
                              >
                                <Upload size={13} />
                              </label>
                              <button
                                onClick={() =>
                                  setFrontRotation((prev) => (prev + 90) % 360)
                                }
                                className="p-1 hover:text-[color:var(--t-accent-light)] transition-colors cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
                                title={t("Rotate 90°")}
                              >
                                <RotateCw size={13} />
                              </button>
                              <button
                                onClick={() => {
                                  cancelAutoCropProcessing();
                                  setAutoCropChoiceOpen(false);
                                  setProcessingError(null);
                                  setCropReviewSide(null);
                                  setFrontImage(null);
                                  setFrontCropSource(null);
                                  setFrontAutoCropped(false);
                                  setFrontCropReviewReady(false);
                                }}
                                className="p-1 text-red-400 hover:text-red-300 transition-colors cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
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
                          <label className="border-2 border-dashed border-[color:var(--t-muted-2)] hover:border-[color:var(--t-accent)]/50 bg-[color:var(--t-card-2)]/40 hover:bg-[color:var(--t-hover)]/70 rounded-xl p-4 flex flex-col items-center justify-center text-center cursor-pointer w-full h-full transition-all">
                            <div className="w-8 h-8 bg-[color:var(--t-accent-soft)]/80 text-[color:var(--t-accent)] rounded-full flex items-center justify-center mb-2">
                              <Upload size={16} />
                            </div>
                            <span className="text-[15px] font-bold text-[color:var(--t-ink)]">
                              <NidT>
                                {
                                  "Front of NID card\n                            "
                                }
                              </NidT>
                            </span>
                            <span className="text-[13px] text-[color:var(--t-ink-3)] mt-0.5">
                              <NidT>
                                {
                                  "Upload front side photo\n                            "
                                }
                              </NidT>
                            </span>
                            <span className="bg-[color:var(--t-accent-soft)]/60 text-[color:var(--t-accent)] font-semibold text-[12px] px-2 py-0.5 rounded-full mt-2">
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
                        className="absolute overflow-hidden transition-all duration-300"
                        style={{
                          width: cardDim.width,
                          height: cardDim.height,
                          transform: `rotate(${backRotation}deg)`,
                          clipPath: roundedCorners
                            ? cardClipCss(backGeometry, cardDim.width)
                            : undefined,
                        }}
                      >
                        {backImageUrl ? (
                          <div
                            className={`relative group w-full h-full overflow-hidden flex justify-center items-center bg-transparent border border-[color:var(--t-line)] ${
                              processingSide !== "back"
                                ? "cursor-zoom-in hover:ring-2 hover:ring-[color:var(--t-accent)]/40"
                                : ""
                            }`}
                            role="button"
                            tabIndex={0}
                            title={
                              backCropReviewReady
                                ? t("Click to verify this cropped image")
                                : t("Click to view this image larger")
                            }
                            onClick={() => {
                              if (processingSide !== "back") {
                                setCropReviewSide("back");
                              }
                            }}
                            onKeyDown={(event) => {
                              if (
                                processingSide !== "back" &&
                                (event.key === "Enter" || event.key === " ")
                              ) {
                                event.preventDefault();
                                setCropReviewSide("back");
                              }
                            }}
                          >
                            {processingSide === "back" && (
                              <div className="absolute inset-0 z-20 bg-[color:var(--t-card)]/70 backdrop-blur-[1px] flex items-center justify-center">
                                <div className="flex items-center gap-2 rounded-full bg-[color:var(--t-ink)] text-white px-3 py-1.5 text-[12px] font-bold shadow-lg">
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

                            {processingSide !== "back" && (
                              <span
                                title={
                                  backCropReviewReady
                                    ? backAutoCropped
                                      ? t("Auto crop applied · Click to verify")
                                      : t("Manual crop applied · Click to verify")
                                    : t("Click to view this image larger")
                                }
                                className="absolute top-1.5 right-1.5 z-10 w-5 h-5 rounded-full bg-emerald-600 text-white shadow-md print:hidden flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 [@media(hover:none)]:opacity-80"
                              >
                                <Eye size={11} />
                              </span>
                            )}

                            <img
                              src={backImageUrl}
                              alt={t("Back NID")}
                              className={`block w-full h-full max-w-none max-h-none bg-white ${
                                backCropReviewReady
                                  ? "object-cover"
                                  : "object-contain"
                              }`}
                              style={{ filter: imageFilterStyle }}
                            />

                            {watermarkText && (
                              <WatermarkOverlay text={watermarkText} />
                            )}

                            <div
                              className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-[color:var(--t-ink)]/90 text-white rounded-full px-2.5 py-1 flex items-center gap-2 shadow-xl border border-[color:var(--t-ink-hover)]/50 z-30 backdrop-blur-xs opacity-0 group-hover:opacity-100 transition-all duration-200 print:hidden"
                              onClick={(event) => event.stopPropagation()}
                              onMouseDown={(event) => event.stopPropagation()}
                            >
                              <button
                                onClick={() => setCroppingSide("back")}
                                className="p-1 hover:text-[color:var(--t-accent-light)] transition-colors cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
                                title={t("Crop")}
                              >
                                <Crop size={13} />
                              </button>
                              <label
                                htmlFor="back-change-input"
                                onClick={(event) => event.stopPropagation()}
                                className="p-1 hover:text-[color:var(--t-accent-light)] transition-colors cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
                                title={t("Change Image")}
                              >
                                <Upload size={13} />
                              </label>
                              <button
                                onClick={() =>
                                  setBackRotation((prev) => (prev + 90) % 360)
                                }
                                className="p-1 hover:text-[color:var(--t-accent-light)] transition-colors cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
                                title={t("Rotate 90°")}
                              >
                                <RotateCw size={13} />
                              </button>
                              <button
                                onClick={() => {
                                  cancelAutoCropProcessing();
                                  setAutoCropChoiceOpen(false);
                                  setProcessingError(null);
                                  setCropReviewSide(null);
                                  setBackImage(null);
                                  setBackCropSource(null);
                                  setBackAutoCropped(false);
                                  setBackCropReviewReady(false);
                                }}
                                className="p-1 text-red-400 hover:text-red-300 transition-colors cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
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
                          <label className="border-2 border-dashed border-[color:var(--t-muted-2)] hover:border-[color:var(--t-accent)]/50 bg-[color:var(--t-card-2)]/40 hover:bg-[color:var(--t-hover)]/70 rounded-xl p-4 flex flex-col items-center justify-center text-center cursor-pointer w-full h-full transition-all">
                            <div className="w-8 h-8 bg-[color:var(--t-accent-soft)]/80 text-[color:var(--t-accent)] rounded-full flex items-center justify-center mb-2">
                              <Upload size={16} />
                            </div>
                            <span className="text-[15px] font-bold text-[color:var(--t-ink)]">
                              <NidT>
                                {
                                  "Back of NID card\n                            "
                                }
                              </NidT>
                            </span>
                            <span className="text-[13px] text-[color:var(--t-ink-3)] mt-0.5">
                              <NidT>
                                {
                                  "Upload back side photo\n                            "
                                }
                              </NidT>
                            </span>
                            <span className="bg-[color:var(--t-accent-soft)]/60 text-[color:var(--t-accent)] font-semibold text-[12px] px-2 py-0.5 rounded-full mt-2">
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
      </div>

      <div className="nid-joiner-status bg-[color:var(--t-card)] p-3.5 rounded-2xl border border-[color:var(--t-line)] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[15px] font-medium text-[color:var(--t-ink-2)]">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${frontImage && backImage ? "bg-emerald-600" : "bg-red-500"}`}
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
            className="px-4 py-2 border border-[color:var(--t-line)] text-[color:var(--t-ink)] text-[15px] font-bold rounded-xl hover:bg-[color:var(--t-hover)] transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
          >
            <NidT>{"Reset\n          "}</NidT>
          </button>

          <button
            onClick={handlePrint}
            disabled={
              (!frontImage && !backImage) ||
              isPreparingPrint ||
              isGeneratingPdf ||
              processingSide !== null
            }
            className={`px-4 py-2 text-[15px] font-bold rounded-xl flex items-center gap-1.5 border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 ${
              frontImage || backImage
                ? "border-[color:var(--t-accent)] bg-[#FEF2F2] text-[color:var(--t-accent-dark)] hover:bg-[#FEE2E2] cursor-pointer active:scale-[0.98]"
                : "border-[color:var(--t-line)] bg-[color:var(--t-card-2)] text-[#9A8A6C] opacity-70 cursor-not-allowed"
            } ${isPreparingPrint ? "opacity-75 !cursor-wait" : ""}`}
          >
            {isPreparingPrint ? (
              <>
                <RefreshCw size={14} className="animate-spin" />
                <span>
                  <NidT>{"Preparing..."}</NidT>
                </span>
              </>
            ) : (
              <>
                <Printer size={15} />
                <span>
                  <NidT>{"Print"}</NidT>
                </span>
              </>
            )}
          </button>

          <button
            onClick={handleCreatePdf}
            disabled={
              (!frontImage && !backImage) ||
              isGeneratingPdf ||
              processingSide !== null
            }
            className={`px-5 py-2 text-[15px] font-bold rounded-xl flex items-center gap-1.5 transition-all ${
              frontImage || backImage
                ? "bg-[color:var(--t-accent)] text-white shadow-sm hover:bg-[color:var(--t-accent)] cursor-pointer"
                : "bg-[color:var(--t-accent)] text-white opacity-70 cursor-not-allowed"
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

    </div>
  );
}
