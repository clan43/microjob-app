// components/GovLinksSection.tsx
// হোমপেজের জরুরি সরকারি লিংক কার্ড। নতুন লিংক যোগ করতে GROUPS-এ এক লাইন যোগ করুন।
"use client";

import { useState } from "react";
import { ArrowUpRight, Briefcase, FileCheck2, GraduationCap, IdCard, LandPlot, Plane, Receipt } from "lucide-react";

type LinkItem = [title: string, note: string, url: string];

export const GROUPS = [
  { name: "NID ও জন্ম নিবন্ধন", Icon: IdCard, tone: "bg-blue-50 text-blue-700", links: [
    ["NID সেবা", "নতুন আবেদন, সংশোধন, ডাউনলোড", "https://services.nidw.gov.bd/"],
    ["জন্ম / মৃত্যু সনদ যাচাই", "১৭ ডিজিটের নম্বর ও জন্মতারিখ দিয়ে", "https://everify.bdris.gov.bd/"],
    ["জন্ম নিবন্ধন আবেদন", "নতুন আবেদন ও সংশোধন", "https://bdris.gov.bd/"],
  ] },
  { name: "চাকরির আবেদন", Icon: Briefcase, tone: "bg-violet-50 text-violet-700", links: [
    ["টেলিটক চাকরি", "সরকারি চাকরির অনলাইন আবেদন", "https://alljobs.teletalk.com.bd/"],
    ["BPSC আবেদন", "BCS ও নন-ক্যাডার", "https://bpsc.teletalk.com.bd/"],
  ] },
  { name: "ভূমি সেবা", Icon: LandPlot, tone: "bg-emerald-50 text-emerald-700", links: [
    ["ভূমি সেবা পোর্টাল", "সব ভূমি সেবা এক জায়গায়", "https://land.gov.bd/"],
    ["ই-নামজারি", "মিউটেশন আবেদন ও অবস্থা", "https://mutation.land.gov.bd/"],
    ["ভূমি উন্নয়ন কর", "অনলাইনে খাজনা পরিশোধ", "https://ldtax.gov.bd/"],
    ["খতিয়ান / পর্চা", "খতিয়ান ও মৌজা ম্যাপ খোঁজা", "https://dlrms.land.gov.bd/"],
  ] },
  { name: "ট্যাক্স ও ব্যবসা", Icon: Receipt, tone: "bg-amber-50 text-amber-700", links: [
    ["ই-রিটার্ন", "আয়কর রিটার্ন জমা", "https://etaxnbr.gov.bd/"],
    ["ভ্যাট অনলাইন", "BIN নিবন্ধন ও ভ্যাট রিটার্ন", "https://vat.gov.bd/"],
  ] },
  { name: "পাসপোর্ট ও বিদেশ", Icon: Plane, tone: "bg-sky-50 text-sky-700", links: [
    ["ই-পাসপোর্ট", "আবেদন ও স্ট্যাটাস চেক", "https://www.epassport.gov.bd/"],
    ["পুলিশ ক্লিয়ারেন্স", "অনলাইন আবেদন", "https://pcc.police.gov.bd/"],
    ["BMET", "প্রবাসী প্রশিক্ষণ ও নিবন্ধন", "https://bmet.gov.bd/"],
    ["সৌদি ভিসা চেক", "সৌদি সরকারি ভিসা সাইট", "https://visa.mofa.gov.sa/"],
  ] },
  { name: "শিক্ষা", Icon: GraduationCap, tone: "bg-rose-50 text-rose-700", links: [
    ["বোর্ড রেজাল্ট", "JSC, SSC, HSC", "http://www.educationboardresults.gov.bd/"],
    ["জাতীয় বিশ্ববিদ্যালয়", "ভর্তি, ফরম ফিলাপ, রেজাল্ট", "https://www.nu.ac.bd/"],
    ["কলেজ ভর্তি (XI)", "একাদশ শ্রেণিতে ভর্তি আবেদন", "https://xiclassadmission.gov.bd/"],
  ] },
  { name: "অন্যান্য কাজ", Icon: FileCheck2, tone: "bg-slate-100 text-slate-700", links: [
    ["ড্রাইভিং লাইসেন্স (BRTA)", "লাইসেন্স ও গাড়ির সেবা", "https://bsp.brta.gov.bd/"],
    ["ট্রেনের টিকিট", "রেলওয়ে ই-টিকিট", "https://eticket.railway.gov.bd/"],
    ["ভাতা আবেদন", "বয়স্ক, বিধবা, প্রতিবন্ধী ভাতা", "https://mis.bhata.gov.bd/"],
    ["MyGov", "বিভিন্ন সরকারি আবেদন", "https://www.mygov.bd/"],
  ] },
  { name: "সরকারি পোর্টাল", Icon: FileCheck2, tone: "bg-green-50 text-green-700", links: [
    ["জাতীয় তথ্য বাতায়ন", "সব সরকারি দপ্তরের ওয়েবসাইট", "https://bangladesh.gov.bd/"],
    ["নির্বাচন কমিশন", "ভোটার ও নির্বাচন তথ্য", "https://www.ecs.gov.bd/"],
    ["আইন ও বিধি", "বাংলাদেশের সব আইন", "https://bdlaws.minlaw.gov.bd/"],
    ["ই-জিপি টেন্ডার", "সরকারি দরপত্র", "https://www.eprocure.gov.bd/"],
    ["বাংলাদেশ পুলিশ", "অনলাইন সেবা", "https://www.police.gov.bd/"],
    ["সুপ্রিম কোর্ট", "মামলার কার্যতালিকা ও রায়", "https://www.supremecourt.gov.bd/"],
  ] },
  { name: "বিদ্যুৎ, গ্যাস ও ডাক", Icon: Receipt, tone: "bg-yellow-50 text-yellow-700", links: [
    ["পল্লী বিদ্যুৎ", "সংযোগ আবেদন ও সেবা", "https://reb.gov.bd/"],
    ["DESCO", "বিল ও মিটার সেবা", "https://desco.org.bd/"],
    ["DPDC", "বিল ও সংযোগ", "https://dpdc.org.bd/"],
    ["NESCO", "উত্তরাঞ্চলের বিদ্যুৎ", "https://nesco.gov.bd/"],
    ["তিতাস গ্যাস", "বিল ও গ্রাহক সেবা", "https://www.titasgas.org.bd/"],
    ["ঢাকা ওয়াসা", "পানির বিল", "https://dwasa.org.bd/"],
    ["ডাক বিভাগ", "চিঠি ও পার্সেল সেবা", "https://bdpost.gov.bd/"],
  ] },
  { name: "স্বাস্থ্য ও কৃষি", Icon: FileCheck2, tone: "bg-teal-50 text-teal-700", links: [
    ["স্বাস্থ্য অধিদপ্তর", "স্বাস্থ্য তথ্য ও সেবা", "https://dghs.gov.bd/"],
    ["টিকা নিবন্ধন", "ভ্যাকসিন কার্ড ও সনদ", "https://surokkha.gov.bd/"],
    ["কৃষি তথ্য সার্ভিস", "কৃষি পরামর্শ", "https://ais.gov.bd/"],
    ["আবহাওয়া", "পূর্বাভাস ও সতর্কতা", "https://www.bmd.gov.bd/"],
  ] },
  { name: "ব্যবসা ও নিবন্ধন", Icon: Briefcase, tone: "bg-orange-50 text-orange-700", links: [
    ["RJSC", "কোম্পানি ও ফার্ম নিবন্ধন", "https://roc.gov.bd/"],
    ["ট্রেডমার্ক ও পেটেন্ট", "DPDT আবেদন", "https://dpdt.gov.bd/"],
    ["বিডা", "বিনিয়োগ সেবা", "https://bida.gov.bd/"],
    ["কপিরাইট অফিস", "কপিরাইট নিবন্ধন", "https://copyrightoffice.gov.bd/"],
    ["সমবায় অধিদপ্তর", "সমিতি নিবন্ধন", "https://coop.gov.bd/"],
  ] },
  { name: "চাকরি ও শিক্ষা বোর্ড", Icon: GraduationCap, tone: "bg-indigo-50 text-indigo-700", links: [
    ["NTRCA", "শিক্ষক নিবন্ধন", "https://ntrca.gov.bd/"],
    ["প্রাথমিক শিক্ষা অধিদপ্তর", "প্রাথমিক শিক্ষক নিয়োগ", "https://dpe.gov.bd/"],
    ["বাংলাদেশ ব্যাংক চাকরি", "ব্যাংক নিয়োগ আবেদন", "https://erecruitment.bb.org.bd/"],
    ["উন্মুক্ত বিশ্ববিদ্যালয়", "ভর্তি ও রেজাল্ট", "https://www.bou.ac.bd/"],
    ["কারিগরি শিক্ষা বোর্ড", "রেজাল্ট ও নোটিশ", "https://bteb.gov.bd/"],
    ["মাদ্রাসা শিক্ষা বোর্ড", "নোটিশ ও সেবা", "https://bmeb.gov.bd/"],
  ] },
] satisfies { name: string; Icon: typeof IdCard; tone: string; links: LinkItem[] }[];

