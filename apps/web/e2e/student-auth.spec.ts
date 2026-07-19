import { test, expect } from "@playwright/test";

// Unauthenticated UI checks for the Parent/Student auth split on the landing page.
// No account creation — just that the tabs reveal the right forms.
test.describe("Landing auth panel (unauthenticated)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("defaults to the Parent / Educator tab (email + OAuth)", async ({ page }) => {
    await expect(page.getByPlaceholder("you@example.com").last()).toBeVisible();
    await expect(page.getByText("Continue with Google").last()).toBeVisible();
  });

  test("Student tab reveals username/password sign-in", async ({ page }) => {
    await page.getByRole("tab", { name: "Student" }).last().click();
    await expect(page.getByPlaceholder("Username or email").last()).toBeVisible();
    // Student tab must never show OAuth.
    await expect(page.getByText("Continue with Google")).toHaveCount(0);
    // Create-account sub-tab exists.
    await expect(page.getByRole("tab", { name: "Create account" }).last()).toBeVisible();
  });

  test("switching back to Parent / Educator restores the email form", async ({ page }) => {
    await page.getByRole("tab", { name: "Student" }).last().click();
    await page.getByRole("tab", { name: "Parent / Educator" }).last().click();
    await expect(page.getByPlaceholder("you@example.com").last()).toBeVisible();
  });
});
