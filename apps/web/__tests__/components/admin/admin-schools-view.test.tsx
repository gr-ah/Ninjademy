import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AdminSchoolsView } from "@/components/admin/admin-schools-view";
import type { School, SchoolClass, SchoolStaffMember, StudentRosterRow } from "@ninjademy/types";
import type { SchoolWithRoster } from "@/lib/queries/schools";

const mockSetSchoolDisabled = vi.fn();
const mockSetSchoolApproved = vi.fn();
const mockDeleteSchool = vi.fn();

vi.mock("@/app/(app)/admin/schools/actions", () => ({
  setSchoolDisabled: (...args: unknown[]) => mockSetSchoolDisabled(...args),
  setSchoolApproved: (...args: unknown[]) => mockSetSchoolApproved(...args),
  deleteSchool: (...args: unknown[]) => mockDeleteSchool(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mockSetSchoolDisabled.mockResolvedValue({ error: null });
  mockSetSchoolApproved.mockResolvedValue({ error: null });
  mockDeleteSchool.mockResolvedValue({ error: null });
  // jsdom does not implement showModal / close — provide minimal stubs
  HTMLDialogElement.prototype.showModal = vi.fn().mockImplementation(function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  });
  HTMLDialogElement.prototype.close = vi.fn().mockImplementation(function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  });
});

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
    disabledAt: null,
    approvedAt: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

