import { AiT, useAiEditorText } from "./aiEditorI18n";
import React, { useEffect, useRef, useState } from "react";
import { Upload, X, ArrowLeftRight, ImageIcon, RefreshCw } from "lucide-react";
import ProtectedImage from "./ProtectedImage";
import { RECENT_PHOTO_DRAG_TYPE } from "./aiEditorData";
export interface BoxInfo {
    text: string;
    /** True when no photo size is selected: preview uses the photo's own ratio. */
    isOriginal?: boolean;
    style: {
        width: string;
        height: string;
    };
}
interface PhotoPreviewAreaProps {
    isDualMode: boolean;
    dualBoxInfo?: BoxInfo;
    uploadedImage: string | null;
    setUploadedImage: React.Dispatch<React.SetStateAction<string | null>>;
    leftImage: string | null;
    setLeftImage: React.Dispatch<React.SetStateAction<string | null>>;
    rightImage: string | null;
    setRightImage: React.Dispatch<React.SetStateAction<string | null>>;
    triggerUpload: (target: "single" | "left" | "right") => void;
    /** A photo file was dropped onto an empty upload box (drag and drop). */
    onDropFile?: (target: "single" | "left" | "right", file: File) => void;
    /** A photo from "Recent generations" was dragged onto an empty upload box. */
    onDropRecent?: (target: "single" | "left" | "right", url: string, payload?: { url?: string; id?: string | number }) => void;
    onSwapPeople: () => void;
    enableDualMode: () => void;
    exitDualMode: () => void;
    activeBoxInfo: BoxInfo;
    currentBgColorValue: string;
    isGenerating: boolean;
    isDeleting: boolean;
    originalImageForDual: string | null;
    setOriginalImageForDual: React.Dispatch<React.SetStateAction<string | null>>;
    isDualPreviewActive: boolean;
    setIsDualPreviewActive: React.Dispatch<React.SetStateAction<boolean>>;
    /** Dual mode: the single combined image (left person | right person). */
    dualResultImage?: string | null;
    /** Dual mode guide: the photo box the user is being asked to fill right now. */
    highlightSide?: "left" | "right" | null;
    setDualResultImage?: React.Dispatch<React.SetStateAction<string | null>>;
    /** CSS filter string applied live to the generated photo (single or dual result) while it is being edited. */
    resultFilter?: string;
    /** Details of the generated photo (size, background, clothing) shown under the photo. */
    resultInfo?: { size: string; bgColor: string; clothing: string } | null;
}
const TRANSPARENT_BACKGROUND_STYLE: React.CSSProperties = {
    backgroundImage: "linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)",
    backgroundSize: "16px 16px",
    backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px",
    backgroundColor: "#ffffff",
};
/* ------------------------------------------------------------------ */
/* AI GATE ANIMATION (generation only)                                 */
/* Photo sits on a hatch. Two heavy metal doors slide apart, the photo */
/* falls away from the viewer down a shaft, the doors seal shut and a  */
/* processing HUD runs. When generation ends the doors open again and  */
/* the new photo rises out of the shaft.                               */
/* All keyframes use the "pp-gate-" prefix so they never clash.        */
/* ------------------------------------------------------------------ */
const GATE_OPEN_MS = 900;
const GATE_CLOSE_MS = 600;
const GATE_REVEAL_MS = 800;
const GATE_REVEAL_DELAY_MS = 0;
const GATE_STAGES = [
    "Measuring your photo",
    "Detecting face and landmarks",
    "Aligning to the selected size",
    "Preparing the background",
    "Fitting the clothing",
    "Refining the details",
];
const GATE_SHAFT_RINGS = [100, 80, 63, 49, 38, 29, 21, 15];
const GATE_STYLES = `
@keyframes pp-gate-fall {
  0%   { transform: perspective(900px) translateY(0) scale(1) rotateX(0deg) rotateZ(0deg); opacity: 1; }
  30%  { transform: perspective(900px) translateY(3%) scale(0.84) rotateX(12deg) rotateZ(-1.5deg); opacity: 0.82; }
  70%  { transform: perspective(900px) translateY(8%) scale(0.36) rotateX(30deg) rotateZ(4deg); opacity: 0.35; }
  100% { transform: perspective(900px) translateY(10%) scale(0.07) rotateX(42deg) rotateZ(7deg); opacity: 0.04; }
}
@keyframes pp-gate-fall-dl {
  0%   { transform: perspective(900px) translateX(0) translateY(0) scale(1) rotateX(0deg) rotateZ(0deg); opacity: 1; }
  26%  { transform: perspective(900px) translateX(50%) translateY(0) scale(0.9) rotateX(4deg) rotateZ(0deg); opacity: 0.92; }
  50%  { transform: perspective(900px) translateX(50%) translateY(3%) scale(0.74) rotateX(14deg) rotateZ(-1.5deg); opacity: 0.75; }
  78%  { transform: perspective(900px) translateX(50%) translateY(8%) scale(0.3) rotateX(30deg) rotateZ(-4deg); opacity: 0.3; }
  100% { transform: perspective(900px) translateX(50%) translateY(10%) scale(0.07) rotateX(42deg) rotateZ(-7deg); opacity: 0.04; }
}
@keyframes pp-gate-fall-dr {
  0%   { transform: perspective(900px) translateX(0) translateY(0) scale(1) rotateX(0deg) rotateZ(0deg); opacity: 1; }
  26%  { transform: perspective(900px) translateX(-50%) translateY(0) scale(0.9) rotateX(4deg) rotateZ(0deg); opacity: 0.92; }
  50%  { transform: perspective(900px) translateX(-50%) translateY(3%) scale(0.74) rotateX(14deg) rotateZ(1.5deg); opacity: 0.75; }
  78%  { transform: perspective(900px) translateX(-50%) translateY(8%) scale(0.3) rotateX(30deg) rotateZ(4deg); opacity: 0.3; }
  100% { transform: perspective(900px) translateX(-50%) translateY(10%) scale(0.07) rotateX(42deg) rotateZ(7deg); opacity: 0.04; }
}
@keyframes pp-gate-rise {
  0%   { transform: perspective(900px) translateY(10%) scale(0.07) rotateX(42deg) rotateZ(-5deg); opacity: 0.04; }
  60%  { transform: perspective(900px) translateY(2%) scale(0.72) rotateX(10deg) rotateZ(1deg); opacity: 0.7; }
  85%  { transform: perspective(900px) translateY(-0.6%) scale(1.025) rotateX(0deg) rotateZ(0deg); opacity: 1.05; }
  100% { transform: perspective(900px) translateY(0) scale(1) rotateX(0deg) rotateZ(0deg); opacity: 1; }
}
@keyframes pp-gate-l-close { 0% { transform: translateX(-90%); } 88% { transform: translateX(0.6%); } 100% { transform: translateX(0); } }
@keyframes pp-gate-r-close { 0% { transform: translateX(90%); } 88% { transform: translateX(-0.6%); } 100% { transform: translateX(0); } }
@keyframes pp-gate-l-open { from { transform: translateX(0); } to { transform: translateX(-101%); } }
@keyframes pp-gate-r-open { from { transform: translateX(0); } to { transform: translateX(101%); } }
@keyframes pp-gate-flash { 0% { opacity: 0; } 30% { opacity: 0.9; } 100% { opacity: 0; } }
@keyframes pp-gate-fade-in { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
@keyframes pp-gate-fade-out { from { opacity: 1; } to { opacity: 0; } }
@keyframes pp-gate-shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
@keyframes pp-gate-spin { to { transform: rotate(360deg); } }
@keyframes pp-gate-pulse { 0%, 100% { opacity: 0.5; transform: scale(1); } 50% { opacity: 1; transform: scale(1.08); } }
@keyframes pp-gate-led { 0%, 100% { opacity: 0.45; } 50% { opacity: 1; } }
@keyframes pp-gate-bracket { 0%, 100% { transform: scale(0.9); opacity: 0.6; } 50% { transform: scale(1.06); opacity: 1; } }
@keyframes pp-gate-sheen { 0% { transform: translateX(-130%); } 100% { transform: translateX(260%); } }
@keyframes pp-gate-line { 0% { opacity: 0; transform: translateY(4px); } 15%, 100% { opacity: 1; transform: none; } }
@keyframes pp-gate-dust { 0% { transform: translateY(0); opacity: 0; } 25% { opacity: 0.7; } 100% { transform: translateY(-150px); opacity: 0; } }
.pp-gate-list { display: none; }
.pp-gate-line { display: block; }
@container (min-width: 230px) and (min-height: 340px) {
  .pp-gate-list { display: flex; }
  .pp-gate-line { display: none; }
}
@keyframes pp-gate-ripple { 0% { transform: scale(0.35); opacity: 0.55; } 100% { transform: scale(1.25); opacity: 0; } }
@keyframes pp-gate-beam { 0% { transform: translateY(-120%); } 100% { transform: translateY(1300%); } }
`;
type GatePhase = "idle" | "opening" | "closing" | "waiting" | "revealing";
function useGateSequence(active: boolean): GatePhase {
    const [phase, setPhaseState] = useState<GatePhase>("idle");
    const phaseRef = useRef<GatePhase>("idle");
    const activeRef = useRef(active);
    const timers = useRef<number[]>([]);
    const setPhase = (next: GatePhase) => {
        phaseRef.current = next;
        setPhaseState(next);
    };
    const clearTimers = () => {
        timers.current.forEach((id: number) => window.clearTimeout(id));
        timers.current = [];
    };
    const later = (fn: () => void, ms: number) => {
        timers.current.push(window.setTimeout(fn, ms));
    };
    const startReveal = () => {
        setPhase("revealing");
        later(() => setPhase("idle"), GATE_REVEAL_MS);
    };
    useEffect(() => {
        activeRef.current = active;
        if (active) {
            // Generation started: doors open, photo falls, doors seal, then wait.
            clearTimers();
            setPhase("opening");
            later(() => setPhase("closing"), GATE_OPEN_MS);
            later(() => {
                setPhase("waiting");
                // Generation already finished while the doors were closing.
                if (!activeRef.current)
                    later(startReveal, GATE_REVEAL_DELAY_MS);
            }, GATE_OPEN_MS + GATE_CLOSE_MS);
        }
        else if (phaseRef.current === "waiting") {
            // Generation finished while waiting: open the doors again.
            later(startReveal, GATE_REVEAL_DELAY_MS);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [active]);
    useEffect(() => clearTimers, []);
    return phase;
}
function GateOverlay({ active, image, background, splitImages = null }: {
    active: boolean;
    image: string | null;
    background: string;
    /** Dual mode: both photos fall into the ONE gate together (left photo + right photo). */
    splitImages?: [string | null, string | null] | null;
}) {
    const { t } = useAiEditorText();
    const phase = useGateSequence(active);
    const [stage, setStage] = useState(0);
    const [pct, setPct] = useState(0);
    // While idle, always remember the photo that is currently on screen, so the
    // fall uses the old photo even if the prop changes later.
    const frozenImage = useRef<string | null>(image);
    if (phase === "idle")
        frozenImage.current = image;
    useEffect(() => {
        if (phase === "opening") {
            setStage(0);
            setPct(0);
        }
        if (phase !== "closing" && phase !== "waiting")
            return;
        const stageTimer = window.setInterval(() => setStage((i: number) => Math.min(i + 1, GATE_STAGES.length - 1)), 2400);
        const pctTimer = window.setInterval(() => setPct((p: number) => p + (96 - p) * 0.044), 300);
        return () => {
            window.clearInterval(stageTimer);
            window.clearInterval(pctTimer);
        };
    }, [phase]);
    if (phase === "idle")
        return null;
    const dualFall = phase === "opening" && !!splitImages && !!(splitImages[0] || splitImages[1]);
    const cloneSrc = phase === "opening" ? frozenImage.current : phase === "revealing" ? image : null;
    const doorTransform = (side: "l" | "r") => phase === "opening" ? `translateX(${side === "l" ? "-90%" : "90%"})` : "translateX(0)";
    const doorAnimation = (side: "l" | "r") => phase === "closing"
        ? `pp-gate-${side}-close ${GATE_CLOSE_MS - 50}ms cubic-bezier(0.7, 0, 0.2, 1) forwards`
        : phase === "revealing"
            ? `pp-gate-${side}-open 600ms cubic-bezier(0.65, 0, 0.35, 1) forwards`
            : undefined;
    const doorStyle = (side: "l" | "r"): React.CSSProperties => ({
        transform: doorTransform(side),
        animation: doorAnimation(side),
        background: `linear-gradient(${side === "l" ? "90deg" : "270deg"}, rgba(255,255,255,0.45), transparent 5%, transparent 92%, color-mix(in srgb, var(--t-ink) 18%, transparent)), repeating-linear-gradient(0deg, rgba(255,255,255,0.18) 0 1px, color-mix(in srgb, var(--t-ink) 3%, transparent) 1px 3px), linear-gradient(180deg, var(--k-F8F1DF) 0%, var(--k-EADFC4) 52%, var(--k-DACBA4) 100%)`,
        boxShadow: side === "l"
            ? "inset -1px 0 0 rgba(255,255,255,0.7), 10px 0 28px color-mix(in srgb, var(--t-ink) 28%, transparent)"
            : "inset 1px 0 0 rgba(255,255,255,0.7), -10px 0 28px color-mix(in srgb, var(--t-ink) 28%, transparent)",
    });
    const showHud = phase === "closing" || phase === "waiting" || phase === "revealing";
    const hudAnimation = phase === "closing"
        ? "pp-gate-fade-in 400ms ease-out 350ms both"
        : phase === "revealing"
            ? "pp-gate-fade-out 350ms ease-out forwards"
            : undefined;
    const bolt = (pos: React.CSSProperties) => (<span className="absolute h-[7px] w-[7px] rounded-full" style={{
            background: "radial-gradient(circle at 35% 30%, #FFFFFF 0%, var(--k-CDBB92) 55%, var(--k-8A7650) 100%)",
            boxShadow: "0 1px 1px color-mix(in srgb, var(--t-ink) 35%, transparent), inset 0 0 0 0.5px rgba(255,255,255,0.5)",
            ...pos,
        }}/>);
    const doorDetails = (side: "l" | "r") => {
        const inner = side === "l" ? "right" : "left";
        return (<>
        {/* recessed panel */}
        <div className="absolute inset-[7%] rounded-[3px]" style={{
                border: "1px solid color-mix(in srgb, var(--t-muted) 22%, transparent)",
                boxShadow: "inset 0 2px 8px color-mix(in srgb, var(--t-ink) 16%, transparent), 0 1px 0 rgba(255,255,255,0.7)",
                background: "linear-gradient(180deg, rgba(255,255,255,0.35), color-mix(in srgb, var(--t-muted) 8%, transparent))",
            }}/>
        {/* horizontal groove */}
        <div className="absolute inset-x-[7%] top-1/2 h-px bg-[color:var(--k-8A7650)]/35" style={{ boxShadow: "0 1px 0 rgba(255,255,255,0.7)" }}/>
        {/* bolts */}
        {bolt({ top: "3%", [side === "l" ? "left" : "right"]: "10%" })}
        {bolt({ top: "3%", [inner]: "10%" })}
        {bolt({ bottom: "3%", [side === "l" ? "left" : "right"]: "10%" })}
        {bolt({ bottom: "3%", [inner]: "10%" })}
        {/* LED strip on the meeting edge */}
        <div className="pp-gate-loop absolute inset-y-[6%] w-[2px] rounded-full" style={{
                [inner]: 0,
                background: "linear-gradient(180deg, transparent, var(--t-accent-light) 15%, var(--t-accent) 85%, transparent)",
                boxShadow: "0 0 8px 1px color-mix(in srgb, var(--t-accent) 45%, transparent)",
                animation: phase === "waiting" ? "pp-gate-led 2s ease-in-out infinite" : undefined,
                opacity: phase === "opening" ? 0.5 : 0.9,
            }}/>
      </>);
    };
    const bracketCorners: React.CSSProperties[] = [
        { top: 0, left: 0, borderTop: "1.5px solid", borderLeft: "1.5px solid" },
        { top: 0, right: 0, borderTop: "1.5px solid", borderRight: "1.5px solid" },
        { bottom: 0, left: 0, borderBottom: "1.5px solid", borderLeft: "1.5px solid" },
        { bottom: 0, right: 0, borderBottom: "1.5px solid", borderRight: "1.5px solid" },
    ];
    return (<div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-hidden" style={{ containerType: "size" } as React.CSSProperties}>
      <style>{GATE_STYLES}</style>

      {/* The shaft behind the doors: receding frames give real depth */}
      <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, var(--k-E6D9BA) 0%, var(--k-F3EAD3) 100%)" }}>
        {GATE_SHAFT_RINGS.map((size, i) => (<div key={size} className="absolute rounded-[4px]" style={{
                width: `${size}%`,
                height: `${size}%`,
                left: `${(100 - size) / 2}%`,
                top: `${(100 - size) / 2 + 6 * (1 - size / 100)}%`,
                border: `1px solid rgba(122,106,80,${0.34 - i * 0.03})`,
                background: `rgba(227,214,184,${0.15 + i * 0.05})`,
                boxShadow: "inset 0 0 18px color-mix(in srgb, var(--t-muted) 22%, transparent)",
            }}/>))}
        <div className="pp-gate-loop absolute rounded-full" style={{
            left: "38%",
            top: "42%",
            width: "24%",
            height: "24%",
            background: "radial-gradient(circle, color-mix(in srgb, var(--t-accent) 28%, transparent), color-mix(in srgb, var(--t-accent) 8%, transparent) 50%, transparent 72%)",
            animation: "pp-gate-pulse 3s ease-in-out infinite",
        }}/>
        <div className="absolute inset-0" style={{ background: "radial-gradient(ellipse at 50% 50%, transparent 40%, color-mix(in srgb, var(--t-muted) 38%, transparent) 100%)" }}/>
      </div>

      {/* Photo falling into the shaft / rising out of it */}
      {dualFall && splitImages && (<>
          {[0, 1].map((index) => (<div key={index} className={`absolute inset-y-0 w-1/2 ${index === 0 ? "left-0" : "right-0"}`} style={{
                    ...getBackgroundStyle(background),
                    transformOrigin: "50% 55%",
                    boxShadow: "0 10px 40px color-mix(in srgb, var(--t-ink) 35%, transparent)",
                    animation: `pp-gate-fall-d${index === 0 ? "l" : "r"} 750ms cubic-bezier(0.55, 0.05, 0.85, 0.45) 100ms both`,
                }}>
              {splitImages[index] && (<img src={splitImages[index] as string} alt="" className="h-full w-full object-contain"/>)}
            </div>))}
        </>)}
      {cloneSrc && !dualFall && (<div className="absolute inset-0" style={{
                ...getBackgroundStyle(background),
                transformOrigin: "50% 55%",
                boxShadow: "0 10px 40px color-mix(in srgb, var(--t-ink) 35%, transparent)",
                animation: phase === "opening"
                    ? `pp-gate-fall 700ms cubic-bezier(0.55, 0.05, 0.85, 0.45) 100ms both`
                    : "pp-gate-rise 600ms cubic-bezier(0.2, 0.7, 0.25, 1) 100ms both",
            }}>
          <img src={cloneSrc} alt="" className="h-full w-full object-contain"/>
        </div>)}

      {/* Doors */}
      <div className="absolute inset-y-0 left-0 w-1/2" style={doorStyle("l")}>{doorDetails("l")}</div>
      <div className="absolute inset-y-0 right-0 w-1/2" style={doorStyle("r")}>{doorDetails("r")}</div>

      {/* Impact flash when the doors seal */}
      {phase === "closing" && (<div className="absolute inset-y-0 left-1/2 w-24 -translate-x-1/2" style={{
                background: "radial-gradient(ellipse at center, color-mix(in srgb, var(--t-accent) 35%, transparent), transparent 70%)",
                animation: `pp-gate-flash 600ms ease-out ${GATE_CLOSE_MS - 150}ms both`,
            }}/>)}

      {/* Processing HUD */}
      {showHud && (<div className="absolute inset-0 flex flex-col items-center justify-between px-3 pb-3 pt-3" style={{ animation: hudAnimation }}>
          {/* Title */}
          <div className="flex max-w-full items-center gap-1.5 rounded-full border border-[color:var(--t-line)] bg-[color:var(--t-card)]/95 px-3.5 py-1.5 shadow-md">
            <span className="pp-gate-loop h-1.5 w-1.5 shrink-0 rounded-full bg-[color:var(--t-accent)]" style={{ animation: "pp-gate-pulse 1.4s ease-in-out infinite", boxShadow: "0 0 6px var(--t-accent)" }}/>
            <span className="text-center text-[12px] font-semibold leading-tight text-[color:var(--t-ink)] sm:text-[13px]">
              {t("Your photo is generating, please wait.")}
            </span>
          </div>

          {/* Rotating instrument + current stage */}
          <div className="flex min-h-0 flex-col items-center gap-2">
            <div className="relative" style={{ width: "min(44cqw, 34cqh, 150px)", aspectRatio: "1" }}>
              {/* tick ring */}
              <div className="pp-gate-loop absolute inset-0 rounded-full" style={{
                background: "repeating-conic-gradient(from 0deg, color-mix(in srgb, var(--t-muted) 55%, transparent) 0 0.8deg, transparent 0.8deg 6deg)",
                WebkitMask: "radial-gradient(farthest-side, transparent calc(100% - 6px), #000 calc(100% - 6px))",
                mask: "radial-gradient(farthest-side, transparent calc(100% - 6px), #000 calc(100% - 6px))",
                animation: "pp-gate-spin 26s linear infinite",
            }}/>
              {/* orbiting dots */}
              <div className="pp-gate-loop absolute inset-[5%]" style={{ animation: "pp-gate-spin 7s linear infinite" }}>
                <span className="absolute left-1/2 top-0 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-[color:var(--t-accent)]" style={{ boxShadow: "0 0 8px 1px color-mix(in srgb, var(--t-accent) 60%, transparent)" }}/>
                <span className="absolute bottom-0 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[color:var(--k-8A7650)]"/>
              </div>
              {/* dashed counter-rotating ring */}
              <div className="pp-gate-loop absolute inset-[11%] rounded-full" style={{ border: "1px dashed color-mix(in srgb, var(--t-accent) 35%, transparent)", animation: "pp-gate-spin 16s linear infinite reverse" }}/>
              {/* sweeping arc */}
              <div className="pp-gate-loop absolute inset-[19%] rounded-full" style={{
                background: "conic-gradient(from 0deg, color-mix(in srgb, var(--t-accent) 0%, transparent) 0%, color-mix(in srgb, var(--t-accent) 90%, transparent) 70%, color-mix(in srgb, var(--t-accent-light) 100%, transparent) 100%)",
                WebkitMask: "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px))",
                mask: "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px))",
                animation: "pp-gate-spin 1.5s linear infinite",
            }}/>
              {/* measuring brackets */}
              <div className="pp-gate-loop absolute inset-[34%] text-[color:var(--t-accent-dark)]" style={{ animation: "pp-gate-bracket 2.2s ease-in-out infinite" }}>
                {bracketCorners.map((c, i) => (<span key={i} className="absolute h-[28%] w-[28%]" style={c}/>))}
              </div>
              {/* core */}
              <div className="pp-gate-loop absolute inset-[44%] rounded-full" style={{
                background: "radial-gradient(circle, #ffffff, color-mix(in srgb, var(--t-accent) 60%, transparent) 55%, transparent 75%)",
                animation: "pp-gate-pulse 1.6s ease-in-out infinite",
            }}/>
            </div>

            {/* Compact current stage (shown when the frame is small) */}
            <span key={stage} className="pp-gate-line max-w-full px-2 text-center text-[12px] leading-tight text-[color:var(--t-ink-2)]" style={{ animation: "pp-gate-line 500ms ease-out both" }}>
              {t(GATE_STAGES[stage])}...
            </span>
          </div>

          {/* Stage checklist + progress */}
          <div className="flex w-full flex-col items-center gap-2">
            <div className="pp-gate-list w-[86%] max-w-[260px] flex-col gap-1 rounded-lg border border-[color:var(--t-line)] bg-[color:var(--t-card)]/95 px-3 py-2 shadow-md">
              {GATE_STAGES.map((label, i) => {
                const done = i < stage;
                const current = i === stage;
                return (<div key={label} className="flex items-center gap-2 text-[12px] leading-tight" style={{ color: current ? "var(--t-ink)" : done ? "var(--t-muted)" : "var(--t-muted-2)", fontWeight: current ? 600 : 400 }}>
                    <span className="flex h-3 w-3 shrink-0 items-center justify-center">
                      {done ? (<svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="#059669" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="6" cy="6" r="5" strokeOpacity="0.5"/><path d="M3.6 6.2l1.7 1.7 3.1-3.4"/></svg>) : current ? (<span className="pp-gate-loop block h-3 w-3 rounded-full border-[1.5px] border-[color:var(--t-accent)]/25 border-t-[color:var(--t-accent)]" style={{ animation: "pp-gate-spin 0.9s linear infinite" }}/>) : (<span className="block h-1.5 w-1.5 rounded-full bg-[color:var(--t-line-2)]"/>)}
                    </span>
                    <span>{t(label)}</span>
                  </div>);
            })}
            </div>

            <div className="flex w-[70%] max-w-[260px] items-center gap-2">
              <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-[color:var(--t-line-2)]/60">
                <div className="h-full rounded-full" style={{
                width: `${pct}%`,
                background: "linear-gradient(90deg, var(--t-accent), var(--t-accent-light))",
                transition: "width 150ms linear",
            }}/>
              </div>
              <span className="w-7 text-right text-[11px] tabular-nums text-[color:var(--t-accent-dark)]">{Math.round(pct)}%</span>
            </div>
          </div>
        </div>)}
    </div>);
}
function getBackgroundStyle(background: string): React.CSSProperties {
    return background === "transparent"
        ? TRANSPARENT_BACKGROUND_STYLE
        : { backgroundColor: background };
}
/* Sizes a photo frame so it never gets taller or wider than the space left
   for it. On xl screens the holder becomes a size container, and the frame
   is capped by both the holder width and the holder height (keeping the
   photo aspect ratio). Below xl the original fixed-width behaviour is kept. */
function useNaturalRatio(src: string | null | undefined, enabled: boolean) {
    const [ratio, setRatio] = useState<number | null>(null);
    useEffect(() => {
        if (!enabled || !src) {
            setRatio(null);
            return;
        }
        let cancelled = false;
        const img = new window.Image();
        img.onload = () => {
            if (!cancelled && img.naturalWidth && img.naturalHeight) {
                setRatio(img.naturalWidth / img.naturalHeight);
            }
        };
        img.src = src;
        return () => {
            cancelled = true;
        };
    }, [src, enabled]);
    return ratio;
}
function FitFrame({ info, imageSrc, className = "", style, children, }: {
    info: BoxInfo;
    imageSrc?: string | null;
    className?: string;
    style?: React.CSSProperties;
    children: React.ReactNode;
}) {
    const naturalRatio = useNaturalRatio(imageSrc, !!info.isOriginal);
    let w = parseFloat(info.style.width) || 290;
    let h = parseFloat(info.style.height) || 372;
    if (info.isOriginal) {
        // No photo size selected: show the photo at its own ratio, as large as fits.
        const ratio = naturalRatio || 4 / 5;
        const maxW = 620;
        const maxH = 680;
        w = maxW;
        h = w / ratio;
        if (h > maxH) {
            h = maxH;
            w = h * ratio;
        }
    }
    return (<div className="flex min-h-0 w-full flex-1 items-center justify-center xl:[container-type:size]">
      <div className={`relative w-[min(var(--cw),100%)] xl:w-[min(var(--cw),100cqw,calc(100cqh*var(--cr)))] ${className}`} style={{
            "--cw": `${w}px`,
            "--cr": String(w / h),
            aspectRatio: `${w} / ${h}`,
            height: "auto",
            ...style,
        } as React.CSSProperties}>
        {children}
      </div>
    </div>);
}
/** Lets a photo dragged from "Recent generations" be dropped onto a slot that already holds a photo (replaces it). */
function SlotRecentDrop({ onRecent, children }: {
    onRecent?: (url: string, payload?: { url?: string; id?: string | number }) => void;
    children: React.ReactNode;
}) {
    const { t } = useAiEditorText();
    const [dragging, setDragging] = React.useState(false);
    const depth = React.useRef(0);
    const isRecent = (e: React.DragEvent) => !!onRecent && Array.from(e.dataTransfer?.types ?? []).includes(RECENT_PHOTO_DRAG_TYPE);
    React.useEffect(() => {
        const reset = () => { depth.current = 0; setDragging(false); };
        window.addEventListener("dragend", reset);
        window.addEventListener("drop", reset);
        return () => { window.removeEventListener("dragend", reset); window.removeEventListener("drop", reset); };
    }, []);
    if (!onRecent) return <>{children}</>;
    return (<div className="relative h-full w-full"
      onDragEnter={(e) => { if (!isRecent(e)) return; e.preventDefault(); depth.current += 1; setDragging(true); }}
      onDragOver={(e) => { if (!isRecent(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = "copy"; }}
      onDragLeave={(e) => { if (!isRecent(e)) return; depth.current = Math.max(0, depth.current - 1); if (depth.current === 0) setDragging(false); }}
      onDrop={(e) => {
        if (!isRecent(e)) return;
        e.preventDefault();
        e.stopPropagation();
        depth.current = 0;
        setDragging(false);
        try {
            const payload = JSON.parse(e.dataTransfer.getData(RECENT_PHOTO_DRAG_TYPE) || "{}") as { url?: string; id?: string | number };
            if (payload.url) onRecent(payload.url, payload);
        }
        catch { /* ignore a malformed drag payload */ }
      }}>
      {children}
      {dragging && (<div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[color:var(--t-highlight)]/80 ring-4 ring-inset ring-[color:var(--t-accent)]/60">
          <span className="rounded-lg bg-[color:var(--t-accent)] px-3 py-1.5 text-sm font-semibold text-white shadow-lg">{t("Drop the photo here")}</span>
        </div>)}
    </div>);
}
function EmptyUploadBox({ title, subtitle, onUpload, onFile, onRecent, }: {
    title: string;
    subtitle?: string;
    onUpload: () => void;
    /** When given, a photo file can be dragged and dropped onto the box. */
    onFile?: (file: File) => void;
    /** When given, a photo dragged from "Recent generations" can be dropped onto the box. */
    onRecent?: (url: string, payload?: { url?: string; id?: string | number }) => void;
}) {
    const { t } = useAiEditorText();
    const [dragging, setDragging] = React.useState(false);
    // dragenter/dragleave also fire for every child element, so count them to know when the file really left the box.
    const depth = React.useRef(0);
    const hasFiles = (e: React.DragEvent) => { const types = Array.from(e.dataTransfer?.types ?? []); return (!!onFile && types.includes("Files")) || (!!onRecent && types.includes(RECENT_PHOTO_DRAG_TYPE)); };
    const dragProps = (onFile || onRecent)
        ? {
            onDragEnter: (e: React.DragEvent) => {
                if (!hasFiles(e)) return;
                e.preventDefault();
                depth.current += 1;
                setDragging(true);
            },
            onDragOver: (e: React.DragEvent) => {
                if (!hasFiles(e)) return;
                // Without this the browser refuses the drop and just opens the photo in a new tab.
                e.preventDefault();
                e.dataTransfer.dropEffect = "copy";
            },
            onDragLeave: (e: React.DragEvent) => {
                if (!hasFiles(e)) return;
                depth.current = Math.max(0, depth.current - 1);
                if (depth.current === 0) setDragging(false);
            },
            onDrop: (e: React.DragEvent) => {
                if (!hasFiles(e)) return;
                e.preventDefault();
                depth.current = 0;
                setDragging(false);
                const recent = e.dataTransfer.getData(RECENT_PHOTO_DRAG_TYPE);
                if (recent) {
                    // The slot handled it: do not let the page-level drop handler also react to the same drop.
                    e.stopPropagation();
                    try {
                        const payload = JSON.parse(recent) as { url?: string; id?: string | number };
                        if (payload.url && onRecent) onRecent(payload.url, payload);
                    }
                    catch { /* ignore a malformed drag payload */ }
                    return;
                }
                if (!onFile) return;
                const files: File[] = Array.from(e.dataTransfer.files ?? []) as File[];
                // Take the first real photo; if there is none, still pass the first file so the normal "not an image" message shows.
                const file = files.find((f) => f.type.startsWith("image/")) ?? files[0];
                if (file) onFile(file);
            },
        }
        : {};
    return (<div {...dragProps} className={`relative flex h-full min-h-[250px] flex-col items-center justify-center p-4 text-center transition-colors xl:min-h-0 xl:p-2 ${dragging ? "bg-[color:var(--t-highlight)] ring-4 ring-inset ring-[color:var(--t-accent)]/60" : "bg-[color:var(--t-line)]"}`}>
      <div className={`ai-drop-icon mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-[color:var(--t-bg-3)] text-[color:var(--t-accent)] transition-transform ${dragging ? "scale-125" : ""}`}>
        <Upload size={18}/>
      </div>

      <h3 className="mb-1 text-sm font-medium text-[color:var(--t-ink)]">{dragging ? t("Drop the photo here") : <AiT>{title}</AiT>}</h3>

      {subtitle && !dragging && (<p className="ai-drop-sub mb-1 text-[12px] leading-tight text-[color:var(--t-ink)]/70">
          <AiT>{subtitle}</AiT>
        </p>)}

      {onFile && !dragging && (<p className="mb-3 text-[12px] font-medium leading-tight text-[color:var(--t-accent-dark)]">
          <AiT>{"Or drag and drop a photo here"}</AiT>
        </p>)}

      {!dragging && (<button type="button" onClick={onUpload} className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-[color:var(--t-accent)] px-3.5 py-1.5 text-[13px] font-medium text-white shadow-md transition hover:bg-[color:var(--t-accent)]/90 active:scale-95">
        <Upload size={12}/><AiT>{"Upload Photo\n      "}</AiT></button>)}
    </div>);
}
function PhotoCard({ image, label, boxInfo, background, onRemove, showBorder = true, isScanning = false, filter, }: {
    filter?: string;
    image: string | null;
    label: string;
    boxInfo: BoxInfo;
    background: string;
    onRemove: () => void;
    showBorder?: boolean;
    isScanning?: boolean;
}) {
    const { t } = useAiEditorText();
    return (<div className="flex min-w-0 flex-col items-center gap-1.5 xl:min-h-0">
      <span className="max-w-full shrink-0 truncate text-sm font-semibold uppercase tracking-wider text-[color:var(--t-ink)]">
        <AiT>{label}</AiT>
      </span>

      <FitFrame info={boxInfo} imageSrc={image} className={`overflow-hidden rounded-2xl shadow-xl ${showBorder ? "border-2 border-[color:var(--t-line)]" : ""}`} style={getBackgroundStyle(background)}>
        {image ? (<div className="group relative h-full w-full">
            <img src={image} alt={t(label)} className="h-full w-full object-contain" style={filter ? { filter } : undefined}/>

            <button type="button" onClick={onRemove} aria-label={t(`Remove ${label}`)} className="absolute right-2 top-2 z-10 cursor-pointer rounded-full bg-[color:var(--t-ink)]/80 p-1.5 text-white opacity-0 transition hover:bg-red-600 group-hover:opacity-100">
              <X size={14}/>
            </button>

            <div className="pointer-events-none absolute bottom-2 left-1/2 z-10 -translate-x-1/2 rounded-full bg-[color:var(--t-ink)]/70 px-2 py-0.5 text-[11px] text-white backdrop-blur-sm">
              <AiT>{boxInfo.text}</AiT>
            </div>
          </div>) : (<EmptyUploadBox title={`Upload ${label.toLowerCase()}`} onUpload={onRemove}/>)}

        <GateOverlay active={isScanning && !!image} image={image} background={background}/>
      </FitFrame>
    </div>);
}
function ResultInfoChips({ info }: { info: { size: string; bgColor: string; clothing: string } }) {
    const transparent = info.bgColor === "transparent";
    const chip = "flex items-center gap-1.5 rounded-lg border border-[color:var(--t-line)] bg-white/60 px-2.5 py-1 text-[12px] text-[color:var(--t-ink)]";
    return (<div className="flex shrink-0 flex-wrap items-center justify-center gap-2">
      <div className={chip}>
        <span className="text-stone-500"><AiT>{"Photo Size:"}</AiT></span>
        <span className="font-bold text-[color:var(--t-accent)]">{info.size}</span>
      </div>
      <div className={chip}>
        <span className="text-stone-500"><AiT>{"Background:"}</AiT></span>
        <span className="h-3 w-3 rounded-full border border-stone-300" style={transparent ? undefined : { backgroundColor: info.bgColor }}/>
        <span className="font-medium">{transparent ? <AiT>{"Transparent"}</AiT> : info.bgColor}</span>
      </div>
      <div className={chip}>
        <span className="text-stone-500"><AiT>{"Clothing:"}</AiT></span>
        <span className="max-w-[140px] truncate font-medium"><AiT>{info.clothing}</AiT></span>
      </div>
    </div>);
}
export default function PhotoPreviewArea({
    isDualMode, dualBoxInfo, uploadedImage, setUploadedImage, leftImage, setLeftImage, rightImage, setRightImage, triggerUpload, onDropFile, onDropRecent, onSwapPeople, enableDualMode, exitDualMode, activeBoxInfo, currentBgColorValue, isGenerating, isDeleting, originalImageForDual, setOriginalImageForDual, isDualPreviewActive, setIsDualPreviewActive, dualResultImage = null, setDualResultImage, highlightSide = null, resultFilter, resultInfo = null,
}: PhotoPreviewAreaProps) {
    const { t } = useAiEditorText();
    const handleRemoveSingle = () => {
        if (originalImageForDual && uploadedImage) {
            setUploadedImage(originalImageForDual);
            setOriginalImageForDual(null);
            setIsDualPreviewActive(false);
            return;
        }
        setUploadedImage(null);
        setOriginalImageForDual(null);
        setIsDualPreviewActive(false);
    };
    return (<div className="relative flex max-h-[85vh] min-h-[540px] flex-1 flex-col items-center justify-center overflow-y-auto rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-bg-3)] p-4 shadow-lg sm:p-6 xl:max-h-none xl:min-h-0 xl:overflow-hidden xl:p-4">
      {/* Deleting keeps the simple overlay. Generating uses the door animation on the photo frame. */}
      {isDeleting && (<div className="absolute inset-0 z-50 flex flex-col items-center justify-center rounded-2xl bg-[color:var(--t-bg-3)]/90 p-4 text-center backdrop-blur-md">
          <div className="mb-5 h-16 w-16 animate-spin rounded-full border-4 border-red-500/20 border-t-red-500"/>

          <h3 className="mb-1 text-lg font-semibold tracking-wide text-[color:var(--t-ink)]"><AiT>{"Deleting Photo...\n          "}</AiT></h3>

          <p className="max-w-xs text-sm leading-relaxed text-[color:var(--t-ink)]/70"><AiT>{"Removing your photo, please wait...\n          "}</AiT></p>

          <div className="mt-5 h-1.5 w-48 overflow-hidden rounded-full border border-[color:var(--t-line)] bg-[color:var(--t-line)]">
            <div className="h-full w-full animate-pulse rounded-full bg-red-500"/>
          </div>
        </div>)}

      {!isDualMode ? (<div className="flex w-full flex-col items-center justify-center gap-4 xl:min-h-0 xl:flex-1 xl:gap-3">
          {isDualPreviewActive && originalImageForDual ? (<div className="grid w-full max-w-[1000px] grid-cols-1 gap-6 md:grid-cols-2 xl:min-h-0 xl:flex-1 xl:grid-rows-[minmax(0,1fr)] xl:gap-4">
              <PhotoCard image={originalImageForDual} label="Real Photo" boxInfo={activeBoxInfo} background={currentBgColorValue} onRemove={() => setOriginalImageForDual(null)} isScanning={isGenerating}/>

              <PhotoCard image={uploadedImage} label="Edited Photo" boxInfo={activeBoxInfo} background={currentBgColorValue} onRemove={handleRemoveSingle} isScanning={isGenerating} filter={resultFilter}/>
            </div>) : (<FitFrame info={activeBoxInfo} imageSrc={uploadedImage} className={`overflow-hidden rounded-2xl shadow-xl ${uploadedImage
                    ? "border-2 border-transparent"
                    : "border-2 border-dashed border-[color:var(--t-accent)]/40"}`}>
              {uploadedImage ? (<div className="group relative h-full w-full" style={getBackgroundStyle(currentBgColorValue)}>
                  <ProtectedImage src={uploadedImage} alt="Uploaded or generated preview" className="h-full w-full object-contain" style={resultFilter ? { filter: resultFilter } : undefined}/>

                  <button type="button" onClick={handleRemoveSingle} className="absolute right-2 top-2 z-10 cursor-pointer rounded-full bg-[color:var(--t-ink)]/80 p-1.5 text-white opacity-0 transition hover:bg-red-600 group-hover:opacity-100" aria-label={t("Remove current photo")}>
                    <X size={14}/>
                  </button>

                  <div className="pointer-events-none absolute bottom-2 left-1/2 z-10 -translate-x-1/2 rounded-full bg-[color:var(--t-ink)]/70 px-2 py-0.5 text-[11px] text-white backdrop-blur-sm">
                    {activeBoxInfo.text}
                  </div>
                </div>) : (<EmptyUploadBox title="Upload a Photo" subtitle={`Click or scan QR code to upload (${activeBoxInfo.text})`} onUpload={() => triggerUpload("single")} onFile={onDropFile && !isGenerating ? (file) => onDropFile("single", file) : undefined} />)}

              <GateOverlay active={isGenerating} image={uploadedImage} background={currentBgColorValue}/>
            </FitFrame>)}

          {!isDualPreviewActive && (<button type="button" onClick={enableDualMode} className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-line)]/60 px-4 py-2 text-sm font-medium text-[color:var(--t-ink)] shadow-sm transition hover:bg-[color:var(--t-line)]">
              <ImageIcon size={14} className="text-[color:var(--t-accent)]"/><AiT>{"Upload 2 separate images\n            "}</AiT></button>)}

          {resultInfo && !isGenerating && <ResultInfoChips info={resultInfo}/>}
        </div>) : (dualResultImage || isGenerating) ? (<div className="flex w-full max-w-[1000px] flex-col items-center gap-5 xl:min-h-0 xl:flex-1 xl:gap-3">
          <span className="shrink-0 text-center text-sm font-semibold uppercase tracking-wider text-[color:var(--t-ink)]"><AiT>{"Dual Photo\n          "}</AiT></span>

          {/* ONE wide frame and ONE gate: both photos fall in together, one group photo comes out. */}
          <FitFrame info={dualBoxInfo ?? { text: "90×55 mm", style: { width: "540px", height: "330px" } }} imageSrc={dualResultImage || leftImage} className="overflow-hidden rounded-2xl border-2 border-[color:var(--t-line)] shadow-xl">
            <div className="group relative h-full w-full" style={getBackgroundStyle(currentBgColorValue)}>
              {dualResultImage ? (<ProtectedImage src={dualResultImage} alt={t("Dual photo")} className="h-full w-full object-contain" style={resultFilter ? { filter: resultFilter } : undefined}/>) : (<div className="flex h-full w-full">
                  <div className="h-full w-1/2" style={getBackgroundStyle(currentBgColorValue)}>
                    {leftImage && (<img src={leftImage} alt="Left person" className="h-full w-full object-contain"/>)}
                  </div>
                  <div className="h-full w-1/2" style={getBackgroundStyle(currentBgColorValue)}>
                    {rightImage && (<img src={rightImage} alt="Right person" className="h-full w-full object-contain"/>)}
                  </div>
                </div>)}

              {dualResultImage && !isGenerating && (<button type="button" onClick={() => setDualResultImage?.(null)} className="absolute right-2 top-2 z-10 cursor-pointer rounded-full bg-[color:var(--t-ink)]/80 p-1.5 text-white transition hover:bg-red-600" aria-label={t("Remove current photo")}>
                  <X size={14}/>
                </button>)}
            </div>

            <GateOverlay active={isGenerating} image={dualResultImage} background={currentBgColorValue} splitImages={dualResultImage ? null : [leftImage, rightImage]}/>
          </FitFrame>

          {!isGenerating && (<div className="flex shrink-0 items-center gap-3">
            <button type="button" onClick={() => setDualResultImage?.(null)} className="flex cursor-pointer items-center gap-2 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-line)] px-3.5 py-1.5 text-sm font-medium text-[color:var(--t-ink)] transition hover:bg-[color:var(--t-line)]/80">
              <RefreshCw size={14}/><AiT>{"Edit photos again\n            "}</AiT></button>

            <button type="button" onClick={() => {
                setDualResultImage?.(null);
                setLeftImage(null);
                setRightImage(null);
                exitDualMode();
            }} className="flex cursor-pointer items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-1.5 text-sm font-medium text-red-600 transition hover:bg-red-100">
              <RefreshCw size={14}/><AiT>{"Exit dual mode\n            "}</AiT></button>
          </div>)}

          {resultInfo && !isGenerating && <ResultInfoChips info={resultInfo}/>}
        </div>) : (<div className="flex w-full max-w-[1000px] flex-col items-center gap-5 xl:min-h-0 xl:flex-1 xl:gap-3">
          <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 xl:min-h-0 xl:flex-1 xl:grid-rows-[minmax(0,1fr)]">
            <div className="flex min-w-0 flex-col gap-1.5 xl:min-h-0">
              <span className="shrink-0 text-center text-sm font-semibold uppercase tracking-wider text-[color:var(--t-ink)]"><AiT>{"Left Person\n              "}</AiT></span>

              <FitFrame info={activeBoxInfo} imageSrc={leftImage} className={`overflow-hidden rounded-2xl border-2 shadow-xl transition-all ${highlightSide === "left" ? "border-[color:var(--t-accent)] ring-4 ring-[color:var(--t-accent)]/30" : "border-[color:var(--t-line)]"}`}>
                {leftImage ? (<SlotRecentDrop onRecent={onDropRecent && !isGenerating ? (url, payload) => onDropRecent("left", url, payload) : undefined}><div className="group relative h-full w-full" style={getBackgroundStyle(currentBgColorValue)}>
                    <img src={leftImage} alt="Left person" className="h-full w-full object-contain"/>

                    <button type="button" onClick={() => setLeftImage(null)} className="absolute right-2 top-2 z-10 cursor-pointer rounded-full bg-red-600 p-1.5 text-white opacity-0 transition group-hover:opacity-100" aria-label={t("Remove left photo")}>
                      <X size={14}/>
                    </button>
                  </div></SlotRecentDrop>) : (<EmptyUploadBox title="Upload left photo" onUpload={() => triggerUpload("left")} onFile={onDropFile && !isGenerating ? (file) => onDropFile("left", file) : undefined} onRecent={onDropRecent && !isGenerating ? (url, payload) => onDropRecent("left", url, payload) : undefined}/>)}

                <GateOverlay active={isGenerating && !!leftImage} image={leftImage} background={currentBgColorValue}/>
              </FitFrame>
            </div>

            <div className="flex min-w-0 flex-col gap-1.5 xl:min-h-0">
              <span className="shrink-0 text-center text-sm font-semibold uppercase tracking-wider text-[color:var(--t-ink)]"><AiT>{"Right Person\n              "}</AiT></span>

              <FitFrame info={activeBoxInfo} imageSrc={rightImage} className={`overflow-hidden rounded-2xl border-2 shadow-xl transition-all ${highlightSide === "right" ? "border-[color:var(--t-accent)] ring-4 ring-[color:var(--t-accent)]/30" : "border-[color:var(--t-line)]"}`}>
                {rightImage ? (<SlotRecentDrop onRecent={onDropRecent && !isGenerating ? (url, payload) => onDropRecent("right", url, payload) : undefined}><div className="group relative h-full w-full" style={getBackgroundStyle(currentBgColorValue)}>
                    <img src={rightImage} alt="Right person" className="h-full w-full object-contain"/>

                    <button type="button" onClick={() => setRightImage(null)} className="absolute right-2 top-2 z-10 cursor-pointer rounded-full bg-red-600 p-1.5 text-white opacity-0 transition group-hover:opacity-100" aria-label={t("Remove right photo")}>
                      <X size={14}/>
                    </button>
                  </div></SlotRecentDrop>) : (<EmptyUploadBox title="Upload right photo" onUpload={() => triggerUpload("right")} onFile={onDropFile && !isGenerating ? (file) => onDropFile("right", file) : undefined} onRecent={onDropRecent && !isGenerating ? (url, payload) => onDropRecent("right", url, payload) : undefined}/>)}

                <GateOverlay active={isGenerating && !!rightImage} image={rightImage} background={currentBgColorValue}/>
              </FitFrame>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <button type="button" onClick={onSwapPeople} disabled={isGenerating} className="cursor-pointer rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-line)] p-2 text-[color:var(--t-ink)] transition hover:bg-[color:var(--t-line)]/80" title="Swap images" aria-label={t("Swap images")}>
              <ArrowLeftRight size={16}/>
            </button>

            <button type="button" onClick={() => {
                setLeftImage(null);
                setRightImage(null);
                exitDualMode();
            }} className="flex cursor-pointer items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-1.5 text-sm font-medium text-red-600 transition hover:bg-red-100">
              <RefreshCw size={14}/><AiT>{"Exit dual mode\n            "}</AiT></button>
          </div>
        </div>)}
    </div>);
}
