import { test, expect } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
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

  // See educator-dashboard.spec.ts's identical block for why: uncleaned
  // throwaway classes/students accumulate in the shared dev Supabase project
  // across every CI run and eventually exhaust the username-collision retry
  // space. Mirrors student-signup.spec.ts's afterAll cleanup pattern.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let admin: SupabaseClient<any, any, any>;
  const createdUserIds: string[] = [];
  const createdClassIds: string[] = [];

  test.beforeAll(async () => {
    const { createClient } = await import("@supabase/supabase-js");
    const ws = await import("ws");
    admin = createClient(
      process.env["NEXT_PUBLIC_SUPABASE_URL"]!,
      process.env["SUPABASE_SERVICE_ROLE_KEY"]!,
      { realtime: { transport: ws.default as unknown as typeof WebSocket } }
    );
  });

  test.afterAll(async () => {
    for (const id of createdUserIds) {
      await admin.auth.admin.deleteUser(id).catch(() => {});
    }
    for (const id of createdClassIds) {
      await admin.from("classes").delete().eq("id", id);
    }
  });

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
    if (classId) createdClassIds.push(classId);

    await page.goto(`/educator/roster/add?classId=${classId}`);
    const suffix = Date.now();
    const studentOneName = `E2E Student One ${suffix}`;
    const studentTwoName = `E2E Student Two ${suffix}`;
    await page.getByPlaceholder(/Ava Chen/).fill(`${studentOneName}\n${studentTwoName}`);
    await page.getByRole("button", { name: "Preview" }).click();
    await expect(page.getByText("2 students ready to add")).toBeVisible();

    await page.getByRole("button", { name: /Create 2 accounts/ }).click();
    await expect(page.getByText("2 accounts created")).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole("button", { name: "Download credentials (CSV)" })).toBeVisible();

    const { data: { users } } = await admin.auth.admin.listUsers({ perPage: 1000 });
    for (const expectedName of [studentOneName, studentTwoName]) {
      const created = users.find((u) => u.user_metadata?.["name"] === expectedName);
      if (created) createdUserIds.push(created.id);
    }
  });

  test("a malformed row is skipped at preview without blocking the valid rows", async ({ page }) => {
    const className = `E2E Bulk Errors Class ${Date.now()}`;
    await page.goto("/educator/classes/new");
    await page.getByLabel("Class name").fill(className);
    await page.getByRole("button", { name: "Create class" }).click();
    await expect(page).toHaveURL(CLASS_URL, { timeout: 10000 });
    const classId = new URL(page.url()).pathname.split("/").pop();
    if (classId) createdClassIds.push(classId);

    await page.goto(`/educator/roster/add?classId=${classId}`);
    const suffix = Date.now();
    // Line 1 has no name (missing-name parse error); line 2 is valid.
    await page.getByPlaceholder(/Ava Chen/).fill(`, bad@example.com\nE2E Valid Student ${suffix}`);
    await page.getByRole("button", { name: "Preview" }).click();
    await expect(page.getByText("1 student ready to add, 1 row skipped")).toBeVisible();
    await expect(page.getByText("Missing name")).toBeVisible();
    // Preview only — "Create accounts" is never clicked, so no student
    // account exists to track/clean up here, just the class above.
  });
});
