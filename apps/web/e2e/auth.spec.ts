import { test, expect } from "@playwright/test";

test.describe("Auth flow", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("unauthenticated users see landing page at /", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL("/");
    await expect(page.getByText("Learn like a ninja.")).toBeVisible();
  });

  test("redirects unauthenticated users to / from protected routes", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL("/");
  });

  test("landing page renders Google and Apple buttons", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Continue with Google")).toBeVisible();
    await expect(page.getByText("Continue with Apple")).toBeVisible();
  });

  test("auth callback redirects to / on missing code", async ({ page }) => {
    await page.goto("/auth/callback");
    await expect(page).toHaveURL(/\/\?error=auth/, { timeout: 10000 });
  });

  test("redirects unauthenticated users to / from /play/math", async ({ page }) => {
    await page.goto("/play/math");
    await expect(page).toHaveURL("/");
  });
});
