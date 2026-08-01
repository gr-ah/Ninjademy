// Product tour E2E — requires TEST_USER_EMAIL_EDUCATOR/TEST_USER_EMAIL_PARENT
// and SUPABASE_SERVICE_ROLE_KEY in CI.
//
// driver.js's own overlay/highlight positioning, popover placement, and
// scroll-into-view behavior aren't practical to assert meaningfully here —
// those are verified manually in-browser (see docs/product-tours.md). These
// tests only cover the app-level contract: auto-start once, persistence
// across reload, and manual replay. Empty-vs-populated step selection is
// covered by unit tests (lib/tours/*.test.ts) instead of forcing a specific
// class/child count here, since fullyParallel specs create/delete classes on
// this same shared educator fixture and forcing an empty state would race them.
import { test, expect } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AUTH_STATE_FILE_PARENT, AUTH_STATE_FILE_EDUCATOR } from "./global-setup";

async function makeAdmin() {
  const { createClient } = await import("@supabase/supabase-js");
  const ws = await import("ws");
  return createClient(
    process.env["NEXT_PUBLIC_SUPABASE_URL"]!,
    process.env["SUPABASE_SERVICE_ROLE_KEY"]!,
    { realtime: { transport: ws.default as unknown as typeof WebSocket } }
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function findUserId(admin: SupabaseClient<any, any, any>, email: string): Promise<string> {
  const { data: { users } } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const user = users.find((u) => u.email === email);
  if (!user) throw new Error(`test user not found: ${email}`);
  return user.id;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function resetCompletedTours(admin: SupabaseClient<any, any, any>, userId: string) {
  await admin.from("users").update({ completed_tours: [] }).eq("id", userId);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function getCompletedTours(admin: SupabaseClient<any, any, any>, userId: string): Promise<string[]> {
  const { data } = await admin.from("users").select("completed_tours").eq("id", userId).single();
  return (data as { completed_tours: string[] } | null)?.completed_tours ?? [];
}

test.describe("Product tour — educator dashboard", () => {
  test.use({ storageState: AUTH_STATE_FILE_EDUCATOR });
  test.skip(
    !process.env["TEST_USER_EMAIL_EDUCATOR"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL_EDUCATOR and SUPABASE_SERVICE_ROLE_KEY to run these tests"
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let admin: SupabaseClient<any, any, any>;
  let userId: string;

  test.beforeAll(async () => {
    admin = await makeAdmin();
    userId = await findUserId(admin, process.env["TEST_USER_EMAIL_EDUCATOR"]!);
  });

  test.beforeEach(async ({ context }) => {
    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) test.skip();
    await resetCompletedTours(admin, userId);
  });

  test("auto-starts on first visit, persists across reload, and can be replayed manually", async ({ page }) => {
    await page.goto("/educator/dashboard");

    const popover = page.locator(".driver-popover");
    await expect(popover).toBeVisible({ timeout: 10000 });

    await page.locator(".driver-popover-close-btn").click();
    await expect(popover).not.toBeVisible();

    await expect
      .poll(async () => getCompletedTours(admin, userId), { timeout: 10000 })
      .toContain("educator-dashboard");

    await page.reload();
    await expect(popover).not.toBeVisible();

    await page.getByRole("button", { name: /Take a tour/i }).click();
    await expect(popover).toBeVisible();
  });
});

test.describe("Product tour — parent dashboard", () => {
  test.use({ storageState: AUTH_STATE_FILE_PARENT });
  test.skip(
    !process.env["TEST_USER_EMAIL_PARENT"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL_PARENT and SUPABASE_SERVICE_ROLE_KEY to run these tests"
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let admin: SupabaseClient<any, any, any>;
  let userId: string;

  test.beforeAll(async () => {
    admin = await makeAdmin();
    userId = await findUserId(admin, process.env["TEST_USER_EMAIL_PARENT"]!);
  });

  test.beforeEach(async ({ context }) => {
    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) test.skip();
    await resetCompletedTours(admin, userId);
  });

  test("auto-starts on first visit, persists across reload, and can be replayed manually", async ({ page }) => {
    await page.goto("/parent/dashboard");

    const popover = page.locator(".driver-popover");
    await expect(popover).toBeVisible({ timeout: 10000 });

    await page.locator(".driver-popover-close-btn").click();
    await expect(popover).not.toBeVisible();

    await expect
      .poll(async () => getCompletedTours(admin, userId), { timeout: 10000 })
      .toContain("parent-dashboard");

    await page.reload();
    await expect(popover).not.toBeVisible();

    await page.getByRole("button", { name: /Take a tour/i }).click();
    await expect(popover).toBeVisible();
  });
});
