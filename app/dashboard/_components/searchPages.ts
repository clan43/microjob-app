// app/dashboard/_components/searchPages.ts
// Sidebar features that the navbar search must also find (they are pages, not entries in toolsData).
import {
  MyFilesColor, AIEditorColor, ManualEditorColor, BulkPhotoColor, AITemplateColor,
  AIDesignColor, QuestionPaperColor, PrintMediaColor, AllToolsColor, GamesColor,
} from "./NavIcons";
import { aiTemplateItems, printMediaItems } from "./navMenus";

export const searchPages = [
  { navId: "ai-editor", name: "AI Editor", href: "/ai-editor", icon: AIEditorColor, badge: "PRO",
    keywords: "ai এআই আই ছবি এডিট ফটো photo edit editor passport পাসপোর্ট সাইজ ব্যাকগ্রাউন্ড background upscale আপস্কেল সরকারি চাকরি" },
  { navId: "manual-editor", name: "Manual Editor", href: "/manual-editor", icon: ManualEditorColor, badge: "Free",
    keywords: "ম্যানুয়াল এডিটর ছবি এডিট photo edit crop ক্রপ" },
  { navId: "bulk-photo-edit", name: "Bulk Photo Edit", href: "/bulk-photo-edit", icon: BulkPhotoColor, badge: "PRO",
    keywords: "ai এআই বাল্ক ফটো এডিট অনেক ছবি একসাথে" },
  { navId: "ai-template", name: "AI Template", href: "/ai-template", icon: AITemplateColor, badge: "PRO",
    keywords: "ai এআই টেমপ্লেট পোর্ট্রেট portrait" },
  { navId: "ai-design", name: "AI Design", href: "/ai-design", icon: AIDesignColor, badge: "PRO",
    keywords: "ai এআই ডিজাইন design" },
  { navId: "question-papers", name: "Question Papers", href: "/questions-create/create", icon: QuestionPaperColor, badge: "Free",
    keywords: "প্রশ্নপত্র প্রশ্ন question paper exam পরীক্ষা" },
  { navId: "print-media", name: "Print Media", href: "/print-media", icon: PrintMediaColor, badge: "",
    keywords: "প্রিন্ট মিডিয়া ব্যানার ভিজিটিং কার্ড মেমো poster পোস্টার" },
  { navId: "my-files", name: "My Files", href: "/my-files", icon: MyFilesColor, badge: "",
    keywords: "আমার ফাইল সেভ করা সব ফাইল এইখানে saved" },
  { navId: "sohoj-tools", name: "Seba Lagbe Tools", href: "/seba-lagbe-tools", icon: AllToolsColor, badge: "Free",
    keywords: "সেবা লাগবে টুলস tools" },
  { navId: "games", name: "Seba Lagbe Games", href: "/games", icon: GamesColor, badge: "New",
    keywords: "সেবা লাগবে গেমস game ক্যারাম carrom" },
  // AI Template / Print Media-এর ক্যাটাগরিগুলো
  ...aiTemplateItems.map((c) => ({ navId: "", name: c.label, href: c.href, icon: AITemplateColor, badge: "PRO",
    keywords: "ai এআই টেমপ্লেট template" })),
  ...printMediaItems.map((c) => ({ navId: "", name: c.label, href: c.href, icon: PrintMediaColor, badge: "",
    keywords: "প্রিন্ট মিডিয়া print media" })),
];

/** ছোট লেখা (যেমন "ai") শুধু শব্দের শুরুতে মেলে, যাতে "paid"-এর ভেতরের "ai" না ধরে। */
export function matchesSearch(haystack: string, query: string) {
  const text = haystack.normalize("NFC").toLowerCase();
  const q = query.normalize("NFC");
  if (q.length >= 3) return text.includes(q);
  return text.split(/[\s\-_/&•()]+/).some((word) => word.startsWith(q));
}
