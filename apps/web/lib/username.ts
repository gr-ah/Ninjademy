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
