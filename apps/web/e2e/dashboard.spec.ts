import { test, expect } from "@playwright/test";

test.describe("Dashboard (unauthenticated)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("redirects to /sign-in", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/sign-in/);
  });
});

// Authenticated dashboard tests require a seeded test user.
// These run against a real Supabase instance with test credentials.
test.describe("Dashboard (authenticated)", () => {
  test.skip(
    (!process.env["TEST_USER_EMAIL"] && !process.env["TEST_USER_EMAIL_MOBILE"]) || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL / TEST_USER_EMAIL_MOBILE and SUPABASE_SERVICE_ROLE_KEY to run authenticated tests"
  );
  // storageState is set per-project in playwright.config.ts

  test.beforeEach(async ({ page, context }) => {
    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) {
      test.skip();
      return;
    }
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
