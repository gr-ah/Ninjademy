import { render, screen } from "@testing-library/react";
import { vi, describe, it, expect } from "vitest";
import React from "react";
import { RoleGateBanner } from "@/components/parent/role-gate-banner";

const { mockUpgradeToParent } = vi.hoisted(() => ({
  mockUpgradeToParent: vi.fn(),
}));

vi.mock("@/app/(app)/parent/actions", () => ({
  upgradeToParent: mockUpgradeToParent,
}));

describe("RoleGateBanner", () => {
  it("renders the Parent Dashboard heading", () => {
    render(<RoleGateBanner />);
    expect(screen.getByText("Parent Dashboard")).toBeInTheDocument();
  });

  it("renders the upgrade button", () => {
    render(<RoleGateBanner />);
    expect(screen.getByRole("button", { name: "Set up parent account" })).toBeInTheDocument();
  });

  it("lists all four feature bullets", () => {
    render(<RoleGateBanner />);
    expect(screen.getByText(/View subject levels/)).toBeInTheDocument();
    expect(screen.getByText(/session history/i)).toBeInTheDocument();
    expect(screen.getByText(/Pause accounts/i)).toBeInTheDocument();
    expect(screen.getByText(/Weekly email/i)).toBeInTheDocument();
  });

  it("the upgrade button is inside a form with the server action", () => {
    render(<RoleGateBanner />);
    const button = screen.getByRole("button", { name: "Set up parent account" });
    expect(button.closest("form")).toBeInTheDocument();
  });
});
