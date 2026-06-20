import { MagicLinkInput } from "@/components/auth/MagicLinkInput";
import { OAuthButton } from "@/components/auth/OAuthButton";
import { color } from "@/lib/theme";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";

export default function SignInScreen() {
  const [oauthError, setOauthError] = useState("");
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;

  const form = (
    <>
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
    </>
  );

  if (isLandscape) {
    return (
      <ScrollView contentContainerStyle={styles.landscapeContainer} keyboardShouldPersistTaps="handled">
        <View style={styles.landscapeLeft}>
          <Text style={styles.title}>Ninjademy</Text>
          <Text style={styles.subtitle}>Sign in to continue learning</Text>
        </View>
        <View style={styles.landscapeRight}>{form}</View>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <Text style={styles.title}>Ninjademy</Text>
        <Text style={styles.subtitle}>Sign in to continue learning</Text>
      </View>
      {form}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: color.bg,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 24,
    paddingVertical: 40,
  },
  landscapeContainer: {
    flexGrow: 1,
    flexDirection: "row",
    backgroundColor: color.bg,
    paddingHorizontal: 32,
    paddingVertical: 24,
    gap: 32,
    alignItems: "center",
  },
  landscapeLeft: {
    flex: 1,
    alignItems: "flex-start",
    justifyContent: "center",
    gap: 8,
  },
  landscapeRight: {
    flex: 1,
    gap: 16,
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
