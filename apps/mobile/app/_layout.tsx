import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/lib/store";
import { useThemeStore } from "@/lib/theme-store";
import { registerPushToken, routeFromNotification } from "@/lib/notifications";
import { syncOfflineQueue } from "@/lib/sync";
import { useTheme, type Colors } from "@/lib/theme";
import type { ThemePreference, User } from "@ninjademy/types";
import NetInfo from "@react-native-community/netinfo";
import * as Linking from "expo-linking";
import * as LocalAuthentication from "expo-local-authentication";
import * as Notifications from "expo-notifications";
import { Slot, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, AppState, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

SplashScreen.preventAutoHideAsync();

// If onAuthStateChange never fires (offline, expired token), unblock after this delay.
const AUTH_TIMEOUT_MS = 3000;

export default function RootLayout() {
  // Fix: targeted selectors — RootLayout no longer re-renders on role updates.
  const isLoading = useAuthStore((s) => s.isLoading);
  const session = useAuthStore((s) => s.session);
  const setSession = useAuthStore((s) => s.setSession);
  const applyProfile = useAuthStore((s) => s.applyProfile);
  const router = useRouter();
  const segments = useSegments();
  const role = useAuthStore((s) => s.user?.role);
  const needsOnboarding = useAuthStore((s) => s.needsOnboarding);
  // Fix: guard so SplashScreen.hideAsync() is only called once.
  const splashHidden = useRef(false);
  // Biometric gate: true when we have a restored session that hasn't been
  // confirmed by Face ID yet (cold-start only; new sign-ins skip the gate).
  const [biometricPending, setBiometricPending] = useState(false);
  const biometricTriggered = useRef(false);
  const { colors, scheme } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  function hideSplash() {
    if (!splashHidden.current) {
      splashHidden.current = true;
      SplashScreen.hideAsync().catch(() => {});
    }
  }

  // Trigger Face ID once when a restored session is first detected.
  useEffect(() => {
    if (isLoading || !session || biometricTriggered.current) return;
    biometricTriggered.current = true;

    (async () => {
      const hardware = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hardware || !enrolled) return; // device can't do biometrics — skip gate

      setBiometricPending(true);
      hideSplash();

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Unlock Ninjademy",
        fallbackLabel: "Use Passcode",
        cancelLabel: "Sign out",
      });

      if (result.success) {
        setBiometricPending(false);
      } else {
        // User cancelled or failed — sign them out so they re-authenticate properly.
        setBiometricPending(false);
        await supabase.auth.signOut();
      }
    })();
  }, [isLoading, session]);

  useEffect(() => {
    // Handle magic link deep links: ninjademy://auth/callback?code=...
    async function handleURL({ url }: { url: string }) {
      const parsed = Linking.parse(url);
      const code = parsed.queryParams?.["code"];
      if (typeof code === "string") {
        await supabase.auth.exchangeCodeForSession(code);
      }
    }
    Linking.getInitialURL().then((url) => { if (url) handleURL({ url }); });
    const linkSub = Linking.addEventListener("url", handleURL);
    return () => linkSub.remove();
  }, []);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
        if (session) {
          // Fix: capture session ID so a stale role fetch doesn't write onto a
          // different user's session (e.g. after a token refresh or sign-out/sign-in).
          const sessionUserId = session.user.id;
          // Defer the query out of the onAuthStateChange callback: supabase-js
          // holds its auth lock while dispatching, and queries await that same
          // lock via getSession() — querying synchronously here can deadlock
          // every later request (per supabase-js docs).
          setTimeout(() => {
            supabase
              .from("users")
              .select("role, theme, parent_id, birth_month, birth_year, username")
              .eq("id", sessionUserId)
              .single()
              .then(
                async ({ data }) => {
                  if (
                    data?.role &&
                    useAuthStore.getState().session?.user.id === sessionUserId
                  ) {
                    // Only students can be school-managed, and the RLS policy
                    // that allows this read (class_students: student can read
                    // own row) only ever returns this user's own row anyway —
                    // skip the extra round trip entirely for other roles.
                    const isSchoolManagedStudent =
                      data.role === "student"
                        ? await supabase
                            .from("class_students")
                            .select("class_id")
                            .eq("student_id", sessionUserId)
                            .limit(1)
                            .then((res) => !!res.data?.length, () => false)
                        : false;
                    applyProfile({
                      role: data.role as User["role"],
                      parentId: (data.parent_id as string | null) ?? null,
                      birthMonth: (data.birth_month as number | null) ?? null,
                      birthYear: (data.birth_year as number | null) ?? null,
                      username: (data.username as string | null) ?? null,
                      isSchoolManagedStudent,
                    });
                  }
                  if (data?.theme) {
                    useThemeStore.getState().hydrateFromServer(data.theme as ThemePreference);
                  }
                },
                () => {}, // Fix: swallow RLS/network errors — role defaults to 'student'.
              );
          }, 0);
        }
      }
    );

    // Fix: if Supabase is unreachable and onAuthStateChange never fires, force
    // isLoading to false after a timeout so the splash screen can hide.
    const timeout = setTimeout(() => {
      if (useAuthStore.getState().isLoading) setSession(null);
    }, AUTH_TIMEOUT_MS);

    return () => {
      subscription.unsubscribe();
      clearTimeout(timeout);
    };
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        supabase.auth.startAutoRefresh();
        // Covers reconnects NetInfo can't see (e.g. the API server was down).
        syncOfflineQueue();
      } else {
        supabase.auth.stopAutoRefresh();
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      if (state.isConnected && state.isInternetReachable !== false) {
        syncOfflineQueue();
      }
    });
    return unsubscribe;
  }, []);

  // Re-runs on relaunch too — Expo push tokens can rotate.
  const userId = session?.user.id ?? null;
  useEffect(() => {
    if (userId) registerPushToken(userId).catch(() => {});
  }, [userId]);

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      routeFromNotification(response.notification.request.content.data, router);
    });
    return () => sub.remove();
  }, []);

  // Cold-start tap: resolve after auth so the route guard's replace() lands first.
  const coldStartHandled = useRef(false);
  useEffect(() => {
    if (isLoading || !session || coldStartHandled.current) return;
    coldStartHandled.current = true;
    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) {
        routeFromNotification(response.notification.request.content.data, router);
      }
    });
  }, [isLoading, session]);

  useEffect(() => {
    if (isLoading) return;
    const inAuth = segments[0] === "(auth)";
    if (!session && !inAuth) {
      router.replace("/(auth)/sign-in");
    } else if (session && inAuth) {
      // Only bounce signed-in users out of the auth group — other groups
      // (e.g. game) are legitimate destinations.
      router.replace("/(app)/");
    }
    hideSplash(); // Fix: ref guard ensures this only hides once.
  }, [isLoading, session, segments]);

  // Gate self-signups that haven't told us their age yet (COPPA).
  useEffect(() => {
    if (isLoading || !session || !needsOnboarding) return;
    if (segments[0] === "onboarding") return;
    router.replace("/onboarding");
  }, [needsOnboarding, isLoading, session, segments]);

  // Route parents to their own dashboard once the async role fetch resolves.
  useEffect(() => {
    if (isLoading || !session || role !== "parent") return;
    const inParent = segments[0] === "(parent)";
    if (!inParent) router.replace("/(parent)/dashboard");
  }, [role, isLoading, session, segments]);

  // Route educators to their own class list once the async role fetch resolves.
  useEffect(() => {
    if (isLoading || !session || role !== "educator") return;
    const inEducator = segments[0] === "(educator)";
    if (!inEducator) router.replace("/(educator)/classes");
  }, [role, isLoading, session, segments]);

  return (
    <SafeAreaProvider>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      {biometricPending ? (
        <View style={styles.lockScreen}>
          <Text style={styles.lockTitle}>Ninjademy</Text>
          <ActivityIndicator color={colors.brand} style={{ marginTop: 24 }} />
          <Text style={styles.lockSub}>Waiting for Face ID…</Text>
        </View>
      ) : (
        <Slot />
      )}
    </SafeAreaProvider>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    lockScreen: {
      flex: 1,
      backgroundColor: c.bg,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    lockTitle: { fontSize: 32, fontWeight: "700", color: c.brand },
    lockSub: { fontSize: 14, color: c.textMuted, marginTop: 8 },
  });
