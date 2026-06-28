// Parent dashboard E2E — requires TEST_USER_EMAIL_PARENT secret in CI
import { test, expect } from "@playwright/test";

// ── Unauthenticated ──────────────────────────────────────────────────────────

test.describe("Parent dashboard (unauthenticated)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("redirects /parent/dashboard to /", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await expect(page).toHaveURL("/", { timeout: 10000 });
  });

  test("redirects /parent/children/new to /", async ({ page }) => {
    await page.goto("/parent/children/new");
    await expect(page).toHaveURL("/", { timeout: 10000 });
  });

  test("redirects /parent/settings to /", async ({ page }) => {
    await page.goto("/parent/settings");
    await expect(page).toHaveURL("/", { timeout: 10000 });
  });
});
