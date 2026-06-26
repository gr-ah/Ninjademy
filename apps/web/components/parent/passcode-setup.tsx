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
    "bg-neutral-900 border border-neutral-700 rounded-md px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:ring-2 focus:ring-brand-400 w-full tracking-[0.5em] text-center";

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
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <p className="text-sm font-medium text-neutral-300">Parent passcode</p>
          <p className="text-xs text-neutral-500 mt-0.5">
            {hasPasscode ? "4-digit PIN is set." : "No passcode set — settings are open."}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            onClick={() => setMode(hasPasscode ? "change" : "set")}
            className="px-3 py-1.5 rounded-md bg-neutral-800 border border-neutral-700 text-neutral-200 text-xs font-medium hover:bg-neutral-700 transition-colors"
          >
            {hasPasscode ? "Change" : "Set passcode"}
          </button>
          {hasPasscode && (
            <button
              onClick={() => setMode("clear")}
              className="px-3 py-1.5 rounded-md bg-neutral-800 border border-neutral-700 text-red-400 text-xs font-medium hover:bg-neutral-700 transition-colors"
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
        <h2 className="text-sm font-medium text-neutral-300">Remove passcode</h2>
        <p className="text-xs text-neutral-500">
          Parent settings and child switching will no longer require a PIN.
        </p>
        {error && <p className="text-xs text-red-400">{error}</p>}
        {success && <p className="text-xs text-brand-400">{success}</p>}
        <div style={{ display: "flex", gap: 8 }}>
          <button type="submit" disabled={isPending}
            className="px-4 py-2 rounded-md bg-red-900 text-red-200 text-sm font-medium hover:bg-red-800 transition-colors disabled:opacity-50">
            Remove
          </button>
          <button type="button" onClick={reset}
            className="px-4 py-2 rounded-md bg-neutral-800 border border-neutral-700 text-neutral-400 text-sm hover:bg-neutral-700 transition-colors">
            Cancel
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleSet} className="flex flex-col gap-3">
      <h2 className="text-sm font-medium text-neutral-300">
        {mode === "change" ? "Change passcode" : "Set a passcode"}
      </h2>
      <p className="text-xs text-neutral-500">4 digits. Required to change settings or return to parent view.</p>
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
      {error && <p className="text-xs text-red-400">{error}</p>}
      {success && <p className="text-xs text-brand-400">{success}</p>}
      <div style={{ display: "flex", gap: 8 }}>
        <button type="submit" disabled={isPending || pin.length < 4 || confirm.length < 4}
          className="px-4 py-2 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors disabled:opacity-50">
          Save
        </button>
        <button type="button" onClick={reset}
          className="px-4 py-2 rounded-md bg-neutral-800 border border-neutral-700 text-neutral-400 text-sm hover:bg-neutral-700 transition-colors">
          Cancel
        </button>
      </div>
    </form>
  );
}
