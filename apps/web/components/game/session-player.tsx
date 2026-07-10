"use client";

import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import Image from "next/image";
import type { Subject } from "@ninjademy/types";
import type { ApiResponse } from "@ninjademy/types";
import { QuestionCard } from "./question-card";
import { LevelPath } from "./level-path";
import { PowerUpPicker, type PowerUp } from "./power-up-picker";
import { ScribblePad } from "./scribble-pad";
import type { ClientQuestion } from "@/lib/questions";
import { useSessionStore } from "@/lib/store/session-store";
import { streakMultiplier, STREAK_TIER_1 } from "@/lib/streak";
import { getBeltForLevel, getLevelWithinBelt, LEVELS_PER_BELT, getNinjaRank, getQuestionsPerLevel, CHUNK_SIZE } from "@/lib/belts";
import { KidButton } from "@/components/kid/kid-button";
import { StatChip } from "@/components/kid/stat-chip";
import { BeltUpModal } from "@/components/kid/belt-up-modal";
import { LevelUpModal } from "@/components/kid/level-up-modal";
import { ThemeToggle } from "@/components/theme-toggle";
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

type Phase = "question" | "feedback" | "powerup" | "summary";

const STREAK_CHEERS = [
  "5 in a row! You're on fire! 🔥",
  "10 in a row! Keep it up! 🔥🔥",
  "15 in a row! Ninja in the making! 🥷",
  "20 in a row! UNSTOPPABLE! ⚡",
  "25 in a row! LEGENDARY! 🏆",
];

