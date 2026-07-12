"use client";

import { useState, useTransition } from "react";
import { setParentPasscode, clearParentPasscode } from "@/app/(app)/parent/actions";

interface Props {
  hasPasscode: boolean;
}

export function PasscodeSetup({ hasPasscode }: Props) {
  const [mode, setMode] = useState<"idle" | "set" | "change" | "clear">("idle");
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const inputClass =
    "bg-kid-surface-sunken border-none rounded-full px-4 py-2.5 text-sm text-kid-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 w-full tracking-[0.5em] text-center";

  function reset() {
    setPin("");
    setConfirm("");
    setError(null);
    setSuccess(null);
    setMode("idle");
  }

  function handleSet(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^\d{4}$/.test(pin)) return setError("Must be exactly 4 digits");
    if (pin !== confirm) return setError("Pins don't match");
    startTransition(async () => {
      const { error: err } = await setParentPasscode(pin);
      if (err) setError(err);
      else { setSuccess("Passcode saved."); setTimeout(reset, 1500); }
    });
  }

  function handleClear(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const { error: err } = await clearParentPasscode();
      if (err) setError(err);
      else { setSuccess("Passcode removed."); setTimeout(reset, 1500); }
    });
  }

  if (mode === "idle") {
    return (
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-kid-text">Parent passcode</p>
          <p className="text-xs text-kid-text-tertiary mt-0.5">
            {hasPasscode ? "4-digit PIN is set." : "No passcode set — settings are open."}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setMode(hasPasscode ? "change" : "set")}
            className="px-3 py-1.5 rounded-full bg-kid-surface-sunken text-kid-text text-xs font-semibold hover:bg-kid-surface-sunken/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            {hasPasscode ? "Change" : "Set passcode"}
          </button>
          {hasPasscode && (
            <button
              onClick={() => setMode("clear")}
              className="px-3 py-1.5 rounded-full text-error bg-error/14 hover:bg-error/20 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            >
              Remove
            </button>
          )}
        </div>
      </div>
    );
  }

  if (mode === "clear") {
    return (
      <form onSubmit={handleClear} className="flex flex-col gap-3">
        <h3 className="text-sm font-medium text-kid-text">Remove passcode</h3>
        <p className="text-xs text-kid-text-tertiary">
          Parent settings and child switching will no longer require a PIN.
        </p>
        {error && <p className="text-xs text-error">{error}</p>}
        {success && <p className="text-xs text-brand-400">{success}</p>}
        <div className="flex gap-2">
          <button type="submit" disabled={isPending}
            className="px-4 py-2 rounded-full bg-error text-white text-sm font-bold hover:bg-error/80 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
            Remove
          </button>
          <button type="button" onClick={reset}
            className="px-4 py-2 rounded-full bg-kid-surface-sunken text-kid-text-tertiary hover:text-kid-text text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
            Cancel
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleSet} className="flex flex-col gap-3">
      <h3 className="text-sm font-medium text-kid-text">
        {mode === "change" ? "Change passcode" : "Set a passcode"}
      </h3>
      <p className="text-xs text-kid-text-tertiary">4 digits. Required to change settings or return to parent view.</p>
      <input
        type="password"
        inputMode="numeric"
        maxLength={4}
        placeholder="——  ——  ——  ——"
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
        required
        className={inputClass}
      />
      <input
        type="password"
        inputMode="numeric"
        maxLength={4}
        placeholder="Confirm PIN"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value.replace(/\D/g, "").slice(0, 4))}
        required
        className={inputClass}
      />
      {error && <p className="text-xs text-error">{error}</p>}
      {success && <p className="text-xs text-brand-400">{success}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={isPending || pin.length < 4 || confirm.length < 4}
          className="px-4 py-2 rounded-full bg-brand-400 text-neutral-950 text-sm font-bold hover:bg-brand-300 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
          Save
        </button>
        <button type="button" onClick={reset}
          className="px-4 py-2 rounded-full bg-kid-surface-sunken text-kid-text-tertiary hover:text-kid-text text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
          Cancel
        </button>
      </div>
    </form>
  );
}
