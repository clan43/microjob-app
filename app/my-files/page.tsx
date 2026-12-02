"use client";
import { useI18n } from "@/components/i18n/I18nProvider";
import { useActiveBrand } from "@/app/_components/useActiveBrand";
import { useUserBrand } from "@/app/_components/UserBrandProvider";
import { replaceUserBrandInText } from "@/app/_lib/userBrandText";
import { translateText } from "@/lib/i18n";
import { useState, useEffect, useMemo } from "react";
import usePageLoaderHold from "@/app/_components/usePageLoaderHold";
import RetentionNotice from "@/app/_components/RetentionNotice";
import Link from "next/link";
import {
  ImageIcon,
  Printer,
  ClipboardList,
  Sparkles,
  SlidersHorizontal,
  LayoutTemplate,
  Palette,
  Layers,
  LayoutGrid,
  Search,
  X,
  ArrowRight,
  Download,
  Wrench,
  FileText,
  Type,
  Video,
  GraduationCap,
  Eye,
  Pencil,
  Trash2,
  Check,
  Loader2,
  type LucideIcon,
} from "lucide-react";
import DashboardNavbar from "../dashboard/_components/DashboardNavbar";
import { getClientSession } from "@/lib/clientAuth";
import {
  getCachedMyFilesData,
  getMyFilesThumbnailUrl,
  refreshMyFilesData,
  removeCachedMyFilesItem,
} from "./myFilesData";
import { blockImageMenu } from "@/app/_lib/imageProtect";
import { downloadFile } from "@/app/_lib/downloadFile";
import ProtectedImage from "@/app/ai-editor/_components/ProtectedImage";

/* ------------------------------------------------------------------ */
/* Page-specific, context-aware English ↔ Bangla translations       */
/* ------------------------------------------------------------------ */
const PAGE_BN: Record<string, string> = {
  "· ": "· ",
  "All types": "সব ধরনের",
  Image: "ছবি",
  Text: "লেখা",
  Video: "ভিডিও",
  General: "সাধারণ",
  Educational: "শিক্ষামূলক",
  "Generated Images": "তৈরি করা ছবি",
  "Search images by filename": "ফাইলের নাম দিয়ে ছবি খুঁজুন",
  "No images yet": "এখনও কোনো ছবি নেই",
  "Your edited and generated images will appear here.":
    "আপনার সম্পাদিত ও তৈরি করা ছবিগুলো এখানে দেখা যাবে।",
  "AI Photo Edit": "এআই ছবি সম্পাদনা",
  "Images from AI Photo Edit will appear here once you create them.":
    "এআই ছবি সম্পাদনা থেকে তৈরি করা ছবিগুলো তৈরি করার পর এখানে দেখা যাবে।",
  "Open AI Editor": "এআই এডিটর খুলুন",
  "Manually Edited": "ম্যানুয়ালি সম্পাদিত",
  "Images from the Manual Editor will appear here once you create them.":
    "ম্যানুয়াল এডিটর থেকে তৈরি করা ছবিগুলো তৈরি করার পর এখানে দেখা যাবে।",
  "Open Manual Editor": "ম্যানুয়াল এডিটর খুলুন",
  "AI Template Generated": "এআই টেমপ্লেট থেকে তৈরি",
  "Images made from AI templates will appear here once you create them.":
    "এআই টেমপ্লেট থেকে তৈরি করা ছবিগুলো তৈরি করার পর এখানে দেখা যাবে।",
  "Browse AI Templates": "এআই টেমপ্লেট দেখুন",
  "AI Design Generated": "এআই ডিজাইন থেকে তৈরি",
  "Logos, banners and other designs made with AI Design will appear here once you create them.":
    "এআই ডিজাইন দিয়ে বানানো লোগো, ব্যানার ও অন্যান্য ডিজাইন তৈরি করার পর এখানে দেখা যাবে।",
  "Open AI Design": "এআই ডিজাইন খুলুন",
  "Bulk Photo Edit": "একসঙ্গে অনেক ছবি সম্পাদনা",
  "Images from Bulk Photo Edit will appear here once you create them.":
    "একসঙ্গে অনেক ছবি সম্পাদনা করে তৈরি করা ছবিগুলো এখানে দেখা যাবে।",
  "Print Media": "প্রিন্ট ডিজাইন",
  "Search print media by name": "নাম দিয়ে প্রিন্ট ডিজাইন খুঁজুন",
  "No print media yet": "এখনও কোনো প্রিন্ট ডিজাইন নেই",
  "Posters, cards and other print designs you create will be saved here.":
    "আপনার তৈরি পোস্টার, কার্ড ও অন্যান্য প্রিন্ট ডিজাইন এখানে সংরক্ষিত হবে।",
  "Browse Print Media": "প্রিন্ট ডিজাইন দেখুন",
  "Continue editing": "সম্পাদনা চালিয়ে যান",
  "Question Papers": "প্রশ্নপত্র",
  "Search question papers by name": "নাম দিয়ে প্রশ্নপত্র খুঁজুন",
  "No question papers yet": "এখনও কোনো প্রশ্নপত্র নেই",
  "Question papers you create will be saved here.":
    "আপনার তৈরি প্রশ্নপত্র এখানে সংরক্ষিত হবে।",
  "Create Question Paper": "প্রশ্নপত্র তৈরি করুন",
  "Clear search": "সার্চ পরিষ্কার করুন",
  "Search files": "ফাইল খুঁজুন",
  "Sort files": "ফাইল সাজান",
  "Newest first": "নতুনগুলো আগে",
  "Oldest first": "পুরোনোগুলো আগে",
  Download: "ডাউনলোড",
  "Close preview": "প্রিভিউ বন্ধ করুন",
  Close: "বন্ধ করুন",
  "Preview not available": "প্রিভিউ দেখা যাচ্ছে না",
  "This file type cannot be displayed directly in the browser.":
    "এই ধরনের ফাইল সরাসরি ব্রাউজারে দেখানো যায় না।",
  "Open file": "ফাইল খুলুন",
  "Loading your files": "আপনার ফাইলগুলো লোড হচ্ছে",
  "Loading tool files": "টুলের ফাইলগুলো লোড হচ্ছে",
  "My Files": "আমার ফাইল",
  "Everything you make with Seba Lagbe — edited photos, templates, print designs and question papers — is saved here.":
    "‘সেবা লাগবে’-তে আপনার তৈরি করা সবকিছু—সম্পাদিত ছবি, টেমপ্লেট, প্রিন্ট ডিজাইন ও প্রশ্নপত্র—এখানে সংরক্ষিত থাকে।",
  "Files are deleted automatically after 30 days, so download what you need before then.":
    "৩০ দিন পর ফাইলগুলো স্বয়ংক্রিয়ভাবে মুছে যায়। তাই প্রয়োজনীয় ফাইল তার আগেই ডাউনলোড করে নিন।",
  "Seba Lagbe Tools Files": "সেবা লাগবে টুলসের ফাইল",
  "Seba Lagbe Tools files": "সেবা লাগবে টুলসের ফাইল",
  "File categories": "ফাইলের ধরনসমূহ",
  "My files": "আমার ফাইল",
  "Showing results from": "ফলাফল দেখানো হচ্ছে",
  "No matching results": "কোনো মিল পাওয়া যায়নি",
  "We couldn't find any file with that name. Try a different word.":
    "ওই নামে কোনো ফাইল পাওয়া যায়নি। অন্য কোনো শব্দ দিয়ে খুঁজে দেখুন।",
  "No tool files yet": "এখনও কোনো টুল ফাইল নেই",
  "Choose a tool from Seba Lagbe Tools and press Save. Your file will appear here.":
    "সেবা লাগবে টুলস থেকে যেকোনো টুল ব্যবহার করে Save চাপুন। আপনার ফাইল এখানে দেখা যাবে।",
  "Search by file or tool name": "ফাইল বা টুলের নাম দিয়ে খুঁজুন",
  "Search tool files": "টুলের ফাইল খুঁজুন",
  "Filter by file type": "ফাইলের ধরন দিয়ে ফিল্টার করুন",
  "Files saved from Seba Lagbe Tools — such as scanned documents, compressed PDFs, and resized photos — appear here.":
    "সেবা লাগবে টুলস থেকে সেভ করা ফাইল—যেমন স্ক্যান করা ডকুমেন্ট, কমপ্রেস করা PDF বা সাইজ পরিবর্তন করা ছবি—এখানে দেখা যাবে।",
  "Close Seba Lagbe Tools sidebar": "সেবা লাগবে টুলসের পাশের প্যানেল বন্ধ করুন",
  "Browse Seba Lagbe Tools": "সেবা লাগবে টুলস দেখুন",
  Delete: "মুছুন",
  View: "দেখুন",
  "Delete this file?": "এই ফাইলটি মুছে ফেলবেন?",
  "This action will permanently remove the saved file.":
    "এই কাজটি করলে সংরক্ষিত ফাইলটি স্থায়ীভাবে মুছে যাবে।",
  Cancel: "বাতিল",
  "Deleting…": "মুছে ফেলা হচ্ছে…",
  "Loading…": "লোড হচ্ছে…",
  "Failed to delete the file. Please try again.":
    "ফাইলটি মুছে ফেলা যায়নি। আবার চেষ্টা করুন।",
  "Failed to load My Files:": "আমার ফাইল লোড করা যায়নি:",
  "My Files authentication error:": "আমার ফাইলের অথেনটিকেশন ত্রুটি:",
  "Authentication required.": "অথেনটিকেশন প্রয়োজন।",
  "Invalid user session.": "ইউজার সেশন সঠিক নয়।",
  "Invalid or expired token.": "টোকেনটি সঠিক নয় বা এর মেয়াদ শেষ হয়েছে।",
  "A file URL is required.": "ফাইলের URL প্রয়োজন।",
  "Valid My Files item ID is required.": "সঠিক My Files আইডি প্রয়োজন।",
  "File not found.": "ফাইলটি পাওয়া যায়নি।",
  "Failed to load saved files.": "সংরক্ষিত ফাইলগুলো লোড করা যায়নি।",
  "Failed to save file.": "ফাইলটি সেভ করা যায়নি।",
  "File deleted successfully.": "ফাইলটি সফলভাবে মুছে ফেলা হয়েছে।",
  "Couldn't find any file with that name.": "ওই নামে কোনো ফাইল পাওয়া যায়নি।",
  Save: "সেভ করুন",
  Select: "সিলেক্ট করুন",
  "Select all": "সব সিলেক্ট করুন",
  "Deselect all": "সব বাদ দিন",
  "Cancel selection": "সিলেকশন বাতিল",
  "Delete selected": "সিলেক্ট করাগুলো মুছুন",
  "Delete selected files?": "সিলেক্ট করা ফাইলগুলো মুছে ফেলবেন?",
  "Some files could not be deleted. Please try again.":
    "কিছু ফাইল মুছে ফেলা যায়নি। আবার চেষ্টা করুন।",
};

