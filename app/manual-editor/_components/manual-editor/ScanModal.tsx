"use client";
import { ManualT as T } from "./manualEditorI18n";
import { QrCode, X } from "lucide-react";
import { useManualEditor } from "./EditorProvider";
export default function ScanModal() {
    const { scanOpen, setScanOpen } = useManualEditor();
    if (!scanOpen)
        return null;
    return (<div className="fixed inset-0 z-[300] bg-black/50 flex items-center justify-center p-4" onMouseDown={() => setScanOpen(false)}>
      <div className="w-full max-w-md rounded-3xl bg-[color:var(--t-card)] p-5 shadow-xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[12px] font-extrabold uppercase tracking-widest text-[color:var(--t-muted)]"><T>{"Phone Upload\r\n            "}</T></p>
            <h3 className="mt-1 text-xl font-extrabold text-[color:var(--t-ink)]"><T>{"Scan QR Code\r\n            "}</T></h3>
          </div>
          <button type="button" onClick={() => setScanOpen(false)} className="h-9 w-9 rounded-full border flex items-center justify-center">
            <X size={16}/>
          </button>
        </div>
        <div className="mt-5 rounded-2xl border border-dashed border-[color:var(--t-muted-2)] bg-[color:var(--t-card-2)] p-8 text-center">
          <div className="mx-auto h-20 w-20 rounded-2xl bg-[color:var(--t-card)] border flex items-center justify-center text-[color:var(--t-muted)]">
            <QrCode size={46}/>
          </div>
          <p className="mt-4 text-sm font-bold text-[color:var(--t-ink-2)]"><T>{"QR upload session will be connected in the backend step.\r\n          "}</T></p>
          <p className="mt-1 text-[12px] text-[color:var(--t-muted)]"><T>{"For now this is the production-ready UI shell.\r\n          "}</T></p>
        </div>
      </div>
    </div>);
}
