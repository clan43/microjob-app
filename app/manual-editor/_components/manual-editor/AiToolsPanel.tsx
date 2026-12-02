"use client";
import React, { useState } from "react";
import { ManualT as T, useManualEditorText } from "./manualEditorI18n";
import { Droplets, Eraser, Eye, FileEdit, Grid, History, Loader2, Maximize2, Plus, Redo2, RefreshCcw, ScanLine, Sparkles, Sun, Undo2, UserCheck, Zap, } from "lucide-react";
import type { ObjectTab } from "./types";
import { useManualEditor } from "./EditorProvider";
import { preloadFaceDetector, preloadUpscaler } from "./aiEnhancement";
import { preloadBackgroundRemoval } from "./segmentation";
import { TOOL_GUIDE, TOOL_GUIDE_ORDER, type ToolGuideId } from "./toolGuide";
import type { PhotoAsset } from "./types";
import CutoutEditorModal from "./CutoutEditorModal";
import RetouchEditorModal from "./RetouchEditorModal";
import PhotoEnhanceModal from "./PhotoEnhanceModal";
import { PoseFixLauncher } from "./PoseFixModal";
export default function AiToolsPanel() {
    const { t, locale } = useManualEditorText();
    const isBn = String(locale ?? "").toLowerCase().startsWith("bn");
    // Hover guide is a floating tooltip (position: fixed), so showing or hiding
    // it never changes the height of the scrollable side panel. An in-flow card
    // resized the panel on every hover, which made the content jump under the
    // pointer and caused the flicker.
    const [hoverGuide, setHoverGuide] = useState<{ id: ToolGuideId; top: number; left: number; } | null>(null);
    const guideOf = (id: ToolGuideId) => TOOL_GUIDE[id][isBn ? "bn" : "en"];
    const showGuide = (id: ToolGuideId, el: HTMLElement) => {
        const rect = el.getBoundingClientRect();
        const panel = el.closest("aside")?.getBoundingClientRect();
        const width = 320;
        const left = Math.max(8, Math.min((panel ? panel.right : rect.right) + 12, window.innerWidth - width - 8));
        const top = Math.max(8, Math.min(rect.top, window.innerHeight - 280));
        setHoverGuide((current) => current && current.id === id && current.top === top && current.left === left
            ? current
            : { id, top, left });
    };
    const hoverProps = (id: ToolGuideId, onEnter?: () => void) => ({
        onPointerEnter: (event: React.PointerEvent<HTMLElement>) => {
            onEnter?.();
            if (event.pointerType === "touch")
                return;
            showGuide(id, event.currentTarget);
        },
        onPointerLeave: () => setHoverGuide(null),
        onFocus: (event: React.FocusEvent<HTMLElement>) => showGuide(id, event.currentTarget),
        onBlur: () => setHoverGuide(null),
    });
    const { activeAiTool, showUnsupportedAiMessage, runUpscale, runFaceEnhance, aiProcessing, isRemovingBackground, aiNotice, activePhoto, setActiveAiTool, setAiNotice, objectTab, setObjectTab, objectBrightness, objectContrast, objectSaturation, objectHue, shadowStrength, brushSize, setObjectBrightness, setObjectContrast, setObjectSaturation, setObjectHue, setShadowStrength, setBrushSize, objectPreview, setObjectPreview, objectBrushMode, setObjectBrushMode, objectMaskBusy, objectApplyBusy, undoObjectMask, redoObjectMask, resetObjectAdjust, cancelObjectAdjust, applyObjectAdjust, } = useManualEditor();
    const [cutoutSource, setCutoutSource] = useState<PhotoAsset | null>(null);
    const [retouchSource, setRetouchSource] = useState<PhotoAsset | null>(null);
    const [enhanceSource, setEnhanceSource] = useState<{ photo: PhotoAsset; tab: "auto" | "clean" | "relight" | "restore"; } | null>(null);
    const shownGuide = hoverGuide ? guideOf(hoverGuide.id) : null;
    return (<>
      <style>{`
        @keyframes manual-editor-button-scan {
          0% {
            transform: translateY(-7px);
            opacity: 0.25;
          }
          50% {
            transform: translateY(7px);
            opacity: 1;
          }
          100% {
            transform: translateY(-7px);
            opacity: 0.25;
          }
        }
      `}</style>
    <section className="flex flex-col gap-3">
      <p className="-mb-1 text-[13px] font-extrabold text-[color:var(--t-ink-2)]"><T>{"AI fixes"}</T></p>
      <div className="grid grid-cols-2 gap-2">
        {[
            {
                id: "face" as const,
                label: "AI Face Enhance",
                icon: <Sparkles className="h-5 w-5 shrink-0 text-[color:var(--t-muted)]"/>,
            },
            {
                id: "object" as const,
                label: "Object Adjust",
                icon: <UserCheck className="h-5 w-5 shrink-0 text-[color:var(--t-muted)]"/>,
            },
            {
                id: "transparent" as const,
                label: "Transparent",
                icon: <Grid className="h-5 w-5 shrink-0 text-[color:var(--t-muted)]"/>,
            },
            {
                id: "upscale" as const,
                label: "Upscale",
                icon: <Maximize2 className="h-5 w-5 shrink-0 text-[color:var(--t-muted)]"/>,
            },
        ].map((tool) => (<button key={tool.id} type="button" {...hoverProps(tool.id, () => {
                if (tool.id === "face")
                    preloadFaceDetector();
                if (tool.id === "upscale")
                    preloadUpscaler();
                if (tool.id === "transparent")
                    void preloadBackgroundRemoval();
            })} onClick={() => {
                if (tool.id === "face") {
                    void runFaceEnhance();
                    return;
                }
                if (tool.id === "upscale") {
                    void runUpscale();
                    return;
                }
                showUnsupportedAiMessage(tool.id);
            }} disabled={Boolean(aiProcessing)} aria-busy={aiProcessing === tool.id} className={`flex min-h-[56px] flex-row items-center justify-start gap-2.5 rounded-xl border px-3 py-2 text-center transition cursor-pointer ${activeAiTool === tool.id
                ? "border-[color:var(--t-accent)] bg-[color:var(--t-highlight)] ring-1 ring-[color:var(--t-accent)]"
                : "border-[color:var(--t-line)] bg-[color:var(--t-card)] hover:border-[color:var(--t-line-2)]"} disabled:cursor-not-allowed disabled:opacity-60`}>
            <span>
              {aiProcessing === tool.id ? (<span className="relative flex h-5 w-5 items-center justify-center overflow-hidden rounded-md text-[color:var(--t-accent)]">
                  <ScanLine className="h-5 w-5"/>
                  <span className="absolute left-0 right-0 top-1/2 h-px bg-[color:var(--t-accent)] shadow-[0_0_6px_color-mix(in_srgb,var(--t-accent)_90%,transparent)]" style={{ animation: "manual-editor-button-scan 1.2s ease-in-out infinite" }}/>
                </span>) : (tool.icon)}
            </span>
            <span className="text-left text-[13px] font-bold leading-tight text-[color:var(--t-ink)]">
              {aiProcessing === tool.id
            ? tool.id === "upscale"
                ? <T>{"Upscaling…"}</T>
                : <T>{"Enhancing…"}</T>
            : <T>{tool.label}</T>}
            </span>
          </button>))}
      </div>

      <p className="-mb-1 text-[13px] font-extrabold text-[color:var(--t-ink-2)]"><T>{"Cutout & retouch"}</T></p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => {
            if (!activePhoto) {
              setAiNotice("Upload a photo first.");
              return;
            }
            setAiNotice("");
            setActiveAiTool("cutout");
            setCutoutSource(activePhoto);
          }} {...hoverProps("cutout", () => void preloadBackgroundRemoval())} disabled={Boolean(aiProcessing) || isRemovingBackground} className={`flex min-h-[56px] flex-row items-center justify-start gap-2.5 rounded-xl border bg-[color:var(--t-card)] px-3 py-2 text-center transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${activeAiTool === "cutout"
            ? "border-[color:var(--t-accent)] bg-[color:var(--t-highlight)] ring-1 ring-[color:var(--t-accent)]"
            : "border-[color:var(--t-line)] hover:border-[color:var(--t-line-2)]"}`}>
          <FileEdit className="h-5 w-5 shrink-0 text-[color:var(--t-muted)]"/>
          <span className="text-left text-[13px] font-bold leading-tight text-[color:var(--t-ink)]"><T>{"Cutout Editor\n          "}</T></span>
        </button>
        <button type="button" onClick={() => {
            if (!activePhoto) {
              setAiNotice("Upload a photo first.");
              return;
            }
            setAiNotice("");
            setActiveAiTool("retouch");
            setRetouchSource(activePhoto);
          }} disabled={Boolean(aiProcessing) || isRemovingBackground} {...hoverProps("retouch")} className={`flex min-h-[56px] flex-row items-center justify-start gap-2.5 rounded-xl border bg-[color:var(--t-card)] px-3 py-2 text-center transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${activeAiTool === "retouch"
            ? "border-[color:var(--t-accent)] bg-[color:var(--t-highlight)] ring-1 ring-[color:var(--t-accent)]"
            : "border-[color:var(--t-line)] hover:border-[color:var(--t-line-2)]"}`}>
          <Eraser className="h-5 w-5 shrink-0 text-[color:var(--t-muted)]"/>
          <span className="text-left text-[13px] font-bold leading-tight text-[color:var(--t-ink)]"><T>{"Retouch"}</T></span>
        </button>
        <PoseFixLauncher />
      </div>

      <p className="-mb-1 text-[13px] font-extrabold text-[color:var(--t-ink-2)]"><T>{"Improve photo quality"}</T></p>
      <div className="grid grid-cols-2 gap-2">
        {([
            { tab: "auto" as const, label: "Auto Enhance", hint: "One click: fixes exposure, colour cast, contrast, noise and softness", icon: <Zap className="h-5 w-5 shrink-0 text-[color:var(--t-muted)]"/> },
            { tab: "clean" as const, label: "Denoise & Deblur", hint: "Reduce grain and recover mild softness", icon: <Droplets className="h-5 w-5 shrink-0 text-[color:var(--t-muted)]"/> },
            { tab: "relight" as const, label: "Relight", hint: "Lift dark areas and faces, protect highlights", icon: <Sun className="h-5 w-5 shrink-0 text-[color:var(--t-muted)]"/> },
            { tab: "restore" as const, label: "Old Photo", hint: "Repair dust, scratches and faded tones", icon: <History className="h-5 w-5 shrink-0 text-[color:var(--t-muted)]"/> },
        ]).map((item) => (<button key={item.tab} type="button" onClick={() => {
            if (!activePhoto) {
              setAiNotice("Upload a photo first.");
              return;
            }
            setAiNotice("");
            setActiveAiTool("enhance");
            setEnhanceSource({ photo: activePhoto, tab: item.tab });
          }} disabled={Boolean(aiProcessing) || isRemovingBackground} {...hoverProps(item.tab)} className={`flex min-h-[56px] flex-row items-center justify-start gap-2.5 rounded-xl border bg-[color:var(--t-card)] px-3 py-2 text-center transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${activeAiTool === "enhance" && enhanceSource?.tab === item.tab
            ? "border-[color:var(--t-accent)] bg-[color:var(--t-highlight)] ring-1 ring-[color:var(--t-accent)]"
            : "border-[color:var(--t-line)] hover:border-[color:var(--t-line-2)]"}`}>
            {item.icon}
            <span className="text-left text-[13px] font-bold leading-tight text-[color:var(--t-ink)]"><T>{item.label}</T></span>
          </button>))}
      </div>

      {aiNotice && (<div className="rounded-xl border border-[color:var(--t-accent-border)] bg-[color:var(--t-accent-soft)] px-3 py-2 text-[13px] leading-5 text-[color:var(--t-accent-dark)]">
          <T>{aiNotice}</T>
        </div>)}

      {activeAiTool === "object" && (<div className="space-y-3 rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-2.5">
          <div className="grid grid-cols-2 gap-1.5">
            {[
                ["face", "Face"],
                ["skin", "Skin"],
                ["hair", "Hair"],
                ["shadow", "Shadow"],
            ].map(([id, label]) => (<button key={id} type="button" onClick={() => setObjectTab(id as ObjectTab)} className={`rounded-lg border py-2 text-[14px] font-extrabold transition cursor-pointer ${objectTab === id
                    ? "border-[color:var(--t-accent)] bg-[color:var(--t-highlight)] text-[color:var(--t-accent-dark)]"
                    : "border-[color:var(--t-line)] text-[color:var(--t-ink-3)] hover:border-[color:var(--t-line-2)]"}`}>
                <T>{label}</T>
              </button>))}
          </div>

          {objectTab !== "shadow" ? (<>
              <div>
                <label className="block text-[13px] font-bold text-[color:var(--t-ink-3)]"><T>{"Brightness\n                  "}</T><span className="float-right text-[color:var(--t-accent)]">
                    {objectBrightness}<T>{"%\n                  "}</T></span>
                </label>
                <input type="range" min={0} max={200} step={1} value={objectBrightness} onChange={(event) => setObjectBrightness(Number(event.target.value))} className="w-full accent-[color:var(--t-accent)] cursor-pointer"/>
              </div>

              <div>
                <label className="block text-[13px] font-bold text-[color:var(--t-ink-3)]"><T>{"Contrast\n                  "}</T><span className="float-right text-[color:var(--t-accent)]">
                    {objectContrast}<T>{"%\n                  "}</T></span>
                </label>
                <input type="range" min={0} max={200} step={1} value={objectContrast} onChange={(event) => setObjectContrast(Number(event.target.value))} className="w-full accent-[color:var(--t-accent)] cursor-pointer"/>
              </div>

              <div>
                <label className="block text-[13px] font-bold text-[color:var(--t-ink-3)]"><T>{"Saturation\n                  "}</T><span className="float-right text-[color:var(--t-accent)]">
                    {objectSaturation}<T>{"%\n                  "}</T></span>
                </label>
                <input type="range" min={0} max={200} step={1} value={objectSaturation} onChange={(event) => setObjectSaturation(Number(event.target.value))} className="w-full accent-[color:var(--t-accent)] cursor-pointer"/>
              </div>

              <div>
                <label className="block text-[13px] font-bold text-[color:var(--t-ink-3)]"><T>{"Hue\n                  "}</T><span className="float-right text-[color:var(--t-accent)]">
                    {objectHue}<T>{"\u00B0\n                  "}</T></span>
                </label>
                <input type="range" min={-180} max={180} step={1} value={objectHue} onChange={(event) => setObjectHue(Number(event.target.value))} className="w-full accent-[color:var(--t-accent)] cursor-pointer"/>
              </div>
            </>) : (<div>
              <label className="block text-[13px] font-bold text-[color:var(--t-ink-3)]"><T>{"Clear Shadow\n                "}</T><span className="float-right text-[color:var(--t-accent)]">
                  {shadowStrength}<T>{"%\n                "}</T></span>
              </label>
              <input type="range" min={0} max={100} step={1} value={shadowStrength} onChange={(event) => setShadowStrength(Number(event.target.value))} className="w-full accent-[color:var(--t-accent)] cursor-pointer"/>
            </div>)}

          <div>
            <label className="block text-[13px] font-bold text-[color:var(--t-ink-3)]"><T>{"Brush Size\n              "}</T><span className="float-right text-[color:var(--t-accent)]">{brushSize}</span>
            </label>
            <input type="range" min={4} max={80} step={1} value={brushSize} onChange={(event) => setBrushSize(Number(event.target.value))} className="w-full accent-[color:var(--t-accent)] cursor-pointer"/>
          </div>

          <div className="grid grid-cols-6 gap-1.5">
            <button type="button" title={t("Brush")} onClick={() => setObjectBrushMode("brush")} className={`rounded-lg border p-2 cursor-pointer ${objectBrushMode === "brush"
                ? "border-[color:var(--t-accent)] bg-[color:var(--t-highlight)] text-[color:var(--t-accent-dark)]"
                : "border-[color:var(--t-line)] text-[color:var(--t-ink-2)]"}`}>
              <Plus size={14} className="mx-auto"/>
            </button>

            <button type="button" title={t("Erase")} onClick={() => setObjectBrushMode("erase")} className={`rounded-lg border p-2 cursor-pointer ${objectBrushMode === "erase"
                ? "border-[color:var(--t-accent)] bg-[color:var(--t-highlight)] text-[color:var(--t-accent-dark)]"
                : "border-[color:var(--t-line)] text-[color:var(--t-ink-2)]"}`}>
              <Eraser size={14} className="mx-auto"/>
            </button>

            <button type="button" title={t("Undo")} onClick={undoObjectMask} className="rounded-lg border border-[color:var(--t-line)] p-2 text-[color:var(--t-ink-3)] cursor-pointer">
              <Undo2 size={14} className="mx-auto"/>
            </button>

            <button type="button" title={t("Redo")} onClick={redoObjectMask} className="rounded-lg border border-[color:var(--t-line)] p-2 text-[color:var(--t-ink-3)] cursor-pointer">
              <Redo2 size={14} className="mx-auto"/>
            </button>

            <button type="button" title={t("Show / Hide Selection")} onClick={() => setObjectPreview(!objectPreview)} className={`rounded-lg border p-2 cursor-pointer ${objectPreview
                ? "border-[color:var(--t-accent)] bg-[color:var(--t-highlight)] text-[color:var(--t-accent-dark)]"
                : "border-[color:var(--t-line)] text-[color:var(--t-ink-3)]"}`}>
              <Eye size={14} className="mx-auto"/>
            </button>

            <button type="button" title={t("Reset")} onClick={() => void resetObjectAdjust()} disabled={objectMaskBusy || objectApplyBusy} className="rounded-lg border border-[color:var(--t-line)] p-2 text-[color:var(--t-ink-3)] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50">
              {objectMaskBusy ? (<Loader2 size={14} className="mx-auto animate-spin"/>) : (<RefreshCcw size={14} className="mx-auto"/>)}
            </button>
          </div>

          {objectMaskBusy && (<div className="flex items-center justify-center gap-2 rounded-xl border border-[color:var(--t-accent-border)] bg-[color:var(--t-accent-soft)] py-2 text-[13px] font-bold text-[color:var(--t-accent-dark)]">
              <Loader2 size={12} className="animate-spin"/><T>{"Preparing automatic selection\u2026\n            "}</T></div>)}

          {!objectMaskBusy && (<div className="rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-center text-[13px] font-bold text-[#10B981]"><T>{"Live adjustment preview is active. The Eye button only shows the\n              soft selection overlay.\n            "}</T></div>)}

          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={cancelObjectAdjust} disabled={objectApplyBusy} className="rounded-xl border border-[color:var(--t-line)] py-2 text-[14px] font-extrabold text-[color:var(--t-ink)] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"><T>{"Cancel\n            "}</T></button>
            <button type="button" onClick={() => void applyObjectAdjust()} disabled={objectApplyBusy || objectMaskBusy} className="flex items-center justify-center gap-2 rounded-xl bg-[color:var(--t-accent)] py-2 text-[14px] font-extrabold text-white cursor-pointer hover:bg-[color:var(--t-accent-dark)] disabled:cursor-not-allowed disabled:opacity-50">
              {objectApplyBusy && (<Loader2 size={13} className="animate-spin"/>)}
              {objectApplyBusy ? <T>{"Applying…"}</T> : <T>{"Apply"}</T>}
            </button>
          </div>
        </div>)}
      <details className="rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-3 text-[13px] leading-[1.55] text-[color:var(--t-ink-2)]">
        <summary className="cursor-pointer text-[14px] font-extrabold text-[color:var(--t-ink)]">{t("How to use each tool")}</summary>
        <div className="mt-3 space-y-3">
          {TOOL_GUIDE_ORDER.map((id) => {
            const guide = guideOf(id);
            return (<div key={id} className="border-t border-[color:var(--t-line)] pt-2 first:border-t-0 first:pt-0">
                <p className="text-[14px] font-extrabold text-[color:var(--t-ink)]">{guide.name}</p>
                <p className="mt-1">{guide.summary}</p>
                <p className="mt-1"><span className="font-extrabold text-[color:var(--t-accent)]">{t("Use it when")}: </span>{guide.useWhen}</p>
                <p className="mt-1"><span className="font-extrabold text-[color:var(--t-accent)]">{t("Good to know")}: </span>{guide.limits}</p>
              </div>);
          })}
        </div>
      </details>
    </section>
    {shownGuide && hoverGuide && (<div role="tooltip" className="pointer-events-none fixed z-[60] w-[320px] rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-3 text-[13px] leading-[1.55] text-[color:var(--t-ink-2)] shadow-xl" style={{ top: hoverGuide.top, left: hoverGuide.left }}>
        <p className="text-[14px] font-extrabold text-[color:var(--t-ink)]">{shownGuide.name}</p>
        <p className="mt-1"><span className="font-extrabold text-[color:var(--t-accent)]">{t("What it does")}: </span>{shownGuide.summary}</p>
        <p className="mt-1"><span className="font-extrabold text-[color:var(--t-accent)]">{t("Use it when")}: </span>{shownGuide.useWhen}</p>
        <p className="mt-1"><span className="font-extrabold text-[color:var(--t-accent)]">{t("Good to know")}: </span>{shownGuide.limits}</p>
      </div>)}
    {cutoutSource && (<CutoutEditorModal sourcePhoto={cutoutSource} onClose={() => {
        setCutoutSource(null);
        setActiveAiTool(null);
      }} />)}
    {retouchSource && (<RetouchEditorModal sourcePhoto={retouchSource} onClose={() => {
        setRetouchSource(null);
        setActiveAiTool(null);
      }} />)}
    {enhanceSource && (<PhotoEnhanceModal sourcePhoto={enhanceSource.photo} initialTab={enhanceSource.tab} onClose={() => {
        setEnhanceSource(null);
        setActiveAiTool(null);
      }} />)}
    </>);
}
