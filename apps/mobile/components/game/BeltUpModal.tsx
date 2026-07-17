import { useMemo } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getBeltForLevel } from "@/lib/belts";
import { useTheme, type Colors } from "@/lib/theme";
import { BeltIcon } from "@/components/BeltIcon";

interface BeltUpModalProps {
  newLevel: number;
  xpEarned: number;
  onContinue: () => void;
}

// Mirrors apps/web/components/kid/belt-up-modal.tsx's celebration moment.
export function BeltUpModal({ newLevel, xpEarned, onContinue }: BeltUpModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const belt = getBeltForLevel(newLevel);

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onContinue}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={[styles.badge, { backgroundColor: colors.levelUp }]}>
            <Ionicons name="star" size={32} color={colors.onBrand} />
          </View>
          <Text style={styles.title}>Belt up!</Text>
          <Text style={styles.body}>You earned your {belt.name.toLowerCase()}!</Text>
          <BeltIcon color={belt.hex} size={28} />
          <Text style={[styles.xp, { color: colors.levelUp }]}>{`+${xpEarned} XP`}</Text>
          <Pressable
            onPress={onContinue}
            style={({ pressed }) => [styles.continueBtn, { backgroundColor: colors.brand }, pressed && styles.pressed]}
          >
            <Text style={[styles.continueText, { color: colors.onBrand }]}>Keep training</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,.72)",
      alignItems: "center",
      justifyContent: "center",
      padding: 20,
    },
    card: {
      width: "100%",
      maxWidth: 340,
      backgroundColor: c.surfaceRaised,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: c.borderStrong,
      padding: 28,
      alignItems: "center",
      gap: 10,
    },
    badge: {
      width: 64,
      height: 64,
      borderRadius: 32,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 4,
    },
    title: { fontSize: 26, fontWeight: "800", color: c.text },
    body: { fontSize: 13, color: c.textSecondary, textAlign: "center", marginBottom: 4 },
    xp: { fontSize: 26, fontWeight: "800", marginTop: 4, marginBottom: 8 },
    continueBtn: { paddingVertical: 14, paddingHorizontal: 32, borderRadius: 999, marginTop: 4 },
    continueText: { fontSize: 15, fontWeight: "700" },
    pressed: { opacity: 0.85 },
  });
