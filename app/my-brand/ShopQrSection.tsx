"use client";

import { useMemo } from "react";
import { Download, Printer } from "lucide-react";
import QRCode from "@/app/ai-editor/_components/qr-code-engine";
import QRErrorCorrectLevel from "@/app/ai-editor/_components/qr-code-engine/QRErrorCorrectLevel";

type Props = {
  isBn: boolean;
  url: string;
  name: string;
  logoUrl: string;
  accent: string;
  slug: string;
  onError: (message: string) => void;
  /** "send" = the QR customers scan to send files to this shop. */
  variant?: "page" | "send";
};

const TX = {
  title: ["দোকানের QR কোড", "Shop QR code"],
  hint: [
    "কাস্টমার মোবাইলের ক্যামেরা ধরলেই আপনার পাবলিক পেজ খুলে যাবে। ছাপিয়ে কাউন্টারে, কার্ডে বা ফ্লায়ারে লাগাতে পারেন।",
    "Customers point their phone camera and your public page opens. Print it for your counter, cards or flyers.",
  ],
  png: ["QR ছবি ডাউনলোড (PNG)", "Download QR (PNG)"],
  print: ["কাউন্টারের স্ট্যান্ড প্রিন্ট করুন", "Print counter stand"],
  warn: [
    "মনে রাখবেন: পেজ চালু না থাকলে বা প্যাকেজের মেয়াদ শেষ হলে এই QR স্ক্যান করলে কিছু পাওয়া যাবে না। আর পেজের লিংক বদলালে আগে ছাপানো QR আর কাজ করবে না।",
    "Note: if the page is off or the package expires, scanning shows nothing. If you change the page link, QR codes you printed earlier stop working.",
  ],
  scan: ["স্ক্যান করে সার্ভিস দেখুন বা WhatsApp করুন", "Scan to see services or WhatsApp us"],
  fail: ["QR কোড বানানো যায়নি।", "Could not create the QR code."],
  popup: ["প্রিন্টের পাতা খোলা যায়নি। ব্রাউজারে পপ-আপ অনুমতি দিন।", "Could not open the print page. Allow pop-ups in your browser."],
  qrLabel: ["দোকানের পাবলিক পেজের QR কোড", "QR code of your public shop page"],
} as const;

const SEND_TX = {
  title: ["ফাইল পাঠানোর QR", "Send-files QR"],
  hint: [
    "কাস্টমার স্ক্যান করে ছবি বা ডকুমেন্ট পাঠালে তা সরাসরি আপনার ইনবক্সে আসবে।",
    "Customers scan it and send photos or documents straight to your inbox.",
  ],
  scan: ["স্ক্যান করে ছবি বা ফাইল পাঠান", "Scan to send your photo or file"],
  qrLabel: ["ফাইল পাঠানোর QR কোড", "QR code for sending files"],
} as const;

const HEX = /^#[0-9a-fA-F]{6}$/;

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function buildMatrix(value: string): { count: number; path: string; dark: boolean[][] } | null {
  if (!value) return null;
  try {
    const qr = new QRCode(-1, QRErrorCorrectLevel.M);
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    const dark: boolean[][] = [];
    let path = "";
    for (let row = 0; row < count; row += 1) {
      const line: boolean[] = [];
      for (let col = 0; col < count; col += 1) {
        const on = qr.isDark(row, col);
        line.push(on);
        if (on) path += `M${col + 4},${row + 4}h1v1h-1z`;
      }
      dark.push(line);
    }
    return { count, path, dark };
  } catch {
    return null;
  }
}

