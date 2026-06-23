#!/usr/bin/env node
/**
 * Injects a Supabase test session into the running Android emulator's AsyncStorage.
 * Run once before authenticated Maestro flows (dashboard.yaml, game.yaml).
 *
 * @react-native-async-storage/async-storage v1.x on Android stores data in a SQLite
 * database at /data/data/{pkg}/databases/RKStorage, table catalystLocalStorage.
 * This script writes directly to that DB via `adb shell sqlite3`.
 *
 * Required env vars (auto-loaded from apps/web/.env.local):
 *   EXPO_PUBLIC_SUPABASE_URL  — Supabase project URL
 *   SUPABASE_SERVICE_ROLE_KEY — service-role key
 *   TEST_USER_EMAIL_MOBILE    — e-mail for the mobile test account
 */

const { execSync } = require("child_process");
const fs = require("fs");
const os = require("os");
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
const APP_PACKAGE = "com.ninjademy.app";

if (!SUPABASE_URL || !SERVICE_KEY || !TEST_EMAIL) {
  console.error(
    "Missing env: EXPO_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, TEST_USER_EMAIL_MOBILE"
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

  // 2. Sign in
  const signIn = await adminPost("/auth/v1/token?grant_type=password", {
    email: TEST_EMAIL,
    password: TEST_PASSWORD,
  });
  if (!signIn.ok) throw new Error(`Sign-in failed: ${JSON.stringify(signIn.data)}`);
  const session = signIn.data;
  console.log("Signed in — token expires at:", new Date(session.expires_at * 1000).toISOString());

  // 3. Derive the AsyncStorage key (@supabase/supabase-js convention)
  const projectRef = new URL(SUPABASE_URL).hostname.split(".")[0];
  const storageKey = `sb-${projectRef}-auth-token`;
  const sessionJson = JSON.stringify(session);

  // 4. Stop the app so it doesn't overwrite the injected session on next write
  try {
    execSync(`adb shell am force-stop ${APP_PACKAGE}`, { stdio: "ignore" });
  } catch {
    // Not running — fine
  }

  // 5. Inject session into AsyncStorage via SQLite.
  //    @react-native-async-storage/async-storage v1.x on Android uses a SQLite
  //    database at /data/data/{pkg}/databases/RKStorage (table: catalystLocalStorage),
  //    NOT the old RCTAsyncLocalStorage_V1/manifest.json file-based format.
  //    adb root restarts adbd, which clears any existing adb reverse tunnels,
  //    so we do root operations first and set up adb reverse afterwards.
  execSync("adb root", { stdio: "ignore" });

  const dbPath = `/data/data/${APP_PACKAGE}/databases/RKStorage`;
  // Escape single quotes for SQL string literals by doubling them.
  const escapedKey = storageKey.replace(/'/g, "''");
  const escapedValue = sessionJson.replace(/'/g, "''");
  const sql = `INSERT OR REPLACE INTO catalystLocalStorage (key, value) VALUES ('${escapedKey}', '${escapedValue}');`;

  const tmpSql = path.join(os.tmpdir(), "rn-inject-session.sql");
  fs.writeFileSync(tmpSql, sql);
  execSync(`adb push ${tmpSql} /sdcard/rn-inject-session.sql`);
  fs.unlinkSync(tmpSql);
  execSync(`adb shell "sqlite3 ${dbPath} '.read /sdcard/rn-inject-session.sql'"`, { stdio: "inherit" });
  execSync(`adb shell rm /sdcard/rn-inject-session.sql`);

  console.log(`Wrote ${storageKey} to Android RKStorage SQLite (${sessionJson.length} bytes)`);

  // 7. Drop back to non-root so the app launches under normal permissions.
  execSync("adb unroot", { stdio: "ignore" });
  // Allow adbd to fully restart before Maestro connects.
  await new Promise((r) => setTimeout(r, 1500));

  // Note: the APK must be built with EXPO_PUBLIC_API_URL=http://10.0.2.2:3000
  // so game API calls reach the host's dev server via the emulator's built-in
  // host gateway (10.0.2.2). adb reverse does NOT work for app processes —
  // SELinux (enforcing on API 34) blocks untrusted_app from connecting to
  // adbd's reverse sockets (uid 2000 / shell domain).
  console.log("Auth ready. Launch the app without clearState to be signed in.");
}

main().catch((err) => {
  console.error("setup-auth-android failed:", err.message);
  process.exit(1);
});
