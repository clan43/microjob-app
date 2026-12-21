"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, FileText, Inbox, Loader2, Printer, QrCode, Sparkles, Trash2 } from "lucide-react";
import DashboardNavbar from "../dashboard/_components/DashboardNavbar";
import { useI18n } from "@/components/i18n/I18nProvider";
import { getClientAuthHeaders } from "@/lib/clientAuth";
import { shopSendPath } from "@/app/_lib/shopInbox";
import ShopQrSection from "@/app/my-brand/ShopQrSection";

type Item = { id: string; batchId: string; senderName: string; senderPhone: string; note: string; fileName: string; mimeType: string; size: number; createdAt: string };
type Shop = { open: boolean; slug: string; name: string; logoUrl: string; accent: string };

const fileUrl = (id: string) => `/api/shop-inbox/${id}`;

/** Prints through a hidden frame, so the owner stays on this page. */
function printItem(item: Item) {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  const go = () => { frame.contentWindow?.focus(); frame.contentWindow?.print(); };
  document.body.appendChild(frame);
  if (item.mimeType === "application/pdf") {
    frame.onload = () => window.setTimeout(go, 400);
    frame.src = fileUrl(item.id);
  } else {
    const doc = frame.contentDocument!;
    doc.open();
    doc.write("<style>@page{margin:8mm}html,body{margin:0;height:100%}img{display:block;margin:auto;max-width:100%;max-height:100%;object-fit:contain}</style>");
    doc.close();
    const image = doc.createElement("img");
    image.onload = go;
    image.src = fileUrl(item.id);
    doc.body.appendChild(image);
  }
  window.setTimeout(() => frame.remove(), 5 * 60 * 1000);
}

