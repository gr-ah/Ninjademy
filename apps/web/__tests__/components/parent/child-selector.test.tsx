import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import React from "react";
import { ChildSelector } from "@/components/parent/child-selector";
import type { ChildProfile } from "@ninjademy/types";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => "/parent/dashboard",
  useSearchParams: () => new URLSearchParams(),
}));

const children: ChildProfile[] = [
  { id: "c-1", name: "Alice", email: "alice@example.com", paused: false, leaderboardOptOut: false, hintsDisabled: false, createdAt: "2026-01-01" },
  { id: "c-2", name: "Bob",   email: "bob@example.com",   paused: true,  leaderboardOptOut: false, hintsDisabled: false, createdAt: "2026-01-02" },
];

beforeEach(() => {
  mockPush.mockClear();
});

describe("ChildSelector", () => {
  it("renders a button for each child", () => {
    render(<ChildSelector children={children} selectedChildId="c-1" />);
    expect(screen.getByRole("button", { name: /Alice/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Bob/ })).toBeInTheDocument();
  });

  it("shows a paused label for paused children", () => {
    render(<ChildSelector children={children} selectedChildId="c-1" />);
    expect(screen.getByText("paused")).toBeInTheDocument();
  });

  it("does not show paused label for active children", () => {
    render(<ChildSelector children={[children[0]!]} selectedChildId="c-1" />);
    expect(screen.queryByText("paused")).not.toBeInTheDocument();
  });

  it("navigates with correct childId when a non-selected child is clicked", async () => {
    render(<ChildSelector children={children} selectedChildId="c-1" />);
    await userEvent.click(screen.getByRole("button", { name: /Bob/ }));
    expect(mockPush).toHaveBeenCalledWith("/parent/dashboard?childId=c-2");
  });

  it("resets page param when switching children", async () => {
    vi.doMock("next/navigation", () => ({
      useRouter: () => ({ push: mockPush }),
      usePathname: () => "/parent/dashboard",
      useSearchParams: () => new URLSearchParams("childId=c-1&page=3"),
    }));
    render(<ChildSelector children={children} selectedChildId="c-1" />);
    await userEvent.click(screen.getByRole("button", { name: /Bob/ }));
    const pushedUrl = mockPush.mock.calls[0]?.[0] as string;
    expect(pushedUrl).toContain("childId=c-2");
    expect(pushedUrl).not.toContain("page=");
  });

  it("the selected child button has a distinct active style", () => {
    render(<ChildSelector children={children} selectedChildId="c-1" />);
    const aliceBtn = screen.getByRole("button", { name: /Alice/ });
    const bobBtn = screen.getByRole("button", { name: /Bob/ });
    // Active child uses bg-brand-400; inactive uses border styling
    expect(aliceBtn.className).toContain("bg-brand-400");
    expect(bobBtn.className).not.toContain("bg-brand-400");
  });
});
