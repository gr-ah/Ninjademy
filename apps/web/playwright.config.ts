import { defineConfig, devices } from "@playwright/test";
import { config as loadEnv } from "dotenv";
import { AUTH_STATE_FILE, AUTH_STATE_FILE_MOBILE } from "./e2e/global-setup";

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
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], storageState: AUTH_STATE_FILE },
    },
    {
      // Dedicated mobile test user prevents session-state conflicts when both
      // projects run concurrently against the same Supabase instance.
      name: "mobile",
      use: { ...devices["iPhone 14"], storageState: AUTH_STATE_FILE_MOBILE },
    },
  ],
  webServer: {
    command: process.env["CI"]
      ? "npm run build && npm run start"
      : "npm run dev",
    port: 3000,
    reuseExistingServer: !process.env["CI"],
    // next build takes 2-3 min in CI; keep 60 s for local dev mode
    timeout: process.env["CI"] ? 300_000 : 60_000,
  },
});
