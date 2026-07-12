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
    paddleCustomerId: null,
    topLevel: null,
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

  it("defaults to sorting Ninjademy Pro subscribers first, free/admin accounts last", () => {
    const free = user({ id: "p-free", role: "parent", entitlementStatus: "free", createdAt: "2026-03-01T00:00:00Z" });
    const canceled = user({ id: "p-canceled", role: "parent", entitlementStatus: "canceled", createdAt: "2026-03-02T00:00:00Z" });
    const active = user({ id: "p-active", role: "parent", entitlementStatus: "active", createdAt: "2026-01-01T00:00:00Z" });
    const pastDue = user({ id: "p-past-due", role: "parent", entitlementStatus: "past_due", createdAt: "2026-03-03T00:00:00Z" });
    const trialing = user({ id: "p-trialing", role: "parent", entitlementStatus: "trialing", createdAt: "2026-03-04T00:00:00Z" });

    const families = groupIntoFamilies([free, canceled, active, pastDue, trialing]);

    expect(families.map((f) => f.root.id)).toEqual([
      "p-active",
      "p-trialing",
      "p-past-due",
      "p-canceled",
      "p-free",
    ]);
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

  it("matches on subscription status", () => {
    const proParent = user({ id: "p2", role: "parent", name: "Marcus Owusu", entitlementStatus: "active" });
    const freeParent = user({ id: "p3", role: "parent", name: "Jordan Fitzgerald", entitlementStatus: "free" });
    const withSubs = groupIntoFamilies([proParent, freeParent]);

    expect(filterFamilies(withSubs, "ninjademy pro").map((f) => f.root.id)).toEqual(["p2"]);
    expect(filterFamilies(withSubs, "free plan").map((f) => f.root.id)).toEqual(["p3"]);
  });

  it("also matches on the raw subscription status code, not just its display label", () => {
    const trialing = user({ id: "p6", role: "parent", name: "Marcus Owusu", entitlementStatus: "trialing" });
    const pastDue = user({ id: "p7", role: "parent", name: "Priya Patel", entitlementStatus: "past_due" });
    const withSubs = groupIntoFamilies([trialing, pastDue]);

    expect(filterFamilies(withSubs, "trialing").map((f) => f.root.id)).toEqual(["p6"]);
    expect(filterFamilies(withSubs, "past_due").map((f) => f.root.id)).toEqual(["p7"]);
    expect(filterFamilies(withSubs, "past due").map((f) => f.root.id)).toEqual(["p7"]);
  });

  it("matches on active/paused status", () => {
    const activeParent = user({ id: "p4", role: "parent", name: "Priya Patel", paused: false });
    const pausedParent = user({ id: "p5", role: "parent", name: "Wei Zhang", paused: true });
    const withPause = groupIntoFamilies([activeParent, pausedParent]);

    expect(filterFamilies(withPause, "active").map((f) => f.root.id)).toEqual(["p4"]);
    expect(filterFamilies(withPause, "paused").map((f) => f.root.id)).toEqual(["p5"]);
  });
});
