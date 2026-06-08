import { test, expect } from "@playwright/test";

// Helper: sign in via Supabase JS (bypasses the UI, same pattern as dashboard.spec.ts)
async function signIn(page: import("@playwright/test").Page) {
  await page.goto("/sign-in");
  await page.evaluate(
    async ({ url, key, email, password }) => {
      const { createClient } = await import("@supabase/supabase-js");
      await createClient(url, key).auth.signInWithPassword({ email, password });
    },
    {
      url: process.env.NEXT_PUBLIC_SUPABASE_URL!,
      key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      email: process.env.TEST_USER_EMAIL!,
      password: process.env.TEST_USER_PASSWORD!,
    }
  );
}

// ── unauthenticated ────────────────────────────────────────────────────────

test.describe("Play page (unauthenticated)", () => {
  test("redirects /play/math to /sign-in", async ({ page }) => {
    await page.goto("/play/math");
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test("redirects unknown subject to /sign-in for unauthenticated users", async ({ page }) => {
    await page.goto("/play/invalid");
    await expect(page).toHaveURL(/\/sign-in/);
  });
});

// ── authenticated ──────────────────────────────────────────────────────────

test.describe("Play page (authenticated)", () => {
  test.skip(
    !process.env.TEST_USER_EMAIL,
    "Set TEST_USER_EMAIL and TEST_USER_PASSWORD to run authenticated tests"
  );

  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  test("loads the play page with a question or no-questions fallback", async ({ page }) => {
    await page.goto("/play/math");
    await expect(
      page.getByText(/Question \d+ of \d+/).or(page.getByText("No questions available"))
    ).toBeVisible({ timeout: 10000 });
  });

  test("Submit is disabled before an answer is selected", async ({ page }) => {
    await page.goto("/play/math");

    const noQuestions = await page.getByText("No questions available").isVisible();
    if (noQuestions) test.skip();

    await page.waitForSelector('[role="radio"]');
    await expect(page.getByRole("button", { name: "Submit" })).toBeDisabled();
  });

  test("selecting an answer enables the Submit button", async ({ page }) => {
    await page.goto("/play/math");

    const noQuestions = await page.getByText("No questions available").isVisible();
    if (noQuestions) test.skip();

    await page.waitForSelector('[role="radio"]');
    await page.getByRole("radio").first().click();
    await expect(page.getByRole("button", { name: "Submit" })).toBeEnabled();
  });

  test("submitting an answer shows correct or incorrect feedback", async ({ page }) => {
    await page.goto("/play/math");

    const noQuestions = await page.getByText("No questions available").isVisible();
    if (noQuestions) test.skip();

    await page.waitForSelector('[role="radio"]');
    await page.getByRole("radio").first().click();
    await page.getByRole("button", { name: "Submit" }).click();

    await expect(
      page.getByText("Correct!").or(page.getByText("Incorrect"))
    ).toBeVisible({ timeout: 10000 });
  });

  test("feedback shows Next button after answering", async ({ page }) => {
    await page.goto("/play/math");

    const noQuestions = await page.getByText("No questions available").isVisible();
    if (noQuestions) test.skip();

    await page.waitForSelector('[role="radio"]');
    await page.getByRole("radio").first().click();
    await page.getByRole("button", { name: "Submit" }).click();

    await expect(
      page.getByRole("button", { name: /Next|See results/ })
    ).toBeVisible({ timeout: 10000 });
  });

  test("Quit returns to /dashboard", async ({ page }) => {
    await page.goto("/play/math");

    const noQuestions = await page.getByText("No questions available").isVisible();
    if (noQuestions) test.skip();

    await page.waitForSelector('[role="radio"]');
    await page.getByRole("button", { name: "Quit" }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 10000 });
  });

  test("no-questions fallback shows back-to-dashboard link", async ({ page }) => {
    // This test is only meaningful when the DB has no questions for the subject.
    // Use 'coding' which is less likely to have seed data than 'math'.
    await page.goto("/play/coding");

    const hasQuestions = await page.getByRole("radio").first().isVisible().catch(() => false);
    if (hasQuestions) test.skip();

    await expect(page.getByText("← Back to dashboard")).toBeVisible({ timeout: 10000 });
  });
});
