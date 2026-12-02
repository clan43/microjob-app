"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Crown,
  CreditCard,
  Download,
  FileText,
  Gift,
  History,
  ImageIcon,
  Layers,
  LayoutTemplate,
  Loader2,
  Mail,
  Megaphone,
  Monitor,
  Package,
  Receipt,
  RotateCcw,
  Share2,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Store,
  Video,
  type LucideIcon,
} from "lucide-react";
import DashboardNavbar from "@/app/dashboard/_components/DashboardNavbar";
import SubscriptionLock from "@/app/ai-template/components/SubscriptionLock";
import RetentionNotice from "@/app/_components/RetentionNotice";
import useWarmPing from "@/app/ai-editor/_components/useWarmPing";
import { buildImageUploadRequest } from "@/lib/clientUpload";
import { notifyMyFilesSaved } from "@/app/_lib/myFilesNotice";
import {
  BACKGROUND_OPTIONS,
  COLOR_OPTIONS,
  DESIGN_GROUPS,
  DESIGN_TYPES,
  DESIGN_TYPES_BY_ID,
  EXTRA_OPTIONS,
  FIELD_LIMITS,
  LANGUAGE_OPTIONS,
  MAX_COLORS,
  MAX_EXTRAS,
  PALETTES,
  SHOP_CATEGORIES,
  STYLE_OPTIONS,
  emptyForm,
  validateForm,
  type DesignForm,
  type DesignGroupId,
  type DesignTypeId,
} from "./designData";

// Same wording as the AI Editor / AI Template pages: never mention the AI provider to users.
const FRIENDLY_GENERATION_ERROR =
  "একটু অপেক্ষা করুন, ডিজাইনটি তৈরি হতে সাধারণের চেয়ে বেশি সময় লাগছে। কিছুক্ষণ পর আবার চেষ্টা করুন।";

const ICONS: Record<string, LucideIcon> = {
  crown: Crown,
  card: CreditCard,
  package: Package,
  image: ImageIcon,
  share: Share2,
  phone: Smartphone,
  layout: LayoutTemplate,
  video: Video,
  monitor: Monitor,
  bag: ShoppingBag,
  megaphone: Megaphone,
  file: FileText,
  menu: Layers,
  receipt: Receipt,
  gift: Gift,
  mail: Mail,
  party: Store,
  star: Star,
};

const LOADING_STEPS = [
  "আপনার তথ্য সাজানো হচ্ছে...",
  "লেআউট ও রং ঠিক করা হচ্ছে...",
  "লেখা ও আইকন বসানো হচ্ছে...",
  "শেষ ছোঁয়া দেওয়া হচ্ছে...",
  "আর একটু, প্রায় হয়ে গেছে...",
];

type HistoryItem = { id: number; image: string; typeId: DesignTypeId; name: string };

async function persistGeneratedFile(image: string, name: string): Promise<boolean> {
  try {
    let url = image;
    let publicId = "";

    if (image.startsWith("data:")) {
      const uploadRequest = buildImageUploadRequest(image);
      const uploadResponse = await fetch("/api/upload", {
        method: "POST",
        headers: uploadRequest.headers,
        credentials: "include",
        body: uploadRequest.body,
      });
      const upload = await uploadResponse.json().catch(() => null);
      if (!uploadResponse.ok || !upload?.success || !upload?.url) return false;
      url = upload.url;
      publicId = upload.publicId || "";
    }

    const saveResponse = await fetch("/api/my-files", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        name,
        category: "ai-design-generated",
        toolName: "AI Design",
        workspace: "creative",
        group: "image",
        url,
        publicId,
      }),
    });
    return saveResponse.ok;
  } catch (error) {
    console.error("Failed to save AI Design result to My Files:", error);
    return false;
  }
}

function looksTechnical(raw: string): boolean {
  return (
    !raw ||
    raw.length > 300 ||
    /gemini|google|playwright|failed to fetch|networkerror|\[page:|signInVisible|buttons:|\bsession\b|\bbot\b|https?:\/\//i.test(raw)
  );
}

/** Converts the generated image to a JPG file (white background) for easy sharing. */
function toJpgUrl(src: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("canvas"));
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      resolve(canvas.toDataURL("image/jpeg", 0.95));
    };
    img.onerror = () => reject(new Error("image"));
    img.src = src;
  });
}

function isDark(hex: string): boolean {
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 < 140;
}

