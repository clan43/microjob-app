// components/HeroServices.tsx
// হিরোর ডান পাশের ট্যাব + সরকারি লিংক গ্রিড। লিংকের URL আসে GovLinksSection-এর GROUPS থেকে।
"use client";

import { useState } from "react";
import { LayoutGrid } from "lucide-react";
import { GROUPS } from "@/components/GovLinksSection";

// প্রতিটি ট্যাবে সর্বোচ্চ ১৪টি শিরোনাম (১৫ নম্বর ঘর "আরো সেবা")। শিরোনাম GROUPS-এর সাথে হুবহু মিলতে হবে।
const TABS: { name: string; titles: string[] }[] = [
  { name: "জনপ্রিয় সেবা", titles: ["টেলিটক চাকরি", "ই-পাসপোর্ট", "বোর্ড রেজাল্ট", "NID সেবা", "ড্রাইভিং লাইসেন্স (BRTA)", "ই-রিটার্ন", "জন্ম / মৃত্যু সনদ যাচাই", "পল্লী বিদ্যুৎ", "পুলিশ ক্লিয়ারেন্স", "জন্ম নিবন্ধন আবেদন", "ই-নামজারি", "ট্রেনের টিকিট", "খতিয়ান / পর্চা", "ভূমি উন্নয়ন কর"] },
  { name: "নাগরিক সেবা", titles: ["NID সেবা", "ই-পাসপোর্ট", "ড্রাইভিং লাইসেন্স (BRTA)", "জন্ম / মৃত্যু সনদ যাচাই", "পুলিশ ক্লিয়ারেন্স", "ভাতা আবেদন", "জন্ম নিবন্ধন আবেদন", "BMET", "MyGov", "নির্বাচন কমিশন", "সৌদি ভিসা চেক", "টিকা নিবন্ধন", "জাতীয় তথ্য বাতায়ন", "বাংলাদেশ পুলিশ"] },
  { name: "ভূমি ও ট্যাক্স", titles: ["ভূমি সেবা পোর্টাল", "ই-রিটার্ন", "RJSC", "ই-নামজারি", "ভ্যাট অনলাইন", "ট্রেডমার্ক ও পেটেন্ট", "ভূমি উন্নয়ন কর", "ই-জিপি টেন্ডার", "বিডা", "খতিয়ান / পর্চা", "সমবায় অধিদপ্তর", "কপিরাইট অফিস"] },
  { name: "বিল ও টিকিট", titles: ["পল্লী বিদ্যুৎ", "তিতাস গ্যাস", "ট্রেনের টিকিট", "DESCO", "ঢাকা ওয়াসা", "ডাক বিভাগ", "DPDC", "ভূমি উন্নয়ন কর", "NESCO"] },
  { name: "চাকরি ও শিক্ষা", titles: ["টেলিটক চাকরি", "বোর্ড রেজাল্ট", "NTRCA", "BPSC আবেদন", "জাতীয় বিশ্ববিদ্যালয়", "প্রাথমিক শিক্ষা অধিদপ্তর", "বাংলাদেশ ব্যাংক চাকরি", "কলেজ ভর্তি (XI)", "উন্মুক্ত বিশ্ববিদ্যালয়", "কারিগরি শিক্ষা বোর্ড", "মাদ্রাসা শিক্ষা বোর্ড"] },
];

const ALL_LINKS = new Map(
  GROUPS.flatMap(({ Icon, tone, links }) =>
    links.map(([title, note, url]) => [title, { title, note, url, Icon, tone }] as const),
  ),
);

const CELL =
  "flex min-w-0 items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-indigo-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500";

export default function HeroServices() {
  const [active, setActive] = useState(0);

  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-[22px] bg-white shadow-[0_28px_60px_-36px_rgba(30,41,99,0.45)] ring-1 ring-slate-900/10">
      <div className="flex gap-1 overflow-x-auto border-b border-slate-100 bg-slate-50/80 p-2 [scrollbar-width:none]">
        {TABS.map((tab, i) => (
          <button
            key={tab.name}
            type="button"
            aria-pressed={active === i}
            onClick={() => setActive(i)}
            className={`flex-1 shrink-0 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 ${
              active === i
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-white hover:text-indigo-700"
            }`}
          >
            {tab.name}
          </button>
        ))}
      </div>

      <div className="grid flex-1 content-between gap-1 p-3 sm:grid-cols-2 xl:grid-cols-3">
        {TABS[active].titles.map((t) => {
          const link = ALL_LINKS.get(t);
          if (!link) return null;
          const { title, note, url, Icon } = link;
          return (
            <a key={title} href={url} target="_blank" rel="noopener noreferrer" className={CELL}>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-indigo-600`}>
                <Icon size={19} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-slate-900">{title}</span>
                <span className="block truncate text-xs text-slate-500">{note}</span>
              </span>
            </a>
          );
        })}
        <a href="#gov-links" className={CELL}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
            <LayoutGrid size={20} />
          </span>
          <span>
            <span className="block text-sm font-bold text-indigo-700">আরো সেবা দেখুন</span>
            <span className="block text-xs text-slate-500">সব লিংক এক জায়গায়</span>
          </span>
        </a>
      </div>
    </div>
  );
}
