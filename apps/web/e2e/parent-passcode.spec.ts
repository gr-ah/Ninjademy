// Parent passcode gate + parent↔child switching (PR #165)
// Tests the PasscodeGate modal that appears when a parent in delegate mode
// clicks "Parent mode" to return to their dashboard.
import { test, expect } from "@playwright/test";
import { AUTH_STATE_FILE_PARENT } from "./global-setup";

test.describe("Parent mode button (delegate mode)", () => {
  test.use({ storageState: AUTH_STATE_FILE_PARENT });
  test.skip(({ browserName }) => browserName !== "chromium");
  test.skip(
    !process.env["TEST_USER_EMAIL_PARENT"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL_PARENT and SUPABASE_SERVICE_ROLE_KEY to run passcode gate tests"
  );

  test.beforeEach(async ({ context }) => {
    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) test.skip();
  });

  // Without the DELEGATE cookie set the parent is redirected to /parent/dashboard.
  // We inject the cookie manually to simulate delegate mode.
  test("dashboard shows 'Parent mode' button in delegate mode", async ({ page, context }) => {
    // First confirm there's at least one child to delegate to
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });

    const hasChildren = !(await page.getByText("No children yet").isVisible().catch(() => false));
    if (!hasChildren) { test.skip(); return; }

    // Click "View as child" on the first child to set the delegate cookie
    const viewBtn = page.getByRole("button", { name: /View as/ }).first();
    const hasViewBtn = await viewBtn.isVisible({ timeout: 5000 }).catch(() => false);
    if (!hasViewBtn) { test.skip(); return; }

    await viewBtn.click();
    await page.waitForURL(/\/dashboard/, { timeout: 10000 });
    // In delegate mode: "Parent mode" shown instead of "Sign out"
    await expect(page.getByRole("button", { name: "Parent mode" })).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole("button", { name: "Sign out" })).not.toBeVisible();
  });

  test("clicking 'Parent mode' opens the passcode gate modal", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });

    const viewBtn = page.getByRole("button", { name: /View as/ }).first();
    const hasViewBtn = await viewBtn.isVisible({ timeout: 5000 }).catch(() => false);
    if (!hasViewBtn) { test.skip(); return; }

    await viewBtn.click();
    await page.waitForURL(/\/dashboard/, { timeout: 10000 });
    await page.getByRole("button", { name: "Parent mode" }).click();

    // PasscodeGate renders as a dialog
    await expect(page.getByRole("dialog", { name: "Parent mode" })).toBeVisible({ timeout: 5000 });
    // Four digit inputs
    await expect(page.getByLabel("Digit 1")).toBeVisible();
    await expect(page.getByLabel("Digit 4")).toBeVisible();
  });

  test("passcode gate Cancel button dismisses the modal", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });

    const viewBtn = page.getByRole("button", { name: /View as/ }).first();
    const hasViewBtn = await viewBtn.isVisible({ timeout: 5000 }).catch(() => false);
    if (!hasViewBtn) { test.skip(); return; }

    await viewBtn.click();
    await page.waitForURL(/\/dashboard/, { timeout: 10000 });
    await page.getByRole("button", { name: "Parent mode" }).click();
    await expect(page.getByRole("dialog", { name: "Parent mode" })).toBeVisible({ timeout: 5000 });
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("dialog", { name: "Parent mode" })).not.toBeVisible({ timeout: 5000 });
    // Still on the child dashboard
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("wrong passcode shows error alert", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });

    const viewBtn = page.getByRole("button", { name: /View as/ }).first();
    const hasViewBtn = await viewBtn.isVisible({ timeout: 5000 }).catch(() => false);
    if (!hasViewBtn) { test.skip(); return; }

    await viewBtn.click();
    await page.waitForURL(/\/dashboard/, { timeout: 10000 });
    await page.getByRole("button", { name: "Parent mode" }).click();
    await expect(page.getByRole("dialog")).toBeVisible({ timeout: 5000 });

    // Enter a wrong passcode
    await page.getByLabel("Digit 1").fill("0");
    await page.getByLabel("Digit 2").fill("0");
    await page.getByLabel("Digit 3").fill("0");
    await page.getByLabel("Digit 4").fill("0");

    // Error alert appears
    await expect(page.getByRole("alert")).toBeVisible({ timeout: 8000 });
    // Still in the modal
    await expect(page.getByRole("dialog")).toBeVisible();
  });
});