export default function GovLinksSection() {
  const [active, setActive] = useState("সব");
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const visible = GROUPS.filter((g) => active === "সব" || g.name === active);

  return (
    <section id="gov-links" className="bg-white px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-[1240px]">
        <h2 className="text-2xl font-extrabold text-slate-950">দোকানের দরকারি সরকারি লিংক</h2>
        <p className="mt-2 text-sm text-slate-600">এক ক্লিকে অফিসিয়াল সাইট নতুন ট্যাবে খুলবে।</p>

        <input
          type="search"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setActive("সব"); }}
          placeholder="লিংক খুঁজুন, যেমন: বিদ্যুৎ, পাসপোর্ট"
          aria-label="লিংক খুঁজুন"
          className="mt-4 w-full max-w-md rounded-full border border-slate-200 px-5 py-3 text-sm text-slate-900 outline-none focus:border-blue-500"
        />

        <div className="mt-5 flex flex-wrap gap-2">
          {["সব", ...GROUPS.map((g) => g.name)].map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={active === name}
              onClick={() => setActive(name)}
              className={`rounded-full border px-4 py-2 text-sm font-bold ${
                active === name ? "border-slate-950 bg-slate-950 text-white" : "border-slate-200 text-slate-700 hover:border-slate-400"
              }`}
            >
              {name}
            </button>
          ))}
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {visible.flatMap(({ name, Icon, tone, links }) =>
            links.filter(([t, n]) => (t + " " + n + " " + name).toLowerCase().includes(q)).map(([title, note, url]) => (
              <a
                key={name + title}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3 rounded-2xl border border-slate-200 p-4 transition hover:border-blue-500 hover:shadow-md"
              >
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                  <Icon size={21} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-bold text-slate-900">{title}</span>
                  <span className="block text-xs text-slate-500">{note}</span>
                </span>
                <ArrowUpRight size={16} className="shrink-0 text-slate-400 group-hover:text-blue-600" />
              </a>
            )),
          )}
        </div>
      </div>
    </section>
  );
}
