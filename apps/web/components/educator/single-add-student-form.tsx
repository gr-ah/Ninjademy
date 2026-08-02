"use client";

import { useState } from "react";
import type { Subject } from "@ninjademy/types";
import { createStudentAccount } from "@/app/(app)/educator/actions";
import { CopyField } from "@/components/parent/copy-field";
import { SUBJECTS } from "@/lib/subject-config";
import { levelForBeltIndex } from "@/lib/belts";
import { BeltPickerGroup } from "@/components/belt-picker";

const inputClass =
  "px-4 py-2.5 rounded-full bg-kid-surface-sunken border-none text-sm text-kid-text placeholder:text-kid-text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50";

const DEFAULT_BELT_INDICES: Record<Subject, number> = {
  math: 0,
  reading: 0,
  science: 0,
  writing: 0,
  coding: 0,
};

export function SingleAddStudentForm({ classId }: { classId: string }) {
  const [name, setName] = useState("");
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [beltIndices, setBeltIndices] = useState<Record<Subject, number>>(DEFAULT_BELT_INDICES);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState<{ username: string; temporaryPassword: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const startingLevels = Object.fromEntries(
      SUBJECTS.map((s) => [s, levelForBeltIndex(beltIndices[s])])
    ) as Record<Subject, number>;
    const result = await createStudentAccount(
      classId,
      name.trim(),
      recoveryEmail.trim() || undefined,
      startingLevels
    );
    setLoading(false);
    if (result.error || !result.username || !result.temporaryPassword) {
      setError(result.error ?? "Failed to create account");
      return;
    }
    setCreated({ username: result.username, temporaryPassword: result.temporaryPassword });
    setName("");
    setRecoveryEmail("");
    setBeltIndices(DEFAULT_BELT_INDICES);
  };

  if (created) {
    return (
      <div className="flex flex-col gap-3 max-w-sm">
        <p className="text-sm text-brand-400">Student account created.</p>
        <CopyField label="Username" value={created.username} />
        <CopyField
          label="Temporary password"
          value={created.temporaryPassword}
          hint="Share this with the student — it won't be shown again."
        />
        <button
          type="button"
          onClick={() => setCreated(null)}
          className="px-4 py-2 rounded-full bg-kid-surface-sunken text-xs text-kid-text-tertiary hover:text-kid-text transition-colors w-fit focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        >
          Add another student
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 max-w-sm">
      <div className="flex flex-col gap-1">
        <label htmlFor="student-name" className="text-xs text-kid-text-tertiary">Name</label>
        <input
          id="student-name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={loading}
          placeholder="Ava Chen"
          className={inputClass}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="student-recovery-email" className="text-xs text-kid-text-tertiary">
          Recovery email (optional)
        </label>
        <input
          id="student-recovery-email"
          type="email"
          value={recoveryEmail}
          onChange={(e) => setRecoveryEmail(e.target.value)}
          disabled={loading}
          placeholder="student@example.com"
          className={inputClass}
        />
        <span className="text-[11px] text-kid-text-tertiary">
          A username and temporary password are generated automatically.
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-xs text-kid-text-tertiary">Starting belts (optional)</span>
        <BeltPickerGroup
          beltIndices={beltIndices}
          onChange={(subject, i) => setBeltIndices((prev) => ({ ...prev, [subject]: i }))}
          disabled={loading}
        />
      </div>
      {error && <p className="text-xs text-error">{error}</p>}
      <button
        type="submit"
        disabled={loading}
        className="px-5 py-2.5 rounded-full bg-brand-400 text-neutral-950 text-sm font-bold hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? "Creating…" : "Create account"}
      </button>
    </form>
  );
}
