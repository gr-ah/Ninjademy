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
// Waits for the radio to be enabled — after clicking Next, the QuestionCard
// briefly re-renders with disabled=true (still in feedback phase) before
// transitioning to the question phase with enabled inputs.
export async function selectAnswer(page: Page): Promise<void> {
  const radio = page.getByRole("radio").first();
  if (await radio.isVisible()) {
    await expect(radio).toBeEnabled({ timeout: 10000 });
    await radio.click();
  } else {
    const fillIn = page.getByLabel("Your answer");
    await expect(fillIn).toBeEnabled({ timeout: 10000 });
    await fillIn.fill("test");
  }
}

// Drives a session to completion by clicking through all questions.
// Stops when the "See results" button appears and clicks it.
// Max 50 iterations to prevent infinite loops if re-queuing keeps extending the queue.
export async function completeSession(page: Page): Promise<void> {
  for (let i = 0; i < 50; i++) {
    const seeResults = page.getByRole("button", { name: "See results" });
    if (await seeResults.isVisible()) {
      await seeResults.click();
      return;
    }
    await selectAnswer(page);
    await page.getByRole("button", { name: "Submit" }).click();
    await expect(
      page.getByRole("button", { name: /Next|See results/ })
    ).toBeVisible({ timeout: 20000 });
    await page.getByRole("button", { name: /Next|See results/ }).click();
  }
}
