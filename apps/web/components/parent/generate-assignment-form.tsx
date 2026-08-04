"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Subject } from "@ninjademy/types";
import { generateAssignment } from "@/lib/actions/assignments";
import { SUBJECTS, SUBJECT_CONFIG } from "@/lib/subject-config";
import { BeltPicker } from "@/components/belt-picker";
import { levelForBeltIndex } from "@/lib/belts";

interface GenerateAssignmentFormProps {
  children: { id: string; name: string | null }[];
}

const inputClass =
  "px-4 py-2.5 rounded-full bg-kid-surface-sunken border-none text-sm text-kid-text placeholder:text-kid-text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50";

export function GenerateAssignmentForm({ children }: GenerateAssignmentFormProps) {
  const router = useRouter();
  const [subject, setSubject] = useState<Subject>("math");
  const [beltIndex, setBeltIndex] = useState(0);
  const [questionCount, setQuestionCount] = useState(10);
  // "All children" is the default when there's more than one to assign to —
  // falls back to "child" for a single-child account, since "All children"
  // is disabled (and shouldn't start as the selected-but-unusable option) there.
  const [mode, setMode] = useState<"child" | "allChildren">(children.length >= 2 ? "allChildren" : "child");
  const [childId, setChildId] = useState(children[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (mode === "child" && !childId) {
      setError("Select a child");
      return;
    }

    startTransition(async () => {
      const { assignmentId, error: genError } = await generateAssignment({
        subject,
        level: levelForBeltIndex(beltIndex),
        questionCount,
        target: mode === "child" ? { type: "child", childId } : { type: "allChildren" },
      });
      if (genError || !assignmentId) {
        setError(genError ?? "Failed to generate assignment");
        return;
      }
      router.push(`/parent/assignments/${assignmentId}`);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 max-w-sm">
      <div data-tour="assignment-subject" className="flex flex-col gap-1">
        <label htmlFor="assignment-subject" className="text-xs text-kid-text-tertiary">
          Subject
        </label>
        <select
          id="assignment-subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value as Subject)}
          disabled={isPending}
          className={inputClass}
        >
          {SUBJECTS.map((s) => (
            <option key={s} value={s}>
              {SUBJECT_CONFIG[s].label}
            </option>
          ))}
        </select>
      </div>

      <div data-tour="assignment-grade-level">
        <BeltPicker
          subject={subject}
          label="Grade level"
          value={beltIndex}
          onChange={setBeltIndex}
          disabled={isPending}
        />
      </div>

      <div data-tour="assignment-question-count" className="flex flex-col gap-1">
        <label htmlFor="assignment-question-count" className="text-xs text-kid-text-tertiary">
          Number of questions
        </label>
        <select
          id="assignment-question-count"
          value={questionCount}
          onChange={(e) => setQuestionCount(Number(e.target.value))}
          disabled={isPending}
          className={inputClass}
        >
          <option value={10}>10</option>
          <option value={20}>20</option>
        </select>
      </div>

      <div data-tour="assignment-target" className="flex flex-col gap-1">
        <span className="text-xs text-kid-text-tertiary">Assign to</span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode("allChildren")}
            disabled={isPending || children.length < 2}
            aria-pressed={mode === "allChildren"}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-40 ${
              mode === "allChildren" ? "bg-brand-400 text-neutral-950" : "bg-kid-surface-sunken text-kid-text-secondary"
            }`}
          >
            All children
          </button>
          <button
            type="button"
            onClick={() => setMode("child")}
            disabled={isPending}
            aria-pressed={mode === "child"}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
              mode === "child" ? "bg-brand-400 text-neutral-950" : "bg-kid-surface-sunken text-kid-text-secondary"
            }`}
          >
            One child
          </button>
        </div>
      </div>

      {mode === "child" && (
        <select
          value={childId}
          onChange={(e) => setChildId(e.target.value)}
          disabled={isPending}
          className={inputClass}
        >
          {children.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      )}

      {error && <p className="text-xs text-error">{error}</p>}
      <button
        type="submit"
        data-tour="assignment-generate-button"
        disabled={isPending}
        className="self-start px-5 py-2.5 rounded-full bg-brand-400 text-neutral-950 text-sm font-bold hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
      >
        {isPending ? "Generating…" : "Generate assignment"}
      </button>
    </form>
  );
}
