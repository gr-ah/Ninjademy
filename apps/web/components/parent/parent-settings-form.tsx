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
    "bg-kid-surface-sunken border-none rounded-full px-4 py-2.5 text-sm text-kid-text placeholder:text-kid-text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 w-full";
  const primaryBtn =
    "self-start px-5 py-2.5 rounded-full bg-brand-400 text-neutral-950 text-sm font-bold hover:bg-brand-300 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400";
  const secondaryBtn =
    "self-start px-5 py-2.5 rounded-full bg-kid-surface-sunken text-kid-text text-sm font-bold hover:bg-kid-surface-sunken/70 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400";

  return (
    <div className="flex flex-col gap-6">
      {/* Name */}
      <form onSubmit={handleName} className="flex flex-col gap-3">
        <h3 className="text-sm font-medium text-kid-text">Display name</h3>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          className={inputClass}
        />
        {nameError && <p className="text-xs text-error">{nameError}</p>}
        {nameSuccess && <p className="text-xs text-brand-400">Name updated.</p>}
        <button type="submit" disabled={isPending} className={primaryBtn}>
          Save
        </button>
      </form>

      {/* Email */}
      <form onSubmit={handleEmail} className="flex flex-col gap-3">
        <h3 className="text-sm font-medium text-kid-text">Email address</h3>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className={inputClass}
        />
        <p className="text-xs text-kid-text-tertiary">
          A confirmation link will be sent to the new address.
        </p>
        {emailError && <p className="text-xs text-error">{emailError}</p>}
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
