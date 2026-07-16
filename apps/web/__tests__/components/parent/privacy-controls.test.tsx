import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import React from "react";
import { PrivacyControls } from "@/components/parent/privacy-controls";

const { mockPauseChild, mockResetSubjectProgress, mockUpdateChildHintsDisabled } = vi.hoisted(() => ({
  mockPauseChild: vi.fn(),
  mockResetSubjectProgress: vi.fn(),
  mockUpdateChildHintsDisabled: vi.fn(),
}));

vi.mock("@/app/(app)/parent/actions", () => ({
  pauseChild: mockPauseChild,
  resetSubjectProgress: mockResetSubjectProgress,
  updateChildHintsDisabled: mockUpdateChildHintsDisabled,
}));

beforeEach(() => {
  vi.clearAllMocks();
  mockPauseChild.mockResolvedValue(undefined);
  mockResetSubjectProgress.mockResolvedValue(undefined);
  mockUpdateChildHintsDisabled.mockResolvedValue(undefined);
  // jsdom does not implement showModal / close — provide minimal stubs
  HTMLDialogElement.prototype.showModal = vi.fn().mockImplementation(function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  });
  HTMLDialogElement.prototype.close = vi.fn().mockImplementation(function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  });
});

describe("PrivacyControls", () => {
  it("shows Active button when child is not paused", () => {
    render(<PrivacyControls childId="c-1" paused={false} leaderboardOptOut={false} hintsDisabled={false} />);
    expect(screen.getByRole("button", { name: "Active" })).toBeInTheDocument();
  });

  it("shows Paused button when child is paused", () => {
    render(<PrivacyControls childId="c-1" paused={true} leaderboardOptOut={false} hintsDisabled={false} />);
    expect(screen.getByRole("button", { name: "Paused" })).toBeInTheDocument();
  });

  it("renders a reset button for each of the five subjects", () => {
    render(<PrivacyControls childId="c-1" paused={false} leaderboardOptOut={false} hintsDisabled={false} />);
    for (const label of ["Math", "Reading", "Science", "Writing", "Coding"]) {
      expect(screen.getByRole("button", { name: `Reset ${label}` })).toBeInTheDocument();
    }
  });

  it("clicking Active calls pauseChild with paused=true", async () => {
    render(<PrivacyControls childId="c-1" paused={false} leaderboardOptOut={false} hintsDisabled={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Active" }));
    expect(mockPauseChild).toHaveBeenCalledWith("c-1", true);
  });

  it("clicking Paused calls pauseChild with paused=false", async () => {
    render(<PrivacyControls childId="c-1" paused={true} leaderboardOptOut={false} hintsDisabled={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Paused" }));
    expect(mockPauseChild).toHaveBeenCalledWith("c-1", false);
  });

  it("clicking a subject reset button opens the confirmation dialog", async () => {
    render(<PrivacyControls childId="c-1" paused={false} leaderboardOptOut={false} hintsDisabled={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Reset Math" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Reset progress?")).toBeInTheDocument();
  });

  it("confirming reset calls resetSubjectProgress with the correct subject", async () => {
    render(<PrivacyControls childId="c-1" paused={false} leaderboardOptOut={false} hintsDisabled={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Reset Writing" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Reset" }));
    expect(mockResetSubjectProgress).toHaveBeenCalledWith("c-1", "writing");
  });

  it("cancelling the dialog does not call resetSubjectProgress", async () => {
    render(<PrivacyControls childId="c-1" paused={false} leaderboardOptOut={false} hintsDisabled={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Reset Math" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(mockResetSubjectProgress).not.toHaveBeenCalled();
  });

  it("shows an error message when pauseChild throws", async () => {
    mockPauseChild.mockRejectedValue(new Error("Network error"));
    render(<PrivacyControls childId="c-1" paused={false} leaderboardOptOut={false} hintsDisabled={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Active" }));
    expect(await screen.findByText("Network error")).toBeInTheDocument();
  });

  it("shows an error message when resetSubjectProgress throws", async () => {
    mockResetSubjectProgress.mockRejectedValue(new Error("Reset failed"));
    render(<PrivacyControls childId="c-1" paused={false} leaderboardOptOut={false} hintsDisabled={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Reset Math" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Reset" }));
    expect(await screen.findByText("Reset failed")).toBeInTheDocument();
  });

  it("shows Enabled button when hints are not disabled", () => {
    render(<PrivacyControls childId="c-1" paused={false} leaderboardOptOut={false} hintsDisabled={false} />);
    expect(screen.getByRole("button", { name: "Enabled" })).toBeInTheDocument();
  });

  it("shows Disabled button when hints are disabled", () => {
    render(<PrivacyControls childId="c-1" paused={false} leaderboardOptOut={false} hintsDisabled={true} />);
    expect(screen.getByRole("button", { name: "Disabled" })).toBeInTheDocument();
  });

  it("clicking Enabled calls updateChildHintsDisabled with disabled=true", async () => {
    render(<PrivacyControls childId="c-1" paused={false} leaderboardOptOut={false} hintsDisabled={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Enabled" }));
    expect(mockUpdateChildHintsDisabled).toHaveBeenCalledWith("c-1", true);
  });

  it("clicking Disabled calls updateChildHintsDisabled with disabled=false", async () => {
    render(<PrivacyControls childId="c-1" paused={false} leaderboardOptOut={false} hintsDisabled={true} />);
    await userEvent.click(screen.getByRole("button", { name: "Disabled" }));
    expect(mockUpdateChildHintsDisabled).toHaveBeenCalledWith("c-1", false);
  });

  it("shows an error message when updateChildHintsDisabled throws", async () => {
    mockUpdateChildHintsDisabled.mockRejectedValue(new Error("Hints update failed"));
    render(<PrivacyControls childId="c-1" paused={false} leaderboardOptOut={false} hintsDisabled={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Enabled" }));
    expect(await screen.findByText("Hints update failed")).toBeInTheDocument();
  });
});
