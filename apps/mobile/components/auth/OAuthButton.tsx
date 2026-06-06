import { supabase } from "@/lib/supabase";
import { FontAwesome } from "@expo/vector-icons";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

WebBrowser.maybeCompleteAuthSession();

interface OAuthButtonProps {
  provider: "google" | "apple";
  onError: (msg: string) => void;
}

export function OAuthButton({ provider, onError }: OAuthButtonProps) {
  const [loading, setLoading] = useState(false);
  const isGoogle = provider === "google";

  async function handlePress() {
    setLoading(true);
    onError("");
    try {
      const redirectTo = Linking.createURL("/auth/callback");
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo, skipBrowserRedirect: true },
      });
      if (error || !data.url) throw error ?? new Error("No OAuth URL returned");

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type === "success") {
        const parsed = Linking.parse(result.url);
        const code = parsed.queryParams?.["code"];
        if (typeof code === "string") {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) throw exchangeError;
        } else {
          const providerError =
            parsed.queryParams?.["error_description"] ??
            parsed.queryParams?.["error"];
          if (providerError) throw new Error(String(providerError));
          // No code and no error — code may have arrived in the URL fragment
          // (implicit flow) or the redirect shape was unexpected.
          throw new Error("Sign in incomplete — please try again");
        }
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Pressable
      onPress={handlePress}
      disabled={loading}
      style={({ pressed }) => [
        styles.base,
        isGoogle ? styles.google : styles.apple,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.inner}>
        {loading ? (
          <ActivityIndicator size="small" color={isGoogle ? "#171717" : "#f5f5f5"} />
        ) : (
          <FontAwesome
            name={provider}
            size={16}
            color={isGoogle ? "#171717" : "#f5f5f5"}
          />
        )}
        <Text style={[styles.label, isGoogle ? styles.labelDark : styles.labelLight]}>
          Continue with {isGoogle ? "Google" : "Apple"}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: "100%",
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  pressed: { opacity: 0.85 },
  inner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  google: { backgroundColor: "#ffffff" },
  apple: { backgroundColor: "#171717", borderWidth: 1, borderColor: "#404040" },
  label: { fontSize: 15, fontWeight: "500" },
  labelDark: { color: "#171717" },
  labelLight: { color: "#f5f5f5" },
});
