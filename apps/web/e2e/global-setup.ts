import type { SupabaseClient } from "@supabase/supabase-js";
import * as fs from "fs";
import * as path from "path";

export const AUTH_STATE_FILE          = path.join(__dirname, "../playwright/.auth/user.json");
export const AUTH_STATE_FILE_MOBILE   = path.join(__dirname, "../playwright/.auth/user-mobile.json");
export const AUTH_STATE_FILE_PARENT   = path.join(__dirname, "../playwright/.auth/user-parent.json");
export const AUTH_STATE_FILE_EDUCATOR = path.join(__dirname, "../playwright/.auth/user-educator.json");

const TEST_PASSWORD = process.env["TEST_USER_PASSWORD"] ?? "E2e-Test_Local#1!";

const FIXTURE_SCHOOL_NAME = "E2E Test School";

// Ensures the educator fixture has a school + owner staff row — unlike
// parent/student, /educator/dashboard redirects to /educator/onboarding
// without one.
//
// Reuses an existing school_staff row but normalizes the school back to known
// values, rather than trusting whatever is already there. Same reasoning as
// the subject_levels reset below: this account is shared, and anything that
// touched it before (the branding spec's accent color, or a human manually
// exercising the self-serve "create a school" flow against dev) otherwise
// leaves the fixture in a state the specs don't expect.
//
// `admin` must be a service_role client with no session attached. Neither
// write below can pass as a signed-in user: the insert's `.select("id")`
// makes it an INSERT...RETURNING, whose SELECT policy needs a school_staff row
// that only exists after the *next* statement, and school_staff has no
// authenticated INSERT grant at all (061_schools.sql).
async function ensureEducatorFixtureSchool(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin: SupabaseClient<any, any, any>,
  userId: string,
  email: string
): Promise<void> {
  const { data: existing } = await admin
    .from("school_staff")
    .select("school_id")
    .eq("user_id", userId)
    .single();
  if (existing) {
    const schoolId = (existing as { school_id: string }).school_id;
    const { error: resetError } = await admin
      .from("schools")
      .update({ name: FIXTURE_SCHOOL_NAME, accent_color: null, logo_url: null })
      .eq("id", schoolId);
    if (resetError) {
      throw new Error(`[global-setup] failed to reset fixture school for ${email}: ${resetError.message}`);
    }
    return;
  }

  const { data: school, error: schoolError } = await admin
    .from("schools")
    .insert({ name: FIXTURE_SCHOOL_NAME, created_by: userId })
    .select("id")
    .single();
  if (schoolError || !school) {
    throw new Error(
      `[global-setup] failed to create fixture school for ${email}: ${JSON.stringify(schoolError)}`
    );
  }

  const { error: staffError } = await admin
    .from("school_staff")
    .insert({ user_id: userId, school_id: (school as { id: string }).id, staff_role: "owner" });
  if (staffError) {
    throw new Error(`[global-setup] failed to create fixture school_staff row for ${email}: ${staffError.message}`);
  }
}

