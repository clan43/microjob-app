// app/games/carrom/page.tsx
"use client";

import DashboardNavbar from "../../dashboard/_components/DashboardNavbar";
import CarromGame from "./CarromGame";

/** Carrom lobby and local practice, plus accepted player-versus-player online matches. */
export default function CarromPage() {
  return (
    <div className="page-font min-h-screen bg-[color:var(--t-bg)] font-sans text-[color:var(--t-ink)]">
      <DashboardNavbar scaleWithZoom />

      <main className="page-font page-zoom mx-auto w-full max-w-[1800px] p-2">
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
          .page-font.page-font, .page-font.page-font *:not(.font-mono):not(svg):not(svg *) {
            font-family: "Plus Jakarta Sans", "Hind Siliguri", "Noto Sans Bengali", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
            -webkit-font-smoothing: antialiased;
            text-rendering: optimizeLegibility;
          }
        `}</style>

        <CarromGame />
      </main>
    </div>
  );
}
