#!/usr/bin/env node
/**
 * Prepares fixtures for the Student username/password Maestro flows
 * (student-signup.yaml, student-signin.yaml, student-consent.yaml):
 *   - deletes any leftover signup/consent fixture accounts from a prior
 *     partial run (those flows must start with no account for their username)
 *   - creates/updates a known signin fixture account with an adult birthdate
 *     (mirrors setup-auth.js's create-or-update pattern)
 *
 * Required env vars (auto-loaded from apps/web/.env.local, same as setup-auth.js):
 *   EXPO_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_URL / SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 * Optional:
 *   TEST_USER_PASSWORD — defaults to "E2e-Test_Local#1!"
 */

const fs = require("fs");
const path = require("path");

const envLocalPath = path.resolve(__dirname, "../../../../apps/web/.env.local");
if (fs.existsSync(envLocalPath)) {
  for (const line of fs.readFileSync(envLocalPath, "utf8").split("\n")) {
    const match = line.match(/^([^#=\s][^=]*)=(.*)$/);
    if (match) {
      const [, key, val] = match;
      if (!process.env[key]) process.env[key] = val.trim();
    }
  }
}

const SUPABASE_URL = (
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  ""
).replace(/\/$/, "");
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const TEST_PASSWORD = process.env.TEST_USER_PASSWORD || "E2e-Test_Local#1!";
const SYNTHETIC_DOMAIN = "students.ninjademy.internal";

// Fixed usernames — dedicated to mobile Maestro so they never collide with
// the randomly-suffixed ones apps/web/e2e/student-signup.spec.ts generates.
const SIGNUP_USERNAME = "e2emobilesignup";
const SIGNIN_USERNAME = "e2emobilesignin";
const MINOR_USERNAME = "e2emobileminor";
const MINOR_PARENT_EMAIL = "e2e-mobile-parent+support@ninjademy.ca";

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("Missing env: EXPO_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const adminHeaders = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${SERVICE_KEY}`,
  apikey: SERVICE_KEY,
};

async function findUserByEmail(email) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users?perPage=1000`, {
    headers: adminHeaders,
  });
  if (!res.ok) throw new Error(`listUsers failed: ${await res.text()}`);
  const data = await res.json();
  return (data.users || []).find((u) => u.email === email) || null;
}

async function deleteUserIfExists(username) {
  const email = `${username}@${SYNTHETIC_DOMAIN}`;
  const existing = await findUserByEmail(email);
  if (!existing) return;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${existing.id}`, {
    method: "DELETE",
    headers: adminHeaders,
  });
  if (!res.ok) throw new Error(`deleteUser(${username}) failed: ${await res.text()}`);
  console.log(`Cleaned up leftover fixture: ${email}`);
}

async function upsertSignInFixture() {
  const email = `${SIGNIN_USERNAME}@${SYNTHETIC_DOMAIN}`;
  const create = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: "POST",
    headers: adminHeaders,
    body: JSON.stringify({
      email,
      password: TEST_PASSWORD,
      email_confirm: true,
      user_metadata: {
        username: SIGNIN_USERNAME,
        name: SIGNIN_USERNAME,
        birth_month: 1,
        birth_year: 1990,
      },
    }),
  });

  let userId;
  if (create.ok) {
    const created = await create.json();
    userId = created.id;
    console.log("Created signin fixture:", email);
  } else {
    const existing = await findUserByEmail(email);
    if (!existing) throw new Error(`createUser failed and no existing user found: ${await create.text()}`);
    userId = existing.id;
    const update = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${userId}`, {
      method: "PUT",
      headers: adminHeaders,
      body: JSON.stringify({ password: TEST_PASSWORD, email_confirm: true }),
    });
    if (!update.ok) throw new Error(`updateUser failed: ${await update.text()}`);
    console.log("Updated existing signin fixture:", email);
  }

  // Back-fill username/birthdate directly in case the trigger didn't run
  // (e.g. the row survived a DB reset — mirrors setup-auth.js's approach).
  const backfill = await fetch(`${SUPABASE_URL}/rest/v1/users`, {
    method: "POST",
    headers: { ...adminHeaders, Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({
      id: userId,
      email,
      name: SIGNIN_USERNAME,
      username: SIGNIN_USERNAME,
      birth_month: 1,
      birth_year: 1990,
    }),
  });
  if (!backfill.ok) {
    console.warn("Could not back-fill signin fixture profile:", await backfill.text());
  }
}

async function cleanupPendingConsent() {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/pending_child_signup?parent_email=eq.${encodeURIComponent(MINOR_PARENT_EMAIL)}`,
    { method: "DELETE", headers: adminHeaders }
  );
  if (!res.ok) console.warn("Could not clean up pending_child_signup:", await res.text());
}

async function main() {
  await deleteUserIfExists(SIGNUP_USERNAME);
  await deleteUserIfExists(MINOR_USERNAME);
  await cleanupPendingConsent();
  await upsertSignInFixture();
  console.log("Student auth fixtures ready.");
}

main().catch((err) => {
  console.error("setup-student-auth failed:", err.message);
  process.exit(1);
});
