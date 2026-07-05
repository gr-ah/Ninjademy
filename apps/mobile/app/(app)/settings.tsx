import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/lib/store";
import { useTheme, type Colors } from "@/lib/theme";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function SettingsScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const userId = useAuthStore((s) => s.user?.id);

  // Gates the "haven't played today" mobile push (streak-reminder) — same
  // users.daily_reminder_opt_in column the web parent/student toggles use.
  const [reminderOptIn, setReminderOptIn] = useState(true);

  useEffect(() => {
    if (!userId) return;
    supabase
      .from("users")
      .select("daily_reminder_opt_in")
      .eq("id", userId)
      .single()
      .then(({ data }) => {
        if (data) setReminderOptIn(data.daily_reminder_opt_in);
      });
  }, [userId]);

  function toggleReminder(value: boolean) {
    if (!userId) return;
    setReminderOptIn(value);
    void supabase.from("users").update({ daily_reminder_opt_in: value }).eq("id", userId);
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

      <Pressable onPress={() => supabase.auth.signOut()} style={styles.signOut}>
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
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
  });