function staffMember(overrides: Partial<SchoolStaffMember>): SchoolStaffMember {
  return {
    schoolId: "school-1",
    userId: "staff-1",
    name: "Jamie Lin",
    email: "jamie@lincoln.edu",
    staffRole: "owner",
    createdAt: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

function schoolClass(overrides: Partial<SchoolClass>): SchoolClass {
  return {
    id: "class-1",
    schoolId: "school-1",
    name: "Room 4",
    floor: null,
    building: null,
    grade: null,
    division: null,
    studentCount: 0,
    leaderboardEnabled: false,
    createdAt: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

function student(overrides: Partial<StudentRosterRow>): StudentRosterRow {
  return {
    id: "student-1",
    name: "Ava Chen",
    username: "ava_chen",
    classId: "class-1",
    paused: false,
    leaderboardOptOut: false,
    hintsDisabled: false,
    createdAt: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

function group(overrides: {
  school?: Partial<School>;
  staff?: SchoolWithRoster["staff"];
  classGroups?: SchoolWithRoster["classGroups"];
}): SchoolWithRoster {
  return {
    school: school(overrides.school ?? {}),
    staff: overrides.staff ?? [],
    classGroups: overrides.classGroups ?? [],
  };
}

describe("AdminSchoolsView", () => {
  it("shows an empty state when there are no schools", () => {
    render(<AdminSchoolsView schoolGroups={[]} />);
    expect(screen.getByText("No schools yet.")).toBeInTheDocument();
  });

  it("lists every school by default", () => {
    const groups = [
      group({ school: { id: "1", name: "Lincoln Elementary" } }),
      group({ school: { id: "2", name: "Roosevelt High" } }),
    ];
    render(<AdminSchoolsView schoolGroups={groups} />);
    expect(screen.getAllByText("Lincoln Elementary").length).toBeGreaterThan(0);
    expect(screen.getByText("Roosevelt High")).toBeInTheDocument();
  });

  it("filters by name", async () => {
    const groups = [
      group({ school: { id: "1", name: "Lincoln Elementary" } }),
      group({ school: { id: "2", name: "Roosevelt High" } }),
    ];
    render(<AdminSchoolsView schoolGroups={groups} />);
    await userEvent.type(screen.getByPlaceholderText(/Search/), "Roosevelt");
    expect(screen.queryByText("Lincoln Elementary")).not.toBeInTheDocument();
    expect(screen.getAllByText("Roosevelt High").length).toBeGreaterThan(0);
  });

  it("filters by country even when the name doesn't match", async () => {
    const groups = [
      group({ school: { id: "1", name: "Lincoln Elementary", country: "Canada" } }),
      group({ school: { id: "2", name: "Roosevelt High", country: "United States" } }),
    ];
    render(<AdminSchoolsView schoolGroups={groups} />);
    await userEvent.type(screen.getByPlaceholderText(/Search/), "canada");
    expect(screen.getAllByText("Lincoln Elementary").length).toBeGreaterThan(0);
    expect(screen.queryByText("Roosevelt High")).not.toBeInTheDocument();
  });

  it("shows a no-matches message when the query matches nothing", async () => {
    render(<AdminSchoolsView schoolGroups={[group({})]} />);
    await userEvent.type(screen.getByPlaceholderText(/Search/), "nonexistent");
    expect(screen.getAllByText("No matches.").length).toBeGreaterThan(0);
  });

  it("shows staff and classes for the selected school", () => {
    const groups = [
      group({
        school: { id: "1", name: "Lincoln Elementary" },
        staff: [staffMember({ name: "Jamie Lin", email: "jamie@lincoln.edu", staffRole: "owner" })],
        classGroups: [
          {
            class: schoolClass({ id: "class-1", name: "Room 4" }),
            students: [student({ id: "student-1", name: "Ava Chen", username: "ava_chen" })],
          },
        ],
      }),
    ];
    render(<AdminSchoolsView schoolGroups={groups} />);
    expect(screen.getByText("Jamie Lin")).toBeInTheDocument();
    expect(screen.getByText("jamie@lincoln.edu")).toBeInTheDocument();
    expect(screen.getByText("School Admin")).toBeInTheDocument();
    expect(screen.getByText("Room 4 (1)")).toBeInTheDocument();
    expect(screen.getByText("Ava Chen")).toBeInTheDocument();
    expect(screen.getByText("ava_chen")).toBeInTheDocument();
  });

  it("shows per-school empty states for no staff and no classes", () => {
    render(<AdminSchoolsView schoolGroups={[group({})]} />);
    expect(screen.getByText("No staff yet.")).toBeInTheDocument();
    expect(screen.getByText("No classes yet.")).toBeInTheDocument();
  });

  it("shows Paused status for a paused student", () => {
    const groups = [
      group({
        classGroups: [
          {
            class: schoolClass({}),
            students: [student({ paused: true })],
          },
        ],
      }),
    ];
    render(<AdminSchoolsView schoolGroups={groups} />);
    expect(screen.getByText("Paused")).toBeInTheDocument();
  });

  it("switches the detail pane when a different school is selected", async () => {
    const groups = [
      group({
        school: { id: "1", name: "Lincoln Elementary" },
        staff: [staffMember({ name: "Jamie Lin" })],
      }),
      group({
        school: { id: "2", name: "Roosevelt High" },
        staff: [staffMember({ name: "Sam Rivera" })],
      }),
    ];
    render(<AdminSchoolsView schoolGroups={groups} />);
    expect(screen.getByText("Jamie Lin")).toBeInTheDocument();
    expect(screen.queryByText("Sam Rivera")).not.toBeInTheDocument();

    await userEvent.click(screen.getByText("Roosevelt High"));
    expect(screen.getByText("Sam Rivera")).toBeInTheDocument();
    expect(screen.queryByText("Jamie Lin")).not.toBeInTheDocument();
  });

  it("shows a Disabled badge in the list for a disabled school", () => {
    const groups = [group({ school: { name: "Lincoln Elementary", disabledAt: "2026-02-01T00:00:00Z" } })];
    render(<AdminSchoolsView schoolGroups={groups} />);
    expect(screen.getAllByText("Disabled").length).toBeGreaterThan(0);
  });

  it("shows an Active toggle for an enabled school and disables it on click", async () => {
    const groups = [group({ school: { id: "1", disabledAt: null } })];
    render(<AdminSchoolsView schoolGroups={groups} />);
    await userEvent.click(screen.getByRole("button", { name: "Active" }));
    expect(mockSetSchoolDisabled).toHaveBeenCalledWith("1", true);
  });

  it("shows a Disabled toggle for a disabled school and re-enables it on click", async () => {
    const groups = [group({ school: { id: "1", disabledAt: "2026-02-01T00:00:00Z" } })];
    render(<AdminSchoolsView schoolGroups={groups} />);
    await userEvent.click(screen.getByRole("button", { name: "Disabled" }));
    expect(mockSetSchoolDisabled).toHaveBeenCalledWith("1", false);
  });

  it("shows a Pending approval badge in the list for an unapproved school", () => {
    const groups = [group({ school: { name: "Lincoln Elementary", approvedAt: null } })];
    render(<AdminSchoolsView schoolGroups={groups} />);
    expect(screen.getAllByText("Pending approval").length).toBeGreaterThan(0);
  });

  it("shows a Pending toggle for an unapproved school and approves it on click", async () => {
    const groups = [group({ school: { id: "1", approvedAt: null } })];
    render(<AdminSchoolsView schoolGroups={groups} />);
    await userEvent.click(screen.getByRole("button", { name: "Pending" }));
    expect(mockSetSchoolApproved).toHaveBeenCalledWith("1", true);
  });

  it("shows an Approved toggle for an approved school and revokes it on click", async () => {
    const groups = [group({ school: { id: "1", approvedAt: "2026-01-01T00:00:00Z" } })];
    render(<AdminSchoolsView schoolGroups={groups} />);
    await userEvent.click(screen.getByRole("button", { name: "Approved" }));
    expect(mockSetSchoolApproved).toHaveBeenCalledWith("1", false);
  });

  it("does not delete without confirming the dialog", async () => {
    const groups = [group({ school: { id: "1", name: "Lincoln Elementary" } })];
    render(<AdminSchoolsView schoolGroups={groups} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(mockDeleteSchool).not.toHaveBeenCalled();
  });

  it("deletes the school after confirming the dialog", async () => {
    const groups = [group({ school: { id: "1", name: "Lincoln Elementary" } })];
    render(<AdminSchoolsView schoolGroups={groups} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
    expect(mockDeleteSchool).toHaveBeenCalledWith("1");
  });
});
