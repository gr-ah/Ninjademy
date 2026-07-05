import { test, expect } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";

// Drives the actual Student-tab signup/signin/consent flows end-to-end against
// a real (dev) Supabase project — unlike student-auth.spec.ts (UI-only tab
// checks), these create real throwaway accounts and clean them up afterward.
const TEST_PASSWORD = process.env["TEST_USER_PASSWORD"] ?? "E2e-Test_Local#1!";
const SYNTHETIC_DOMAIN = "students.ninjademy.internal";

function uniqueUsername(prefix: string): string {
  // Matches the ^[a-z0-9_]{3,20}$ constraint — keep well under 20 chars.
  return `${prefix}${Date.now()}`.slice(0, 20);
}

test.describe("Student username/password auth (unauthenticated)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test.skip(
    !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set SUPABASE_SERVICE_ROLE_KEY to run student signup/signin E2E"
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let admin: SupabaseClient<any, any, any>;
  const createdUserIds: string[] = [];
  const createdPendingTokens: string[] = [];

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
    for (const token of createdPendingTokens) {
      await admin.from("pending_child_signup").delete().eq("token", token);
    }
  });

  test("13+ signup with a username reaches the dashboard", async ({ page }) => {
    const username = uniqueUsername("e2esignup");

    await page.goto("/");
    await page.getByRole("tab", { name: "Student" }).last().click();
    await page.getByRole("tab", { name: "Create account" }).last().click();

    await page.getByPlaceholder("Username or email").last().fill(username);
    await page.getByPlaceholder("Password (8+ characters)").last().fill(TEST_PASSWORD);
    await page.getByLabel("Birth month").selectOption("1");
    await page.getByLabel("Birth year").selectOption("1990");
    await page.getByRole("button", { name: "Create account" }).last().click();

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15000 });

    const { data: { users } } = await admin.auth.admin.listUsers({ perPage: 1000 });
    const created = users.find((u) => u.email === `${username}@${SYNTHETIC_DOMAIN}`);
    expect(created).toBeTruthy();
    if (created) createdUserIds.push(created.id);
  });

  test("existing username signs in and reaches the dashboard", async ({ page }) => {
    const username = uniqueUsername("e2esignin");
    const { data: fixture, error } = await admin.auth.admin.createUser({
      email: `${username}@${SYNTHETIC_DOMAIN}`,
      password: TEST_PASSWORD,
      email_confirm: true,
      user_metadata: { username, name: username, birth_month: 1, birth_year: 1990 },
    });
    if (error || !fixture.user) throw new Error(`fixture user creation failed: ${error?.message}`);
    createdUserIds.push(fixture.user.id);

    await page.goto("/");
    await page.getByRole("tab", { name: "Student" }).last().click();
    // "Sign in" is the default mode tab — no need to click it.
    await page.getByPlaceholder("Username or email").last().fill(username);
    await page.getByPlaceholder("Password").last().fill(TEST_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).last().click();

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15000 });
  });

  test("under-13 signup blocks account creation and captures consent", async ({ page }) => {
    const username = uniqueUsername("e2eminor");
    const parentEmail = `e2e-parent-${Date.now()}+support@ninjademy.ca`;
    const currentYear = new Date().getFullYear();

    await page.goto("/");
    await page.getByRole("tab", { name: "Student" }).last().click();
    await page.getByRole("tab", { name: "Create account" }).last().click();

    await page.getByPlaceholder("Username or email").last().fill(username);
    await page.getByPlaceholder("Password (8+ characters)").last().fill(TEST_PASSWORD);
    await page.getByLabel("Birth month").selectOption("1");
    await page.getByLabel("Birth year").selectOption(String(currentYear - 8));
    await page.getByRole("button", { name: "Create account" }).last().click();

    // Blocked-minor consent form appears inline — no account created yet.
    await page.getByLabel("Your first name").fill("Alex");
    await page.getByLabel("Parent or guardian email").fill(parentEmail);
    await page.getByRole("button", { name: "Ask my parent" }).last().click();

    await expect(page.getByText("We've emailed your parent or guardian.")).toBeVisible({
      timeout: 10000,
    });

    const { data: { users } } = await admin.auth.admin.listUsers({ perPage: 1000 });
    expect(users.find((u) => u.email === `${username}@${SYNTHETIC_DOMAIN}`)).toBeUndefined();

    const { data: pending } = await admin
      .from("pending_child_signup")
      .select("token")
      .eq("parent_email", parentEmail)
      .maybeSingle();
    expect(pending).toBeTruthy();
    if (pending) createdPendingTokens.push(pending.token as string);
  });
});
