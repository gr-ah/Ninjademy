import type { SupabaseClient } from "@supabase/supabase-js";
import * as fs from "fs";
import * as path from "path";

export const AUTH_STATE_FILE          = path.join(__dirname, "../playwright/.auth/user.json");
export const AUTH_STATE_FILE_MOBILE   = path.join(__dirname, "../playwright/.auth/user-mobile.json");
export const AUTH_STATE_FILE_PARENT   = path.join(__dirname, "../playwright/.auth/user-parent.json");
export const AUTH_STATE_FILE_EDUCATOR = path.join(__dirname, "../playwright/.auth/user-educator.json");

const TEST_PASSWORD = process.env["TEST_USER_PASSWORD"] ?? "E2e-Test_Local#1!";

// Ensures the educator fixture has a school + owner staff row — unlike
// parent/student, /educator/dashboard redirects to /educator/onboarding
// without one. Idempotent: a prior run's school_staff row is reused as-is.
async function ensureEducatorFixtureSchool(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any, any, any>,
  userId: string,
  email: string
): Promise<void> {
  const { data: existing, error: existingError } = await supabase
    .from("school_staff")
    .select("school_id")
    .eq("user_id", userId)
    .single();
  // TEMP DIAGNOSTIC (remove once the RLS failure below is root-caused): the
  // idempotency check above silently swallowed its error before, so a
  // false-negative here (e.g. the SELECT itself getting RLS-blocked) would
  // look identical to "no row yet" — surfacing it narrows down whether the
  // service-role client is failing to bypass RLS at all, vs a real
  // policy-logic bug specific to the INSERT.
  console.log(
    `[global-setup] educator fixture check for ${email}: existing=${JSON.stringify(existing)} error=${JSON.stringify(existingError)}`
  );
  if (existing) return;

  const { data: school, error: schoolError } = await supabase
    .from("schools")
    .insert({ name: "E2E Test School", created_by: userId })
    .select("id")
    .single();
  if (schoolError || !school) {
    throw new Error(
      `[global-setup] failed to create fixture school for ${email}: ${JSON.stringify(schoolError)}`
    );
  }

  const { error: staffError } = await supabase
    .from("school_staff")
    .insert({ user_id: userId, school_id: (school as { id: string }).id, staff_role: "owner" });
  if (staffError) {
    throw new Error(`[global-setup] failed to create fixture school_staff row for ${email}: ${staffError.message}`);
  }
}

async function signInAndSave(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any, any, any>,
  email: string,
  statePath: string,
  role: "student" | "parent" | "educator" = "student"
): Promise<void> {
  // Create user — falls back to listUsers+update if already exists.
  const { data: newUser } = await supabase.auth.admin.createUser({
    email,
    password: TEST_PASSWORD,
    email_confirm: true,
  });

  let userId = newUser?.user?.id;
  if (!userId) {
    const { data: { users }, error: listError } = await supabase.auth.admin.listUsers({ perPage: 1000 });
    if (listError) throw new Error(`[global-setup] listUsers failed: ${listError.message}`);
    const existing = users.find((u) => u.email === email);
    if (!existing) throw new Error(`[global-setup] test user not found: ${email}`);
    const { error: updateError } = await supabase.auth.admin.updateUserById(existing.id, {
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
  const { data: factorData } = await supabase.auth.admin.mfa.listFactors({ userId });
  for (const factor of factorData?.factors ?? []) {
    await supabase.auth.admin.mfa.deleteFactor({ userId, id: factor.id });
  }

  // Must run before signInWithPassword below: schools' INSERT...RETURNING
  // needs the *service-role* auth context to bypass RLS (its own SELECT
  // policy can't pass yet — the school_staff row proving membership is
  // created in the very next statement). Once signInWithPassword succeeds,
  // this same client switches to using the signed-in user's session for all
  // .from() calls, same as any supabase-js client — service role stops
  // applying, which is exactly the ordering bug that broke this in CI.
  if (role === "educator") {
    await ensureEducatorFixtureSchool(supabase, userId, email);
  }

  const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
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
  // redirect test users away from the routes under test.
  await supabase.from("users").upsert(
    { id: userId, email, name: email.split("@")[0], role, birth_month: 1, birth_year: 1990 },
    { onConflict: "id" }
  );

  // Reset (not ignoreDuplicates) — otherwise level/xp accumulate across every
  // CI run forever and eventually cross the free entitlement cap, causing the
  // paywall to appear mid-suite instead of a deterministic, always-playable
  // level 1 state. This was the actual cause of intermittent session-flow
  // failures once the shared account leveled past the cap.
  await supabase.from("subject_levels").upsert(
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
  await supabase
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
  const supabase = createClient(
    process.env["NEXT_PUBLIC_SUPABASE_URL"]!,
    process.env["SUPABASE_SERVICE_ROLE_KEY"]!,
    { realtime: { transport: ws.default as unknown as typeof WebSocket } }
  );

  if (process.env["TEST_USER_EMAIL"]) {
    await signInAndSave(supabase, process.env["TEST_USER_EMAIL"], AUTH_STATE_FILE, "student");
  }
  if (process.env["TEST_USER_EMAIL_MOBILE"]) {
    await signInAndSave(supabase, process.env["TEST_USER_EMAIL_MOBILE"], AUTH_STATE_FILE_MOBILE, "student");
  }
  if (process.env["TEST_USER_EMAIL_PARENT"]) {
    await signInAndSave(supabase, process.env["TEST_USER_EMAIL_PARENT"], AUTH_STATE_FILE_PARENT, "parent");
  }
  if (process.env["TEST_USER_EMAIL_EDUCATOR"]) {
    await signInAndSave(supabase, process.env["TEST_USER_EMAIL_EDUCATOR"], AUTH_STATE_FILE_EDUCATOR, "educator");
  }
}