function translatePageText(value: unknown, locale: "en" | "bn"): string {
  const text = String(value ?? "").trim();
  const normalized = text.replace(/\s+/g, " ").trim();
  if (locale !== "bn") return normalized;
  if (PAGE_BN[normalized]) return PAGE_BN[normalized];
  if (/^Showing results from /i.test(normalized)) {
    const label = normalized.replace(/^Showing results from /i, "");
    return `ফলাফল দেখানো হচ্ছে: ${translatePageText(label, locale)}`;
  }
  if (/^No (.+) files yet$/i.test(normalized)) {
    const label = normalized.replace(/^No (.+) files yet$/i, "$1");
    return `${translatePageText(label, locale)}-এর কোনো ফাইল নেই`;
  }
  if (/^Files you save from (.+) tools will appear here\.$/i.test(normalized)) {
    const label = normalized.replace(
      /^Files you save from (.+) tools will appear here\.$/i,
      "$1",
    );
    return `${translatePageText(label, locale)} টুল থেকে সেভ করা ফাইলগুলো এখানে দেখা যাবে।`;
  }
  if (/^\d+ selected$/i.test(normalized))
    return `${normalized.split(" ")[0]}টি সিলেক্ট করা হয়েছে`;
  if (/^Delete \d+ files$/i.test(normalized))
    return `${normalized.split(" ")[1]}টি ফাইল মুছুন`;
  if (/^Deleting \d+ \/ \d+…$/.test(normalized)) {
    const m = normalized.match(/^Deleting (\d+) \/ (\d+)…$/)!;
    return `মুছে ফেলা হচ্ছে ${m[1]} / ${m[2]}…`;
  }
  if (/^\d+ files will be permanently removed\.$/i.test(normalized))
    return `${normalized.split(" ")[0]}টি ফাইল স্থায়ীভাবে মুছে যাবে।`;
  if (/^Preview (.+)$/i.test(normalized))
    return `প্রিভিউ: ${normalized.slice(8)}`;
  if (/^View (.+)$/i.test(normalized)) return `দেখুন: ${normalized.slice(5)}`;
  if (/^Download (.+)$/i.test(normalized))
    return `ডাউনলোড: ${normalized.slice(9)}`;
  if (/^Delete (.+)$/i.test(normalized)) return `মুছুন: ${normalized.slice(7)}`;
  if (/^\d+ file$/i.test(normalized) || /^\d+ files$/i.test(normalized)) {
    return `${normalized.split(" ")[0]}টি ফাইল`;
  }
  if (/^\d+%$/.test(normalized)) return normalized;
  const shared = translateText(normalized, locale);
  return shared || normalized;
}

function T({ children }: { children: React.ReactNode }) {
  const { locale } = useI18n();
  const userBrand = useActiveBrand();
  if (typeof children === "string" || typeof children === "number") {
    const text = translatePageText(children, locale);
    // Branding Unlock: show the user's own brand name instead of the platform name.
    return <>{userBrand.on && userBrand.name ? replaceUserBrandInText(text, userBrand.name, userBrand.brand?.website || "") : text}</>;
  }
  return <>{children}</>;
}
/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */
type CategoryId =
  | "generated-images"
  | "ai-photo-edit"
  | "manually-edited"
  | "ai-template-generated"
  | "ai-design-generated"
  | "bulk-photo-edit"
  | "print-media"
  | "question-papers";
type SortOrder = "newest" | "oldest";
// মাঝখানের My Files-এর একটা সেভ করা ফাইল। category = কোন টুল থেকে এসেছে।
interface FileItem {
  id: string;
  name: string;
  category: Exclude<CategoryId, "generated-images">;
  createdAt: string; // ISO date string
  url?: string; // ছবি/ফাইলের লিংক (ডাউনলোডের জন্যও)
  templateId?: number; // শুধু প্রিন্ট ডিজাইনের জন্য: কোন টেমপ্লেট থেকে, যাতে আবার এডিটরে খোলা যায়
}
type ToolGroupId =
  | "all"
  | "pdf"
  | "image"
  | "text"
  | "video"
  | "general"
  | "educational";
