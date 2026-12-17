"use client";
import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, X } from "lucide-react";
import PhotoSizeIcon from "./PhotoSizeIcon";
import AdmissionPicker from "./AdmissionPicker";

export type SizeAskChoice = { size: string; visaSize?: string; admissionSize?: string };

type Props = {
  open: boolean;
  passportSize: string;
  visaSizes: { label: string }[];
  /** A size was picked: apply it and generate. */
  onPick: (choice: SizeAskChoice) => void;
  /** Keep the original size and generate. */
  onSkip: () => void;
  onClose: () => void;
};

/** Shown when "ছবি তৈরি করুন" is clicked without choosing any photo size. */
export default function SizeAskModal({ open, passportSize, visaSizes, onPick, onSkip, onClose }: Props) {
  const [view, setView] = useState<"main" | "Visa" | "Admission">("main");

  useEffect(() => {
    if (!open) return;
    setView("main");
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open || typeof document === "undefined") return null;

  const sizes = [
    { id: "Passport", title: "পাসপোর্ট", sub: passportSize },
    { id: "E-Pass", title: "ই-পাস", sub: "25×30 mm" },
    { id: "Visa", title: "ভিসা", sub: "মাপ বেছে নিন" },
    { id: "Birth", title: "জন্ম নিবন্ধন", sub: "35×45 mm" },
    { id: "Admission", title: "ভর্তি", sub: "মাপ বেছে নিন" },
  ];
  const card =
    "cursor-pointer rounded-xl border border-[color:var(--t-line)] text-[color:var(--t-ink)] transition hover:border-[color:var(--t-accent)] hover:bg-[color:var(--t-accent)]/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]";

  return createPortal(
    <div
      className="ai-editor-font fixed inset-0 z-[10000] flex items-center justify-center bg-stone-900/45 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="size-ask-title"
    >
      <div className="relative flex max-h-[calc(100dvh-2rem)] w-full max-w-[440px] flex-col rounded-3xl bg-[color:var(--t-card)] p-5 shadow-[0_24px_70px_-12px_rgba(15,23,42,0.45)]">
        <button
          type="button"
          onClick={onClose}
          aria-label="বন্ধ করুন"
          className="absolute right-3 top-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-stone-400 hover:bg-stone-100 hover:text-stone-600"
        >
          <X size={16} />
        </button>
        <h3 id="size-ask-title" className="pr-8 text-lg font-bold text-[color:var(--t-ink)]">
          আপনি কি কোনো সাইজ নির্বাচন করতে চান?
        </h3>
        <p className="mt-1 text-sm text-stone-500">সাইজে ক্লিক করলেই সেই মাপে ছবি তৈরি শুরু হবে।</p>

        <div className="mt-4 min-h-0 overflow-y-auto">
          {view === "main" ? (
            <div className="grid grid-cols-3 gap-2">
              {sizes.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    if (s.id === "Visa" || s.id === "Admission") setView(s.id);
                    else onPick({ size: s.id });
                  }}
                  className={`${card} flex flex-col items-center p-3`}
                >
                  <PhotoSizeIcon id={s.id} size={36} />
                  <span className="mt-1.5 text-sm font-semibold">{s.title}</span>
                  <span className="text-[11px] text-stone-500">{s.sub}</span>
                </button>
              ))}
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setView("main")}
                className="mb-3 flex cursor-pointer items-center gap-1 text-sm font-semibold text-[color:var(--t-accent)]"
              >
                <ChevronLeft size={15} /> পেছনে যান
              </button>
              {view === "Visa" ? (
                <div className="grid grid-cols-3 gap-2">
                  {visaSizes.map((v) => (
                    <button
                      key={v.label}
                      type="button"
                      onClick={() => onPick({ size: "Visa", visaSize: v.label })}
                      className={`${card} px-2 py-2.5 text-sm font-semibold`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              ) : (
                <AdmissionPicker selectedLabel="" onSelect={(label) => onPick({ size: "Admission", admissionSize: label })} />
              )}
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="mt-4 w-full shrink-0 cursor-pointer rounded-xl bg-[color:var(--k-D42020)] py-3 text-base font-semibold text-white transition hover:bg-[#AE1717] active:scale-[0.98]"
        >
          সাইজ ছাড়াই ছবি তৈরি করুন
        </button>
      </div>
    </div>,
    document.body,
  );
}
