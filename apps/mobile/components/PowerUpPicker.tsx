import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme, type Colors } from "@/lib/theme";
import type { PowerUp } from "@/lib/game-api";

interface PowerUpPickerProps {
  allowSkipWrong: boolean;
  loading: boolean;
  onSelect: (powerUp: PowerUp) => void;
}

// Shown before a "boss" question (every CHUNK_SIZE-th first attempt in a
// level). The server independently re-derives boss-eligibility before
// honoring either choice — see apps/web/app/api/sessions/[id]/answer and hint.
export function PowerUpPicker({ allowSkipWrong, loading, onSelect }: PowerUpPickerProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Boss question!</Text>
      <Text style={styles.subtitle}>Pick a power-up before you answer.</Text>
      <Pressable onPress={() => onSelect("double_xp")} disabled={loading} style={[styles.btn, { backgroundColor: colors.brand }]}>
        <Text style={[styles.btnText, { color: colors.onBrand }]}>⚡ Double XP</Text>
      </Pressable>
      {allowSkipWrong && (
        <Pressable onPress={() => onSelect("skip_wrong")} disabled={loading} style={[styles.btn, { backgroundColor: colors.kidSurface }]}>
          <Text style={[styles.btnText, { color: colors.kidText }]}>
            {loading ? "Loading…" : "🎯 Skip one wrong answer"}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    card: {
      backgroundColor: c.kidSurface,
      borderWidth: 1,
      borderColor: c.kidBorder,
      borderRadius: 18,
      padding: 24,
      alignItems: "center",
      gap: 14,
    },
    title: { fontWeight: "800", fontSize: 20, color: c.levelUp },
    subtitle: { fontSize: 13, color: c.kidTextSecondary },
    btn: {
      width: "100%",
      minHeight: 56,
      borderRadius: 999,
      alignItems: "center",
      justifyContent: "center",
    },
    btnText: { fontSize: 15, fontWeight: "700" },
  });
