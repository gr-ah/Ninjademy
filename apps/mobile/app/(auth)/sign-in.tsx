import { OAuthButton } from "@/components/auth/OAuthButton";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { color } from "@/lib/theme";

export default function SignInScreen() {
  const [error, setError] = useState("");

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Ninjademy</Text>
        <Text style={styles.subtitle}>Sign in to continue learning</Text>
      </View>
      <View style={styles.buttons}>
        <OAuthButton provider="google" onError={setError} />
        <OAuthButton provider="apple" onError={setError} />
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: color.bg,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 32,
  },
  header: { alignItems: "center", gap: 8 },
  title: { fontSize: 36, fontWeight: "700", color: color.brand },
  subtitle: { fontSize: 14, color: color.textMuted },
  buttons: { width: "100%", gap: 12 },
  error: { fontSize: 13, color: color.error, textAlign: "center" },
});
