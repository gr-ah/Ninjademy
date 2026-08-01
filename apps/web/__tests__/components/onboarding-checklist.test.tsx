import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, beforeEach } from "vitest";
import { OnboardingChecklist } from "@/components/onboarding-checklist";

const defaultProps = {
  storageKey: "onboarding-dismissed-test",
  title: "Getting started",
  items: [
    { label: "Add your first child", href: "/parent/children/new", done: true },
    { label: "Explore settings & controls", href: "/parent/children/abc", done: false },
  ],
  helpHref: "/parent/help",
  helpLabel: "Parent help & FAQ",
};

describe("OnboardingChecklist", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("renders once mounted when not previously dismissed", async () => {
    render(<OnboardingChecklist {...defaultProps} />);
    expect(await screen.findByText("Getting started")).toBeInTheDocument();
  });

  it("shows completed items as static text and incomplete items as links", async () => {
    render(<OnboardingChecklist {...defaultProps} />);
    await screen.findByText("Getting started");

    expect(screen.getByText("Add your first child")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Add your first child" })).not.toBeInTheDocument();

    const nextStep = screen.getByRole("link", { name: "Explore settings & controls" });
    expect(nextStep).toHaveAttribute("href", "/parent/children/abc");
  });

  it("links to the help page", async () => {
    render(<OnboardingChecklist {...defaultProps} />);
    const helpLink = await screen.findByRole("link", { name: /Parent help & FAQ/ });
    expect(helpLink).toHaveAttribute("href", "/parent/help");
  });

  it("does not render when the storage key was already dismissed", () => {
    localStorage.setItem(defaultProps.storageKey, "1");
    render(<OnboardingChecklist {...defaultProps} />);
    expect(screen.queryByText("Getting started")).not.toBeInTheDocument();
  });

  it("dismisses on click and persists the choice in localStorage", async () => {
    const user = userEvent.setup();
    render(<OnboardingChecklist {...defaultProps} />);
    await screen.findByText("Getting started");

    await user.click(screen.getByRole("button", { name: "Dismiss" }));

    expect(screen.queryByText("Getting started")).not.toBeInTheDocument();
    expect(localStorage.getItem(defaultProps.storageKey)).toBe("1");
  });

  it("marks an item done after its link is clicked, and keeps it done on remount", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<OnboardingChecklist {...defaultProps} />);
    await screen.findByText("Getting started");

    await user.click(screen.getByRole("link", { name: "Explore settings & controls" }));
    expect(screen.getByText("Explore settings & controls")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Explore settings & controls" })).not.toBeInTheDocument();

    unmount();
    render(<OnboardingChecklist {...defaultProps} />);
    await screen.findByText("Getting started");

    expect(screen.queryByRole("link", { name: "Explore settings & controls" })).not.toBeInTheDocument();
  });
});
