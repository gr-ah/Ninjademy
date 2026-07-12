import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import React from "react";
import { ParentNav } from "@/components/parent/parent-nav";

let mockPathname = "/parent/dashboard";

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
}));

describe("ParentNav", () => {
  it("marks Overview as current on /parent/dashboard", () => {
    mockPathname = "/parent/dashboard";
    render(<ParentNav />);
    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Add child" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "Settings" })).not.toHaveAttribute("aria-current");
  });

  it("marks Overview as current on a child's edit page (drill-in, not a separate tab)", () => {
    mockPathname = "/parent/children/child-123";
    render(<ParentNav />);
    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
  });

  it("marks Add child as current on /parent/children/new", () => {
    mockPathname = "/parent/children/new";
    render(<ParentNav />);
    expect(screen.getByRole("link", { name: "Add child" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Overview" })).not.toHaveAttribute("aria-current");
  });

  it("marks Settings as current on /parent/settings", () => {
    mockPathname = "/parent/settings";
    render(<ParentNav />);
    expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Overview" })).not.toHaveAttribute("aria-current");
  });
});
