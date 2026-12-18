// app/_lib/quickPhotoJob.ts
// Small shared store for the dashboard "Quick photo" job. It lives outside React, so it keeps running while
// the user moves to other pages. QuickPhotoHost (mounted once in the root layout) owns the hidden AI Editor
// iframe and the result popup; the dashboard button only starts the job and shows a scan animation.
import { useSyncExternalStore } from "react";
import { QUICK_SHORTCUT_KEY } from "@/app/ai-editor/_components/quickShortcut";

export type QuickJobPhase = "idle" | "working" | "done" | "failed";
export type QuickJobResult = { url?: string; rawUrl?: string; size?: string; [key: string]: unknown };

export interface QuickJobState {
  phase: QuickJobPhase;
  result: QuickJobResult | null;
  error: string;
  /** Hidden AI Editor iframe is mounted (it is warmed up as soon as a photo is picked). */
  warm: boolean;
  /** Changes every time the iframe must be re-created. */
  iframeKey: number;
  /** The start message has not been delivered to the iframe yet. */
  pendingStart: boolean;
  startedAt: number;
}

export interface QuickHandoff {
  size: string;
  passportSize?: string;
  visaSize?: string;
  admissionSize?: string;
  image: string;
}

let state: QuickJobState = { phase: "idle", result: null, error: "", warm: false, iframeKey: 0, pendingStart: false, startedAt: 0 };
const listeners = new Set<() => void>();

export const getQuickJobState = (): QuickJobState => state;
export const subscribeQuickJob = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const setQuickJobState = (patch: Partial<QuickJobState>) => {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
};

export function useQuickJob(): QuickJobState {
  return useSyncExternalStore(subscribeQuickJob, getQuickJobState, getQuickJobState);
}

/** Loads the hidden AI Editor in the background so it is already ready when Generate is pressed. */
export function warmQuickPhoto(): void {
  if (!state.warm) setQuickJobState({ warm: true });
}

/** Starts one job. Throws if the photo could not be stored for the hidden editor. */
export function startQuickPhotoJob(handoff: QuickHandoff): void {
  if (state.phase === "working") return;
  window.sessionStorage.setItem(QUICK_SHORTCUT_KEY, JSON.stringify({ ...handoff, at: Date.now() }));
  setQuickJobState({ phase: "working", result: null, error: "", warm: true, pendingStart: true, startedAt: Date.now() });
}

export function resetQuickJob(): void {
  setQuickJobState({ phase: "idle", result: null, error: "", pendingStart: false, warm: false, iframeKey: state.iframeKey + 1 });
}
