import { defineConfig, devices } from "@playwright/test";
import { config as loadEnv } from "dotenv";
import { AUTH_STATE_FILE, AUTH_STATE_FILE_MOBILE, AUTH_STATE_FILE_PARENT } from "./e2e/global-setup";

// Load .env.local so TEST_USER_EMAIL / SUPABASE_SERVICE_ROLE_KEY reach global-setup
loadEnv({ path: ".env.local" });

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  retries: process.env["CI"] ? 2 : 1,
  reporter: "html",
  globalSetup: "./e2e/global-setup.ts",
  // Generous timeout: first run compiles all Next.js routes in dev mode which
  // can take 15-20 s per route; subsequent runs are much faster.
  timeout: 60000,
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [
    // ── Parallel projects ────────────────────────────────────────────────────
    // These three projects run concurrently. Each uses a distinct auth state
    // so they never touch the same Supabase user at the same time.
    {
      name: "chromium",
      // Session-state and sign-out specs are isolated to their own serial
      // projects below. parent-settings-save runs as its own parallel project.
      testIgnore: /(session-completion|session-resume|sign-out|parent-settings-save)\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], storageState: AUTH_STATE_FILE },
    },
    {
      // Dedicated mobile test user prevents session-state conflicts when both
      // projects run concurrently against the same Supabase instance.
      // Exclude specs that skip on non-chromium browsers to reduce noise.
      name: "mobile",
      testIgnore: /(session-completion|session-resume|sign-out|parent-settings-save)\.spec\.ts/,
      use: { ...devices["iPhone 14"], storageState: AUTH_STATE_FILE_MOBILE },
    },
    {
      // Uses AUTH_STATE_FILE_PARENT — completely independent of the student
      // auth state, so this project runs in parallel with chromium and mobile.
      // Internal serial ordering (save → verify → cleanup) is handled by
      // test.describe.configure({ mode: "serial" }) inside the spec itself.
      name: "chromium-parent-settings",
      testMatch: /parent-settings-save\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], storageState: AUTH_STATE_FILE_PARENT },
    },

    // ── Serial projects ──────────────────────────────────────────────────────
    // These projects share the student auth state and must run in sequence.
    // Each depends on the previous one completing cleanly.
    {
      // Runs after chromium (which includes play.spec.ts) so play.spec.ts's
      // Quit test can't end the session that session-resume is using.
      name: "chromium-session-resume",
      dependencies: ["chromium"],
      testMatch: /session-resume\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], storageState: AUTH_STATE_FILE },
    },
    {
      // Runs after session-resume (including its cleanup test) so the shared
      // math session is fully closed before completeSession() creates a new one.
      name: "chromium-session-completion",
      dependencies: ["chromium-session-resume"],
      testMatch: /session-completion\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], storageState: AUTH_STATE_FILE },
    },
    {
      // Sign-out invalidates the Supabase session server-side. Runs last so
      // the shared session remains valid for all other authenticated specs.
      name: "chromium-signout",
      dependencies: ["chromium-session-completion"],
      testMatch: /sign-out\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], storageState: AUTH_STATE_FILE },
    },
  ],
  webServer: {
    command: "npm run dev",
    port: 3000,
    reuseExistingServer: !process.env["CI"],
  },
});
