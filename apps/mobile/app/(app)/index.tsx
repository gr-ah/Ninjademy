import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/lib/store";
import { useSyncStore } from "@/lib/sync";
import { SUBJECTS, SUBJECT_CONFIG } from "@/lib/subject-config";
import { getBeltForLevel, getLevelWithinBelt, LEVELS_PER_BELT } from "@/lib/belts";
import { DojoBackground } from "@/components/DojoBackground";
import { useMemo, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import type { Subject, SubjectLevel } from "@ninjademy/types";
import { useTheme, type Colors } from "@/lib/theme";
import { SubjectResetModal } from "@/components/dashboard/SubjectResetModal";
import { useSound } from "@/lib/sound/use-sound";

export default function DashboardScreen() {
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const user = useAuthStore((s) => s.user);
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [levels, setLevels] = useState<SubjectLevel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const pendingSync = useSyncStore((s) => s.pendingCount);
  const lastSyncedAt = useSyncStore((s) => s.lastSyncedAt);
  const [resetSubject, setResetSubject] = useState<Subject | null>(null);
  const { play } = useSound();

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError("");
    supabase
      .from("subject_levels")
      .select("*")
      .eq("user_id", user.id)
      .then(({ data, error: err }) => {
        if (cancelled) return;
        if (err) setError(err.message);
        else setLevels(data ?? []);
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [user?.id, retryCount, lastSyncedAt]);

  const levelMap = useMemo(
    () => Object.fromEntries(levels.map((l) => [l.subject, l])),
    [levels]
  );

  // "Current" subject for the dojo background: whichever the student has
  // progressed furthest in, else math. Mirrors the same heuristic on web.
  const activeSubject = useMemo(
    () => levels.reduce((best, l) => (l.level > (levelMap[best]?.level ?? 1) ? l.subject : best), "math" as Subject),
    [levels, levelMap]
  );
  const activeBelt = getBeltForLevel(levelMap[activeSubject]?.level ?? 1);

  return (
    <DojoBackground subjectHex={SUBJECT_CONFIG[activeSubject].color} beltHex={activeBelt.hex} bg={colors.kidBg}>
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[styles.container, isLandscape && styles.containerLandscape]}
    >
      <Text style={styles.heading}>Your Subjects</Text>
      {pendingSync > 0 && (
        <Text style={styles.syncText}>
          {pendingSync} answer{pendingSync === 1 ? "" : "s"} waiting to sync
        </Text>
      )}
      {loading ? (
        <ActivityIndicator color={colors.brand} style={{ marginTop: 32 }} />
      ) : error ? (
        <View style={styles.errorWrap}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => setRetryCount((c) => c + 1)} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.grid}>
          {SUBJECTS.map((subject) => {
            const lvl = levelMap[subject];
            const config = SUBJECT_CONFIG[subject];
            const level = lvl?.level ?? 1;
            return (
              <View key={subject} style={styles.cardWrap}>
                <Pressable
                  onPress={() => {
                    play("dojoSelect");
                    router.push({ pathname: "/(app)/subject/[subject]", params: { subject } });
                  }}
                  style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
                >
                  <Text style={[styles.subjectLabel, { color: config.color }]}>{config.label.toUpperCase()}</Text>
                  {(() => {
                    const belt = getBeltForLevel(level);
                    const levelWithinBelt = getLevelWithinBelt(level);
                    return (
                      <>
                        <Text style={[styles.beltName, { color: belt.hex }]}>{belt.name}</Text>
                        <Text style={styles.levelText}>Lv {levelWithinBelt}/{LEVELS_PER_BELT}</Text>
                      </>
                    );
                  })()}
                  <Text style={styles.xp}>{lvl?.xp ?? 0} XP</Text>
                </Pressable>
                <Pressable
                  accessibilityLabel={`Reset ${subject} progress`}
                  onPress={() => setResetSubject(subject)}
                  style={({ pressed }) => [styles.resetBtn, pressed && styles.resetBtnPressed]}
                >
                  <Text style={styles.resetIcon}>⟲</Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      )}
      {resetSubject && (
        <SubjectResetModal
          subject={resetSubject}
          currentLevel={levelMap[resetSubject]?.level ?? 1}
          onClose={() => setResetSubject(null)}
          onReset={() => {
            setResetSubject(null);
            setRetryCount((c) => c + 1);
          }}
        />
      )}
    </ScrollView>
    </DojoBackground>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    scroll: { flex: 1, backgroundColor: "transparent" },
    container: { padding: 16, gap: 12 },
    containerLandscape: { paddingHorizontal: 40 },
    heading: { fontSize: 16, fontWeight: "600", color: c.text, marginBottom: 4 },
    syncText: { fontSize: 11, color: c.textMuted },
    grid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 12,
    },
    cardWrap: { width: "47%", position: "relative" },
    card: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 8,
      padding: 16,
      gap: 4,
    },
    cardPressed: { opacity: 0.6 },
    resetBtn: {
      position: "absolute",
      top: 8,
      right: 8,
      width: 24,
      height: 24,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(0,0,0,.2)",
    },
    resetBtnPressed: { opacity: 0.6 },
    resetIcon: { fontSize: 13, lineHeight: 13, color: "rgba(255,255,255,.9)" },
    subjectLabel: {
      fontSize: 10,
      letterSpacing: 1.5,
      textTransform: "uppercase",
      color: c.textMuted,
    },
    beltName: { fontSize: 15, fontWeight: "700" },
    levelText: { fontSize: 11, color: c.textMuted },
    xp: { fontSize: 12, color: c.textMuted },
    errorWrap: { alignItems: "center", gap: 12, marginTop: 32 },
    errorText: { fontSize: 13, color: c.error, textAlign: "center" },
    retryBtn: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: c.borderStrong,
    },
    retryText: { fontSize: 13, color: c.text },
  });
