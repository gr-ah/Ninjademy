// Sign-out button on the kid dashboard (PR #163)
import { test, expect } from "@playwright/test";
import { AUTH_STATE_FILE } from "./global-setup";

test.describe("Sign-out (student dashboard)", () => {
  test.use({ storageState: AUTH_STATE_FILE });
  test.skip(({ browserName }) => browserName !== "chromium");
  test.skip(
    !process.env["TEST_USER_EMAIL"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL and SUPABASE_SERVICE_ROLE_KEY to run sign-out tests"
  );

  test.beforeEach(async ({ context }) => {
    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) test.skip();
  });

  test("sign-out button is visible on kid dashboard", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForURL(/\/dashboard/, { timeout: 8000 });
    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  });

  test("sign-out redirects to landing page and clears session", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForURL(/\/dashboard/, { timeout: 8000 });
    await page.getByRole("button", { name: "Sign out" }).click();
    // signOut() server action redirects to "/"
    await page.waitForURL("/", { timeout: 10000 });
    await expect(page).toHaveURL("/");
    // Session cleared — /dashboard should now redirect to /sign-in
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/sign-in/, { timeout: 8000 });
  });
});
