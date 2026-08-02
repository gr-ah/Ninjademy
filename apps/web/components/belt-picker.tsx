"use client";

import type { Subject } from "@ninjademy/types";
import { BELTS, levelForBeltIndex, getBeltDifficulty } from "@/lib/belts";
import { getCurriculumTier } from "@/lib/curriculum";
import { gradeLabel } from "@/lib/curriculum-grade-groups";
import { SUBJECTS, SUBJECT_CONFIG } from "@/lib/subject-config";

// Coding has no natural K-7 grade mapping this early (see belt-path.tsx's
// identical suppression) — its options stay belt-only.
function gradeFor(subject: Subject, beltIndex: number): string {
  return gradeLabel(getCurriculumTier(subject, getBeltDifficulty(levelForBeltIndex(beltIndex))).grade);
}

function optionLabel(subject: Subject, beltIndex: number): string {
  const belt = BELTS[beltIndex]!;
  return subject === "coding" ? belt.name : `${belt.name} · ${gradeFor(subject, beltIndex)}`;
}

interface BeltPickerProps {
  subject: Subject;
  label: string;
  value: number;
  onChange: (beltIndex: number) => void;
  disabled?: boolean | undefined;
}

export function BeltPicker({ subject, label, value, onChange, disabled }: BeltPickerProps) {
  const id = `belt-picker-${subject}`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[11px] text-kid-text-tertiary">
        {label}
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="rounded-lg bg-kid-surface-sunken text-kid-text-primary text-sm px-2 py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
      >
        {BELTS.map((_, i) => (
          <option key={i} value={i}>
            {optionLabel(subject, i)}
          </option>
        ))}
      </select>
    </div>
  );
}

interface BeltPickerGroupProps {
  beltIndices: Record<Subject, number>;
  onChange: (subject: Subject, beltIndex: number) => void;
  disabled?: boolean | undefined;
}

export function BeltPickerGroup({ beltIndices, onChange, disabled }: BeltPickerGroupProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {SUBJECTS.map((subject) => (
        <BeltPicker
          key={subject}
          subject={subject}
          label={SUBJECT_CONFIG[subject].label}
          value={beltIndices[subject]}
          onChange={(i) => onChange(subject, i)}
          disabled={disabled}
        />
      ))}
    </div>
  );
}
