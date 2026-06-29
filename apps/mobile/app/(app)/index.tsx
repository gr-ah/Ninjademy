import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/lib/store";
import { useSyncStore } from "@/lib/sync";
import { SUBJECTS, SUBJECT_CONFIG } from "@/lib/subject-config";
import { getBeltForLevel, getLevelWithinBelt, LEVELS_PER_BELT } from "@/lib/belts";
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
import type { SubjectLevel } from "@ninjademy/types";
import { useTheme, type Colors } from "@/lib/theme";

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

  return (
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
            return (
              <Pressable
                key={subject}
                onPress={() => router.push({ pathname: "/(game)/[subject]", params: { subject } })}
                style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
              >
                <Text style={[styles.subjectLabel, { color: config.color }]}>{config.label.toUpperCase()}</Text>
                {(() => {
                  const level = lvl?.level ?? 1;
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
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    scroll: { flex: 1, backgroundColor: c.bg },
    container: { padding: 16, gap: 12 },
    containerLandscape: { paddingHorizontal: 40 },
    heading: { fontSize: 16, fontWeight: "600", color: c.text, marginBottom: 4 },
    syncText: { fontSize: 11, color: c.textMuted },
    grid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 12,
    },
    card: {
      width: "47%",
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 8,
      padding: 16,
      gap: 4,
    },
    cardPressed: { opacity: 0.6 },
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
