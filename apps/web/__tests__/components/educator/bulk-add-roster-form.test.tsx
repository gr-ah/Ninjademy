import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { BulkAddRosterForm } from "@/components/educator/bulk-add-roster-form";

const mockBulkCreateStudents = vi.fn();

vi.mock("@/app/(app)/educator/actions", () => ({
  bulkCreateStudents: (...args: unknown[]) => mockBulkCreateStudents(...args),
}));

describe("BulkAddRosterForm", () => {
  beforeEach(() => {
    mockBulkCreateStudents.mockReset();
    mockBulkCreateStudents.mockResolvedValue([]);
  });

  it("shows a dash for subjects with no starting belt and the belt name for ones that were set", async () => {
    render(<BulkAddRosterForm classId="class-1" />);
    await userEvent.type(
      screen.getByPlaceholderText(/Ava Chen/),
      "Ava Chen,,White Belt,Yellow Belt,,,\nLiam Ortiz"
    );
    await userEvent.click(screen.getByRole("button", { name: "Preview" }));

    const rows = screen.getAllByRole("row");
    // rows[0] is the header; rows[1] = Ava Chen, rows[2] = Liam Ortiz
    expect(rows[1]).toHaveTextContent("Ava Chen");
    expect(rows[1]).toHaveTextContent("Yellow Belt");
    expect(rows[2]).toHaveTextContent("Liam Ortiz");
    expect(rows[2]?.textContent?.match(/—/g)?.length).toBeGreaterThanOrEqual(5);
  });

  it("shows a color swatch next to the belt name in the preview", async () => {
    render(<BulkAddRosterForm classId="class-1" />);
    await userEvent.type(screen.getByPlaceholderText(/Ava Chen/), "Ava Chen,,,,,,Green Belt");
    await userEvent.click(screen.getByRole("button", { name: "Preview" }));

    const rows = screen.getAllByRole("row");
    const dot = rows[1]?.querySelector("span[style]");
    expect(dot).toBeTruthy();
    expect(dot).toHaveStyle({ background: "#22c55e" }); // Green Belt hex
  });

  it("passes parsed rows (including startingLevels) straight through to bulkCreateStudents", async () => {
    render(<BulkAddRosterForm classId="class-1" />);
    await userEvent.type(screen.getByPlaceholderText(/Ava Chen/), "Ava Chen,,,,,,Green Belt");
    await userEvent.click(screen.getByRole("button", { name: "Preview" }));
    await userEvent.click(screen.getByRole("button", { name: /Create 1 account/ }));

    expect(mockBulkCreateStudents).toHaveBeenCalledWith("class-1", [
      { name: "Ava Chen", startingLevels: { coding: 31 } },
    ]);
  });
});
