import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import React from "react";
import { AdminNav } from "@/components/admin/admin-nav";

let mockPathname = "/admin";

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
}));

describe("AdminNav", () => {
  it("marks Users as the current page on /admin", () => {
    mockPathname = "/admin";
    render(<AdminNav />);
    expect(screen.getByRole("link", { name: "Users" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Settings" })).not.toHaveAttribute("aria-current");
  });

  it("marks Settings as the current page on /admin/settings", () => {
    mockPathname = "/admin/settings";
    render(<AdminNav />);
    expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Users" })).not.toHaveAttribute("aria-current");
  });

  it("gives the active tab a distinct style from the inactive one", () => {
    mockPathname = "/admin";
    render(<AdminNav />);
    const users = screen.getByRole("link", { name: "Users" });
    const settings = screen.getByRole("link", { name: "Settings" });
    expect(users.className).toContain("border-brand-400");
    expect(settings.className).not.toContain("border-brand-400");
  });

  it("marks Schools as the current page on /admin/schools", () => {
    mockPathname = "/admin/schools";
    render(<AdminNav />);
    expect(screen.getByRole("link", { name: "Schools" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Users" })).not.toHaveAttribute("aria-current");
  });
});
