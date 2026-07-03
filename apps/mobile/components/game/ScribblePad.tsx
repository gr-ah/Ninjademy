import { useMemo, useRef, useState } from "react";
import { PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useTheme, type Colors } from "@/lib/theme";

interface ScribblePadProps {
  onClose: () => void;
}

const INK_COLOR = "#1e1b3a";
const STROKE_WIDTH = 3;

// Free-hand scratch pad for working out a problem — always a plain white
// page + dark ink (like a physical notepad), independent of light/dark theme,
// so the kid's marks stay legible either way. Mirrors apps/web's
// components/game/scribble-pad.tsx (canvas there, SVG path here).
export function ScribblePad({ onClose }: ScribblePadProps) {
  const { colors } = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const styles = useMemo(() => makeStyles(colors, windowHeight), [colors, windowHeight]);

  const [paths, setPaths] = useState<string[]>([]);
  const [currentPath, setCurrentPath] = useState("");
  const currentPathRef = useRef("");

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        const { locationX, locationY } = e.nativeEvent;
        currentPathRef.current = `M${locationX.toFixed(1)},${locationY.toFixed(1)}`;
        setCurrentPath(currentPathRef.current);
      },
      onPanResponderMove: (e) => {
        const { locationX, locationY } = e.nativeEvent;
        currentPathRef.current += ` L${locationX.toFixed(1)},${locationY.toFixed(1)}`;
        setCurrentPath(currentPathRef.current);
      },
      onPanResponderRelease: () => {
        if (currentPathRef.current) setPaths((prev) => [...prev, currentPathRef.current]);
        currentPathRef.current = "";
        setCurrentPath("");
      },
    })
  ).current;

  function handleClear() {
    setPaths([]);
    currentPathRef.current = "";
    setCurrentPath("");
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Scribble pad</Text>
        <View style={styles.headerActions}>
          <Pressable onPress={handleClear} hitSlop={8}>
            <Text style={styles.actionText}>Clear</Text>
          </Pressable>
          <Pressable onPress={onClose} hitSlop={8}>
            <Text style={[styles.actionText, styles.doneText]}>Done</Text>
          </Pressable>
        </View>
      </View>
      <View style={styles.canvas} {...panResponder.panHandlers}>
        <Svg style={StyleSheet.absoluteFill}>
          {paths.map((d, i) => (
            <Path key={i} d={d} stroke={INK_COLOR} strokeWidth={STROKE_WIDTH} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          ))}
          {currentPath ? (
            <Path d={currentPath} stroke={INK_COLOR} strokeWidth={STROKE_WIDTH} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          ) : null}
        </Svg>
      </View>
    </View>
  );
}

const makeStyles = (c: Colors, windowHeight: number) =>
  StyleSheet.create({
    wrap: { height: windowHeight * 0.5, gap: 8 },
    headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    title: { fontSize: 13, fontWeight: "700", color: c.textSecondary },
    headerActions: { flexDirection: "row", gap: 16 },
    actionText: { fontSize: 13, fontWeight: "700", color: c.textSecondary },
    doneText: { color: c.brand },
    canvas: {
      flex: 1,
      backgroundColor: "#ffffff",
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.border,
      overflow: "hidden",
    },
  });