async function signInAndSave(
  // Never signed in — see globalSetup for why this must stay separate from
  // `auth`. Every fixture write below goes through this client so it runs as
  // service_role and bypasses RLS/column grants.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin: SupabaseClient<any, any, any>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  auth: SupabaseClient<any, any, any>,
  email: string,
  statePath: string,
  role: "student" | "parent" | "educator" = "student"
): Promise<void> {
  // Create user — falls back to listUsers+update if already exists.
  const { data: newUser } = await admin.auth.admin.createUser({
    email,
    password: TEST_PASSWORD,
    email_confirm: true,
  });

  let userId = newUser?.user?.id;
  if (!userId) {
    const { data: { users }, error: listError } = await admin.auth.admin.listUsers({ perPage: 1000 });
    if (listError) throw new Error(`[global-setup] listUsers failed: ${listError.message}`);
    const existing = users.find((u) => u.email === email);
    if (!existing) throw new Error(`[global-setup] test user not found: ${email}`);
    const { error: updateError } = await admin.auth.admin.updateUserById(existing.id, {
      password: TEST_PASSWORD,
      email_confirm: true,
    });
    if (updateError) throw new Error(`[global-setup] updateUserById failed: ${updateError.message}`);
    userId = existing.id;
  }

  // A verified TOTP factor left over from a prior run (e.g. parent-mfa.spec.ts
  // failing mid-test, before its own cleanup unenrolls it) would leave this
  // shared fixture permanently at aal2-required — every other spec reusing
  // this storageState would then get redirected to /mfa-verify and fail. Must
  // run before signInWithPassword below: the session object it returns
  // embeds a user.factors snapshot at sign-in time, so cleaning up after
  // would still leave a stale factor baked into the stored session.
  const { data: factorData } = await admin.auth.admin.mfa.listFactors({ userId });
  for (const factor of factorData?.factors ?? []) {
    await admin.auth.admin.mfa.deleteFactor({ userId, id: factor.id });
  }

  const { data: signInData, error: signInError } = await auth.auth.signInWithPassword({
    email,
    password: TEST_PASSWORD,
  });
  if (signInError || !signInData.session) {
    throw new Error(`[global-setup] signInWithPassword failed for ${email}: ${signInError?.message}`);
  }

  // After a DB reset, public.users and subject_levels rows may be gone while
  // the auth.users row survives — the trigger only fires on INSERT, not update.
  // Always set role explicitly so role-based redirects see the correct value.
  // birth_month/birth_year set to an adult so the onboarding age gate doesn't
  // redirect test users away from the routes under test. paused is reset too:
  // the shared dev account otherwise stays stuck on /account-disabled once
  // anything (e.g. a manual parent pause) sets it.
  const { error: userError } = await admin.from("users").upsert(
    { id: userId, email, name: email.split("@")[0], role, birth_month: 1, birth_year: 1990, paused: false },
    { onConflict: "id" }
  );
  // Checked, unlike before: this upsert writes `email`, which isn't in the
  // authenticated UPDATE allowlist (048_lock_down_users_column_privileges),
  // so it silently no-opped for years while this ran on a signed-in client.
  // Nothing noticed because `role` only ever needed to be the default
  // 'student'. A parent/educator fixture that skips it lands on the wrong
  // role and fails much later in an unrelated-looking spec.
  if (userError) {
    throw new Error(`[global-setup] users upsert failed for ${email}: ${userError.message}`);
  }

  if (role === "educator") {
    await ensureEducatorFixtureSchool(admin, userId, email);
  }

  // Reset (not ignoreDuplicates) — otherwise level/xp accumulate across every
  // CI run forever and eventually cross the free entitlement cap, causing the
  // paywall to appear mid-suite instead of a deterministic, always-playable
  // level 1 state. This was the actual cause of intermittent session-flow
  // failures once the shared account leveled past the cap.
  await admin.from("subject_levels").upsert(
    ["math", "reading", "science", "writing", "coding"].map((subject) => ({
      user_id: userId,
      subject,
      level: 1,
      xp: 0,
    })),
    { onConflict: "user_id,subject" }
  );

  // Close any open game sessions left from previous CI runs so session tests
  // don't pick up stale state and corrupt the queue.
  await admin
    .from("game_sessions")
    .update({ ended_at: new Date().toISOString() })
    .eq("user_id", userId)
    .is("ended_at", null);

  const session = signInData.session;
  const projectRef = new URL(process.env["NEXT_PUBLIC_SUPABASE_URL"]!).hostname.split(".")[0];
  // @supabase/ssr browser storage format: "base64-<base64(JSON.stringify(session))>"
  const cookieValue = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");

  const storageState = {
    cookies: [
      {
        name: `sb-${projectRef}-auth-token`,
        value: cookieValue,
        domain: "localhost",
        path: "/",
        expires: session.expires_at ?? -1,
        httpOnly: false,
        secure: false,
        sameSite: "Lax" as const,
      },
    ],
    origins: [],
  };

  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  fs.writeFileSync(statePath, JSON.stringify(storageState, null, 2));
}

export default async function globalSetup() {
  // Ensure all auth state files always exist so Playwright never crashes on a
  // missing storageState path. Real credentials below will overwrite these.
  for (const statePath of [AUTH_STATE_FILE, AUTH_STATE_FILE_MOBILE, AUTH_STATE_FILE_PARENT, AUTH_STATE_FILE_EDUCATOR]) {
    if (!fs.existsSync(statePath)) {
      fs.mkdirSync(path.dirname(statePath), { recursive: true });
      fs.writeFileSync(statePath, JSON.stringify({ cookies: [], origins: [] }, null, 2));
    }
  }

  if (!process.env["SUPABASE_SERVICE_ROLE_KEY"]) return;

  // Realtime is never used here (auth-only). Pass ws transport so the Supabase
  // constructor doesn't throw on Node < 22 which lacks native WebSocket.
  const { createClient } = await import("@supabase/supabase-js");
  const ws = await import("ws");
  const clientOptions = { realtime: { transport: ws.default as unknown as typeof WebSocket } };
  const url = process.env["NEXT_PUBLIC_SUPABASE_URL"]!;
  const serviceRoleKey = process.env["SUPABASE_SERVICE_ROLE_KEY"]!;

  // Two clients, deliberately. supabase-js resolves the PostgREST auth header
  // as `session?.access_token ?? supabaseKey`, so a client only acts as
  // service_role while it has NO session — the first signInWithPassword on it
  // silently demotes every later .from() call to that signed-in user. A single
  // shared client therefore can't both mint sessions and do fixture writes:
  // `admin` never signs in and stays service_role; `auth` only mints sessions.
  const admin = createClient(url, serviceRoleKey, clientOptions);
  const auth = createClient(url, serviceRoleKey, clientOptions);

  if (process.env["TEST_USER_EMAIL"]) {
    await signInAndSave(admin, auth, process.env["TEST_USER_EMAIL"], AUTH_STATE_FILE, "student");
  }
  if (process.env["TEST_USER_EMAIL_MOBILE"]) {
    await signInAndSave(admin, auth, process.env["TEST_USER_EMAIL_MOBILE"], AUTH_STATE_FILE_MOBILE, "student");
  }
  if (process.env["TEST_USER_EMAIL_PARENT"]) {
    await signInAndSave(admin, auth, process.env["TEST_USER_EMAIL_PARENT"], AUTH_STATE_FILE_PARENT, "parent");
  }
  if (process.env["TEST_USER_EMAIL_EDUCATOR"]) {
    await signInAndSave(admin, auth, process.env["TEST_USER_EMAIL_EDUCATOR"], AUTH_STATE_FILE_EDUCATOR, "educator");
  }
}
