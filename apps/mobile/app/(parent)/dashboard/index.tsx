import { useAuthStore } from "@/lib/store";
import { useRouter } from "expo-router";
import { SUBJECT_CONFIG, SUBJECTS } from "@/lib/subject-config";
import { getBeltForLevel, getLevelWithinBelt, LEVELS_PER_BELT } from "@/lib/belts";
import { getChildren, getChildSubjectLevels, getChildRecentSessions } from "@/lib/queries/parent";
import type { ChildRow, SubjectLevelRow, SessionRow } from "@/lib/queries/parent";
import { apiFetch, getAuthHeader } from "@/lib/game-api";
import { useEffect, useState, useCallback, useMemo } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useTheme, type Colors } from "@/lib/theme";
import type { Subject } from "@ninjademy/types";

function formatAccuracy(count: number, total: number): string {
  if (!total) return "—";
  return `${Math.round((count / total) * 100)}%`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function ParentDashboardScreen() {
  const user = useAuthStore((s) => s.user);
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [children, setChildren] = useState<ChildRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [levels, setLevels] = useState<SubjectLevelRow[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [pausePending, setPausePending] = useState(false);
  const [leaderboardPending, setLeaderboardPending] = useState(false);
  const [hintsPending, setHintsPending] = useState(false);
  const [error, setError] = useState("");

  const selectedChild = children.find((c) => c.id === selectedId) ?? null;
  const levelMap = Object.fromEntries(levels.map((l) => [l.subject, l]));

  const loadChildren = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    const rows = await getChildren(user.id);
    setChildren(rows);
    if (rows.length && !selectedId) setSelectedId(rows[0]!.id);
    setLoading(false);
  }, [user?.id]);

  const loadChildDetail = useCallback(async (childId: string) => {
    setDetailLoading(true);
    const [lvls, sess] = await Promise.all([
      getChildSubjectLevels(childId),
      getChildRecentSessions(childId),
    ]);
    setLevels(lvls);
    setSessions(sess);
    setDetailLoading(false);
  }, []);

  useEffect(() => { loadChildren(); }, [loadChildren]);
  useEffect(() => {
    if (selectedId) loadChildDetail(selectedId);
  }, [selectedId, loadChildDetail]);

  async function togglePause() {
    if (!selectedId || !selectedChild || pausePending) return;
    setPausePending(true);
    const next = !selectedChild.paused;
    setChildren((prev) =>
      prev.map((c) => (c.id === selectedId ? { ...c, paused: next } : c))
    );
    try {
      const authorization = await getAuthHeader();
      await apiFetch<{ ok: true }>("/api/parent/pause-child", {
        method: "POST",
        headers: { "Content-Type": "application/json", authorization },
        body: JSON.stringify({ childId: selectedId, paused: next }),
      });
    } catch {
      setChildren((prev) =>
        prev.map((c) => (c.id === selectedId ? { ...c, paused: !next } : c))
      );
    } finally {
      setPausePending(false);
    }
  }

  async function toggleLeaderboardOptOut() {
    if (!selectedId || !selectedChild || leaderboardPending) return;
    setLeaderboardPending(true);
    const next = !selectedChild.leaderboard_opt_out;
    setChildren((prev) =>
      prev.map((c) => (c.id === selectedId ? { ...c, leaderboard_opt_out: next } : c))
    );
    try {
      const authorization = await getAuthHeader();
      await apiFetch<{ ok: true }>("/api/parent/leaderboard-opt-out", {
        method: "POST",
        headers: { "Content-Type": "application/json", authorization },
        body: JSON.stringify({ childId: selectedId, optOut: next }),
      });
    } catch {
      setChildren((prev) =>
        prev.map((c) => (c.id === selectedId ? { ...c, leaderboard_opt_out: !next } : c))
      );
    } finally {
      setLeaderboardPending(false);
    }
  }

  async function toggleHintsDisabled() {
    if (!selectedId || !selectedChild || hintsPending) return;
    setHintsPending(true);
    const next = !selectedChild.hints_disabled;
    setChildren((prev) =>
      prev.map((c) => (c.id === selectedId ? { ...c, hints_disabled: next } : c))
    );
    try {
      const authorization = await getAuthHeader();
      await apiFetch<{ ok: true }>("/api/parent/hints-disabled", {
        method: "POST",
        headers: { "Content-Type": "application/json", authorization },
        body: JSON.stringify({ childId: selectedId, disabled: next }),
      });
    } catch {
      setChildren((prev) =>
        prev.map((c) => (c.id === selectedId ? { ...c, hints_disabled: !next } : c))
      );
    } finally {
      setHintsPending(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable onPress={loadChildren} style={styles.retryBtn}>
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  if (!children.length) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>No children linked yet.</Text>
        <Pressable onPress={() => router.push("/(parent)/add-child")} style={styles.addChildBtn}>
          <Text style={styles.addChildBtnText}>+ Add child</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      {/* Child selector */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
        {children.map((child) => (
          <Pressable
            key={child.id}
            onPress={() => setSelectedId(child.id)}
            style={[styles.chip, child.id === selectedId && styles.chipActive]}
          >
            <Text style={[styles.chipText, child.id === selectedId && styles.chipTextActive]}>
              {child.name}
            </Text>
            {child.paused && <Text style={styles.pausedDot}> ·</Text>}
          </Pressable>
        ))}
        <Pressable onPress={() => router.push("/(parent)/add-child")} style={styles.chip}>
          <Text style={styles.chipText}>+ Add child</Text>
        </Pressable>
      </ScrollView>

      {selectedChild && (
        <>
          {/* Pause toggle */}
          <View style={styles.row}>
            <Text style={styles.sectionLabel}>
              {selectedChild.paused ? "Paused" : "Active"}
            </Text>
            <Switch
              value={selectedChild.paused}
              onValueChange={togglePause}
              disabled={pausePending}
              trackColor={{ false: colors.border, true: colors.brand }}
              thumbColor={colors.text}
            />
          </View>

          {/* Leaderboard opt-out toggle */}
          <View style={styles.row}>
            <Text style={styles.sectionLabel}>
              {selectedChild.leaderboard_opt_out ? "Hidden from leaderboard" : "Visible on leaderboard"}
            </Text>
            <Switch
              value={selectedChild.leaderboard_opt_out}
              onValueChange={toggleLeaderboardOptOut}
              disabled={leaderboardPending}
              trackColor={{ false: colors.border, true: colors.brand }}
              thumbColor={colors.text}
            />
          </View>

          {/* Hints toggle */}
          <View style={styles.row}>
            <Text style={styles.sectionLabel}>
              {selectedChild.hints_disabled ? "Hints disabled" : "Hints enabled"}
            </Text>
            <Switch
              value={selectedChild.hints_disabled}
              onValueChange={toggleHintsDisabled}
              disabled={hintsPending}
              trackColor={{ false: colors.border, true: colors.brand }}
              thumbColor={colors.text}
            />
          </View>

          {/* Subject levels */}
          <Text style={styles.sectionHeading}>Progress</Text>
          {detailLoading ? (
            <ActivityIndicator color={colors.brand} style={{ marginVertical: 16 }} />
          ) : (
            <View style={styles.grid}>
              {SUBJECTS.map((subject) => {
                const lvl = levelMap[subject as Subject];
                const level = lvl?.level ?? 1;
                const xp = lvl?.xp ?? 0;
                const belt = getBeltForLevel(level);
                const levelWithinBelt = getLevelWithinBelt(level);
                const config = SUBJECT_CONFIG[subject as Subject];
                return (
                  <View key={subject} style={styles.card}>
                    <Text style={[styles.subjectLabel, { color: config.color }]}>
                      {config.label.toUpperCase()}
                    </Text>
                    <Text style={[styles.beltName, { color: belt.hex }]}>{belt.name}</Text>
                    <Text style={styles.levelText}>
                      Lv {levelWithinBelt}/{LEVELS_PER_BELT}
                    </Text>
                    <Text style={styles.xpText}>{xp} XP</Text>
                  </View>
                );
              })}
            </View>
          )}

          {/* Recent sessions */}
          {!detailLoading && sessions.length > 0 && (
            <>
              <Text style={styles.sectionHeading}>Recent Sessions</Text>
              {sessions.map((s) => {
                const config = SUBJECT_CONFIG[s.subject];
                const accuracy = formatAccuracy(s.correct_count, s.question_count);
                return (
                  <View key={s.id} style={styles.sessionRow}>
                    <Text style={[styles.sessionSubject, { color: config.color }]}>
                      {config.label}
                    </Text>
                    <Text style={styles.sessionDate}>{formatDate(s.started_at)}</Text>
                    <Text style={styles.sessionAccuracy}>{accuracy}</Text>
                  </View>
                );
              })}
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
  scroll: { flex: 1, backgroundColor: c.bg },
  container: { padding: 16, gap: 12 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  errorText: { color: c.error, fontSize: 13, textAlign: "center" },
  emptyText: { color: c.text, fontSize: 14, fontWeight: "600" },
  addChildBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: c.brand,
  },
  addChildBtnText: { fontSize: 13, fontWeight: "700", color: c.onBrand },
  retryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: c.borderStrong,
  },
  retryText: { fontSize: 13, color: c.text },
  chipRow: { marginBottom: 4 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: c.border,
    marginRight: 8,
  },
  chipActive: { backgroundColor: c.brand, borderColor: c.brand },
  chipText: { fontSize: 13, color: c.textSecondary },
  chipTextActive: { color: c.onBrand, fontWeight: "600" },
  pausedDot: { color: c.error, fontSize: 13 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
  },
  sectionLabel: { fontSize: 13, color: c.textSecondary },
  sectionHeading: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
    color: c.textMuted,
    marginTop: 8,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  card: {
    width: "47%",
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 8,
    padding: 12,
    gap: 3,
  },
  subjectLabel: { fontSize: 9, letterSpacing: 1.5, textTransform: "uppercase" },
  beltName: { fontSize: 14, fontWeight: "700" },
  levelText: { fontSize: 11, color: c.textMuted },
  xpText: { fontSize: 11, color: c.textMuted },
  sessionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
  },
  sessionSubject: { fontSize: 13, fontWeight: "600", flex: 1 },
  sessionDate: { fontSize: 12, color: c.textMuted, marginRight: 12 },
  sessionAccuracy: { fontSize: 12, color: c.textSecondary, width: 40, textAlign: "right" },
});
