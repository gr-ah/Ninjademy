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
      // Mobile is a viewport/touch smoke check — limit it to specs whose UI
      // actually differs by viewport (landing, dashboard, play). Other specs
      // (auth, redirects, security, parent flows) are viewport-independent and
      // fully covered by chromium, so re-running them here was pure duplication.
      // Uses a dedicated mobile user to avoid session-state conflicts with chromium.
      name: "mobile",
      // Leading separator anchors the name so "dashboard" doesn't also match
      // "parent-dashboard.spec.ts".
      testMatch: /\/(landing|dashboard|play)\.spec\.ts$/,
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
    // CI runs against a production build (next build + start). Dev mode compiles
    // each route on first hit (15-20 s/route), which dominated E2E wall time and
    // caused mid-test timeouts; a prebuilt server serves instantly. Local runs
    // stay on `next dev` for fast iteration.
    command: process.env["CI"] ? "npm run build && npm run start" : "npm run dev",
    port: 3000,
    reuseExistingServer: !process.env["CI"],
    // Cover the one-off production build on cold CI runners.
    timeout: process.env["CI"] ? 180_000 : 120_000,
  },
});
