import { supabase } from "@/lib/supabase";
import { useTheme, type Colors } from "@/lib/theme";
import { isMinor } from "@/lib/age";
import { isValidUsername, parseLoginIdentifier } from "@/lib/username";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

type Mode = "signin" | "signup";

export function StudentAuthForm() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [mode, setMode] = useState<Mode>("signin");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [blockedMinor, setBlockedMinor] = useState(false);
  const [consentName, setConsentName] = useState("");
  const [consentParentEmail, setConsentParentEmail] = useState("");
  const [consentLoading, setConsentLoading] = useState(false);
  const [consentError, setConsentError] = useState("");
  const [consentSent, setConsentSent] = useState(false);

  const reset = (next: Mode) => {
    setMode(next);
    setError("");
    setBlockedMinor(false);
  };

  const handleSignIn = async () => {
    const { email } = parseLoginIdentifier(identifier);
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) setError("Wrong username/email or password.");
  };

  const handleSignUp = async () => {
    const parsed = parseLoginIdentifier(identifier);
    if (parsed.kind === "username" && !isValidUsername(parsed.username)) {
      setError("Usernames are 3–20 letters, numbers, or underscores.");
      return;
    }

    const m = Number(month);
    const y = Number(year);
    const validBirth =
      Number.isInteger(m) && m >= 1 && m <= 12 &&
      Number.isInteger(y) && y >= 1900 && y <= new Date().getFullYear();
    if (!validBirth) {
      setError("Enter a valid birth month and year.");
      return;
    }
    if (isMinor(m, y)) {
      // Pre-fill name from username so the consent form doesn't start blank.
      if (parsed.kind === "username") setConsentName(parsed.username);
      setBlockedMinor(true);
      return;
    }

    if (parsed.kind === "username") {
      const availability = await supabase.rpc("username_available", {
        candidate: parsed.username,
      });
      if ((availability.data as boolean | null) === false) {
        setError("That username is taken — try another.");
        return;
      }
    }

    const name = parsed.kind === "username" ? parsed.username : parsed.email.split("@")[0];
    const { error: signUpError } = await supabase.auth.signUp({
      email: parsed.email,
      password,
      options: {
        data: {
          ...(parsed.kind === "username" ? { username: parsed.username } : {}),
          birth_month: m,
          birth_year: y,
          name,
        },
      },
    });
    if (signUpError) {
      setError(
        /registered|exists/i.test(signUpError.message)
          ? "That username/email is already taken."
          : signUpError.message
      );
    }
  };

  const handleSubmit = async () => {
    setError("");
    setLoading(true);
    try {
      if (mode === "signin") await handleSignIn();
      else await handleSignUp();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleConsentSubmit = async () => {
    setConsentError("");
    if (!consentName.trim()) {
      setConsentError("Enter your first name.");
      return;
    }
    setConsentLoading(true);
    // Signed-out invoke: the edge function's no-account branch skips the
    // account lookup/delete it does for the authenticated onboarding path.
    const { error: fnError } = await supabase.functions.invoke("request-child-consent", {
      body: {
        childName: consentName.trim(),
        birthMonth: Number(month),
        birthYear: Number(year),
        parentEmail: consentParentEmail.trim(),
      },
    });
    setConsentLoading(false);
    if (fnError) {
      setConsentError("Could not send the request. Check the email and try again.");
      return;
    }
    setConsentSent(true);
  };

  if (blockedMinor) {
    if (consentSent) {
      return (
        <View style={styles.wrap}>
          <Text style={styles.title}>We&apos;ve emailed your parent</Text>
          <Text style={styles.body}>
            Ask them to open the email and approve your account. Once they do, they&apos;ll set
            up your login.
          </Text>
          <Pressable
            onPress={() => { setBlockedMinor(false); setConsentSent(false); reset("signin"); }}
          >
            <Text style={styles.link}>Back to sign in</Text>
          </Pressable>
        </View>
      );
    }
    return (
      <View style={styles.wrap}>
        <Text style={styles.body}>
          You need a parent or guardian to set up your account. Enter their email and
          we&apos;ll ask them to approve.
        </Text>
        <TextInput
          testID="student-consent-name"
          style={styles.input}
          value={consentName}
          onChangeText={setConsentName}
          placeholder="Your first name"
          placeholderTextColor={colors.textMuted}
          editable={!consentLoading}
        />
        <TextInput
          testID="student-consent-parent-email"
          style={styles.input}
          value={consentParentEmail}
          onChangeText={setConsentParentEmail}
          placeholder="Parent or guardian email"
          placeholderTextColor={colors.textMuted}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!consentLoading}
        />
        {consentError ? <Text style={styles.error}>{consentError}</Text> : null}
        <Pressable
          testID="student-consent-submit"
          style={({ pressed }) => [styles.btn, (pressed || consentLoading) && styles.btnDim]}
          onPress={handleConsentSubmit}
          disabled={consentLoading}
        >
          {consentLoading ? (
            <ActivityIndicator size="small" color={colors.onBrand} />
          ) : (
            <Text style={styles.btnLabel}>Ask my parent</Text>
          )}
        </Pressable>
        <Pressable onPress={() => { setBlockedMinor(false); reset("signup"); }} disabled={consentLoading}>
          <Text style={styles.link}>Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.tabs} accessibilityRole="tablist">
        {(["signin", "signup"] as Mode[]).map((m) => {
          const active = mode === m;
          return (
            <Pressable
              key={m}
              testID={`student-auth-tab-${m}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => reset(m)}
              style={[styles.tab, active && styles.tabActive]}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {m === "signin" ? "Sign in" : "Create account"}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <TextInput
        testID="student-auth-identifier"
        style={styles.input}
        placeholder="Username or email"
        placeholderTextColor={colors.textMuted}
        value={identifier}
        onChangeText={setIdentifier}
        autoCapitalize="none"
        autoCorrect={false}
        editable={!loading}
      />
      <TextInput
        testID="student-auth-password"
        style={styles.input}
        placeholder={mode === "signup" ? "Password (8+ characters)" : "Password"}
        placeholderTextColor={colors.textMuted}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        editable={!loading}
      />

      {mode === "signup" && (
        <View style={styles.row}>
          <TextInput
            testID="student-auth-month"
            style={[styles.input, styles.rowInput]}
            placeholder="Birth month"
            placeholderTextColor={colors.textMuted}
            value={month}
            onChangeText={setMonth}
            keyboardType="number-pad"
            maxLength={2}
            editable={!loading}
          />
          <TextInput
            testID="student-auth-year"
            style={[styles.input, styles.rowInput]}
            placeholder="Birth year"
            placeholderTextColor={colors.textMuted}
            value={year}
            onChangeText={setYear}
            keyboardType="number-pad"
            maxLength={4}
            editable={!loading}
          />
        </View>
      )}

      <Pressable
        testID="student-auth-submit"
        style={({ pressed }) => [styles.btn, (pressed || loading) && styles.btnDim]}
        onPress={handleSubmit}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator size="small" color={colors.onBrand} />
        ) : (
          <Text style={styles.btnLabel}>{mode === "signin" ? "Sign in" : "Create account"}</Text>
        )}
      </Pressable>

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    wrap: { width: "100%", gap: 10 },
    tabs: { flexDirection: "row", gap: 4, marginBottom: 2 },
    tab: {
      flex: 1,
      paddingVertical: 8,
      borderRadius: 8,
      alignItems: "center",
      backgroundColor: c.surface,
    },
    tabActive: { backgroundColor: c.brand },
    tabText: { fontSize: 12, fontWeight: "600", color: c.textSecondary },
    tabTextActive: { color: c.onBrand },
    input: {
      width: "100%",
      borderRadius: 8,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
      paddingVertical: 12,
      paddingHorizontal: 14,
      fontSize: 15,
      color: c.text,
    },
    row: { flexDirection: "row", gap: 10 },
    rowInput: { flex: 1 },
    btn: {
      width: "100%",
      backgroundColor: c.brand,
      borderRadius: 8,
      paddingVertical: 12,
      alignItems: "center",
    },
    btnDim: { opacity: 0.5 },
    btnLabel: { fontSize: 15, fontWeight: "600", color: c.onBrand },
    error: { fontSize: 13, color: c.error, textAlign: "center" },
    link: { fontSize: 13, color: c.brand, textAlign: "center", marginTop: 4 },
    title: { fontSize: 16, fontWeight: "700", color: c.text, textAlign: "center" },
    body: { fontSize: 13, color: c.textSecondary, textAlign: "center", lineHeight: 19 },
  });
