"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { AssignmentTargetType } from "@ninjademy/types";
import type { AssignmentReviewQuestion } from "@/lib/queries/assignments";
import { updateAssignmentQuestion, discardAssignmentQuestion, discardAssignment, approveAssignment } from "@/lib/actions/assignments";

interface AssignmentReviewListProps {
  assignmentId: string;
  questions: AssignmentReviewQuestion[];
  targetCount: number;
  targetType: AssignmentTargetType | null;
  listHref: string;
}

const textInputClass =
  "w-full px-3 py-2 rounded-lg bg-kid-surface-sunken border-none text-sm text-kid-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50";

// A whole-class (or all-children) assignment reads oddly as "Approve for 1
// student" when the class/family happens to be small — name the group
// instead of counting its members in those two cases.
function approveLabel(targetType: AssignmentTargetType | null, targetCount: number): string {
  if (targetType === "class") return "Approve for Class";
  if (targetType === "allChildren") return "Approve for All Children";
  return `Approve for ${targetCount} student${targetCount === 1 ? "" : "s"}`;
}

export function AssignmentReviewList({ assignmentId, questions, targetCount, targetType, listHref }: AssignmentReviewListProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleApprove() {
    setError(null);
    startTransition(async () => {
      const { error: approveError } = await approveAssignment(assignmentId);
      if (approveError) {
        setError(approveError);
        return;
      }
      router.refresh();
    });
  }

  function handleDiscardAssignment() {
    setError(null);
    startTransition(async () => {
      const { error: discardError } = await discardAssignment(assignmentId);
      if (discardError) {
        setError(discardError);
        return;
      }
      router.push(listHref);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {questions.map((q) => (
        <QuestionEditor key={q.id} assignmentId={assignmentId} question={q} disabled={isPending} />
      ))}
      {questions.length === 0 && <p className="text-sm text-kid-text-tertiary">No questions left to review.</p>}

      {error && <p className="text-xs text-error">{error}</p>}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleApprove}
          disabled={isPending || questions.length === 0}
          className="px-5 py-2.5 rounded-full bg-brand-400 text-neutral-950 text-sm font-bold hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
        >
          {approveLabel(targetType, targetCount)}
        </button>
        <button
          type="button"
          onClick={handleDiscardAssignment}
          disabled={isPending}
          className="px-5 py-2.5 rounded-full bg-kid-surface-sunken text-kid-text-secondary text-sm font-medium hover:bg-kid-surface-raised transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
        >
          Discard assignment
        </button>
      </div>
    </div>
  );
}

function QuestionEditor({
  assignmentId,
  question,
  disabled,
}: {
  assignmentId: string;
  question: AssignmentReviewQuestion;
  disabled: boolean;
}) {
  const router = useRouter();
  const [prompt, setPrompt] = useState(question.prompt);
  const [optionsText, setOptionsText] = useState((question.options ?? []).join(", "));
  const [answer, setAnswer] = useState(question.answer);
  const [explanation, setExplanation] = useState(question.explanation ?? "");
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function markDirty() {
    setDirty(true);
  }

  function handleSave() {
    setError(null);
    startTransition(async () => {
      const options = question.options !== null
        ? optionsText.split(",").map((o) => o.trim()).filter(Boolean)
        : null;
      const { error: saveError } = await updateAssignmentQuestion(assignmentId, question.id, {
        prompt,
        options,
        answer,
        explanation: explanation.trim() || null,
      });
      if (saveError) {
        setError(saveError);
        return;
      }
      setDirty(false);
      router.refresh();
    });
  }

  function handleDiscard() {
    setError(null);
    startTransition(async () => {
      const { error: discardError } = await discardAssignmentQuestion(assignmentId, question.id);
      if (discardError) {
        setError(discardError);
        return;
      }
      router.refresh();
    });
  }

  const isBusy = disabled || isPending;
  const currentOptions = question.options !== null
    ? optionsText.split(",").map((o) => o.trim()).filter(Boolean)
    : null;
  // A hand-edited answer that no longer matches one of the options would
  // ship an unwinnable multiple-choice/true-false question — flag it rather
  // than block the save, since the adult may still be mid-edit.
  const answerMismatch = currentOptions !== null && currentOptions.length > 0 && !currentOptions.includes(answer.trim());

  return (
    <div className="flex flex-col gap-2 p-4 rounded-2xl bg-kid-surface border border-kid-border">
      <label className="flex flex-col gap-1">
        <span className="text-xs text-kid-text-tertiary">Prompt</span>
        <textarea
          value={prompt}
          onChange={(e) => {
            setPrompt(e.target.value);
            markDirty();
          }}
          disabled={isBusy}
          rows={2}
          className={textInputClass}
        />
      </label>
      {question.options !== null && (
        <label className="flex flex-col gap-1">
          <span className="text-xs text-kid-text-tertiary">Options (comma-separated)</span>
          <input
            value={optionsText}
            onChange={(e) => {
              setOptionsText(e.target.value);
              markDirty();
            }}
            disabled={isBusy}
            className={textInputClass}
          />
        </label>
      )}
      <label className="flex flex-col gap-1">
        <span className="text-xs text-kid-text-tertiary">Answer</span>
        <input
          value={answer}
          onChange={(e) => {
            setAnswer(e.target.value);
            markDirty();
          }}
          disabled={isBusy}
          className={textInputClass}
        />
        {answerMismatch && (
          <p className="text-xs text-error">Answer doesn&apos;t match any option — this question can&apos;t be answered correctly.</p>
        )}
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-xs text-kid-text-tertiary">Explanation (optional)</span>
        <textarea
          value={explanation}
          onChange={(e) => {
            setExplanation(e.target.value);
            markDirty();
          }}
          disabled={isBusy}
          rows={2}
          className={textInputClass}
        />
      </label>

      {error && <p className="text-xs text-error">{error}</p>}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={isBusy || !dirty}
          className="px-3 py-1.5 rounded-full bg-brand-400 text-neutral-950 text-xs font-bold hover:bg-brand-300 transition-colors disabled:opacity-50"
        >
          Save
        </button>
        <button
          type="button"
          onClick={handleDiscard}
          disabled={isBusy}
          className="px-3 py-1.5 rounded-full bg-kid-surface-sunken text-kid-text-secondary text-xs font-medium hover:bg-kid-surface-raised transition-colors disabled:opacity-50"
        >
          Discard question
        </button>
      </div>
    </div>
  );
}
