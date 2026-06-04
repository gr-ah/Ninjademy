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
    !process.env.TEST_USER_EMAIL,
    "Set TEST_USER_EMAIL and TEST_USER_PASSWORD to run authenticated tests"
  );

  test.beforeEach(async ({ page }) => {
    // Sign in via Supabase password auth (test user only)
    await page.goto("/sign-in");
    await page.evaluate(
      async ({ url, key, email, password }) => {
        const { createClient } = await import("@supabase/supabase-js");
        const client = createClient(url, key);
        await client.auth.signInWithPassword({ email, password });
      },
      {
        url: process.env.NEXT_PUBLIC_SUPABASE_URL!,
        key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        email: process.env.TEST_USER_EMAIL!,
        password: process.env.TEST_USER_PASSWORD!,
      }
    );
    await page.goto("/dashboard");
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
