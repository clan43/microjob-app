"use client";

import { useState } from "react";
import { CheckCircle2, FileText, Loader2, Send, Upload, X } from "lucide-react";
import { INBOX_ACCEPT, INBOX_KEEP_DAYS, INBOX_MAX_BYTES, INBOX_MAX_FILES_PER_SEND } from "@/app/_lib/shopInbox";

/** Large phone photos are shrunk just enough to fit the limit; everything else is sent untouched. */
async function fitFile(file: File): Promise<File> {
  if (file.size <= INBOX_MAX_BYTES || !file.type.startsWith("image/")) return file;
  const bitmap = await createImageBitmap(file);
  let side = Math.min(4000, Math.max(bitmap.width, bitmap.height));
  for (let attempt = 0; attempt < 6; attempt += 1, side = Math.round(side * 0.85)) {
    const scale = side / Math.max(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) break;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (blob && blob.size <= INBOX_MAX_BYTES) return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  }
  return file;
}

export default function SendClient({ slug, shopName }: { slug: string; shopName: string }) {
  const [files, setFiles] = useState<File[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    setError("");
    setFiles((current) => [...current, ...Array.from(list)].slice(0, INBOX_MAX_FILES_PER_SEND));
  };

  const send = async () => {
    setError("");
    const batchId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    const queue: Array<File | null> = files.length ? [...files] : [null];
    let sent = 0;
    try {
      for (const original of queue) {
        setSending(`পাঠানো হচ্ছে ${(sent + 1).toLocaleString("bn-BD")}/${queue.length.toLocaleString("bn-BD")}`);
        const form = new FormData();
        form.set("batchId", batchId);
        form.set("name", name);
        form.set("phone", phone);
        form.set("note", note);
        if (original) {
          const file = await fitFile(original).catch(() => original);
          if (file.size > INBOX_MAX_BYTES) throw new Error(`"${original.name}" ৪ MB-এর বেশি।`);
          form.set("file", file);
        }
        const response = await fetch(`/api/shop-inbox/send/${slug}`, { method: "POST", body: form });
        const data = await response.json().catch(() => null);
        if (!response.ok || !data?.success) throw new Error(data?.message || "পাঠানো যায়নি।");
        sent += 1;
      }
      setFiles([]);
      setNote("");
      setDone(true);
    } catch (cause) {
      // Keep only the files that have not arrived, so pressing Send again does not duplicate anything.
      setFiles((current) => current.slice(sent));
      setError(cause instanceof Error ? cause.message : "পাঠানো যায়নি।");
    } finally {
      setSending("");
    }
  };

  const input = "w-full rounded-xl border border-stone-300 bg-white px-3 py-3 text-[15px] outline-none focus:border-red-600";

  return (
    <main className="min-h-screen bg-[#f3e9d6] px-4 py-6">
      <div className="mx-auto max-w-md rounded-2xl bg-white p-5 shadow-sm">
        <h1 className="text-[22px] font-extrabold text-stone-900">{shopName}</h1>
        <p className="mt-1 text-[14px] text-stone-600">ছবি বা ডকুমেন্ট সরাসরি দোকানে পাঠান।</p>

        {done ? (
          <div className="mt-6 text-center">
            <CheckCircle2 size={56} className="mx-auto text-emerald-600" />
            <p className="mt-3 text-[18px] font-bold text-stone-900">দোকানে পৌঁছে গেছে</p>
            <button type="button" onClick={() => setDone(false)} className="mt-5 w-full rounded-xl bg-stone-900 py-3 font-bold text-white">আরও পাঠান</button>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-red-300 bg-red-50 px-4 py-8 text-center">
              <Upload size={30} className="text-red-600" />
              <span className="text-[16px] font-bold text-stone-900">ফাইল বাছাই করুন</span>
              <span className="text-[12.5px] text-stone-500">ছবি, PDF, Word, Excel। প্রতিটি সর্বোচ্চ ৪ MB, একবারে ১০টি।</span>
              <input type="file" multiple accept={INBOX_ACCEPT} className="sr-only" onChange={(event) => { addFiles(event.target.files); event.target.value = ""; }} />
            </label>
            {files.map((file, index) => (
              <div key={`${file.name}-${index}`} className="flex items-center gap-2 rounded-xl border border-stone-200 px-3 py-2 text-[13.5px]">
                <FileText size={16} className="shrink-0 text-stone-500" />
                <span className="min-w-0 flex-1 truncate">{file.name}</span>
                <button type="button" aria-label="বাদ দিন" disabled={Boolean(sending)} onClick={() => setFiles((current) => current.filter((_, i) => i !== index))}><X size={16} /></button>
              </div>
            ))}
            <input className={input} value={name} maxLength={60} onChange={(event) => setName(event.target.value)} placeholder="আপনার নাম" />
            <input className={input} value={phone} maxLength={20} inputMode="tel" onChange={(event) => setPhone(event.target.value)} placeholder="মোবাইল নম্বর (ঐচ্ছিক)" />
            <textarea className={input} value={note} maxLength={500} rows={3} onChange={(event) => setNote(event.target.value)} placeholder="কী করতে হবে লিখুন, যেমন: ২ কপি রঙিন প্রিন্ট" />
            {error ? <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-[13.5px] font-semibold text-red-700">{error}</p> : null}
            <button type="button" onClick={send} disabled={Boolean(sending) || (!files.length && !note.trim())} className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 py-3.5 text-[16px] font-bold text-white disabled:opacity-50">
              {sending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
              {sending || "দোকানে পাঠান"}
            </button>
            <p className="text-center text-[12px] text-stone-500">{INBOX_KEEP_DAYS.toLocaleString("bn-BD")} দিন পর ফাইল নিজে থেকেই মুছে যায়।</p>
          </div>
        )}
      </div>
    </main>
  );
}
