import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { Subject } from "@ninjademy/types";
import { BELTS, getBeltIndexForLevel, getBeltDifficulty, readableTextOn } from "@/lib/belts";
import { getCurriculumTier } from "@/lib/curriculum";
import { useTheme, type Colors } from "@/lib/theme";

interface BeltPathProps {
  subject: Subject;
  currentLevel: number;
}

// Belt color is scoped to these node circles only, per DESIGN-kidzone.md §5 —
// it must never bleed into the surrounding screen's background or CTA.
export function BeltPath({ subject, currentLevel }: BeltPathProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const currentIndex = getBeltIndexForLevel(currentLevel);
  const [expanded, setExpanded] = useState<number | null>(currentIndex);

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {BELTS.map((belt, index) => {
          const status = index < currentIndex ? "earned" : index === currentIndex ? "current" : "locked";
          const iconColor = readableTextOn(belt.hex);
          return (
            <Pressable
              key={belt.name}
              onPress={() => setExpanded(expanded === index ? null : index)}
              accessibilityLabel={`${belt.name}${status === "earned" ? ", earned" : status === "current" ? ", your current belt" : ", locked"}`}
              style={styles.node}
            >
              <View
                style={[
                  styles.circle,
                  { backgroundColor: belt.hex, opacity: status === "locked" ? 0.35 : 1 },
                  status === "current" && { borderWidth: 3, borderColor: colors.levelUp },
                ]}
              >
                {status === "earned" && <Text style={[styles.glyph, { color: iconColor }]}>✓</Text>}
                {status === "locked" && <Text style={[styles.glyph, { color: iconColor }]}>🔒</Text>}
              </View>
              <Text style={[styles.label, status === "current" && { color: colors.levelUp }]}>
                {status === "current" ? "You" : belt.name.replace(" Belt", "")}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {expanded !== null && (
        <BeltInfo
          subject={subject}
          beltIndex={expanded}
          level={expanded === currentIndex ? currentLevel : expanded * 10 + 1}
          colors={colors}
        />
      )}
    </View>
  );
}

function BeltInfo({
  subject,
  beltIndex,
  level,
  colors,
}: {
  subject: Subject;
  beltIndex: number;
  level: number;
  colors: Colors;
}) {
  const belt = BELTS[beltIndex]!;
  const tier = getBeltDifficulty(level);
  const curriculum = getCurriculumTier(subject, tier);

  return (
    <View style={[styles2.info, { backgroundColor: colors.kidSurface, borderColor: colors.kidBorder }]}>
      <Text style={[styles2.title, { color: colors.kidText }]}>
        {belt.name} · Grade {curriculum.grade}
      </Text>
      <Text style={[styles2.topics, { color: colors.kidTextSecondary }]}>{curriculum.topics}</Text>
      <Text style={[styles2.description, { color: colors.textMuted }]}>{belt.description}</Text>
    </View>
  );
}

const styles2 = StyleSheet.create({
  info: { borderWidth: 1, borderRadius: 14, padding: 14 },
  title: { fontWeight: "800", fontSize: 14, marginBottom: 2 },
  topics: { fontSize: 12, marginBottom: 6 },
  description: { fontSize: 11 },
});

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    row: { gap: 10, paddingVertical: 4, paddingHorizontal: 2 },
    node: { alignItems: "center", gap: 4 },
    circle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: "center",
      justifyContent: "center",
    },
    glyph: { fontSize: 18, fontWeight: "800" },
    label: { fontSize: 10, fontWeight: "700", color: c.textMuted },
  });
