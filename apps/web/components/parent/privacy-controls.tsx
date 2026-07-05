"use client";

import { useTransition, useRef, useState } from "react";
import { pauseChild, resetSubjectProgress, resetSessionHistory, updateChildLeaderboardOptOut } from "@/app/(app)/parent/actions";
import type { Subject } from "@ninjademy/types";
import { SUBJECTS, SUBJECT_CONFIG } from "@/lib/subject-config";

interface Props {
  childId: string;
  paused: boolean;
  leaderboardOptOut: boolean;
}

export function PrivacyControls({ childId, paused, leaderboardOptOut }: Props) {
  const [pausePending, startPauseTransition] = useTransition();
  const [resetPending, startResetTransition] = useTransition();
  const [historyPending, startHistoryTransition] = useTransition();
  const [leaderboardPending, startLeaderboardTransition] = useTransition();
  const [pauseError, setPauseError] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const historyDialogRef = useRef<HTMLDialogElement>(null);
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

  const toggleLeaderboardOptOut = () => {
    setLeaderboardError(null);
    startLeaderboardTransition(async () => {
      try {
        await updateChildLeaderboardOptOut(childId, !leaderboardOptOut);
      } catch (e) {
        setLeaderboardError(e instanceof Error ? e.message : "Failed to update status");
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

  const confirmHistoryReset = () => {
    historyDialogRef.current?.close();
    setHistoryError(null);
    startHistoryTransition(async () => {
      try {
        await resetSessionHistory(childId);
      } catch (e) {
        setHistoryError(e instanceof Error ? e.message : "Failed to reset history");
      }
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Pause toggle */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-fg">Account status</p>
            <p className="text-xs text-fg-faint">Paused accounts cannot start or resume sessions.</p>
          </div>
          <button
            onClick={togglePause}
            disabled={pausePending}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 ${
              paused
                ? "bg-error/10 border border-error text-error hover:bg-error/20"
                : "bg-brand-400/10 border border-brand-600 text-brand-400 hover:bg-brand-400/20"
            }`}
          >
            {pausePending ? "…" : paused ? "Paused" : "Active"}
          </button>
        </div>
        {pauseError && <p className="text-xs text-error">{pauseError}</p>}
      </div>

      {/* Leaderboard opt-out */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-fg">Leaderboard &amp; Hall of Fame</p>
            <p className="text-xs text-fg-faint">Hide this child from the public leaderboard and hall of fame.</p>
          </div>
          <button
            onClick={toggleLeaderboardOptOut}
            disabled={leaderboardPending}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 ${
              leaderboardOptOut
                ? "bg-error/10 border border-error text-error hover:bg-error/20"
                : "bg-brand-400/10 border border-brand-600 text-brand-400 hover:bg-brand-400/20"
            }`}
          >
            {leaderboardPending ? "…" : leaderboardOptOut ? "Hidden" : "Visible"}
          </button>
        </div>
        {leaderboardError && <p className="text-xs text-error">{leaderboardError}</p>}
      </div>

      {/* Subject resets */}
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-fg mb-2">Reset subject progress</p>
        <div className="flex flex-wrap gap-2">
          {SUBJECTS.map((subject) => (
            <button
              key={subject}
              onClick={() => openResetDialog(subject)}
              disabled={resetPending}
              className="px-2.5 py-1 rounded border border-border-strong text-xs text-fg-muted hover:border-fg-faint hover:text-fg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
            >
              Reset {SUBJECT_CONFIG[subject].label}
            </button>
          ))}
        </div>
        {resetError && <p className="text-xs text-error">{resetError}</p>}
      </div>

      {/* Session history reset */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-fg">Session history</p>
            <p className="text-xs text-fg-faint">Clears all recorded sessions and accuracy history.</p>
          </div>
          <button
            onClick={() => historyDialogRef.current?.showModal()}
            disabled={historyPending}
            className="px-3 py-1.5 rounded-md text-xs font-medium border border-error text-error bg-error/10 hover:bg-error/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
          >
            {historyPending ? "…" : "Reset history"}
          </button>
        </div>
        {historyError && <p className="text-xs text-error">{historyError}</p>}
      </div>

      {/* Subject reset confirmation dialog */}
      <dialog
        ref={dialogRef}
        className="rounded-md border border-border-strong bg-bg text-fg p-5 max-w-xs w-full backdrop:bg-black/60"
      >
        <p className="text-sm font-medium mb-1">Reset progress?</p>
        <p className="text-xs text-fg-muted mb-4">
          This resets level, XP, and streak to zero for this subject. This cannot be undone.
        </p>
        <div className="flex gap-2 justify-end">
          <button
            onClick={() => dialogRef.current?.close()}
            className="px-3 py-1.5 rounded border border-border-strong text-xs text-fg-muted hover:border-fg-faint transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Cancel
          </button>
          <button
            onClick={confirmReset}
            className="px-3 py-1.5 rounded bg-error text-white text-xs font-medium hover:bg-error/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Reset
          </button>
        </div>
      </dialog>

      {/* Session history reset confirmation dialog */}
      <dialog
        ref={historyDialogRef}
        className="rounded-md border border-border-strong bg-bg text-fg p-5 max-w-xs w-full backdrop:bg-black/60"
      >
        <p className="text-sm font-medium mb-1">Reset session history?</p>
        <p className="text-xs text-fg-muted mb-4">
          This permanently deletes all recorded sessions and the weekly accuracy chart. Level and XP are
          unaffected. This cannot be undone.
        </p>
        <div className="flex gap-2 justify-end">
          <button
            onClick={() => historyDialogRef.current?.close()}
            className="px-3 py-1.5 rounded border border-border-strong text-xs text-fg-muted hover:border-fg-faint transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Cancel
          </button>
          <button
            onClick={confirmHistoryReset}
            className="px-3 py-1.5 rounded bg-error text-white text-xs font-medium hover:bg-error/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Reset
          </button>
        </div>
      </dialog>
    </div>
  );
}