function getStreakCheer(streak: number): string | null {
  if (streak > 0 && streak % 5 === 0) {
    const idx = Math.min(streak / 5 - 1, STREAK_CHEERS.length - 1);
    return STREAK_CHEERS[idx] ?? null;
  }
  return null;
}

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

  const { queue, currentIndex, sessionXP, markAnswered, requeueCurrent, advance } = useSessionStore();

  // A resumed session can land exactly on a boss-question boundary — show the
  // picker before the very first question in that case too, not just after
  // subsequent answers via handleNext.
  const [phase, setPhase] = useState<Phase>(
    initialFirstAttemptsAnswered % CHUNK_SIZE === CHUNK_SIZE - 1 ? "powerup" : "question"
  );
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [quitting, setQuitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<AnswerResult | null>(null);
  const [results, setResults] = useState<AnswerResult[]>([]);
  const [currentLevel, setCurrentLevel] = useState(initialLevel);
  const [firstAttemptsAnswered, setFirstAttemptsAnswered] = useState(initialFirstAttemptsAnswered);
  const [submittedQuestion, setSubmittedQuestion] = useState<ClientQuestion | null>(null);
  const [showBeltUp, setShowBeltUp] = useState(false);
  const [showLevelUp, setShowLevelUp] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [loadingHint, setLoadingHint] = useState(false);
  const [streak, setStreak] = useState(0);
  const [streakCheer, setStreakCheer] = useState<string | null>(null);
  const [scribbleOpen, setScribbleOpen] = useState(false);
  const [powerUp, setPowerUp] = useState<PowerUp | null>(null);
  const [eliminatedOption, setEliminatedOption] = useState<string | null>(null);
  const [loadingPowerUp, setLoadingPowerUp] = useState(false);
  // Lazy-mounts the pad on first open (so its canvas sizes against real,
  // visible dimensions) and stays mounted — hidden via CSS, not unmounted —
  // across Done/reopen so strokes persist. Reset per question below.
  const [scribbleEverOpened, setScribbleEverOpened] = useState(false);

  const question = queue[currentIndex];

  useEffect(() => {
    setScribbleEverOpened(false);
  }, [question?.id]);

  if (!question) return null;

  const belt = getBeltForLevel(currentLevel);
  const levelWithinBelt = getLevelWithinBelt(currentLevel);
  const ninjaRank = getNinjaRank(subject, currentLevel);

  const handleSubmit = async () => {
    if (!selectedAnswer) return;
    const questionSnapshot = question;
    setSubmitting(true);
    setSubmitError(null);
    const controller = new AbortController();
    // Abort after 30 s so the Submit button is restored and the user (or the
    // E2E completeSession helper) can retry rather than hanging indefinitely.
    const timeoutId = setTimeout(() => controller.abort(), 30_000);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: questionSnapshot.id,
          answer: selectedAnswer,
          ...(powerUp ? { powerUp } : {}),
        }),
        signal: controller.signal,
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

      const newStreak = result.correct ? streak + 1 : 0;
      setStreak(newStreak);
      setStreakCheer(getStreakCheer(newStreak));

      setPhase("feedback");

      // Route level-up to the right modal: BeltUpModal for belt crossings, LevelUpModal within-belt
      if (result.leveledUp) {
        const beltChanged = getBeltForLevel(result.newLevel).name !== getBeltForLevel(currentLevel).name;
        if (beltChanged) {
          setShowBeltUp(true);
        } else {
          setShowLevelUp(true);
        }
      }
    } catch (err) {
      setSubmitError(
        err instanceof DOMException && err.name === "AbortError"
          ? "Taking too long — please try again."
          : "Network error. Please try again."
      );
    } finally {
      clearTimeout(timeoutId);
      setSubmitting(false);
    }
  };

  const handleGetHint = async () => {
    if (loadingHint || hint) return;
    setLoadingHint(true);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/hint`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: question.id }),
      });
      const json = await res.json() as ApiResponse<{ hint: string }>;
      if (json.data?.hint) setHint(json.data.hint);
    } catch {
      // non-critical — silently skip
    } finally {
      setLoadingHint(false);
    }
  };

  const handleNext = async () => {
    if (currentIndex + 1 >= queue.length) {
      setFinishing(true);
      try {
        await fetch(`/api/sessions/${sessionId}/end`, { method: "POST" });
      } catch {
        // best-effort — idle-session cron closes leaked sessions after 24 h
      }
      setPhase("summary");
    } else {
      advance();
      setSelectedAnswer(null);
      setLastResult(null);
      setSubmittedQuestion(null);
      setHint(null);
      setLoadingHint(false);
      setScribbleOpen(false);
      setPowerUp(null);
      setEliminatedOption(null);
      // Boss question: the upcoming (not-yet-answered) question would be the
      // CHUNK_SIZE-th first attempt in this level — offer a power-up first.
      const isBossUpcoming = firstAttemptsAnswered % CHUNK_SIZE === CHUNK_SIZE - 1;
      setPhase(isBossUpcoming ? "powerup" : "question");
    }
  };

  const handlePowerUpSelect = async (selected: PowerUp) => {
    setPowerUp(selected);
    if (selected === "skip_wrong") {
      setLoadingPowerUp(true);
      try {
        const res = await fetch(`/api/sessions/${sessionId}/hint`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ questionId: question.id, type: "eliminate" }),
        });
        const json = await res.json() as ApiResponse<{ eliminateOption: string | null }>;
        if (json.data?.eliminateOption) setEliminatedOption(json.data.eliminateOption);
      } catch {
        // non-critical — question still shows all options
      } finally {
        setLoadingPowerUp(false);
      }
    }
    setPhase("question");
  };

  const handleQuit = async () => {
    setQuitting(true);
    try {
      await fetch(`/api/sessions/${sessionId}/end`, { method: "POST" });
    } catch {
      // network error — cron handles it after 24 h
    }
    window.location.assign("/dashboard");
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

  if (phase === "powerup") {
    return (
      <div
        className="dojo-bg-tatami"
        style={{
          minHeight: "100vh",
          "--dojo-subject": `var(--color-subject-${subject})`,
          "--dojo-belt": belt.hex,
        } as CSSProperties}
      >
        <div style={{ maxWidth: 480, margin: "0 auto", padding: "56px 16px 32px", display: "flex", flexDirection: "column", gap: 16 }}>
          <PowerUpPicker
            allowSkipWrong={question.type === "multiple-choice"}
            loading={loadingPowerUp}
            onSelect={handlePowerUpSelect}
          />
        </div>
      </div>
    );
  }

  const displayQuestion = phase === "feedback" ? submittedQuestion : question;
  const correctAnswer = phase === "feedback" && lastResult?.correct ? selectedAnswer : null;
  // "Skip one wrong answer" power-up — the server never reveals which option is
  // correct, only one that's wrong, so this only ever narrows the choices.
  const questionForDisplay =
    eliminatedOption && displayQuestion?.options
      ? { ...displayQuestion, options: displayQuestion.options.filter((o) => o !== eliminatedOption) }
      : displayQuestion;

  return (
    <div
      className="dojo-bg-tatami"
      style={{
        minHeight: "100vh",
        "--dojo-subject": `var(--color-subject-${subject})`,
        "--dojo-belt": belt.hex,
      } as CSSProperties}
    >
    <div
      style={{
        maxWidth: 480,
        margin: "0 auto",
        padding: "56px 16px 32px",
        display: "flex",
        flexDirection: "column",
        gap: 16,
        position: "relative",
      }}
    >
      <div style={{ position: "absolute", top: 16, right: 16, zIndex: 1 }}>
        <ThemeToggle variant="kid" />
      </div>

      {showBeltUp && lastResult && (
        <BeltUpModal
          beltName={getBeltForLevel(lastResult.newLevel).name}
          subject={subject}
          newLevel={lastResult.newLevel}
          xpEarned={lastResult.xpEarned}
          onContinue={() => setShowBeltUp(false)}
        />
      )}

      {showLevelUp && lastResult && (
        <LevelUpModal
          subject={subject}
          newLevel={lastResult.newLevel}
          xpEarned={lastResult.xpEarned}
          onContinue={() => setShowLevelUp(false)}
        />
      )}

      {/* Top bar — row 1: ninja rank chip + question position */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <StatChip tone="brand">{`${ninjaRank} · ${belt.name} · ${levelWithinBelt}/${LEVELS_PER_BELT}`}</StatChip>
        <span style={{ fontSize: 12, color: "var(--color-kid-text-secondary)" }}>
          Q {currentIndex + 1} of {queue.length}
        </span>
      </div>

      {/* Top bar — row 2: streak badge (amber chip per spec) + level progress bar (brand green per spec) */}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {streak >= STREAK_TIER_1 && (
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              background: "rgba(245,158,11,.14)",
              border: "1px solid rgba(245,158,11,.28)",
              borderRadius: 999,
              padding: "3px 10px",
              fontSize: 11,
              fontWeight: 700,
              color: "#fbbf24",
              whiteSpace: "nowrap",
            }}
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 2c0 6-6 8-6 14a6 6 0 0 0 12 0c0-6-6-8-6-14z" />
              <path d="M12 12c0 3-2 4-2 7a2 2 0 0 0 4 0c0-3-2-4-2-7z" />
            </svg>
            {streak} streak{` · ${streakMultiplier(streak)}×`}
          </div>
        )}
        {/* Node path — green = progress within belt per design spec.
            No numeric label here: the "Q x of y" counter above and the streak
            badge already convey position/mastery. */}
        <div style={{ marginLeft: "auto" }}>
          <LevelPath questionsPerLevel={getQuestionsPerLevel(currentLevel)} firstAttemptsAnswered={firstAttemptsAnswered} />
        </div>
      </div>

      {/* Question card */}
      <div
        style={{
          background: "var(--color-kid-surface)",
          border: "1px solid var(--kid-border)",
          borderRadius: "var(--kid-radius-card)",
          padding: "28px 24px",
          textAlign: "center",
        }}
      >
        <p
          style={{
            fontWeight: 800,
            fontSize: "clamp(24px, 5vw, 40px)",
            lineHeight: 1.15,
            color: "var(--color-kid-text)",
            marginBottom: 0,
          }}
        >
          {displayQuestion?.prompt}
        </p>
      </div>

      {/* Scribble pad stays mounted across Done/reopen so strokes persist —
          only the question-keyed remount (next question) or its own Clear
          button resets the canvas. */}
      {scribbleEverOpened && (
        <div style={{ display: scribbleOpen ? "block" : "none" }}>
          <ScribblePad key={question.id} onClose={() => setScribbleOpen(false)} />
        </div>
      )}
      {!scribbleOpen && (
        <>
          {/* Answer tiles */}
          <QuestionCard
            question={questionForDisplay ?? question}
            selectedAnswer={selectedAnswer}
            onSelect={setSelectedAnswer}
            disabled={phase === "feedback" || submitting}
            correctAnswer={correctAnswer}
          />

          {/* Hint + scribble pad toggle */}
          {phase === "question" && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 16 }}>
              {hint ? (
                <div
                  style={{
                    background: "rgba(99,102,241,.08)",
                    border: "1px solid rgba(99,102,241,.2)",
                    borderRadius: "var(--kid-radius-tile)",
                    padding: "10px 14px",
                  }}
                >
                  <p style={{ fontSize: 13, color: "var(--color-brand-400)", margin: 0 }}>{hint}</p>
                </div>
              ) : (
                <button
                  onClick={handleGetHint}
                  disabled={loadingHint}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: loadingHint ? "var(--color-kid-text-tertiary)" : "var(--color-brand-400)",
                    fontSize: 13,
                    fontWeight: 600,
                    fontFamily: "var(--font-kid)",
                    cursor: loadingHint ? "default" : "pointer",
                    padding: "4px 0",
                    opacity: loadingHint ? 0.5 : 1,
                  }}
                >
                  {loadingHint ? "Getting hint…" : "Get a Hint"}
                </button>
              )}
              <button
                onClick={() => {
                  setScribbleOpen(true);
                  setScribbleEverOpened(true);
                }}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "var(--color-kid-text-secondary)",
                  fontSize: 13,
                  fontWeight: 600,
                  fontFamily: "var(--font-kid)",
                  cursor: "pointer",
                  padding: "4px 0",
                }}
              >
                ✏️ Scribble
              </button>
            </div>
          )}
        </>
      )}

      {!scribbleOpen && submitError && (
        <p role="alert" style={{ fontSize: 13, color: "var(--color-error)", textAlign: "center" }}>
          {submitError}
        </p>
      )}

      {/* Feedback banner */}
      {phase === "feedback" && lastResult && (
        <div
          role="alert"
          style={{
            background: lastResult.correct ? "rgba(34,197,94,.12)" : "rgba(183,178,220,.10)",
            border: `1px solid ${lastResult.correct ? "rgba(74,222,128,.3)" : "var(--kid-border)"}`,
            borderRadius: "var(--kid-radius-tile)",
            padding: "12px 16px",
            textAlign: "center",
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          <p style={{ fontWeight: 800, fontSize: 14, color: lastResult.correct ? "#4ade80" : "var(--color-kid-text-secondary)", margin: 0 }}>
            {lastResult.correct ? "Correct!" : "Incorrect"}
          </p>
          {lastResult.xpEarned > 0 && (
            <p style={{ fontSize: 13, fontWeight: 700, color: "#fbbf24", margin: 0 }}>
              {`+${lastResult.xpEarned} XP`}
            </p>
          )}
          {lastResult.explanation && (
            <p style={{ fontSize: 13, color: "var(--color-kid-text-secondary)", margin: 0 }}>
              {lastResult.explanation}
            </p>
          )}
        </div>
      )}

      {/* Streak cheer */}
      {phase === "feedback" && streakCheer && (
        <div
          style={{
            background: "rgba(251,191,36,.12)",
            border: "1px solid rgba(251,191,36,.35)",
            borderRadius: "var(--kid-radius-tile)",
            padding: "10px 16px",
            textAlign: "center",
          }}
        >
          {streak === 10 && (
            <Image
              src="/brand/streak-10-flame-medallion.svg"
              alt=""
              width={84}
              height={84}
              style={{ margin: "0 auto 8px" }}
            />
          )}
          <p style={{ fontWeight: 800, fontSize: 14, color: "#fbbf24", margin: 0 }}>
            {streakCheer}
          </p>
        </div>
      )}

      {/* Level-up celebration handled by LevelUpModal (within-belt) and BeltUpModal (belt crossing) */}

      {!scribbleOpen && (
        <>
          {/* CTA row */}
          <div style={{ display: "flex", gap: 10, marginTop: "auto", alignItems: "center", justifyContent: phase === "feedback" ? "space-between" : "flex-start" }}>
            {phase === "question" && (
              <KidButton onClick={handleSubmit} disabled={!selectedAnswer || submitting} style={{ flex: 1 }}>
                {submitting ? "Checking…" : "Submit"}
              </KidButton>
            )}
            {phase === "feedback" && (
              <button
                onClick={handleNext}
                disabled={finishing}
                aria-label={finishing ? "Finishing…" : currentIndex + 1 >= queue.length ? "See results" : `Continue to question ${currentIndex + 2} of ${queue.length}`}
                className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: "50%",
                  background: "var(--color-kid-action, #16a34a)",
                  border: "none",
                  color: "#fff",
                  cursor: finishing ? "default" : "pointer",
                  opacity: finishing ? 0.6 : 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </button>
            )}
            <button
              onClick={handleQuit}
              disabled={finishing || quitting}
              style={{
                padding: "14px 20px",
                borderRadius: "var(--kid-radius-pill)",
                border: "1px solid var(--kid-border-strong)",
                background: "transparent",
                color: "var(--color-kid-text-secondary)",
                fontFamily: "var(--font-kid)",
                fontSize: 14,
                fontWeight: 700,
                cursor: finishing || quitting ? "default" : "pointer",
                opacity: finishing || quitting ? 0.5 : 1,
              }}
            >
              {quitting ? "Quitting…" : "Quit"}
            </button>
          </div>

          {/* XP indicator */}
          <p style={{ textAlign: "center", fontSize: 12, color: "var(--color-kid-text-tertiary)", marginTop: -8 }}>
      {`${sessionXP} XP this session`}
          </p>
        </>
      )}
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
    <div
      className="dojo-bg-tatami"
      style={{
        minHeight: "100vh",
        "--dojo-subject": `var(--color-subject-${subject})`,
        "--dojo-belt": belt.hex,
      } as CSSProperties}
    >
    <div
      style={{
        maxWidth: 480,
        margin: "0 auto",
        padding: "32px 16px",
        display: "flex",
        flexDirection: "column",
        gap: 20,
        position: "relative",
      }}
    >
      <div style={{ textAlign: "center", paddingTop: 16 }}>
        <p style={{ fontWeight: 800, fontSize: 26, lineHeight: 1.2, marginBottom: 4 }}>
          Session complete
        </p>
        <p style={{ fontSize: 14, color: "var(--color-kid-text-secondary)", textTransform: "capitalize" }}>
          {subject} training complete
        </p>
      </div>

      <div
        style={{
          background: "var(--color-kid-surface)",
          border: "1px solid var(--kid-border)",
          borderRadius: "var(--kid-radius-card)",
          padding: "20px 24px",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        {[
          { label: "Score", value: `${correctCount} / ${total}`, color: "var(--color-kid-text)" },
          { label: "XP earned", value: `+${xpEarned} XP`, color: "#fbbf24" },
          { label: "Rank", value: getNinjaRank(subject, currentLevel), color: "var(--color-brand-400)" },
          { label: "Belt", value: `${belt.name}, Lv ${levelWithinBelt}/${LEVELS_PER_BELT}`, color: "var(--color-kid-text-secondary)" },
        ].map(({ label, value, color }) => (
          <div key={label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 14, color: "var(--color-kid-text-secondary)" }}>{label}</span>
            <span style={{ fontSize: 14, fontWeight: 800, color }}>{value}</span>
          </div>
        ))}
      </div>

      {leveledUp && (
        <div
          style={{
            background: "rgba(245,158,11,.12)",
            border: "1px solid var(--color-accent)",
            borderRadius: "var(--kid-radius-tile)",
            padding: "12px 16px",
            textAlign: "center",
          }}
        >
          <p style={{ fontWeight: 800, fontSize: 14, color: "#fbbf24" }}>
            Level up! You&apos;re now {belt.name}, Level {levelWithinBelt}/{LEVELS_PER_BELT} in {subject}.
          </p>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: "auto" }}>
        <a
          href={`/play/${subject}`}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "var(--font-kid)",
            fontSize: 16,
            fontWeight: 700,
            padding: "14px 32px",
            minHeight: 56,
            borderRadius: "var(--kid-radius-pill)",
            background: "var(--color-kid-action, #16a34a)",
            color: "#fff",
            textDecoration: "none",
            width: "100%",
            boxSizing: "border-box" as const,
          }}
        >
          Train again
        </a>
        {/* Full nav (not Link) so the dashboard re-reads levels after a level-up */}
        <a
          href="/dashboard"
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          style={{
            display: "block",
            padding: "14px 20px",
            borderRadius: "var(--kid-radius-pill)",
            border: "1px solid var(--kid-border-strong)",
            background: "transparent",
            color: "var(--color-kid-text-secondary)",
            fontFamily: "var(--font-kid)",
            fontSize: 14,
            fontWeight: 700,
            textDecoration: "none",
            textAlign: "center",
          }}
        >
          Back to dojo
        </a>
      </div>
    </div>
    </div>
  );
}