// Seba Lagbe Tools-এ সেভ হওয়া একটা ফাইল (যেমন Document Scanner থেকে স্ক্যান করা ডকুমেন্ট)
interface ToolFile {
  id: string;
  name: string;
  toolName: string; // যেমন "Document Scanner"
  group: Exclude<ToolGroupId, "all">;
  createdAt: string;
  url?: string;
}
const TOOL_GROUPS: {
  id: ToolGroupId;
  label: string;
  icon: LucideIcon;
}[] = [
  { id: "all", label: "All types", icon: LayoutGrid },
  { id: "pdf", label: "PDF", icon: FileText },
  { id: "image", label: "Image", icon: ImageIcon },
  { id: "text", label: "Text", icon: Type },
  { id: "video", label: "Video", icon: Video },
  { id: "general", label: "General", icon: Wrench },
  { id: "educational", label: "Educational", icon: GraduationCap },
];
interface CategoryTab {
  id: CategoryId;
  label: string;
  icon: LucideIcon;
  searchPlaceholder: string;
  emptyTitle: string;
  emptyText: string;
  ctaLabel?: string;
  ctaHref?: string;
}
// Branding Unlock: ট্যাবগুলো উপরের মেনুর যে আইটেমের, সেই আইটেমের নিজস্ব নাম এখানেও দেখাবে
const TAB_NAV_ID: Partial<Record<CategoryId, string>> = {
  "ai-photo-edit": "ai-editor",
  "manually-edited": "manual-editor",
  "ai-template-generated": "ai-template",
  "ai-design-generated": "ai-design",
  "bulk-photo-edit": "bulk-photo-edit",
  "print-media": "print-media",
  "question-papers": "question-papers",
};
const CATEGORY_TABS: CategoryTab[] = [
  {
    id: "generated-images",
    label: "Generated Images",
    icon: ImageIcon,
    searchPlaceholder: "Search images by filename",
    emptyTitle: "No images yet",
    emptyText: "Your edited and generated images will appear here.",
  },
  {
    id: "ai-photo-edit",
    label: "AI Photo Edit",
    icon: Sparkles,
    searchPlaceholder: "Search images by filename",
    emptyTitle: "No images yet",
    emptyText:
      "Images from AI Photo Edit will appear here once you create them.",
    ctaLabel: "Open AI Editor",
    ctaHref: "/ai-editor",
  },
  {
    id: "manually-edited",
    label: "Manually Edited",
    icon: SlidersHorizontal,
    searchPlaceholder: "Search images by filename",
    emptyTitle: "No images yet",
    emptyText:
      "Images from the Manual Editor will appear here once you create them.",
    ctaLabel: "Open Manual Editor",
    ctaHref: "/manual-editor",
  },
  {
    id: "ai-template-generated",
    label: "AI Template Generated",
    icon: LayoutTemplate,
    searchPlaceholder: "Search images by filename",
    emptyTitle: "No images yet",
    emptyText:
      "Images made from AI templates will appear here once you create them.",
    ctaLabel: "Browse AI Templates",
    ctaHref: "/ai-template",
  },
  {
    id: "ai-design-generated",
    label: "AI Design Generated",
    icon: Palette,
    searchPlaceholder: "Search images by filename",
    emptyTitle: "No images yet",
    emptyText:
      "Logos, banners and other designs made with AI Design will appear here once you create them.",
    ctaLabel: "Open AI Design",
    ctaHref: "/ai-design",
  },
  {
    id: "bulk-photo-edit",
    label: "Bulk Photo Edit",
    icon: Layers,
    searchPlaceholder: "Search images by filename",
    emptyTitle: "No images yet",
    emptyText:
      "Images from Bulk Photo Edit will appear here once you create them.",
  },
  {
    id: "print-media",
    label: "Print Media",
    icon: Printer,
    searchPlaceholder: "Search print media by name",
    emptyTitle: "No print media yet",
    emptyText:
      "Posters, cards and other print designs you create will be saved here.",
    ctaLabel: "Browse Print Media",
    ctaHref: "/print-media",
  },
  {
    id: "question-papers",
    label: "Question Papers",
    icon: ClipboardList,
    searchPlaceholder: "Search question papers by name",
    emptyTitle: "No question papers yet",
    emptyText: "Question papers you create will be saved here.",
    ctaLabel: "Create Question Paper",
    ctaHref: "/questions-create/create",
  },
];
// "Generated Images" ট্যাবে এই চারটা টুলের সব ছবি একসাথে দেখাবে
const IMAGE_CATEGORY_IDS: CategoryId[] = [
  "ai-photo-edit",
  "manually-edited",
  "ai-template-generated",
  "ai-design-generated",
  "bulk-photo-edit",
];
// সেভ করা প্রিন্ট ডিজাইন আবার এডিটরে খোলার লিংক
function getContinueEditingHref(item: FileItem): string | null {
  if (item.category !== "print-media" || !item.templateId) return null;
  return `/print-media/editor/${item.templateId}?file=${encodeURIComponent(item.id)}`;
}
// প্রিভিউ দেখানো যাবে এমন ফাইল: জেনারেটেড ছবি + প্রিন্ট ডিজাইনের প্রিভিউ
function isPreviewableFile(item: FileItem): boolean {
  return (
    Boolean(item.url) &&
    (IMAGE_CATEGORY_IDS.includes(item.category) || item.category === "print-media")
  );
}
function belongsToTab(item: FileItem, tabId: CategoryId): boolean {
  if (tabId === "generated-images")
    return IMAGE_CATEGORY_IDS.includes(item.category);
  return item.category === tabId;
}
function matchesQuery(name: string, query: string): boolean {
  return name.toLowerCase().includes(query);
}
function formatDate(iso: string, locale: "en" | "bn" = "en"): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(locale === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
function sortByDate<
  T extends {
    createdAt: string;
  },
>(list: T[], order: SortOrder): T[] {
  const dir = order === "newest" ? -1 : 1;
  return [...list].sort(
    (a, b) =>
      dir * (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
  );
}
/* ------------------------------------------------------------------ */
/* Shared styles & small pieces                                        */
/* ------------------------------------------------------------------ */
const fieldBase =
  "h-10 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] text-base text-[color:var(--t-ink)] outline-none transition-colors duration-150 hover:border-[color:var(--t-muted-2)] focus:border-[color:var(--t-accent)] focus:ring-2 focus:ring-[color:var(--t-accent)]/20";
const primaryBtn =
  "inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[color:var(--t-accent)] px-4 text-base font-semibold text-white transition-all duration-150 hover:bg-[color:var(--t-accent-dark)] active:bg-[color:var(--t-accent-darker)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40";
const secondaryBtn =
  "inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[color:var(--t-accent-border)] bg-[color:var(--t-card)] px-4 text-base font-semibold text-[color:var(--t-accent-dark)] transition-all duration-150 hover:bg-[color:var(--t-accent-soft)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40";
function SearchBox({
  value,
  onChange,
  onClear,
  placeholder,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  onClear: () => void;
  placeholder: string;
  label: string;
}) {
  return (
    <div className="relative min-w-0 flex-1">
      <Search
        size={15}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[color:var(--t-muted)]"
      />
      <input
        type="text"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${fieldBase} w-full pl-9 pr-8 placeholder:text-[color:var(--t-muted-2)]`}
      />
      {value && (
        <button
          type="button"
          onClick={onClear}
          aria-label="সার্চ পরিষ্কার করুন"
          className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded text-[color:var(--t-muted)] hover:text-[color:var(--t-ink)]"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}
function getToolFilePreviewKind(
  file: ToolFile,
): "image" | "pdf" | "video" | "text" | "other" {
  const value = `${file.name} ${file.url || ""}`.toLowerCase();
  if (value.includes("data:application/pdf") || /\.pdf(?:$|[?#])/.test(value)) {
    return "pdf";
  }
  if (
    value.includes("data:image/") ||
    /\.(?:png|jpe?g|webp|gif|bmp|svg)(?:$|[?#])/.test(value)
  ) {
    return "image";
  }
  if (
    value.includes("data:video/") ||
    /\.(?:mp4|webm|mov|m4v|ogg)(?:$|[?#])/.test(value)
  ) {
    return "video";
  }
  if (
    value.includes("data:text/") ||
    /\.(?:txt|csv|json|xml|html)(?:$|[?#])/.test(value)
  ) {
    return "text";
  }
  return "other";
}
function ToolFilePreviewModal({
  file,
  onClose,
}: {
  file: ToolFile;
  onClose: () => void;
}) {
  const kind = getToolFilePreviewKind(file);
  const { locale } = useI18n();
  const previewable = ["image", "pdf", "video", "text"].includes(kind);
  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[color:var(--k-2A2117)]/75 p-2 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={translatePageText(`Preview ${file.name}`, locale)}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-[color:var(--t-bg-3)] shadow-xl">
        <div className="flex shrink-0 items-center gap-2 border-b border-[color:var(--t-line)] px-3 py-3 sm:gap-3 sm:px-5">
          <div className="min-w-0 flex-1">
            <p
              className="truncate text-base font-semibold text-[color:var(--t-ink)]"
              title={file.name}
            >
              {file.name}
            </p>
            <p className="truncate text-sm text-[color:var(--t-muted)]">
              <T>{file.toolName}</T>
              <T>{"\u00B7 "}</T>
              {formatDate(file.createdAt, locale)}
            </p>
          </div>

          <a
            href={file.url}
            download={file.name}
            onClick={(e) => {
              e.preventDefault();
              void downloadFile(file.url, file.name);
            }}
            className={`${secondaryBtn} shrink-0 !px-2.5 sm:!px-4`}
          >
            <Download size={15} />
            <span className="hidden sm:inline">
              <T>{"Download"}</T>
            </span>
          </a>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[color:var(--t-muted)] hover:bg-[color:var(--t-hover)] hover:text-[color:var(--t-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
            aria-label={translatePageText("Close preview", locale)}
            title={translatePageText("Close", locale)}
          >
            <X size={18} />
          </button>
        </div>

        <div className="scroll flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[color:var(--t-card-3)] p-3 sm:p-6">
          {kind === "image" && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <ProtectedImage
              src={file.url}
              alt={file.name}
              className="max-h-[calc(92dvh-110px)] max-w-full object-contain"
            />
          )}

          {kind === "pdf" && (
            <iframe
              src={file.url}
              title={file.name}
              className="h-[calc(92dvh-110px)] w-full rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)]"
            />
          )}

          {kind === "video" && (
            <video
              src={file.url}
              controls
              playsInline
              className="max-h-[calc(92dvh-110px)] max-w-full rounded-xl bg-black"
            />
          )}

          {kind === "text" && (
            <iframe
              src={file.url}
              title={file.name}
              className="h-[calc(92dvh-110px)] w-full rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)]"
            />
          )}

          {!previewable && (
            <div className="w-full max-w-md rounded-lg border border-dashed border-[color:var(--t-muted-2)] bg-[color:var(--t-card)] px-6 py-10 text-center">
              <FileText
                size={28}
                strokeWidth={1.5}
                className="mx-auto text-[color:var(--t-muted)]"
              />
              <h3 className="mt-3 text-base font-semibold text-[color:var(--t-ink)]">
                <T>{"Preview not available\n              "}</T>
              </h3>
              <p className="mt-1 text-base text-[color:var(--t-muted)]">
                <T>
                  {
                    "This file type cannot be displayed directly in the browser.\n              "
                  }
                </T>
              </p>
              <a
                href={file.url}
                target="_blank"
                rel="noreferrer"
                className={`${primaryBtn} mt-4`}
              >
                <T>{"Open file\n                "}</T>
                <ArrowRight size={14} />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
function SortSelect({
  value,
  onChange,
  className = "",
}: {
  value: SortOrder;
  onChange: (v: SortOrder) => void;
  className?: string;
}) {
  const { locale } = useI18n();
  return (
    <select
      aria-label={translatePageText("Sort files", locale)}
      value={value}
      onChange={(e) => onChange(e.target.value as SortOrder)}
      className={`${fieldBase} cursor-pointer px-2.5 ${className}`}
    >
      <option value="newest">
        <T>{"Newest first"}</T>
      </option>
      <option value="oldest">
        <T>{"Oldest first"}</T>
      </option>
    </select>
  );
}
/* ------------------------------------------------------------------ */
/* Scan animation (লোডিং-এর সময়) + zoom scale                          */
/* ------------------------------------------------------------------ */
const SCAN_CSS = `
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
.scroll::-webkit-scrollbar { width: 12px; }
.scroll::-webkit-scrollbar-track { background: rgba(148,163,184,0.18); border-radius: 999px; margin: 10px 0; }
.scroll::-webkit-scrollbar-thumb { background: linear-gradient(180deg,var(--t-accent-light),var(--t-accent)); border-radius: 999px; border: 3px solid var(--t-bg-3); min-height: 48px; }
.scroll::-webkit-scrollbar-thumb:hover { background: linear-gradient(180deg,#EF4444,var(--t-accent-dark)); }
@keyframes mf-scan { 0% { left: -200px; } 100% { left: 100%; } }
@keyframes mf-wipe {
  from { clip-path: inset(0 100% 0 0); opacity: 0.35; }
  to { clip-path: inset(0 0 0 0); opacity: 1; }
}
@keyframes mf-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.55; } }
@media (prefers-reduced-motion: reduce) {
  .mf-scan-bar { animation: none !important; opacity: 0; }
  .mf-wipe { animation: none !important; }
}
`;
function ScanOverlay() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
    >
      <div
        className="mf-scan-bar absolute inset-y-0 w-[200px]"
        style={{
          left: -200,
          background:
            "linear-gradient(to right, color-mix(in srgb, var(--t-accent) 0%, transparent) 0%, color-mix(in srgb, var(--t-accent) 8%, transparent) 65%, color-mix(in srgb, var(--t-accent) 22%, transparent) 100%)",
          borderRight: "2px solid color-mix(in srgb, var(--t-accent) 80%, transparent)",
          boxShadow: "6px 0 20px color-mix(in srgb, var(--t-accent) 25%, transparent)",
          animation: "mf-scan 1.6s cubic-bezier(0.45, 0, 0.25, 1) infinite",
        }}
      />
    </div>
  );
}
function ScanSkeletonGrid({ count = 12 }: { count?: number }) {
  const { locale } = useI18n();
  return (
    <div
      role="status"
      aria-label={translatePageText("Loading your files", locale)}
      className="relative"
    >
      <div className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] sm:gap-4 xl:grid-cols-[repeat(auto-fill,minmax(210px,1fr))]">
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            className="overflow-hidden rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)]"
          >
            <div
              className="flex aspect-[4/3] items-center justify-center bg-[color:var(--t-card-3)]"
              style={{ animation: "mf-pulse 1.8s ease-in-out infinite" }}
            >
              <ImageIcon
                size={26}
                strokeWidth={1.4}
                className="text-[color:var(--t-line-2)]"
              />
            </div>
            <div className="space-y-1.5 px-3 py-3">
              <div className="h-3 w-3/4 rounded bg-[color:var(--t-card-3)]" />
              <div className="h-2.5 w-1/3 rounded bg-[color:var(--t-card-3)]" />
            </div>
          </div>
        ))}
      </div>
      <ScanOverlay />
    </div>
  );
}
function ScanSkeletonList({ count = 6 }: { count?: number }) {
  const { locale } = useI18n();
  return (
    <div
      role="status"
      aria-label={translatePageText("Loading tool files", locale)}
      className="relative"
    >
      <ul className="divide-y divide-[color:var(--t-line)]">
        {Array.from({ length: count }).map((_, i) => (
          <li key={i} className="flex items-center gap-3 px-4 py-3">
            <span className="h-9 w-9 shrink-0 rounded-xl bg-[color:var(--t-card-3)]" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="h-3 w-2/3 rounded bg-[color:var(--t-card-3)]" />
              <div className="h-2.5 w-1/2 rounded bg-[color:var(--t-card-3)]" />
            </div>
            <span className="h-6 w-6 shrink-0 rounded bg-[color:var(--t-card-3)]" />
          </li>
        ))}
      </ul>
      <ScanOverlay />
    </div>
  );
}
// জুম-আউট / বড় স্ক্রিনে ন্যাভবারের সাথে মিলিয়ে কন্টেন্ট আনুপাতিক বড় হয় — এখন CSS দিয়ে
// (globals.css: html[data-nav-scaled] .page-zoom / .page-zoom-fill). মান বসায় PrePaintScript +
// DashboardNavbar, তাই রিলোডে প্রথম ফ্রেমেই সঠিক মাপ, কোনো state/JS-এর জন্য অপেক্ষা নেই।
/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function MyFilesPage() {
  const { locale } = useI18n();
  const { active: navBrandActive, navLabels } = useUserBrand();
  // ইউজারের দেওয়া নাম (শুধু ব্র্যান্ডিং চালু থাকলে); না থাকলে খালি, তখন আগের নামই দেখায়
  const customNavName = (navId: string | undefined): string => {
    if (!navBrandActive || !navId) return "";
    return navLabels.find((entry) => entry.navId === navId)?.customName ?? "";
  };
  const customTabName = (id: string): string => customNavName(TAB_NAV_ID[id as CategoryId]);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  // মাঝখান: My Files
  const [activeTab, setActiveTab] = useState<CategoryId>("generated-images");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sort, setSort] = useState<SortOrder>("newest");
  const [switchNotice, setSwitchNotice] = useState<CategoryId | "">("");
  // Seba Lagbe Tools ফাইল: এখন আলাদা সাইডবার নয়, ট্যাবের সারির শেষে একটা ট্যাব
  const [toolsTab, setToolsTab] = useState<boolean>(false);
  const [toolGroup, setToolGroup] = useState<ToolGroupId>("all");
  const [toolSearch, setToolSearch] = useState<string>("");
  const [toolSort, setToolSort] = useState<SortOrder>("newest");
  const [files, setFiles] = useState<FileItem[]>([]);
  const [toolFiles, setToolFiles] = useState<ToolFile[]>([]);
  const [filesLoading, setFilesLoading] = useState<boolean>(true);
  // Reload: the premium page loader stays up until the files are loaded (no skeleton).
  usePageLoaderHold(filesLoading);
  // Image preview + delete state
  const [previewFile, setPreviewFile] = useState<FileItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FileItem | null>(null);
  const [deletingFileId, setDeletingFileId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string>("");
  const [previewToolFile, setPreviewToolFile] = useState<ToolFile | null>(null);
  // একসাথে অনেক ফাইল সিলেক্ট করে ডিলিট
  const [selectMode, setSelectMode] = useState<boolean>(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState<boolean>(false);
  const [bulkDeleting, setBulkDeleting] = useState<boolean>(false);
  const [bulkProgress, setBulkProgress] = useState<{
    done: number;
    total: number;
  }>({ done: 0, total: 0 });
  const [bulkError, setBulkError] = useState<string>("");
  // Check auth first, then hydrate instantly from the in-memory cache when the
  // navbar has already prefetched the user's files. Revalidate quietly in the
  // background so recent uploads/deletions still appear without stale UI delay.
  useEffect(() => {
    let mounted = true;
    const applyData = (data: { files: unknown[]; toolFiles: unknown[] }) => {
      if (!mounted) return;
      setFiles(Array.isArray(data.files) ? (data.files as FileItem[]) : []);
      setToolFiles(
        Array.isArray(data.toolFiles) ? (data.toolFiles as ToolFile[]) : [],
      );
      setFilesLoading(false);
    };

    void getClientSession()
      .then(async (session) => {
        if (!mounted) return;
        if (!session.authenticated) {
          window.location.replace("/login?callbackUrl=%2Fmy-files");
          return;
        }
        setIsAuthenticated(true);

        const cachedData = getCachedMyFilesData();
        if (cachedData) {
          applyData(cachedData);
          // Show cached thumbnails immediately, then refresh in the background.
          void refreshMyFilesData()
            .then((freshData) => applyData(freshData))
            .catch((error) =>
              console.error("Failed to refresh My Files:", error),
            );
          return;
        }

        try {
          const data = await refreshMyFilesData();
          applyData(data);
        } catch (error) {
          console.error("Failed to load My Files:", error);
          if (mounted) setFilesLoading(false);
        }
      })
      .catch((error) => {
        console.error("My Files authentication error:", error);
        if (mounted) setFilesLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);
  // /my-files?tab=print-media (সেভ পপআপ থেকে) হলে সরাসরি ওই ট্যাব খুলবে
  useEffect(() => {
    try {
      const tab = new URLSearchParams(window.location.search).get("tab");
      if (tab === "tool-files") {
        setToolsTab(true);
        return;
      }
      const target = CATEGORY_TABS.find((t) => t.id === tab);
      if (target) setActiveTab(target.id);
    } catch {
      // ignore: the default tab is fine
    }
  }, []);
  // মডাল খোলা থাকলে পেছনের পেজ স্ক্রল বন্ধ + Escape চাপলে বন্ধ হবে
  useEffect(() => {
    if (!(previewFile || previewToolFile || deleteTarget || bulkConfirmOpen))
      return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (bulkConfirmOpen) {
        if (!bulkDeleting) {
          setBulkConfirmOpen(false);
          setBulkError("");
        }
      } else if (deleteTarget) {
        if (!deletingFileId) {
          setDeleteTarget(null);
          setDeleteError("");
        }
      } else if (previewToolFile) setPreviewToolFile(null);
      else if (previewFile) setPreviewFile(null);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [
    previewFile,
    previewToolFile,
    deleteTarget,
    deletingFileId,
    bulkConfirmOpen,
    bulkDeleting,
  ]);
  // সার্চ করলে: বর্তমান ট্যাবে না পেলে, যে ট্যাবে ফাইলটা আছে সেখানে অটো চলে যাবে
  useEffect(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    const hasMatch = (tabId: CategoryId) =>
      files.some((f) => belongsToTab(f, tabId) && matchesQuery(f.name, q));
    if (hasMatch(activeTab)) return;
    const target = CATEGORY_TABS.find(
      (t) => t.id !== "generated-images" && hasMatch(t.id),
    );
    if (target) {
      setActiveTab(target.id);
      setSwitchNotice(target.id);
    }
    // শুধু সার্চ লেখা বদলালেই চালাতে চাই, ট্যাব বদলালে না
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery]);
  const currentTab =
    CATEGORY_TABS.find((t) => t.id === activeTab) ?? CATEGORY_TABS[0];
  const hasSearch = searchQuery.trim() !== "";
  const hasToolSearch = toolSearch.trim() !== "";
  // প্রতিটা ট্যাবে কয়টা ফাইল আছে (ট্যাবের পাশে ছোট করে দেখাবে)
  const tabCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    CATEGORY_TABS.forEach((t) => {
      counts[t.id] = files.filter((f) => belongsToTab(f, t.id)).length;
    });
    return counts;
  }, [files]);
  const visibleFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortByDate(
      files.filter(
        (f) => belongsToTab(f, activeTab) && (!q || matchesQuery(f.name, q)),
      ),
      sort,
    );
  }, [files, activeTab, searchQuery, sort]);
  const visibleToolFiles = useMemo(() => {
    const q = toolSearch.trim().toLowerCase();
    return sortByDate(
      toolFiles.filter(
        (f) =>
          (toolGroup === "all" || f.group === toolGroup) &&
          (!q || matchesQuery(f.name, q) || matchesQuery(f.toolName, q)),
      ),
      toolSort,
    );
  }, [toolFiles, toolGroup, toolSearch, toolSort]);
  const resetSearch = () => {
    setSearchQuery("");
    setSwitchNotice("");
  };
  const handlePreview = (file: FileItem) => {
    if (!file.url) return;
    setDeleteError("");
    setPreviewFile(file);
  };
  const handleToolPreview = (file: ToolFile) => {
    if (!file.url) return;
    setPreviewToolFile(file);
  };
  const openDeleteConfirm = (file: FileItem) => {
    setDeleteError("");
    setDeleteTarget(file);
  };
  const closeDeleteConfirm = () => {
    if (deletingFileId) return;
    setDeleteTarget(null);
    setDeleteError("");
  };
  const handleDeleteFile = async () => {
    if (!deleteTarget || deletingFileId) return;
    const file = deleteTarget;
    setDeletingFileId(file.id);
    setDeleteError("");
    try {
      const response = await fetch("/api/my-files", {
        method: "DELETE",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: file.id }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.success === false) {
        throw new Error(
          typeof result?.error === "string"
            ? result.error
            : typeof result?.message === "string"
              ? result.message
              : "Failed to delete the file. Please try again.",
        );
      }
      setFiles((current) => current.filter((item) => item.id !== file.id));
      removeCachedMyFilesItem(file.id);
      setPreviewFile((current) => (current?.id === file.id ? null : current));
      setDeleteTarget(null);
    } catch (error) {
      console.error("Failed to delete My Files item:", error);
      setDeleteError(
        error instanceof Error
          ? error.message
          : "Failed to delete the file. Please try again.",
      );
    } finally {
      setDeletingFileId(null);
    }
  };
  // এই মুহূর্তে স্ক্রিনে দেখা ফাইলগুলোর মধ্যে যেগুলো সিলেক্ট করা আছে
  const selectedVisibleFiles = useMemo(
    () => visibleFiles.filter((f) => selectedIds.has(f.id)),
    [visibleFiles, selectedIds],
  );
  const allVisibleSelected =
    visibleFiles.length > 0 &&
    selectedVisibleFiles.length === visibleFiles.length;
  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedIds(new Set());
  };
  const toggleSelected = (id: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const toggleSelectAll = () => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (allVisibleSelected) visibleFiles.forEach((f) => next.delete(f.id));
      else visibleFiles.forEach((f) => next.add(f.id));
      return next;
    });
  };
  const closeBulkConfirm = () => {
    if (bulkDeleting) return;
    setBulkConfirmOpen(false);
    setBulkError("");
  };
  const handleBulkDelete = async () => {
    if (bulkDeleting || selectedVisibleFiles.length === 0) return;
    const targets = selectedVisibleFiles.map((f) => f.id);
    setBulkDeleting(true);
    setBulkError("");
    setBulkProgress({ done: 0, total: targets.length });
    const succeeded = new Set<string>();
    const failed: string[] = [];
    let cursor = 0;
    let done = 0;
    const worker = async () => {
      while (cursor < targets.length) {
        const id = targets[cursor++];
        try {
          const response = await fetch("/api/my-files", {
            method: "DELETE",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id }),
          });
          const result = await response.json().catch(() => null);
          if (!response.ok || result?.success === false) {
            failed.push(id);
          } else {
            succeeded.add(id);
            removeCachedMyFilesItem(id);
          }
        } catch (error) {
          console.error("Failed to delete My Files item:", error);
          failed.push(id);
        }
        done += 1;
        setBulkProgress({ done, total: targets.length });
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    setFiles((current) => current.filter((item) => !succeeded.has(item.id)));
    setPreviewFile((current) =>
      current && succeeded.has(current.id) ? null : current,
    );
    setBulkDeleting(false);
    if (failed.length === 0) {
      setBulkConfirmOpen(false);
      exitSelectMode();
    } else {
      // যেগুলো মোছা যায়নি সেগুলো সিলেক্ট করা থাকবে, যাতে আবার চেষ্টা করা যায়
      setSelectedIds(new Set(failed));
      setBulkError("Some files could not be deleted. Please try again.");
    }
  };
  const handleCategoryChange = (id: CategoryId) => {
    exitSelectMode();
    setToolsTab(false);
    setActiveTab(id);
    resetSearch();
  };
  // মাঝখানের empty state-এর লেখা
  const EmptyIcon = hasSearch ? Search : currentTab.icon;
  const emptyTitle = hasSearch ? "No matching results" : currentTab.emptyTitle;
  const emptyText = hasSearch
    ? "We couldn't find any file with that name. Try a different word."
    : currentTab.emptyText;
  // সাইডবারের empty state-এর লেখা
  const currentGroup =
    TOOL_GROUPS.find((g) => g.id === toolGroup) ?? TOOL_GROUPS[0];
  const ToolEmptyIcon = hasToolSearch ? Search : currentGroup.icon;
  let toolEmptyTitle = "No tool files yet";
  let toolEmptyText =
    "Choose a tool from Seba Lagbe Tools and press Save. Your file will appear here.";
  if (hasToolSearch) {
    toolEmptyTitle = "No matching results";
    toolEmptyText = "We couldn't find any file with that name.";
  } else if (toolGroup !== "all") {
    if (locale === "bn") {
      const names: Record<
        Exclude<ToolGroupId, "all">,
        { name: string; text: string }
      > = {
        pdf: {
          name: "PDF",
          text: "PDF টুল থেকে সেভ করা ফাইলগুলো এখানে দেখা যাবে।",
        },
        image: {
          name: "ছবি",
          text: "ছবির টুল থেকে সেভ করা ফাইলগুলো এখানে দেখা যাবে।",
        },
        text: {
          name: "লেখা",
          text: "লেখার টুল থেকে সেভ করা ফাইলগুলো এখানে দেখা যাবে।",
        },
        video: {
          name: "ভিডিও",
          text: "ভিডিওর টুল থেকে সেভ করা ফাইলগুলো এখানে দেখা যাবে।",
        },
        general: {
          name: "সাধারণ",
          text: "সাধারণ টুল থেকে সেভ করা ফাইলগুলো এখানে দেখা যাবে।",
        },
        educational: {
          name: "শিক্ষামূলক",
          text: "শিক্ষামূলক টুল থেকে সেভ করা ফাইলগুলো এখানে দেখা যাবে।",
        },
      };
      const info = names[toolGroup as Exclude<ToolGroupId, "all">];
      toolEmptyTitle = `এখনও কোনো ${info.name} ফাইল নেই`;
      toolEmptyText = info.text;
    } else {
      toolEmptyTitle = `No ${currentGroup.label} files yet`;
      toolEmptyText = `Files you save from ${currentGroup.label} tools will appear here.`;
    }
  }
  if (!isAuthenticated) {
    return (
      <div className="page-font flex min-h-screen items-center justify-center bg-gradient-to-b from-[color:var(--t-bg)] to-[color:var(--t-bg-2)] text-[color:var(--t-ink)]">
        <style>{SCAN_CSS}</style>
        <main className="flex items-center justify-center px-4">
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-3 rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] px-5 py-4 text-base font-medium text-[color:var(--t-ink-2)] shadow-sm"
          >
            <Loader2 size={18} className="animate-spin text-[color:var(--t-accent)]" />
            <T>{"Verifying your login..."}</T>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="page-font flex min-h-screen flex-col bg-gradient-to-b from-[color:var(--t-bg)] to-[color:var(--t-bg-2)] text-[color:var(--t-ink)] leading-[1.45] lg:h-dvh">
      <style>{SCAN_CSS}</style>
      <DashboardNavbar scaleWithZoom />

      <main className="page-zoom page-zoom-fill flex w-full flex-1 flex-col px-4 py-5 sm:px-6 sm:py-6 lg:min-h-0 lg:px-8 2xl:px-12">
        {/* Page header */}
        <header className="mb-4 flex shrink-0 flex-wrap items-start justify-between gap-3 sm:mb-6 sm:gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold text-[color:var(--t-ink)] sm:text-3xl">
              {customNavName("my-files") || <T>{"My Files\n            "}</T>}
            </h1>
            <p className="mt-1 text-[15px] leading-6 text-[color:var(--t-ink-2)] sm:text-base">
              <T>
                {
                  "Everything you make with Seba Lagbe \u2014 edited photos, templates,\n              print designs and question papers \u2014 is saved here.\n            "
                }
              </T>
            </p>
          </div>

        </header>

        <RetentionNotice className="mb-4 shrink-0" />

        <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:min-h-0 lg:flex-1 lg:grid-rows-[minmax(0,1fr)] lg:items-stretch">
          {/* ======================= My Files ======================= */}
          <section
            aria-label={translatePageText("My files", locale)}
            className="flex min-h-[360px] min-w-0 flex-col rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-bg-3)] sm:min-h-[560px] lg:min-h-0 lg:overflow-hidden"
          >
            {/* Tabs */}
            <div
              role="tablist"
              aria-label={translatePageText("File categories", locale)}
              className="flex shrink-0 gap-5 overflow-x-auto border-b border-[color:var(--t-line)] px-4 [scrollbar-width:none] sm:gap-6 sm:px-5 [&::-webkit-scrollbar]:hidden"
            >
              {CATEGORY_TABS.map((tab) => {
                const active = !toolsTab && tab.id === activeTab;
                const count = tabCounts[tab.id];
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={(e) => {
                      handleCategoryChange(tab.id);
                      e.currentTarget.scrollIntoView({
                        inline: "center",
                        block: "nearest",
                        behavior: "smooth",
                      });
                    }}
                    className={`-mb-px shrink-0 cursor-pointer whitespace-nowrap border-b-2 py-3 text-base font-medium outline-none transition-colors focus-visible:text-[color:var(--t-accent-dark)] ${
                      active
                        ? "border-[color:var(--t-accent)] text-[color:var(--t-accent)]"
                        : "border-transparent text-[color:var(--t-ink-2)] hover:border-[color:var(--t-line-2)] hover:text-[color:var(--t-ink)]"
                    }`}
                  >
                    {customTabName(tab.id) || <T>{tab.label}</T>}
                    {count > 0 && (
                      <span className="ml-1.5 rounded-lg bg-[color:var(--t-card-3)] px-1.5 py-0.5 text-sm text-[color:var(--t-ink-2)]">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                role="tab"
                aria-selected={toolsTab}
                onClick={(e) => {
                  setToolsTab(true);
                  e.currentTarget.scrollIntoView({
                    inline: "center",
                    block: "nearest",
                    behavior: "smooth",
                  });
                }}
                className={`-mb-px shrink-0 cursor-pointer whitespace-nowrap border-b-2 py-3 text-base font-medium outline-none transition-colors focus-visible:text-[color:var(--t-accent-dark)] ${
                  toolsTab
                    ? "border-[color:var(--t-accent)] text-[color:var(--t-accent)]"
                    : "border-transparent text-[color:var(--t-ink-2)] hover:border-[color:var(--t-line-2)] hover:text-[color:var(--t-ink)]"
                }`}
              >
                <T>{"Seba Lagbe Tools Files"}</T>
                {toolFiles.length > 0 && (
                  <span className="ml-1.5 rounded-lg bg-[color:var(--t-card-3)] px-1.5 py-0.5 text-sm text-[color:var(--t-ink-2)]">
                    {toolFiles.length}
                  </span>
                )}
              </button>
            </div>

            {toolsTab ? (
              <>
                {/* Tools: search + type filter + sort */}
                <div className="flex shrink-0 flex-col gap-2 px-4 py-3 min-[480px]:flex-row sm:gap-3 sm:px-5 sm:py-4">
                  <SearchBox
                    value={toolSearch}
                    onChange={setToolSearch}
                    onClear={() => setToolSearch("")}
                    placeholder={translatePageText(
                      "Search by file or tool name",
                      locale,
                    )}
                    label={translatePageText("Search tool files", locale)}
                  />
                  <select
                    aria-label={translatePageText("Filter by file type", locale)}
                    value={toolGroup}
                    onChange={(e) => setToolGroup(e.target.value as ToolGroupId)}
                    className={`${fieldBase} w-full shrink-0 cursor-pointer px-2.5 min-[480px]:w-auto`}
                  >
                    {TOOL_GROUPS.map((g) => (
                      <option key={g.id} value={g.id}>
                        {translatePageText(g.label, locale)}
                      </option>
                    ))}
                  </select>
                  <SortSelect
                    value={toolSort}
                    onChange={setToolSort}
                    className="w-full shrink-0 min-[480px]:w-auto"
                  />
                </div>

                {/* Tools: results */}
                <div className="scroll flex flex-1 flex-col px-4 pb-4 sm:px-5 sm:pb-5 lg:min-h-0 lg:overflow-y-auto">
                  {filesLoading ? null : visibleToolFiles.length > 0 ? (
                    <div
                      aria-live="polite"
                      className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] sm:gap-4 xl:grid-cols-[repeat(auto-fill,minmax(210px,1fr))]"
                    >
                      {visibleToolFiles.map((file, index) => {
                        const GroupIcon = (
                          TOOL_GROUPS.find((g) => g.id === file.group) ??
                          TOOL_GROUPS[0]
                        ).icon;
                        const isImg =
                          Boolean(file.url) &&
                          getToolFilePreviewKind(file) === "image";
                        return (
                          <article
                            key={file.id}
                            className="overflow-hidden rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[color:var(--t-muted-2)] hover:bg-[color:var(--t-hover)]"
                          >
                            <button
                              type="button"
                              onClick={() => handleToolPreview(file)}
                              disabled={!file.url}
                              aria-label={
                                file.url
                                  ? translatePageText(`View ${file.name}`, locale)
                                  : undefined
                              }
                              title={
                                file.url
                                  ? translatePageText("View", locale)
                                  : undefined
                              }
                              className={`group relative flex aspect-[4/3] w-full items-center justify-center bg-[color:var(--t-card-3)] ${
                                file.url
                                  ? "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[color:var(--t-accent)]"
                                  : "cursor-default"
                              }`}
                            >
                              {isImg ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  {...blockImageMenu}
                                  src={file.url}
                                  alt={file.name}
                                  className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.02]"
                                  loading={index < 8 ? "eager" : "lazy"}
                                />
                              ) : (
                                <GroupIcon
                                  size={30}
                                  strokeWidth={1.5}
                                  className="text-[color:var(--t-muted)]"
                                />
                              )}
                              {file.url && (
                                <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[color:var(--t-ink)]/0 transition-colors duration-200 group-hover:bg-[color:var(--t-ink)]/20">
                                  <span className="flex h-10 w-10 scale-95 items-center justify-center rounded-full bg-[color:var(--t-card)]/95 text-[color:var(--t-ink-2)] opacity-0 shadow-md transition-all duration-200 group-hover:scale-100 group-hover:opacity-100">
                                    <Eye size={18} />
                                  </span>
                                </span>
                              )}
                            </button>
                            <div className="flex items-center gap-1.5 px-2.5 py-2 sm:px-3 sm:py-2.5">
                              <button
                                type="button"
                                onClick={() => handleToolPreview(file)}
                                disabled={!file.url}
                                className={`min-w-0 flex-1 text-left outline-none ${
                                  file.url ? "cursor-pointer" : "cursor-default"
                                }`}
                              >
                                <p
                                  className="truncate text-[15px] font-medium text-[color:var(--t-ink)] sm:text-base"
                                  title={file.name}
                                >
                                  {file.name}
                                </p>
                                <p className="truncate text-sm text-[color:var(--t-muted)]">
                                  <T>{file.toolName}</T>
                                  <T>{"\u00B7 "}</T>
                                  {formatDate(file.createdAt, locale)}
                                </p>
                              </button>
                              {file.url && (
                                <a
                                  href={file.url}
                                  download={file.name}
                                  aria-label={translatePageText(
                                    `Download ${file.name}`,
                                    locale,
                                  )}
                                  title={translatePageText("Download", locale)}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    e.preventDefault();
                                    void downloadFile(file.url, file.name);
                                  }}
                                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[color:var(--t-muted)] hover:bg-[color:var(--t-hover)] hover:text-[color:var(--t-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 sm:h-8 sm:w-8"
                                >
                                  <Download size={16} />
                                </a>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <div
                      aria-live="polite"
                      className="flex flex-1 items-center justify-center py-6"
                    >
                      <div className="w-full max-w-md rounded-lg border border-dashed border-[color:var(--t-muted-2)] px-6 py-12 text-center">
                        <ToolEmptyIcon
                          size={28}
                          strokeWidth={1.5}
                          className="mx-auto text-[color:var(--t-muted)]"
                        />
                        <h3 className="mt-3 text-base font-semibold text-[color:var(--t-ink)]">
                          <T>{toolEmptyTitle}</T>
                        </h3>
                        <p className="mx-auto mt-1 max-w-xs text-base text-[color:var(--t-muted)]">
                          <T>{toolEmptyText}</T>
                        </p>
                        {hasToolSearch ? (
                          <button
                            type="button"
                            onClick={() => setToolSearch("")}
                            className={`${secondaryBtn} mt-5`}
                          >
                            <T>{"Clear search"}</T>
                          </button>
                        ) : (
                          <Link
                            href="/seba-lagbe-tools"
                            className={`${primaryBtn} mt-5`}
                          >
                            <T>{"Browse Seba Lagbe Tools"}</T>
                            <ArrowRight size={14} />
                          </Link>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
            {/* Search + sort */}
            <div className="flex shrink-0 flex-col gap-2 px-4 py-3 min-[480px]:flex-row sm:gap-3 sm:px-5 sm:py-4">
              <SearchBox
                value={searchQuery}
                onChange={(v) => {
                  setSearchQuery(v);
                  setSwitchNotice("");
                }}
                onClear={resetSearch}
                placeholder={translatePageText(
                  currentTab.searchPlaceholder,
                  locale,
                )}
                label={translatePageText("Search files", locale)}
              />
              <SortSelect
                value={sort}
                onChange={setSort}
                className="w-full shrink-0 min-[480px]:w-auto"
              />
              {!filesLoading && visibleFiles.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    selectMode ? exitSelectMode() : setSelectMode(true)
                  }
                  className={`${secondaryBtn} shrink-0 justify-center`}
                >
                  {selectMode ? (
                    <>
                      <X size={15} />
                      <T>{"Cancel selection"}</T>
                    </>
                  ) : (
                    <>
                      <Check size={15} />
                      <T>{"Select"}</T>
                    </>
                  )}
                </button>
              )}
            </div>

            {selectMode && !filesLoading && (
              <div className="mx-4 mb-3 flex shrink-0 flex-wrap items-center gap-2 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] px-3 py-2 sm:mx-5">
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  disabled={visibleFiles.length === 0}
                  className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg px-2 text-base font-medium text-[color:var(--t-ink)] hover:bg-[color:var(--t-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 disabled:opacity-50"
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-5 w-5 items-center justify-center rounded-md border-2 ${
                      allVisibleSelected
                        ? "border-[color:var(--t-accent)] bg-[color:var(--t-accent)] text-white"
                        : "border-[color:var(--t-muted-2)] bg-white text-transparent"
                    }`}
                  >
                    <Check size={13} strokeWidth={3} />
                  </span>
                  <T>{allVisibleSelected ? "Deselect all" : "Select all"}</T>
                </button>
                <span className="text-base text-[color:var(--t-muted)]" aria-live="polite">
                  <T>{`${selectedVisibleFiles.length} selected`}</T>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setBulkError("");
                    setBulkConfirmOpen(true);
                  }}
                  disabled={selectedVisibleFiles.length === 0}
                  className="ml-auto inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3 text-base font-semibold text-white transition-all duration-150 hover:bg-red-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600/40 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 size={15} />
                  <T>{"Delete selected"}</T>
                </button>
              </div>
            )}

            {/* Results */}
            <div className="scroll flex flex-1 flex-col px-4 pb-4 sm:px-5 sm:pb-5 lg:min-h-0 lg:overflow-y-auto">
              {!filesLoading && switchNotice && (
                <p role="status" className="mb-3 text-base text-[color:var(--t-accent-dark)]">
                  <T>{`Showing results from ${customTabName(switchNotice) || (CATEGORY_TABS.find((t) => t.id === switchNotice)?.label ?? "")}`}</T>
                </p>
              )}

              {filesLoading ? (
                null
              ) : visibleFiles.length > 0 ? (
                <div
                  aria-live="polite"
                  className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] sm:gap-4 xl:grid-cols-[repeat(auto-fill,minmax(210px,1fr))]"
                >
                  {visibleFiles.map((file, index) => {
                    const isImage = isPreviewableFile(file);
                    const continueHref = getContinueEditingHref(file);
                    const PlaceholderIcon =
                      CATEGORY_TABS.find((t) => t.id === file.category)?.icon ??
                      ImageIcon;
                    return (
                      <article
                        key={file.id}
                        className={`relative overflow-hidden rounded-2xl border bg-[color:var(--t-card)] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[color:var(--t-muted-2)] hover:bg-[color:var(--t-hover)] ${
                          selectMode && selectedIds.has(file.id)
                            ? "border-[color:var(--t-accent)] ring-2 ring-[color:var(--t-accent)]/40"
                            : "border-[color:var(--t-line)]"
                        }`}
                      >
                        {selectMode && (
                          <button
                            type="button"
                            onClick={() => toggleSelected(file.id)}
                            aria-pressed={selectedIds.has(file.id)}
                            aria-label={file.name}
                            className="absolute inset-x-0 top-0 z-10 aspect-[4/3] w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[color:var(--t-accent)]"
                          >
                            <span
                              aria-hidden="true"
                              className={`absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-md border-2 shadow ${
                                selectedIds.has(file.id)
                                  ? "border-[color:var(--t-accent)] bg-[color:var(--t-accent)] text-white"
                                  : "border-[color:var(--t-muted-2)] bg-white/95 text-transparent"
                              }`}
                            >
                              <Check size={15} strokeWidth={3} />
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handlePreview(file)}
                          disabled={!isImage}
                          aria-label={
                            isImage
                              ? translatePageText(`View ${file.name}`, locale)
                              : undefined
                          }
                          title={
                            isImage
                              ? translatePageText("View", locale)
                              : undefined
                          }
                          className={`group relative flex aspect-[4/3] w-full items-center justify-center bg-[color:var(--t-card-3)] ${
                            isImage
                              ? "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[color:var(--t-accent)]"
                              : "cursor-default"
                          }`}
                        >
                          {isImage ? (
                            <>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img {...blockImageMenu}
                                src={getMyFilesThumbnailUrl(file.url || "")}
                                alt={file.name}
                                className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.02]"
                                loading={index < 8 ? "eager" : "lazy"}
                              />
                              <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[color:var(--t-ink)]/0 transition-colors duration-200 group-hover:bg-[color:var(--t-ink)]/20">
                                <span className="flex h-10 w-10 scale-95 items-center justify-center rounded-full bg-[color:var(--t-card)]/95 text-[color:var(--t-ink-2)] opacity-0 shadow-md transition-all duration-200 group-hover:scale-100 group-hover:opacity-100">
                                  <Eye size={18} />
                                </span>
                              </span>
                            </>
                          ) : (
                            <PlaceholderIcon
                              size={28}
                              strokeWidth={1.5}
                              className="text-[color:var(--t-muted)]"
                            />
                          )}
                        </button>
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 px-2.5 py-2 sm:gap-x-2 sm:px-3 sm:py-2.5">
                          <button
                            type="button"
                            onClick={() => handlePreview(file)}
                            disabled={!isImage}
                            aria-label={
                              isImage
                                ? translatePageText(`View ${file.name}`, locale)
                                : undefined
                            }
                            title={
                              isImage
                                ? translatePageText("View", locale)
                                : undefined
                            }
                            className={`min-w-0 flex-[1_1_7rem] text-left outline-none ${
                              isImage
                                ? "cursor-pointer focus-visible:underline focus-visible:underline-offset-2"
                                : "cursor-default"
                            }`}
                          >
                            <p
                              className="truncate text-[15px] font-medium text-[color:var(--t-ink)] sm:text-base"
                              title={file.name}
                            >
                              {file.name}
                            </p>
                            <p className="text-sm text-[color:var(--t-muted)]">
                              {formatDate(file.createdAt, locale)}
                            </p>
                          </button>
                          <div className="ml-auto flex shrink-0 items-center gap-0.5">
                          {continueHref && (
                            <Link
                              href={continueHref}
                              aria-label={translatePageText("Continue editing", locale)}
                              title={translatePageText("Continue editing", locale)}
                              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl sm:h-8 sm:w-8 text-[color:var(--t-muted)] hover:bg-[color:var(--t-hover)] hover:text-[color:var(--t-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
                            >
                              <Pencil size={16} />
                            </Link>
                          )}
                          {file.url && (
                            <a
                              href={file.url}
                              download={file.name}
                              onClick={(e) => {
                                e.preventDefault();
                                void downloadFile(file.url, file.name);
                              }}
                              aria-label={translatePageText(
                                `Download ${file.name}`,
                                locale,
                              )}
                              title={translatePageText("Download", locale)}
                              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl sm:h-8 sm:w-8 text-[color:var(--t-muted)] hover:bg-[color:var(--t-hover)] hover:text-[color:var(--t-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
                            >
                              <Download size={16} />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => openDeleteConfirm(file)}
                            disabled={deletingFileId === file.id}
                            aria-label={translatePageText(
                              `Delete ${file.name}`,
                              locale,
                            )}
                            title={translatePageText("Delete", locale)}
                            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl sm:h-8 sm:w-8 text-[color:var(--t-muted)] hover:bg-[color:var(--t-accent-soft)] hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600/30 disabled:cursor-wait disabled:opacity-60"
                          >
                            {deletingFileId === file.id ? (
                              <Loader2 size={16} className="animate-spin" />
                            ) : (
                              <Trash2 size={16} />
                            )}
                          </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div
                  aria-live="polite"
                  className="flex flex-1 items-center justify-center py-6"
                >
                  <div className="w-full max-w-md rounded-lg border border-dashed border-[color:var(--t-muted-2)] px-6 py-12 text-center">
                    <EmptyIcon
                      size={28}
                      strokeWidth={1.5}
                      className="mx-auto text-[color:var(--t-muted)]"
                    />
                    <h3 className="mt-3 text-base font-semibold text-[color:var(--t-ink)]">
                      <T>{emptyTitle}</T>
                    </h3>
                    <p className="mx-auto mt-1 max-w-xs text-base text-[color:var(--t-muted)]">
                      {!hasSearch && customTabName(currentTab.id) ? (
                        locale === "bn"
                          ? `${customTabName(currentTab.id)} দিয়ে যা তৈরি করবেন, তা এখানে দেখা যাবে।`
                          : `What you create with ${customTabName(currentTab.id)} will appear here.`
                      ) : (
                        <T>{emptyText}</T>
                      )}
                    </p>

                    {hasSearch ? (
                      <button
                        type="button"
                        onClick={resetSearch}
                        className={`${secondaryBtn} mt-5`}
                      >
                        <T>{"Clear search\n                      "}</T>
                      </button>
                    ) : (
                      currentTab.ctaLabel &&
                      currentTab.ctaHref && (
                        <Link
                          href={currentTab.ctaHref}
                          className={`${primaryBtn} mt-5`}
                        >
                          {customTabName(currentTab.id)
                            ? locale === "bn"
                              ? `${customTabName(currentTab.id)} খুলুন`
                              : `Open ${customTabName(currentTab.id)}`
                            : <T>{currentTab.ctaLabel}</T>}
                          <ArrowRight size={14} />
                        </Link>
                      )
                    )}
                  </div>
                </div>
              )}
            </div>
              </>
            )}
          </section>
        </div>
      </main>

      {/* ===================== Image preview ===================== */}
      {previewFile?.url && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[color:var(--k-2A2117)]/75 p-2 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={translatePageText(`Preview ${previewFile.name}`, locale)}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPreviewFile(null);
          }}
        >
          <div className="flex max-h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-[color:var(--t-bg-3)] shadow-xl">
            <div className="flex shrink-0 items-center gap-2 border-b border-[color:var(--t-line)] px-3 py-3 sm:gap-3 sm:px-5">
              <div className="min-w-0 flex-1">
                <p
                  className="truncate text-base font-semibold text-[color:var(--t-ink)]"
                  title={previewFile.name}
                >
                  {previewFile.name}
                </p>
                <p className="text-sm text-[color:var(--t-muted)]">
                  {formatDate(previewFile.createdAt, locale)}
                </p>
              </div>

              {getContinueEditingHref(previewFile) && (
                <Link
                  href={getContinueEditingHref(previewFile) as string}
                  className={`${secondaryBtn} shrink-0 !px-2.5 sm:!px-4`}
                >
                  <Pencil size={15} />
                  <span className="hidden sm:inline">
                    <T>{"Continue editing"}</T>
                  </span>
                </Link>
              )}

              <a
                href={previewFile.url}
                download={previewFile.name}
                onClick={(e) => {
                  e.preventDefault();
                  void downloadFile(previewFile.url, previewFile.name);
                }}
                className={`${secondaryBtn} shrink-0 !px-2.5 sm:!px-4`}
              >
                <Download size={15} />
                <span className="hidden sm:inline">
                  <T>{"Download"}</T>
                </span>
              </a>

              <button
                type="button"
                onClick={() => {
                  setPreviewFile(null);
                  openDeleteConfirm(previewFile);
                }}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[color:var(--t-muted)] hover:bg-[color:var(--t-accent-soft)] hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600/30"
                aria-label={translatePageText(
                  `Delete ${previewFile.name}`,
                  locale,
                )}
                title={translatePageText("Delete", locale)}
              >
                <Trash2 size={17} />
              </button>

              <button
                type="button"
                onClick={() => setPreviewFile(null)}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[color:var(--t-muted)] hover:bg-[color:var(--t-hover)] hover:text-[color:var(--t-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
                aria-label={translatePageText("Close preview", locale)}
                title={translatePageText("Close", locale)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="scroll flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[color:var(--t-card-3)] p-3 sm:p-6">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <ProtectedImage
                src={previewFile.url}
                alt={previewFile.name}
                className="max-h-[calc(92dvh-110px)] max-w-full object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {/* ===================== Seba Lagbe Tools file preview ===================== */}
      {previewToolFile?.url && (
        <ToolFilePreviewModal
          file={previewToolFile}
          onClose={() => setPreviewToolFile(null)}
        />
      )}

      {/* ===================== Delete confirmation ===================== */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[color:var(--k-2A2117)]/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-file-title"
        >
          <div className="w-full max-h-[90dvh] max-w-md overflow-y-auto rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-4 shadow-xl sm:p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[color:var(--t-accent-soft)] text-red-600">
                <Trash2 size={19} />
              </div>
              <div className="min-w-0">
                <h2
                  id="delete-file-title"
                  className="text-lg font-semibold text-[color:var(--t-ink)]"
                >
                  <T>{"Delete this file?\n                "}</T>
                </h2>
                <p className="mt-1 break-words text-base leading-6 text-[color:var(--t-ink-2)]">
                  <span className="font-medium text-[color:var(--t-ink)]">
                    {deleteTarget.name}
                  </span>
                  <br />
                  <T>
                    {
                      "This action will permanently remove the saved file.\n                "
                    }
                  </T>
                </p>
              </div>
            </div>

            {deleteError && (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-[color:var(--t-accent-border)] bg-[color:var(--t-accent-soft)] px-3 py-2 text-base text-red-700"
              >
                {deleteError}
              </p>
            )}

            <div className="mt-5 flex flex-col-reverse gap-2 min-[400px]:flex-row min-[400px]:justify-end">
              <button
                type="button"
                onClick={closeDeleteConfirm}
                disabled={Boolean(deletingFileId)}
                className={`${secondaryBtn} justify-center`}
              >
                <T>{"Cancel\n              "}</T>
              </button>
              <button
                type="button"
                onClick={handleDeleteFile}
                disabled={Boolean(deletingFileId)}
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 text-base font-semibold text-white transition-all duration-150 hover:bg-red-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600/40 disabled:cursor-wait disabled:opacity-60"
              >
                {deletingFileId ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <T>{"Deleting\u2026\n                  "}</T>
                  </>
                ) : (
                  <>
                    <Trash2 size={15} />
                    <T>{"Delete\n                  "}</T>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== Bulk delete confirmation ===================== */}
      {bulkConfirmOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[color:var(--k-2A2117)]/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-delete-title"
        >
          <div className="w-full max-h-[90dvh] max-w-md overflow-y-auto rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-4 shadow-xl sm:p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[color:var(--t-accent-soft)] text-red-600">
                <Trash2 size={19} />
              </div>
              <div className="min-w-0">
                <h2
                  id="bulk-delete-title"
                  className="text-lg font-semibold text-[color:var(--t-ink)]"
                >
                  <T>{"Delete selected files?"}</T>
                </h2>
                <p className="mt-1 break-words text-base leading-6 text-[color:var(--t-ink-2)]">
                  <T>{`${selectedVisibleFiles.length} files will be permanently removed.`}</T>
                </p>
              </div>
            </div>

            {bulkError && (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-[color:var(--t-accent-border)] bg-[color:var(--t-accent-soft)] px-3 py-2 text-base text-red-700"
              >
                <T>{bulkError}</T>
              </p>
            )}

            <div className="mt-5 flex flex-col-reverse gap-2 min-[400px]:flex-row min-[400px]:justify-end">
              <button
                type="button"
                onClick={closeBulkConfirm}
                disabled={bulkDeleting}
                className={`${secondaryBtn} justify-center`}
              >
                <T>{"Cancel"}</T>
              </button>
              <button
                type="button"
                onClick={handleBulkDelete}
                disabled={bulkDeleting || selectedVisibleFiles.length === 0}
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 text-base font-semibold text-white transition-all duration-150 hover:bg-red-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600/40 disabled:cursor-wait disabled:opacity-60"
              >
                {bulkDeleting ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <T>{`Deleting ${bulkProgress.done} / ${bulkProgress.total}…`}</T>
                  </>
                ) : (
                  <>
                    <Trash2 size={15} />
                    <T>{`Delete ${selectedVisibleFiles.length} files`}</T>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
