"use client";

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import Link from "next/link";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
} from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Play,
  Sparkles,
  X,
} from "lucide-react";
import { T } from "@/components/i18n/I18nProvider";
import HeroServices from "@/components/HeroServices";

type Group = "photo" | "documents" | "design";

type FeaturedTool = {
  id: string;
  group: Group;
  title: string;
  category: string;
  description: string;
  href: string;
  imageSrc: string;
  accent: string;
  // Add a public asset path when a tutorial video is ready, e.g.
  // videoSrc: "/videos/home-tools/print-media.mp4".
  videoSrc: string | null;
};

const FEATURED_TOOLS: FeaturedTool[] = [
  {
    id: "print-media",
    group: "design",
    title: "Print Media",
    category: "Print & design",
    description:
      "Create banners, posters, flyers, signboards and promotional designs with ready-to-edit templates.",
    href: "/login?redirect=/print-media",
    imageSrc: "/Herothumbnail/printmedia.png",
    accent: "from-amber-100 via-orange-50 to-rose-100",
    videoSrc: null,
  },
  {
    id: "question-paper",
    group: "design",
    title: "Question Paper Maker",
    category: "Education",
    description:
      "Build school and college exam papers with your own questions, marks and layout.",
    href: "/login?redirect=/questions-create/create",
    imageSrc: "/Herothumbnail/question.png",
    accent: "from-sky-100 via-blue-50 to-indigo-100",
    videoSrc: null,
  },
  {
    id: "ai-template",
    group: "photo",
    title: "AI Template",
    category: "Creative photos",
    description:
      "Choose a design template and create a personalized photo using your own image.",
    href: "/login?redirect=/ai-template",
    imageSrc: "/Herothumbnail/aiTemplate.png",
    accent: "from-violet-100 via-fuchsia-50 to-pink-100",
    videoSrc: null,
  },
  {
    id: "ai-editor",
    group: "photo",
    title: "AI Editor",
    category: "Photo restoration",
    description:
      "Enhance old, faded or damaged photos, remove backgrounds and prepare passport-size images.",
    href: "/login?redirect=/ai-editor",
    imageSrc: "/Herothumbnail/aiEditor.png",
    accent: "from-indigo-100 via-blue-50 to-cyan-100",
    videoSrc: null,
  },
  {
    id: "bulk-photo-edit",
    group: "photo",
    title: "Bulk Photo Edit",
    category: "Batch editing",
    description:
      "Edit, resize and prepare many photos together in one simple workflow.",
    href: "/login?redirect=/bulk-photo-edit",
    imageSrc: "/Herothumbnail/bulkPhoto.png",
    accent: "from-emerald-100 via-teal-50 to-cyan-100",
    videoSrc: null,
  },
  {
    id: "document-scanner",
    group: "documents",
    title: "Document Scanner",
    category: "Document cleanup",
    description:
      "Scan documents, clean stains and shadows, sharpen text and make pages look neat.",
    href: "/login?callbackUrl=%2Fseba-lagbe-tools%2Fdocument-scanner",
    imageSrc: "/Herothumbnail/documentScan.jpg",
    accent: "from-lime-100 via-emerald-50 to-green-100",
    videoSrc: null,
  },
  {
    id: "govt-job-photo-sign",
    group: "documents",
    title: "Govt. Job Photo & Signature",
    category: "Job applications",
    description:
      "Prepare applicant photos and signatures in the dimensions and file size required for applications.",
    href: "/login?callbackUrl=%2Fseba-lagbe-tools%2Fgovt-job-photo-sign-resizer",
    imageSrc: "/Herothumbnail/governmentJob.jpg",
    accent: "from-rose-100 via-red-50 to-orange-100",
    videoSrc: null,
  },
  {
    id: "nid-joiner",
    group: "documents",
    title: "NID Joiner",
    category: "NID preparation",
    description:
      "Combine both sides of an NID into one neat, print-ready page.",
    href: "/login?callbackUrl=%2Fseba-lagbe-tools%2Fnid-joiner",
    imageSrc: "/Herothumbnail/nidJoiner.jpg",
    accent: "from-cyan-100 via-sky-50 to-blue-100",
    videoSrc: null,
  },
];


const FILTERS: { id: "all" | Group; label: string }[] = [
  { id: "all", label: "All tools" },
  { id: "photo", label: "Photo" },
  { id: "documents", label: "Documents" },
  { id: "design", label: "Design & print" },
];

const EASE = [0.22, 1, 0.36, 1] as const;

