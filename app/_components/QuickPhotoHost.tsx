// app/_components/QuickPhotoHost.tsx
"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, ExternalLink } from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { clearMyFilesDataCache } from "@/app/my-files/myFilesData";
import { QUICK_OPEN_RESULT_KEY } from "@/app/ai-editor/_components/quickShortcut";
import { getQuickJobState, resetQuickJob, setQuickJobState, useQuickJob } from "@/app/_lib/quickPhotoJob";

export const QUICK_OPEN_EVENT = "sebalagbe:quick-photo-open";
/** Stop waiting if the hidden AI Editor never answers (the editor itself allows up to 5 minutes). */
const GENERATE_WAIT_MS = 6 * 60 * 1000;
/** The hidden editor should say "ready" long before this. */
const READY_WAIT_MS = 45 * 1000;

/**
 * Mounted once in the root layout, so it keeps working on every page.
 * - runs the AI Editor invisibly in an iframe (same generation code as the real AI Editor)
 * - when the photo is ready, shows a popup on whatever page the user is on
 */
export default function QuickPhotoHost() {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const job = useQuickJob();
  const [isEmbed, setIsEmbed] = useState<boolean>(true); // the hidden editor itself must not host another one
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const readyRef = useRef<boolean>(false);

  useEffect(() => {
    setIsEmbed(new URLSearchParams(window.location.search).get("quickEmbed") === "1");
  }, []);

  const trySendStart = () => {
    const current = getQuickJobState();
    const target = iframeRef.current?.contentWindow;
    if (!readyRef.current || !target || current.phase !== "working" || !current.pendingStart) return;
    target.postMessage({ type: "sebalagbe:quick-photo-start" }, window.location.origin);
    setQuickJobState({ pendingStart: false });
  };

  // A fresh iframe is not ready yet.
  useEffect(() => {
    readyRef.current = false;
  }, [job.warm, job.iframeKey]);

  useEffect(() => {
    if (isEmbed) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data as { type?: string; ok?: boolean; item?: Record<string, unknown>; error?: string; code?: string } | null;
      if (!data?.type) return;
      if (data.type === "sebalagbe:quick-photo-ready") {
        readyRef.current = true;
        trySendStart();
        return;
      }
      if (data.type !== "sebalagbe:quick-photo-result") return;
      const current = getQuickJobState();
      if (current.phase !== "working") return;
      console.info(`[quick-photo timing] button press to result: ${((Date.now() - current.startedAt) / 1000).toFixed(1)}s`);
      if (data.ok && data.item) {
        try {
          clearMyFilesDataCache(); // the new photo is already saved in My Files
        } catch {
          /* cache is only an optimisation */
        }
        setQuickJobState({ phase: "done", result: data.item, warm: false, pendingStart: false, iframeKey: current.iframeKey + 1 });
        return;
      }
      let message = data.error || t("The photo could not be created. Please try again.");
      if (data.code === "SUBSCRIPTION_REQUIRED") {
        window.dispatchEvent(new Event("sohozkaj:subscription-required"));
        message = t("A subscription is needed to generate photos.");
      } else if (data.code === "GENERATION_RATE_LIMIT") {
        message = t("Your generation limit is reached for now. Please try again later.");
      }
      setQuickJobState({ phase: "failed", error: message, warm: false, pendingStart: false, iframeKey: current.iframeKey + 1 });
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEmbed]);

  // Deliver the start message as soon as both the job and the hidden editor are ready.
  useEffect(() => {
    trySendStart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job.phase, job.pendingStart]);

  // Safety nets while a job is running.
  useEffect(() => {
    if (job.phase !== "working") return;
    const fail = (message: string) =>
      setQuickJobState({ phase: "failed", error: message, warm: false, pendingStart: false, iframeKey: getQuickJobState().iframeKey + 1 });
    const total = window.setTimeout(() => fail(t("Creating the photo took too long. Please try again.")), GENERATE_WAIT_MS);
    const ready = window.setTimeout(() => {
      if (getQuickJobState().pendingStart) fail(t("The photo could not be created. Please try again."));
    }, READY_WAIT_MS);
    return () => {
      window.clearTimeout(total);
      window.clearTimeout(ready);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job.phase, job.startedAt]);

  if (isEmbed) return null;

  const resultUrl = (job.result?.url || job.result?.rawUrl || "") as string;
  const closePopup = () => resetQuickJob();
  const openInEditor = () => {
    const item = job.result;
    if (!item) return;
    if (pathname?.startsWith("/ai-editor")) {
      // Already on the AI Editor page: hand the photo over directly.
      window.dispatchEvent(new CustomEvent(QUICK_OPEN_EVENT, { detail: item }));
    } else {
      try {
        window.sessionStorage.setItem(QUICK_OPEN_RESULT_KEY, JSON.stringify(item));
      } catch {
        /* the photo is still in Recent generations */
      }
      router.push("/ai-editor");
    }
    resetQuickJob();
  };

  const popupBase = "fixed inset-0 z-[400] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]";
  const cardBase = "w-full max-w-[420px] rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] p-5 text-center shadow-2xl";

  return (
    <>
      {job.warm && (
        <iframe
          key={job.iframeKey}
          ref={iframeRef}
          src="/ai-editor?quickEmbed=1"
          title="photo-generator"
          aria-hidden="true"
          tabIndex={-1}
          style={{ position: "fixed", left: -12000, top: 0, width: 1280, height: 900, border: 0, opacity: 0, pointerEvents: "none" }}
        />
      )}
      {job.phase === "done" && (
        <div className={popupBase} role="dialog" aria-modal="true">
          <div className={cardBase}>
            <CheckCircle2 size={34} className="mx-auto text-green-600" />
            <p className="mt-2 text-[17px] font-bold text-[color:var(--t-ink)]">{t("Your photo is ready!")}</p>
            <p className="mt-0.5 text-[13.5px] text-[color:var(--t-muted)]">{t("It is saved in My Files and Recent generations.")}</p>
            {resultUrl && (
              <div className="mt-3 flex max-h-[46vh] items-center justify-center overflow-hidden rounded-xl border border-[color:var(--t-line)] bg-white p-2">
                <img src={resultUrl} alt="" className="max-h-[42vh] max-w-full object-contain" />
              </div>
            )}
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={openInEditor}
                className="flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#E53935] to-[#C81D1D] px-4 text-[15px] font-bold text-white shadow-sm active:scale-[0.98]"
              >
                <ExternalLink size={17} />
                {t("Open in AI Editor to print")}
              </button>
              <button
                type="button"
                onClick={closePopup}
                className="h-11 cursor-pointer rounded-xl border border-[color:var(--t-line-2)] px-4 text-[14.5px] font-semibold text-[color:var(--t-ink-2)] hover:bg-[color:var(--t-hover)]"
              >
                {t("Close")}
              </button>
            </div>
          </div>
        </div>
      )}
      {job.phase === "failed" && (
        <div className={popupBase} role="alertdialog" aria-modal="true">
          <div className={cardBase}>
            <AlertTriangle size={34} className="mx-auto text-red-600" />
            <p className="mt-2 text-[16px] font-bold text-[color:var(--t-ink)]">{t("The photo could not be created")}</p>
            <p className="mt-1 text-[14px] text-[color:var(--t-muted)]">{job.error}</p>
            <button
              type="button"
              onClick={closePopup}
              className="mt-4 h-11 cursor-pointer rounded-xl bg-[color:var(--t-accent)] px-5 text-[15px] font-bold text-white"
            >
              {t("Close")}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