export default function ShopQrSection({ isBn, url, name, logoUrl, accent, slug, onError, variant = "page" }: Props) {
  const tt = (key: keyof typeof TX) => ((variant === "send" && key in SEND_TX ? SEND_TX[key as keyof typeof SEND_TX] : TX[key])[isBn ? 0 : 1]) as string;
  const qr = useMemo(() => buildMatrix(url), [url]);
  const color = HEX.test(accent) ? accent : "#111827";

  if (!qr) return <p className="text-[13px] text-[color:var(--t-muted)]">{tt("fail")}</p>;
  const extent = qr.count + 8;

  const downloadPng = () => {
    try {
      const cell = Math.max(8, Math.floor(1024 / extent));
      const size = extent * cell;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas");
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = "#111827";
      qr.dark.forEach((line, row) => line.forEach((on, col) => {
        if (on) ctx.fillRect((col + 4) * cell, (row + 4) * cell, cell, cell);
      }));
      canvas.toBlob((blob) => {
        if (!blob) { onError(tt("fail")); return; }
        const href = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = href;
        link.download = `qr-${variant === "send" ? "send-" : ""}${slug || "shop"}.png`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(href), 2000);
      }, "image/png");
    } catch {
      onError(tt("fail"));
    }
  };

  const printStand = () => {
    const win = window.open("", "_blank");
    if (!win) { onError(tt("popup")); return; }
    const safeName = escapeHtml(name);
    const logo = logoUrl ? `<img class="logo" src="${escapeHtml(logoUrl)}" alt="" referrerpolicy="no-referrer" />` : "";
    const svg = `<svg viewBox="0 0 ${extent} ${extent}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><rect width="${extent}" height="${extent}" fill="#fff"/><path d="${qr.path}" fill="#111827"/></svg>`;
    win.document.open();
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${safeName}</title><style>
@page{size:A5 portrait;margin:0}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{width:148mm;height:210mm;font-family:"Noto Sans Bengali","Hind Siliguri",system-ui,sans-serif;color:#111827;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{width:148mm;height:210mm;border-top:9mm solid ${color};border-bottom:9mm solid ${color};display:flex;flex-direction:column;align-items:center;justify-content:space-evenly;padding:6mm 10mm;text-align:center}
.logo{max-height:28mm;max-width:70mm;object-fit:contain}
h1{margin:0;font-size:26pt;line-height:1.25;color:${color};word-break:break-word}
.qr{width:92mm;height:92mm;border:1.2mm solid ${color};border-radius:5mm;padding:2mm;background:#fff}
.qr svg{width:100%;height:100%;display:block}
p{margin:0;font-size:15pt;font-weight:700;line-height:1.45}
</style></head><body><div class="page">${logo}<h1>${safeName}</h1><div class="qr">${svg}</div><p>${escapeHtml(tt("scan"))}</p></div></body></html>`);
    win.document.close();
    let done = false;
    const go = () => { if (done) return; done = true; win.focus(); win.print(); };
    const img = win.document.querySelector("img");
    if (img && !img.complete) {
      img.onload = go;
      img.onerror = go;
      win.setTimeout(go, 2500);
    } else {
      win.setTimeout(go, 300);
    }
  };

  return (
    <div className="rounded-xl border border-[color:var(--t-line)] bg-white/70 p-4">
      <h3 className="text-[14px] font-bold text-[color:var(--t-ink)]">{tt("title")}</h3>
      <p className="mt-1 text-[12.5px] leading-5 text-[color:var(--t-muted)]">{tt("hint")}</p>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <svg viewBox={`0 0 ${extent} ${extent}`} role="img" aria-label={tt("qrLabel")} className="h-36 w-36 shrink-0 rounded-lg border border-[color:var(--t-line-2)] bg-white p-1" shapeRendering="crispEdges">
          <rect width={extent} height={extent} fill="#FFFFFF" />
          <path d={qr.path} fill="#111827" />
        </svg>
        <div className="flex flex-col gap-2">
          <button type="button" onClick={downloadPng} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[color:var(--t-line-2)] bg-white px-3 py-2 text-[12.5px] font-bold text-[color:var(--t-ink-2)] transition hover:border-[color:var(--t-accent)] hover:text-[color:var(--t-accent)]">
            <Download size={14} />
            {tt("png")}
          </button>
          <button type="button" onClick={printStand} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[color:var(--t-accent)] px-3 py-2 text-[12.5px] font-bold text-white transition hover:bg-[color:var(--t-accent-dark)]">
            <Printer size={14} />
            {tt("print")}
          </button>
        </div>
      </div>
      <p className="mt-3 text-[12px] leading-5 text-[color:var(--t-muted)]">{tt("warn")}</p>
    </div>
  );
}
