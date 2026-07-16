import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import type { Subject } from "@ninjademy/types";
import { SUBJECTS, SUBJECT_CONFIG } from "@/lib/subject-config";
import { useSessionStore, type ClientQuestion } from "@/lib/session-store";
import {
  createSession,
  submitAnswer,
  endSession,
  getHint,
  getEliminateOption,
  NetworkError,
  ApiError,
  type AnswerResult,
  type PowerUp,
} from "@/lib/game-api";
import { saveBatch, loadBatch, clearBatch, getQueue } from "@/lib/offline-queue";
import { queueAnswer, syncOfflineQueue } from "@/lib/sync";
import { QuestionCard } from "@/components/game/QuestionCard";
import { ScribblePad } from "@/components/game/ScribblePad";
import { useTheme, type Colors } from "@/lib/theme";
import { getBeltForLevel, getLevelWithinBelt, LEVELS_PER_BELT, getQuestionsPerLevel, CHUNK_SIZE } from "@/lib/belts";
import { DojoBackground } from "@/components/DojoBackground";
import { BeltIcon } from "@/components/BeltIcon";
import { LevelPath } from "@/components/LevelPath";
import { PowerUpPicker } from "@/components/PowerUpPicker";
import { BeltUpModal } from "@/components/game/BeltUpModal";
import { useSound } from "@/lib/sound/use-sound";

type Phase = "loading" | "question" | "feedback" | "powerup" | "summary";

function isBossUpcoming(firstAttemptsAnswered: number): boolean {
  return firstAttemptsAnswered % CHUNK_SIZE === CHUNK_SIZE - 1;
}
type ResultEntry = AnswerResult | { queued: true };

function isQueued(r: ResultEntry): r is { queued: true } {
  return "queued" in r;
}

