import { randomInt } from "node:crypto";
import { createAdminClient } from "@/lib/supabase-admin";
import { upsertSubjectLevel } from "@/lib/queries/subject-levels";
import { isValidUsername, usernameToEmail, generateUsernameCandidate } from "@/lib/username";
import { TOTAL_LEVELS } from "@/lib/belts";
import { SUBJECTS } from "@/lib/subject-config";
import type { Subject } from "@ninjademy/types";

const MAX_USERNAME_ATTEMPTS = 20;

export interface CreateStudentResult {
  error: string | null;
  studentId?: string;
  username?: string;
  temporaryPassword?: string;
}

// A subject's chosen starting level, keyed by Subject — omitted subjects
// stay at the trigger's default (White Belt Level 1).
export type StartingLevels = Partial<Record<Subject, number>>;

const PASSWORD_LENGTH = 16;
const LOWER = "abcdefghijklmnopqrstuvwxyz";
const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DIGITS = "0123456789";
// A subset of Supabase's accepted symbol set (supabase/config.toml's
// password_requirements) — avoids characters that are awkward to read or
// type in a temporary password (backtick, backslash, quotes).
const SYMBOLS = "!@#$%^&*()-_=+";
const ALL_CHARS = LOWER + UPPER + DIGITS + SYMBOLS;

function randomChar(charset: string): string {
  return charset[randomInt(charset.length)]!;
}

// Server-generated only, never typed by a human — length just needs to
// satisfy whatever the login form accepts, not be memorable. Supabase Auth's
// password_requirements = "lower_upper_letters_digits_symbols" rejects
// anything missing one of the four character classes; plain random
// alphanumeric-ish output (e.g. base64url) can easily land without a symbol
// at all, so each class is seeded explicitly before filling and shuffling
// the rest.
export function generateTemporaryPassword(): string {
  const chars = [randomChar(LOWER), randomChar(UPPER), randomChar(DIGITS), randomChar(SYMBOLS)];
  while (chars.length < PASSWORD_LENGTH) chars.push(randomChar(ALL_CHARS));
  // Fisher-Yates shuffle so the four guaranteed classes aren't always in the
  // same leading positions.
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join("");
}

// Shared by the web server actions (createStudentAccount/bulkCreateStudents
// in apps/web/app/(app)/educator/actions.ts, cookie-authed via getProfile())
// and the mobile API route (apps/web/app/api/educator/students/route.ts,
// Bearer-authed via authRequest). Deliberately lives outside any "use server"
// file — see apps/web/lib/child-account.ts for the identical rationale (an
// exported function in a "use server" file becomes a directly
// client-callable Server Action with client-controlled arguments).
//
// Ownership of `classId` must already be verified by the caller before
// invoking this — it performs no auth/ownership check of its own, only
// account-creation logic.
//
// Always tries a fresh username candidate per attempt; only gives up early
// on a fixed recoveryEmail collision (retrying wouldn't change that email),
// but keeps retrying past a username-only collision even when a
// recoveryEmail is set.
export async function createStudentAccountCore(
  admin: ReturnType<typeof createAdminClient>,
  classId: string,
  name: string,
  recoveryEmail?: string,
  startingLevels?: StartingLevels
): Promise<CreateStudentResult> {
  const trimmedName = name.trim();
  if (!trimmedName) return { error: "Enter a name" };
  const password = generateTemporaryPassword();
  const cleanRecoveryEmail =
    recoveryEmail && recoveryEmail.includes("@") ? recoveryEmail.trim().toLowerCase() : undefined;

  // The request body is only typed at the TS level — reachable from a plain
  // POST now (apps/web/app/api/educator/students/route.ts), not just the
  // form-driven server actions, so sanitize rather than trust it: drop any
  // key that isn't a real Subject and clamp levels into the valid range.
  let sanitizedStartingLevels = startingLevels;
  if (sanitizedStartingLevels) {
    const sanitized: StartingLevels = {};
    for (const [subject, level] of Object.entries(sanitizedStartingLevels)) {
      if (!SUBJECTS.includes(subject as Subject) || typeof level !== "number" || Number.isNaN(level)) continue;
      sanitized[subject as Subject] = Math.min(TOTAL_LEVELS, Math.max(1, Math.trunc(level)));
    }
    sanitizedStartingLevels = sanitized;
  }

  let lastError = "Failed to create account";

  for (let attempt = 0; attempt < MAX_USERNAME_ATTEMPTS; attempt++) {
    const candidate = generateUsernameCandidate(trimmedName, attempt);
    if (!isValidUsername(candidate)) continue;

    const authEmail = cleanRecoveryEmail ?? usernameToEmail(candidate);
    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email: authEmail,
      password,
      email_confirm: true,
      user_metadata: { name: trimmedName },
    });

    if (authError || !authData.user) {
      lastError = authError?.message ?? "Failed to create account";
      if (cleanRecoveryEmail) break;
      continue;
    }

    const { data: updated, error: updateError } = await admin
      .from("users")
      .update({ name: trimmedName, username: candidate, role: "student" })
      .eq("id", authData.user.id)
      .select("id");

    if (updateError || !updated?.length) {
      await admin.auth.admin.deleteUser(authData.user.id);
      if ((updateError as { code?: string } | null)?.code === "23505") {
        lastError = "That username is taken — try another.";
        continue;
      }
      return { error: "Failed to finish creating the account" };
    }

    const { error: rosterError } = await admin
      .from("class_students")
      .insert({ class_id: classId, student_id: authData.user.id });
    if (rosterError) {
      await admin.auth.admin.deleteUser(authData.user.id);
      return { error: "Failed to add the student to the class" };
    }

    if (sanitizedStartingLevels) {
      for (const [subject, level] of Object.entries(sanitizedStartingLevels) as [Subject, number][]) {
        if (level <= 1) continue; // White Belt Level 1 already matches the trigger's default
        const { error } = await upsertSubjectLevel(authData.user.id, subject, level, 0);
        // Best-effort: never block/roll back account creation over a belt-seed
        // failure — same "never block signup" posture as handle_new_user's own
        // exception swallowing. Worst case the student starts at White Belt.
        if (error) console.error(`Failed to seed starting belt for ${subject}`, error);
      }
    }

    return { error: null, studentId: authData.user.id, username: candidate, temporaryPassword: password };
  }

  return { error: lastError };
}
