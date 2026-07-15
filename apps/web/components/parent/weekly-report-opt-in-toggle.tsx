"use client";

import { useTransition, useState } from "react";
import { updateWeeklyReportOptIn } from "@/app/(app)/parent/actions";

interface Props {
  currentOptIn: boolean;
}

export function WeeklyReportOptInToggle({ currentOptIn }: Props) {
  const [isPending, startTransition] = useTransition();
  const [optIn, setOptIn] = useState(currentOptIn);
  const [error, setError] = useState<string | null>(null);

  function handleToggle() {
    const next = !optIn;
    setError(null);
    setOptIn(next);
    startTransition(async () => {
      const { error } = await updateWeeklyReportOptIn(next);
      if (error) {
        setError(error);
        setOptIn(!next);
      }
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-kid-text">Weekly summary</p>
          <p className="text-xs text-kid-text-tertiary">A Sunday recap of sessions and accuracy for each child.</p>
        </div>
        <button
          onClick={handleToggle}
          disabled={isPending}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 ${
            optIn
              ? "bg-brand-400/14 text-brand-400 hover:bg-brand-400/20"
              : "bg-kid-surface-sunken text-kid-text-tertiary hover:text-kid-text"
          }`}
        >
          {isPending ? "…" : optIn ? "On" : "Off"}
        </button>
      </div>
      {error && <p className="text-xs text-error">{error}</p>}
    </div>
  );
}
