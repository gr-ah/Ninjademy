import { useMemo, type ReactNode } from "react";
import { View, StyleSheet, useWindowDimensions } from "react-native";

const CELL = 64;

interface DojoBackgroundProps {
  /** Active subject's hex, e.g. SUBJECT_CONFIG[subject].color. */
  subjectHex: string;
  /** Current belt's hex, e.g. getBeltForLevel(level).hex. */
  beltHex: string;
  /** Base canvas colour — pass colors.kidBg from useTheme(). */
  bg: string;
  children: ReactNode;
}

/**
 * Reusable "dojo" backdrop: a faint tatami-mat grid tinted with the active
 * subject colour, framed with a thin belt-coloured border. No svg/gradient
 * lib required — built from plain Views so it needs no new dependency.
 *
 * Mirrors apps/web's .dojo-bg-tatami class (globals.css) and
 * design/mockups/dojo-bg-sample-1-tatami.html — same two inputs
 * (subject hue, belt hex), so it covers all 5 subjects x 10 belts.
 *
 * Belt colour is intentionally kept off the fill (border only), per
 * DESIGN-kidzone.md §5 — belt = badge/headband, never a background fill.
 */
export function DojoBackground({ subjectHex, beltHex, bg, children }: DojoBackgroundProps) {
  const { width, height } = useWindowDimensions();
  const cols = Math.ceil(width / CELL) + 1;
  const rows = Math.ceil(height / CELL) + 1;

  // The grid is static per (cols, rows, subjectHex) — memoized so the parent
  // screen's frequent re-renders (answer selection, timers, phase changes)
  // don't rebuild ~cols+rows Views every time.
  const grid = useMemo(
    () => (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {Array.from({ length: cols }).map((_, i) => (
          <View
            key={`v${i}`}
            style={[styles.vLine, { left: i * CELL, backgroundColor: `${subjectHex}1a` }]}
          />
        ))}
        {Array.from({ length: rows }).map((_, i) => (
          <View
            key={`h${i}`}
            style={[styles.hLine, { top: i * CELL, backgroundColor: `${subjectHex}1a` }]}
          />
        ))}
        <View style={[styles.glow, styles.glowTopLeft, { backgroundColor: `${subjectHex}29` }]} />
        <View style={[styles.glow, styles.glowBottomRight, { backgroundColor: `${subjectHex}1f` }]} />
      </View>
    ),
    [cols, rows, subjectHex]
  );

  return (
    <View style={[styles.root, { backgroundColor: bg, borderColor: `${beltHex}66` }]}>
      {grid}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, borderWidth: 2 },
  vLine: { position: "absolute", top: 0, bottom: 0, width: 2 },
  hLine: { position: "absolute", left: 0, right: 0, height: 2 },
  glow: { position: "absolute", width: 220, height: 220, borderRadius: 110 },
  glowTopLeft: { top: -80, left: -80 },
  glowBottomRight: { bottom: -80, right: -80 },
});
