import { test, expect } from "@playwright/test";

test.describe("Dashboard (unauthenticated)", () => {
  test("redirects to /sign-in", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/sign-in/);
  });
});

// Authenticated dashboard tests require a seeded test user.
// These run against a real Supabase instance with test credentials.
test.describe("Dashboard (authenticated)", () => {
  test.skip(
    !process.env.TEST_USER_EMAIL || !process.env.SUPABASE_SERVICE_ROLE_KEY,
    "Set TEST_USER_EMAIL and SUPABASE_SERVICE_ROLE_KEY to run authenticated tests"
  );

  test.beforeEach(async ({ page }) => {
    // Generate a magic link server-side (no email sent) and navigate to it.
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
    const { data } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: process.env.TEST_USER_EMAIL!,
    });
    const link = data?.properties?.action_link;
    if (!link) throw new Error("generateLink returned no action_link");
    await page.goto(link);
    await page.waitForURL(/\/dashboard/, { timeout: 10000 });
  });

  test("shows all four subjects", async ({ page }) => {
    for (const subject of ["math", "reading", "science", "writing"]) {
      await expect(page.getByText(subject, { exact: false })).toBeVisible();
    }
  });

  test("shows level for each subject", async ({ page }) => {
    await expect(page.getByText(/Lv \d+/).first()).toBeVisible();
  });
});
