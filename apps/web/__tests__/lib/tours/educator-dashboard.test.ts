import { describe, it, expect } from "vitest";
import { getEducatorDashboardTourSteps } from "@/lib/tours/educator-dashboard";

function selectors(steps: ReturnType<typeof getEducatorDashboardTourSteps>) {
  return steps.map((s) => s.element);
}

describe("getEducatorDashboardTourSteps", () => {
  it("returns the empty-state variant anchored to the create-class CTA and help link", () => {
    const steps = getEducatorDashboardTourSteps({ hasClasses: false });
    expect(selectors(steps)).toEqual(['[data-tour="create-class-cta"]', '[data-tour="help-link"]']);
  });

  it("returns the populated variant anchored to nav/grid elements", () => {
    const steps = getEducatorDashboardTourSteps({ hasClasses: true });
    expect(selectors(steps)).toEqual([
      '[data-tour="new-class-link"]',
      '[data-tour="class-grid"]',
      '[data-tour="educator-nav"]',
      '[data-tour="help-link"]',
    ]);
  });

  it("has no duplicate selectors within a single variant", () => {
    for (const hasClasses of [false, true]) {
      const steps = getEducatorDashboardTourSteps({ hasClasses });
      const elements = selectors(steps);
      expect(new Set(elements).size).toBe(elements.length);
    }
  });

  it("every step has a title and description", () => {
    for (const hasClasses of [false, true]) {
      for (const step of getEducatorDashboardTourSteps({ hasClasses })) {
        expect(step.popover?.title).toBeTruthy();
        expect(step.popover?.description).toBeTruthy();
      }
    }
  });
});
