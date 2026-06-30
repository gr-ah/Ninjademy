import { test, expect } from "@playwright/test";
import { AUTH_STATE_FILE } from "./global-setup";

// ── Unauthenticated ──────────────────────────────────────────────────────────

test.describe("Onboarding (unauthenticated)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("redirects /onboarding to /", async ({ page }) => {
    await page.goto("/onboarding");
    await expect(page).toHaveURL("/");
  });
});

// ── Already-onboarded student ────────────────────────────────────────────────
// The test user has birth_month/birth_year set in global-setup, so the gate
// should bounce them off /onboarding back to the app.

test.describe("Onboarding (already onboarded)", () => {
  test.use({ storageState: AUTH_STATE_FILE });
  test.skip(({ browserName }) => browserName !== "chromium");
  test.skip(
    !process.env["TEST_USER_EMAIL"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL and SUPABASE_SERVICE_ROLE_KEY to run onboarding tests"
  );

  test.beforeEach(async ({ context }) => {
    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) test.skip();
  });

  test("redirects an onboarded user away from /onboarding", async ({ page }) => {
    await page.goto("/onboarding");
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 8000 });
  });
});
