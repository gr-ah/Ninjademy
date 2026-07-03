#!/usr/bin/env node
/**
 * Same as setup-auth.js but targets the iPad Pro 13" simulator (UDID below).
 * Used for landscape E2E flows that require a wider-than-tall screen.
 */

// Re-use setup-auth logic with a different APP_BUNDLE_ID target device.
// Honors SIMULATOR_UDID to stay in sync with the test:e2e:landscape npm script.
process.env.SIMCTL_CHILD_DEVICE = process.env.SIMULATOR_UDID || "C273BFCF-BDEA-4438-8B08-3D9E10516112";

const { execSync } = require("child_process");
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
const TEST_EMAIL = process.env.TEST_USER_EMAIL_MOBILE || process.env.TEST_USER_EMAIL || "";
const TEST_PASSWORD = process.env.TEST_USER_PASSWORD || "E2e-Test_Local#1!";
const APP_BUNDLE_ID = "com.ninjademy.app";
const IPAD_UDID = process.env.SIMULATOR_UDID || "C273BFCF-BDEA-4438-8B08-3D9E10516112";

if (!SUPABASE_URL || !SERVICE_KEY || !TEST_EMAIL) {
  console.error("Missing env: EXPO_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, TEST_USER_EMAIL_MOBILE");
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

  const signIn = await adminPost("/auth/v1/token?grant_type=password", {
    email: TEST_EMAIL,
    password: TEST_PASSWORD,
  });
  if (!signIn.ok) throw new Error(`Sign-in failed: ${JSON.stringify(signIn.data)}`);
  const session = signIn.data;
  console.log("Signed in — token expires at:", new Date(session.expires_at * 1000).toISOString());

  const projectRef = new URL(SUPABASE_URL).hostname.split(".")[0];
  const storageKey = `sb-${projectRef}-auth-token`;
  const sessionJson = JSON.stringify(session);

  let appContainer;
  try {
    appContainer = execSync(
      `xcrun simctl get_app_container ${IPAD_UDID} ${APP_BUNDLE_ID} data`,
      { encoding: "utf8" }
    ).trim();
  } catch {
    console.error(`Could not find ${APP_BUNDLE_ID} on iPad simulator ${IPAD_UDID}.\nEnsure it is booted and the app is installed.`);
    process.exit(1);
  }
  console.log("App container:", appContainer);

  try {
    execSync(`xcrun simctl terminate ${IPAD_UDID} ${APP_BUNDLE_ID}`, { stdio: "ignore" });
  } catch { /* not running */ }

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
    try { manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")); } catch { /* corrupt */ }
  }

  manifest[storageKey] = sessionJson;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest));
  console.log(`Wrote ${storageKey} to manifest (${sessionJson.length} bytes)`);
  console.log("Auth ready. Launch app on iPad without clearState to be signed in.");
}

main().catch((err) => {
  console.error("setup-auth-ipad failed:", err.message);
  process.exit(1);
});
