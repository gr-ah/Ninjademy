import { test, expect } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AUTH_STATE_FILE_EDUCATOR } from "./global-setup";

// Requires a class id, not any segment — /educator/classes/new would match a
// permissive [^/]+ and pass before the redirect fires. See educator-bulk-import.
const CLASS_URL = /\/educator\/classes\/[0-9a-f-]{36}$/;

test.describe("Educator dashboard (unauthenticated)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("redirects /educator/dashboard to /", async ({ page }) => {
    await page.goto("/educator/dashboard");
    await expect(page).toHaveURL("/", { timeout: 10000 });
  });

  test("redirects /educator/settings to /", async ({ page }) => {
    await page.goto("/educator/settings");
    await expect(page).toHaveURL("/", { timeout: 10000 });
  });
});

test.describe("Educator dashboard", () => {
  test.use({ storageState: AUTH_STATE_FILE_EDUCATOR });
  test.skip(
    !process.env["TEST_USER_EMAIL_EDUCATOR"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL_EDUCATOR and SUPABASE_SERVICE_ROLE_KEY to run these tests"
  );

  // Every class/student this file creates against the real (dev) Supabase
  // project is throwaway — left uncleaned, student accounts pile up forever
  // and eventually exhaust generateUsernameCandidate's 20-attempt retry
  // space for names sharing a truncated base (e.g. every "E2E Student
  // <timestamp>" run today collides on the same 16-char-truncated prefix),
  // which is exactly what broke this spec once the dev project accumulated
  // enough leftover accounts. Mirrors student-signup.spec.ts's afterAll
  // cleanup pattern.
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
    // Users first — class_students/subject_levels cascade off the auth user,
    // same hard-delete primitive removeChild/deleteParentAccount already use.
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

  test("shows the fixture school name and nav on the dashboard", async ({ page }) => {
    await page.goto("/educator/dashboard");
    await expect(page.getByText("E2E Test School")).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole("link", { name: "Add students" })).toBeVisible();
  });

  test("creating a class shows it on the dashboard and the class page", async ({ page }) => {
    const className = `E2E Class ${Date.now()}`;
    await page.goto("/educator/classes/new");
    await page.getByLabel("Class name").fill(className);
    await page.getByRole("button", { name: "Create class" }).click();
    await expect(page).toHaveURL(CLASS_URL, { timeout: 10000 });
    createdClassIds.push(new URL(page.url()).pathname.split("/").pop()!);
    await expect(page.getByRole("heading", { name: className })).toBeVisible();

    await page.goto("/educator/dashboard");
    await expect(page.getByText(className)).toBeVisible();
  });

  test("single-add creates a student and shows generated credentials", async ({ page }) => {
    const className = `E2E Single-Add Class ${Date.now()}`;
    await page.goto("/educator/classes/new");
    await page.getByLabel("Class name").fill(className);
    await page.getByRole("button", { name: "Create class" }).click();
    await expect(page).toHaveURL(CLASS_URL, { timeout: 10000 });
    createdClassIds.push(new URL(page.url()).pathname.split("/").pop()!);

    const studentName = `E2E Student ${Date.now()}`;
    await page.getByLabel("Name").fill(studentName);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Student account created.")).toBeVisible({ timeout: 10000 });
    // Scoped to the credentials panel: once the roster refreshes it lists the
    // student just created, and the table's column header is "Username" too.
    const credentials = page.locator("div").filter({ hasText: "Student account created." }).last();
    await expect(credentials.getByText("Username")).toBeVisible();
    await expect(credentials.getByText("Temporary password")).toBeVisible();

    const { data: { users } } = await admin.auth.admin.listUsers({ perPage: 1000 });
    const created = users.find((u) => u.user_metadata?.["name"] === studentName);
    if (created) createdUserIds.push(created.id);
  });
});
