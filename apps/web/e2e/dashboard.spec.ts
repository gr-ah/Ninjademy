import { test, expect } from "@playwright/test";
import { AUTH_STATE_FILE } from "./global-setup";

test.describe("Dashboard (unauthenticated)", () => {
  test("redirects to /sign-in", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/sign-in/);
  });
});

// Authenticated dashboard tests require a seeded test user.
// These run against a real Supabase instance with test credentials.
test.describe("Dashboard (authenticated)", () => {
  test.skip(
    !process.env.TEST_USER_EMAIL || !process.env.SUPABASE_SERVICE_ROLE_KEY,
    "Set TEST_USER_EMAIL and SUPABASE_SERVICE_ROLE_KEY to run authenticated tests"
  );
  // Session cookie injected once by global-setup.ts — no per-test sign-in needed
  test.use({ storageState: AUTH_STATE_FILE });

  test.beforeEach(async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForURL(/\/dashboard/, { timeout: 8000 });
  });

  test("shows all four subjects", async ({ page }) => {
    for (const subject of ["math", "reading", "science", "writing"]) {
      await expect(page.getByText(subject, { exact: false }).first()).toBeVisible();
    }
  });

  test("shows level for each subject", async ({ page }) => {
    await expect(page.getByText(/Lv \d+/).first()).toBeVisible();
  });
});
