import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/lib/store";
import { syncOfflineQueue } from "@/lib/sync";
import NetInfo from "@react-native-community/netinfo";
import { Slot, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

SplashScreen.preventAutoHideAsync();

// If onAuthStateChange never fires (offline, expired token), unblock after this delay.
const AUTH_TIMEOUT_MS = 3000;

export default function RootLayout() {
  // Fix: targeted selectors — RootLayout no longer re-renders on role updates.
  const isLoading = useAuthStore((s) => s.isLoading);
  const session = useAuthStore((s) => s.session);
  const setSession = useAuthStore((s) => s.setSession);
  const updateUserRole = useAuthStore((s) => s.updateUserRole);
  const router = useRouter();
  const segments = useSegments();
  // Fix: guard so SplashScreen.hideAsync() is only called once.
  const splashHidden = useRef(false);

  function hideSplash() {
    if (!splashHidden.current) {
      splashHidden.current = true;
      SplashScreen.hideAsync().catch(() => {});
    }
  }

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
              .select("role")
              .eq("id", sessionUserId)
              .single()
              .then(
                ({ data }) => {
                  if (
                    data?.role &&
                    useAuthStore.getState().session?.user.id === sessionUserId
                  ) {
                    updateUserRole(data.role as "student" | "parent" | "admin");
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

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Slot />
    </SafeAreaProvider>
  );
}
