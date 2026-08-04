"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { ClientQuestion } from "@/lib/questions";
import { QuestionCard } from "@/components/game/question-card";
import { KidButton } from "@/components/kid/kid-button";

interface AssignmentPlayerProps {
  assignmentId: string;
  // Unanswered-only, in position order — questions the student already
  // answered (e.g. before quitting back to the dashboard) are excluded so
  // re-entering resumes instead of replaying them.
  questions: ClientQuestion[];
  totalQuestionCount: number;
  initialCorrectCount: number;
}

// Deliberately not SessionPlayer (components/game/session-player.tsx) —
// that component is tightly coupled to XP/streaks/level-up/session-store,
// none of which apply to a fixed, curated assignment with no mastery
// leveling. Reuses the presentational QuestionCard only.
export function AssignmentPlayer({ assignmentId, questions, totalQuestionCount, initialCorrectCount }: AssignmentPlayerProps) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [result, setResult] = useState<{ correct: boolean; explanation: string | null } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [correctCount, setCorrectCount] = useState(initialCorrectCount);

  const question = questions[index];
  const isLast = index === questions.length - 1;
  const done = index >= questions.length;
  const answeredBefore = totalQuestionCount - questions.length;

  async function handleSubmit() {
    if (!question || selected === null || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/assignments/${assignmentId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: question.id, answer: selected }),
      });
      const json = (await res.json()) as { data: { correct: boolean; explanation: string | null } | null; error: string | null };
      if (json.data) {
        setResult(json.data);
        if (json.data.correct) setCorrectCount((c) => c + 1);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleNext() {
    setSelected(null);
    setResult(null);
    setIndex((i) => i + 1);
  }

  if (!questions.length || done || !question) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 p-6 text-center">
        <p style={{ fontFamily: "var(--font-kid)", fontSize: 18, fontWeight: 700, color: "var(--color-kid-text)" }}>
          {totalQuestionCount === 0 ? "This assignment has no questions." : `You got ${correctCount} / ${totalQuestionCount} correct!`}
        </p>
        <KidButton onClick={() => router.push("/dashboard")}>Back to dashboard</KidButton>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: "20px 16px 32px" }}>
      <Link
        href="/dashboard"
        className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-sm"
        style={{
          display: "inline-block",
          fontSize: 12,
          fontWeight: 700,
          color: "var(--color-brand-400)",
          textDecoration: "none",
          marginBottom: 12,
        }}
      >
        ‹ Dashboard
      </Link>
      <p style={{ fontSize: 12, color: "var(--color-kid-text-tertiary)", marginBottom: 12 }}>
        Question {answeredBefore + index + 1} of {totalQuestionCount}
      </p>
      <p style={{ fontFamily: "var(--font-kid)", fontSize: 17, fontWeight: 700, color: "var(--color-kid-text)", marginBottom: 16 }}>
        {question.prompt}
      </p>
      <QuestionCard
        question={question}
        selectedAnswer={selected}
        onSelect={setSelected}
        disabled={result !== null || submitting}
        correctAnswer={result ? (result.correct ? selected : null) : null}
      />
      {result && (
        <div style={{ marginTop: 16 }}>
          <p style={{ fontWeight: 700, color: result.correct ? "#4ade80" : "var(--color-kid-text-secondary)" }}>
            {result.correct ? "Correct!" : "Not quite"}
          </p>
          {result.explanation && (
            <p style={{ fontSize: 13, color: "var(--color-kid-text-secondary)", marginTop: 4 }}>{result.explanation}</p>
          )}
        </div>
      )}
      <div style={{ marginTop: 20 }}>
        {result ? (
          <KidButton onClick={handleNext}>{isLast ? "Finish" : "Next question"}</KidButton>
        ) : (
          <KidButton onClick={handleSubmit} disabled={selected === null || submitting}>
            {submitting ? "Checking…" : "Submit"}
          </KidButton>
        )}
      </div>
    </div>
  );
}
