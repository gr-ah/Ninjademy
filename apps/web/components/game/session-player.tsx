"use client";

import { useState } from "react";
import Link from "next/link";
import type { Subject } from "@kol/types";
import type { ApiResponse } from "@kol/types";
import { QuestionCard, type ClientQuestion } from "./question-card";
export type { ClientQuestion };

interface AnswerResult {
  correct: boolean;
  explanation: string | null;
  xpEarned: number;
  newXp: number;
  newLevel: number;
  leveledUp: boolean;
}

type Phase = "question" | "feedback" | "summary";

interface SessionPlayerProps {
  sessionId: string;
  subject: Subject;
  questions: ClientQuestion[];
  initialXp: number;
  initialLevel: number;
}

export function SessionPlayer({
  sessionId,
  subject,
  questions,
  initialXp,
  initialLevel,
}: SessionPlayerProps) {
  const [phase, setPhase] = useState<Phase>("question");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<AnswerResult | null>(null);
  const [results, setResults] = useState<AnswerResult[]>([]);
  const [currentXp, setCurrentXp] = useState(initialXp);
  const [currentLevel, setCurrentLevel] = useState(initialLevel);

  const total = questions.length;
  const question = questions[currentIndex];

  if (!question) return null;

  const progressPct = Math.round((currentIndex / total) * 100);

  const handleSubmit = async () => {
    if (!selectedAnswer) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: question.id, answer: selectedAnswer }),
      });
      const json: ApiResponse<AnswerResult> = await res.json();
      if (json.error || !json.data) {
        setSubmitError(json.error ?? "Something went wrong.");
        return;
      }
      const result = json.data;
      setLastResult(result);
      setResults((prev) => [...prev, result]);
      setCurrentXp(result.newXp);
      setCurrentLevel(result.newLevel);
      setPhase("feedback");
    } catch {
      setSubmitError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = () => {
    if (currentIndex + 1 >= total) {
      setPhase("summary");
    } else {
      setCurrentIndex((i) => i + 1);
      setSelectedAnswer(null);
      setLastResult(null);
      setPhase("question");
    }
  };

  if (phase === "summary") {
    const correctCount = results.filter((r) => r.correct).length;
    const totalXpEarned = results.reduce((sum, r) => sum + r.xpEarned, 0);
    const didLevelUp = results.some((r) => r.leveledUp);
    return (
      <Summary
        subject={subject}
        correctCount={correctCount}
        total={total}
        xpEarned={totalXpEarned}
        currentLevel={currentLevel}
        leveledUp={didLevelUp}
      />
    );
  }

  return (
    <div className="max-w-xl flex flex-col gap-6">
      {/* Progress */}
      <div className="flex flex-col gap-1.5">
        <div className="flex justify-between text-xs text-neutral-500">
          <span>Question {currentIndex + 1} of {total}</span>
          <span>{currentXp} XP</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-neutral-800">
          <div
            className="h-1.5 rounded-full bg-brand-400 transition-all"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Prompt */}
      <p className="text-base text-neutral-100 leading-relaxed">{question.prompt}</p>

      {/* Answer input */}
      <QuestionCard
        question={question}
        selectedAnswer={selectedAnswer}
        onSelect={setSelectedAnswer}
        disabled={phase === "feedback" || submitting}
      />

      {/* Submit error */}
      {submitError && (
        <p className="text-xs text-red-400">{submitError}</p>
      )}

      {/* Feedback banner */}
      {phase === "feedback" && lastResult && (
        <div
          className={`rounded-md border px-4 py-3 flex flex-col gap-1 ${
            lastResult.correct
              ? "bg-brand-400/10 border-brand-400 text-brand-400"
              : "bg-red-400/10 border-red-400 text-red-400"
          }`}
        >
          <span className="text-sm font-medium">
            {lastResult.correct ? "Correct!" : "Incorrect"}
            {lastResult.correct && lastResult.xpEarned > 0 && (
              <span className="ml-2 text-xs font-normal opacity-80">
                +{lastResult.xpEarned} XP
              </span>
            )}
          </span>
          {lastResult.explanation && (
            <p className="text-xs text-neutral-300">{lastResult.explanation}</p>
          )}
          {lastResult.leveledUp && (
            <p className="text-xs font-semibold text-amber-400">
              Level up! You&apos;re now level {lastResult.newLevel}.
            </p>
          )}
        </div>
      )}

      {/* Action buttons */}
      <div className="flex gap-3">
        {phase === "question" && (
          <button
            onClick={handleSubmit}
            disabled={!selectedAnswer || submitting}
            className="px-5 py-2.5 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? "Checking…" : "Submit"}
          </button>
        )}
        {phase === "feedback" && (
          <button
            onClick={handleNext}
            className="px-5 py-2.5 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            {currentIndex + 1 >= total ? "See results" : "Next"}
          </button>
        )}
        <Link
          href="/dashboard"
          className="px-5 py-2.5 rounded-md border border-neutral-700 text-neutral-400 text-sm hover:border-neutral-600 hover:text-neutral-300 transition-colors"
        >
          Quit
        </Link>
      </div>
    </div>
  );
}

function Summary({
  subject,
  correctCount,
  total,
  xpEarned,
  currentLevel,
  leveledUp,
}: {
  subject: Subject;
  correctCount: number;
  total: number;
  xpEarned: number;
  currentLevel: number;
  leveledUp: boolean;
}) {
  return (
    <div className="max-w-xl flex flex-col gap-6">
      <div>
        <h1 className="text-lg font-semibold capitalize">{subject} — session complete</h1>
        <p className="mt-1 text-sm text-neutral-400">
          {correctCount} of {total} correct
        </p>
      </div>

      <div className="rounded-md border border-neutral-800 p-4 flex flex-col gap-3">
        <div className="flex justify-between text-sm">
          <span className="text-neutral-400">Score</span>
          <span className="text-neutral-100 font-medium">
            {correctCount} / {total}
          </span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-neutral-400">XP earned</span>
          <span className="text-brand-400 font-medium">+{xpEarned} XP</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-neutral-400">Current level</span>
          <span className="text-neutral-100 font-medium">Lv {currentLevel}</span>
        </div>
      </div>

      {leveledUp && (
        <div className="rounded-md border border-amber-400 bg-amber-400/10 px-4 py-3">
          <p className="text-sm font-semibold text-amber-400">
            Level up! You&apos;re now level {currentLevel} in {subject}.
          </p>
        </div>
      )}

      <div className="flex gap-3">
        <Link
          href={`/play/${subject}`}
          className="px-5 py-2.5 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors"
        >
          Play again
        </Link>
        <Link
          href="/dashboard"
          className="px-5 py-2.5 rounded-md border border-neutral-700 text-neutral-400 text-sm hover:border-neutral-600 hover:text-neutral-300 transition-colors"
        >
          Dashboard
        </Link>
      </div>
    </div>
  );
}
