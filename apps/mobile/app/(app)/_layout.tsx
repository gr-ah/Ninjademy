import { useAuthStore } from "@/lib/store";
import { Link, Stack } from "expo-router";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme, type Colors } from "@/lib/theme";

export default function AppLayout() {
  const user = useAuthStore((s) => s.user);
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <View style={styles.root}>
      <SafeAreaView edges={["top"]} style={styles.headerWrap}>
        <View style={styles.header}>
          <Text style={styles.brand}>Ninjademy</Text>
          <View style={styles.right}>
            <Text style={styles.email} numberOfLines={1}>
              {user?.email}
            </Text>
            <Link href="/(app)/leaderboard" asChild>
              <Pressable hitSlop={8} accessibilityLabel="Leaderboard">
                <Text style={styles.settings}>🏆</Text>
              </Pressable>
            </Link>
            <Link href="/(app)/hall-of-fame" asChild>
              <Pressable hitSlop={8} accessibilityLabel="Hall of Fame">
                <Text style={styles.settings}>🥋</Text>
              </Pressable>
            </Link>
            <Link href="/(app)/settings" asChild>
              <Pressable hitSlop={8} accessibilityLabel="Settings">
                <Text style={styles.settings}>⚙</Text>
              </Pressable>
            </Link>
          </View>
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
    right: { flexDirection: "row", alignItems: "center", gap: 12, flexShrink: 1 },
    email: { fontSize: 12, color: c.textMuted, flexShrink: 1 },
    settings: { fontSize: 18, color: c.textSecondary },
  });
