import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { supabase } from "@/lib/supabase";
import { useTheme, type Colors } from "@/lib/theme";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function SettingsScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <Text style={styles.heading}>Appearance</Text>
      <ThemeToggle fullWidth />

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
