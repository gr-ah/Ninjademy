import { test, expect } from "@playwright/test";
import { AUTH_STATE_FILE } from "./global-setup";

// Waits for the play page to settle into "has questions" or "no questions" state.
// Returns true when no questions are available so callers can skip.
// Handles multiple-choice/true-false (role="radio") and fill-in (label="Your answer").
async function waitForPlayPage(page: import("@playwright/test").Page): Promise<boolean> {
  await expect(
    page.getByRole("radio").first()
      .or(page.getByLabel("Your answer"))
      .or(page.getByText("No questions available"))
  ).toBeVisible({ timeout: 10000 });
  return page.getByText("No questions available").isVisible();
}

// Selects the first available answer regardless of question type.
async function selectAnswer(page: import("@playwright/test").Page): Promise<void> {
  const radio = page.getByRole("radio").first();
  if (await radio.isVisible()) {
    await radio.click();
  } else {
    await page.getByLabel("Your answer").fill("test");
  }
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
  // Serial within each project: tests share the same user session in Supabase,
  // so running them concurrently within a project causes session state conflicts.
  test.describe.configure({ mode: "serial" });
  test.skip(
    !process.env.TEST_USER_EMAIL || !process.env.SUPABASE_SERVICE_ROLE_KEY,
    "Set TEST_USER_EMAIL and SUPABASE_SERVICE_ROLE_KEY to run authenticated tests"
  );
  // Session cookie injected once by global-setup.ts — no per-test sign-in needed
  test.use({ storageState: AUTH_STATE_FILE });

  test("loads the play page with a question or no-questions fallback", async ({ page }) => {
    await page.goto("/play/math");
    await expect(
      page.getByText(/Question \d+ of \d+/).or(page.getByText("No questions available"))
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
    await selectAnswer(page);
    await page.getByRole("button", { name: "Submit" }).click();
    await expect(
      page.getByText("Correct!").or(page.getByText("Incorrect"))
    ).toBeVisible({ timeout: 10000 });
  });

  test("feedback shows Next button after answering", async ({ page }) => {
    await page.goto("/play/math");
    if (await waitForPlayPage(page)) test.skip();
    await selectAnswer(page);
    await page.getByRole("button", { name: "Submit" }).click();
    await expect(
      page.getByRole("button", { name: /Next|See results/ })
    ).toBeVisible({ timeout: 10000 });
  });

  test("Quit returns to /dashboard", async ({ page }) => {
    await page.goto("/play/math");
    if (await waitForPlayPage(page)) test.skip();
    await page.getByRole("button", { name: "Quit" }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 10000 });
  });

  test("no-questions fallback shows back-to-dashboard link", async ({ page }) => {
    // Use 'coding' which is less likely to have seed data than 'math'
    await page.goto("/play/coding");
    if (!(await waitForPlayPage(page))) test.skip();
    await expect(page.getByText("← Back to dashboard")).toBeVisible({ timeout: 10000 });
  });
});
