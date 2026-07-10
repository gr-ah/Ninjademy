import { test, expect } from "@playwright/test";
import { waitForPlayPage, selectAnswer, submitAnswer } from "./helpers/game";

// ── unauthenticated ────────────────────────────────────────────────────────

test.describe("Play page (unauthenticated)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("redirects /play/math to / for unauthenticated users", async ({ page }) => {
    await page.goto("/play/math");
    await expect(page).toHaveURL("/");
  });

  test("redirects unknown subject to / for unauthenticated users", async ({ page }) => {
    await page.goto("/play/invalid");
    await expect(page).toHaveURL("/");
  });
});

// ── authenticated ──────────────────────────────────────────────────────────

test.describe("Play page (authenticated)", () => {
  // Serial within each project: tests share the same user session in Supabase,
  // so running them concurrently within a project causes session state conflicts.
  test.describe.configure({ mode: "serial" });
  // Supabase auth cookies are unreliable on webkit in CI (slow cold connections
  // cause the middleware getUser() to fail → redirect to /). Game logic
  // is server-rendered — no browser-specific behavior to cover on mobile.
  test.skip(({ browserName }) => browserName !== "chromium");
  test.skip(
    (!process.env["TEST_USER_EMAIL"] && !process.env["TEST_USER_EMAIL_MOBILE"]) || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL / TEST_USER_EMAIL_MOBILE and SUPABASE_SERVICE_ROLE_KEY to run authenticated tests"
  );
  // storageState is set per-project in playwright.config.ts; if the project's
  // auth file has no cookies (e.g. mobile without TEST_USER_EMAIL_MOBILE set),
  // skip gracefully rather than letting the test fail with a redirect to /.
  test.beforeEach(async ({ context }) => {
    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) {
      test.skip();
    }
  });

  test("loads the play page with a question or no-questions fallback", async ({ page }) => {
    await page.goto("/play/math");
    await expect(
      page.getByText(/\d+ of \d+/).or(page.getByText("No questions available"))
    ).toBeVisible({ timeout: 10000 });
  });

  test("Submit is disabled before an answer is selected", async ({ page }) => {
    await page.goto("/play/math");
    if (await waitForPlayPage(page)) test.skip();
    await expect(page.getByRole("button", { name: "Submit" })).toBeDisabled();
  });

  test("selecting an answer enables the Submit button", async ({ page }) => {
    await page.goto("/play/math");
    if (await waitForPlayPage(page)) test.skip();
    await selectAnswer(page);
    await expect(page.getByRole("button", { name: "Submit" })).toBeEnabled();
  });

  test("submitting an answer shows correct or incorrect feedback", async ({ page }) => {
    await page.goto("/play/math");
    if (await waitForPlayPage(page)) test.skip();
    await submitAnswer(page);
    // 20 s to accommodate cold Supabase connection on first answer submission.
    await expect(
      page.getByText("Correct!").or(page.getByText("Incorrect"))
    ).toBeVisible({ timeout: 20000 });
  });

  test("feedback shows the continue control after answering", async ({ page }) => {
    await page.goto("/play/math");
    if (await waitForPlayPage(page)) test.skip();
    await submitAnswer(page);
    await expect(
      page.getByRole("button", { name: /^(Continue to question \d+ of \d+|See results)$/ })
    ).toBeVisible({ timeout: 20000 });
  });

  test("Quit returns to /dashboard", async ({ page }) => {
    await page.goto("/play/math");
    if (await waitForPlayPage(page)) test.skip();
    await page.getByRole("button", { name: "Quit" }).click();
    // handleQuit awaits /api/sessions/[id]/end before navigating — allow 20 s
    // to match the budget used by session-resume's cleanup test.
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20000 });
  });

  test("no-questions fallback shows back-to-dashboard link", async ({ page }) => {
    // Use 'coding' which is less likely to have seed data than 'math'
    await page.goto("/play/coding");
    await waitForPlayPage(page);
    // Check this specific state directly rather than via waitForPlayPage's
    // return value, which also covers the (unrelated) paywall case.
    if (!(await page.getByText("No questions available").isVisible())) test.skip();
    await expect(page.getByText("← Back to dashboard")).toBeVisible({ timeout: 10000 });
  });
});
