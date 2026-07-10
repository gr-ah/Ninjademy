import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { CHUNK_SIZE } from "@/lib/belts";
import { useTheme, type Colors } from "@/lib/theme";

interface LevelPathProps {
  questionsPerLevel: number;
  firstAttemptsAnswered: number;
}

// Replaces the flat progress bar with a chunked node path — one circle per
// CHUNK_SIZE questions, matching the boss-question cadence. Purely a derived
// view of firstAttemptsAnswered; no new state to track.
export function LevelPath({ questionsPerLevel, firstAttemptsAnswered }: LevelPathProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const nodeCount = Math.ceil(questionsPerLevel / CHUNK_SIZE);
  const currentChunk = Math.min(Math.floor(firstAttemptsAnswered / CHUNK_SIZE), nodeCount - 1);
  const withinChunk = Math.min(firstAttemptsAnswered - currentChunk * CHUNK_SIZE, CHUNK_SIZE);

  return (
    <View style={styles.row} accessibilityRole="progressbar" accessibilityLabel="Progress toward leveling up">
      {Array.from({ length: nodeCount }, (_, i) => {
        const status = i < currentChunk ? "done" : i === currentChunk ? "current" : "locked";
        return (
          <View key={i} style={[styles.node, status === "locked" && styles.nodeLocked]}>
            {status === "done" && <Text style={styles.check}>✓</Text>}
            {status === "current" && (
              <View
                style={[
                  styles.fill,
                  {
                    width: `${Math.max((withinChunk / CHUNK_SIZE) * 100, 12)}%` as `${number}%`,
                    backgroundColor: colors.brand,
                  },
                ]}
              />
            )}
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    row: { flexDirection: "row", gap: 6 },
    node: {
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: c.kidBorder,
      overflow: "hidden",
      alignItems: "center",
      justifyContent: "center",
    },
    nodeLocked: { opacity: 0.5 },
    fill: { height: "100%" },
    check: { fontSize: 11, fontWeight: "800", color: c.onBrand },
  });
