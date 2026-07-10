import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { CHUNK_SIZE } from "@/lib/belts";
import { useTheme, type Colors } from "@/lib/theme";

interface LevelPathProps {
  questionsPerLevel: number;
  firstAttemptsAnswered: number;
}

type QuestionStatus = "done" | "current" | "locked";

const PAGE_SIZE = 10;

function statusFor(question: number, firstAttemptsAnswered: number): QuestionStatus {
  return question <= firstAttemptsAnswered ? "done" : question === firstAttemptsAnswered + 1 ? "current" : "locked";
}

// Paged in windows of PAGE_SIZE (clustered in groups of CHUNK_SIZE within a
// page) so node size never has to shrink to fit — tapping any node, including
// locked ones, previews its status below without ever revealing a future
// prompt/answer.
export function LevelPath({ questionsPerLevel, firstAttemptsAnswered }: LevelPathProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const current = Math.min(firstAttemptsAnswered + 1, questionsPerLevel);
  const totalPages = Math.ceil(questionsPerLevel / PAGE_SIZE);
  const currentPage = Math.floor((current - 1) / PAGE_SIZE);
  const [page, setPage] = useState(currentPage);
  const [selected, setSelected] = useState(current);

  // Re-follow the current question's page whenever it changes (i.e. on
  // advance) — a manually-paged/previewed node shouldn't stay pinned once
  // the student moves to a new question.
  useEffect(() => {
    setPage(currentPage);
    setSelected(current);
  }, [current, currentPage]);

  const status = statusFor(selected, firstAttemptsAnswered);
  const pageStart = page * PAGE_SIZE;
  const pageEnd = Math.min(pageStart + PAGE_SIZE, questionsPerLevel);
  const clusterCount = Math.ceil((pageEnd - pageStart) / CHUNK_SIZE);
  const showPager = totalPages > 1;

  return (
    <View>
      <View style={styles.row}>
        {Array.from({ length: clusterCount }, (_, c) => {
          const start = pageStart + c * CHUNK_SIZE + 1;
          const end = Math.min(start + CHUNK_SIZE - 1, pageEnd);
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
      </View>

      {showPager && (
        <View style={styles.pager}>
          <Pressable
            onPress={() => setPage((p) => p - 1)}
            disabled={page === 0}
            accessibilityLabel="Previous 10 questions"
            style={[styles.pagerBtn, page === 0 && styles.pagerBtnDisabled]}
          >
            <Text style={styles.pagerBtnText}>‹</Text>
          </Pressable>
          <View style={styles.dots}>
            {Array.from({ length: totalPages }, (_, p) => (
              <View key={p} style={[styles.dot, p === page && { backgroundColor: colors.brand }]} />
            ))}
          </View>
          <Pressable
            onPress={() => setPage((p) => p + 1)}
            disabled={page === totalPages - 1}
            accessibilityLabel="Next 10 questions"
            style={[styles.pagerBtn, page === totalPages - 1 && styles.pagerBtnDisabled]}
          >
            <Text style={styles.pagerBtnText}>›</Text>
          </Pressable>
        </View>
      )}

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
    row: { flexDirection: "row", alignItems: "flex-end", gap: 14, paddingVertical: 16, paddingHorizontal: 2 },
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
    pager: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
    pagerBtn: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: "#2e2a60",
      borderWidth: 1,
      borderColor: c.borderStrong,
      alignItems: "center",
      justifyContent: "center",
    },
    pagerBtnDisabled: { opacity: 0.3 },
    pagerBtnText: { fontSize: 11, color: c.textSecondary },
    dots: { flexDirection: "row", gap: 5 },
    dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: c.borderStrong },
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
