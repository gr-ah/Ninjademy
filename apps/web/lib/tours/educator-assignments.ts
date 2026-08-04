import type { DriveStep } from "./types";

export function getEducatorAssignmentsTourSteps({ hasClasses }: { hasClasses: boolean }): DriveStep[] {
  if (!hasClasses) {
    return [
      {
        element: '[data-tour="assignment-no-classes"]',
        popover: {
          title: "Create a class first",
          description: "Once you have a class with students, you can generate AI practice assignments for them here.",
        },
      },
    ];
  }

  return [
    {
      element: '[data-tour="assignment-subject"]',
      popover: {
        title: "Pick a subject",
        description: "Choose which of the five subjects the assignment covers.",
      },
    },
    {
      element: '[data-tour="assignment-grade-level"]',
      popover: {
        title: "Set the difficulty",
        description: "Pick the belt/grade level Claude should generate questions for.",
      },
    },
    {
      element: '[data-tour="assignment-question-count"]',
      popover: {
        title: "Choose how many questions",
        description: "Generate a batch of 10 or 20 questions at once.",
      },
    },
    {
      element: '[data-tour="assignment-target"]',
      popover: {
        title: "Assign to a class or specific students",
        description: "Target a whole class in one go, or hand-pick individual students.",
      },
    },
    {
      element: '[data-tour="assignment-generate-button"]',
      popover: {
        title: "Generate",
        description: "Claude drafts the questions — you'll review and can edit each one before any student sees them.",
      },
    },
    {
      element: '[data-tour="assignment-list"]',
      popover: {
        title: "Track progress",
        description: "See every assignment you've created here, including how many students have answered.",
      },
    },
  ];
}
