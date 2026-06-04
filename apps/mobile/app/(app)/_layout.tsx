import { useAuthStore } from "@/lib/store";
import { Stack } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function AppLayout() {
  const user = useAuthStore((s) => s.user);

  return (
    <View style={styles.root}>
      <SafeAreaView edges={["top"]} style={styles.headerWrap}>
        <View style={styles.header}>
          <Text style={styles.brand}>KOL</Text>
          <Text style={styles.email}>{user?.email}</Text>
        </View>
      </SafeAreaView>
      <Stack screenOptions={{ headerShown: false }} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0f0f0f" },
  headerWrap: { backgroundColor: "#0f0f0f", borderBottomWidth: 1, borderBottomColor: "#262626" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  brand: { fontSize: 14, fontWeight: "600", color: "#4ade80" },
  email: { fontSize: 12, color: "#737373" },
});
