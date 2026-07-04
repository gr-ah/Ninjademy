"use client";

import { useTransition, useState } from "react";
import { updateReminderOptIn } from "@/app/(app)/parent/actions";

interface Props {
  currentOptIn: boolean;
}

export function ReminderOptInToggle({ currentOptIn }: Props) {
  const [isPending, startTransition] = useTransition();
  const [optIn, setOptIn] = useState(currentOptIn);
  const [error, setError] = useState<string | null>(null);

  function handleToggle() {
    const next = !optIn;
    setError(null);
    setOptIn(next);
    startTransition(async () => {
      const { error } = await updateReminderOptIn(next);
      if (error) {
        setError(error);
        setOptIn(!next);
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-sm font-medium text-fg-muted">Daily reminder</h2>
      <label className="flex items-center gap-3 text-sm cursor-pointer w-fit">
        <input
          type="checkbox"
          checked={optIn}
          onChange={handleToggle}
          disabled={isPending}
          className="h-4 w-4 rounded border-border-strong accent-brand-400"
        />
        Email me if my child hasn&apos;t practiced yet that day
      </label>
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
