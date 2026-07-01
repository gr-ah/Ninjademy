"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase-browser";
import { parseBirthInput, isMinor } from "@/lib/age";
import { isValidUsername, parseLoginIdentifier } from "@/lib/username";
import { createPendingChildSignupUnauth } from "@/app/consent/actions";

type Mode = "signin" | "signup";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 100 }, (_, i) => CURRENT_YEAR - i);

const inputClass =
  "w-full px-3 py-2.5 rounded-md bg-surface border border-border-strong text-sm text-fg placeholder:text-fg-faint focus:outline-none focus:ring-2 focus:ring-brand-400 disabled:opacity-50";
const btnClass =
  "flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 disabled:cursor-not-allowed";

export function StudentAuth() {
  const supabase = createClient();
  const [mode, setMode] = useState<Mode>("signin");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blockedMinor, setBlockedMinor] = useState(false);
  const [consentName, setConsentName] = useState("");
  const [consentParentEmail, setConsentParentEmail] = useState("");
  const [consentLoading, setConsentLoading] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [consentSent, setConsentSent] = useState(false);

  const reset = (next: Mode) => {
    setMode(next);
    setError(null);
    setBlockedMinor(false);
  };

  const handleSignIn = async () => {
    const { email } = parseLoginIdentifier(identifier);
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      setError("Wrong username/email or password.");
      return;
    }
    window.location.assign("/dashboard");
  };

  const handleSignUp = async () => {
    const parsed = parseLoginIdentifier(identifier);
    if (parsed.kind === "username" && !isValidUsername(parsed.username)) {
      setError("Usernames are 3–20 letters, numbers, or underscores.");
      return;
    }
    const birth = parseBirthInput(month, year);
    if (!birth) {
      setError("Choose your birth month and year.");
      return;
    }
    if (isMinor(birth.birthMonth, birth.birthYear)) {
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
          birth_month: birth.birthMonth,
          birth_year: birth.birthYear,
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
      return;
    }
    window.location.assign("/dashboard");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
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

  const handleConsentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setConsentError(null);
    setConsentLoading(true);
    const result = await createPendingChildSignupUnauth({
      childName: consentName,
      month,
      year,
      parentEmail: consentParentEmail,
    });
    setConsentLoading(false);
    if (!result.ok) {
      setConsentError(result.error ?? "Something went wrong.");
      return;
    }
    setConsentSent(true);
  };

  if (blockedMinor) {
    if (consentSent) {
      return (
        <div role="status" className="flex flex-col gap-2">
          <p className="text-sm text-fg">We&apos;ve emailed your parent or guardian.</p>
          <p className="text-sm text-fg-muted">
            Ask them to open the email and approve your account. Once they do, they&apos;ll set
            up your login.
          </p>
          <button type="button" className="text-sm text-brand-400 hover:text-brand-300 self-start"
            onClick={() => { setBlockedMinor(false); setConsentSent(false); reset("signin"); }}>
            Back to sign in
          </button>
        </div>
      );
    }
    return (
      <form onSubmit={handleConsentSubmit} className="flex flex-col gap-3 w-full">
        <p className="text-sm text-fg-muted">
          You need a parent or guardian to set up your account. Enter their email and
          we&apos;ll ask them to approve.
        </p>
        <div className="flex flex-col gap-1">
          <label htmlFor="consent-child-name" className="text-xs text-fg-muted">Your first name</label>
          <input
            id="consent-child-name"
            required
            value={consentName}
            onChange={(e) => setConsentName(e.target.value)}
            disabled={consentLoading}
            placeholder="Alex"
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="consent-parent-email" className="text-xs text-fg-muted">Parent or guardian email</label>
          <input
            id="consent-parent-email"
            type="email"
            required
            value={consentParentEmail}
            onChange={(e) => setConsentParentEmail(e.target.value)}
            disabled={consentLoading}
            placeholder="parent@example.com"
            className={inputClass}
          />
        </div>
        {consentError && <p role="alert" className="text-xs text-error">{consentError}</p>}
        <button type="submit" disabled={consentLoading} className={btnClass}>
          {consentLoading ? "Sending…" : "Ask my parent"}
        </button>
        <button type="button" disabled={consentLoading}
          className="text-sm text-brand-400 hover:text-brand-300 self-start"
          onClick={() => { setBlockedMinor(false); reset("signup"); }}>
          Back
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2 w-full">
      <div role="tablist" aria-label="Student sign in or create account" className="flex gap-1 mb-1">
        {(["signin", "signup"] as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => reset(m)}
            className={`flex-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              mode === m ? "bg-brand-400 text-neutral-950" : "text-fg-muted hover:text-fg"
            }`}
          >
            {m === "signin" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>

      <input
        type="text"
        required
        autoComplete="username"
        autoCapitalize="none"
        placeholder="Username or email"
        value={identifier}
        onChange={(e) => setIdentifier(e.target.value)}
        disabled={loading}
        className={inputClass}
      />
      <input
        type="password"
        required
        minLength={8}
        autoComplete={mode === "signin" ? "current-password" : "new-password"}
        placeholder={mode === "signup" ? "Password (8+ characters)" : "Password"}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        disabled={loading}
        className={inputClass}
      />

      {mode === "signup" && (
        <fieldset className="flex gap-2" disabled={loading}>
          <legend className="sr-only">Date of birth</legend>
          <select aria-label="Birth month" required value={month}
            onChange={(e) => setMonth(e.target.value)} className={inputClass}>
            <option value="" disabled>Month</option>
            {MONTHS.map((label, i) => <option key={label} value={i + 1}>{label}</option>)}
          </select>
          <select aria-label="Birth year" required value={year}
            onChange={(e) => setYear(e.target.value)} className={inputClass}>
            <option value="" disabled>Year</option>
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </fieldset>
      )}

      <button type="submit" disabled={loading} className={btnClass}>
        {loading ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
      </button>

      {error && <p role="alert" className="text-xs text-error">{error}</p>}
    </form>
  );
}
