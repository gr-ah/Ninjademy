import { describe, it, expect } from "vitest";
import { groupIntoFamilies, filterFamilies } from "@/lib/admin-families";
import type { AdminUserRow } from "@ninjademy/types";

function user(overrides: Partial<AdminUserRow> & { id: string }): AdminUserRow {
  return {
    email: `${overrides.id}@example.com`,
    name: null,
    username: null,
    role: "student",
    paused: false,
    parentId: null,
    createdAt: "2026-01-01T00:00:00Z",
    entitlementStatus: "free",
    currentPeriodEndsAt: null,
    ...overrides,
  };
}

describe("groupIntoFamilies", () => {
  it("nests children under their parent", () => {
    const parent = user({ id: "p1", role: "parent", name: "Sarah Chen" });
    const child1 = user({ id: "c1", role: "student", parentId: "p1", createdAt: "2026-01-02T00:00:00Z" });
    const child2 = user({ id: "c2", role: "student", parentId: "p1", createdAt: "2026-01-01T00:00:00Z" });

    const families = groupIntoFamilies([parent, child1, child2]);

    expect(families).toHaveLength(1);
    expect(families[0]!.root.id).toBe("p1");
    // children ordered oldest-first
    expect(families[0]!.children.map((c) => c.id)).toEqual(["c2", "c1"]);
  });

  it("treats admins and orphaned students as standalone roots with no children", () => {
    const admin = user({ id: "a1", role: "admin" });
    const orphan = user({ id: "s1", role: "student", parentId: null });

    const families = groupIntoFamilies([admin, orphan]);

    expect(families.map((f) => f.root.id).sort()).toEqual(["a1", "s1"]);
    expect(families.every((f) => f.children.length === 0)).toBe(true);
  });
});

describe("filterFamilies", () => {
  const parent = user({ id: "p1", role: "parent", name: "Sarah Chen", email: "sarah@example.com" });
  const child = user({ id: "c1", role: "student", parentId: "p1", name: "Emma Chen", username: "emma_c" });
  const families = groupIntoFamilies([parent, child]);

  it("returns everything for an empty query", () => {
    expect(filterFamilies(families, "")).toHaveLength(1);
  });

  it("matches on the parent's name or email", () => {
    expect(filterFamilies(families, "sarah")).toHaveLength(1);
    expect(filterFamilies(families, "nomatch")).toHaveLength(0);
  });

  it("keeps the family when a child's name or username matches", () => {
    expect(filterFamilies(families, "emma")).toHaveLength(1);
    expect(filterFamilies(families, "emma_c")).toHaveLength(1);
  });

  it("is case-insensitive", () => {
    expect(filterFamilies(families, "SARAH")).toHaveLength(1);
  });
});
