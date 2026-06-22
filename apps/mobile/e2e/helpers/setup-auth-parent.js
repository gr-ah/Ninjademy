#!/usr/bin/env node
/**
 * Injects a Supabase parent-role test session into the booted iOS Simulator's AsyncStorage.
 * Run once before authenticated Maestro flows that require the parent role (parent-dashboard.yaml).
 *
 * Required env vars (auto-loaded from apps/web/.env.local):
 *   EXPO_PUBLIC_SUPABASE_URL  — Supabase project URL
 *   SUPABASE_SERVICE_ROLE_KEY — service-role key (admin API access)
 *   TEST_USER_EMAIL_PARENT    — e-mail address for the parent test account
 *
 * Mirrors setup-auth.js but upserts role="parent" into public.users.
 */

const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

// Auto-load apps/web/.env.local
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
const TEST_EMAIL = process.env.TEST_USER_EMAIL_PARENT || "";
const TEST_PASSWORD = process.env.TEST_USER_PASSWORD || "E2e-Test_Local#1!";
const APP_BUNDLE_ID = "com.ninjademy.app";
const DEVICE_UDID = process.env.SIMULATOR_UDID || "738A0FE7-2CEE-4805-B6F1-FF172B322A5C";

if (!SUPABASE_URL || !SERVICE_KEY || !TEST_EMAIL) {
  console.error(
    "Missing env: EXPO_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, TEST_USER_EMAIL_PARENT"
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
  // 1. Create or update the test user
  const create = await adminPost("/auth/v1/admin/users", {
    email: TEST_EMAIL,
    password: TEST_PASSWORD,
    email_confirm: true,
  });

  let userId;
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
    userId = existing.id;
    console.log("Updated existing test user:", userId);
  } else {
    userId = create.data.user?.id;
    console.log("Created test user:", userId);
  }

  // 2. Upsert parent role into public.users (mirrors web global-setup.ts)
  const upsertRes = await fetch(`${SUPABASE_URL}/rest/v1/users`, {
    method: "POST",
    headers: {
      ...adminHeaders,
      Prefer: "resolution=merge-duplicates",
    },
    body: JSON.stringify({
      id: userId,
      email: TEST_EMAIL,
      name: TEST_EMAIL.split("@")[0],
      role: "parent",
      parent_id: null,
    }),
  });
  if (!upsertRes.ok) {
    const err = await upsertRes.text();
    throw new Error(`upsert public.users failed: ${err}`);
  }
  console.log("Upserted public.users with role=parent");

  // 3. Sign in to obtain a valid session
  const signIn = await adminPost("/auth/v1/token?grant_type=password", {
    email: TEST_EMAIL,
    password: TEST_PASSWORD,
  });
  if (!signIn.ok) throw new Error(`Sign-in failed: ${JSON.stringify(signIn.data)}`);
  const session = signIn.data;
  console.log("Signed in — token expires at:", new Date(session.expires_at * 1000).toISOString());

  // 4. Derive AsyncStorage key
  const projectRef = new URL(SUPABASE_URL).hostname.split(".")[0];
  const storageKey = `sb-${projectRef}-auth-token`;
  const sessionJson = JSON.stringify(session);

  // 5. Locate simulator app container
  let appContainer;
  try {
    appContainer = execSync(
      `xcrun simctl get_app_container ${DEVICE_UDID} ${APP_BUNDLE_ID} data`,
      { encoding: "utf8" }
    ).trim();
  } catch {
    console.error(
      `Could not find ${APP_BUNDLE_ID} in simulator ${DEVICE_UDID}.\n` +
        "Ensure the iOS Simulator is running and the app is installed."
    );
    process.exit(1);
  }
  console.log("App container:", appContainer);

  try {
    execSync(`xcrun simctl terminate ${DEVICE_UDID} ${APP_BUNDLE_ID}`, { stdio: "ignore" });
  } catch {
    // Not running — fine.
  }

  // 6. Write to RCTAsyncLocalStorage_V1/manifest.json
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
  console.log("Auth ready (parent role). Launch the app without clearState to be signed in.");
}

main().catch((err) => {
  console.error("setup-auth-parent failed:", err.message);
  process.exit(1);
});
