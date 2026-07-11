import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { Subject } from "@ninjademy/types";
import { getBeltForLevel, getBeltDifficulty } from "@/lib/belts";
import { CURRICULUM } from "@/lib/curriculum";
import { useTheme, type Colors } from "@/lib/theme";

interface BeltPathProps {
  subject: Subject;
  currentLevel: number;
}

type TierStatus = "completed" | "current" | "locked";

function statusFor(tier: number, currentTier: number): TierStatus {
  return tier < currentTier ? "completed" : tier === currentTier ? "current" : "locked";
}

// Belt color is scoped to the banner's accent border only, per DESIGN-kidzone.md §5 —
// it must never bleed into node fills, the background, or the CTA.
export function BeltPath({ subject, currentLevel }: BeltPathProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const belt = getBeltForLevel(currentLevel);
  const currentTier = getBeltDifficulty(currentLevel);
  const tiers = CURRICULUM[subject];
  const [selected, setSelected] = useState(currentTier);

  const selectedTier = tiers[selected - 1]!;
  const selectedStatus = statusFor(selected, currentTier);

  return (
    <View>
      <View style={[styles.banner, { borderLeftColor: belt.hex }]}>
        <Text style={styles.beltName}>{belt.name}</Text>
        <Text style={styles.beltDesc}>{belt.description}</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {tiers.map((tier) => {
          const status = statusFor(tier.tier, currentTier);
          return (
            <Pressable
              key={tier.tier}
              onPress={() => setSelected(tier.tier)}
              accessibilityLabel={`Tier ${tier.tier}, Grade ${tier.grade}${
                status === "locked" ? ", locked" : status === "current" ? ", current" : ", completed"
              }`}
              style={[
                styles.node,
                status === "completed" && styles.nodeCompleted,
                status === "current" && { backgroundColor: colors.levelUp },
                status === "locked" && styles.nodeLocked,
                selected === tier.tier && { borderColor: colors.levelUp },
                tier.tier % 2 === 1 && styles.nodeStaggered,
              ]}
            >
              <Text
                style={[
                  styles.nodeText,
                  status === "completed" && { color: "#4ade80" },
                  status === "current" && { color: "#3a2604" },
                ]}
              >
                {tier.tier}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.card}>
        <Text style={styles.cardGrade}>Grade {selectedTier.grade}</Text>
        <Text style={styles.cardTopics}>{selectedTier.topics}</Text>
        <Text style={styles.cardNote}>
          {selectedStatus === "locked"
            ? "🔒 Locked — reach this level to unlock"
            : selectedStatus === "current"
              ? "You are here"
              : "Completed"}
        </Text>
      </View>
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    banner: {
      borderLeftWidth: 4,
      backgroundColor: c.kidSurface,
      borderTopRightRadius: 12,
      borderBottomRightRadius: 12,
      padding: 12,
      marginBottom: 20,
    },
    beltName: { fontWeight: "800", fontSize: 15, color: c.kidText },
    beltDesc: { fontSize: 11.5, color: c.kidTextSecondary, marginTop: 2 },
    row: { alignItems: "flex-end", gap: 6, paddingVertical: 20, paddingHorizontal: 2 },
    node: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "#2e2a60",
      borderWidth: 2,
      borderColor: "transparent",
    },
    nodeStaggered: { transform: [{ translateY: -8 }] },
    nodeCompleted: { backgroundColor: "rgba(74,222,128,.16)" },
    nodeLocked: { opacity: 0.4 },
    nodeText: { fontSize: 11, fontWeight: "800", color: c.textMuted },
    card: {
      marginTop: 14,
      backgroundColor: c.kidSurface,
      borderWidth: 1,
      borderColor: c.borderStrong,
      borderRadius: 14,
      padding: 14,
    },
    cardGrade: { fontWeight: "800", fontSize: 14, color: c.kidText, marginBottom: 4 },
    cardTopics: { fontSize: 12, color: c.kidTextSecondary, marginBottom: 8 },
    cardNote: { fontSize: 11, color: c.textMuted },
  });
