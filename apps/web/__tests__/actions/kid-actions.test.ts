import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/supabase", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase-admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getUser: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: vi.fn().mockResolvedValue({ get: () => undefined, delete: () => {} }) }));

import { createClient } from "@/lib/supabase";
import { createAdminClient } from "@/lib/supabase-admin";
import { getUser } from "@/lib/auth";
import { deleteStudentAccount } from "@/app/(kid)/actions";

function chain(result: unknown) {
  const self: Record<string, unknown> = {
    select: () => self,
    eq: () => self,
    single: () => Promise.resolve(result),
  };
  return self;
}

const currentYear = new Date().getFullYear();
const adultBirth = { birth_month: 6, birth_year: currentYear - 20 };
const minorBirth = { birth_month: 6, birth_year: currentYear - 5 };

function makeSupabase(usersSingle: unknown) {
  return {
    from: vi.fn(() => chain(usersSingle)),
  };
}

function makeAdminClient({ deleteUser = { error: null as unknown } } = {}) {
  return {
    auth: { admin: { deleteUser: vi.fn().mockResolvedValue(deleteUser) } },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getUser).mockResolvedValue({ id: "student-1" } as never);
});

describe("deleteStudentAccount", () => {
  it("returns error when unauthenticated", async () => {
    vi.mocked(getUser).mockResolvedValue(null);
    const result = await deleteStudentAccount();
    expect(result.error).toBe("Unauthorized");
    expect(createClient).not.toHaveBeenCalled();
  });

  it("returns error when profile is not a student", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({ data: { role: "parent", parent_id: null, ...adultBirth } }) as never
    );
    const result = await deleteStudentAccount();
    expect(result.error).toBe("Unauthorized");
  });

  it("blocks deletion when a parent is linked", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({ data: { role: "student", parent_id: "parent-1", ...adultBirth } }) as never
    );
    const result = await deleteStudentAccount();
    expect(result.error).toBe("Your account is linked to a parent. Ask them to remove the link first.");
  });

  it("blocks deletion when under 13", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({ data: { role: "student", parent_id: null, ...minorBirth } }) as never
    );
    const result = await deleteStudentAccount();
    expect(result.error).toBe("You must be 13 or older to delete your own account.");
  });

  it("blocks deletion when birth month/year are missing", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({ data: { role: "student", parent_id: null, birth_month: null, birth_year: null } }) as never
    );
    const result = await deleteStudentAccount();
    expect(result.error).toBe("You must be 13 or older to delete your own account.");
  });

  it("deletes the account when unlinked and 13+", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({ data: { role: "student", parent_id: null, ...adultBirth } }) as never
    );
    const adminMock = makeAdminClient();
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
    const result = await deleteStudentAccount();
    expect(adminMock.auth.admin.deleteUser).toHaveBeenCalledWith("student-1");
    expect(result.error).toBeNull();
  });

  it("surfaces the deleteUser error", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({ data: { role: "student", parent_id: null, ...adultBirth } }) as never
    );
    vi.mocked(createAdminClient).mockReturnValue(
      makeAdminClient({ deleteUser: { error: { message: "delete failed" } } }) as never
    );
    const result = await deleteStudentAccount();
    expect(result.error).toBe("delete failed");
  });
});
