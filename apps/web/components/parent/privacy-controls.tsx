"use client";

import { useTransition, useRef } from "react";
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
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pendingSubjectRef = useRef<Subject | null>(null);

  const togglePause = () => {
    startPauseTransition(async () => {
      await pauseChild(childId, !paused);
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
    startResetTransition(async () => {
      await resetSubjectProgress(childId, subject);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Pause toggle */}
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

      {/* Subject resets */}
      <div>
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
            className="px-3 py-1.5 rounded border border-neutral-700 text-xs text-neutral-400 hover:border-neutral-500 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={confirmReset}
            className="px-3 py-1.5 rounded bg-red-500 text-white text-xs font-medium hover:bg-red-400 transition-colors"
          >
            Reset
          </button>
        </div>
      </dialog>
    </div>
  );
}
