import { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/lib/store";
import { useTheme, type Colors } from "@/lib/theme";
import { isMinor } from "@/lib/age";

type Intent = "student" | "parent";

export default function OnboardingScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const user = useAuthStore((s) => s.user);
  const applyProfile = useAuthStore((s) => s.applyProfile);

  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [intent, setIntent] = useState<Intent>("student");
  const [childName, setChildName] = useState("");
  const [parentEmail, setParentEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [minorStep, setMinorStep] = useState(false);
  const [sent, setSent] = useState(false);

  const m = Number(month);
  const y = Number(year);
  const validBirth =
    Number.isInteger(m) && m >= 1 && m <= 12 &&
    Number.isInteger(y) && y >= 1900 && y <= new Date().getFullYear();

  const handleAgeSubmit = async () => {
    setError(null);
    if (!validBirth) {
      setError("Enter a valid month (1–12) and year.");
      return;
    }
    if (isMinor(m, y)) {
      setMinorStep(true);
      return;
    }
    if (!user) return;
    setLoading(true);
    const { error: updateError } = await supabase
      .from("users")
      .update({
        birth_month: m,
        birth_year: y,
        ...(intent === "parent" ? { role: "parent" } : {}),
      })
      .eq("id", user.id);
    setLoading(false);
    if (updateError) {
      setError("Could not save. Please try again.");
      return;
    }
    applyProfile({
      role: intent,
      parentId: null,
      birthMonth: m,
      birthYear: y,
      username: user.username ?? null,
    });
    router.replace(intent === "parent" ? "/(parent)/dashboard" : "/(app)/");
  };

  const handleConsentSubmit = async () => {
    setError(null);
    if (!childName.trim()) {
      setError("Enter your first name.");
      return;
    }
    setLoading(true);
    const { error: fnError } = await supabase.functions.invoke("request-child-consent", {
      body: { childName: childName.trim(), birthMonth: m, birthYear: y, parentEmail: parentEmail.trim() },
    });
    setLoading(false);
    if (fnError) {
      setError("Could not send the request. Check the email and try again.");
      return;
    }
    setSent(true);
  };

  if (sent) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>We&apos;ve emailed your parent</Text>
        <Text style={styles.body}>
          Ask your parent or guardian to open the email and approve your account. They&apos;ll
          set up your login.
        </Text>
        <Pressable
          style={styles.button}
          onPress={async () => { await supabase.auth.signOut(); router.replace("/(auth)/sign-in"); }}
        >
          <Text style={styles.buttonText}>Back to sign in</Text>
        </Pressable>
      </View>
    );
  }

  if (minorStep) {
    return (
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Ask a parent</Text>
        <Text style={styles.body}>
          You need a parent or guardian to set up your account. Enter their email and we&apos;ll
          ask them to approve.
        </Text>
        <Text style={styles.label}>Your first name</Text>
        <TextInput
          style={styles.input}
          value={childName}
          onChangeText={setChildName}
          placeholder="Alex"
          placeholderTextColor={colors.textMuted}
          editable={!loading}
        />
        <Text style={styles.label}>Parent or guardian email</Text>
        <TextInput
          style={styles.input}
          value={parentEmail}
          onChangeText={setParentEmail}
          placeholder="parent@example.com"
          placeholderTextColor={colors.textMuted}
          keyboardType="email-address"
          autoCapitalize="none"
          editable={!loading}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable style={[styles.button, loading && styles.buttonDisabled]} onPress={handleConsentSubmit} disabled={loading}>
          <Text style={styles.buttonText}>{loading ? "Sending…" : "Ask my parent"}</Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Welcome to Ninjademy</Text>
      <Text style={styles.body}>Tell us when you were born so we can set things up correctly.</Text>

      <Text style={styles.label}>Birth month (1–12)</Text>
      <TextInput
        style={styles.input}
        value={month}
        onChangeText={setMonth}
        placeholder="6"
        placeholderTextColor={colors.textMuted}
        keyboardType="number-pad"
        maxLength={2}
        editable={!loading}
      />
      <Text style={styles.label}>Birth year</Text>
      <TextInput
        style={styles.input}
        value={year}
        onChangeText={setYear}
        placeholder="2015"
        placeholderTextColor={colors.textMuted}
        keyboardType="number-pad"
        maxLength={4}
        editable={!loading}
      />

      <Text style={styles.label}>I&apos;m setting up Ninjademy as a…</Text>
      <View style={styles.segment} accessibilityRole="radiogroup">
        {(["student", "parent"] as Intent[]).map((value) => {
          const active = intent === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              onPress={() => setIntent(value)}
              style={[styles.segmentBtn, active && styles.segmentBtnActive]}
            >
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                {value === "student" ? "Learner" : "Parent"}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable style={[styles.button, loading && styles.buttonDisabled]} onPress={handleAgeSubmit} disabled={loading}>
        <Text style={styles.buttonText}>{loading ? "Saving…" : "Continue"}</Text>
      </Pressable>
    </ScrollView>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    container: { flexGrow: 1, backgroundColor: c.bg, padding: 24, gap: 10, justifyContent: "center" },
    title: { fontSize: 22, fontWeight: "800", color: c.text },
    body: { fontSize: 14, color: c.textSecondary, marginBottom: 8, lineHeight: 20 },
    label: { fontSize: 12, color: c.textMuted, marginTop: 8 },
    input: {
      borderWidth: 1,
      borderColor: c.borderStrong,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 16,
      color: c.text,
      backgroundColor: c.surface,
    },
    segment: { flexDirection: "row", borderWidth: 1, borderColor: c.border, borderRadius: 8, overflow: "hidden" },
    segmentBtn: { flex: 1, paddingVertical: 12, alignItems: "center", backgroundColor: c.surface },
    segmentBtnActive: { backgroundColor: c.brand },
    segmentText: { fontSize: 14, color: c.textSecondary },
    segmentTextActive: { color: c.onBrand, fontWeight: "600" },
    error: { fontSize: 13, color: c.error, marginTop: 4 },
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
