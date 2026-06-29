"use client";

import { useTransition, useState } from "react";
import { updateParentName, updateParentEmail } from "@/app/(app)/parent/actions";

interface Props {
  currentName: string;
  currentEmail: string;
}

export function ParentSettingsForm({ currentName, currentEmail }: Props) {
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState(currentName);
  const [email, setEmail] = useState(currentEmail);
  const [nameError, setNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [nameSuccess, setNameSuccess] = useState(false);
  const [emailSuccess, setEmailSuccess] = useState(false);

  function handleName(e: React.FormEvent) {
    e.preventDefault();
    setNameError(null);
    setNameSuccess(false);
    startTransition(async () => {
      const { error } = await updateParentName(name.trim());
      if (error) setNameError(error);
      else setNameSuccess(true);
    });
  }

  function handleEmail(e: React.FormEvent) {
    e.preventDefault();
    setEmailError(null);
    setEmailSuccess(false);
    startTransition(async () => {
      const { error } = await updateParentEmail(email.trim());
      if (error) setEmailError(error);
      else setEmailSuccess(true);
    });
  }

  const inputClass =
    "bg-surface border border-border-strong rounded-md px-3 py-2 text-sm text-fg focus:outline-none focus:ring-2 focus:ring-brand-400 w-full";
  const primaryBtn =
    "self-start px-4 py-2 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors disabled:opacity-50";
  const secondaryBtn =
    "self-start px-4 py-2 rounded-md bg-surface-raised border border-border-strong text-fg text-sm font-medium hover:bg-border-strong transition-colors disabled:opacity-50";

  return (
    <div className="flex flex-col gap-8">
      {/* Name */}
      <form onSubmit={handleName} className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-fg-muted">Display name</h2>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          className={inputClass}
        />
        {nameError && <p className="text-xs text-red-400">{nameError}</p>}
        {nameSuccess && <p className="text-xs text-brand-400">Name updated.</p>}
        <button type="submit" disabled={isPending} className={primaryBtn}>
          Save
        </button>
      </form>

      {/* Email */}
      <form onSubmit={handleEmail} className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-fg-muted">Email address</h2>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className={inputClass}
        />
        <p className="text-xs text-fg-faint">
          A confirmation link will be sent to the new address.
        </p>
        {emailError && <p className="text-xs text-red-400">{emailError}</p>}
        {emailSuccess && (
          <p className="text-xs text-brand-400">
            Check your new email for a confirmation link.
          </p>
        )}
        <button type="submit" disabled={isPending} className={secondaryBtn}>
          Update email
        </button>
      </form>

    </div>
  );
}
