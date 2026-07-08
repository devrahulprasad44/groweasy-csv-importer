"use client";

import { Check } from "lucide-react";

const STEPS = ["Upload", "Preview", "Confirm", "Results"];

export default function StepIndicator({ current }: { current: number }) {
  return (
    <ol className="flex w-full items-center">
      {STEPS.map((label, idx) => {
        const stepNum = idx + 1;
        const isDone = stepNum < current;
        const isActive = stepNum === current;
        return (
          <li key={label} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1.5">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-semibold transition-colors ${
                  isDone
                    ? "border-brand-500 bg-brand-500 text-white"
                    : isActive
                    ? "border-brand-500 text-brand-600 dark:text-brand-400"
                    : "border-neutral-300 text-neutral-400 dark:border-neutral-700 dark:text-neutral-600"
                }`}
              >
                {isDone ? <Check size={16} /> : stepNum}
              </div>
              <span
                className={`text-xs font-medium ${
                  isActive
                    ? "text-neutral-900 dark:text-neutral-100"
                    : "text-neutral-400 dark:text-neutral-600"
                }`}
              >
                {label}
              </span>
            </div>
            {stepNum !== STEPS.length && (
              <div
                className={`mx-2 mb-5 h-0.5 flex-1 rounded transition-colors ${
                  isDone ? "bg-brand-500" : "bg-neutral-200 dark:bg-neutral-800"
                }`}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
