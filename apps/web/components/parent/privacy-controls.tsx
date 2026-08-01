"use client";

import { useTransition, useRef, useState } from "react";
import type { Subject } from "@ninjademy/types";
import { SUBJECTS, SUBJECT_CONFIG } from "@/lib/subject-config";

// Shared by the parent and educator dashboards — the 5 controls and their
// confirmation dialogs are identical between "child" and "student", only the
// underlying mutation (and its ownership check) differs, so those are
// injected as props rather than importing @/app/(app)/parent/actions
// directly. The parent dashboard passes pauseChild/etc.; the educator
// dashboard passes pauseStudent/etc.
interface Props {
  userId: string;
  paused: boolean;
  leaderboardOptOut: boolean;
  hintsDisabled: boolean;
  onTogglePause: (userId: string, paused: boolean) => Promise<void> | void;
  onToggleLeaderboardOptOut: (userId: string, optOut: boolean) => Promise<void> | void;
  onToggleHintsDisabled: (userId: string, disabled: boolean) => Promise<void> | void;
  onResetSubject: (userId: string, subject: Subject) => Promise<void> | void;
  onResetHistory: (userId: string) => Promise<void> | void;
}

export function PrivacyControls({
  userId,
  paused,
  leaderboardOptOut,
  hintsDisabled,
  onTogglePause,
  onToggleLeaderboardOptOut,
  onToggleHintsDisabled,
  onResetSubject,
  onResetHistory,
}: Props) {
  const [pausePending, startPauseTransition] = useTransition();
  const [resetPending, startResetTransition] = useTransition();
  const [historyPending, startHistoryTransition] = useTransition();
  const [leaderboardPending, startLeaderboardTransition] = useTransition();
  const [hintsPending, startHintsTransition] = useTransition();
  const [pauseError, setPauseError] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);
  const [hintsError, setHintsError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const historyDialogRef = useRef<HTMLDialogElement>(null);
  const pendingSubjectRef = useRef<Subject | null>(null);

  const togglePause = () => {
    setPauseError(null);
    startPauseTransition(async () => {
      try {
        await onTogglePause(userId, !paused);
      } catch (e) {
        setPauseError(e instanceof Error ? e.message : "Failed to update status");
      }
    });
  };

  const toggleLeaderboardOptOut = () => {
    setLeaderboardError(null);
    startLeaderboardTransition(async () => {
      try {
        await onToggleLeaderboardOptOut(userId, !leaderboardOptOut);
      } catch (e) {
        setLeaderboardError(e instanceof Error ? e.message : "Failed to update status");
      }
    });
  };

  const toggleHintsDisabled = () => {
    setHintsError(null);
    startHintsTransition(async () => {
      try {
        await onToggleHintsDisabled(userId, !hintsDisabled);
      } catch (e) {
        setHintsError(e instanceof Error ? e.message : "Failed to update status");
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
        await onResetSubject(userId, subject);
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
        await onResetHistory(userId);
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
            <p className="text-sm font-medium text-kid-text">Account status</p>
            <p className="text-xs text-kid-text-tertiary">Paused accounts cannot start or resume sessions.</p>
          </div>
          <button
            onClick={togglePause}
            disabled={pausePending}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 ${
              paused
                ? "bg-error/14 text-error hover:bg-error/20"
                : "bg-brand-400/14 text-brand-400 hover:bg-brand-400/20"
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
            <p className="text-sm font-medium text-kid-text">Leaderboard &amp; Hall of Fame</p>
            <p className="text-xs text-kid-text-tertiary">Hide this child from the public leaderboard and hall of fame.</p>
          </div>
          <button
            onClick={toggleLeaderboardOptOut}
            disabled={leaderboardPending}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 ${
              leaderboardOptOut
                ? "bg-error/14 text-error hover:bg-error/20"
                : "bg-brand-400/14 text-brand-400 hover:bg-brand-400/20"
            }`}
          >
            {leaderboardPending ? "…" : leaderboardOptOut ? "Hidden" : "Visible"}
          </button>
        </div>
        {leaderboardError && <p className="text-xs text-error">{leaderboardError}</p>}
      </div>

      {/* Hints toggle */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-kid-text">AI Hints</p>
            <p className="text-xs text-kid-text-tertiary">Let this child request an AI-generated hint during questions.</p>
          </div>
          <button
            onClick={toggleHintsDisabled}
            disabled={hintsPending}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 ${
              hintsDisabled
                ? "bg-error/14 text-error hover:bg-error/20"
                : "bg-brand-400/14 text-brand-400 hover:bg-brand-400/20"
            }`}
          >
            {hintsPending ? "…" : hintsDisabled ? "Disabled" : "Enabled"}
          </button>
        </div>
        {hintsError && <p className="text-xs text-error">{hintsError}</p>}
      </div>

      {/* Subject resets */}
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-kid-text mb-2">Reset subject progress</p>
        <div className="flex flex-wrap gap-2">
          {SUBJECTS.map((subject) => (
            <button
              key={subject}
              onClick={() => openResetDialog(subject)}
              disabled={resetPending}
              className="px-2.5 py-1 rounded-full bg-kid-surface-raised text-xs text-kid-text-tertiary hover:text-kid-text transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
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
            <p className="text-sm font-medium text-kid-text">Session history</p>
            <p className="text-xs text-kid-text-tertiary">Clears all recorded sessions and accuracy history.</p>
          </div>
          <button
            onClick={() => historyDialogRef.current?.showModal()}
            disabled={historyPending}
            className="px-3 py-1.5 rounded-full text-xs font-semibold text-error bg-error/14 hover:bg-error/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
          >
            {historyPending ? "…" : "Reset history"}
          </button>
        </div>
        {historyError && <p className="text-xs text-error">{historyError}</p>}
      </div>

      {/* Subject reset confirmation dialog */}
      <dialog
        ref={dialogRef}
        className="rounded-2xl bg-kid-surface-raised text-kid-text p-5 max-w-xs w-full backdrop:bg-black/60"
        style={{ border: "1px solid var(--kid-border-strong)" }}
      >
        <p className="text-sm font-medium mb-1">Reset progress?</p>
        <p className="text-xs text-kid-text-tertiary mb-4">
          This resets level, XP, and streak to zero for this subject. This cannot be undone.
        </p>
        <div className="flex gap-2 justify-end">
          <button
            onClick={() => dialogRef.current?.close()}
            className="px-3 py-1.5 rounded-full bg-kid-surface-sunken text-xs text-kid-text-tertiary hover:text-kid-text transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Cancel
          </button>
          <button
            onClick={confirmReset}
            className="px-3 py-1.5 rounded-full bg-error text-white text-xs font-medium hover:bg-error/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Reset
          </button>
        </div>
      </dialog>

      {/* Session history reset confirmation dialog */}
      <dialog
        ref={historyDialogRef}
        className="rounded-2xl bg-kid-surface-raised text-kid-text p-5 max-w-xs w-full backdrop:bg-black/60"
        style={{ border: "1px solid var(--kid-border-strong)" }}
      >
        <p className="text-sm font-medium mb-1">Reset session history?</p>
        <p className="text-xs text-kid-text-tertiary mb-4">
          This permanently deletes all recorded sessions and the weekly accuracy chart. Level and XP are
          unaffected. This cannot be undone.
        </p>
        <div className="flex gap-2 justify-end">
          <button
            onClick={() => historyDialogRef.current?.close()}
            className="px-3 py-1.5 rounded-full bg-kid-surface-sunken text-xs text-kid-text-tertiary hover:text-kid-text transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Cancel
          </button>
          <button
            onClick={confirmHistoryReset}
            className="px-3 py-1.5 rounded-full bg-error text-white text-xs font-medium hover:bg-error/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Reset
          </button>
        </div>
      </dialog>
    </div>
  );
}