export default function ShopInboxPage() {
  const { locale } = useI18n();
  const isBn = String(locale).toLowerCase().startsWith("bn");
  const t = (bn: string, en: string) => (isBn ? bn : en);
  const [items, setItems] = useState<Item[]>([]);
  const [shop, setShop] = useState<Shop | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [origin, setOrigin] = useState("");
  const known = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/shop-inbox", { headers: getClientAuthHeaders(), cache: "no-store" });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success) throw new Error(data?.message || "ফাইলের তালিকা লোড করা যায়নি।");
      const list: Item[] = data.items;
      if (known.current) {
        const added = list.filter((item) => !known.current!.has(item.id)).map((item) => item.id);
        if (added.length) {
          setFresh((current) => new Set([...current, ...added]));
          document.title = `নতুন ফাইল (${added.length})`;
        }
      }
      known.current = new Set(list.map((item) => item.id));
      setItems(list);
      setShop(data.shop);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "লোড করা যায়নি।");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin);
    void load();
    const timer = window.setInterval(() => void load(), 10000);
    return () => window.clearInterval(timer);
  }, [load]);

  const remove = async (ids: string[]) => {
    await Promise.all(ids.map((id) => fetch(fileUrl(id), { method: "DELETE", headers: getClientAuthHeaders() })));
    await load();
  };

  const batches = Array.from(items.reduce((map, item) => map.set(item.batchId, [...(map.get(item.batchId) || []), item]), new Map<string, Item[]>()).values());
  const button = "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[color:var(--t-line-2)] bg-[color:var(--t-card)] px-3 py-2 text-[12.5px] font-bold text-[color:var(--t-ink)] hover:border-[color:var(--t-accent)] hover:text-[color:var(--t-accent)]";

  const steps = [
    { icon: QrCode, title: t("১. QR প্রিন্ট করুন", "1. Print the QR"), text: t("নিচের QR প্রিন্ট করে দোকানের কাউন্টারে রাখুন।", "Print the QR below and keep it on your counter.") },
    { icon: Sparkles, title: t("২. গ্রাহক স্ক্যান করবে", "2. Customer scans it"), text: t("গ্রাহক মোবাইলের ক্যামেরা দিয়ে স্ক্যান করে ছবি বা ফাইল পাঠাবে।", "The customer scans it with their phone camera and sends a photo or file.") },
    { icon: Inbox, title: t("৩. ফাইল এখানে আসবে", "3. Files arrive here"), text: t("ফাইল নিজে থেকেই এই পেজে আসবে। এখান থেকে প্রিন্ট, এডিট বা ডাউনলোড করুন। ৩ দিন পর ফাইল নিজে মুছে যায়।", "Files appear on this page by themselves. Print, edit or download them here. Files are deleted after 3 days.") },
  ];

  return (
    <div className="min-h-screen bg-[color:var(--t-bg)] text-[color:var(--t-ink)]" style={{ fontFamily: '"Plus Jakarta Sans","Hind Siliguri","Noto Sans Bengali",ui-sans-serif,system-ui,sans-serif' }}>
      <DashboardNavbar />
      <main className="mx-auto max-w-4xl px-4 py-7 sm:px-6">
        <Link href="/dashboard" className="mb-3 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[color:var(--t-ink-3)] hover:text-[color:var(--t-accent)]"><ArrowLeft size={14} />{t("ড্যাশবোর্ডে ফিরুন", "Back to dashboard")}</Link>
        <h1 className="text-[26px] font-extrabold text-[color:var(--t-ink)]">{t("গ্রাহকের পাঠানো ফাইল", "Files sent by customers")}</h1>
        <p className="mt-1 text-[14px] text-[color:var(--t-muted)]">{t("গ্রাহক QR স্ক্যান করে যা পাঠাবে, সব এখানে জমা হবে।", "Everything customers send through your QR collects here.")}</p>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {steps.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[color:var(--t-accent-soft)] text-[color:var(--t-accent)]"><Icon size={18} /></span>
              <p className="mt-2 text-[14.5px] font-extrabold text-[color:var(--t-ink)]">{title}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-[color:var(--t-ink-3)]">{text}</p>
            </div>
          ))}
        </div>

        {error ? <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-[14px] font-semibold text-red-700">{error}</p> : null}

        {shop && !shop.open ? (
          <p className="mt-4 rounded-xl border border-[color:var(--t-highlight)] bg-[color:var(--t-card-3)] px-4 py-3 text-[14px] text-[color:var(--t-ink)]">
            {t("QR পেতে ব্র্যান্ডিং প্যাকেজ চালু থাকতে হবে এবং ", "To get the QR, your branding package must be active and you must turn ")}
            <Link href="/my-brand#mb-shop" className="font-bold text-[color:var(--t-accent)] underline">{t("পাবলিক পেজ অন", "the public page on")}</Link>
            {t(" করতে হবে।", ".")}
          </p>
        ) : null}
        {shop?.open && origin ? (
          <details className="mt-4 rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-4" open={!items.length}>
            <summary className="cursor-pointer text-[14.5px] font-bold text-[color:var(--t-ink)]">{t("ফাইল পাঠানোর QR দেখুন / প্রিন্ট করুন", "View / print the send-files QR")}</summary>
            <div className="mt-3">
              <ShopQrSection isBn={isBn} variant="send" url={`${origin}${shopSendPath(shop.slug)}`} name={shop.name} logoUrl={shop.logoUrl} accent={shop.accent} slug={shop.slug} onError={setError} />
            </div>
          </details>
        ) : null}

        {loading ? <Loader2 className="mx-auto mt-10 animate-spin text-[color:var(--t-muted)]" /> : null}
        {!loading && !items.length && !error ? (
          <div className="mt-6 rounded-2xl border border-dashed border-[color:var(--t-line-2)] px-4 py-8 text-center">
            <Inbox className="mx-auto text-[color:var(--t-muted-2)]" size={30} />
            <p className="mt-2 text-[14px] font-semibold text-[color:var(--t-ink-2)]">{t("এখনো কোনো ফাইল আসেনি।", "No files yet.")}</p>
            <p className="mt-1 text-[13px] text-[color:var(--t-muted)]">{t("QR প্রিন্ট করে কাউন্টারে রাখুন, গ্রাহক পাঠালেই এখানে দেখা যাবে।", "Print the QR and keep it on your counter. Files show up here as soon as a customer sends one.")}</p>
          </div>
        ) : null}

        <div className="mt-5 space-y-4">
          {batches.map((batch) => {
            const head = batch[0];
            return (
              <section key={head.batchId} className={`rounded-2xl border bg-[color:var(--t-card)] p-4 ${batch.some((item) => fresh.has(item.id)) ? "border-[color:var(--t-accent)]" : "border-[color:var(--t-line)]"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[15px] font-bold text-[color:var(--t-ink)]">{head.senderName || t("নাম দেওয়া হয়নি", "No name given")} {head.senderPhone ? <a href={`tel:${head.senderPhone}`} className="ml-1 font-semibold text-[color:var(--t-accent)]">{head.senderPhone}</a> : null}</p>
                    <p className="text-[12px] text-[color:var(--t-muted)]">{new Date(head.createdAt).toLocaleString(isBn ? "bn-BD" : "en-GB")}</p>
                  </div>
                  <button type="button" className={button} onClick={() => { if (window.confirm(t("এই গ্রাহকের সব ফাইল মুছবেন?", "Delete all files from this customer?"))) void remove(batch.map((item) => item.id)); }}><Trash2 size={14} />{t("মুছুন", "Delete")}</button>
                </div>
                {head.note ? <p className="mt-2 whitespace-pre-wrap rounded-lg bg-[color:var(--t-card-2)] px-3 py-2 text-[14px] text-[color:var(--t-ink)]">{head.note}</p> : null}
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {batch.filter((item) => item.fileName).map((item) => {
                    const image = item.mimeType.startsWith("image/");
                    const printable = image || item.mimeType === "application/pdf";
                    return (
                      <div key={item.id} className="rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card-2)] p-3">
                        {image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={fileUrl(item.id)} alt={item.fileName} loading="lazy" className="h-40 w-full rounded-lg bg-[color:var(--t-card-3)] object-contain" />
                        ) : (
                          <div className="flex h-40 items-center justify-center rounded-lg bg-[color:var(--t-card-3)]"><FileText size={40} className="text-[color:var(--t-muted-2)]" /></div>
                        )}
                        <p className="mt-2 truncate text-[13px] font-semibold text-[color:var(--t-ink)]">{item.fileName}</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {printable ? <button type="button" className={button} onClick={() => printItem(item)}><Printer size={14} />{t("প্রিন্ট", "Print")}</button> : null}
                          {image ? <Link className={button} href={`/ai-editor?inbox=${item.id}`} target="_blank"><Sparkles size={14} />{t("এডিট করুন", "Edit")}</Link> : null}
                          <a className={button} href={fileUrl(item.id)} download={item.fileName}><Download size={14} />{t("ডাউনলোড", "Download")}</a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </main>
    </div>
  );
}
