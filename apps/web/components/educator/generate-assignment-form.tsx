"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { SchoolClass, StudentRosterRow, Subject } from "@ninjademy/types";
import { generateAssignment } from "@/lib/actions/assignments";
import { SUBJECTS, SUBJECT_CONFIG } from "@/lib/subject-config";
import { BeltPicker } from "@/components/belt-picker";
import { levelForBeltIndex } from "@/lib/belts";

interface GenerateAssignmentFormProps {
  classes: SchoolClass[];
  rosterByClass: Record<string, StudentRosterRow[]>;
}

const inputClass =
  "px-4 py-2.5 rounded-full bg-kid-surface-sunken border-none text-sm text-kid-text placeholder:text-kid-text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50";

export function GenerateAssignmentForm({ classes, rosterByClass }: GenerateAssignmentFormProps) {
  const router = useRouter();
  const [subject, setSubject] = useState<Subject>("math");
  const [beltIndex, setBeltIndex] = useState(0);
  const [questionCount, setQuestionCount] = useState(10);
  const [mode, setMode] = useState<"class" | "students">("class");
  const [classId, setClassId] = useState(classes[0]?.id ?? "");
  const [studentIds, setStudentIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const allStudents = useMemo(
    () => classes.flatMap((c) => rosterByClass[c.id] ?? []),
    [classes, rosterByClass]
  );

  const selectedClass = classes.find((c) => c.id === classId);
  const classHasNoStudents = mode === "class" && (selectedClass?.studentCount ?? 0) === 0;

  function toggleStudent(id: string) {
    setStudentIds((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (mode === "class" && !classId) {
      setError("Select a class");
      return;
    }
    if (classHasNoStudents) {
      setError("That class has no students yet");
      return;
    }
    if (mode === "students" && studentIds.length === 0) {
      setError("Select at least one student");
      return;
    }

    startTransition(async () => {
      const { assignmentId, error: genError } = await generateAssignment({
        subject,
        level: levelForBeltIndex(beltIndex),
        questionCount,
        target: mode === "class" ? { type: "class", classId } : { type: "students", studentIds },
      });
      if (genError || !assignmentId) {
        setError(genError ?? "Failed to generate assignment");
        return;
      }
      router.push(`/educator/assignments/${assignmentId}`);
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
            onClick={() => setMode("class")}
            disabled={isPending}
            aria-pressed={mode === "class"}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
              mode === "class" ? "bg-brand-400 text-neutral-950" : "bg-kid-surface-sunken text-kid-text-secondary"
            }`}
          >
            Whole class
          </button>
          <button
            type="button"
            onClick={() => setMode("students")}
            disabled={isPending}
            aria-pressed={mode === "students"}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
              mode === "students" ? "bg-brand-400 text-neutral-950" : "bg-kid-surface-sunken text-kid-text-secondary"
            }`}
          >
            Specific students
          </button>
        </div>
      </div>

      {mode === "class" ? (
        <select
          value={classId}
          onChange={(e) => setClassId(e.target.value)}
          disabled={isPending}
          className={inputClass}
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.studentCount} student{c.studentCount === 1 ? "" : "s"})
            </option>
          ))}
        </select>
      ) : (
        <div className="flex flex-col gap-1 max-h-48 overflow-y-auto rounded-2xl bg-kid-surface-sunken p-2">
          {allStudents.length === 0 && <p className="text-xs text-kid-text-tertiary px-2 py-1">No students yet</p>}
          {allStudents.map((s) => (
            <label key={s.id} className="flex items-center gap-2 px-2 py-1 text-sm text-kid-text">
              <input
                type="checkbox"
                checked={studentIds.includes(s.id)}
                onChange={() => toggleStudent(s.id)}
                disabled={isPending}
              />
              {s.name}
            </label>
          ))}
        </div>
      )}

      {error && <p className="text-xs text-error">{error}</p>}
      <button
        type="submit"
        data-tour="assignment-generate-button"
        disabled={isPending || classHasNoStudents}
        className="self-start px-5 py-2.5 rounded-full bg-brand-400 text-neutral-950 text-sm font-bold hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
      >
        {isPending ? "Generating…" : "Generate assignment"}
      </button>
    </form>
  );
}
