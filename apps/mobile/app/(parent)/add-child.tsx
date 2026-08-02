import { useMemo, useState } from "react";
import { useRouter } from "expo-router";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
} from "react-native";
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

export default function AddChildScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [birthMonth, setBirthMonth] = useState("");
  const [birthYear, setBirthYear] = useState("");
  const [beltIndices, setBeltIndices] = useState<Record<Subject, number>>(DEFAULT_BELT_INDICES);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    setError(null);
    if (!name.trim() || !username.trim() || !password) {
      setError("Name, username, and password are required.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    try {
      const authorization = await getAuthHeader();
      const startingLevels = Object.fromEntries(
        SUBJECTS.map((s) => [s, levelForBeltIndex(beltIndices[s])])
      ) as Record<Subject, number>;
      await apiFetch<{ ok: true }>("/api/parent/children", {
        method: "POST",
        headers: { "Content-Type": "application/json", authorization },
        body: JSON.stringify({
          name: name.trim(),
          username: username.trim(),
          password,
          birthMonth: birthMonth ? Number(birthMonth) : undefined,
          birthYear: birthYear ? Number(birthYear) : undefined,
          recoveryEmail: recoveryEmail.trim() || undefined,
          startingLevels,
        }),
      });
      router.replace("/(parent)/dashboard");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not create the account. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Cancel and go back">
        <Text style={styles.back}>‹ Cancel</Text>
      </Pressable>
      <Text style={styles.title}>Add a child</Text>

      <Text style={styles.label}>Name</Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder="Alex"
        placeholderTextColor={colors.textMuted}
        editable={!loading}
        accessibilityLabel="Name"
      />

      <Text style={styles.label}>Username</Text>
      <TextInput
        style={styles.input}
        value={username}
        onChangeText={setUsername}
        placeholder="alex_01"
        placeholderTextColor={colors.textMuted}
        autoCapitalize="none"
        editable={!loading}
        accessibilityLabel="Username"
      />
      <Text style={styles.hint}>3–20 letters, numbers, or underscores. Your child signs in with this.</Text>

      <Text style={styles.label}>Password</Text>
      <TextInput
        style={styles.input}
        value={password}
        onChangeText={setPassword}
        placeholder="At least 8 characters"
        placeholderTextColor={colors.textMuted}
        secureTextEntry
        editable={!loading}
        accessibilityLabel="Password"
      />

      <Text style={styles.label}>Recovery email (optional)</Text>
      <TextInput
        style={styles.input}
        value={recoveryEmail}
        onChangeText={setRecoveryEmail}
        placeholder="you@example.com"
        placeholderTextColor={colors.textMuted}
        keyboardType="email-address"
        autoCapitalize="none"
        editable={!loading}
        accessibilityLabel="Recovery email"
      />

      <Text style={styles.sectionHeading}>Date of birth (optional)</Text>
      <Text style={styles.label}>Birth month (1–12)</Text>
      <TextInput
        style={styles.input}
        value={birthMonth}
        onChangeText={setBirthMonth}
        placeholder="6"
        placeholderTextColor={colors.textMuted}
        keyboardType="number-pad"
        maxLength={2}
        editable={!loading}
        accessibilityLabel="Birth month"
      />
      <Text style={styles.label}>Birth year</Text>
      <TextInput
        style={styles.input}
        value={birthYear}
        onChangeText={setBirthYear}
        placeholder="2015"
        placeholderTextColor={colors.textMuted}
        keyboardType="number-pad"
        accessibilityLabel="Birth year"
        maxLength={4}
        editable={!loading}
      />

      <Text style={styles.sectionHeading}>Starting belts (optional)</Text>
      <Text style={styles.hint}>
        Only takes effect on a Ninjademy Pro plan — free accounts always start every subject at White Belt.
      </Text>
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
  });
