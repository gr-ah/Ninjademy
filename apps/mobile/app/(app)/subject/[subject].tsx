import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import type { Subject } from "@ninjademy/types";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/lib/store";
import { SUBJECT_CONFIG } from "@/lib/subject-config";
import { DojoBackground } from "@/components/DojoBackground";
import { BeltPath } from "@/components/BeltPath";
import { useTheme, type Colors } from "@/lib/theme";

export default function SubjectDetailScreen() {
  const { subject } = useLocalSearchParams<{ subject: Subject }>();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [currentLevel, setCurrentLevel] = useState(1);
  const [hasOpenSession, setHasOpenSession] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !subject) return;
    let cancelled = false;
    Promise.all([
      supabase.from("subject_levels").select("level").eq("user_id", user.id).eq("subject", subject).maybeSingle(),
      supabase.from("game_sessions").select("id").eq("user_id", user.id).eq("subject", subject).is("ended_at", null).maybeSingle(),
    ]).then(([levelRes, sessionRes]) => {
      if (cancelled) return;
      setCurrentLevel(levelRes.data?.level ?? 1);
      setHasOpenSession(!!sessionRes.data);
      setLoading(false);
    }).catch(() => {
      // Offline: this screen is just a preview — the game screen already has
      // its own offline resume path (cached batch in MMKV), so don't block
      // getting there just because this display query failed.
      if (cancelled) return;
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [user?.id, subject]);

  if (!subject) return null;
  const config = SUBJECT_CONFIG[subject];

  return (
    <DojoBackground subjectHex={config.color} beltHex={colors.brand} bg={colors.kidBg}>
      <ScrollView contentContainerStyle={styles.container}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>‹ Back to dojo</Text>
        </Pressable>

        <Text style={styles.title}>{config.label}</Text>
        <Text style={styles.subtitle}>Your path to Black Belt</Text>

        {loading ? (
          <ActivityIndicator color={colors.brand} style={{ marginTop: 24 }} />
        ) : (
          <>
            <BeltPath subject={subject} currentLevel={currentLevel} />
            <Pressable
              onPress={() => router.push({ pathname: "/(game)/[subject]", params: { subject } })}
              style={styles.cta}
            >
              <Text style={styles.ctaText}>{hasOpenSession ? "Continue training" : "Start training"}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </DojoBackground>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    container: { padding: 16, paddingTop: 24, gap: 4 },
    back: { fontSize: 13, fontWeight: "700", color: c.kidTextSecondary, marginBottom: 12 },
    title: { fontWeight: "800", fontSize: 24, color: c.kidText },
    subtitle: { fontSize: 13, color: c.kidTextSecondary, marginBottom: 20 },
    cta: {
      marginTop: 24,
      minHeight: 56,
      borderRadius: 999,
      backgroundColor: c.brand,
      alignItems: "center",
      justifyContent: "center",
    },
    ctaText: { fontSize: 16, fontWeight: "700", color: c.onBrand },
  });
