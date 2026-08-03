import { useLocalSearchParams, useRouter } from "expo-router";
import { getRosterForClass } from "@/lib/queries/educator";
import type { RosterStudentRow } from "@/lib/queries/educator";
import { useEffect, useState, useCallback, useMemo } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useTheme, type Colors } from "@/lib/theme";

export default function ClassRosterScreen() {
  const { classId } = useLocalSearchParams<{ classId: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [roster, setRoster] = useState<RosterStudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!classId) return;
    setLoading(true);
    setError("");
    try {
      setRoster(await getRosterForClass(classId));
    } catch {
      setError("Could not load the roster.");
    } finally {
      setLoading(false);
    }
  }, [classId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back to classes">
        <Text style={styles.back}>‹ Classes</Text>
      </Pressable>

      <Pressable
        onPress={() =>
          router.push({ pathname: "/(educator)/classes/[classId]/add-student", params: { classId: classId! } })
        }
        style={styles.addBtn}
      >
        <Text style={styles.addBtnText}>+ Add student</Text>
      </Pressable>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.brand} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={load} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : !roster.length ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>No students yet.</Text>
        </View>
      ) : (
        roster.map((s) => (
          <View key={s.id} style={styles.row}>
            <View>
              <Text style={styles.rowTitle}>{s.name}</Text>
              <Text style={styles.rowSubtext}>{s.username}</Text>
            </View>
            {s.paused && <Text style={styles.pausedDot}>Paused</Text>}
          </View>
        ))
      )}
    </ScrollView>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    scroll: { flex: 1, backgroundColor: c.bg },
    container: { padding: 16, gap: 8 },
    back: { fontSize: 13, fontWeight: "600", color: c.textSecondary, marginBottom: 4 },
    addBtn: {
      alignSelf: "flex-start",
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 8,
      backgroundColor: c.brand,
      marginBottom: 8,
    },
    addBtnText: { fontSize: 13, fontWeight: "700", color: c.onBrand },
    center: { alignItems: "center", justifyContent: "center", gap: 12, paddingVertical: 32 },
    errorText: { color: c.error, fontSize: 13, textAlign: "center" },
    retryBtn: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: c.borderStrong,
    },
    retryText: { fontSize: 13, color: c.text },
    emptyText: { color: c.textMuted, fontSize: 13 },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 12,
      paddingHorizontal: 14,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
    },
    rowTitle: { fontSize: 14, fontWeight: "600", color: c.text },
    rowSubtext: { fontSize: 12, color: c.textMuted },
    pausedDot: { fontSize: 11, fontWeight: "600", color: c.error },
  });
