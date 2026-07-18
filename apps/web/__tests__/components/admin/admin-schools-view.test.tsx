import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect } from "vitest";
import { AdminSchoolsView } from "@/components/admin/admin-schools-view";
import type { School } from "@ninjademy/types";

function school(overrides: Partial<School>): School {
  return {
    id: "school-1",
    name: "Lincoln Elementary",
    logoUrl: null,
    accentColor: null,
    address: null,
    country: null,
    createdBy: null,
    createdAt: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

describe("AdminSchoolsView", () => {
  it("shows an empty state when there are no schools", () => {
    render(<AdminSchoolsView schools={[]} />);
    expect(screen.getByText("No schools yet.")).toBeInTheDocument();
  });

  it("lists every school by default", () => {
    const schools = [
      school({ id: "1", name: "Lincoln Elementary" }),
      school({ id: "2", name: "Roosevelt High" }),
    ];
    render(<AdminSchoolsView schools={schools} />);
    expect(screen.getByText("Lincoln Elementary")).toBeInTheDocument();
    expect(screen.getByText("Roosevelt High")).toBeInTheDocument();
  });

  it("filters by name", async () => {
    const schools = [
      school({ id: "1", name: "Lincoln Elementary" }),
      school({ id: "2", name: "Roosevelt High" }),
    ];
    render(<AdminSchoolsView schools={schools} />);
    await userEvent.type(screen.getByPlaceholderText(/Search/), "Roosevelt");
    expect(screen.queryByText("Lincoln Elementary")).not.toBeInTheDocument();
    expect(screen.getByText("Roosevelt High")).toBeInTheDocument();
  });

  it("filters by country even when the name doesn't match", async () => {
    const schools = [
      school({ id: "1", name: "Lincoln Elementary", country: "Canada" }),
      school({ id: "2", name: "Roosevelt High", country: "United States" }),
    ];
    render(<AdminSchoolsView schools={schools} />);
    await userEvent.type(screen.getByPlaceholderText(/Search/), "canada");
    expect(screen.getByText("Lincoln Elementary")).toBeInTheDocument();
    expect(screen.queryByText("Roosevelt High")).not.toBeInTheDocument();
  });

  it("shows a no-matches message when the query matches nothing", async () => {
    render(<AdminSchoolsView schools={[school({})]} />);
    await userEvent.type(screen.getByPlaceholderText(/Search/), "nonexistent");
    expect(screen.getByText("No matches.")).toBeInTheDocument();
  });
});
