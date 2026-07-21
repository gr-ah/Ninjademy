"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateClass, deleteClass, setClassLeaderboardEnabled } from "@/app/(app)/educator/actions";

interface Props {
  classId: string;
  currentName: string;
  currentFloor: string | null;
  currentBuilding: string | null;
  currentGrade: string | null;
  currentDivision: string | null;
  currentLeaderboardEnabled: boolean;
}

export function ClassControls({
  classId,
  currentName,
  currentFloor,
  currentBuilding,
  currentGrade,
  currentDivision,
  currentLeaderboardEnabled,
}: Props) {
  const router = useRouter();
  const [name, setName] = useState(currentName);
  const [floor, setFloor] = useState(currentFloor ?? "");
  const [building, setBuilding] = useState(currentBuilding ?? "");
  const [grade, setGrade] = useState(currentGrade ?? "");
  const [division, setDivision] = useState(currentDivision ?? "");
  const [leaderboardEnabled, setLeaderboardEnabled] = useState(currentLeaderboardEnabled);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [isToggling, startToggleTransition] = useTransition();

  function handleToggleLeaderboard() {
    setError(null);
    const next = !leaderboardEnabled;
    startToggleTransition(async () => {
      const { error } = await setClassLeaderboardEnabled(classId, next);
      if (error) setError(error);
      else setLeaderboardEnabled(next);
    });
  }

  const inputClass =
    "px-3 py-1.5 rounded-full bg-kid-surface-sunken border-none text-sm text-kid-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400";

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const { error } = await updateClass(
        classId,
        name.trim(),
        floor.trim() || null,
        building.trim() || null,
        grade.trim() || null,
        division.trim() || null
      );
      if (error) setError(error);
      else setEditing(false);
    });
  }

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      const { error } = await deleteClass(classId);
      if (error) setError(error);
      else router.push("/educator/dashboard");
    });
  }

  if (editing) {
    return (
      <form onSubmit={handleSave} className="flex flex-col gap-2 items-start">
        <div className="flex items-center gap-2 flex-wrap">
          <input
            aria-label="Class name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={isPending}
            className={inputClass}
          />
          <input
            aria-label="Building"
            value={building}
            onChange={(e) => setBuilding(e.target.value)}
            disabled={isPending}
            placeholder="Building (optional)"
            className={inputClass}
          />
          <input
            aria-label="Floor"
            value={floor}
            onChange={(e) => setFloor(e.target.value)}
            disabled={isPending}
            placeholder="Floor (optional)"
            className={inputClass}
          />
          <input
            aria-label="Grade"
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            disabled={isPending}
            placeholder="Grade (optional)"
            className={inputClass}
          />
          <input
            aria-label="Division"
            value={division}
            onChange={(e) => setDivision(e.target.value)}
            disabled={isPending}
            placeholder="Division (optional)"
            className={inputClass}
          />
        </div>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={isPending}
            className="text-xs text-brand-400 hover:text-brand-300 transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            {isPending ? "Saving…" : "Save"}
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              setName(currentName);
              setFloor(currentFloor ?? "");
              setBuilding(currentBuilding ?? "");
              setGrade(currentGrade ?? "");
              setDivision(currentDivision ?? "");
            }}
            className="text-xs text-kid-text-tertiary hover:text-kid-text transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Cancel
          </button>
          {error && <span className="text-xs text-error">{error}</span>}
        </div>
      </form>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="text-xs text-kid-text-tertiary hover:text-kid-text transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
      >
        Edit
      </button>
      <button
        type="button"
        onClick={handleToggleLeaderboard}
        disabled={isToggling}
        className="text-xs text-kid-text-tertiary hover:text-kid-text transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
      >
        {isToggling ? "…" : leaderboardEnabled ? "Leaderboard: On" : "Leaderboard: Off"}
      </button>
      {!confirmDelete ? (
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="text-xs text-error hover:text-error/80 transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        >
          Delete class
        </button>
      ) : (
        <span className="flex items-center gap-2">
          <span className="text-xs text-kid-text-tertiary">Delete this class?</span>
          <button
            type="button"
            onClick={handleDelete}
            disabled={isPending}
            className="text-xs text-error font-semibold rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Confirm
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(false)}
            className="text-xs text-kid-text-tertiary rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Cancel
          </button>
        </span>
      )}
      {error && <span className="text-xs text-error">{error}</span>}
    </div>
  );
}
