// Parent dashboard E2E — requires TEST_USER_EMAIL_PARENT secret in CI
import { test, expect } from "@playwright/test";
import { AUTH_STATE_FILE_PARENT } from "./global-setup";

// ── Unauthenticated ──────────────────────────────────────────────────────────

test.describe("Parent dashboard (unauthenticated)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("redirects /parent/dashboard to /sign-in", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await expect(page).toHaveURL(/\/sign-in/, { timeout: 10000 });
  });

  test("redirects /parent/children/new to /sign-in", async ({ page }) => {
    await page.goto("/parent/children/new");
    await expect(page).toHaveURL(/\/sign-in/, { timeout: 10000 });
  });

  test("redirects /parent/settings to /sign-in", async ({ page }) => {
    await page.goto("/parent/settings");
    await expect(page).toHaveURL(/\/sign-in/, { timeout: 10000 });
  });
});

// ── Authenticated as parent ──────────────────────────────────────────────────
// All tests here use the dedicated parent test user (TEST_USER_EMAIL_PARENT,
// role=parent). Role is guaranteed by global-setup — never mutated during tests.

test.describe("Parent dashboard (authenticated as parent)", () => {
  test.use({ storageState: AUTH_STATE_FILE_PARENT });
  test.skip(
    !process.env["TEST_USER_EMAIL_PARENT"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL_PARENT and SUPABASE_SERVICE_ROLE_KEY to run parent-role tests"
  );

  test.beforeEach(async ({ context }) => {
    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) test.skip();
  });

  // Overview ─────────────────────────────────────────────────────────────────

  test("shows nav: Overview, Add child, Settings", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });
    await expect(page.getByRole("link", { name: "Overview" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Add child" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Settings" })).toBeVisible();
  });

  test("shows Add first child CTA when no children", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });

    const hasNoChildren = await page.getByText("No children yet").isVisible().catch(() => false);
    if (!hasNoChildren) { test.skip(); return; }

    await expect(page.getByRole("link", { name: "Add first child" })).toBeVisible();
  });

  test("shows subject grid and session history when children exist", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });

    const hasChildren = await page.getByText("No children yet").isVisible()
      .then((v) => !v)
      .catch(() => false);
    if (!hasChildren) { test.skip(); return; }

    for (const subject of ["Math", "Reading", "Science", "Writing", "Coding"]) {
      await expect(page.getByText(subject).first()).toBeVisible();
    }
    await expect(page.getByText(/Lv \d+/).first()).toBeVisible();
    await expect(page.getByText("Session History (last 30 days)")).toBeVisible();
    await expect(page.getByText("Weekly Accuracy")).toBeVisible();
  });

  test("shows Edit child link and + Add child link when children exist", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });

    const hasChildren = await page.getByText("No children yet").isVisible()
      .then((v) => !v)
      .catch(() => false);
    if (!hasChildren) { test.skip(); return; }

    await expect(page.getByRole("link", { name: /Edit .+/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "+ Add child" })).toBeVisible();
  });

  // Add child ────────────────────────────────────────────────────────────────

  test("/parent/children/new shows create-child form", async ({ page }) => {
    await page.goto("/parent/children/new");
    await page.waitForURL(/\/parent\/children\/new/, { timeout: 10000 });
    await expect(page.getByLabel("Name")).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Create account" })).toBeVisible();
  });

  test("/parent/children/new: empty submission does not navigate away", async ({ page }) => {
    await page.goto("/parent/children/new");
    await page.waitForURL(/\/parent\/children\/new/, { timeout: 10000 });
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/parent\/children\/new/);
  });

  // Edit child ───────────────────────────────────────────────────────────────

  test("/parent/children/[invalid-id] redirects to /parent/dashboard", async ({ page }) => {
    await page.goto("/parent/children/00000000-0000-0000-0000-000000000000");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });
    await expect(page).toHaveURL(/\/parent\/dashboard/);
  });

  // Settings ─────────────────────────────────────────────────────────────────

  test("/parent/settings shows name, email, and password forms", async ({ page }) => {
    await page.goto("/parent/settings");
    await page.waitForURL(/\/parent\/settings/, { timeout: 10000 });
    await expect(page.getByRole("heading", { name: "Account settings" })).toBeVisible();
    await expect(page.getByText("Display name")).toBeVisible();
    await expect(page.getByText("Email address")).toBeVisible();
    await expect(page.getByText("New password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Update email" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Update password" })).toBeVisible();
  });

  test("/parent/settings Settings nav link navigates correctly", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });
    await page.getByRole("link", { name: "Settings" }).click();
    await page.waitForURL(/\/parent\/settings/, { timeout: 8000 });
    await expect(page).toHaveURL(/\/parent\/settings/);
  });
});

