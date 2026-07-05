import { useAuthStore } from "@/lib/store";
import { SUBJECTS, SUBJECT_CONFIG } from "@/lib/subject-config";
import { getLeaderboard, getMyLeaderboardRank } from "@/lib/queries/leaderboard";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { LeaderboardEntry, LeaderboardPeriod, MyLeaderboardRank, Subject } from "@ninjademy/types";
import { useTheme, type Colors } from "@/lib/theme";

const PERIODS: { value: LeaderboardPeriod; label: string }[] = [
  { value: "week", label: "This Week" },
  { value: "month", label: "This Month" },
  { value: "all", label: "All-Time" },
];

export default function LeaderboardScreen() {
  const user = useAuthStore((s) => s.user);
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [period, setPeriod] = useState<LeaderboardPeriod>("week");
  const [subject, setSubject] = useState<Subject | null>(null);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [myRank, setMyRank] = useState<MyLeaderboardRank>({ rank: null, xp: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    Promise.all([getLeaderboard(period, subject), getMyLeaderboardRank(period, subject)])
      .then(([leaderboardEntries, rank]) => {
        if (cancelled) return;
        setEntries(leaderboardEntries);
        setMyRank(rank);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load leaderboard");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [period, subject, retryCount]);

  const isInTop = entries.some((e) => e.userId === user?.id);

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <Text style={styles.heading}>🏆 Leaderboard</Text>

      <View style={styles.tabRow}>
        {PERIODS.map((p) => (
          <Pressable
            key={p.value}
            onPress={() => setPeriod(p.value)}
            style={[styles.pill, p.value === period && styles.pillActive]}
          >
            <Text style={[styles.pillText, p.value === period && styles.pillTextActive]}>{p.label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.tabRow}>
        <Pressable onPress={() => setSubject(null)} style={[styles.pill, subject === null && styles.pillActive]}>
          <Text style={[styles.pillText, subject === null && styles.pillTextActive]}>All</Text>
        </Pressable>
        {SUBJECTS.map((s) => (
          <Pressable key={s} onPress={() => setSubject(s)} style={[styles.pill, subject === s && styles.pillActive]}>
            <Text style={[styles.pillText, subject === s && styles.pillTextActive]}>{SUBJECT_CONFIG[s].label}</Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <ActivityIndicator color={colors.brand} style={{ marginTop: 32 }} />
      ) : error ? (
        <View style={styles.errorWrap}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => setRetryCount((c) => c + 1)} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : entries.length === 0 ? (
        <Text style={styles.emptyText}>No one has earned XP here yet — be the first!</Text>
      ) : (
        <View style={{ gap: 6 }}>
          {entries.map((entry) => (
            <View key={entry.userId} style={[styles.row, entry.userId === user?.id && styles.rowMe]}>
              <View style={styles.rowLeft}>
                <Text style={styles.rank}>#{entry.rank}</Text>
                <Text style={styles.name}>{entry.displayName}</Text>
              </View>
              <Text style={styles.xp}>{entry.xp} XP</Text>
            </View>
          ))}
          {!isInTop && myRank.rank !== null && (
            <View style={[styles.row, styles.rowMe]}>
              <Text style={styles.name}>Your rank: #{myRank.rank}</Text>
              <Text style={styles.xp}>{myRank.xp} XP</Text>
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    scroll: { flex: 1, backgroundColor: c.bg },
    container: { padding: 16, gap: 12 },
    heading: { fontSize: 18, fontWeight: "700", color: c.text, textAlign: "center", marginBottom: 4 },
    tabRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "center" },
    pill: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.borderStrong,
      backgroundColor: c.surface,
    },
    pillActive: { backgroundColor: c.brand, borderColor: c.brand },
    pillText: { fontSize: 12, fontWeight: "700", color: c.textSecondary },
    pillTextActive: { color: c.onBrand },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      padding: 12,
      borderRadius: 8,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
    },
    rowMe: { borderColor: c.brand, backgroundColor: c.surfaceRaised },
    rowLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
    rank: { fontSize: 13, fontWeight: "800", color: c.textMuted, width: 24 },
    name: { fontSize: 13, fontWeight: "700", color: c.text },
    xp: { fontSize: 13, fontWeight: "800", color: c.levelUp },
    emptyText: { textAlign: "center", fontSize: 13, color: c.textSecondary, paddingVertical: 24 },
    errorWrap: { alignItems: "center", gap: 12, marginTop: 32 },
    errorText: { fontSize: 13, color: c.error, textAlign: "center" },
    retryBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 6, borderWidth: 1, borderColor: c.borderStrong },
    retryText: { fontSize: 13, color: c.text },
  });