export default function GameScreen() {
  const { subject } = useLocalSearchParams<{ subject: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  if (!SUBJECTS.includes(subject as Subject)) {
    // No valid subject to derive a DojoBackground from — plain themed background.
    return (
      <View style={styles.errorScreen}>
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
  const [paywalled, setPaywalled] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<ResultEntry | null>(null);
  const [results, setResults] = useState<ResultEntry[]>([]);
  const [currentLevel, setCurrentLevel] = useState(1);
  const [firstAttemptsAnswered, setFirstAttemptsAnswered] = useState(0);
  const [hintsDisabled, setHintsDisabled] = useState(false);
  const [submittedQuestion, setSubmittedQuestion] = useState<ClientQuestion | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [loadingHint, setLoadingHint] = useState(false);
  const [scribbleOpen, setScribbleOpen] = useState(false);
  const [powerUp, setPowerUp] = useState<PowerUp | null>(null);
  const [eliminatedOption, setEliminatedOption] = useState<string | null>(null);
  const [loadingPowerUp, setLoadingPowerUp] = useState(false);
  const [streak, setStreak] = useState(0);
  const [showBeltUp, setShowBeltUp] = useState(false);
  const sessionIdRef = useRef<string>("");
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const { play } = useSound();

  // Tracks the deferred xpTick/streakPop/beltUp timeouts from handleSubmit so
  // they can be cancelled if the player moves on (or quits) before they fire —
  // otherwise a stale setShowBeltUp(true) can pop the modal over an unrelated
  // later question, or after the screen has unmounted.
  const soundTimeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const scheduleSound = (fn: () => void, delay: number) => {
    soundTimeoutsRef.current.push(setTimeout(fn, delay));
  };
  const clearScheduledSounds = () => {
    soundTimeoutsRef.current.forEach(clearTimeout);
    soundTimeoutsRef.current = [];
  };
  useEffect(() => clearScheduledSounds, []);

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
          firstAttemptsAnswered: data.firstAttemptsAnswered,
          hintsDisabled: data.hintsDisabled,
        });
        syncOfflineQueue();
        sessionIdRef.current = data.sessionId;
        initSession(data.sessionId, data.questions, data.currentXp);
        setCurrentLevel(data.currentLevel);
        setFirstAttemptsAnswered(data.firstAttemptsAnswered);
        setHintsDisabled(data.hintsDisabled);
        play("sessionStart");
        // A resumed session can land exactly on a boss-question boundary.
        setPhase(isBossUpcoming(data.firstAttemptsAnswered) ? "powerup" : "question");
      })
      .catch((err: Error) => {
        if (isCancelled()) return;
        if (err instanceof ApiError && err.status === 402) {
          setPaywalled(true);
          return;
        }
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
              setFirstAttemptsAnswered(batch.firstAttemptsAnswered);
              setHintsDisabled(batch.hintsDisabled);
              setPhase(isBossUpcoming(batch.firstAttemptsAnswered) ? "powerup" : "question");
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
    play("tap");
    const questionSnapshot = question;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await submitAnswer(sessionIdRef.current, questionSnapshot.id, selectedAnswer, powerUp ?? undefined);
      markAnswered(result.correct, result.xpEarned);
      if (!result.correct) requeueCurrent();
      setLastResult(result);
      setResults((prev) => [...prev, result]);
      setCurrentLevel(result.newLevel);
      setFirstAttemptsAnswered(result.firstAttemptsAnswered);
      setSubmittedQuestion(questionSnapshot);
      setPhase("feedback");

      const newStreak = result.correct ? streak + 1 : 0;
      setStreak(newStreak);
      const isMilestone = result.correct && newStreak > 0 && newStreak % 5 === 0;
      const beltChanged = result.leveledUp && getBeltForLevel(result.newLevel).name !== getBeltForLevel(currentLevel).name;

      if (result.correct) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        // Timing mirrors the sound design spec: correct chime immediate, XP
        // tick +250ms, streak-pop +380ms, belt-up fanfare +500ms.
        play("correct");
        scheduleSound(() => play("xpTick"), 250);
        if (isMilestone) {
          scheduleSound(() => {
            play("streakPop");
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          }, 380);
        }
        if (beltChanged) {
          scheduleSound(() => {
            play("beltUp");
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            setShowBeltUp(true);
          }, 500);
        }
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

  const handleGetHint = async () => {
    if (loadingHint || hint || !question) return;
    setLoadingHint(true);
    try {
      const h = await getHint(sessionIdRef.current, question.id);
      setHint(h);
    } catch {
      // non-critical — silently skip
    } finally {
      setLoadingHint(false);
    }
  };

  const handleNext = async () => {
    play("tap");
    clearScheduledSounds();
    if (currentIndex + 1 >= queue.length) {
      await endSession(sessionIdRef.current);
      clearBatch();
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
      setPhase(isBossUpcoming(firstAttemptsAnswered) ? "powerup" : "question");
    }
  };

  const handlePowerUpSelect = async (selected: PowerUp) => {
    setPowerUp(selected);
    if (selected === "skip_wrong" && question) {
      setLoadingPowerUp(true);
      try {
        const eliminateOption = await getEliminateOption(sessionIdRef.current, question.id);
        if (eliminateOption) setEliminatedOption(eliminateOption);
      } catch {
        // non-critical — question still shows all options
      } finally {
        setLoadingPowerUp(false);
      }
    }
    setPhase("question");
  };

  const handleQuit = async () => {
    play("tap");
    clearScheduledSounds();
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
    setPaywalled(false);
    startSession(() => false);
  };

  if (phase === "loading") {
    return (
      <DojoBackground subjectHex={config.color} beltHex={getBeltForLevel(currentLevel).hex} bg={colors.kidBg}>
        <View style={styles.center}>
          {paywalled ? (
            <>
              <Text style={styles.heading}>Great start!</Text>
              <Text style={styles.subText}>
                Upgrade to Ninjademy Pro to keep training in {config.label}.
              </Text>
              <Pressable onPress={() => router.back()} style={[styles.btn, { backgroundColor: config.color }]}>
                <Text style={[styles.btnText, { color: colors.onBrand }]}>Back to dashboard</Text>
              </Pressable>
            </>
          ) : loadError ? (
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
      </DojoBackground>
    );
  }

  if (phase === "summary") {
    const graded = results.filter((r): r is AnswerResult => !isQueued(r));
    const correctCount = graded.filter((r) => r.correct).length;
    const totalXpEarned = graded.reduce((sum, r) => sum + r.xpEarned, 0);
    const didLevelUp = graded.some((r) => r.leveledUp);
    const belt = getBeltForLevel(currentLevel);
    const levelWithinBelt = getLevelWithinBelt(currentLevel);
    return (
      <DojoBackground subjectHex={config.color} beltHex={belt.hex} bg={colors.kidBg}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
        <Text style={[styles.subjectLabel, { color: config.color }]}>{config.label}</Text>
        <Text style={styles.heading}>Session complete</Text>
        <Text style={styles.subText}>{correctCount} of {graded.length} correct</Text>

        <View style={styles.statsCard}>
          <StatRow label="Score" value={`${correctCount} / ${graded.length}`} />
          <StatRow label="XP earned" value={`+${totalXpEarned} XP`} valueColor={config.color} />
          <StatRow label="Belt rank" value={`${belt.name}, Lv ${levelWithinBelt}/${LEVELS_PER_BELT}`} />
        </View>

        {queuedCount > 0 && (
          <View style={[styles.banner, { borderColor: colors.borderStrong }]}>
            <Text style={[styles.bannerTitle, { color: colors.textSecondary }]}>
              {queuedCount} answer{queuedCount === 1 ? "" : "s"} pending sync — XP will
              update when you&apos;re back online.
            </Text>
          </View>
        )}

        {didLevelUp && (
          <View style={[styles.banner, { borderColor: colors.levelUp, backgroundColor: `${colors.levelUp}10` }]}>
            <View style={styles.levelUpLine}>
              <Text style={[styles.bannerTitle, { color: colors.levelUp }]}>
                Level up! You&apos;re now {belt.name}
              </Text>
              <BeltIcon color={belt.hex} />
              <Text style={[styles.bannerTitle, { color: colors.levelUp }]}>
                , Level {levelWithinBelt}/{LEVELS_PER_BELT} in {config.label}.
              </Text>
            </View>
          </View>
        )}

        <View style={styles.actionRow}>
          <Pressable onPress={handlePlayAgain} style={[styles.btn, { backgroundColor: config.color }]}>
            <Text style={[styles.btnText, { color: colors.onBrand }]}>Play again</Text>
          </Pressable>
          <Pressable onPress={() => router.back()} style={styles.btnOutline}>
            <Text style={styles.btnOutlineText}>Dashboard</Text>
          </Pressable>
        </View>
      </ScrollView>
      </DojoBackground>
    );
  }

  if (!question) return null;

  if (phase === "powerup") {
    return (
      <DojoBackground subjectHex={config.color} beltHex={getBeltForLevel(currentLevel).hex} bg={colors.kidBg}>
        <View style={styles.center}>
          <PowerUpPicker
            allowSkipWrong={question.type === "multiple-choice"}
            loading={loadingPowerUp}
            onSelect={handlePowerUpSelect}
          />
        </View>
      </DojoBackground>
    );
  }

  const rawDisplayQuestion = phase === "feedback" ? submittedQuestion ?? question : question;
  // "Skip one wrong answer" power-up — the server never reveals which option
  // is correct, only one that's wrong, so this only ever narrows the choices.
  const displayQuestion =
    eliminatedOption && rawDisplayQuestion.options
      ? { ...rawDisplayQuestion, options: rawDisplayQuestion.options.filter((o) => o !== eliminatedOption) }
      : rawDisplayQuestion;
  const belt = getBeltForLevel(currentLevel);
  const levelWithinBelt = getLevelWithinBelt(currentLevel);

  const feedbackBanner = phase === "feedback" && lastResult ? (
    isQueued(lastResult) ? (
      <View style={[styles.banner, { borderColor: colors.borderStrong }]}>
        <Text style={[styles.bannerTitle, { color: colors.textSecondary }]}>
          Saved — will sync when you&apos;re back online
        </Text>
      </View>
    ) : (
      <View style={[
        styles.banner,
        lastResult.correct
          ? { borderColor: config.color, backgroundColor: `${config.color}15` }
          : { borderColor: colors.error, backgroundColor: `${colors.error}15` },
      ]}>
        <Text style={[styles.bannerTitle, { color: lastResult.correct ? config.color : colors.error }]}>
          {lastResult.correct ? "Correct!" : "Incorrect"}
          {lastResult.correct && lastResult.xpEarned > 0 ? `  +${lastResult.xpEarned} XP` : ""}
        </Text>
        {lastResult.explanation ? (
          <Text style={styles.bannerExplanation}>{lastResult.explanation}</Text>
        ) : null}
        {lastResult.leveledUp && (
          <View style={[styles.levelUpLine, { marginTop: 4 }]}>
            <Text style={[styles.bannerTitle, { color: colors.levelUp }]}>
              Level up! Now {getBeltForLevel(lastResult.newLevel).name}
            </Text>
            <BeltIcon color={getBeltForLevel(lastResult.newLevel).hex} />
            <Text style={[styles.bannerTitle, { color: colors.levelUp }]}>
              , Lv {getLevelWithinBelt(lastResult.newLevel)}/{LEVELS_PER_BELT}.
            </Text>
          </View>
        )}
      </View>
    )
  ) : null;

  const hintSection = phase === "question" && !scribbleOpen ? (
    <>
      {!hintsDisabled && (hint ? (
        <View style={[styles.banner, { borderColor: "rgba(99,102,241,.3)", backgroundColor: "rgba(99,102,241,.08)" }]}>
          <Text style={[styles.bannerExplanation, { color: colors.brand }]}>{hint}</Text>
        </View>
      ) : (
        <Pressable onPress={handleGetHint} disabled={loadingHint} style={styles.hintBtn}>
          <Text style={[styles.hintBtnText, { color: loadingHint ? colors.textFaint : colors.brand, opacity: loadingHint ? 0.5 : 1 }]}>
            {loadingHint ? "Getting hint…" : "Get a Hint"}
          </Text>
        </Pressable>
      ))}
      {/* Own row: the hint banner above (once fetched) is a wide, possibly
          multi-line box, so the toggle can't safely share a flex row with it. */}
      <Pressable onPress={() => setScribbleOpen(true)} style={[styles.hintBtn, { alignSelf: "center" }]}>
        <Text style={[styles.hintBtnText, { color: colors.textSecondary }]}>✏️ Scribble</Text>
      </Pressable>
    </>
  ) : null;

  const actionButtons = scribbleOpen ? null : (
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
          <Text style={[styles.btnText, { color: colors.onBrand }]}>
            {submitting ? "Checking…" : "Submit"}
          </Text>
        </Pressable>
      )}
      {phase === "feedback" && (
        <Pressable onPress={handleNext} style={[styles.btn, { backgroundColor: config.color }]}>
          <Text style={[styles.btnText, { color: colors.onBrand }]}>
            {currentIndex + 1 >= queue.length ? "See results" : "Next"}
          </Text>
        </Pressable>
      )}
      <Pressable onPress={handleQuit} style={styles.btnOutline}>
        <Text style={styles.btnOutlineText}>Quit</Text>
      </Pressable>
    </View>
  );

  if (isLandscape) {
    return (
      <DojoBackground subjectHex={config.color} beltHex={belt.hex} bg={colors.kidBg}>
      <View style={styles.landscapeRoot}>
        {/* Left: progress + prompt + actions */}
        <ScrollView style={styles.landscapeLeft} contentContainerStyle={styles.landscapeLeftContent} keyboardShouldPersistTaps="handled">
          <View style={styles.progressRow}>
            <Text style={styles.progressText}>{currentIndex + 1} / {queue.length}</Text>
            <Text style={[styles.progressText, { color: config.color }]}>{sessionXP} XP</Text>
          </View>
          <LevelPath questionsPerLevel={getQuestionsPerLevel(currentLevel)} firstAttemptsAnswered={firstAttemptsAnswered} />
          <Text style={styles.beltText}>
            {belt.name} · Lv {levelWithinBelt}/{LEVELS_PER_BELT}
          </Text>
          <Text style={styles.prompt}>{displayQuestion.prompt}</Text>
          {submitError && <Text style={styles.errorText}>{submitError}</Text>}
          {actionButtons}
        </ScrollView>
        {/* Right: answer choices + hint + feedback (or the scribble pad) */}
        <ScrollView style={styles.landscapeRight} contentContainerStyle={styles.landscapeRightContent} keyboardShouldPersistTaps="handled">
          {scribbleOpen ? (
            <ScribblePad key={question.id} onClose={() => setScribbleOpen(false)} />
          ) : (
            <>
              <QuestionCard
                question={displayQuestion}
                selectedAnswer={selectedAnswer}
                onSelect={setSelectedAnswer}
                disabled={phase === "feedback" || submitting}
                accentColor={config.color}
              />
              {hintSection}
              {feedbackBanner}
            </>
          )}
        </ScrollView>
      </View>
      {showBeltUp && lastResult && !isQueued(lastResult) && (
        <BeltUpModal
          newLevel={lastResult.newLevel}
          xpEarned={lastResult.xpEarned}
          onContinue={() => { play("tap"); setShowBeltUp(false); }}
        />
      )}
      </DojoBackground>
    );
  }

  return (
    <DojoBackground subjectHex={config.color} beltHex={belt.hex} bg={colors.kidBg}>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {/* Progress */}
      <View style={styles.progressRow}>
        <Text style={styles.progressText}>
          {currentIndex + 1} / {queue.length}
        </Text>
        <Text style={[styles.progressText, { color: config.color }]}>{sessionXP} XP</Text>
      </View>
      <LevelPath questionsPerLevel={getQuestionsPerLevel(currentLevel)} firstAttemptsAnswered={firstAttemptsAnswered} />
      <Text style={styles.beltText}>
        {belt.name} · Lv {levelWithinBelt}/{LEVELS_PER_BELT} · {firstAttemptsAnswered}/{getQuestionsPerLevel(currentLevel)} answered
      </Text>

      {/* Prompt */}
      <Text style={styles.prompt}>{displayQuestion.prompt}</Text>

      {scribbleOpen ? (
        <ScribblePad key={question.id} onClose={() => setScribbleOpen(false)} />
      ) : (
        <>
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

          {/* Hint */}
          {hintSection}

          {/* Feedback banner */}
          {feedbackBanner}
        </>
      )}

      {/* Action buttons */}
      {actionButtons}
    </ScrollView>
    {showBeltUp && lastResult && !isQueued(lastResult) && (
      <BeltUpModal
        newLevel={lastResult.newLevel}
        xpEarned={lastResult.xpEarned}
        onContinue={() => { play("tap"); setShowBeltUp(false); }}
      />
    )}
    </DojoBackground>
  );
}

function StatRow({ label, value, valueColor }: { label: string; value: string; valueColor?: string }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.statRow}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, valueColor ? { color: valueColor } : null]}>{value}</Text>
    </View>
  );
}

