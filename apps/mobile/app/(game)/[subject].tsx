import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import type { Subject } from "@kol/types";
import { SUBJECTS, SUBJECT_CONFIG } from "@/lib/subject-config";
import { useSessionStore, type ClientQuestion } from "@/lib/session-store";
import {
  createSession,
  submitAnswer,
  endSession,
  NetworkError,
  type AnswerResult,
} from "@/lib/game-api";
import { saveBatch, loadBatch, clearBatch, getQueue } from "@/lib/offline-queue";
import { queueAnswer, syncOfflineQueue } from "@/lib/sync";
import { QuestionCard } from "@/components/game/QuestionCard";

type Phase = "loading" | "question" | "feedback" | "summary";
type ResultEntry = AnswerResult | { queued: true };

function isQueued(r: ResultEntry): r is { queued: true } {
  return "queued" in r;
}

export default function GameScreen() {
  const { subject } = useLocalSearchParams<{ subject: string }>();
  const router = useRouter();

  if (!SUBJECTS.includes(subject as Subject)) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Unknown subject.</Text>
      </View>
    );
  }

  const config = SUBJECT_CONFIG[subject as Subject];

  const {
    queue, currentIndex, sessionXP, queuedCount,
    markAnswered, markQueued, requeueCurrent, advance, initSession,
  } = useSessionStore();

  const [phase, setPhase] = useState<Phase>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<ResultEntry | null>(null);
  const [results, setResults] = useState<ResultEntry[]>([]);
  const [currentLevel, setCurrentLevel] = useState(1);
  const [visualStreak, setVisualStreak] = useState(0);
  const [submittedQuestion, setSubmittedQuestion] = useState<ClientQuestion | null>(null);
  const sessionIdRef = useRef<string>("");

  const startSession = (isCancelled: () => boolean) => {
    createSession(subject as Subject)
      .then((data) => {
        if (isCancelled()) return;
        saveBatch({
          sessionId: data.sessionId,
          subject: subject as Subject,
          questions: data.questions,
          currentLevel: data.currentLevel,
          currentXp: data.currentXp,
          consecutiveCorrect: data.consecutiveCorrect,
        });
        syncOfflineQueue();
        sessionIdRef.current = data.sessionId;
        initSession(data.sessionId, data.questions, data.currentXp);
        setCurrentLevel(data.currentLevel);
        setVisualStreak(data.consecutiveCorrect);
        setPhase("question");
      })
      .catch((err: Error) => {
        if (isCancelled()) return;
        if (err instanceof NetworkError) {
          const batch = loadBatch(subject as Subject);
          if (batch) {
            const queuedIds = new Set(
              getQueue()
                .filter((q) => q.sessionId === batch.sessionId)
                .map((q) => q.questionId)
            );
            const remaining = batch.questions.filter((q) => !queuedIds.has(q.id));
            if (remaining.length > 0) {
              sessionIdRef.current = batch.sessionId;
              initSession(batch.sessionId, remaining, batch.currentXp);
              setCurrentLevel(batch.currentLevel);
              setVisualStreak(batch.consecutiveCorrect);
              setPhase("question");
              return;
            }
          }
        }
        setLoadError(err.message);
      });
  };

  useEffect(() => {
    let cancelled = false;
    startSession(() => cancelled);
    return () => { cancelled = true; };
  }, [subject]);

  const question = queue[currentIndex];

  const handleSubmit = async () => {
    if (!selectedAnswer || !question) return;
    const questionSnapshot = question;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await submitAnswer(sessionIdRef.current, questionSnapshot.id, selectedAnswer);
      markAnswered(result.correct, result.xpEarned);
      if (!result.correct) requeueCurrent();
      setLastResult(result);
      setResults((prev) => [...prev, result]);
      setCurrentLevel(result.newLevel);
      setVisualStreak((!result.correct || result.leveledUp) ? 0 : visualStreak + 1);
      setSubmittedQuestion(questionSnapshot);
      setPhase("feedback");
      if (result.correct) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } else {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      }
    } catch (err: unknown) {
      if (err instanceof NetworkError) {
        queueAnswer({
          sessionId: sessionIdRef.current,
          questionId: questionSnapshot.id,
          answer: selectedAnswer,
        });
        markQueued();
        const queued = { queued: true as const };
        setLastResult(queued);
        setResults((prev) => [...prev, queued]);
        setSubmittedQuestion(questionSnapshot);
        setPhase("feedback");
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } else {
        setSubmitError(err instanceof Error ? err.message : "Network error. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = async () => {
    if (currentIndex + 1 >= queue.length) {
      await endSession(sessionIdRef.current);
      clearBatch();
      setPhase("summary");
    } else {
      advance();
      setSelectedAnswer(null);
      setLastResult(null);
      setSubmittedQuestion(null);
      setPhase("question");
    }
  };

  const handleQuit = async () => {
    await endSession(sessionIdRef.current);
    router.back();
  };

  const handlePlayAgain = () => {
    setPhase("loading");
    setResults([]);
    setSelectedAnswer(null);
    setLastResult(null);
    setSubmittedQuestion(null);
    setLoadError(null);
    startSession(() => false);
  };

  if (phase === "loading") {
    return (
      <View style={styles.center}>
        {loadError ? (
          <>
            <Text style={styles.errorText}>{loadError}</Text>
            <Pressable onPress={() => { setLoadError(null); setPhase("loading"); handlePlayAgain(); }} style={styles.btn}>
              <Text style={styles.btnText}>Retry</Text>
            </Pressable>
          </>
        ) : (
          <ActivityIndicator color={config.color} size="large" />
        )}
      </View>
    );
  }

  if (phase === "summary") {
    const graded = results.filter((r): r is AnswerResult => !isQueued(r));
    const correctCount = graded.filter((r) => r.correct).length;
    const totalXpEarned = graded.reduce((sum, r) => sum + r.xpEarned, 0);
    const didLevelUp = graded.some((r) => r.leveledUp);
    return (
      <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
        <Text style={[styles.subjectLabel, { color: config.color }]}>{config.label}</Text>
        <Text style={styles.heading}>Session complete</Text>
        <Text style={styles.subText}>{correctCount} of {graded.length} correct</Text>

        <View style={styles.statsCard}>
          <StatRow label="Score" value={`${correctCount} / ${graded.length}`} />
          <StatRow label="XP earned" value={`+${totalXpEarned} XP`} valueColor={config.color} />
          <StatRow label="Current level" value={`Lv ${currentLevel}`} />
        </View>

        {queuedCount > 0 && (
          <View style={[styles.banner, { borderColor: "#404040" }]}>
            <Text style={[styles.bannerTitle, { color: "#a3a3a3" }]}>
              {queuedCount} answer{queuedCount === 1 ? "" : "s"} pending sync — XP will
              update when you&apos;re back online.
            </Text>
          </View>
        )}

        {didLevelUp && (
          <View style={[styles.banner, { borderColor: "#fbbf24", backgroundColor: "#fbbf2410" }]}>
            <Text style={[styles.bannerTitle, { color: "#fbbf24" }]}>
              Level up! You&apos;re now level {currentLevel} in {config.label}.
            </Text>
          </View>
        )}

        <View style={styles.actionRow}>
          <Pressable onPress={handlePlayAgain} style={[styles.btn, { backgroundColor: config.color }]}>
            <Text style={[styles.btnText, { color: "#0a0a0a" }]}>Play again</Text>
          </Pressable>
          <Pressable onPress={() => router.back()} style={styles.btnOutline}>
            <Text style={styles.btnOutlineText}>Dashboard</Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  if (!question) return null;

  const displayQuestion = phase === "feedback" ? submittedQuestion ?? question : question;
  const progressPct = queue.length > 0 ? (currentIndex / queue.length) * 100 : 0;

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {/* Progress */}
      <View style={styles.progressRow}>
        <Text style={styles.progressText}>
          {currentIndex + 1} / {queue.length}
        </Text>
        <Text style={[styles.progressText, { color: config.color }]}>{sessionXP} XP</Text>
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progressPct}%` as `${number}%`, backgroundColor: config.color }]} />
      </View>
      {visualStreak > 0 && (
        <Text style={styles.streakText}>{visualStreak}/3 streak</Text>
      )}

      {/* Prompt */}
      <Text style={styles.prompt}>{displayQuestion.prompt}</Text>

      {/* Answer input */}
      <QuestionCard
        question={displayQuestion}
        selectedAnswer={selectedAnswer}
        onSelect={setSelectedAnswer}
        disabled={phase === "feedback" || submitting}
        accentColor={config.color}
      />

      {/* Submit error */}
      {submitError && <Text style={styles.errorText}>{submitError}</Text>}

      {/* Feedback banner */}
      {phase === "feedback" && lastResult && (
        isQueued(lastResult) ? (
          <View style={[styles.banner, { borderColor: "#404040" }]}>
            <Text style={[styles.bannerTitle, { color: "#a3a3a3" }]}>
              Saved — will sync when you&apos;re back online
            </Text>
          </View>
        ) : (
          <View style={[
            styles.banner,
            lastResult.correct
              ? { borderColor: config.color, backgroundColor: `${config.color}15` }
              : { borderColor: "#f87171", backgroundColor: "#f8717115" },
          ]}>
            <Text style={[styles.bannerTitle, { color: lastResult.correct ? config.color : "#f87171" }]}>
              {lastResult.correct ? "Correct!" : "Incorrect"}
              {lastResult.correct && lastResult.xpEarned > 0 ? `  +${lastResult.xpEarned} XP` : ""}
            </Text>
            {lastResult.explanation ? (
              <Text style={styles.bannerExplanation}>{lastResult.explanation}</Text>
            ) : null}
            {lastResult.leveledUp && (
              <Text style={[styles.bannerTitle, { color: "#fbbf24", marginTop: 4 }]}>
                Level up! Now level {lastResult.newLevel}.
              </Text>
            )}
          </View>
        )
      )}

      {/* Action buttons */}
      <View style={styles.actionRow}>
        {phase === "question" && (
          <Pressable
            onPress={handleSubmit}
            disabled={!selectedAnswer || submitting}
            style={[
              styles.btn,
              { backgroundColor: config.color },
              (!selectedAnswer || submitting) && styles.btnDisabled,
            ]}
          >
            <Text style={[styles.btnText, { color: "#0a0a0a" }]}>
              {submitting ? "Checking…" : "Submit"}
            </Text>
          </Pressable>
        )}
        {phase === "feedback" && (
          <Pressable onPress={handleNext} style={[styles.btn, { backgroundColor: config.color }]}>
            <Text style={[styles.btnText, { color: "#0a0a0a" }]}>
              {currentIndex + 1 >= queue.length ? "See results" : "Next"}
            </Text>
          </Pressable>
        )}
        <Pressable onPress={handleQuit} style={styles.btnOutline}>
          <Text style={styles.btnOutlineText}>Quit</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function StatRow({ label, value, valueColor }: { label: string; value: string; valueColor?: string }) {
  return (
    <View style={styles.statRow}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, valueColor ? { color: valueColor } : null]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: "#0f0f0f" },
  container: { padding: 20, gap: 16, paddingBottom: 40 },
  center: { flex: 1, backgroundColor: "#0f0f0f", alignItems: "center", justifyContent: "center", gap: 16, padding: 20 },
  subjectLabel: { fontSize: 10, letterSpacing: 1.5, textTransform: "uppercase" },
  heading: { fontSize: 20, fontWeight: "700", color: "#f5f5f5" },
  subText: { fontSize: 13, color: "#737373" },
  prompt: { fontSize: 16, color: "#f5f5f5", lineHeight: 24 },
  progressRow: { flexDirection: "row", justifyContent: "space-between" },
  progressText: { fontSize: 12, color: "#525252" },
  progressTrack: { height: 4, backgroundColor: "#262626", borderRadius: 2 },
  progressFill: { height: 4, borderRadius: 2 },
  streakText: { fontSize: 11, color: "#525252" },
  banner: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 14,
    gap: 4,
  },
  bannerTitle: { fontSize: 14, fontWeight: "600" },
  bannerExplanation: { fontSize: 12, color: "#a3a3a3" },
  actionRow: { flexDirection: "row", gap: 12, marginTop: 4 },
  btn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  btnText: { fontSize: 14, fontWeight: "600" },
  btnDisabled: { opacity: 0.4 },
  btnOutline: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#404040",
  },
  btnOutlineText: { fontSize: 14, color: "#737373" },
  statsCard: {
    borderWidth: 1,
    borderColor: "#262626",
    borderRadius: 8,
    padding: 16,
    gap: 12,
  },
  statRow: { flexDirection: "row", justifyContent: "space-between" },
  statLabel: { fontSize: 13, color: "#737373" },
  statValue: { fontSize: 13, fontWeight: "500", color: "#f5f5f5" },
  errorText: { fontSize: 13, color: "#f87171", textAlign: "center" },
});
