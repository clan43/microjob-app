"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Monitor, Smartphone, X } from "lucide-react";
import ShopView, { type ShopViewProps } from "@/app/dokan/[slug]/ShopView";

type Props = { isBn: boolean; view: ShopViewProps; onClose: () => void };

/**
 * Shows the public page with unsaved values. It is drawn inside an iframe so the page's own
 * screen-size rules behave exactly as on a real computer or phone.
 */
export default function ShopPreviewModal({ isBn, view, onClose }: Props) {
  const [device, setDevice] = useState<"desktop" | "mobile">(() => (window.innerWidth < 760 ? "mobile" : "desktop"));
  const [mount, setMount] = useState<HTMLElement | null>(null);
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const measure = () => {
      const el = stageRef.current;
      if (el) setStage({ w: el.clientWidth - 24, h: el.clientHeight - 24 });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", measure);
    };
  }, [onClose]);

  const size =
    device === "mobile"
      ? { w: 390, h: 780 }
      : { w: Math.max(window.innerWidth, 1280), h: Math.max(window.innerHeight, 720) };
  const scale = stage.w > 0 ? Math.min(1, stage.w / size.w, stage.h / size.h) : 0;

  const prepare = (frame: HTMLIFrameElement) => {
    const doc = frame.contentDocument;
    if (!doc) return;
    document.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => doc.head.appendChild(node.cloneNode(true)));
    doc.documentElement.className = document.documentElement.className;
    doc.body.className = document.body.className;
    doc.body.style.margin = "0";
    // Links must not navigate or start calls from a preview; menu links still scroll.
    doc.addEventListener(
      "click",
      (event) => {
        const link = (event.target as Element).closest?.("a");
        if (!link) return;
        event.preventDefault();
        const href = link.getAttribute("href") || "";
        if (href.startsWith("#")) doc.getElementById(href.slice(1))?.scrollIntoView({ behavior: "smooth" });
      },
      true,
    );
    setMount(doc.body);
  };

  const tab = (value: "desktop" | "mobile", label: string, Icon: typeof Monitor) => (
    <button
      type="button"
      aria-pressed={device === value}
      onClick={() => setDevice(value)}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-bold ${device === value ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-700"}`}
    >
      <Icon size={15} />
      {label}
    </button>
  );

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={isBn ? "পেজের প্রিভিউ" : "Page preview"} className="fixed inset-0 z-[10000] flex flex-col bg-black/70 p-2 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-2xl bg-white px-4 py-2.5">
        <p className="text-[14px] font-bold text-gray-900">{isBn ? "প্রিভিউ (এখনো সেভ হয়নি এমন লেখাসহ)" : "Preview (includes unsaved changes)"}</p>
        <div className="flex items-center gap-2">
          {tab("desktop", isBn ? "কম্পিউটার" : "Computer", Monitor)}
          {tab("mobile", isBn ? "মোবাইল" : "Phone", Smartphone)}
          <button type="button" onClick={onClose} aria-label={isBn ? "বন্ধ করুন" : "Close"} className="rounded-lg bg-gray-100 p-1.5 text-gray-700 hover:bg-gray-200">
            <X size={18} />
          </button>
        </div>
      </div>
      <div ref={stageRef} className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-b-2xl bg-gray-300">
        <div style={{ width: size.w * scale, height: size.h * scale, overflow: "hidden" }} className="bg-white shadow-xl">
          <iframe
            title={isBn ? "পেজের প্রিভিউ" : "Page preview"}
            srcDoc="<!doctype html><html><head></head><body></body></html>"
            onLoad={(event) => prepare(event.currentTarget)}
            style={{ width: size.w, height: size.h, border: 0, transform: `scale(${scale})`, transformOrigin: "top left" }}
          />
        </div>
      </div>
      {mount ? createPortal(<ShopView {...view} />, mount) : null}
    </div>,
    document.body,
  );
}
