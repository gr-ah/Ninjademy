import { test, expect } from "@playwright/test";

test.describe("Auth flow", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("unauthenticated users see landing page at /", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL("/");
    await expect(page.getByText("Learn like a ninja.")).toBeVisible();
  });

  test("redirects unauthenticated users to /sign-in from protected routes", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test("redirects /dashboard to /sign-in when unauthenticated", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test("sign-in page renders Google and Apple buttons", async ({ page }) => {
    await page.goto("/sign-in");
    await expect(page.getByText("Continue with Google")).toBeVisible();
    await expect(page.getByText("Continue with Apple")).toBeVisible();
  });

  test("sign-in page shows app title", async ({ page }) => {
    await page.goto("/sign-in");
    await expect(page.getByText("Ninjademy")).toBeVisible();
  });

  test("auth callback redirects to /sign-in on missing code", async ({ page }) => {
    await page.goto("/auth/callback");
    await expect(page).toHaveURL(/\/sign-in\?error=auth/, { timeout: 10000 });
  });

  test("redirects unauthenticated users to /sign-in from /play/math", async ({ page }) => {
    await page.goto("/play/math");
    await expect(page).toHaveURL(/\/sign-in/);
  });
});
