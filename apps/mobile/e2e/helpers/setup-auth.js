#!/usr/bin/env node
/**
 * Injects a Supabase test session into the booted iOS Simulator's AsyncStorage.
 * Run once before authenticated Maestro flows (dashboard.yaml, game.yaml).
 *
 * Required env vars:
 *   EXPO_PUBLIC_SUPABASE_URL  — Supabase project URL (also accepts NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL)
 *   SUPABASE_SERVICE_ROLE_KEY — service-role key (admin API access)
 *   TEST_USER_EMAIL_MOBILE    — e-mail address for the mobile test account
 *                               (falls back to TEST_USER_EMAIL)
 * Optional:
 *   TEST_USER_PASSWORD        — defaults to "E2e-Test_Local#1!"
 *
 * Mirrors the pattern from apps/web/e2e/global-setup.ts.
 */

const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

// Auto-load apps/web/.env.local so callers don't need to pass env vars manually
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
const TEST_EMAIL = process.env.TEST_USER_EMAIL_MOBILE || process.env.TEST_USER_EMAIL || "";
const TEST_PASSWORD = process.env.TEST_USER_PASSWORD || "E2e-Test_Local#1!";
const APP_BUNDLE_ID = "com.ninjademy.app";
// Target the iPhone portrait simulator explicitly so this script works even
// when an iPad simulator is also booted for landscape tests.
const DEVICE_UDID = process.env.SIMULATOR_UDID || "738A0FE7-2CEE-4805-B6F1-FF172B322A5C";

if (!SUPABASE_URL || !SERVICE_KEY || !TEST_EMAIL) {
  console.error(
    "Missing env: EXPO_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, TEST_USER_EMAIL_MOBILE (or TEST_USER_EMAIL)"
  );
  process.exit(1);
}

const adminHeaders = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${SERVICE_KEY}`,
  apikey: SERVICE_KEY,
};

async function adminPost(urlPath, body) {
  const res = await fetch(`${SUPABASE_URL}${urlPath}`, {
    method: "POST",
    headers: adminHeaders,
    body: JSON.stringify(body),
  });
  return { ok: res.ok, status: res.status, data: await res.json() };
}

async function adminGet(urlPath) {
  const res = await fetch(`${SUPABASE_URL}${urlPath}`, { headers: adminHeaders });
  return { ok: res.ok, data: await res.json() };
}

async function adminPut(urlPath, body) {
  const res = await fetch(`${SUPABASE_URL}${urlPath}`, {
    method: "PUT",
    headers: adminHeaders,
    body: JSON.stringify(body),
  });
  return { ok: res.ok, data: await res.json() };
}

async function main() {
  // 1. Create or update the test user with a known password
  const create = await adminPost("/auth/v1/admin/users", {
    email: TEST_EMAIL,
    password: TEST_PASSWORD,
    email_confirm: true,
  });

  if (!create.ok) {
    const list = await adminGet("/auth/v1/admin/users?perPage=1000");
    if (!list.ok) throw new Error(`listUsers failed: ${JSON.stringify(list.data)}`);
    const existing = list.data.users?.find((u) => u.email === TEST_EMAIL);
    if (!existing) throw new Error(`Test user ${TEST_EMAIL} not found`);
    const update = await adminPut(`/auth/v1/admin/users/${existing.id}`, {
      password: TEST_PASSWORD,
      email_confirm: true,
    });
    if (!update.ok) throw new Error(`updateUser failed: ${JSON.stringify(update.data)}`);
    console.log("Updated existing test user:", existing.id);
  } else {
    console.log("Created test user:", create.data.user?.id);
  }

  // 2. Sign in to obtain a valid session (same as web global-setup)
  const signIn = await adminPost("/auth/v1/token?grant_type=password", {
    email: TEST_EMAIL,
    password: TEST_PASSWORD,
  });
  if (!signIn.ok) throw new Error(`Sign-in failed: ${JSON.stringify(signIn.data)}`);
  const session = signIn.data;
  console.log(
    "Signed in — token expires at:",
    new Date(session.expires_at * 1000).toISOString()
  );

  // 2b. Back-fill birth_month/birth_year (adult) so the COPPA onboarding age gate
  // doesn't redirect the test user to /onboarding. Mirrors apps/web/e2e/global-setup.
  const userId = session.user.id;
  const birthRes = await fetch(`${SUPABASE_URL}/rest/v1/users`, {
    method: "POST",
    headers: { ...adminHeaders, Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({
      id: userId,
      email: TEST_EMAIL,
      name: TEST_EMAIL.split("@")[0],
      birth_month: 1,
      birth_year: 1990,
    }),
  });
  if (!birthRes.ok) {
    console.warn("Could not back-fill birthdate:", birthRes.status, await birthRes.text());
  } else {
    console.log("Birthdate back-filled (age gate bypassed)");
  }

  // 3. Derive the AsyncStorage key @supabase/supabase-js uses on the device
  const projectRef = new URL(SUPABASE_URL).hostname.split(".")[0];
  const storageKey = `sb-${projectRef}-auth-token`;
  const sessionJson = JSON.stringify(session);

  // 4. Locate the simulator's app data container
  let appContainer;
  try {
    appContainer = execSync(
      `xcrun simctl get_app_container ${DEVICE_UDID} ${APP_BUNDLE_ID} data`,
      { encoding: "utf8" }
    ).trim();
  } catch {
    console.error(
      `Could not find ${APP_BUNDLE_ID} in simulator ${DEVICE_UDID}.\n` +
        "Ensure the iOS Simulator is running and the app is installed:\n" +
        "  cd apps/mobile && npx expo start --ios"
    );
    process.exit(1);
  }
  console.log("App container:", appContainer);

  // Terminate the app if running: RNCAsyncStorage keeps the manifest in memory
  // and rewrites it on its next write, which would clobber the injected key.
  try {
    execSync(`xcrun simctl terminate ${DEVICE_UDID} ${APP_BUNDLE_ID}`, { stdio: "ignore" });
  } catch {
    // Not running — fine.
  }

  // 5. Write to RCTAsyncLocalStorage_V1/manifest.json
  // @react-native-async-storage stores items in
  // {Library/Application Support/<bundleId>}/RCTAsyncLocalStorage_V1/manifest.json
  // (values ≤ 1 KB inline; larger values in separate files by MD5(key)).
  // Writing inline always works for reads regardless of size, so we inline for test setup.
  const storageDir = path.join(
    appContainer,
    "Library",
    "Application Support",
    APP_BUNDLE_ID,
    "RCTAsyncLocalStorage_V1"
  );
  fs.mkdirSync(storageDir, { recursive: true });

  const manifestPath = path.join(storageDir, "manifest.json");
  let manifest = {};
  if (fs.existsSync(manifestPath)) {
    try {
      manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    } catch {
      // Corrupt manifest — start fresh
    }
  }

  manifest[storageKey] = sessionJson;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest));
  console.log(`Wrote ${storageKey} to manifest (${sessionJson.length} bytes)`);
  console.log("Auth ready. Launch the app without clearState to be signed in.");
}

main().catch((err) => {
  console.error("setup-auth failed:", err.message);
  process.exit(1);
});
