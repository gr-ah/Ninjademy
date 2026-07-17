import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import React from "react";
import { PrivacyControls } from "@/components/parent/privacy-controls";

const mockTogglePause = vi.fn();
const mockToggleLeaderboardOptOut = vi.fn();
const mockToggleHintsDisabled = vi.fn();
const mockResetSubject = vi.fn();
const mockResetHistory = vi.fn();

function renderControls(overrides: Partial<React.ComponentProps<typeof PrivacyControls>> = {}) {
  return render(
    <PrivacyControls
      userId="c-1"
      paused={false}
      leaderboardOptOut={false}
      hintsDisabled={false}
      onTogglePause={mockTogglePause}
      onToggleLeaderboardOptOut={mockToggleLeaderboardOptOut}
      onToggleHintsDisabled={mockToggleHintsDisabled}
      onResetSubject={mockResetSubject}
      onResetHistory={mockResetHistory}
      {...overrides}
    />
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mockTogglePause.mockResolvedValue(undefined);
  mockToggleLeaderboardOptOut.mockResolvedValue(undefined);
  mockToggleHintsDisabled.mockResolvedValue(undefined);
  mockResetSubject.mockResolvedValue(undefined);
  mockResetHistory.mockResolvedValue(undefined);
  // jsdom does not implement showModal / close — provide minimal stubs
  HTMLDialogElement.prototype.showModal = vi.fn().mockImplementation(function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  });
  HTMLDialogElement.prototype.close = vi.fn().mockImplementation(function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  });
});

describe("PrivacyControls", () => {
  it("shows Active button when not paused", () => {
    renderControls({ paused: false });
    expect(screen.getByRole("button", { name: "Active" })).toBeInTheDocument();
  });

  it("shows Paused button when paused", () => {
    renderControls({ paused: true });
    expect(screen.getByRole("button", { name: "Paused" })).toBeInTheDocument();
  });

  it("renders a reset button for each of the five subjects", () => {
    renderControls();
    for (const label of ["Math", "Reading", "Science", "Writing", "Coding"]) {
      expect(screen.getByRole("button", { name: `Reset ${label}` })).toBeInTheDocument();
    }
  });

  it("clicking Active calls onTogglePause with paused=true", async () => {
    renderControls({ paused: false });
    await userEvent.click(screen.getByRole("button", { name: "Active" }));
    expect(mockTogglePause).toHaveBeenCalledWith("c-1", true);
  });

  it("clicking Paused calls onTogglePause with paused=false", async () => {
    renderControls({ paused: true });
    await userEvent.click(screen.getByRole("button", { name: "Paused" }));
    expect(mockTogglePause).toHaveBeenCalledWith("c-1", false);
  });

  it("clicking a subject reset button opens the confirmation dialog", async () => {
    renderControls();
    await userEvent.click(screen.getByRole("button", { name: "Reset Math" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Reset progress?")).toBeInTheDocument();
  });

  it("confirming reset calls onResetSubject with the correct subject", async () => {
    renderControls();
    await userEvent.click(screen.getByRole("button", { name: "Reset Writing" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Reset" }));
    expect(mockResetSubject).toHaveBeenCalledWith("c-1", "writing");
  });

  it("cancelling the dialog does not call onResetSubject", async () => {
    renderControls();
    await userEvent.click(screen.getByRole("button", { name: "Reset Math" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(mockResetSubject).not.toHaveBeenCalled();
  });

  it("shows an error message when onTogglePause throws", async () => {
    mockTogglePause.mockRejectedValue(new Error("Network error"));
    renderControls();
    await userEvent.click(screen.getByRole("button", { name: "Active" }));
    expect(await screen.findByText("Network error")).toBeInTheDocument();
  });

  it("shows an error message when onResetSubject throws", async () => {
    mockResetSubject.mockRejectedValue(new Error("Reset failed"));
    renderControls();
    await userEvent.click(screen.getByRole("button", { name: "Reset Math" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Reset" }));
    expect(await screen.findByText("Reset failed")).toBeInTheDocument();
  });

  it("shows Enabled button when hints are not disabled", () => {
    renderControls({ hintsDisabled: false });
    expect(screen.getByRole("button", { name: "Enabled" })).toBeInTheDocument();
  });

  it("shows Disabled button when hints are disabled", () => {
    renderControls({ hintsDisabled: true });
    expect(screen.getByRole("button", { name: "Disabled" })).toBeInTheDocument();
  });

  it("clicking Enabled calls onToggleHintsDisabled with disabled=true", async () => {
    renderControls({ hintsDisabled: false });
    await userEvent.click(screen.getByRole("button", { name: "Enabled" }));
    expect(mockToggleHintsDisabled).toHaveBeenCalledWith("c-1", true);
  });

  it("clicking Disabled calls onToggleHintsDisabled with disabled=false", async () => {
    renderControls({ hintsDisabled: true });
    await userEvent.click(screen.getByRole("button", { name: "Disabled" }));
    expect(mockToggleHintsDisabled).toHaveBeenCalledWith("c-1", false);
  });

  it("shows an error message when onToggleHintsDisabled throws", async () => {
    mockToggleHintsDisabled.mockRejectedValue(new Error("Hints update failed"));
    renderControls({ hintsDisabled: false });
    await userEvent.click(screen.getByRole("button", { name: "Enabled" }));
    expect(await screen.findByText("Hints update failed")).toBeInTheDocument();
  });
});
