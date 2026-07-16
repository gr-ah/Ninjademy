"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { updateStudentName, resetStudentPassword, removeStudentFromClass, deleteStudentAccount } from "@/app/(app)/educator/actions";
import { CopyField } from "@/components/parent/copy-field";

interface Props {
  classId: string;
  studentId: string;
  currentName: string;
}

export function EditStudentForm({ classId, studentId, currentName }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState(currentName);
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameSuccess, setNameSuccess] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  function handleName(e: React.FormEvent) {
    e.preventDefault();
    setNameError(null);
    setNameSuccess(false);
    startTransition(async () => {
      const { error } = await updateStudentName(studentId, name.trim());
      if (error) setNameError(error);
      else setNameSuccess(true);
    });
  }

  function handleResetPassword() {
    setPasswordError(null);
    setNewPassword(null);
    startTransition(async () => {
      const { error, temporaryPassword } = await resetStudentPassword(studentId);
      if (error || !temporaryPassword) setPasswordError(error ?? "Failed to reset password");
      else setNewPassword(temporaryPassword);
    });
  }

  function handleRemove(hard: boolean) {
    setRemoveError(null);
    startTransition(async () => {
      const { error } = hard
        ? await deleteStudentAccount(studentId)
        : await removeStudentFromClass(classId, studentId);
      if (error) setRemoveError(error);
      else router.push(`/educator/classes/${classId}`);
    });
  }

  const inputClass =
    "bg-surface border border-border-strong rounded-md px-3 py-2 text-sm text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 w-full";
  const primaryBtn =
    "self-start px-4 py-2 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400";
  const secondaryBtn =
    "self-start px-4 py-2 rounded-md bg-surface-raised border border-border-strong text-fg text-sm font-medium hover:bg-border-strong transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400";

  return (
    <div className="flex flex-col gap-8">
      {/* Name */}
      <form onSubmit={handleName} className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-fg-muted">Display name</h2>
        <input value={name} onChange={(e) => setName(e.target.value)} required className={inputClass} />
        {nameError && <p className="text-xs text-error">{nameError}</p>}
        {nameSuccess && <p className="text-xs text-brand-400">Name updated.</p>}
        <button type="submit" disabled={isPending} className={primaryBtn}>
          Save name
        </button>
      </form>

      {/* Password */}
      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-fg-muted">Password</h2>
        <p className="text-xs text-fg-faint">
          Students have no self-serve password reset — generate a new temporary password to hand off.
        </p>
        {passwordError && <p className="text-xs text-error">{passwordError}</p>}
        {newPassword && (
          <CopyField
            label="New temporary password"
            value={newPassword}
            hint="Share this with the student — it won't be shown again."
          />
        )}
        <button type="button" onClick={handleResetPassword} disabled={isPending} className={secondaryBtn}>
          Generate new password
        </button>
      </div>

      {/* Remove */}
      <div className="flex flex-col gap-3 border-t border-border pt-6">
        <h2 className="text-sm font-medium text-error">Remove student</h2>
        <p className="text-xs text-fg-faint">
          Removing from class only unlinks them from this roster and keeps their progress intact. Delete
          permanently removes their account.
        </p>
        {removeError && <p className="text-xs text-error">{removeError}</p>}
        {!confirmRemove ? (
          <button
            onClick={() => setConfirmRemove(true)}
            className="self-start px-4 py-2 rounded-md border border-error/40 text-error text-sm hover:bg-error/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Remove student
          </button>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-xs text-fg-muted">Choose how to remove:</p>
            <div className="flex gap-2 flex-wrap">
              <button
                onClick={() => handleRemove(false)}
                disabled={isPending}
                className="px-4 py-2 rounded-md border border-border-strong text-fg-muted text-sm hover:bg-surface-raised transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              >
                Remove from class
              </button>
              <button
                onClick={() => handleRemove(true)}
                disabled={isPending}
                className="px-4 py-2 rounded-md bg-error text-white text-sm hover:bg-error/90 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              >
                Delete account
              </button>
              <button
                onClick={() => setConfirmRemove(false)}
                className="px-4 py-2 rounded-md text-fg-faint text-sm hover:text-fg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
