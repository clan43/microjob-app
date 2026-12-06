"use client";
import { useEffect, useState, type MouseEvent as ReactMouseEvent } from "react";
import { X, ArrowRight } from "lucide-react";
import PremiumLockIcon from "@/app/_components/PremiumLockIcon";
import Link from "next/link";
import OfferVideoFrame from "../../_components/OfferVideoFrame";
import { useBulkPhotoText } from "./bulkPhotoI18n";

type GateStatus = "checking" | "locked" | "active";

export default function SubscriptionLock() {
  const { t } = useBulkPhotoText();
  const [status, setStatus] = useState<GateStatus>("checking");
  const [showDialog, setShowDialog] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const checkSubscription = async () => {
      try {
        const response = await fetch("/api/subscription/current", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });
        const data = await response.json().catch(() => ({}));
        const subscription = data?.subscription;
        const expiresAt = subscription?.expiresAt
          ? new Date(subscription.expiresAt).getTime()
          : 0;
        const accessExpiresAt = data?.access?.expiresAt
          ? new Date(data.access.expiresAt).getTime()
          : 0;
        const hasManualOrCombinedAccess = data?.access?.granted === true && accessExpiresAt > Date.now();
        // The plan must include this page's feature (older responses without a list stay allowed).
        const featureOk = !Array.isArray(data?.access?.features) || data.access.features.includes("bulk_photo_edit");
        const isActive = response.ok && featureOk && (hasManualOrCombinedAccess || (
          subscription?.paymentStatus === "COMPLETED" &&
          subscription?.accessStatus === "ACTIVE" &&
          expiresAt > Date.now()
        ));
        if (!cancelled) setStatus(isActive ? "active" : "locked");
      } catch (error) {
        console.error("Subscription gate check failed:", error);
        if (!cancelled) setStatus("locked");
      }
    };
    void checkSubscription();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const handleSubscriptionRequired = () => setShowDialog(true);
    window.addEventListener("sohozkaj:subscription-required", handleSubscriptionRequired);
    return () => window.removeEventListener("sohozkaj:subscription-required", handleSubscriptionRequired);
  }, []);

  useEffect(() => {
    if (!showDialog) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowDialog(false);
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [showDialog]);

  if (status === "active") return null;

  const openDialog = (event?: ReactMouseEvent<HTMLButtonElement>) => {
    event?.preventDefault();
    event?.stopPropagation();
    setShowDialog(true);
  };

  return (
    <>
      <button
        type="button"
        className="page-font fixed right-4 top-20 z-[1900] inline-flex items-center gap-2 rounded-full border border-[color:var(--t-line)] bg-[color:var(--t-card)]/95 p-1.5 pr-3.5 text-[15px] font-semibold text-[color:var(--t-ink-2)] shadow-[0_8px_24px_color-mix(in_srgb,var(--t-ink)_12%,transparent)] backdrop-blur-md transition duration-200 ease-out hover:-translate-y-0.5 hover:border-[color:var(--t-line-2)] hover:bg-[color:var(--t-hover)] hover:shadow-[0_12px_28px_color-mix(in_srgb,var(--t-ink)_18%,transparent)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--t-bg)] cursor-pointer"
        onClick={openDialog}
        aria-label={t("Subscription required")}
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[radial-gradient(circle_at_32%_25%,#FFFFFF_0%,var(--k-FFF6D6)_55%,var(--k-F6D77A)_100%)] ring-[1.5px] ring-amber-500/80 shadow-[0_2px_5px_rgba(88,50,0,0.3)]">
          <PremiumLockIcon size={18} />
        </span>
        <span>{status === "checking" ? t("Checking access...") : t("Locked")}</span>
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-500 shadow-[0_0_0_3px_rgba(245,158,11,0.12)]" />
      </button>

      {showDialog && (
        <div
          className="page-font fixed inset-0 z-[2000] flex items-center justify-center bg-[color:var(--k-2A2014)]/90 p-4 backdrop-blur-xl cursor-pointer"
          onClick={() => setShowDialog(false)}
        >
          <div
            className="relative w-full max-w-[620px] overflow-hidden rounded-2xl border border-[color:var(--t-line)] bg-[color:var(--t-card)] shadow-xl ring-1 ring-[color:var(--t-ink)]/5 cursor-default"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={t("Subscription Required")}
          >
            <div aria-hidden="true" className="h-1.5 w-full bg-gradient-to-r from-[color:var(--t-accent-dark)] via-[color:var(--t-accent)] to-[color:var(--t-accent-light)]" />
            <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-[color:var(--t-accent-border)]/40 blur-3xl" />
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -left-14 h-44 w-44 rounded-full bg-[color:var(--t-highlight)]/60 blur-3xl" />

            <button
              type="button"
              onClick={() => setShowDialog(false)}
              className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-[color:var(--t-line)] bg-[color:var(--t-card)]/90 text-[color:var(--t-ink-3)] shadow-sm transition duration-200 ease-out hover:border-[color:var(--t-line-2)] hover:bg-[color:var(--t-hover)] hover:text-[color:var(--t-ink)] active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 cursor-pointer"
              aria-label={t("Close")}
            >
              <X size={17} />
            </button>

            <div className="relative px-5 pb-5 pt-7 sm:px-6 sm:pb-6 sm:pt-8">
              <OfferVideoFrame src="/intro/subscriptionredirectvideo.mp4" compact hideControls playLabel={t("Watch video")} replayLabel={t("Replay video")} />

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <Link
                  href="/subscription"
                  className="group inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[color:var(--k-D42020)] px-5 py-3 text-center text-base font-bold text-white shadow-sm transition duration-200 ease-out hover:-translate-y-0.5 hover:bg-[#AE1717] hover:shadow-md active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--t-card)] cursor-pointer"
                >
                  {t("View Subscription Plans")}
                  <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => setShowDialog(false)}
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[color:var(--t-accent-border)] bg-[color:var(--t-card)] px-5 py-3 text-base font-semibold text-[color:var(--t-accent-dark)] transition duration-200 ease-out hover:bg-[color:var(--t-accent-soft)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--t-card)] cursor-pointer"
                >
                  {t("Close")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