// Every colour below comes from the --t-* website theme variables (globals.css), exactly like
// My Files / AI Editor / the dashboard, so this page follows whatever theme the user picks in My Brand.
const inputClass =
  "w-full rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] px-3 py-2.5 text-[15px] text-[color:var(--t-ink)] outline-none transition placeholder:text-[color:var(--t-muted-2)] hover:border-[color:var(--t-muted-2)] focus:border-[color:var(--t-accent)] focus:ring-2 focus:ring-[color:var(--t-accent)]/20";

function Field({
  label,
  optional,
  counter,
  children,
}: {
  label: string;
  optional?: boolean;
  counter?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center gap-2 text-[14px] font-semibold text-[color:var(--t-ink)]">
        {label}
        {optional && <span className="text-[12px] font-normal text-[color:var(--t-muted-2)]">(ঐচ্ছিক)</span>}
        {counter && <span className="ml-auto text-[11.5px] font-normal text-[color:var(--t-muted-2)]">{counter}</span>}
      </span>
      {children}
    </label>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[14px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 ${
        active
          ? "border-[color:var(--t-accent)] bg-[color:var(--t-accent)] text-white shadow-sm"
          : "border-[color:var(--t-line)] bg-[color:var(--t-card)] text-[color:var(--t-ink)] hover:border-[color:var(--t-line-2)] hover:bg-[color:var(--t-hover)]"
      }`}
    >
      {active && <Check size={14} />}
      {children}
    </button>
  );
}

function StepTitle({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <h2 className="flex items-center gap-2.5 text-[16px] font-bold text-[color:var(--t-ink)]">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[color:var(--t-accent)] text-[12.5px] font-bold text-white">
        {n}
      </span>
      {children}
    </h2>
  );
}

export default function AIDesignPage() {
  const [form, setForm] = useState<DesignForm>(() => emptyForm("logo"));
  const [group, setGroup] = useState<DesignGroupId | "all">("all");
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ image: string; typeId: DesignTypeId } | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [stepIndex, setStepIndex] = useState(0);
  const [downloadBusy, setDownloadBusy] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const historyId = useRef(0);

  const type = DESIGN_TYPES_BY_ID[form.type];

  // Tell the image server a visitor is here, so it can get a page ready.
  useWarmPing(Boolean(form.shopName.trim()));

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Cycles the friendly progress messages while an image is being made.
  useEffect(() => {
    if (!isGenerating) return;
    const id = window.setInterval(() => setStepIndex((i) => Math.min(i + 1, LOADING_STEPS.length - 1)), 9000);
    return () => window.clearInterval(id);
  }, [isGenerating]);

  const update = useCallback(<K extends keyof DesignForm>(key: K, value: DesignForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  }, []);

  const selectType = useCallback((id: DesignTypeId) => {
    setForm((current) => ({
      ...current,
      type: id,
      variant: DESIGN_TYPES_BY_ID[id].variants[0]?.value ?? "",
      // A video thumbnail / channel banner is for a creator, not the default grocery shop.
      shopCategory:
        (id === "thumbnail" || id === "youtube-banner") && current.shopCategory === "grocery" ? "creator" : current.shopCategory,
    }));
    setError("");
  }, []);

  const toggleColor = (value: string) => {
    setForm((current) => {
      if (current.colors.includes(value)) {
        return { ...current, colors: current.colors.filter((item) => item !== value) };
      }
      if (current.colors.length >= MAX_COLORS) return current;
      return { ...current, colors: [...current.colors, value] };
    });
  };

  const toggleExtra = (value: string) => {
    setForm((current) => {
      if (current.extras.includes(value)) {
        return { ...current, extras: current.extras.filter((item) => item !== value) };
      }
      if (current.extras.length >= MAX_EXTRAS) return current;
      return { ...current, extras: [...current.extras, value] };
    });
  };

  const fillSample = () => {
    const sample = type.sample;
    setForm((current) => ({
      ...current,
      shopName: sample.shopName,
      tagline: sample.tagline ?? "",
      offer: sample.offer ?? "",
      contact: sample.contact ?? "",
      social: sample.social ?? "",
      items: sample.items ?? "",
      shopCategory: sample.shopCategory ?? current.shopCategory,
    }));
    setError("");
  };

  const handleGenerate = useCallback(async () => {
    if (isGenerating) return;

    const problem = validateForm(form);
    if (problem) {
      setError(problem);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 300_000);

    setIsGenerating(true);
    setStepIndex(0);
    setError("");
    setResult(null);

    const generatedType = form.type;
    const generatedName = form.shopName.trim();

    try {
      const formData = new FormData();
      // Only the form's choices go to the server. The server writes the prompt itself
      // (no free prompt, no photo upload), so the tool stays a branding designer.
      formData.append("design", JSON.stringify(form));

      const response = await fetch("/api/design-generate", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });
      const data = await response.json().catch(() => null);
      window.dispatchEvent(new Event("sohozkaj:generation-finished"));

      if (response.status === 403 && data?.code === "SUBSCRIPTION_REQUIRED") {
        window.dispatchEvent(new Event("sohozkaj:subscription-required"));
        return;
      }

      if (!response.ok || !data?.success || !data.image) {
        const rawMessage = typeof data?.error === "string" ? data.error : "";
        throw new Error(looksTechnical(rawMessage) ? FRIENDLY_GENERATION_ERROR : rawMessage);
      }

      if (abortRef.current !== controller) return;
      setResult({ image: data.image, typeId: generatedType });
      historyId.current += 1;
      setHistory((current) =>
        [{ id: historyId.current, image: data.image as string, typeId: generatedType, name: generatedName }, ...current].slice(0, 6),
      );

      const label = DESIGN_TYPES_BY_ID[generatedType].label;
      void persistGeneratedFile(
        data.image,
        `${label} · ${generatedName.slice(0, 60)} · ${new Date().toISOString().slice(0, 10)}`,
      ).then((saved) => {
        if (saved) notifyMyFilesSaved();
      });
    } catch (caught) {
      if (abortRef.current !== controller) return;
      if (timedOut) {
        setError("ডিজাইন তৈরি হতে অনেক সময় লাগছে। একটু পরে আবার চেষ্টা করুন।");
      } else {
        console.error("Design generation error:", caught);
        const raw = caught instanceof Error ? caught.message : "";
        setError(looksTechnical(raw) ? FRIENDLY_GENERATION_ERROR : raw);
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (abortRef.current === controller) {
        abortRef.current = null;
        setIsGenerating(false);
      }
    }
  }, [form, isGenerating]);

  const shown = result ? DESIGN_TYPES_BY_ID[result.typeId] : type;

  const visibleTypes = useMemo(
    () => (group === "all" ? DESIGN_TYPES : DESIGN_TYPES.filter((item) => item.group === group)),
    [group],
  );

  const fileBase = `${shown.id}-${form.shopName.trim().slice(0, 30).replace(/[\\/:*?"<>|\s]+/g, "-") || "design"}`;

  const downloadJpg = async () => {
    if (!result || downloadBusy) return;
    setDownloadBusy(true);
    try {
      const url = await toJpgUrl(result.image);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${fileBase}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      setError("JPG ডাউনলোড হয়নি, PNG ডাউনলোড করুন।");
    } finally {
      setDownloadBusy(false);
    }
  };

  // Live preview colours (before generating): built from the chosen colours so the page feels alive.
  const liveColors = form.colors.map((value) => COLOR_OPTIONS.find((item) => item.value === value)?.hex).filter(Boolean) as string[];
  const liveBg =
    liveColors.length >= 2
      ? `linear-gradient(135deg, ${liveColors.join(", ")})`
      : liveColors.length === 1
        ? liveColors[0]
        : "";
  const liveText = liveColors.length && !isDark(liveColors[0]) ? "#111827" : "#ffffff";

  return (
    <div className="min-h-screen bg-gradient-to-b from-[color:var(--t-bg)] to-[color:var(--t-bg-2)] text-[color:var(--t-ink)]">
      <DashboardNavbar />
      <SubscriptionLock />
      <main className="mx-auto w-full max-w-[1400px] px-4 pb-24 pt-6 sm:px-6">
        <RetentionNotice variant="compact" className="mb-4" locale="bn" />

        <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2.5 text-[30px] font-bold leading-tight text-[color:var(--t-ink)]">
              এআই ডিজাইন
              <span className="rounded-full bg-[color:var(--t-accent)] px-2.5 py-0.5 text-[12px] font-semibold text-white">
                {DESIGN_TYPES.length}+ ডিজাইন
              </span>
            </h1>
            <p className="mt-1 max-w-3xl text-[15px] text-[color:var(--t-ink-2)]">
              লোগো, ইউটিউব থাম্বনেইল, ফেসবুক কভার, ব্যানার, পোস্টার, স্টোরি, ভিজিটিং কার্ড, মেনু, উৎসবের শুভেচ্ছা — সবকিছু এক জায়গায়।
              ধরন বেছে নিন, তথ্য দিন, বাকিটা এআই করবে।
            </p>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          {/* ------------------------------ form ------------------------------ */}
          <section className="space-y-7 rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-bg-3)] p-5 shadow-sm">
            {/* 1 — type */}
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <StepTitle n={1}>কী বানাতে চান?</StepTitle>
              </div>

              <div className="mb-3 flex flex-wrap gap-1.5">
                <Chip active={group === "all"} onClick={() => setGroup("all")}>
                  সব
                </Chip>
                {DESIGN_GROUPS.map((item) => (
                  <Chip key={item.id} active={group === item.id} onClick={() => setGroup(item.id)}>
                    {item.label}
                  </Chip>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {visibleTypes.map((item) => {
                  const active = item.id === form.type;
                  const Icon = ICONS[item.icon] ?? Sparkles;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectType(item.id)}
                      aria-pressed={active}
                      className={`relative rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 ${
                        active
                          ? "border-[color:var(--t-accent)] bg-[color:var(--t-accent-soft)] ring-2 ring-[color:var(--t-accent)]/25"
                          : "border-[color:var(--t-line)] bg-[color:var(--t-card)] hover:-translate-y-0.5 hover:border-[color:var(--t-line-2)] hover:bg-[color:var(--t-hover)]"
                      }`}
                    >
                      {item.popular && (
                        <span className="absolute right-2 top-2 rounded-full bg-[color:var(--t-highlight)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[color:var(--t-ink)]">
                          জনপ্রিয়
                        </span>
                      )}
                      <span
                        className={`mb-1.5 flex h-8 w-8 items-center justify-center rounded-lg ${
                          active ? "bg-[color:var(--t-accent)] text-white" : "bg-[color:var(--t-card-3)] text-[color:var(--t-accent-dark)]"
                        }`}
                      >
                        <Icon size={17} />
                      </span>
                      <span className="block text-[14.5px] font-semibold leading-snug text-[color:var(--t-ink)]">{item.label}</span>
                      <span className="mt-0.5 block text-[12px] leading-snug text-[color:var(--t-muted)]">{item.hint}</span>
                      <span className="mt-1.5 block text-[11.5px] text-[color:var(--t-muted-2)]">{item.ratioLabel}</span>
                    </button>
                  );
                })}
              </div>

              {type.variants.length > 1 && (
                <div className="mt-4">
                  <span className="mb-1.5 block text-[14px] font-semibold text-[color:var(--t-ink)]">{type.variantLabel}</span>
                  <div className="flex flex-wrap gap-2">
                    {type.variants.map((item) => (
                      <Chip key={item.value} active={form.variant === item.value} onClick={() => update("variant", item.value)}>
                        {item.label}
                      </Chip>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 2 — info */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StepTitle n={2}>লেখা ও তথ্য</StepTitle>
                <button
                  type="button"
                  onClick={fillSample}
                  className="rounded-full border border-[color:var(--t-accent-border)] bg-[color:var(--t-card)] px-3 py-1 text-[12.5px] font-semibold text-[color:var(--t-accent-dark)] transition hover:bg-[color:var(--t-accent-soft)]"
                >
                  উদাহরণ ভরে দিন
                </button>
              </div>

              <Field label={type.nameLabel} counter={`${form.shopName.length}/${FIELD_LIMITS.shopName}`}>
                <input
                  className={inputClass}
                  value={form.shopName}
                  maxLength={FIELD_LIMITS.shopName}
                  onChange={(e) => update("shopName", e.target.value)}
                  placeholder={type.namePlaceholder}
                />
              </Field>

              {type.fields.tagline && (
                <Field label={type.taglineLabel} optional counter={`${form.tagline.length}/${FIELD_LIMITS.tagline}`}>
                  <input
                    className={inputClass}
                    value={form.tagline}
                    maxLength={FIELD_LIMITS.tagline}
                    onChange={(e) => update("tagline", e.target.value)}
                    placeholder={type.taglinePlaceholder}
                  />
                </Field>
              )}

              <Field label="ব্যবসা / বিষয়ের ধরন">
                <select className={inputClass} value={form.shopCategory} onChange={(e) => update("shopCategory", e.target.value)}>
                  {SHOP_CATEGORIES.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </Field>

              {type.fields.items && (
                <Field
                  label={type.id === "menu-card" ? "আইটেম ও দাম" : "তালিকা (সেবা / পণ্য)"}
                  optional={type.id !== "menu-card"}
                  counter={`${form.items.length}/${FIELD_LIMITS.items}`}
                >
                  <textarea
                    className={`${inputClass} min-h-[84px] resize-y`}
                    value={form.items}
                    maxLength={FIELD_LIMITS.items}
                    onChange={(e) => update("items", e.target.value.replace(/\n/g, ", "))}
                    placeholder={
                      type.id === "menu-card"
                        ? "কমা দিয়ে আলাদা করুন। যেমন: কাচ্চি ২৫০, মোরগ পোলাও ১৮০, বোরহানি ৪০"
                        : "কমা দিয়ে আলাদা করুন। যেমন: ফটোকপি, প্রিন্ট, স্ক্যান, অনলাইন আবেদন"
                    }
                  />
                </Field>
              )}

              {type.fields.offer && (
                <Field label={type.offerLabel} optional counter={`${form.offer.length}/${FIELD_LIMITS.offer}`}>
                  <input
                    className={inputClass}
                    value={form.offer}
                    maxLength={FIELD_LIMITS.offer}
                    onChange={(e) => update("offer", e.target.value)}
                    placeholder={type.offerPlaceholder}
                  />
                </Field>
              )}

              {type.fields.contact && (
                <Field label="ফোন নম্বর / ঠিকানা" optional>
                  <input
                    className={inputClass}
                    value={form.contact}
                    maxLength={FIELD_LIMITS.contact}
                    onChange={(e) => update("contact", e.target.value)}
                    placeholder="যেমন: ০১৭XXXXXXXX, বাজার রোড, গাজীপুর"
                  />
                </Field>
              )}

              {type.fields.social && (
                <Field label="ফেসবুক পেজ / ওয়েবসাইট" optional>
                  <input
                    className={inputClass}
                    value={form.social}
                    maxLength={FIELD_LIMITS.social}
                    onChange={(e) => update("social", e.target.value)}
                    placeholder="যেমন: facebook.com/rahimstore"
                  />
                </Field>
              )}
            </div>

            {/* 3 — look */}
            <div className="space-y-5">
              <StepTitle n={3}>কেমন দেখতে চান?</StepTitle>

              <div>
                <span className="mb-1.5 block text-[14px] font-semibold text-[color:var(--t-ink)]">স্টাইল</span>
                <div className="flex flex-wrap gap-2">
                  {STYLE_OPTIONS.map((item) => (
                    <Chip key={item.value} active={form.style === item.value} onClick={() => update("style", item.value)}>
                      {item.label}
                    </Chip>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-[14px] font-semibold text-[color:var(--t-ink)]">
                  রং <span className="text-[12px] font-normal text-[color:var(--t-muted-2)]">(সর্বোচ্চ {MAX_COLORS}টি, ঐচ্ছিক)</span>
                </span>

                <div className="mb-3 flex flex-wrap gap-2">
                  {PALETTES.map((palette) => {
                    const active = palette.colors.join() === form.colors.join();
                    const hexes = palette.colors.map((value) => COLOR_OPTIONS.find((c) => c.value === value)?.hex ?? "#999");
                    return (
                      <button
                        key={palette.id}
                        type="button"
                        onClick={() => update("colors", palette.colors.slice(0, MAX_COLORS))}
                        aria-pressed={active}
                        className={`flex items-center gap-2 rounded-full border px-2.5 py-1 text-[13px] font-medium transition ${
                          active
                            ? "border-[color:var(--t-accent)] bg-[color:var(--t-accent-soft)]"
                            : "border-[color:var(--t-line)] bg-[color:var(--t-card)] hover:bg-[color:var(--t-hover)]"
                        }`}
                      >
                        <span className="flex -space-x-1">
                          {hexes.map((hex, i) => (
                            <span key={i} className="h-4 w-4 rounded-full border border-black/15" style={{ backgroundColor: hex }} />
                          ))}
                        </span>
                        {palette.label}
                      </button>
                    );
                  })}
                  {form.colors.length > 0 && (
                    <button
                      type="button"
                      onClick={() => update("colors", [])}
                      className="rounded-full px-2.5 py-1 text-[13px] font-medium text-[color:var(--t-muted)] underline-offset-2 hover:underline"
                    >
                      রং মুছুন (এআই বেছে নেবে)
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {COLOR_OPTIONS.map((item) => {
                    const active = form.colors.includes(item.value);
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => toggleColor(item.value)}
                        aria-pressed={active}
                        aria-label={item.label}
                        title={item.label}
                        className={`h-9 w-9 rounded-full border-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 ${
                          active ? "scale-110 border-[color:var(--t-accent)] ring-2 ring-[color:var(--t-accent)]/30" : "border-[color:var(--t-line-2)]"
                        }`}
                        style={{ backgroundColor: item.hex }}
                      />
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-[14px] font-semibold text-[color:var(--t-ink)]">ব্যাকগ্রাউন্ড</span>
                <div className="flex flex-wrap gap-2">
                  {BACKGROUND_OPTIONS.map((item) => (
                    <Chip key={item.value} active={form.background === item.value} onClick={() => update("background", item.value)}>
                      {item.label}
                    </Chip>
                  ))}
                </div>
              </div>

              {type.fields.extras && (
                <div>
                  <span className="mb-1.5 block text-[14px] font-semibold text-[color:var(--t-ink)]">
                    অতিরিক্ত সাজ <span className="text-[12px] font-normal text-[color:var(--t-muted-2)]">(সর্বোচ্চ {MAX_EXTRAS}টি, ঐচ্ছিক)</span>
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {EXTRA_OPTIONS.map((item) => (
                      <Chip key={item.value} active={form.extras.includes(item.value)} onClick={() => toggleExtra(item.value)}>
                        {item.label}
                      </Chip>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <span className="mb-1.5 block text-[14px] font-semibold text-[color:var(--t-ink)]">লেখার ভাষা</span>
                <div className="flex flex-wrap gap-2">
                  {LANGUAGE_OPTIONS.map((item) => (
                    <Chip key={item.value} active={form.language === item.value} onClick={() => update("language", item.value)}>
                      {item.label}
                    </Chip>
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[14px] font-medium text-red-700">
                {error}
              </p>
            )}

            <div className="sticky bottom-3 z-10 -mx-1 rounded-2xl bg-[color:var(--t-bg-3)]/90 p-1 backdrop-blur">
              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[color:var(--t-accent)] px-5 py-3.5 text-[16px] font-semibold text-white shadow-md transition hover:bg-[color:var(--t-accent-dark)] active:bg-[color:var(--t-accent-darker)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--t-bg-3)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isGenerating ? (
                  <>
                    <Loader2 size={18} className="animate-spin" /> তৈরি হচ্ছে... (১-২ মিনিট লাগতে পারে)
                  </>
                ) : (
                  <>
                    <Sparkles size={18} /> {result ? "আবার তৈরি করুন" : `${type.label} তৈরি করুন`}
                  </>
                )}
              </button>
            </div>
          </section>

          {/* ----------------------------- preview ----------------------------- */}
          <section className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-bg-3)] p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-[color:var(--t-ink)]">{result ? "আপনার ডিজাইন" : "প্রিভিউ"}</h2>
                <span className="text-[12.5px] text-[color:var(--t-muted-2)]">
                  {shown.label} · {shown.ratioLabel}
                </span>
              </div>

              <div
                className="relative flex w-full items-center justify-center overflow-hidden rounded-xl border border-[color:var(--t-line)] bg-[repeating-conic-gradient(var(--t-card-3)_0%_25%,var(--t-card)_0%_50%)] bg-[length:20px_20px]"
                style={{
                  aspectRatio: `${shown.width} / ${shown.height}`,
                  // Never taller than 70% of the screen: shrink the WIDTH so the shape stays right.
                  width: `min(100%, ${((70 * shown.width) / shown.height).toFixed(1)}vh)`,
                  margin: "0 auto",
                }}
              >
                {result ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={result.image} alt="তৈরি করা ডিজাইন" className="h-full w-full object-contain" />
                ) : isGenerating ? (
                  <div className="flex w-full flex-col items-center gap-3 px-8 text-[color:var(--t-muted)]">
                    <Loader2 size={34} className="animate-spin text-[color:var(--t-accent)]" />
                    <span className="text-[14.5px] font-medium text-[color:var(--t-ink)]">{LOADING_STEPS[stepIndex]}</span>
                    <div className="h-1.5 w-full max-w-[260px] overflow-hidden rounded-full bg-[color:var(--t-line)]">
                      <div
                        className="h-full rounded-full bg-[color:var(--t-accent)] transition-all duration-[9000ms] ease-linear"
                        style={{ width: `${Math.min(95, 15 + stepIndex * 20)}%` }}
                      />
                    </div>
                  </div>
                ) : form.shopName.trim() ? (
                  <div
                    className="flex h-full w-full flex-col items-center justify-center gap-2 px-6 text-center"
                    style={{ background: liveBg || "var(--t-card)", color: liveBg ? liveText : "var(--t-ink)" }}
                  >
                    <span className="max-w-full break-words text-[clamp(18px,3.2vw,38px)] font-extrabold leading-tight">
                      {form.shopName}
                    </span>
                    {type.fields.tagline && form.tagline.trim() && (
                      <span className="max-w-full break-words text-[clamp(12px,1.5vw,18px)] opacity-80">{form.tagline}</span>
                    )}
                    <span className="mt-2 rounded-full bg-black/15 px-3 py-1 text-[11.5px] font-medium">
                      লাইভ নমুনা · আসল ডিজাইন তৈরির পর এখানে আসবে
                    </span>
                  </div>
                ) : (
                  <div className="px-6 text-center text-[14px] text-[color:var(--t-muted)]">
                    বাঁ দিকে তথ্য দিয়ে &ldquo;তৈরি করুন&rdquo; চাপুন। ডিজাইনটা এখানে দেখা যাবে।
                  </div>
                )}
              </div>

              {result && (
                <div className="mt-4 space-y-3">
                  <div className="flex flex-wrap gap-2.5">
                    <a
                      href={result.image}
                      download={`${fileBase}.png`}
                      className="inline-flex items-center gap-2 rounded-xl bg-[color:var(--t-accent)] px-4 py-2.5 text-[14.5px] font-semibold text-white transition hover:bg-[color:var(--t-accent-dark)] active:bg-[color:var(--t-accent-darker)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
                    >
                      <Download size={17} /> PNG ডাউনলোড
                    </a>
                    <button
                      type="button"
                      onClick={downloadJpg}
                      disabled={downloadBusy}
                      className="inline-flex items-center gap-2 rounded-xl border border-[color:var(--t-accent-border)] bg-[color:var(--t-card)] px-4 py-2.5 text-[14.5px] font-semibold text-[color:var(--t-accent-dark)] transition hover:bg-[color:var(--t-accent-soft)] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
                    >
                      <Download size={16} /> JPG
                    </button>
                    <button
                      type="button"
                      onClick={() => setResult(null)}
                      className="inline-flex items-center gap-2 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] px-4 py-2.5 text-[14.5px] font-semibold text-[color:var(--t-ink)] transition hover:bg-[color:var(--t-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40"
                    >
                      <RotateCcw size={16} /> নতুন করে শুরু
                    </button>
                  </div>
                  <p className="text-[13px] leading-relaxed text-[color:var(--t-muted)]">
                    ডিজাইনটি &lsquo;আমার ফাইল&rsquo;-এ সেভ হয়েছে। লেখায় ভুল বানান থাকলে বা অন্যরকম চাইলে &ldquo;আবার তৈরি করুন&rdquo; চাপুন, প্রতিবার আলাদা ডিজাইন আসবে। চাইলে স্টাইল বা রং বদলেও দেখতে পারেন।
                  </p>
                </div>
              )}

              {history.length > 0 && (
                <div className="mt-5 border-t border-[color:var(--t-line)] pt-4">
                  <div className="mb-2 flex items-center gap-1.5 text-[13.5px] font-semibold text-[color:var(--t-ink)]">
                    <History size={15} /> এই সেশনে বানানো ডিজাইন
                  </div>
                  <div className="flex gap-2.5 overflow-x-auto pb-1">
                    {history.map((item) => {
                      const active = result?.image === item.image;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setResult({ image: item.image, typeId: item.typeId })}
                          title={`${DESIGN_TYPES_BY_ID[item.typeId].label} · ${item.name}`}
                          className={`h-16 shrink-0 overflow-hidden rounded-lg border-2 bg-[color:var(--t-card)] transition ${
                            active ? "border-[color:var(--t-accent)]" : "border-[color:var(--t-line)] hover:border-[color:var(--t-line-2)]"
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={item.image} alt={item.name} className="h-full w-auto object-contain" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
