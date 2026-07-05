import { SUBJECTS, SUBJECT_CONFIG } from "@/lib/subject-config";
import { BELTS, readableTextOn } from "@/lib/belts";
import { getHallOfFame } from "@/lib/queries/leaderboard";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { HallOfFameEntry, Subject } from "@ninjademy/types";
import { useTheme, type Colors } from "@/lib/theme";

const BLACK_BELT = BELTS[9]!;

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(
    new Date(iso)
  );
}

export default function HallOfFameScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [subject, setSubject] = useState<Subject>("math");
  const [entries, setEntries] = useState<HallOfFameEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    getHallOfFame(subject)
      .then((result) => {
        if (!cancelled) setEntries(result);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load hall of fame");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [subject, retryCount]);

  const [founder, ...rest] = entries;

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <Text style={styles.heading}>🥋 Hall of Fame</Text>

      <View style={styles.tabRow}>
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
        <Text style={styles.emptyText}>
          No one has reached Black Belt in {SUBJECT_CONFIG[subject].label} yet — be the first!
        </Text>
      ) : (
        <View style={{ gap: 8 }}>
          <View style={[styles.founderCard, { backgroundColor: BLACK_BELT.hex }]}>
            <Text style={styles.crown}>👑</Text>
            <Text style={[styles.founderName, { color: readableTextOn(BLACK_BELT.hex) }]}>
              {founder!.displayName}
            </Text>
            <Text style={[styles.founderSubtitle, { color: readableTextOn(BLACK_BELT.hex) }]}>
              1st Black Belt in {SUBJECT_CONFIG[subject].label}
            </Text>
            <Text style={[styles.founderDate, { color: readableTextOn(BLACK_BELT.hex) }]}>
              {formatDate(founder!.achievedAt)}
            </Text>
          </View>

          {rest.map((entry, i) => (
            <View key={entry.userId} style={styles.row}>
              <View style={styles.rowLeft}>
                <Text style={styles.rank}>#{i + 2}</Text>
                <Text style={styles.name}>{entry.displayName}</Text>
              </View>
              <Text style={styles.date}>{formatDate(entry.achievedAt)}</Text>
            </View>
          ))}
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
    founderCard: {
      alignItems: "center",
      gap: 4,
      padding: 24,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.borderStrong,
    },
    crown: { fontSize: 32 },
    founderName: { fontSize: 16, fontWeight: "800" },
    founderSubtitle: { fontSize: 12, fontWeight: "700", opacity: 0.85 },
    founderDate: { fontSize: 11, opacity: 0.7 },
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
    rowLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
    rank: { fontSize: 13, fontWeight: "800", color: c.textMuted, width: 24 },
    name: { fontSize: 13, fontWeight: "700", color: c.text },
    date: { fontSize: 12, color: c.textSecondary },
    emptyText: { textAlign: "center", fontSize: 13, color: c.textSecondary, paddingVertical: 24 },
    errorWrap: { alignItems: "center", gap: 12, marginTop: 32 },
    errorText: { fontSize: 13, color: c.error, textAlign: "center" },
    retryBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 6, borderWidth: 1, borderColor: c.borderStrong },
    retryText: { fontSize: 13, color: c.text },
  });
