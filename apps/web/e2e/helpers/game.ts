import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

// Waits for the play page to settle into "has questions" or "no questions" state.
// Returns true when no questions are available so callers can skip.
// Handles multiple-choice/true-false (role="radio") and fill-in (label="Your answer").
export async function waitForPlayPage(page: Page): Promise<boolean> {
  await expect(
    page.getByRole("radio").first()
      .or(page.getByLabel("Your answer"))
      .or(page.getByText("No questions available"))
  ).toBeVisible({ timeout: 10000 });
  return page.getByText("No questions available").isVisible();
}

// Selects the first available answer regardless of question type.
export async function selectAnswer(page: Page): Promise<void> {
  const radio = page.getByRole("radio").first();
  if (await radio.isVisible()) {
    await radio.click();
  } else {
    await page.getByLabel("Your answer").fill("test");
  }
}

// Drives a session to completion by clicking through all questions.
// Each iteration waits for Submit (question phase) or "Session complete" (summary)
// before acting — this avoids interacting with the disabled feedback-phase view,
// which persists during the async /api/sessions/end fetch on the last question.
export async function completeSession(page: Page): Promise<void> {
  for (let i = 0; i < 50; i++) {
    // Wait for the page to settle into question phase or summary before each action.
    await expect(
      page.getByRole("button", { name: "Submit" })
        .or(page.getByText("Session complete"))
    ).toBeVisible({ timeout: 30000 });

    if (await page.getByText("Session complete").isVisible()) return;

    await selectAnswer(page);
    await page.getByRole("button", { name: "Submit" }).click();
    // Feedback phase: wait for Next (mid-session) or See results (last question)
    await expect(
      page.getByRole("button", { name: /Next|See results/ })
    ).toBeVisible({ timeout: 20000 });
    await page.getByRole("button", { name: /Next|See results/ }).click();
  }
}
