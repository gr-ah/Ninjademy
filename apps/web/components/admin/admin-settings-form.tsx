"use client";

import { useTransition, useState } from "react";
import { updateAdminEmail, updateAdminPassword } from "@/app/(app)/admin/actions";

interface Props {
  currentEmail: string;
}

export function AdminSettingsForm({ currentEmail }: Props) {
  const [isPending, startTransition] = useTransition();

  const [email, setEmail] = useState(currentEmail);
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [emailSuccess, setEmailSuccess] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  function handleEmail(e: React.FormEvent) {
    e.preventDefault();
    setEmailError(null);
    setEmailSuccess(false);
    startTransition(async () => {
      const { error } = await updateAdminEmail(email.trim());
      if (error) setEmailError(error);
      else setEmailSuccess(true);
    });
  }

  function handlePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(false);
    if (password.length < 8) {
      setPasswordError("Password must be at least 8 characters.");
      return;
    }
    startTransition(async () => {
      const { error } = await updateAdminPassword(password);
      if (error) setPasswordError(error);
      else {
        setPasswordSuccess(true);
        setPassword("");
      }
    });
  }

  const inputClass =
    "bg-kid-surface-sunken border-none rounded-full px-4 py-2.5 text-sm text-kid-text placeholder:text-kid-text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 w-full";
  const primaryBtn =
    "self-start px-5 py-2.5 rounded-full bg-brand-400 text-neutral-950 text-sm font-bold hover:bg-brand-300 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400";
  const secondaryBtn =
    "self-start px-5 py-2.5 rounded-full bg-kid-surface-sunken text-kid-text text-sm font-bold hover:bg-kid-surface-sunken/70 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400";

  return (
    <div className="flex flex-col gap-8">
      {/* Email */}
      <form onSubmit={handleEmail} className="flex flex-col gap-3">
        <h2 className="text-xs uppercase tracking-wide text-kid-text-tertiary">Email address</h2>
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

      {/* Password */}
      <form onSubmit={handlePassword} className="flex flex-col gap-3">
        <h2 className="text-xs uppercase tracking-wide text-kid-text-tertiary">Password</h2>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="New password"
          required
          className={inputClass}
        />
        {passwordError && <p className="text-xs text-error">{passwordError}</p>}
        {passwordSuccess && <p className="text-xs text-brand-400">Password updated.</p>}
        <button type="submit" disabled={isPending} className={primaryBtn}>
          Update password
        </button>
      </form>
    </div>
  );
}
