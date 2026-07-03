import { useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import type { Subject } from "@ninjademy/types";
import { BELTS, LEVELS_PER_BELT, getBeltIndexForLevel } from "@/lib/belts";
import { resetSubjectLevel } from "@/lib/game-api";
import { useTheme, type Colors } from "@/lib/theme";

interface SubjectResetModalProps {
  subject: Subject;
  currentLevel: number;
  onClose: () => void;
  onReset: () => void;
}

export function SubjectResetModal({ subject, currentLevel, onClose, onReset }: SubjectResetModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const reachedBelts = BELTS.slice(0, getBeltIndexForLevel(currentLevel) + 1);
  const [confirmIndex, setConfirmIndex] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm() {
    if (confirmIndex === null) return;
    setLoading(true);
    setError(null);
    try {
      const targetLevel = confirmIndex * LEVELS_PER_BELT + 1;
      await resetSubjectLevel(subject, targetLevel);
      onReset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          {confirmIndex === null ? (
            <>
              <Text style={styles.title}>Reset progress</Text>
              <Text style={styles.body}>
                Pick a belt to restart from. You&apos;ll go back to level 1 of that belt with 0 XP — this can&apos;t be undone.
              </Text>
              <View style={styles.beltList}>
                {reachedBelts.map((belt, i) => (
                  <Pressable
                    key={belt.name}
                    onPress={() => setConfirmIndex(i)}
                    style={({ pressed }) => [styles.beltRow, pressed && styles.pressed]}
                  >
                    <Text style={styles.beltName}>{belt.name}</Text>
                    <Text style={styles.beltAction}>Reset here</Text>
                  </Pressable>
                ))}
              </View>
              <Pressable onPress={onClose} style={({ pressed }) => [styles.cancelBtn, pressed && styles.pressed]}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.title}>Are you sure?</Text>
              <Text style={styles.body}>
                Resetting to {reachedBelts[confirmIndex]!.name} sets your level back to Lv 1 of that belt and your XP to 0. This can&apos;t be undone.
              </Text>
              {error && <Text style={styles.error}>{error}</Text>}
              <View style={styles.confirmRow}>
                <Pressable
                  onPress={() => setConfirmIndex(null)}
                  disabled={loading}
                  style={({ pressed }) => [styles.backBtn, (pressed || loading) && styles.pressed]}
                >
                  <Text style={styles.backText}>Back</Text>
                </Pressable>
                <Pressable
                  onPress={handleConfirm}
                  disabled={loading}
                  style={({ pressed }) => [styles.resetBtn, (pressed || loading) && styles.pressed]}
                >
                  <Text style={styles.resetText}>{loading ? "Resetting…" : "Reset"}</Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,.6)",
      alignItems: "center",
      justifyContent: "center",
      padding: 20,
    },
    card: {
      width: "100%",
      maxWidth: 360,
      backgroundColor: c.surfaceRaised,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.border,
      padding: 24,
    },
    title: { fontSize: 18, fontWeight: "800", color: c.text, marginBottom: 6 },
    body: { fontSize: 13, color: c.textSecondary, lineHeight: 19, marginBottom: 16 },
    beltList: { gap: 8, marginBottom: 16 },
    beltRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
    },
    beltName: { fontSize: 14, fontWeight: "700", color: c.text },
    beltAction: { fontSize: 12, color: c.textMuted },
    cancelBtn: { alignItems: "center", paddingVertical: 10 },
    cancelText: { fontSize: 13, fontWeight: "700", color: c.textMuted },
    error: { fontSize: 12, color: c.error, marginBottom: 12 },
    confirmRow: { flexDirection: "row", gap: 8 },
    backBtn: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 12,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.borderStrong,
    },
    backText: { fontSize: 14, fontWeight: "700", color: c.text },
    resetBtn: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 12,
      borderRadius: 999,
      backgroundColor: c.error,
    },
    resetText: { fontSize: 14, fontWeight: "700", color: "#fff" },
    pressed: { opacity: 0.7 },
  });
