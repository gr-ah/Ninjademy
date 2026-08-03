import { useMemo, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useTheme, type Colors } from "@/lib/theme";
import { apiFetch, getAuthHeader, ApiError } from "@/lib/game-api";
import { BeltPickerGroup } from "@/components/BeltPicker";
import { SUBJECTS } from "@/lib/subject-config";
import { levelForBeltIndex } from "@/lib/belts";
import type { Subject } from "@ninjademy/types";

const DEFAULT_BELT_INDICES: Record<Subject, number> = {
  math: 0,
  reading: 0,
  science: 0,
  writing: 0,
  coding: 0,
};

interface CreatedStudent {
  username: string;
  temporaryPassword: string;
}

export default function AddStudentScreen() {
  const { classId } = useLocalSearchParams<{ classId: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [name, setName] = useState("");
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [beltIndices, setBeltIndices] = useState<Record<Subject, number>>(DEFAULT_BELT_INDICES);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedStudent | null>(null);

  async function handleSubmit() {
    setError(null);
    if (!name.trim()) {
      setError("Name is required.");
      return;
    }
    setLoading(true);
    try {
      const authorization = await getAuthHeader();
      const startingLevels = Object.fromEntries(
        SUBJECTS.map((s) => [s, levelForBeltIndex(beltIndices[s])])
      ) as Record<Subject, number>;
      const result = await apiFetch<CreatedStudent>("/api/educator/students", {
        method: "POST",
        headers: { "Content-Type": "application/json", authorization },
        body: JSON.stringify({
          classId,
          name: name.trim(),
          recoveryEmail: recoveryEmail.trim() || undefined,
          startingLevels,
        }),
      });
      setCreated(result);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not create the account. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setCreated(null);
    setName("");
    setRecoveryEmail("");
    setBeltIndices(DEFAULT_BELT_INDICES);
  }

  if (created) {
    return (
      <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
        <Text style={styles.title}>Student account created</Text>
        <View style={styles.credentialBox}>
          <Text style={styles.credentialLabel}>Username</Text>
          <Text style={styles.credentialValue} selectable>
            {created.username}
          </Text>
          <Text style={styles.credentialLabel}>Temporary password</Text>
          <Text style={styles.credentialValue} selectable>
            {created.temporaryPassword}
          </Text>
          <Text style={styles.hint}>Share this with the student — it won&apos;t be shown again. Long-press to copy.</Text>
        </View>
        <Pressable style={styles.button} onPress={reset}>
          <Text style={styles.buttonText}>Add another student</Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Cancel and go back">
        <Text style={styles.back}>‹ Cancel</Text>
      </Pressable>
      <Text style={styles.title}>Add a student</Text>

      <Text style={styles.label}>Name</Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder="Ava Chen"
        placeholderTextColor={colors.textMuted}
        editable={!loading}
        accessibilityLabel="Name"
      />

      <Text style={styles.label}>Recovery email (optional)</Text>
      <TextInput
        style={styles.input}
        value={recoveryEmail}
        onChangeText={setRecoveryEmail}
        placeholder="student@example.com"
        placeholderTextColor={colors.textMuted}
        keyboardType="email-address"
        autoCapitalize="none"
        editable={!loading}
        accessibilityLabel="Recovery email"
      />
      <Text style={styles.hint}>A username and temporary password are generated automatically.</Text>

      <Text style={styles.sectionHeading}>Starting belts (optional)</Text>
      <BeltPickerGroup
        beltIndices={beltIndices}
        onChange={(subject, i) => setBeltIndices((prev) => ({ ...prev, [subject]: i }))}
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable style={[styles.button, loading && styles.buttonDisabled]} onPress={handleSubmit} disabled={loading}>
        <Text style={styles.buttonText}>{loading ? "Creating…" : "Create account"}</Text>
      </Pressable>
    </ScrollView>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    scroll: { flex: 1, backgroundColor: c.bg },
    container: { padding: 16, gap: 4, paddingBottom: 32 },
    back: { fontSize: 13, fontWeight: "600", color: c.textSecondary, marginBottom: 12 },
    title: { fontSize: 20, fontWeight: "800", color: c.text, marginBottom: 8 },
    label: { fontSize: 12, color: c.textSecondary, marginTop: 8 },
    hint: { fontSize: 11, color: c.textMuted },
    sectionHeading: {
      fontSize: 11,
      fontWeight: "700",
      letterSpacing: 1,
      textTransform: "uppercase",
      color: c.textMuted,
      marginTop: 16,
      marginBottom: 4,
    },
    input: {
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 16,
      color: c.text,
      backgroundColor: c.surface,
    },
    error: { fontSize: 13, color: c.error, marginTop: 12 },
    button: {
      marginTop: 16,
      paddingVertical: 14,
      borderRadius: 8,
      backgroundColor: c.brand,
      alignItems: "center",
    },
    buttonDisabled: { opacity: 0.5 },
    buttonText: { fontSize: 15, fontWeight: "700", color: c.onBrand },
    credentialBox: {
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 8,
      padding: 16,
      gap: 4,
      marginTop: 8,
    },
    credentialLabel: { fontSize: 11, color: c.textMuted, marginTop: 8 },
    credentialValue: { fontSize: 16, fontWeight: "700", color: c.text },
  });
