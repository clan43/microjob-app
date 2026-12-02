import { BulkT } from "./bulkPhotoI18n";
import { Check } from "lucide-react";
import type { ToolPreset } from "./types";

interface ToolDropdownProps {
    preset: ToolPreset;
    open: boolean;
    selectedTools: string[];
    onToggleTool: (toolName: string) => void;
    onSelectAll: () => void;
    onClear: () => void;
    onDone: () => void;
}

export default function ToolDropdown({ preset, open, selectedTools, onToggleTool, onSelectAll, onClear, onDone, }: ToolDropdownProps) {
    if (!open)
        return null;
    const allSelected = selectedTools.length === preset.tools.length;
    return (<div className="border-t border-[color:var(--t-line)] bg-[color:var(--t-card-2)]/70">
      <div className="flex items-center justify-between gap-2 px-3 pt-2.5">
        <p className="text-[12.5px] font-semibold text-[color:var(--t-ink-3)]"><BulkT>{"Select any tools you want to apply."}</BulkT></p>
        <button type="button" onClick={allSelected ? onClear : onSelectAll} className="shrink-0 cursor-pointer rounded-lg px-2 py-1 text-[12.5px] font-bold text-[color:var(--t-accent-dark)] transition duration-200 hover:bg-[color:var(--t-accent-soft)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40">
          <BulkT>{allSelected ? "Clear" : "Select all"}</BulkT>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-1.5 p-2.5">
        {preset.tools.map((tool) => {
            const checked = selectedTools.includes(tool.name);
            return (<button type="button" key={tool.name} onClick={() => onToggleTool(tool.name)} aria-pressed={checked} className={`relative flex cursor-pointer items-start gap-2.5 rounded-xl border p-2.5 text-left transition duration-200 ease-out active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 ${checked
                    ? "border-[color:var(--t-accent)] bg-[color:var(--k-FEF1E0)] ring-1 ring-[color:var(--t-accent)]/30"
                    : "border-[color:var(--t-line)] bg-[color:var(--t-card)] hover:border-[color:var(--t-accent)]/40 hover:bg-[color:var(--t-hover)]"}`}>
                <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${checked
                    ? "border-[color:var(--t-accent)] bg-[color:var(--t-accent)] text-white"
                    : "border-[color:var(--t-line-2)] bg-[color:var(--t-card)] text-transparent"}`}>
                  <Check size={12} strokeWidth={3}/>
                </span>

                <span className="min-w-0">
                  <span className="flex items-center gap-1.5">
                    <span className="text-[color:var(--t-accent)]">{tool.icon}</span>
                    <span className="text-[14.5px] font-semibold leading-[1.3] text-[color:var(--t-ink)]">
                      <BulkT>{tool.name}</BulkT>
                    </span>
                  </span>
                  <span className="mt-0.5 block text-[12.5px] leading-[1.45] text-[color:var(--t-ink-3)]">
                    <BulkT>{tool.description}</BulkT>
                  </span>
                </span>
              </button>);
        })}
      </div>

      <div className="flex justify-end border-t border-[color:var(--t-line)] px-2.5 py-2">
        <button type="button" onClick={onDone} className="cursor-pointer rounded-xl bg-[color:var(--t-accent)] px-4 py-1.5 text-[14px] font-bold text-white transition duration-200 ease-out hover:bg-[color:var(--t-accent-dark)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--t-card-2)]"><BulkT>{"Done · "}</BulkT>{selectedTools.length}
        </button>
      </div>
    </div>);
}
