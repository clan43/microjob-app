"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Download, FileText, Loader2, Printer, Sparkles, Trash2 } from "lucide-react";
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
  const button = "inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-[12.5px] font-bold text-stone-800 hover:border-red-500 hover:text-red-700";

  return (
    <main className="mx-auto max-w-4xl px-4 py-6">
      <h1 className="text-[24px] font-extrabold text-stone-900">গ্রাহকের পাঠানো ফাইল</h1>
      <p className="mt-1 text-[13.5px] text-stone-600">নতুন ফাইল নিজে থেকেই এখানে আসবে। ৩ দিন পর মুছে যায়।</p>
      {error ? <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-[14px] font-semibold text-red-700">{error}</p> : null}

      {shop && !shop.open ? (
        <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-[14px] text-amber-900">
          QR পেতে ব্র্যান্ডিং প্যাকেজ চালু থাকতে হবে এবং <Link href="/my-brand#mb-shop" className="font-bold underline">পাবলিক পেজ অন</Link> করতে হবে।
        </p>
      ) : null}
      {shop?.open && origin ? (
        <details className="mt-4" open={!items.length}>
          <summary className="cursor-pointer text-[14px] font-bold text-stone-800">ফাইল পাঠানোর QR দেখুন / প্রিন্ট করুন</summary>
          <div className="mt-2">
            <ShopQrSection isBn variant="send" url={`${origin}${shopSendPath(shop.slug)}`} name={shop.name} logoUrl={shop.logoUrl} accent={shop.accent} slug={shop.slug} onError={setError} />
          </div>
        </details>
      ) : null}

      {loading ? <Loader2 className="mx-auto mt-10 animate-spin text-stone-500" /> : null}
      {!loading && !items.length && !error ? <p className="mt-8 text-center text-[14px] text-stone-500">এখনো কোনো ফাইল আসেনি। QR প্রিন্ট করে কাউন্টারে রাখুন।</p> : null}

      <div className="mt-5 space-y-4">
        {batches.map((batch) => {
          const head = batch[0];
          return (
            <section key={head.batchId} className={`rounded-2xl border bg-white p-4 ${batch.some((item) => fresh.has(item.id)) ? "border-red-500" : "border-stone-200"}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[15px] font-bold text-stone-900">{head.senderName || "নাম দেওয়া হয়নি"} {head.senderPhone ? <a href={`tel:${head.senderPhone}`} className="ml-1 font-semibold text-red-700">{head.senderPhone}</a> : null}</p>
                  <p className="text-[12px] text-stone-500">{new Date(head.createdAt).toLocaleString("bn-BD")}</p>
                </div>
                <button type="button" className={button} onClick={() => { if (window.confirm("এই গ্রাহকের সব ফাইল মুছবেন?")) void remove(batch.map((item) => item.id)); }}><Trash2 size={14} />মুছুন</button>
              </div>
              {head.note ? <p className="mt-2 whitespace-pre-wrap rounded-lg bg-stone-50 px-3 py-2 text-[14px] text-stone-800">{head.note}</p> : null}
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {batch.filter((item) => item.fileName).map((item) => {
                  const image = item.mimeType.startsWith("image/");
                  const printable = image || item.mimeType === "application/pdf";
                  return (
                    <div key={item.id} className="rounded-xl border border-stone-200 p-3">
                      {image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={fileUrl(item.id)} alt={item.fileName} loading="lazy" className="h-40 w-full rounded-lg bg-stone-100 object-contain" />
                      ) : (
                        <div className="flex h-40 items-center justify-center rounded-lg bg-stone-100"><FileText size={40} className="text-stone-400" /></div>
                      )}
                      <p className="mt-2 truncate text-[13px] font-semibold text-stone-800">{item.fileName}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {printable ? <button type="button" className={button} onClick={() => printItem(item)}><Printer size={14} />প্রিন্ট</button> : null}
                        {image ? <Link className={button} href={`/ai-editor?inbox=${item.id}`} target="_blank"><Sparkles size={14} />এডিট করুন</Link> : null}
                        <a className={button} href={fileUrl(item.id)} download={item.fileName}><Download size={14} />ডাউনলোড</a>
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
  );
}
