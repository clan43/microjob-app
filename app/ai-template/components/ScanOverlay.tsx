"use client";

const SCAN_STYLES = `
@keyframes pp-scan-sweep {
  0%,
  1% {
    transform: translate3d(0, -120%, 0);
  }

  82% {
    transform: translate3d(0, 420%, 0);
  }

  82.01%,
  100% {
    transform: translate3d(0, -120%, 0);
  }
}

@keyframes pp-scan-grid {
  0%,
  100% {
    opacity: 0.2;
  }
  50% {
    opacity: 0.42;
  }
}

.pp-scan-beam {
  animation: pp-scan-sweep 1.9s linear infinite;
  will-change: transform;
  transform: translate3d(0, -120%, 0);
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}

.pp-scan-grid {
  animation: pp-scan-grid 3s ease-in-out infinite;
  will-change: opacity;
}

.pp-scan-overlay.is-inactive .pp-scan-beam {
  animation: none !important;
  transform: translate3d(0, -120%, 0) !important;
}

.pp-scan-overlay.is-inactive .pp-scan-grid {
  animation: none !important;
  opacity: 0 !important;
}

@media (prefers-reduced-motion: reduce) {
  .pp-scan-beam {
    animation-duration: 3.8s;
  }

  .pp-scan-grid {
    animation-duration: 5s;
  }
}
`;

export function ScanOverlay({ active = true }: { active?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`pp-scan-overlay pointer-events-none absolute inset-0 z-[5] overflow-hidden${
        active ? "" : " is-inactive"
      }`}
    >
      <style dangerouslySetInnerHTML={{ __html: SCAN_STYLES }} />

      <div
        className="pp-scan-grid absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(color-mix(in srgb, var(--t-accent) 12%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--t-accent) 12%, transparent) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      <div
        className="pp-scan-beam absolute left-0 right-0 top-0"
        style={{ height: "22%" }}
      >
        <div
          className="absolute inset-x-[8%] top-1/2 h-[18px] -translate-y-1/2 rounded-full"
          style={{
            background:
              "linear-gradient(180deg, color-mix(in srgb, var(--t-accent) 0%, transparent) 0%, color-mix(in srgb, var(--t-accent) 10%, transparent) 32%, color-mix(in srgb, var(--t-accent-light) 18%, transparent) 50%, color-mix(in srgb, var(--t-accent) 10%, transparent) 68%, color-mix(in srgb, var(--t-accent) 0%, transparent) 100%)",
            boxShadow:
              "0 0 24px 8px color-mix(in srgb, var(--t-accent) 12%, transparent), 0 0 28px 6px color-mix(in srgb, var(--t-accent-light) 10%, transparent)",
          }}
        />

        <div
          className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2"
          style={{
            background:
              "linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--t-accent) 75%, transparent) 18%, var(--t-accent-light) 50%, color-mix(in srgb, var(--t-accent) 75%, transparent) 82%, transparent 100%)",
            boxShadow:
              "0 0 10px 2px color-mix(in srgb, var(--t-accent) 34%, transparent), 0 0 16px 3px color-mix(in srgb, var(--t-accent-light) 18%, transparent)",
          }}
        />

        <div
          className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2"
          style={{
            background:
              "linear-gradient(90deg, transparent 18%, rgba(255,255,255,0.9) 50%, transparent 82%)",
          }}
        />
      </div>

      <div
        className="absolute inset-0"
        style={{
          boxShadow: "inset 0 0 28px color-mix(in srgb, var(--t-accent) 16%, transparent)",
        }}
      />
    </div>
  );
}
