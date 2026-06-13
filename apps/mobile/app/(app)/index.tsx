import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/lib/store";
import { useSyncStore } from "@/lib/sync";
import { SUBJECTS, SUBJECT_CONFIG } from "@/lib/subject-config";
import { useMemo, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import type { Subject, SubjectLevel } from "@kol/types";

export default function DashboardScreen() {
  const user = useAuthStore((s) => s.user);
  const router = useRouter();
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
      contentContainerStyle={styles.container}
    >
      <Text style={styles.heading}>Your Subjects</Text>
      {pendingSync > 0 && (
        <Text style={styles.syncText}>
          {pendingSync} answer{pendingSync === 1 ? "" : "s"} waiting to sync
        </Text>
      )}
      {loading ? (
        <ActivityIndicator color="#4ade80" style={{ marginTop: 32 }} />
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
                <Text style={styles.subjectLabel}>{config.label.toUpperCase()}</Text>
                <Text style={[styles.level, { color: config.color }]}>{lvl ? `Lv ${lvl.level}` : "Lv 1"}</Text>
                <Text style={styles.xp}>{lvl?.xp ?? 0} XP</Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: "#0f0f0f" },
  container: { padding: 16, gap: 12 },
  heading: { fontSize: 16, fontWeight: "600", color: "#f5f5f5", marginBottom: 4 },
  syncText: { fontSize: 11, color: "#737373" },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  card: {
    width: "47%",
    backgroundColor: "#0a0a0a",
    borderWidth: 1,
    borderColor: "#262626",
    borderRadius: 8,
    padding: 16,
    gap: 4,
  },
  cardPressed: { opacity: 0.6 },
  subjectLabel: {
    fontSize: 10,
    letterSpacing: 1.5,
    textTransform: "uppercase",
    color: "#737373",
  },
  level: { fontSize: 24, fontWeight: "700", color: "#4ade80" },
  xp: { fontSize: 12, color: "#737373" },
  errorWrap: { alignItems: "center", gap: 12, marginTop: 32 },
  errorText: { fontSize: 13, color: "#f87171", textAlign: "center" },
  retryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#404040",
  },
  retryText: { fontSize: 13, color: "#f5f5f5" },
});
