// Username → synthetic-email mapping for student logins. Supabase has no native
// username identity, so a username maps deterministically to a non-deliverable
// synthetic email and we use signInWithPassword — no pre-auth DB lookup needed.
//
// Mirrored verbatim in apps/mobile/lib/username.ts (workspaces can't cross-import
// app code) and echoed by the DB CHECK in migration 025. Keep the three in sync.

// .internal is ICANN-reserved for private use — guaranteed non-deliverable.
export const SYNTHETIC_EMAIL_DOMAIN = "students.ninjademy.internal";

// Names that must not be claimed as usernames (impersonation / confusion).
export const RESERVED_USERNAMES = [
  "admin", "parent", "support", "ninjademy", "root",
  "system", "student", "help", "mod", "moderator",
];

// Matches the DB CHECK constraint in migration 025.
const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidUsername(raw: string): boolean {
  const u = normalizeUsername(raw);
  return USERNAME_RE.test(u) && !RESERVED_USERNAMES.includes(u);
}

export function usernameToEmail(raw: string): string {
  return `${normalizeUsername(raw)}@${SYNTHETIC_EMAIL_DOMAIN}`;
}

export function isSyntheticEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith(`@${SYNTHETIC_EMAIL_DOMAIN}`);
}

// Slugifies a display name into a username candidate for auto-generated
// (school-roster bulk import) accounts — parents type a username by hand,
// but a classroom roster needs one generated per row. `attempt` produces a
// numbered fallback (alexsmith, alexsmith2, alexsmith3, …) for the caller to
// retry with on a reserved-word hit or a 23505 collision.
//
// The suffix length is reserved *before* truncating the base (previously the
// base was hard-cut to 16 chars first) — a fixed 16-char prefix throws away
// everything past it, so any two names that only differ after that point
// (e.g. a disambiguating timestamp appended past char 16, as E2E test names
// do) collapse to the identical base and fight over the same handful of
// numbered suffixes. Reserving room lets the full 20-char budget go toward
// whatever actually makes two candidates different.
export function generateUsernameCandidate(name: string, attempt = 0): string {
  const cleaned = normalizeUsername(name)
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  const suffix = attempt > 0 ? String(attempt + 1) : "";
  const maxBaseLength = 20 - suffix.length;
  const base = (cleaned.length >= 3 ? cleaned : `student_${cleaned}`).slice(0, maxBaseLength) || "student";
  return `${base}${suffix}`;
}

export type LoginIdentifier =
  | { kind: "email"; email: string }
  | { kind: "username"; email: string; username: string };

// Resolves a login box value to the email Supabase needs. An input containing
// "@" is treated as a real email; otherwise it's a username → synthetic email.
export function parseLoginIdentifier(input: string): LoginIdentifier {
  const trimmed = input.trim();
  if (trimmed.includes("@")) {
    return { kind: "email", email: trimmed.toLowerCase() };
  }
  const username = normalizeUsername(trimmed);
  return { kind: "username", email: usernameToEmail(username), username };
}
