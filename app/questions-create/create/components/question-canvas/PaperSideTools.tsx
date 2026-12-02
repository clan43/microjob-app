"use client";

import { T } from "../../i18n";
import type { QuestionManager } from "../../hooks/useQuestionManager";
import { GripVertical, Move, SquareDashedMousePointer } from "lucide-react";

/**
 * Screen-only paper tools that used to sit above the paper preview.
 * They now live in the right column so the paper stays centered on its own.
 * Behaviour is unchanged; the same manager state/handlers are used.
 */
export default function PaperSideTools({ manager }: { manager: QuestionManager }) {
  const {
    pageSize,
    selectedQuestions,
    jointLayoutMode,
    regionSelectMode,
    setRegionSelectMode,
    overflowJointPages,
    handleAutoBalanceJoint,
    addJointPage,
    removeLastJointPage,
    jointPageCount,
  } = manager;

  return (
    <div className="screen-only page-font flex min-w-0 flex-col gap-3">
      <section className="rounded-xl border border-[color:var(--k-E7DCC7)] bg-[color:var(--k-FCF8EF)] p-3.5 shadow-sm">
        <div className="flex items-start gap-2.5">
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
              regionSelectMode ? "bg-[color:var(--k-FCE9E6)] text-[color:var(--t-accent)]" : "bg-[color:var(--k-F1E9DA)] text-[color:var(--t-ink-3)]"
            }`}
          >
            <SquareDashedMousePointer size={16} />
          </span>
          <p className="min-w-0 flex-1 text-[12px] font-semibold leading-5 text-[color:var(--t-ink)]">
            {regionSelectMode ? (
              <T>{"Drag anywhere on the paper to mark a custom text region"}</T>
            ) : (
              <T>{"Add a custom text area to your question paper (optional)"}</T>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setRegionSelectMode(!regionSelectMode)}
          className={`mt-3 w-full rounded-lg border px-3 py-2 text-[12px] font-bold transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/30 active:scale-[0.98] ${
            regionSelectMode
              ? "border-[color:var(--k-D42020)] bg-[color:var(--k-FFF1EF)] text-[color:var(--t-accent-dark)]"
              : "border-[color:var(--k-E7DCC7)] bg-white text-[color:var(--k-51442F)] hover:bg-[color:var(--k-F8F0E1)]"
          }`}
        >
          {regionSelectMode ? <T>{"Cancel area"}</T> : <T>{"Select area"}</T>}
        </button>

        {selectedQuestions.length ? (
          <div className="mt-3 flex items-start gap-2 border-t border-[color:var(--k-E9DFCE)] pt-3 text-[11px] font-medium leading-4 text-[color:var(--t-ink-3)]">
            <GripVertical size={14} className="mt-0.5 shrink-0" />
            <span className="min-w-0">
              {regionSelectMode ? (
                <T>{"Drag across any page area to create a custom inline text box"}</T>
              ) : (
                <T>{"Drag questions to reorder them within a section or move them between pages"}</T>
              )}
            </span>
          </div>
        ) : null}
      </section>

      {pageSize === "Joint" ? (
        <section className="rounded-xl border border-[color:var(--k-E7DCC7)] bg-[color:var(--k-FCF8EF)] p-3.5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Move size={16} className="text-[color:var(--t-accent)]" />
            <span className="text-[13px] font-semibold text-[color:var(--t-ink)]">
              {jointLayoutMode === "manual" ? (
                <T>{"Manual page distribution"}</T>
              ) : (
                <T>{"Auto-balanced distribution"}</T>
              )}
            </span>
            {overflowJointPages.length ? (
              <span className="rounded-full bg-red-50 px-2 py-0.5 text-[12px] font-bold text-red-500">
                <T>{"Overflow:"}</T>
                <T>{" "}</T>
                {overflowJointPages.map((page) => page + 1).join(", ")}
              </span>
            ) : null}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleAutoBalanceJoint}
              className="rounded-lg border border-[color:var(--t-line)] bg-[color:var(--t-card)] px-3 py-1.5 text-[13px] font-bold text-[color:var(--t-ink)] transition duration-150 hover:border-[color:var(--t-accent)] hover:text-[color:var(--t-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 active:scale-[0.98]"
            >
              <T>{"Auto balance"}</T>
            </button>
            <button
              type="button"
              onClick={addJointPage}
              className="rounded-lg border border-[color:var(--t-line)] bg-[color:var(--t-card)] px-3 py-1.5 text-[13px] font-bold text-[color:var(--t-ink)] transition duration-150 hover:bg-[color:var(--t-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 active:scale-[0.98]"
            >
              <T>{"+ Page"}</T>
            </button>
            <button
              type="button"
              onClick={removeLastJointPage}
              disabled={jointPageCount <= 2}
              className="rounded-lg border border-[color:var(--t-line)] bg-[color:var(--t-card)] px-3 py-1.5 text-[13px] font-bold text-[color:var(--t-ink)] transition duration-150 hover:bg-[color:var(--t-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-accent)]/40 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
            >
              <T>{"\u2212 Page"}</T>
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
