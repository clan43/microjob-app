"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Printer, X } from "lucide-react";
import RecentGenerations, { type GenerationItem } from "@/app/ai-editor/_components/RecentGenerations";
import { blockImageMenu } from "@/app/_lib/imageProtect";
import { useActiveBrand } from "@/app/_components/useActiveBrand";
import { applyBrandWatermarkToBlob, prepareOutputBranding } from "@/app/_lib/outputBranding";

/** Fired by the page right after a bulk result is saved to My Files, so this list refreshes itself. */
export const BULK_RESULT_SAVED_EVENT = "bulk-photo-edit:result-saved";

const BULK_CATEGORY = "bulk-photo-edit";
const MAX_RECENT = 60;

type Props = {
    /** Opens the Print Studio with these saved photos. */
    onPrint: (urls: string[]) => Promise<void>;
    onNotify: (message: string) => void;
};

function authHeaders(): Record<string, string> {
    try {
        const token = localStorage.getItem("token");
        return token ? { Authorization: `Bearer ${token}` } : {};
    }
    catch {
        return {};
    }
}

async function fetchBulkResults(): Promise<GenerationItem[]> {
    const response = await fetch("/api/my-files", {
        method: "GET",
        headers: authHeaders(),
        credentials: "include",
        cache: "no-store",
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.success || !Array.isArray(result.data?.files))
        throw new Error("load failed");
    const seen = new Set<string>();
    const list: GenerationItem[] = [];
    for (const file of result.data.files as Array<{ id?: string; url?: string; category?: string; createdAt?: unknown; name?: string }>) {
        const url = typeof file.url === "string" ? file.url : "";
        if (!url || file.category !== BULK_CATEGORY || seen.has(url))
            continue;
        seen.add(url);
        list.push({ id: file.id, url, createdAt: file.createdAt, size: file.name || "Photo" });
        if (list.length >= MAX_RECENT)
            break;
    }
    return list;
}

export default function BulkRecentResults({ onPrint, onNotify }: Props) {
    const [items, setItems] = useState<GenerationItem[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [preview, setPreview] = useState<GenerationItem | null>(null);
    const [busy, setBusy] = useState<boolean>(false);

    const load = useCallback(async () => {
        try {
            setItems(await fetchBulkResults());
        }
        catch {
            // Keep whatever is already on screen; the list is a convenience.
        }
        finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
        // A photo is saved a moment after it is edited; refresh when that happens.
        const onSaved = () => { void load(); };
        window.addEventListener(BULK_RESULT_SAVED_EVENT, onSaved);
        return () => window.removeEventListener(BULK_RESULT_SAVED_EVENT, onSaved);
    }, [load]);

    const handleBulkPrint = useCallback(async (selected: GenerationItem[]) => {
        try {
            await onPrint(selected.map((item) => item.url));
        }
        catch (error) {
            onNotify(error instanceof Error ? error.message : "Could not prepare selected photos for printing.");
            throw error;
        }
    }, [onPrint, onNotify]);

    const handleDeleteMany = useCallback(async (selected: GenerationItem[]) => {
        const targets = selected.filter((item) => item.id);
        if (!targets.length)
            return;
        const deleted = new Set<string>();
        let failed = 0;
        await Promise.all(targets.map(async (item) => {
            try {
                const response = await fetch("/api/my-files", {
                    method: "DELETE",
                    headers: { "Content-Type": "application/json", ...authHeaders() },
                    credentials: "include",
                    body: JSON.stringify({ id: String(item.id) }),
                });
                const result = await response.json().catch(() => null);
                if (!response.ok || !result?.success)
                    throw new Error("delete failed");
                deleted.add(String(item.id));
            }
            catch {
                failed += 1;
            }
        }));
        if (deleted.size) {
            setItems((current) => current.filter((item) => !deleted.has(String(item.id))));
            setPreview((current) => current && deleted.has(String(current.id)) ? null : current);
        }
        if (failed)
            onNotify(`${failed}টি ছবি মুছতে পারা যায়নি। আবার চেষ্টা করুন।`);
    }, [onNotify]);

    const activeBrand = useActiveBrand();
    const downloadOne = useCallback(async (item: GenerationItem) => {
        setBusy(true);
        try {
            const response = await fetch(item.url);
            const original = await response.blob();
            // Branding Unlock: the user's own brand stamp (the original is kept if it cannot be applied).
            const blob = activeBrand.on
                ? await applyBrandWatermarkToBlob(original, await prepareOutputBranding(activeBrand), original.type.includes("png") ? "image/png" : "image/jpeg")
                : original;
            const href = URL.createObjectURL(blob);
            const anchor = document.createElement("a");
            anchor.href = href;
            anchor.download = `bulk-photo-${Date.now()}.${blob.type.includes("png") ? "png" : "jpg"}`;
            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();
            setTimeout(() => URL.revokeObjectURL(href), 2000);
        }
        catch {
            // Fall back to opening the image so it can be saved by hand.
            window.open(item.url, "_blank", "noopener,noreferrer");
        }
        finally {
            setBusy(false);
        }
    }, [activeBrand]);

    const printOne = useCallback(async (item: GenerationItem) => {
        setBusy(true);
        try {
            await handleBulkPrint([item]);
            setPreview(null);
        }
        catch {
            // The message is already shown by handleBulkPrint.
        }
        finally {
            setBusy(false);
        }
    }, [handleBulkPrint]);

    return (<>
      <div className="shrink-0">
        <RecentGenerations generations={items} isLoading={isLoading} onImageClick={setPreview} onBulkPrint={handleBulkPrint} onDeleteMany={handleDeleteMany} hideRetentionNotice/>
      </div>

      {preview && (<div className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(event) => event.currentTarget === event.target && setPreview(null)}>
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-[color:var(--t-bg-3)] shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-[color:var(--t-line)] p-3">
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={() => { void printOne(preview); }} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#10B981] px-3 py-2 text-sm font-bold text-white transition hover:bg-[#059669] disabled:opacity-50"><Printer size={15}/>প্রিন্ট</button>
                <button type="button" disabled={busy} onClick={() => { void downloadOne(preview); }} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[color:var(--t-accent)] px-3 py-2 text-sm font-bold text-white transition hover:bg-[color:var(--t-accent-dark)] disabled:opacity-50"><Download size={15}/>ডাউনলোড</button>
              </div>
              <button type="button" onClick={() => setPreview(null)} aria-label="Close" className="cursor-pointer rounded-lg p-2 text-[color:var(--t-ink)] transition hover:bg-[color:var(--t-line)]"><X size={18}/></button>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[color:var(--t-card)] p-4">
              <img {...blockImageMenu} src={preview.url} alt="Edited photo" className="max-h-[75vh] w-auto max-w-full rounded-lg object-contain"/>
            </div>
          </div>
        </div>)}
    </>);
}