const makeStyles = (colors: Colors) =>
  StyleSheet.create({
  scroll: { flex: 1, backgroundColor: "transparent" },
  container: { padding: 20, gap: 16, paddingBottom: 40 },
  landscapeRoot: { flex: 1, flexDirection: "row", backgroundColor: "transparent" },
  landscapeLeft: { flex: 1, borderRightWidth: 1, borderRightColor: colors.border },
  landscapeLeftContent: { padding: 20, gap: 12, paddingBottom: 32 },
  landscapeRight: { flex: 1 },
  landscapeRightContent: { padding: 20, gap: 12, paddingBottom: 32 },
  center: { flex: 1, backgroundColor: "transparent", alignItems: "center", justifyContent: "center", gap: 16, padding: 20 },
  errorScreen: { flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center", gap: 16, padding: 20 },
  subjectLabel: { fontSize: 10, letterSpacing: 1.5, textTransform: "uppercase" },
  heading: { fontSize: 20, fontWeight: "700", color: colors.text },
  subText: { fontSize: 13, color: colors.textMuted },
  prompt: { fontSize: 16, color: colors.text, lineHeight: 24 },
  progressRow: { flexDirection: "row", justifyContent: "space-between" },
  progressText: { fontSize: 12, color: colors.textFaint },
  beltText: { fontSize: 11, color: colors.textFaint },
  banner: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 14,
    gap: 4,
  },
  bannerTitle: { fontSize: 14, fontWeight: "600" },
  levelUpLine: { flexDirection: "row", flexWrap: "wrap", alignItems: "center" },
  bannerExplanation: { fontSize: 12, color: colors.textSecondary },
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
    borderColor: colors.borderStrong,
  },
  btnOutlineText: { fontSize: 14, color: colors.textMuted },
  statsCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 16,
    gap: 12,
  },
  statRow: { flexDirection: "row", justifyContent: "space-between" },
  statLabel: { fontSize: 13, color: colors.textMuted },
  statValue: { fontSize: 13, fontWeight: "500", color: colors.text },
  errorText: { fontSize: 13, color: colors.error, textAlign: "center" },
  hintBtn: { alignSelf: "center", paddingVertical: 4, paddingHorizontal: 8 },
  hintBtnText: { fontSize: 13, fontWeight: "600" },
});
