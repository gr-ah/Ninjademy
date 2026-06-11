import { test, expect } from "@playwright/test";

test.describe("Sign-in page", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test.beforeEach(async ({ page }) => {
    await page.goto("/sign-in");
  });

  test("shows email input and Send link button by default", async ({ page }) => {
    await expect(page.getByPlaceholder("you@example.com").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Send link" })).toBeVisible();
  });

  test("shows OAuth buttons", async ({ page }) => {
    await expect(page.getByText("Continue with Google")).toBeVisible();
    await expect(page.getByText("Continue with Apple")).toBeVisible();
  });

  test("does not show password option", async ({ page }) => {
    await expect(page.getByText("Use password instead")).not.toBeVisible();
    await expect(page.getByPlaceholder("Password")).not.toBeVisible();
  });
});
