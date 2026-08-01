import type { DriveStep } from "./types";

export function getEducatorDashboardTourSteps({ hasClasses }: { hasClasses: boolean }): DriveStep[] {
  if (!hasClasses) {
    return [
      {
        element: '[data-tour="create-class-cta"]',
        popover: {
          title: "Create your first class",
          description: "Classes are how you group students together — start by creating one.",
        },
      },
      {
        element: '[data-tour="help-link"]',
        popover: {
          title: "Need help?",
          description: "Answers to common questions live here whenever you need them.",
        },
      },
    ];
  }

  return [
    {
      element: '[data-tour="new-class-link"]',
      popover: {
        title: "Add another class",
        description: "Create as many classes as your school needs.",
      },
    },
    {
      element: '[data-tour="class-grid"]',
      popover: {
        title: "Your classes",
        description: "Click a class to view its roster, add students, or manage settings.",
      },
    },
    {
      element: '[data-tour="educator-nav"]',
      popover: {
        title: "Get around",
        description: "Manage your roster, staff, and school settings from these tabs.",
      },
    },
    {
      element: '[data-tour="help-link"]',
      popover: {
        title: "Help & FAQ",
        description: "Come back here anytime you have a question.",
      },
    },
  ];
}
