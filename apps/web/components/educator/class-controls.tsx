"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { renameClass, deleteClass } from "@/app/(app)/educator/actions";

export function ClassControls({ classId, currentName }: { classId: string; currentName: string }) {
  const router = useRouter();
  const [name, setName] = useState(currentName);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleRename(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const { error } = await renameClass(classId, name.trim());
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
      <form onSubmit={handleRename} className="flex items-center gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={isPending}
          className="px-3 py-1.5 rounded-full bg-kid-surface-sunken border-none text-sm text-kid-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        />
        <button
          type="submit"
          disabled={isPending}
          className="text-xs text-brand-400 hover:text-brand-300 transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        >
          Save
        </button>
        <button
          type="button"
          onClick={() => {
            setEditing(false);
            setName(currentName);
          }}
          className="text-xs text-kid-text-tertiary hover:text-kid-text transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        >
          Cancel
        </button>
        {error && <span className="text-xs text-error">{error}</span>}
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
        Rename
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
