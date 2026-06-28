import { test, expect } from "@playwright/test";
import { waitForPlayPage, completeSession } from "./helpers/game";
import { AUTH_STATE_FILE } from "./global-setup";

// Tests the session summary screen that appears after all questions are answered.
// Serial because running /play/math changes the student's XP/level state.
test.describe("Session completion", () => {
  test.use({ storageState: AUTH_STATE_FILE });
  test.describe.configure({ mode: "serial" });
  // Only run on chromium — session state is tied to AUTH_STATE_FILE (chromium user).
  // Running concurrently on the mobile project corrupts the shared session queue.
  test.skip(({ browserName }) => browserName !== "chromium");
  test.skip(
    !process.env["TEST_USER_EMAIL"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL and SUPABASE_SERVICE_ROLE_KEY to run authenticated tests"
  );

  test.beforeEach(async ({ context, page }) => {
    // Playing through a full 20-question session takes 60-100 s on CI (3-5 s per
    // Supabase round-trip). The default 60 s test timeout fires mid-session and
    // surfaces as the pending toBeVisible() assertion timing out. Give each test
    // 5 minutes so the session can complete even on slow CI runners.
    test.setTimeout(5 * 60 * 1000);

    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) {
      test.skip();
    }

    // Quit any open session before each test so a failed retry doesn't leave
    // a partial session that the next test's /play/math load picks up and
    // resumes in an unexpected state.
    await page.goto("/play/math");
    const noQuestions = await waitForPlayPage(page);
    if (!noQuestions) {
      await page.getByRole("button", { name: "Quit" }).click();
      await page.waitForURL(/\/dashboard/, { timeout: 15000 }).catch(() => {});
    }
  });

  // The summary is client-side phase state — all assertions must happen in the same
  // page session as the completion, so they live in one test.
  test("summary screen shows score, XP, belt rank, and CTA links", async ({ page }) => {
    await page.goto("/play/math");
    if (await waitForPlayPage(page)) test.skip();

    await completeSession(page);

    await expect(page.getByText("Session complete")).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("math training complete")).toBeVisible();
    await expect(page.getByText("Score")).toBeVisible();
    await expect(page.getByText(/\d+ \/ \d+/)).toBeVisible();
    await expect(page.getByText("XP earned")).toBeVisible();
    await expect(page.getByText(/\+\d+ XP/)).toBeVisible();
    await expect(page.getByText("Belt rank")).toBeVisible();
    await expect(page.getByRole("link", { name: "Train again" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to dojo" })).toBeVisible();
  });

  test("Train again link returns to /play/math", async ({ page }) => {
    await page.goto("/play/math");
    if (await waitForPlayPage(page)) test.skip();
    await completeSession(page);
    await expect(page.getByText("Session complete")).toBeVisible({ timeout: 15000 });
    await page.getByRole("link", { name: "Train again" }).click();
    await expect(page).toHaveURL(/\/play\/math/, { timeout: 10000 });
  });

  test("Back to dojo link returns to /dashboard", async ({ page }) => {
    await page.goto("/play/math");
    if (await waitForPlayPage(page)) test.skip();
    await completeSession(page);
    await expect(page.getByText("Session complete")).toBeVisible({ timeout: 15000 });
    await page.getByRole("link", { name: "Back to dojo" }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 10000 });
  });
});
