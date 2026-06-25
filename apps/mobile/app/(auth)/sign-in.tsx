import { MagicLinkInput } from "@/components/auth/MagicLinkInput";
import { OAuthButton } from "@/components/auth/OAuthButton";
import { SubjectPillRow } from "@/components/landing/SubjectPillRow";
import { color } from "@/lib/theme";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

export default function SignInScreen() {
  const [oauthError, setOauthError] = useState("");

  const floatAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -8,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.3,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      {/* Logo row */}
      <View style={styles.logoRow}>
        <Image
          source={require("../../assets/icon.png")}
          style={styles.logoIcon}
          accessibilityLabel="Mochi the Ninjademy mascot"
        />
        <Text style={styles.logoText}>Ninjademy</Text>
      </View>

      {/* Live badge */}
      <View style={styles.liveBadge}>
        <Animated.View style={[styles.liveDot, { opacity: pulseAnim }]} />
        <Text style={styles.liveText}>Kids training right now</Text>
      </View>

      {/* Mascot */}
      <Animated.Image
        source={require("../../assets/icon.png")}
        style={[styles.mascot, { transform: [{ translateY: floatAnim }] }]}
        accessibilityLabel="Mochi the Ninjademy mascot"
      />

      {/* Headlines */}
      <View style={styles.headlineWrap}>
        <Text style={styles.h1White}>Learn like a ninja.</Text>
        <Text style={styles.h1Green}>Level up for real.</Text>
      </View>

      {/* Subject pills */}
      <View style={styles.pillsWrap}>
        <SubjectPillRow />
      </View>

      {/* Subtitle */}
      <Text style={styles.subtitle}>
        5 subjects. 10 belt levels. Questions that adapt to your child&apos;s pace.
      </Text>

      {/* Auth form */}
      <View style={styles.formWrap}>
        <MagicLinkInput />

        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or</Text>
          <View style={styles.dividerLine} />
        </View>

        <View style={styles.oauthWrap}>
          <OAuthButton provider="google" onError={setOauthError} />
          <OAuthButton provider="apple" onError={setOauthError} />
        </View>

        {oauthError ? <Text style={styles.error}>{oauthError}</Text> : null}
      </View>

      <Text style={styles.fine}>
        No account? We&apos;ll create one when you tap the link.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: color.kidBg,
  },
  container: {
    flexGrow: 1,
    alignItems: "center",
    paddingTop: 56,
    paddingBottom: 48,
    gap: 20,
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  logoIcon: {
    width: 28,
    height: 28,
    borderRadius: 6,
  },
  logoText: {
    fontSize: 20,
    fontWeight: "900",
    color: color.brand,
    letterSpacing: -0.3,
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(74,222,128,0.08)",
    borderWidth: 1,
    borderColor: "rgba(74,222,128,0.2)",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: color.brand,
  },
  liveText: {
    fontSize: 11,
    fontWeight: "700",
    color: color.brand,
  },
  mascot: {
    width: 90,
    height: 90,
    borderRadius: 20,
  },
  headlineWrap: {
    alignItems: "center",
    gap: 2,
    paddingHorizontal: 24,
  },
  h1White: {
    fontSize: 32,
    fontWeight: "900",
    color: color.kidText,
    textAlign: "center",
    letterSpacing: -0.5,
  },
  h1Green: {
    fontSize: 32,
    fontWeight: "900",
    color: color.brand,
    textAlign: "center",
    letterSpacing: -0.5,
  },
  pillsWrap: {
    width: "100%",
  },
  subtitle: {
    fontSize: 15,
    color: color.kidTextSecondary,
    textAlign: "center",
    lineHeight: 22,
    paddingHorizontal: 32,
  },
  formWrap: {
    width: "100%",
    paddingHorizontal: 24,
    gap: 12,
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: color.kidBorder,
  },
  dividerText: {
    fontSize: 12,
    color: color.kidTextSecondary,
  },
  oauthWrap: {
    gap: 10,
  },
  error: {
    fontSize: 13,
    color: color.error,
    textAlign: "center",
  },
  fine: {
    fontSize: 12,
    color: color.kidTextSecondary,
    textAlign: "center",
    paddingHorizontal: 32,
  },
});
