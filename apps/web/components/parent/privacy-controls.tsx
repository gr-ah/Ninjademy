"use client";

import { useTransition, useRef, useState } from "react";
import { pauseChild, resetSubjectProgress } from "@/app/(app)/parent/actions";
import type { Subject } from "@kol/types";
import { SUBJECTS, SUBJECT_CONFIG } from "@/lib/subject-config";

interface Props {
  childId: string;
  paused: boolean;
}

export function PrivacyControls({ childId, paused }: Props) {
  const [pausePending, startPauseTransition] = useTransition();
  const [resetPending, startResetTransition] = useTransition();
  const [pauseError, setPauseError] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pendingSubjectRef = useRef<Subject | null>(null);

  const togglePause = () => {
    setPauseError(null);
    startPauseTransition(async () => {
      try {
        await pauseChild(childId, !paused);
      } catch (e) {
        setPauseError(e instanceof Error ? e.message : "Failed to update status");
      }
    });
  };

  const openResetDialog = (subject: Subject) => {
    pendingSubjectRef.current = subject;
    dialogRef.current?.showModal();
  };

  const confirmReset = () => {
    const subject = pendingSubjectRef.current;
    if (!subject) return;
    dialogRef.current?.close();
    setResetError(null);
    startResetTransition(async () => {
      try {
        await resetSubjectProgress(childId, subject);
      } catch (e) {
        setResetError(e instanceof Error ? e.message : "Failed to reset progress");
      }
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Pause toggle */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-neutral-200">Account status</p>
            <p className="text-xs text-neutral-500">Paused accounts cannot start or resume sessions.</p>
          </div>
          <button
            onClick={togglePause}
            disabled={pausePending}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 ${
              paused
                ? "bg-red-400/10 border border-red-400 text-red-400 hover:bg-red-400/20"
                : "bg-brand-400/10 border border-brand-600 text-brand-400 hover:bg-brand-400/20"
            }`}
          >
            {pausePending ? "…" : paused ? "Paused" : "Active"}
          </button>
        </div>
        {pauseError && <p className="text-xs text-red-400">{pauseError}</p>}
      </div>

      {/* Subject resets */}
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-neutral-200 mb-2">Reset subject progress</p>
        <div className="flex flex-wrap gap-2">
          {SUBJECTS.map((subject) => (
            <button
              key={subject}
              onClick={() => openResetDialog(subject)}
              disabled={resetPending}
              className="px-2.5 py-1 rounded border border-neutral-700 text-xs text-neutral-400 hover:border-neutral-500 hover:text-neutral-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
            >
              Reset {SUBJECT_CONFIG[subject].label}
            </button>
          ))}
        </div>
        {resetError && <p className="text-xs text-red-400">{resetError}</p>}
      </div>

      {/* Confirmation dialog */}
      <dialog
        ref={dialogRef}
        className="rounded-md border border-neutral-700 bg-neutral-950 text-neutral-100 p-5 max-w-xs w-full backdrop:bg-black/60"
      >
        <p className="text-sm font-medium mb-1">Reset progress?</p>
        <p className="text-xs text-neutral-400 mb-4">
          This resets level, XP, and streak to zero for this subject. This cannot be undone.
        </p>
        <div className="flex gap-2 justify-end">
          <button
            onClick={() => dialogRef.current?.close()}
            className="px-3 py-1.5 rounded border border-neutral-700 text-xs text-neutral-400 hover:border-neutral-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Cancel
          </button>
          <button
            onClick={confirmReset}
            className="px-3 py-1.5 rounded bg-red-500 text-white text-xs font-medium hover:bg-red-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Reset
          </button>
        </div>
      </dialog>
    </div>
  );
}
