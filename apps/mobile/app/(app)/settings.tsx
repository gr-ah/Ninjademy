import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { ThemePreference } from "@ninjademy/types";
import { supabase } from "@/lib/supabase";
import { useThemeStore } from "@/lib/theme-store";
import { useTheme, type Colors } from "@/lib/theme";

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export default function SettingsScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const preference = useThemeStore((s) => s.preference);
  const setPreference = useThemeStore((s) => s.setPreference);

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <Text style={styles.heading}>Appearance</Text>
      <View style={styles.segment} accessibilityRole="radiogroup">
        {OPTIONS.map(({ value, label }) => {
          const active = preference === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              onPress={() => setPreference(value)}
              style={[styles.segmentBtn, active && styles.segmentBtnActive]}
            >
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable onPress={() => supabase.auth.signOut()} style={styles.signOut}>
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    scroll: { flex: 1, backgroundColor: c.bg },
    container: { padding: 16, gap: 16 },
    heading: {
      fontSize: 11,
      fontWeight: "700",
      letterSpacing: 1,
      textTransform: "uppercase",
      color: c.textMuted,
    },
    segment: {
      flexDirection: "row",
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 8,
      overflow: "hidden",
    },
    segmentBtn: { flex: 1, paddingVertical: 12, alignItems: "center", backgroundColor: c.surface },
    segmentBtnActive: { backgroundColor: c.brand },
    segmentText: { fontSize: 14, color: c.textSecondary },
    segmentTextActive: { color: c.onBrand, fontWeight: "600" },
    signOut: {
      marginTop: 8,
      paddingVertical: 12,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: c.borderStrong,
      alignItems: "center",
    },
    signOutText: { fontSize: 14, color: c.textMuted },
  });