// Intro video shown from the AI Editor card in the hero deck (https://youtu.be/agi8E9vrgHU).
const HERO_YOUTUBE_ID = "agi8E9vrgHU";
const HERO_YOUTUBE_EMBED = `https://www.youtube-nocookie.com/embed/${HERO_YOUTUBE_ID}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;

/* ------------------------- Hero visual: tilt deck ------------------------- */

/* Play overlay: makes a thumbnail read as a video at a glance. */
function WatchOverlay({ onWatch }: { onWatch: () => void }) {
  return (
    <button
      type="button"
      onClick={onWatch}
      aria-label="Watch the AI Editor video"
      className="group absolute inset-0 z-10 flex cursor-pointer items-center justify-center bg-gradient-to-t from-slate-950/60 via-slate-950/10 to-slate-950/20 transition-colors duration-300 hover:from-slate-950/70 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300"
    >
      {/* play button with a soft pulse so it reads as a video at a glance */}
      <span className="relative flex h-14 w-14 items-center justify-center lg:h-16 lg:w-16">
        <span
          aria-hidden
          className="absolute inset-0 rounded-full bg-white/60 motion-safe:animate-ping [animation-duration:2.2s]"
        />
        <span className="relative flex h-full w-full items-center justify-center rounded-full bg-white text-indigo-600 shadow-2xl shadow-indigo-950/40 ring-4 ring-white/40 transition-transform duration-200 group-hover:scale-110 group-active:scale-95">
          <Play className="ml-0.5 h-6 w-6 fill-current lg:h-7 lg:w-7" />
        </span>
      </span>
      <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-slate-950/70 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
        <Play size={10} className="fill-current" />
        <T>{"Watch video"}</T>
      </span>
      {/* player-style progress bar */}
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-white/25">
        <span className="block h-full w-[18%] bg-red-500" />
      </span>
    </button>
  );
}

/* ----------------------------- Tool card ----------------------------- */

type Variant = "regular" | "feature" | "wide";

function ToolCard({
  tool,
  variant,
  onWatch,
}: {
  tool: FeaturedTool;
  variant: Variant;
  onWatch: (t: FeaturedTool) => void;
}) {
  const ref = useRef<HTMLElement>(null);

  // Cursor-following spotlight (CSS variables, no re-render)
  const onMove = (e: ReactMouseEvent<HTMLElement>) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  const feature = variant === "feature";
  const wide = variant === "wide";

  return (
    <motion.article
      ref={ref}
      layout
      onMouseMove={onMove}
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.35, ease: EASE }}
      className={`group relative flex overflow-hidden rounded-[26px] bg-white p-2.5 shadow-[0_1px_0_rgba(255,255,255,0.9)_inset,0_14px_34px_-24px_rgba(30,41,99,0.35)] ring-1 ring-slate-200/80 transition-shadow duration-300 hover:shadow-[0_28px_56px_-28px_rgba(67,56,202,0.45)] ${
        feature
          ? "flex-col sm:col-span-2 lg:row-span-2"
          : wide
            ? "flex-col sm:col-span-2 sm:flex-row"
            : "flex-col"
      }`}
    >
      {/* spotlight */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 z-20 rounded-[26px] opacity-0 transition-opacity duration-300 [background:radial-gradient(380px_circle_at_var(--mx,50%)_var(--my,50%),rgba(99,102,241,0.12),transparent_62%)] group-hover:opacity-100"
      />

      {/* media */}
      <div
        className={`relative shrink-0 overflow-hidden rounded-[18px] bg-gradient-to-br ${tool.accent} ${
          feature
            ? "aspect-video lg:aspect-auto lg:min-h-[300px] lg:flex-1"
            : wide
              ? "aspect-video sm:w-[54%]"
              : "aspect-video"
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={tool.imageSrc}
          alt={`${tool.title} preview`}
          loading="lazy"
          draggable={false}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.045]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/25 via-transparent to-transparent" />

        <div className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold text-slate-700 shadow-sm backdrop-blur">
          <T>{tool.category}</T>
        </div>

        {tool.videoSrc ? (
          <button
            type="button"
            onClick={() => onWatch(tool)}
            aria-label={`Watch ${tool.title} video`}
            className="absolute bottom-2.5 right-2.5 z-30 inline-flex h-8 items-center gap-1.5 rounded-full bg-slate-950/80 px-3 text-[10px] font-bold text-white shadow-lg backdrop-blur transition hover:bg-slate-950"
          >
            <Play size={12} fill="currentColor" />
            <T>{"Watch video"}</T>
          </button>
        ) : (
          <span className="absolute bottom-2.5 right-2.5 inline-flex h-7 items-center gap-1.5 rounded-full bg-white/75 px-2.5 text-[10px] font-semibold text-slate-600 backdrop-blur">
            <Play size={10} />
            <T>{"Video coming soon"}</T>
          </span>
        )}
      </div>

      {/* body */}
      <div
        className={`relative z-10 flex flex-1 flex-col px-2 pb-1 pt-3.5 ${
          wide ? "sm:justify-center sm:px-5" : ""
        }`}
      >
        <h3
          className={`font-extrabold leading-snug tracking-[-0.015em] text-slate-950 ${
            feature ? "text-xl sm:text-2xl" : "text-[15px] sm:text-base"
          }`}
        >
          <T>{tool.title}</T>
        </h3>
        <p
          className={`mt-1.5 leading-relaxed text-slate-500 ${
            feature
              ? "max-w-md text-[13px] sm:text-sm"
              : "line-clamp-2 text-xs"
          }`}
        >
          <T>{tool.description}</T>
        </p>
        <div className="mt-auto pt-4">
          <Link
            href={tool.href}
            className="group/btn inline-flex h-9 items-center gap-1.5 rounded-full bg-slate-100 pl-4 pr-3 text-xs font-bold text-slate-800 transition-colors duration-200 after:absolute after:inset-0 after:content-[''] hover:bg-slate-950 hover:text-white group-hover:bg-slate-950 group-hover:text-white"
          >
            <T>{"Open tool"}</T>
            <ArrowRight
              size={14}
              className="transition-transform duration-200 group-hover/btn:translate-x-0.5"
            />
          </Link>
        </div>
      </div>
    </motion.article>
  );
}

