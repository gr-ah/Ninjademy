import { describe, it, expect, vi } from "vitest";
import { getEntitlement } from "@/lib/queries/users";

type Row = {
  parent_id: string | null;
  role: string;
  entitlement_status: string;
  trial_ends_at: string | null;
  grace_period_ends_at: string | null;
  current_period_ends_at: string | null;
};

type ParentEntitlement = Omit<Row, "parent_id" | "role">;

function makeSupabase(
  rowsById: Record<string, Row>,
  parentEntitlementByChildId: Record<string, ParentEntitlement> = {}
) {
  const rpc = vi.fn((_fn: string, args: { p_child_id: string }) => ({
    single: () => Promise.resolve({ data: parentEntitlementByChildId[args.p_child_id] ?? null }),
  }));
  const from = vi.fn(() => ({
    select: () => ({
      eq: (_col: string, id: string) => ({
        single: () => Promise.resolve({ data: rowsById[id] ?? null }),
      }),
    }),
  }));
  return { from, rpc } as unknown as Parameters<typeof getEntitlement>[0];
}

describe("getEntitlement", () => {
  it("reads entitlement off the user's own row when they have no parent", async () => {
    const supabase = makeSupabase({
      "parent-1": {
        parent_id: null,
        role: "parent",
        entitlement_status: "active",
        trial_ends_at: null,
        grace_period_ends_at: null,
        current_period_ends_at: "2026-08-01T00:00:00Z",
      },
    });
    const result = await getEntitlement(supabase, "parent-1");
    expect(result.entitlementStatus).toBe("active");
    expect(result.currentPeriodEndsAt).toBe("2026-08-01T00:00:00Z");
  });

  it("resolves a child's entitlement through parent_id via the get_parent_entitlement RPC", async () => {
    const supabase = makeSupabase(
      {
        "child-1": {
          parent_id: "parent-1",
          role: "student",
          entitlement_status: "free", // the child's own row is never billed — irrelevant
          trial_ends_at: null,
          grace_period_ends_at: null,
          current_period_ends_at: null,
        },
      },
      {
        "child-1": {
          entitlement_status: "active",
          trial_ends_at: null,
          grace_period_ends_at: null,
          current_period_ends_at: "2026-08-01T00:00:00Z",
        },
      }
    );
    const result = await getEntitlement(supabase, "child-1");
    expect(result.entitlementStatus).toBe("active");
    expect(supabase.rpc).toHaveBeenCalledWith("get_parent_entitlement", { p_child_id: "child-1" });
  });

  it("grants unconditional access to a school-rostered student (no parent, role student)", async () => {
    const supabase = makeSupabase({
      "school-student-1": {
        parent_id: null,
        role: "student",
        entitlement_status: "free", // stored value is irrelevant — never billed
        trial_ends_at: null,
        grace_period_ends_at: null,
        current_period_ends_at: null,
      },
    });
    const result = await getEntitlement(supabase, "school-student-1");
    expect(result.entitlementStatus).toBe("active");
    expect(supabase.rpc).not.toHaveBeenCalled();
  });

  it("defaults to free when the row is missing", async () => {
    const supabase = makeSupabase({});
    const result = await getEntitlement(supabase, "ghost");
    expect(result.entitlementStatus).toBe("free");
  });

  it("defaults to free when the RPC returns nothing for the child", async () => {
    const supabase = makeSupabase({
      "child-1": {
        parent_id: "parent-1",
        role: "student",
        entitlement_status: "free",
        trial_ends_at: null,
        grace_period_ends_at: null,
        current_period_ends_at: null,
      },
    });
    const result = await getEntitlement(supabase, "child-1");
    expect(result.entitlementStatus).toBe("free");
  });
});
