import { useAuthStore } from "@/lib/store";
import { useRouter } from "expo-router";
import { getStaffSchool, getClassesForSchool } from "@/lib/queries/educator";
import type { SchoolRow, ClassRow } from "@/lib/queries/educator";
import { useEffect, useState, useCallback, useMemo } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useTheme, type Colors } from "@/lib/theme";

export default function ClassListScreen() {
  const user = useAuthStore((s) => s.user);
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [school, setSchool] = useState<SchoolRow | null>(null);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const s = await getStaffSchool(user.id);
      setSchool(s);
      setClasses(s && !s.disabled_at ? await getClassesForSchool(s.id) : []);
    } catch {
      setError("Could not load your classes.");
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    load();
  }, [load]);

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
        <Pressable onPress={load} style={styles.retryBtn}>
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  if (!school) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>No school found for your account.</Text>
      </View>
    );
  }

  if (school.disabled_at) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>
          Your school's access has been disabled. Contact Ninjademy support for help.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <Text style={styles.schoolName}>{school.name}</Text>
      {!classes.length ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>No classes yet.</Text>
          <Text style={styles.emptySubtext}>Create a class from the web dashboard.</Text>
        </View>
      ) : (
        classes.map((c) => (
          <Pressable
            key={c.id}
            onPress={() => router.push({ pathname: "/(educator)/classes/[classId]", params: { classId: c.id } })}
            style={styles.row}
          >
            <Text style={styles.rowTitle}>{c.name}</Text>
            <Text style={styles.rowSubtext}>
              {c.student_count} student{c.student_count === 1 ? "" : "s"}
            </Text>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    scroll: { flex: 1, backgroundColor: c.bg },
    container: { padding: 16, gap: 8 },
    center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 16 },
    errorText: { color: c.error, fontSize: 13, textAlign: "center" },
    emptyText: { color: c.text, fontSize: 14, fontWeight: "600" },
    emptySubtext: { color: c.textMuted, fontSize: 12 },
    retryBtn: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: c.borderStrong,
    },
    retryText: { fontSize: 13, color: c.text },
    schoolName: {
      fontSize: 11,
      fontWeight: "700",
      letterSpacing: 1,
      textTransform: "uppercase",
      color: c.textMuted,
      marginBottom: 4,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 14,
      paddingHorizontal: 14,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
    },
    rowTitle: { fontSize: 14, fontWeight: "600", color: c.text },
    rowSubtext: { fontSize: 12, color: c.textMuted },
  });
