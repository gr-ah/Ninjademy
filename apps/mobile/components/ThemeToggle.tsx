import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import type { ThemePreference } from "@ninjademy/types";
import { useThemeStore } from "@/lib/theme-store";
import { useTheme, type Colors } from "@/lib/theme";

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

// fullWidth: segments stretch to fill (settings). Default is content-sized (landing corner).
export function ThemeToggle({
  fullWidth = false,
  style,
}: {
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const preference = useThemeStore((s) => s.preference);
  const setPreference = useThemeStore((s) => s.setPreference);

  return (
    <View style={[styles.segment, style]} accessibilityRole="radiogroup" accessibilityLabel="Color theme">
      {OPTIONS.map(({ value, label }) => {
        const active = preference === value;
        return (
          <Pressable
            key={value}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={label}
            onPress={() => setPreference(value)}
            style={[styles.btn, fullWidth && styles.btnFull, active && styles.btnActive]}
          >
            <Text style={[styles.text, active && styles.textActive]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    segment: {
      flexDirection: "row",
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 8,
      overflow: "hidden",
      backgroundColor: c.surface,
    },
    btn: { paddingVertical: 8, paddingHorizontal: 12, alignItems: "center", backgroundColor: c.surface },
    btnFull: { flex: 1, paddingVertical: 12 },
    btnActive: { backgroundColor: c.brand },
    text: { fontSize: 13, color: c.textSecondary },
    textActive: { color: c.onBrand, fontWeight: "600" },
  });
