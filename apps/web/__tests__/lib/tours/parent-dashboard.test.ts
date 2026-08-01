import { describe, it, expect } from "vitest";
import { getParentDashboardTourSteps } from "@/lib/tours/parent-dashboard";

function selectors(steps: ReturnType<typeof getParentDashboardTourSteps>) {
  return steps.map((s) => s.element);
}

describe("getParentDashboardTourSteps", () => {
  it("returns the empty-state variant anchored to the add-child CTA and help link", () => {
    const steps = getParentDashboardTourSteps({ hasChildren: false });
    expect(selectors(steps)).toEqual(['[data-tour="add-child-cta"]', '[data-tour="help-link"]']);
  });

  it("returns the populated variant anchored to progress/controls/nav elements", () => {
    const steps = getParentDashboardTourSteps({ hasChildren: true });
    expect(selectors(steps)).toEqual([
      '[data-tour="add-child-link"]',
      '[data-tour="child-progress"]',
      '[data-tour="privacy-controls"]',
      '[data-tour="parent-nav"]',
      '[data-tour="help-link"]',
    ]);
  });

  it("has no duplicate selectors within a single variant", () => {
    for (const hasChildren of [false, true]) {
      const steps = getParentDashboardTourSteps({ hasChildren });
      const elements = selectors(steps);
      expect(new Set(elements).size).toBe(elements.length);
    }
  });

  it("every step has a title and description", () => {
    for (const hasChildren of [false, true]) {
      for (const step of getParentDashboardTourSteps({ hasChildren })) {
        expect(step.popover?.title).toBeTruthy();
        expect(step.popover?.description).toBeTruthy();
      }
    }
  });
});
