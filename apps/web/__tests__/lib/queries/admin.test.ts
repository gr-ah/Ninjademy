import { describe, it, expect, vi } from "vitest";
import { getAllUsers } from "@/lib/queries/admin";

type UsersRow = {
  id: string;
  email: string | null;
  name: string | null;
  username: string | null;
  role: string;
  paused: boolean | null;
  parent_id: string | null;
  created_at: string;
  entitlement_status: string | null;
  current_period_ends_at: string | null;
  paddle_customer_id: string | null;
};

function makeSupabase(usersRows: UsersRow[], subjectLevelRows: { user_id: string; level: number }[] = []) {
  const from = vi.fn((table: string) => {
    if (table === "users") {
      return { select: () => ({ order: () => Promise.resolve({ data: usersRows }) }) };
    }
    if (table === "subject_levels") {
      return { select: () => ({ in: () => Promise.resolve({ data: subjectLevelRows }) }) };
    }
    throw new Error(`unexpected table ${table}`);
  });
  return { from } as unknown as Parameters<typeof getAllUsers>[0];
}

describe("getAllUsers", () => {
  it("maps a parent row to AdminUserRow, including subscription fields", async () => {
    const supabase = makeSupabase([
      {
        id: "p1",
        email: "p@x.com",
        name: "Parent",
        username: null,
        role: "parent",
        paused: false,
        parent_id: null,
        created_at: "2026-01-01T00:00:00Z",
        entitlement_status: "active",
        current_period_ends_at: "2026-08-01T00:00:00Z",
        paddle_customer_id: "ctm_1",
      },
    ]);
    const [row] = await getAllUsers(supabase);
    expect(row!.entitlementStatus).toBe("active");
    expect(row!.paddleCustomerId).toBe("ctm_1");
    expect(row!.topLevel).toBeNull(); // parents don't have subject progress
  });

  it("defaults a null entitlement_status to free", async () => {
    const supabase = makeSupabase([
      {
        id: "p1",
        email: "p@x.com",
        name: null,
        username: null,
        role: "parent",
        paused: false,
        parent_id: null,
        created_at: "2026-01-01T00:00:00Z",
        entitlement_status: null,
        current_period_ends_at: null,
        paddle_customer_id: null,
      },
    ]);
    const [row] = await getAllUsers(supabase);
    expect(row!.entitlementStatus).toBe("free");
  });

  it("computes each student's highest subject level across subjects", async () => {
    const supabase = makeSupabase(
      [
        {
          id: "s1",
          email: "s1@x.com",
          name: null,
          username: "s1",
          role: "student",
          paused: false,
          parent_id: "p1",
          created_at: "2026-01-01T00:00:00Z",
          entitlement_status: null,
          current_period_ends_at: null,
          paddle_customer_id: null,
        },
        {
          id: "s2",
          email: "s2@x.com",
          name: null,
          username: "s2",
          role: "student",
          paused: false,
          parent_id: "p1",
          created_at: "2026-01-01T00:00:00Z",
          entitlement_status: null,
          current_period_ends_at: null,
          paddle_customer_id: null,
        },
      ],
      [
        { user_id: "s1", level: 5 },
        { user_id: "s1", level: 21 },
        { user_id: "s1", level: 12 },
      ]
    );
    const rows = await getAllUsers(supabase);
    const s1 = rows.find((r) => r.id === "s1");
    const s2 = rows.find((r) => r.id === "s2");
    expect(s1!.topLevel).toBe(21);
    expect(s2!.topLevel).toBe(1); // no subject_levels rows at all — defaults to level 1
  });

  it("never queries subject_levels when there are no students", async () => {
    const from = vi.fn((table: string) => {
      if (table === "users") {
        return {
          select: () => ({
            order: () =>
              Promise.resolve({
                data: [
                  {
                    id: "p1",
                    email: "p@x.com",
                    name: null,
                    username: null,
                    role: "parent",
                    paused: false,
                    parent_id: null,
                    created_at: "2026-01-01T00:00:00Z",
                    entitlement_status: "free",
                    current_period_ends_at: null,
                    paddle_customer_id: null,
                  },
                ],
              }),
          }),
        };
      }
      throw new Error(`unexpected table ${table}`);
    });
    const supabase = { from } as unknown as Parameters<typeof getAllUsers>[0];
    await expect(getAllUsers(supabase)).resolves.toHaveLength(1);
  });
});
