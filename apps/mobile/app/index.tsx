import { Text, View, StyleSheet } from "react-native";

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Kids Online Learning</Text>
      <Text style={styles.subtitle}>Scaffold ready.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0f0f0f",
    padding: 24,
    justifyContent: "center",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#4ade80",
  },
  subtitle: {
    marginTop: 8,
    fontSize: 14,
    color: "#737373",
  },
});
