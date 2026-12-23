"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { Download, Loader2, Printer, QrCode, X } from "lucide-react";
import { getClientAuthHeaders } from "@/lib/clientAuth";
import { shopSendPath } from "@/app/_lib/shopInbox";
import QRCode from "./qr-code-engine";
import QRErrorCorrectLevel from "./qr-code-engine/QRErrorCorrectLevel";
import { POSTER_DESIGNS } from "./scannerPosters";

type Shop = { open: boolean; slug: string; name: string; standard: boolean; branding: boolean };
type Incoming = { id: string; fileName: string; mimeType: string; senderName: string; createdAt: string };

type Props = {
  /** এডিটর খালি থাকলে true: তখন নতুন ছবি নিজে থেকেই এডিটরে চলে আসে। */
  canAutoLoad: boolean;
  onPhoto: (file: File) => void;
};

const POLL_MS = 7000;
/** প্রিন্টের জন্য A4, ৩০০ DPI */
const PNG_W = 2480;
const PNG_H = 3508;

const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

function saveBlob(blob: Blob, name: string) {
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 2000);
}

/**
 * দোকানের স্থায়ী স্ক্যানার। QR খুলে দেয় দোকানের "ফাইল পাঠান" পেজ, আর সেই ছবি
 * এডিটর খোলা থাকলে এখানেই চলে আসে। (পুরোনো "মোবাইল থেকে আপলোড" QR একবার ব্যবহারের,
 * ১০ মিনিটে শেষ হয় — সেটা ছাপানো যায় না।)
 */
