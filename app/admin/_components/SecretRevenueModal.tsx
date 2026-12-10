"use client";

import { useEffect, useState } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  /** আসল রেভিনিউ (ফরম্যাট করা টেক্সট, যেমন "BDT 113") */
  realText: string;
  /** বর্তমানে সেট করা ফেক মান; null হলে ফেক বন্ধ */
  fakeValue: number | null;
  onSave: (value: number | null) => void;
};

export default function SecretRevenueModal({
  open,
  onClose,
  realText,
  fakeValue,
  onSave,
}: Props) {
  const [input, setInput] = useState("");
  const [showReal, setShowReal] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (open) {
      setInput(fakeValue !== null ? String(fakeValue) : "");
      setShowReal(false);
      setEditing(fakeValue === null);
    }
  }, [open, fakeValue]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const save = () => {
    const n = Number(input.replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(n) || input.trim() === "") return;
    onSave(Math.round(n));
    onClose();
  };

  const btn =
    "cursor-pointer rounded-xl px-4 py-2.5 text-sm font-semibold transition";

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#2A2118]/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-[#E3D6B8] bg-[#FBF6E8] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-bold text-[#3B2F1E]">
          {fakeValue === null ? "ডিসপ্লে মান সেট করুন" : "রেভিনিউ অপশন"}
        </h3>
        <p className="mt-1 text-xs text-[#7A6A50]">
          শুধু এই ব্রাউজারে দেখানোর জন্য। আসল ডাটা বদলায় না।
        </p>

        {fakeValue !== null && (
          <div className="mt-4 rounded-xl border border-[#EFE5CE] bg-white/60 p-3 text-sm">
            <div className="flex justify-between">
              <span className="text-[#7A6A50]">এখন দেখাচ্ছে</span>
              <span className="font-bold tabular-nums text-[#3B2F1E]">
                BDT {fakeValue.toLocaleString("en-BD")}
              </span>
            </div>
            <div className="mt-2 flex justify-between">
              <span className="text-[#7A6A50]">আসল</span>
              <span className="font-bold tabular-nums text-[#3B2F1E]">
                {showReal ? realText : "••••••"}
              </span>
            </div>
          </div>
        )}

        {editing && (
          <div className="mt-4">
            <label className="text-xs font-semibold text-[#5A4A32]">
              যে সংখ্যা দেখাতে চান (BDT)
            </label>
            <input
              autoFocus
              inputMode="numeric"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") save();
              }}
              placeholder="যেমন 25000"
              className="mt-1 w-full rounded-xl border border-[#E3D6B8] bg-white px-3 py-2.5 text-base tabular-nums outline-none focus:border-[#B91C1C]"
            />
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          {editing ? (
            <>
              <button
                onClick={save}
                className={`${btn} bg-[#B91C1C] text-white hover:bg-[#991B1B]`}
              >
                সেভ করুন
              </button>
              <button
                onClick={onClose}
                className={`${btn} border border-[#E3D6B8] bg-white text-[#3B2F1E]`}
              >
                বাতিল
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setShowReal((v) => !v)}
                className={`${btn} bg-[#3B2F1E] text-white hover:bg-[#2A2118]`}
              >
                {showReal ? "আসল লুকান" : "আসল দেখুন"}
              </button>
              <button
                onClick={() => setEditing(true)}
                className={`${btn} border border-[#E3D6B8] bg-white text-[#3B2F1E]`}
              >
                মান বদলান
              </button>
              <button
                onClick={() => {
                  onSave(null);
                  onClose();
                }}
                className={`${btn} border border-[#F3C4C4] bg-[#FEE9E9] text-[#B91C1C]`}
              >
                ফেক বন্ধ করুন
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