// ── Child edit + privacy controls ────────────────────────────────────────────
// Creates a child account, exercises the edit and privacy control flows, then
// deletes the child. Serial so each step builds on the previous one's state.

let childId = "";

test.describe("Child edit flow", () => {
  test.use({ storageState: AUTH_STATE_FILE_PARENT });
  test.describe.configure({ mode: "serial" });
  test.skip(
    !process.env["TEST_USER_EMAIL_PARENT"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL_PARENT and SUPABASE_SERVICE_ROLE_KEY to run parent-role tests"
  );

  test.beforeEach(async ({ context }) => {
    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) test.skip();
  });

  test("creates a child account and redirects to /parent/dashboard", async ({ page }) => {
    await page.goto("/parent/children/new");
    await page.waitForURL(/\/parent\/children\/new/, { timeout: 10000 });
    await page.getByLabel("Name").fill("E2E Test Child");
    await page.getByLabel("Email").fill(`e2e-child-${Date.now()}@test.invalid`);
    await page.getByLabel("Password").fill("E2eChild123!");
    await page.getByRole("button", { name: "Create account" }).click();
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 15000 });
    await expect(page.getByRole("link", { name: /Edit E2E Test Child/ })).toBeVisible({ timeout: 10000 });
  });

  test("edit page pre-populates child name", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });
    await page.getByRole("link", { name: /Edit E2E Test Child/ }).click();
    await page.waitForURL(/\/parent\/children\/.+/, { timeout: 10000 });
    childId = page.url().split("/").at(-1) ?? "";
    await expect(page.locator("input").first()).toHaveValue("E2E Test Child");
  });

  test("Save name shows success message", async ({ page }) => {
    await page.goto(`/parent/children/${childId}`);
    await page.waitForURL(/\/parent\/children\/.+/, { timeout: 10000 });
    const nameInput = page.locator("input").first();
    await nameInput.clear();
    await nameInput.fill("E2E Updated Name");
    await page.getByRole("button", { name: "Save name" }).click();
    await expect(page.getByText("Name updated.")).toBeVisible({ timeout: 10000 });
  });

  test("Update password button gated on 8+ characters", async ({ page }) => {
    await page.goto(`/parent/children/${childId}`);
    await page.waitForURL(/\/parent\/children\/.+/, { timeout: 10000 });
    const passwordInput = page.getByPlaceholder("New password");
    const updateBtn = page.getByRole("button", { name: "Update password" });
    await expect(updateBtn).toBeDisabled();
    await passwordInput.fill("1234567");
    await expect(updateBtn).toBeDisabled();
    await passwordInput.fill("12345678");
    await expect(updateBtn).toBeEnabled();
  });

  test("pause toggle changes account status", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });
    const toggleBtn = page.getByRole("button", { name: /Active|Paused/ });
    await expect(toggleBtn).toBeVisible({ timeout: 8000 });
    const initialText = await toggleBtn.textContent();
    await toggleBtn.click();
    // Server action + revalidatePath re-renders the page — wait for opposite state
    const expectedAfter = initialText?.trim() === "Active" ? "Paused" : "Active";
    await expect(toggleBtn).toHaveText(expectedAfter, { timeout: 12000 });
    // Restore original state
    await toggleBtn.click();
    await expect(toggleBtn).toHaveText(initialText?.trim() ?? "Active", { timeout: 12000 });
  });

  test("reset subject dialog opens and can be cancelled", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });
    await page.getByRole("button", { name: "Reset Math" }).click();
    await expect(page.getByText("Reset progress?")).toBeVisible({ timeout: 8000 });
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByText("Reset progress?")).not.toBeVisible({ timeout: 5000 });
  });

  test("reset subject dialog: confirm resets without error", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });
    await page.getByRole("button", { name: "Reset Math" }).click();
    await expect(page.getByText("Reset progress?")).toBeVisible({ timeout: 8000 });
    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page.getByText("Reset progress?")).not.toBeVisible({ timeout: 8000 });
  });

  test("cleanup: delete the test child account", async ({ page }) => {
    await page.goto(`/parent/children/${childId}`);
    await page.waitForURL(/\/parent\/children\/.+/, { timeout: 10000 });
    await page.getByRole("button", { name: "Remove child" }).click();
    await expect(page.getByRole("button", { name: "Delete account" })).toBeVisible({ timeout: 5000 });
    await page.getByRole("button", { name: "Delete account" }).click();
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 15000 });
    await expect(page.getByRole("link", { name: /Edit E2E/ })).not.toBeVisible({ timeout: 5000 });
  });
});