export default function ShopScanner({ canAutoLoad, onPhoto }: Props) {
  const [open, setOpen] = useState(false);
  const [shop, setShop] = useState<Shop | null>(null);
  const [loading, setLoading] = useState(true);
  const [designId, setDesignId] = useState(POSTER_DESIGNS[0].id);
  const [queue, setQueue] = useState<Incoming[]>([]);
  const [error, setError] = useState("");
  const known = useRef<Set<string> | null>(null);
  const taking = useRef(false);
  const onPhotoRef = useRef(onPhoto);
  onPhotoRef.current = onPhoto;

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/shop-inbox", { headers: getClientAuthHeaders(), cache: "no-store" });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success) return;
      const items = (data.items as Incoming[]).filter((item) => item.fileName);
      // প্রথমবার যা আছে তা পুরোনো; এরপর যা আসবে শুধু সেটাই নতুন।
      if (known.current) {
        const added = items.filter(
          (item) => !known.current!.has(item.id) && item.mimeType.startsWith("image/") && !/hei[cf]/.test(item.mimeType),
        );
        if (added.length) setQueue((current) => [...current, ...added.reverse()]);
      }
      known.current = new Set(items.map((item) => item.id));
      setShop(data.shop);
    } catch {
      // নেট সাময়িক বন্ধ থাকলে পরের বার আবার চেষ্টা হবে।
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // আপলোড পপআপের "পোস্টার ডাউনলোড" বাটন থেকেও একই জানালা খোলে।
  useEffect(() => {
    const show = () => {
      setOpen(true);
      setError("");
      void load();
    };
    window.addEventListener("sebalagbe:open-scanner", show);
    return () => window.removeEventListener("sebalagbe:open-scanner", show);
  }, [load]);

  useEffect(() => {
    if (!shop?.open) return;
    const tick = () => {
      if (document.visibilityState === "visible") void load();
    };
    const timer = window.setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [shop?.open, load]);

  const take = useCallback(async (item: Incoming) => {
    if (taking.current) return;
    taking.current = true;
    try {
      const response = await fetch(`/api/shop-inbox/${item.id}`, { headers: getClientAuthHeaders(), cache: "no-store" });
      if (!response.ok) throw new Error(String(response.status));
      const blob = await response.blob();
      onPhotoRef.current(new File([blob], item.fileName, { type: blob.type || item.mimeType }));
      setError("");
    } catch {
      setError("ছবিটি আনা যায়নি। গ্রাহকের ফাইল পেজ থেকে খুলুন।");
    } finally {
      setQueue((current) => current.filter((entry) => entry.id !== item.id));
      taking.current = false;
    }
  }, []);

  const next = queue[0];

  useEffect(() => {
    if (next && canAutoLoad) void take(next);
  }, [next, canAutoLoad, take]);

  const poster = useMemo(() => {
    if (!open || !shop?.open) return null;
    const code = new QRCode(-1, QRErrorCorrectLevel.M);
    code.addData(`${window.location.origin}${shopSendPath(shop.slug)}`);
    code.make();
    const count = code.getModuleCount();
    let qrPath = "";
    for (let row = 0; row < count; row += 1) {
      for (let col = 0; col < count; col += 1) {
        if (code.isDark(row, col)) qrPath += `M${col + 4},${row + 4}h1v1h-1z`;
      }
    }
    const data = { qrPath, qrExtent: count + 8, shopName: shop.name };
    return POSTER_DESIGNS.map((design) => ({ id: design.id, name: design.name, svg: design.build(data) }));
  }, [open, shop]);

  const selected = poster?.find((item) => item.id === designId) || poster?.[0];

  const downloadPng = () => {
    if (!selected) return;
    const fail = () => setError("ডাউনলোড করা যায়নি। SVG ডাউনলোড করে দেখুন।");
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = PNG_W;
      canvas.height = PNG_H;
      const ctx = canvas.getContext("2d");
      if (!ctx) return fail();
      ctx.drawImage(image, 0, 0, PNG_W, PNG_H);
      canvas.toBlob((blob) => (blob ? saveBlob(blob, `scanner-${selected.id}.png`) : fail()), "image/png");
    };
    image.onerror = fail;
    image.src = svgUrl(selected.svg);
  };

  const printPoster = () => {
    if (!selected) return;
    const win = window.open("", "_blank");
    if (!win) {
      setError("প্রিন্টের পাতা খোলা যায়নি। ব্রাউজারে পপ-আপ অনুমতি দিন।");
      return;
    }
    win.document.open();
    win.document.write(
      `<!doctype html><html><head><meta charset="utf-8"><title>স্ক্যানার পোস্টার</title><style>@page{size:A4 portrait;margin:0}html,body{margin:0;padding:0}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}svg{display:block;width:210mm;height:296mm}</style></head><body>${selected.svg}</body></html>`,
    );
    win.document.close();
    win.setTimeout(() => {
      win.focus();
      win.print();
    }, 400);
  };

  const action = "inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition";

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setError("");
          void load();
        }}
        className="flex cursor-pointer items-center gap-2 rounded-xl bg-red-600 px-3 py-2 text-[13px] font-semibold text-white shadow-[0_4px_14px_rgba(15,23,42,0.12)] transition hover:bg-red-700"
      >
        <QrCode size={16} aria-hidden="true" />
        দোকানের স্ক্যানার
      </button>

      {next && !canAutoLoad ? (
        <div role="status" className="fixed bottom-24 left-1/2 z-[90] flex w-[min(92vw,420px)] -translate-x-1/2 items-center gap-3 rounded-2xl border border-stone-200 bg-[color:var(--t-card)] p-3 shadow-[0_16px_40px_rgba(15,23,42,0.25)]">
          <p className="min-w-0 flex-1 text-sm font-semibold text-stone-800">
            {next.senderName || "গ্রাহক"} নতুন ছবি পাঠিয়েছে{queue.length > 1 ? ` (${queue.length}টি)` : ""}
          </p>
          <button type="button" onClick={() => void take(next)} className="cursor-pointer rounded-lg bg-red-600 px-3 py-2 text-[13px] font-bold text-white">
            এডিটরে নিন
          </button>
          <button type="button" onClick={() => setQueue([])} aria-label="বন্ধ করুন" className="cursor-pointer text-stone-500">
            <X size={18} />
          </button>
        </div>
      ) : null}

      {/* body-তে পোর্টাল: টুলবারের z-index-এর ভেতরে আটকে থাকলে অন্য বাটন জানালার ওপরে চলে আসে। */}
      {open ? createPortal(
        <div className="ai-editor-font fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-3" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label="দোকানের স্ক্যানার" onClick={(e) => e.stopPropagation()} className="max-h-[94dvh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-[color:var(--t-card)] p-4 text-stone-900 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold">দোকানের স্ক্যানার</h3>
                <p className="mt-1 text-[13px] leading-5 text-stone-600">প্রিন্ট করে দোকানে লাগান। গ্রাহক স্ক্যান করে ছবি পাঠালে এই এডিটরে চলে আসবে।</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="বন্ধ করুন" className="cursor-pointer rounded-lg p-2 hover:bg-stone-100">
                <X size={20} />
              </button>
            </div>

            {error ? <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p> : null}

            {poster && selected ? (
              <>
                <div className="mt-4 grid grid-cols-3 gap-3">
                  {poster.map((item) => (
                    <button key={item.id} type="button" onClick={() => setDesignId(item.id)} aria-pressed={item.id === selected.id} className={`cursor-pointer rounded-xl border-2 p-1.5 transition ${item.id === selected.id ? "border-red-600" : "border-stone-200 hover:border-stone-400"}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={svgUrl(item.svg)} alt={item.name} className="w-full rounded-lg" />
                      <span className="mt-1.5 block text-[12.5px] font-bold">{item.name}</span>
                    </button>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={printPoster} className={`${action} bg-red-600 text-white hover:bg-red-700`}>
                    <Printer size={16} /> প্রিন্ট করুন
                  </button>
                  <button type="button" onClick={downloadPng} className={`${action} border border-stone-300 hover:bg-stone-100`}>
                    <Download size={16} /> PNG ডাউনলোড
                  </button>
                  <button type="button" onClick={() => saveBlob(new Blob([selected.svg], { type: "image/svg+xml" }), `scanner-${selected.id}.svg`)} className={`${action} border border-stone-300 hover:bg-stone-100`}>
                    <Download size={16} /> SVG ডাউনলোড
                  </button>
                </div>
                {shop?.standard ? (
                  <p className="mt-3 text-[13px] leading-5 text-stone-600">
                    পোস্টারে নিজের দোকানের নাম চান?{" "}
                    <Link href={shop.branding ? "/my-brand#mb-shop" : "/subscription"} className="font-bold text-red-600 underline">
                      {shop.branding ? "পাবলিক পেজ চালু করুন" : "1 Year + Branding প্যাকেজ দেখুন"}
                    </Link>
                  </p>
                ) : null}
              </>
            ) : loading ? (
              <Loader2 className="mx-auto my-10 animate-spin text-red-600" />
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-stone-300 p-5 text-center">
                <p className="text-sm font-semibold">যেকোনো একটি প্যাকেজ (৯৯ টাকা থেকে) কিনলেই আপনার নিজের স্ক্যানার পাবেন।</p>
                <Link href="/subscription" className="mt-3 inline-block rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white">প্যাকেজ দেখুন</Link>
              </div>
            )}
          </div>
        </div>,
        document.body,
      ) : null}
    </>
  );
}