/* ------------------------------ Section ------------------------------ */

export default function FeaturedToolsShowcase() {
  const [activeVideo, setActiveVideo] = useState<FeaturedTool | null>(null);
  const [heroVideoOpen, setHeroVideoOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | Group>("all");

  const modalOpen = Boolean(activeVideo) || heroVideoOpen;
  useEffect(() => {
    if (!modalOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveVideo(null);
        setHeroVideoOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [modalOpen]);

  const visible =
    filter === "all"
      ? FEATURED_TOOLS
      : FEATURED_TOOLS.filter((t) => t.group === filter);

  const variantFor = (i: number): Variant => {
    if (filter !== "all") return "regular";
    if (i === 0) return "feature";
    if (i === visible.length - 1) return "wide";
    return "regular";
  };

  const countOf = (id: "all" | Group) =>
    id === "all"
      ? FEATURED_TOOLS.length
      : FEATURED_TOOLS.filter((t) => t.group === id).length;

  return (
    <section
      id="featured-tools"
      className="relative isolate overflow-hidden bg-gradient-to-b from-[#F8F9FF] via-[#F6F8FF] to-[#F3F5FD] px-4 pb-10 pt-[100px] sm:px-6 sm:pb-14 sm:pt-[116px] lg:px-10"
    >
      {/* background: aurora + fine grid */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-48 left-[8%] h-[30rem] w-[44rem] rounded-full bg-gradient-to-r from-blue-300/40 to-indigo-300/30 blur-3xl" />
        <div className="absolute -top-40 right-[-6%] h-[28rem] w-[38rem] rounded-full bg-gradient-to-l from-fuchsia-200/50 to-violet-300/40 blur-3xl" />
        <div className="absolute inset-0 [background-image:linear-gradient(to_right,rgba(30,41,99,0.055)_1px,transparent_1px),linear-gradient(to_bottom,rgba(30,41,99,0.055)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_80%_60%_at_50%_0%,#000_30%,transparent_100%)]" />
      </div>

      <div className="mx-auto max-w-[1240px]">
        {/* ================= HERO ================= */}
        <div className="grid items-start gap-6 pb-12 lg:grid-cols-[350px_minmax(0,1fr)] xl:grid-cols-[390px_minmax(0,1fr)]">
          <div className="min-w-0">
            <h1 className="text-[32px] font-black leading-[1.2] text-slate-950 xl:text-[36px]">
              <T>{"Your everyday digital work, all in one place"}</T>
              <span className="block bg-gradient-to-r from-blue-700 via-indigo-600 to-fuchsia-600 bg-clip-text pb-1 text-transparent">
                <T>{"Choose a tool. Get it done."}</T>
              </span>
            </h1>
            <Link
              href="/tools"
              className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-6 text-sm font-bold text-white shadow-lg shadow-indigo-500/30 transition hover:-translate-y-0.5"
            >
              <T>{"Explore all tools"}</T>
              <ArrowRight size={16} />
            </Link>

            {/* ভিডিও: বাটনের ঠিক নিচে */}
            <div className="mt-4 rounded-[22px] bg-white p-1.5 shadow-[0_28px_50px_-26px_rgba(30,41,99,0.55)] ring-1 ring-slate-900/10">
              <div className="relative aspect-video overflow-hidden rounded-[17px] bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/Herothumbnail/aiEditor.png" alt="AI Editor video" className="h-full w-full object-cover" draggable={false} />
                <WatchOverlay onWatch={() => setHeroVideoOpen(true)} />
              </div>
            </div>

            <p className="mt-4 flex flex-wrap gap-x-4 text-sm font-bold text-slate-700">
              <span>30+ <T>{"smart tools"}</T></span>
              <span>35,000+ <T>{"happy users"}</T></span>
            </p>
          </div>

          <HeroServices />
        </div>

        {/* ================= TOOLS ================= */}
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="h-6 w-1 rounded-full bg-gradient-to-b from-blue-600 to-fuchsia-600" />
            <h2 className="text-lg font-extrabold tracking-tight text-slate-950 sm:text-xl">
              <T>{"Explore our featured tools"}</T>
            </h2>
          </div>

          <LayoutGroup id="tool-filter">
            <div
              role="tablist"
              className="flex max-w-full gap-1 overflow-x-auto rounded-full border border-slate-200/90 bg-white/80 p-1 shadow-sm backdrop-blur [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {FILTERS.map((f) => {
                const active = filter === f.id;
                return (
                  <button
                    key={f.id}
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(f.id)}
                    className={`relative isolate shrink-0 cursor-pointer rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                      active
                        ? "text-white"
                        : "text-slate-600 hover:text-slate-950"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="filter-pill"
                        className="absolute inset-0 -z-10 rounded-full bg-slate-950 shadow-md"
                        transition={{
                          type: "spring",
                          stiffness: 460,
                          damping: 36,
                        }}
                      />
                    )}
                    <T>{f.label}</T>
                    <span
                      className={`ml-1.5 text-[10px] ${
                        active ? "text-white/60" : "text-slate-400"
                      }`}
                    >
                      {countOf(f.id)}
                    </span>
                  </button>
                );
              })}
            </div>
          </LayoutGroup>
        </div>

        <motion.div
          layout
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <AnimatePresence mode="popLayout">
            {visible.map((tool, i) => (
              <ToolCard
                key={tool.id}
                tool={tool}
                variant={variantFor(i)}
                onWatch={setActiveVideo}
              />
            ))}
          </AnimatePresence>
        </motion.div>

        {/* footer strip */}
        <div className="mt-6 flex flex-col items-center justify-between gap-3 rounded-[22px] border border-indigo-100/80 bg-white/80 px-5 py-3.5 text-center shadow-sm backdrop-blur sm:flex-row sm:text-left">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-md shadow-indigo-500/30">
              <Sparkles size={16} />
            </span>
            <p className="text-xs font-semibold leading-relaxed text-slate-600">
              <T>
                {
                  "New to Seba Lagbe? Browse the tools first, then sign in whenever you are ready to use one."
                }
              </T>
            </p>
          </div>
          <Link
            href="/tools"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-extrabold text-indigo-700 hover:text-violet-700"
          >
            <T>{"See all tools"}</T>
            <ArrowRight size={13} />
          </Link>
        </div>
      </div>

      {/* video modal (unchanged behaviour) */}
      <AnimatePresence>
        {activeVideo && activeVideo.videoSrc && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setActiveVideo(null);
            }}
            className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label={`${activeVideo.title} tutorial`}
          >
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              className="w-full max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-slate-950 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-white">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">
                    <T>{activeVideo.title}</T>
                  </p>
                  <p className="text-[11px] text-slate-400">
                    <T>{"Seba Lagbe video guide"}</T>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveVideo(null)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                  aria-label="Close video"
                >
                  <X size={18} />
                </button>
              </div>
              <video
                key={activeVideo.videoSrc}
                src={activeVideo.videoSrc}
                controls
                autoPlay
                playsInline
                className="aspect-video w-full bg-black"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* hero YouTube video modal: the iframe only mounts while open, so closing stops playback */}
      <AnimatePresence>
        {heroVideoOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setHeroVideoOpen(false);
            }}
            className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="AI Editor video"
          >
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              className="w-full max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-slate-950 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-white">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">
                    <T>{"AI Editor"}</T>
                  </p>
                  <p className="text-[11px] text-slate-400">
                    <T>{"Seba Lagbe video guide"}</T>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHeroVideoOpen(false)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                  aria-label="Close video"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="aspect-video w-full bg-black">
                <iframe
                  src={HERO_YOUTUBE_EMBED}
                  title="Seba Lagbe AI Editor video"
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
