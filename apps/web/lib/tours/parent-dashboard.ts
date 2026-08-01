import type { DriveStep } from "./types";

export function getParentDashboardTourSteps({ hasChildren }: { hasChildren: boolean }): DriveStep[] {
  if (!hasChildren) {
    return [
      {
        element: '[data-tour="add-child-cta"]',
        popover: {
          title: "Add your first child",
          description: "Create a child account to start tracking their progress.",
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
      element: '[data-tour="add-child-link"]',
      popover: {
        title: "Add another child",
        description: "Add as many child accounts as you need.",
      },
    },
    {
      element: '[data-tour="child-progress"]',
      popover: {
        title: "Track their progress",
        description: "See level, XP, and accuracy across every subject.",
      },
    },
    {
      element: '[data-tour="privacy-controls"]',
      popover: {
        title: "Stay in control",
        description: "Pause play, hide hints, or opt out of the leaderboard from here.",
      },
    },
    {
      element: '[data-tour="parent-nav"]',
      popover: {
        title: "Get around",
        description: "Switch between your children's overview, settings, and help.",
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
