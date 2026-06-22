"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { updateChildName, updateChildPassword, removeChild } from "@/app/(app)/parent/actions";

interface Props {
  childId: string;
  currentName: string;
}

export function EditChildForm({ childId, currentName }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState(currentName);
  const [password, setPassword] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [nameSuccess, setNameSuccess] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  function handleName(e: React.FormEvent) {
    e.preventDefault();
    setNameError(null);
    setNameSuccess(false);
    startTransition(async () => {
      const { error } = await updateChildName(childId, name.trim());
      if (error) setNameError(error);
      else setNameSuccess(true);
    });
  }

  function handlePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(false);
    startTransition(async () => {
      const { error } = await updateChildPassword(childId, password);
      if (error) setPasswordError(error);
      else {
        setPasswordSuccess(true);
        setPassword("");
      }
    });
  }

  function handleRemove(hard: boolean) {
    setRemoveError(null);
    startTransition(async () => {
      const { error } = await removeChild(childId, hard);
      if (error) setRemoveError(error);
      else router.push("/parent/dashboard");
    });
  }

  const inputClass =
    "bg-neutral-900 border border-neutral-700 rounded-md px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:ring-2 focus:ring-brand-400 w-full";
  const primaryBtn =
    "self-start px-4 py-2 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors disabled:opacity-50";
  const secondaryBtn =
    "self-start px-4 py-2 rounded-md bg-neutral-800 border border-neutral-700 text-neutral-200 text-sm font-medium hover:bg-neutral-700 transition-colors disabled:opacity-50";

  return (
    <div className="flex flex-col gap-8">
      {/* Name */}
      <form onSubmit={handleName} className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-neutral-300">Display name</h2>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          className={inputClass}
        />
        {nameError && <p className="text-xs text-red-400">{nameError}</p>}
        {nameSuccess && <p className="text-xs text-brand-400">Name updated.</p>}
        <button type="submit" disabled={isPending} className={primaryBtn}>
          Save name
        </button>
      </form>

      {/* Password */}
      <form onSubmit={handlePassword} className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-neutral-300">New password</h2>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={8}
          placeholder="New password"
          className={inputClass}
        />
        {passwordError && <p className="text-xs text-red-400">{passwordError}</p>}
        {passwordSuccess && <p className="text-xs text-brand-400">Password updated.</p>}
        <button
          type="submit"
          disabled={isPending || password.length < 8}
          className={secondaryBtn}
        >
          Update password
        </button>
      </form>

      {/* Remove */}
      <div className="flex flex-col gap-3 border-t border-neutral-800 pt-6">
        <h2 className="text-sm font-medium text-red-400">Remove child</h2>
        <p className="text-xs text-neutral-500">
          Unlink removes them from your account but keeps their progress intact. Delete permanently removes their account.
        </p>
        {removeError && <p className="text-xs text-red-400">{removeError}</p>}
        {!confirmRemove ? (
          <button
            onClick={() => setConfirmRemove(true)}
            className="self-start px-4 py-2 rounded-md border border-red-400/40 text-red-400 text-sm hover:bg-red-400/10 transition-colors"
          >
            Remove child
          </button>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-xs text-neutral-400">Choose how to remove:</p>
            <div className="flex gap-2 flex-wrap">
              <button
                onClick={() => handleRemove(false)}
                disabled={isPending}
                className="px-4 py-2 rounded-md border border-neutral-700 text-neutral-300 text-sm hover:bg-neutral-800 transition-colors disabled:opacity-50"
              >
                Unlink
              </button>
              <button
                onClick={() => handleRemove(true)}
                disabled={isPending}
                className="px-4 py-2 rounded-md bg-red-500 text-white text-sm hover:bg-red-600 transition-colors disabled:opacity-50"
              >
                Delete account
              </button>
              <button
                onClick={() => setConfirmRemove(false)}
                className="px-4 py-2 rounded-md text-neutral-500 text-sm hover:text-neutral-300 transition-colors"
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
