import { test, expect } from "@playwright/test";

test.describe("Sign-in page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/sign-in");
  });

  test("shows email input and Send link button by default", async ({ page }) => {
    await expect(page.getByPlaceholder("you@example.com").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Send link" })).toBeVisible();
  });

  test("shows Use password instead toggle", async ({ page }) => {
    await expect(page.getByText("Use password instead")).toBeVisible();
  });

  test("shows OAuth buttons", async ({ page }) => {
    await expect(page.getByText("Continue with Google")).toBeVisible();
    await expect(page.getByText("Continue with Apple")).toBeVisible();
  });

  test("clicking password toggle reveals password form", async ({ page }) => {
    await page.getByText("Use password instead").click();
    await expect(page.getByText("Sign in with password")).toBeVisible();
    await expect(page.getByPlaceholder("you@example.com").first()).toBeVisible();
    await expect(page.getByPlaceholder("Password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  });

  test("password toggle button disappears after clicking", async ({ page }) => {
    await page.getByText("Use password instead").click();
    await expect(page.getByText("Use password instead")).not.toBeVisible();
  });

  test("wrong password shows error message", async ({ page }) => {
    await page.getByText("Use password instead").click();
    // Two email inputs exist (EmailSignIn + PasswordSignIn) — target the second
    await page.getByPlaceholder("you@example.com").nth(1).fill("test@example.com");
    await page.getByPlaceholder("Password").fill("wrongpassword");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.locator("p.text-red-400").first()).toBeVisible({ timeout: 10000 });
  });
});
