import { MagicLinkInput } from "@/components/auth/MagicLinkInput";
import { OAuthButton } from "@/components/auth/OAuthButton";
import { color } from "@/lib/theme";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

export default function SignInScreen() {
  const [oauthError, setOauthError] = useState("");

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Ninjademy</Text>
        <Text style={styles.subtitle}>Sign in to continue learning</Text>
      </View>

      <MagicLinkInput />

      <View style={styles.divider}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>or</Text>
        <View style={styles.dividerLine} />
      </View>

      <View style={styles.buttons}>
        <OAuthButton provider="google" onError={setOauthError} />
        <OAuthButton provider="apple" onError={setOauthError} />
      </View>
      {oauthError ? <Text style={styles.error}>{oauthError}</Text> : null}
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
    gap: 24,
  },
  header: { alignItems: "center", gap: 8 },
  title: { fontSize: 36, fontWeight: "700", color: color.brand },
  subtitle: { fontSize: 14, color: color.textMuted },
  divider: { flexDirection: "row", alignItems: "center", width: "100%", gap: 10 },
  dividerLine: { flex: 1, height: 1, backgroundColor: color.border },
  dividerText: { fontSize: 12, color: color.textMuted },
  buttons: { width: "100%", gap: 12 },
  error: { fontSize: 13, color: color.error, textAlign: "center" },
});
