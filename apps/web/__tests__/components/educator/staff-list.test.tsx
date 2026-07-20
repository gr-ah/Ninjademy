import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { StaffList } from "@/components/educator/staff-list";

const mockRemoveStaffMember = vi.fn().mockResolvedValue({ error: null });
const mockRevokeStaffInvite = vi.fn().mockResolvedValue({ error: null });

vi.mock("@/app/(app)/educator/actions", () => ({
  removeStaffMember: (...args: unknown[]) => mockRemoveStaffMember(...args),
  revokeStaffInvite: (...args: unknown[]) => mockRevokeStaffInvite(...args),
}));

const owner = {
  schoolId: "school-1",
  userId: "user-owner",
  name: "Ada Lovelace",
  email: "ada@example.com",
  staffRole: "owner" as const,
  createdAt: "2026-01-01T00:00:00Z",
};

const teacher = {
  schoolId: "school-1",
  userId: "user-teacher",
  name: "Grace Hopper",
  email: "grace@example.com",
  staffRole: "teacher" as const,
  createdAt: "2026-01-02T00:00:00Z",
};

describe("StaffList", () => {
  beforeEach(() => {
    mockRemoveStaffMember.mockClear();
    mockRevokeStaffInvite.mockClear();
  });

  it("shows 'School Admin' rather than the raw 'owner' role value", () => {
    render(<StaffList staff={[owner]} pendingInvites={[]} currentUserId="user-owner" isOwner />);
    expect(screen.getByText(/School Admin/)).toBeInTheDocument();
    expect(screen.queryByText(/·\s*owner/i)).not.toBeInTheDocument();
  });

  it("renders every staff member's name and email, not just the viewer's own row", () => {
    render(<StaffList staff={[owner, teacher]} pendingInvites={[]} currentUserId="user-owner" isOwner />);
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText(/ada@example\.com/)).toBeInTheDocument();
    expect(screen.getByText("Grace Hopper")).toBeInTheDocument();
    expect(screen.getByText(/grace@example\.com/)).toBeInTheDocument();
    expect(screen.getByText(/Teacher/)).toBeInTheDocument();
  });

  it("lets the owner remove a co-staff member", async () => {
    render(<StaffList staff={[owner, teacher]} pendingInvites={[]} currentUserId="user-owner" isOwner />);
    await userEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(mockRemoveStaffMember).toHaveBeenCalledWith("user-teacher");
  });

  it("does not show a Remove button for the viewer's own row", () => {
    render(<StaffList staff={[owner]} pendingInvites={[]} currentUserId="user-owner" isOwner />);
    expect(screen.queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();
  });

  it("does not show Remove buttons for a non-owner viewer", () => {
    render(<StaffList staff={[owner, teacher]} pendingInvites={[]} currentUserId="user-teacher" isOwner={false} />);
    expect(screen.queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();
  });
});
