"use client";

import { useTransition } from "react";
import { switchToChild } from "@/app/(app)/parent/actions";

interface Props {
  childId: string;
  childName: string;
}

export function SwitchToChildButton({ childId, childName }: Props) {
  const [isPending, startTransition] = useTransition();

  return (
    <button
      disabled={isPending}
      onClick={() => startTransition(() => switchToChild(childId))}
      className="text-xs text-brand-400 hover:text-brand-300 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-sm"
    >
      {isPending ? "Switching…" : `▶ Play as ${childName}`}
    </button>
  );
}
