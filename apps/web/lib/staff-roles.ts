import type { SchoolStaffRole } from "@ninjademy/types";

// Display-only — the DB value stays "owner" (RLS policies, action checks,
// and the school_staff.staff_role CHECK constraint all key off it). "Owner"
// reads as a legal/ownership term; "School Admin" says what the role
// actually grants (staff management, branding, billing later).
export const STAFF_ROLE_LABELS: Record<SchoolStaffRole, string> = {
  owner: "School Admin",
  teacher: "Teacher",
};
