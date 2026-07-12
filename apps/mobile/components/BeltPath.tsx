import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import type { Subject } from "@ninjademy/types";
import { BELTS, getBeltIndexForLevel, getBeltDifficulty, readableTextOn } from "@/lib/belts";
import { getCurriculumTier } from "@/lib/curriculum";
import { useTheme, type Colors } from "@/lib/theme";

interface BeltPathProps {
  subject: Subject;
  currentLevel: number;
}

type BeltStatus = "earned" | "current" | "locked";

// Node sizing bounds + row padding — matches the web BeltPath's fill-the-row
// approach. A horizontal ScrollView's content container sizes to fit its
// children rather than the viewport (unlike a plain flex row on web), so
// there's no CSS-only way to make nodes grow-to-fill here — instead the row's
// measured width (via onLayout) drives an explicit computed node size below.
const NODE_MIN = 30;
const NODE_MAX = 40;
const NODE_GAP = 8;
const ROW_PADDING = 6;

function statusFor(index: number, currentIndex: number): BeltStatus {
  return index < currentIndex ? "earned" : index === currentIndex ? "current" : "locked";
}

// Zig-zag stagger: even indices (0-based) lift up, matching the same
// alternating-offset pattern used by the in-game Level Path.
function isStaggered(index: number): boolean {
  return index % 2 === 0;
}

function CheckIcon({ color }: { color: string }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Path d="M20 6 9 17l-5-5" stroke={color} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function LockIcon({ color }: { color: string }) {
  return (
    <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
      <Rect x={5} y={11} width={14} height={9} rx={2} stroke={color} strokeWidth={2.4} />
      <Path d="M8 11V7a4 4 0 0 1 8 0v4" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}

// Belt color fills the banner's accent border AND the path nodes below —
// per DESIGN-kidzone.md §5's belt-badge exception (see §10: "belt path...
// next belt in full color"). It must never bleed into the page background
// or the CTA.
//
// Web's Black Stripe node renders a diagonal stripe pattern (matching the
// landing page); mobile falls back to solid near-black (belt.hex) since no
// gradient/SVG-pattern dependency is available here yet.
export function BeltPath({ subject, currentLevel }: BeltPathProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const currentIndex = getBeltIndexForLevel(currentLevel);
  const belt = BELTS[currentIndex]!;
  const [selected, setSelected] = useState(currentIndex);
  const [rowWidth, setRowWidth] = useState(0);

  // Grows nodes to fill the row (so they span its full width instead of
  // clumping left with empty space on the right) up to NODE_MAX, and shrinks
  // no smaller than NODE_MIN — the ScrollView's native horizontal scroll is
  // the fallback if even the minimum doesn't fit. Defaults to NODE_MAX before
  // the first layout measurement to avoid a flash of zero-size nodes.
  const nodeSize =
    rowWidth === 0
      ? NODE_MAX
      : Math.min(
          NODE_MAX,
          Math.max(NODE_MIN, (rowWidth - ROW_PADDING * 2 - NODE_GAP * (BELTS.length - 1)) / BELTS.length)
        );
  const onRowLayout = (e: LayoutChangeEvent) => setRowWidth(e.nativeEvent.layout.width);

  const selectedBelt = BELTS[selected]!;
  const selectedStatus = statusFor(selected, currentIndex);
  // Black Belt (last index) spans two curriculum tiers by within-belt level —
  // use the real currentLevel when previewing the current belt so the split
  // resolves correctly; any other belt only ever needs its first level.
  const selectedLevel = selected === currentIndex ? currentLevel : selected * 10 + 1;
  const selectedTier = getCurriculumTier(subject, getBeltDifficulty(selectedLevel));

  return (
    <View>
      <View style={[styles.banner, { borderLeftColor: belt.hex }]}>
        <Text style={styles.beltName}>{belt.name}</Text>
        <Text style={styles.beltDesc}>{belt.description}</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        onLayout={onRowLayout}
        contentContainerStyle={[styles.row, { flexGrow: 1, justifyContent: "center" }]}
      >
        {BELTS.map((b, index) => {
          const status = statusFor(index, currentIndex);
          const iconColor = readableTextOn(b.hex);
          return (
            <Pressable
              key={b.name}
              onPress={() => setSelected(index)}
              accessibilityLabel={`${b.name}${
                status === "locked" ? ", locked" : status === "current" ? ", current" : ", earned"
              }`}
              style={[
                styles.node,
                { width: nodeSize, height: nodeSize, borderRadius: nodeSize / 2, backgroundColor: b.hex },
                status === "locked" && styles.nodeLocked,
                status === "current" && { borderColor: colors.levelUp, borderWidth: 3 },
                selected === index && status !== "current" && { borderColor: colors.levelUp },
                isStaggered(index) && styles.nodeStaggered,
              ]}
            >
              {status === "earned" && <CheckIcon color={iconColor} />}
              {status === "locked" && <LockIcon color={iconColor} />}
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.card}>
        <Text style={styles.cardGrade}>
          {selectedBelt.name} · Grade {selectedTier.grade}
        </Text>
        <Text style={styles.cardTopics}>{selectedTier.topics}</Text>
        <Text style={styles.cardNote}>
          {selectedStatus === "locked"
            ? `🔒 Locked — finish ${belt.name} to unlock`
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
    row: { alignItems: "flex-end", gap: NODE_GAP, paddingVertical: 22, paddingHorizontal: ROW_PADDING },
    node: {
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: "transparent",
    },
    nodeStaggered: { transform: [{ translateY: -8 }] },
    nodeLocked: { opacity: 0.4 },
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
