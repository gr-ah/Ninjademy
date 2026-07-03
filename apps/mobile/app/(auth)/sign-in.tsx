import { MagicLinkInput } from "@/components/auth/MagicLinkInput";
import { OAuthButton } from "@/components/auth/OAuthButton";
import { StudentAuthForm } from "@/components/auth/StudentAuthForm";
import { SubjectPillRow } from "@/components/landing/SubjectPillRow";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useTheme, type Colors } from "@/lib/theme";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

type AudienceTab = "parent" | "student";

// 10 belt levels: white → yellow → orange → green → blue → purple → red → brown → black → gold
const BELT_COLORS = [
  "#f1f5f9", "#fbbf24", "#f97316", "#4ade80",
  "#38bdf8", "#a78bfa", "#ef4444", "#92400e", "#1e293b", "#ffd700",
];

export default function SignInScreen() {
  const [oauthError, setOauthError] = useState("");
  const [tab, setTab] = useState<AudienceTab>("parent");
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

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
    <View style={styles.root}>
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      {/* Logo row */}
      <View style={styles.logoRow}>
        <View style={styles.logoIcon}>
          <Text style={styles.logoEmoji}>🥷</Text>
        </View>
        <Text style={styles.logoText}>Ninjademy</Text>
      </View>

      {/* Live badge */}
      <View style={styles.liveBadge}>
        <Animated.View style={[styles.liveDot, { opacity: pulseAnim }]} />
        <Text style={styles.liveText}>Kids training right now</Text>
      </View>

      {/* Mascot — adaptive-icon has transparent bg, no borderRadius needed */}
      <Animated.Image
        source={require("../../assets/adaptive-icon.png")}
        style={[styles.mascot, { transform: [{ translateY: floatAnim }] }]}
        accessibilityLabel="Mochi the Ninjademy mascot"
      />

      {/* Belt level preview */}
      <View style={styles.beltRow}>
        {BELT_COLORS.map((bg, i) => (
          <View key={i} style={[styles.beltDot, { backgroundColor: bg }]} />
        ))}
      </View>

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
        <View style={styles.audienceTabs} accessibilityRole="tablist">
          {(["parent", "student"] as AudienceTab[]).map((t) => {
            const active = tab === t;
            return (
              <Pressable
                key={t}
                testID={`audience-tab-${t}`}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setTab(t)}
                style={[styles.audienceTab, active && styles.audienceTabActive]}
              >
                <Text style={[styles.audienceTabText, active && styles.audienceTabTextActive]}>
                  {t === "parent" ? "Parent" : "Student"}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {tab === "parent" ? (
          <>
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
          </>
        ) : (
          <StudentAuthForm />
        )}
      </View>

      <Text style={styles.fine}>
        {tab === "parent"
          ? "No account? We'll create one when you tap the link."
          : "Ask a parent to set up your account if you're under 13."}
      </Text>
    </ScrollView>

      {/* Top-right corner — theme switch, same as the in-app settings */}
      <View style={styles.themeToggle}>
        <ThemeToggle />
      </View>
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: c.kidBg,
  },
  themeToggle: {
    position: "absolute",
    top: 52,
    right: 16,
    zIndex: 10,
  },
  scroll: {
    flex: 1,
    backgroundColor: c.kidBg,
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
    backgroundColor: c.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  logoEmoji: {
    fontSize: 16,
    lineHeight: 20,
  },
  logoText: {
    fontSize: 20,
    fontWeight: "900",
    color: c.brand,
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
    backgroundColor: c.brand,
  },
  liveText: {
    fontSize: 11,
    fontWeight: "700",
    color: c.brand,
  },
  mascot: {
    width: 110,
    height: 110,
  },
  beltRow: {
    flexDirection: "row",
    gap: 5,
    alignItems: "center",
  },
  beltDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: c.kidBorder,
  },
  headlineWrap: {
    alignItems: "center",
    gap: 2,
    paddingHorizontal: 24,
  },
  h1White: {
    fontSize: 32,
    fontWeight: "900",
    color: c.kidText,
    textAlign: "center",
    letterSpacing: -0.5,
  },
  h1Green: {
    fontSize: 32,
    fontWeight: "900",
    color: c.brand,
    textAlign: "center",
    letterSpacing: -0.5,
  },
  pillsWrap: {
    width: "100%",
  },
  subtitle: {
    fontSize: 15,
    color: c.kidTextSecondary,
    textAlign: "center",
    lineHeight: 22,
    paddingHorizontal: 32,
  },
  formWrap: {
    width: "100%",
    paddingHorizontal: 24,
    gap: 12,
  },
  audienceTabs: {
    flexDirection: "row",
    gap: 4,
    borderWidth: 1,
    borderColor: c.kidBorder,
    borderRadius: 10,
    padding: 4,
  },
  audienceTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center",
  },
  audienceTabActive: {
    backgroundColor: c.brand,
  },
  audienceTabText: {
    fontSize: 13,
    fontWeight: "600",
    color: c.kidTextSecondary,
  },
  audienceTabTextActive: {
    color: c.onBrand,
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: c.kidBorder,
  },
  dividerText: {
    fontSize: 12,
    color: c.kidTextSecondary,
  },
  oauthWrap: {
    gap: 10,
  },
  error: {
    fontSize: 13,
    color: c.error,
    textAlign: "center",
  },
  fine: {
    fontSize: 12,
    color: c.kidTextSecondary,
    textAlign: "center",
    paddingHorizontal: 32,
  },
});
