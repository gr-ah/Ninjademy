"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Subject } from "@ninjademy/types";
import type { ApiResponse } from "@ninjademy/types";
import { QuestionCard } from "./question-card";
import type { ClientQuestion } from "@/lib/questions";
import { useSessionStore } from "@/lib/store/session-store";
import { getBeltForLevel, getLevelWithinBelt, LEVELS_PER_BELT, QUESTIONS_PER_LEVEL } from "@/lib/belts";
export type { ClientQuestion } from "@/lib/questions";

interface AnswerResult {
  correct: boolean;
  explanation: string | null;
  xpEarned: number;
  newXp: number;
  newLevel: number;
  leveledUp: boolean;
  firstAttemptsAnswered: number;
  levelComplete: boolean;
}

type Phase = "question" | "feedback" | "summary";

interface SessionPlayerProps {
  sessionId: string;
  subject: Subject;
  questions: ClientQuestion[];
  initialXp: number;
  initialLevel: number;
  initialFirstAttemptsAnswered: number;
}

export function SessionPlayer({
  sessionId,
  subject,
  questions,
  initialXp,
  initialLevel,
  initialFirstAttemptsAnswered,
}: SessionPlayerProps) {
  useEffect(() => {
    useSessionStore.getState().initSession(sessionId, questions, initialXp);
  }, [sessionId]); // intentionally omit questions/initialXp — init runs once per session

  const {
    queue,
    currentIndex,
    sessionXP,
    markAnswered,
    requeueCurrent,
    advance,
  } = useSessionStore();

  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("question");
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<AnswerResult | null>(null);
  const [results, setResults] = useState<AnswerResult[]>([]);
  const [currentLevel, setCurrentLevel] = useState(initialLevel);
  const [firstAttemptsAnswered, setFirstAttemptsAnswered] = useState(initialFirstAttemptsAnswered);
  const [submittedQuestion, setSubmittedQuestion] = useState<ClientQuestion | null>(null);

  const question = queue[currentIndex];

  if (!question) return null;

  const progressPct = Math.round((currentIndex / queue.length) * 100);

  const handleSubmit = async () => {
    if (!selectedAnswer) return;
    const questionSnapshot = question;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: questionSnapshot.id, answer: selectedAnswer }),
      });
      const json = await res.json() as ApiResponse<AnswerResult>;
      if (json.error || !json.data) {
        setSubmitError(json.error ?? "Something went wrong.");
        return;
      }
      const result = json.data;
      markAnswered(result.correct, result.xpEarned);
      if (!result.correct) requeueCurrent();
      setLastResult(result);
      setResults((prev) => [...prev, result]);
      setCurrentLevel(result.newLevel);
      setFirstAttemptsAnswered(result.firstAttemptsAnswered);
      setSubmittedQuestion(questionSnapshot);
      setPhase("feedback");
    } catch {
      setSubmitError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = async () => {
    if (currentIndex + 1 >= queue.length) {
      setFinishing(true);
      await fetch(`/api/sessions/${sessionId}/end`, { method: "POST" });
      setPhase("summary");
    } else {
      advance();
      setSelectedAnswer(null);
      setLastResult(null);
      setSubmittedQuestion(null);
      setPhase("question");
    }
  };

  const handleQuit = () => {
    // keepalive ensures the POST completes even if the tab is closed during navigation.
    void fetch(`/api/sessions/${sessionId}/end`, { method: "POST", keepalive: true });
    router.push("/dashboard");
  };

  if (phase === "summary") {
    const correctCount = results.filter((r) => r.correct).length;
    const totalXpEarned = results.reduce((sum, r) => sum + r.xpEarned, 0);
    const didLevelUp = results.some((r) => r.leveledUp);
    return (
      <Summary
        subject={subject}
        correctCount={correctCount}
        total={questions.length}
        xpEarned={totalXpEarned}
        currentLevel={currentLevel}
        leveledUp={didLevelUp}
      />
    );
  }

  const belt = getBeltForLevel(currentLevel);
  const levelWithinBelt = getLevelWithinBelt(currentLevel);

  return (
    <div className="max-w-xl flex flex-col gap-6">
      {/* Progress */}
      <div className="flex flex-col gap-1.5">
        <div className="flex justify-between text-xs text-neutral-500">
          <span>Question {currentIndex + 1} of {queue.length}</span>
          <span>{sessionXP} XP</span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Question progress"
          className="h-1.5 w-full rounded-full bg-neutral-800"
        >
          <div
            className="h-1.5 rounded-full bg-brand-400 transition-all"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="text-xs text-neutral-600">
          {belt.name} · Level {levelWithinBelt}/{LEVELS_PER_BELT} · {firstAttemptsAnswered}/{QUESTIONS_PER_LEVEL} answered
        </div>
      </div>

      {/* Prompt */}
      <p className="text-base text-neutral-100 leading-relaxed">
        {(phase === "feedback" ? submittedQuestion : question)?.prompt}
      </p>

      {/* Answer input */}
      <QuestionCard
        question={(phase === "feedback" ? submittedQuestion : question) ?? question}
        selectedAnswer={selectedAnswer}
        onSelect={setSelectedAnswer}
        disabled={phase === "feedback" || submitting}
      />

      {/* Submit error */}
      {submitError && (
        <p role="alert" className="text-xs text-error">{submitError}</p>
      )}

      {/* Feedback banner */}
      {phase === "feedback" && lastResult && (
        <div
          role="alert"
          className={`rounded-md border px-4 py-3 flex flex-col gap-1 ${
            lastResult.correct
              ? "bg-brand-400/10 border-brand-400 text-brand-400"
              : "bg-error/10 border-error text-error"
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
            <p className="text-xs font-semibold text-accent">
              Level up! You&apos;re now {getBeltForLevel(lastResult.newLevel).name}, Level {getLevelWithinBelt(lastResult.newLevel)}/{LEVELS_PER_BELT}.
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
            disabled={finishing}
            className="px-5 py-2.5 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {finishing ? "Finishing…" : currentIndex + 1 >= queue.length ? "See results" : "Next"}
          </button>
        )}
        <button
          onClick={handleQuit}
          className="px-5 py-2.5 rounded-md border border-neutral-700 text-neutral-400 text-sm hover:border-neutral-600 hover:text-neutral-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        >
          Quit
        </button>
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
  const belt = getBeltForLevel(currentLevel);
  const levelWithinBelt = getLevelWithinBelt(currentLevel);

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
          <span className="text-neutral-400">Belt rank</span>
          <span className="text-neutral-100 font-medium">{belt.name}, Level {levelWithinBelt}/{LEVELS_PER_BELT}</span>
        </div>
      </div>

      {leveledUp && (
        <div className="rounded-md border border-accent bg-accent/10 px-4 py-3">
          <p className="text-sm font-semibold text-accent">
            Level up! You&apos;re now {belt.name}, Level {levelWithinBelt}/{LEVELS_PER_BELT} in {subject}.
          </p>
        </div>
      )}

      <div className="flex gap-3">
        <Link
          href={`/play/${subject}`}
          className="px-5 py-2.5 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        >
          Play again
        </Link>
        <Link
          href="/dashboard"
          className="px-5 py-2.5 rounded-md border border-neutral-700 text-neutral-400 text-sm hover:border-neutral-600 hover:text-neutral-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        >
          Dashboard
        </Link>
      </div>
    </div>
  );
}
