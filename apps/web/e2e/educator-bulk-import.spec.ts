import { test, expect } from "@playwright/test";
import { AUTH_STATE_FILE_EDUCATOR } from "./global-setup";

// Must match a class id specifically, not any segment: the create form itself
// lives at /educator/classes/new, so a permissive [^/]+ matches "new" and the
// assertion passes instantly — before createClass has redirected anywhere —
// leaving classId === "new". /educator/roster/add?classId=new then fails
// verifyClassOwnership (22P02, "new" isn't a uuid) and silently redirects to
// the dashboard, so the roster form never renders.
const CLASS_URL = /\/educator\/classes\/[0-9a-f-]{36}$/;

test.describe("Educator bulk student import", () => {
  test.use({ storageState: AUTH_STATE_FILE_EDUCATOR });
  test.skip(
    !process.env["TEST_USER_EMAIL_EDUCATOR"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL_EDUCATOR and SUPABASE_SERVICE_ROLE_KEY to run these tests"
  );

  test.beforeEach(async ({ context }) => {
    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) {
      test.skip();
    }
  });

  test("paste-based bulk add creates accounts and shows per-row results", async ({ page }) => {
    // Fresh class per run so roster state from other specs/runs can't collide.
    const className = `E2E Bulk Class ${Date.now()}`;
    await page.goto("/educator/classes/new");
    await page.getByLabel("Class name").fill(className);
    await page.getByRole("button", { name: "Create class" }).click();
    await expect(page).toHaveURL(CLASS_URL, { timeout: 10000 });
    const classId = new URL(page.url()).pathname.split("/").pop();

    await page.goto(`/educator/roster/add?classId=${classId}`);
    const suffix = Date.now();
    await page
      .getByPlaceholder(/Ava Chen/)
      .fill(`E2E Student One ${suffix}\nE2E Student Two ${suffix}`);
    await page.getByRole("button", { name: "Preview" }).click();
    await expect(page.getByText("2 students ready to add")).toBeVisible();

    await page.getByRole("button", { name: /Create 2 accounts/ }).click();
    await expect(page.getByText("2 accounts created")).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole("button", { name: "Download credentials (CSV)" })).toBeVisible();
  });

  test("a malformed row is skipped at preview without blocking the valid rows", async ({ page }) => {
    const className = `E2E Bulk Errors Class ${Date.now()}`;
    await page.goto("/educator/classes/new");
    await page.getByLabel("Class name").fill(className);
    await page.getByRole("button", { name: "Create class" }).click();
    await expect(page).toHaveURL(CLASS_URL, { timeout: 10000 });
    const classId = new URL(page.url()).pathname.split("/").pop();

    await page.goto(`/educator/roster/add?classId=${classId}`);
    const suffix = Date.now();
    // Line 1 has no name (missing-name parse error); line 2 is valid.
    await page.getByPlaceholder(/Ava Chen/).fill(`, bad@example.com\nE2E Valid Student ${suffix}`);
    await page.getByRole("button", { name: "Preview" }).click();
    await expect(page.getByText("1 student ready to add, 1 row skipped")).toBeVisible();
    await expect(page.getByText("Missing name")).toBeVisible();
  });
});
