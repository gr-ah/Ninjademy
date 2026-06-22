import { useAuthStore } from "@/lib/store";
import { Stack, useRouter } from "expo-router";
import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { color } from "@/lib/theme";

export default function ParentLayout() {
  const user = useAuthStore((s) => s.user);
  const roleResolved = useAuthStore((s) => s.roleResolved);
  const router = useRouter();

  // Wait for the async role fetch to complete before redirecting — the store
  // defaults to "student" until updateUserRole fires, so we'd bounce a parent
  // back to (app) on every cold start without this guard.
  useEffect(() => {
    if (roleResolved && user && user.role !== "parent") router.replace("/(app)/");
  }, [roleResolved, user?.role]);

  return (
    <View style={styles.root}>
      <SafeAreaView edges={["top"]} style={styles.headerWrap}>
        <View style={styles.header}>
          <Text style={styles.brand}>Ninjademy</Text>
          <Text style={styles.label}>Parent</Text>
        </View>
      </SafeAreaView>
      <Stack screenOptions={{ headerShown: false }} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  headerWrap: { backgroundColor: color.bg, borderBottomWidth: 1, borderBottomColor: color.border },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  brand: { fontSize: 14, fontWeight: "600", color: color.brand },
  label: { fontSize: 12, color: color.textMuted },
});
