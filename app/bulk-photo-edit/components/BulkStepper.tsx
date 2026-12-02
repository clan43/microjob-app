"use client";
import { Check } from "lucide-react";
import { BulkT } from "./bulkPhotoI18n";

interface BulkStepperProps {
  photosCount: number;
  toolsReady: boolean;
  completedCount: number;
  isProcessing: boolean;
}

export default function BulkStepper({ photosCount, toolsReady, completedCount, isProcessing }: BulkStepperProps) {
  const step1Done = photosCount >= 2;
  const step2Done = toolsReady;
  const step3Done = completedCount > 0 && !isProcessing;
  const current = !step1Done ? 1 : !step2Done ? 2 : 3;

  const steps = [
    { n: 1, title: "Add photos", hint: "At least 2 photos", done: step1Done },
    { n: 2, title: "Outfit & size", hint: "Outfit is optional", done: step2Done },
    { n: 3, title: "Start & download", hint: "Get your results", done: step3Done },
  ];

  return (
    <ol className="flex min-w-0 items-center gap-1.5 sm:gap-2" aria-label="Steps">
      {steps.map((step, index) => {
        const active = !step.done && step.n === current;
        return (
          <li key={step.n} className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <div
              className={`flex min-w-0 items-center gap-2 rounded-xl border px-2.5 py-1.5 transition duration-200 ${
                step.done
                  ? "border-emerald-200 bg-emerald-50"
                  : active
                    ? "border-[color:var(--t-accent)]/50 bg-[color:var(--t-card)] shadow-sm ring-2 ring-[color:var(--t-accent)]/15"
                    : "border-[color:var(--t-line)] bg-[color:var(--t-card-2)]"
              }`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-extrabold ${
                  step.done
                    ? "bg-emerald-600 text-white"
                    : active
                      ? "bg-[color:var(--t-accent)] text-white"
                      : "bg-[color:var(--t-line)] text-[color:var(--t-ink-3)]"
                }`}
              >
                {step.done ? <Check size={13} strokeWidth={3} /> : step.n}
              </span>
              <span className="min-w-0 leading-tight">
                <span className={`block truncate text-[13.5px] font-bold ${step.done ? "text-emerald-800" : "text-[color:var(--t-ink)]"}`}>
                  <BulkT>{step.title}</BulkT>
                </span>
                <span className="hidden truncate text-[11.5px] font-medium text-[color:var(--t-ink-3)] 2xl:block">
                  <BulkT>{step.hint}</BulkT>
                </span>
              </span>
            </div>
            {index < steps.length - 1 && (
              <span aria-hidden="true" className={`hidden h-0.5 w-4 rounded-full sm:block ${step.done ? "bg-emerald-400" : "bg-[color:var(--t-line-2)]"}`} />
            )}
          </li>
        );
      })}
    </ol>
  );
}
