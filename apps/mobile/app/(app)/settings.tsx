import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/lib/store";
import { useTheme, type Colors } from "@/lib/theme";
import { ThemeToggle } from "@/components/ThemeToggle";
import { apiFetch, getAuthHeader, ApiError } from "@/lib/game-api";
import { isMinor } from "@/lib/age";
import { useSoundStore } from "@/lib/sound-store";

const API_URL = process.env["EXPO_PUBLIC_API_URL"] ?? "http://localhost:3000";

const LEGAL_LINKS = [
  { label: "Terms and Conditions", path: "/terms" },
  { label: "Privacy Policy", path: "/privacy" },
  { label: "Refund Policy", path: "/refund-policy" },
] as const;

export default function SettingsScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const userId = useAuthStore((s) => s.user?.id);
  const [deleting, setDeleting] = useState(false);

  // Gates the "haven't played today" mobile push (streak-reminder) — same
  // users.daily_reminder_opt_in column the web parent/student toggles use.
  const [reminderOptIn, setReminderOptIn] = useState(true);

  // Account-deletion eligibility. Not on the auth store (applyProfile never
  // spreads parentId onto `user`), so fetched directly here like reminderOptIn.
  const [isParent, setIsParent] = useState(false);
  const [isEligibleStudent, setIsEligibleStudent] = useState(false);

  const soundMuted = useSoundStore((s) => s.muted);
  const toggleSoundMuted = useSoundStore((s) => s.toggleMute);

  useEffect(() => {
    if (!userId) return;
    supabase
      .from("users")
      .select("daily_reminder_opt_in, role, parent_id, birth_month, birth_year")
      .eq("id", userId)
      .single()
      .then(({ data }) => {
        if (!data) return;
        setReminderOptIn(data.daily_reminder_opt_in);
        setIsParent(data.role === "parent");
        // Self-delete is only offered to an unlinked, over-13 student — a
        // linked account is removed via the parent's removeChild flow instead.
        setIsEligibleStudent(
          data.role === "student" &&
          !data.parent_id &&
          !!data.birth_month &&
          !!data.birth_year &&
          !isMinor(data.birth_month, data.birth_year)
        );
      });
  }, [userId]);

  function toggleReminder(value: boolean) {
    if (!userId) return;
    setReminderOptIn(value);
    void supabase.from("users").update({ daily_reminder_opt_in: value }).eq("id", userId);
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    try {
      const authorization = await getAuthHeader();
      const path = isParent ? "/api/parent/delete-account" : "/api/student/delete-account";
      await apiFetch<{ ok: true }>(path, {
        method: "POST",
        headers: { "Content-Type": "application/json", authorization },
      });
      await supabase.auth.signOut();
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
      Alert.alert("Couldn't delete account", message);
    } finally {
      setDeleting(false);
    }
  }

  function confirmDeleteAccount() {
    Alert.alert(
      "Delete account",
      isParent
        ? "This cannot be undone. You must remove all children first."
        : "This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete permanently", style: "destructive", onPress: handleDeleteAccount },
      ]
    );
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <Text style={styles.heading}>Appearance</Text>
      <ThemeToggle fullWidth />

      <Text style={styles.heading}>Notifications</Text>
      <View style={styles.row}>
        <Text style={styles.rowText}>Daily practice reminder</Text>
        <Switch
          value={reminderOptIn}
          onValueChange={toggleReminder}
          trackColor={{ false: colors.border, true: colors.brand }}
        />
      </View>

      <Text style={styles.heading}>Sound</Text>
      <View style={styles.row}>
        <Text style={styles.rowText}>Game sounds</Text>
        <Switch
          value={!soundMuted}
          onValueChange={toggleSoundMuted}
          trackColor={{ false: colors.border, true: colors.brand }}
        />
      </View>

      <Text style={styles.heading}>Legal</Text>
      {LEGAL_LINKS.map(({ label, path }) => (
        <Pressable
          key={path}
          onPress={() => WebBrowser.openBrowserAsync(`${API_URL}${path}`)}
          style={styles.row}
        >
          <Text style={styles.rowText}>{label}</Text>
        </Pressable>
      ))}

      <Pressable onPress={() => supabase.auth.signOut()} style={styles.signOut}>
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>

      {(isParent || isEligibleStudent) && (
        <>
          <Text style={styles.heading}>Danger zone</Text>
          <Pressable onPress={confirmDeleteAccount} disabled={deleting} style={styles.deleteAccount}>
            <Text style={styles.deleteAccountText}>
              {deleting ? "Deleting…" : "Delete account"}
            </Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    scroll: { flex: 1, backgroundColor: c.bg },
    container: { padding: 16, gap: 16 },
    heading: {
      fontSize: 11,
      fontWeight: "700",
      letterSpacing: 1,
      textTransform: "uppercase",
      color: c.textMuted,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 4,
    },
    rowText: { fontSize: 14, color: c.text },
    signOut: {
      marginTop: 8,
      paddingVertical: 12,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: c.borderStrong,
      alignItems: "center",
    },
    signOutText: { fontSize: 14, color: c.textMuted },
    deleteAccount: {
      paddingVertical: 12,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: c.error,
      alignItems: "center",
    },
    deleteAccountText: { fontSize: 14, color: c.error },
  });
