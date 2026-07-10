import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { CHUNK_SIZE } from "@/lib/belts";
import { useTheme, type Colors } from "@/lib/theme";

interface LevelPathProps {
  questionsPerLevel: number;
  firstAttemptsAnswered: number;
}

type QuestionStatus = "done" | "current" | "locked";

function statusFor(question: number, firstAttemptsAnswered: number): QuestionStatus {
  return question <= firstAttemptsAnswered ? "done" : question === firstAttemptsAnswered + 1 ? "current" : "locked";
}

// One node per question, clustered in groups of CHUNK_SIZE for scannability —
// tapping any node (including locked ones) previews its status below; it
// never reveals a future prompt/answer, only done/current/locked.
export function LevelPath({ questionsPerLevel, firstAttemptsAnswered }: LevelPathProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const current = Math.min(firstAttemptsAnswered + 1, questionsPerLevel);
  const [selected, setSelected] = useState(current);

  // Re-follow the current question whenever it changes (i.e. on advance) —
  // a manually-previewed node shouldn't stay pinned across questions.
  useEffect(() => {
    setSelected(current);
  }, [current]);

  const status = statusFor(selected, firstAttemptsAnswered);
  const clusterCount = Math.ceil(questionsPerLevel / CHUNK_SIZE);

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {Array.from({ length: clusterCount }, (_, c) => {
          const start = c * CHUNK_SIZE + 1;
          const end = Math.min(start + CHUNK_SIZE - 1, questionsPerLevel);
          const items = Array.from({ length: end - start + 1 }, (_, i) => start + i);
          return (
            <View key={c} style={[styles.cluster, c < clusterCount - 1 && styles.clusterDivider]}>
              {items.map((q) => {
                const st = statusFor(q, firstAttemptsAnswered);
                return (
                  <Pressable
                    key={q}
                    onPress={() => setSelected(q)}
                    accessibilityLabel={`Question ${q}${
                      st === "locked" ? ", locked" : st === "current" ? ", current" : ", completed"
                    }`}
                    style={[
                      styles.node,
                      st === "done" && styles.nodeDone,
                      st === "current" && { backgroundColor: colors.levelUp },
                      st === "locked" && styles.nodeLocked,
                      selected === q && { borderColor: colors.levelUp },
                      q % 2 === 1 && styles.nodeStaggered,
                    ]}
                  >
                    <Text
                      style={[
                        styles.nodeText,
                        st === "done" && { color: "#4ade80" },
                        st === "current" && { color: "#3a2604" },
                      ]}
                    >
                      {q}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          );
        })}
      </ScrollView>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Question {selected}</Text>
        <Text style={styles.cardNote}>
          {status === "locked"
            ? `🔒 Locked — answer question ${selected - 1} to unlock`
            : status === "current"
              ? "You're here"
              : "Completed"}
        </Text>
      </View>
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    row: { gap: 14, paddingVertical: 16, paddingHorizontal: 2 },
    cluster: { flexDirection: "row", alignItems: "flex-end", gap: 5 },
    clusterDivider: { borderRightWidth: 1, borderRightColor: c.borderStrong, paddingRight: 10 },
    node: {
      width: 24,
      height: 24,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "#2e2a60",
      borderWidth: 2,
      borderColor: "transparent",
    },
    nodeStaggered: { transform: [{ translateY: -5 }] },
    nodeDone: { backgroundColor: "rgba(74,222,128,.16)" },
    nodeLocked: { opacity: 0.4 },
    nodeText: { fontSize: 9.5, fontWeight: "800", color: c.textMuted },
    card: {
      marginTop: 12,
      backgroundColor: c.kidSurface,
      borderWidth: 1,
      borderColor: c.borderStrong,
      borderRadius: 14,
      padding: 10,
    },
    cardTitle: { fontWeight: "800", fontSize: 13, color: c.kidText, marginBottom: 3 },
    cardNote: { fontSize: 11, color: c.kidTextSecondary },
  });
