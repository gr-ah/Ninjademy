import { useAuthStore } from "@/lib/store";
import { Stack, useRouter } from "expo-router";
import { useEffect, useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme, type Colors } from "@/lib/theme";

export default function EducatorLayout() {
  const user = useAuthStore((s) => s.user);
  const roleResolved = useAuthStore((s) => s.roleResolved);
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  // Wait for the async role fetch to complete before redirecting — the store
  // defaults to "student" until applyProfile fires, so we'd bounce an
  // educator back to (app) on every cold start without this guard.
  useEffect(() => {
    if (roleResolved && user && user.role !== "educator") router.replace("/(app)/");
  }, [roleResolved, user?.role]);

  return (
    <View style={styles.root}>
      <SafeAreaView edges={["top"]} style={styles.headerWrap}>
        <View style={styles.header}>
          <Text style={styles.brand}>Ninjademy</Text>
          <Text style={styles.label}>Educator</Text>
        </View>
      </SafeAreaView>
      <Stack screenOptions={{ headerShown: false }} />
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.bg },
    headerWrap: { backgroundColor: c.bg, borderBottomWidth: 1, borderBottomColor: c.border },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    brand: { fontSize: 14, fontWeight: "600", color: c.brand },
    label: { fontSize: 12, color: c.textMuted },
  });
