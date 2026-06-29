import { supabase } from "@/lib/supabase";
import { useTheme, type Colors } from "@/lib/theme";
import * as Linking from "expo-linking";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

export function MagicLinkInput() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  async function handleSend() {
    const trimmed = email.trim();
    if (!trimmed) return;
    setLoading(true);
    setError("");
    try {
      const redirectTo = Linking.createURL("/auth/callback");
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: trimmed,
        options: { emailRedirectTo: redirectTo, shouldCreateUser: true },
      });
      if (otpError) throw otpError;
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send magic link");
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <View style={styles.sentWrap}>
        <Text style={styles.sentText}>Check your email</Text>
        <Text style={styles.sentSub}>Tap the link in your inbox to sign in.</Text>
        <Pressable onPress={() => setSent(false)}>
          <Text style={styles.resend}>Send another link</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <TextInput
        style={styles.input}
        placeholder="Email address"
        placeholderTextColor={colors.textMuted}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="send"
        onSubmitEditing={handleSend}
      />
      <Pressable
        onPress={handleSend}
        disabled={loading || !email.trim()}
        style={({ pressed }) => [styles.btn, (pressed || loading || !email.trim()) && styles.btnDim]}
      >
        {loading ? (
          <ActivityIndicator size="small" color={colors.onBrand} />
        ) : (
          <Text style={styles.btnLabel}>Send magic link</Text>
        )}
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    wrap: { width: "100%", gap: 10 },
    input: {
      width: "100%",
      borderRadius: 8,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
      paddingVertical: 12,
      paddingHorizontal: 14,
      fontSize: 15,
      color: c.text,
    },
    btn: {
      width: "100%",
      backgroundColor: c.brand,
      borderRadius: 8,
      paddingVertical: 12,
      alignItems: "center",
    },
    btnDim: { opacity: 0.5 },
    btnLabel: { fontSize: 15, fontWeight: "600", color: c.onBrand },
    error: { fontSize: 13, color: c.error, textAlign: "center" },
    sentWrap: { alignItems: "center", gap: 8 },
    sentText: { fontSize: 16, fontWeight: "600", color: c.text },
    sentSub: { fontSize: 13, color: c.textMuted, textAlign: "center" },
    resend: { fontSize: 13, color: c.brand, marginTop: 4 },
  });
