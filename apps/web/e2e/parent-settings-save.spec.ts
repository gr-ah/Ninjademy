import { test, expect, type Page } from "@playwright/test";
import { AUTH_STATE_FILE_PARENT } from "./global-setup";

// Not `locator("input").first()`: Next.js injects a hidden
// <input name="$ACTION_ID_..."> into every server-action form, and it sorts
// first in the DOM, so .first() resolves to an element that can never become
// visible and the action just times out. Scope to the form instead.
const displayNameInput = (page: Page) =>
  page.locator("form").filter({ hasText: "Display name" }).getByRole("textbox");

// Tests actual save actions on /parent/settings — not just that the forms render.
// Serial to avoid cross-test state leakage (name change must clean up after itself).
test.describe("Parent settings save actions", () => {
  test.use({ storageState: AUTH_STATE_FILE_PARENT });
  test.describe.configure({ mode: "serial" });
  test.skip(
    !process.env["TEST_USER_EMAIL_PARENT"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL_PARENT and SUPABASE_SERVICE_ROLE_KEY to run these tests"
  );

  test.beforeEach(async ({ context }) => {
    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) {
      test.skip();
    }
  });

  test("display name save shows success message", async ({ page }) => {
    await page.goto("/parent/settings");
    const nameInput = displayNameInput(page);
    await nameInput.clear();
    await nameInput.fill("TestParentName");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Name updated.")).toBeVisible({ timeout: 10000 });
  });

  test("saved display name persists after page reload", async ({ page }) => {
    await page.goto("/parent/settings");
    await expect(displayNameInput(page)).toHaveValue("TestParentName", { timeout: 8000 });
  });

  test("display name cleanup: restore to original", async ({ page }) => {
    const originalName = (process.env["TEST_USER_EMAIL_PARENT"] ?? "").split("@")[0] ?? "parent";
    await page.goto("/parent/settings");
    const nameInput = displayNameInput(page);
    await nameInput.clear();
    await nameInput.fill(originalName);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Name updated.")).toBeVisible({ timeout: 10000 });
  });

  test("Update password button is gated on 8+ characters", async ({ page }) => {
    await page.goto("/parent/settings");
    const passwordInput = page.getByPlaceholder("New password");
    const updateBtn = page.getByRole("button", { name: "Update password" });
    await expect(updateBtn).toBeDisabled();
    await passwordInput.fill("1234567"); // 7 chars
    await expect(updateBtn).toBeDisabled();
    await passwordInput.fill("12345678"); // 8 chars
    await expect(updateBtn).toBeEnabled();
  });

  test("Update email button is enabled when email is changed", async ({ page }) => {
    await page.goto("/parent/settings");
    const emailInput = page.locator('input[type="email"]');
    await emailInput.fill("changed-e2e@test.invalid");
    await expect(page.getByRole("button", { name: "Update email" })).toBeEnabled();
  });
});
