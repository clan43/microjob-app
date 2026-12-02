/** Common services of a Bangladeshi computer / photocopy shop: used by the editor's quick-add and the page icons. */

export type ShopIcon = "copy" | "photo" | "card" | "scan" | "online" | "type" | "design" | "money" | "mobile" | "bind" | "other";

export const SHOP_SERVICE_GROUPS: { title: string; icon: ShopIcon; items: string[] }[] = [
  { title: "ফটোকপি ও প্রিন্ট", icon: "copy", items: ["ফটোকপি", "সাদাকালো প্রিন্ট", "রঙিন প্রিন্ট", "স্ক্যান ও ইমেইল"] },
  { title: "ছবি", icon: "photo", items: ["পাসপোর্ট সাইজ ছবি", "স্ট্যাম্প সাইজ ছবি", "ছবি প্রিন্ট", "পুরনো ছবি ঠিক করা"] },
  { title: "অনলাইন আবেদন", icon: "online", items: ["চাকরির আবেদন", "ভর্তি আবেদন", "পাসপোর্ট আবেদন", "ভিসা আবেদন", "জন্ম নিবন্ধন আবেদন", "পরীক্ষার রেজাল্ট"] },
  { title: "কার্ড ও ডকুমেন্ট", icon: "card", items: ["NID কার্ড প্রিন্ট", "লেমিনেশন", "স্পাইরাল বাইন্ডিং", "ভিজিটিং কার্ড"] },
  { title: "টাইপ ও ডিজাইন", icon: "type", items: ["বাংলা ও ইংরেজি টাইপ", "সিভি তৈরি", "ব্যানার ডিজাইন", "বিয়ের কার্ড ডিজাইন"] },
  { title: "লেনদেন ও মোবাইল", icon: "money", items: ["বিকাশ / নগদ", "মোবাইল রিচার্জ", "বিদ্যুৎ বিল পরিশোধ"] },
];

// Order matters: the first matching rule wins.
const RULES: [ShopIcon, RegExp][] = [
  ["online", /আবেদন|অনলাইন|রেজাল্ট|ভর্তি|নিবন্ধন|apply|application|online|visa|ভিসা/i],
  ["bind", /লেমিনে|বাইন্ডিং|lamina|bind/i],
  ["scan", /স্ক্যান|scan/i],
  ["card", /nid|এনআইডি|কার্ড প্রিন্ট|ভিজিটিং|id card|card print|visiting/i],
  ["design", /ডিজাইন|ব্যানার|পোস্টার|design|banner|poster/i],
  ["photo", /ছবি|ফটো তোলা|photo(?!\s*copy)|picture|passport size/i],
  ["copy", /কপি|প্রিন্ট|copy|print/i],
  ["type", /টাইপ|কম্পোজ|সিভি|type|typing|compose|\bcv\b|resume/i],
  ["money", /বিকাশ|নগদ|রকেট|বিল|bkash|nagad|rocket|bill|payment/i],
  ["mobile", /মোবাইল|রিচার্জ|mobile|recharge|flexi/i],
];

export function shopServiceIcon(name: string): ShopIcon {
  return RULES.find(([, pattern]) => pattern.test(name))?.[0] ?? "other";
}
