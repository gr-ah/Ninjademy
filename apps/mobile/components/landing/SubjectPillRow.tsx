import { ScrollView, StyleSheet, Text, View } from "react-native";

const PILLS = [
  { label: "🔢 Math",    bg: "#4ade80", text: "#14532d" },
  { label: "📖 Reading", bg: "#38bdf8", text: "#0c4a6e" },
  { label: "🔬 Science", bg: "#a78bfa", text: "#4c1d95" },
  { label: "✏️ Writing",  bg: "#fb7185", text: "#881337" },
  { label: "💻 Coding",  bg: "#fbbf24", text: "#78350f" },
] as const;

export function SubjectPillRow() {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {PILLS.map((p) => (
        <View key={p.label} style={[styles.pill, { backgroundColor: p.bg }]}>
          <Text style={[styles.pillText, { color: p.text }]}>{p.label}</Text>
        </View>
      ))}
      {/* Trailing spacer so the last pill is fully visible on Android */}
      <View style={{ width: 24 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 24,
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  pillText: {
    fontSize: 13,
    fontWeight: "800",
  },
});
