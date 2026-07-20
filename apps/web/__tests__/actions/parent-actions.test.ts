import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@/lib/supabase", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase-admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getUser: vi.fn(), getProfile: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { createClient } from "@/lib/supabase";
import { createAdminClient } from "@/lib/supabase-admin";
import { getUser, getProfile } from "@/lib/auth";
import {
  upgradeToParent,
  createChildAccount,
  pauseChild,
  resetSubjectProgress,
  updateReminderOptIn,
  updateParentEmail,
  removeChild,
  deleteParentAccount,
} from "@/app/(app)/parent/actions";

const AAL_OK = { data: { currentLevel: "aal1", nextLevel: "aal1" }, error: null };
const AAL_NEEDS_STEP_UP = { data: { currentLevel: "aal1", nextLevel: "aal2" }, error: null };

// A chainable mock that resolves to `result` when awaited or when .single() is called
function chain(result: unknown) {
  const self: Record<string, unknown> = {
    select: () => self,
    update: () => self,
    upsert: () => self,
    eq: () => self,
    is: () => self,
    order: () => self,
    single: () => Promise.resolve(result),
    then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) =>
      Promise.resolve(result).then(res, rej),
  };
  return self;
}

const parentProfile = { id: "parent-1", role: "parent", parent_id: null };
const childId = "child-1";

function makeRegularClient({
  usersUpdate = { error: null as unknown },
  usersSingle = { data: { id: childId } as unknown },
  // getChildren's select ("id, email, name, paused, created_at") is
  // distinguished from verifyChildOwnership's ("id") by column string below.
  usersChildren = { data: [] as unknown[] },
  aal = AAL_OK as unknown,
  updateUser = { data: {}, error: null as unknown },
} = {}) {
  return {
    from: vi.fn((table: string) => {
      if (table === "users") return {
        ...chain(usersUpdate),
        select: (cols: string) => chain(cols.includes("paused") ? usersChildren : usersSingle),
        update: () => chain(usersUpdate),
      };
    }),
    auth: {
      mfa: { getAuthenticatorAssuranceLevel: vi.fn().mockResolvedValue(aal) },
      updateUser: vi.fn().mockResolvedValue(updateUser),
    },
  };
}

function makeAdminClient({
  createUser = { data: { user: { id: "new-child-1" } as { id: string } | null }, error: null as unknown },
  deleteUser = { error: null as unknown },
  usersUpdate = { data: [{ id: "new-child-1" }], error: null as unknown },
  gameSessionsUpdate = { error: null as unknown },
  subjectLevelsUpdate = { error: null as unknown },
  // getEntitlement's select ("...entitlement_status...") is distinguished
  // from the plain profile-linking .update() by column string, same
  // convention makeRegularClient already uses below.
  usersEntitlementSelect = { data: null as unknown, error: null as unknown },
} = {}) {
  return {
    auth: {
      admin: {
        createUser: vi.fn().mockResolvedValue(createUser),
        deleteUser: vi.fn().mockResolvedValue(deleteUser),
      },
    },
    from: vi.fn((table: string) => {
      if (table === "users") {
        return {
          ...chain(usersUpdate),
          select: (cols: string) => chain(cols.includes("entitlement_status") ? usersEntitlementSelect : usersUpdate),
          update: () => chain(usersUpdate),
        };
      }
      if (table === "game_sessions") return chain(gameSessionsUpdate);
      // resetSubjectLevel/upsertSubjectLevel write via the admin client (see
      // 050_lock_down_subject_levels_writes.sql)
      if (table === "subject_levels") return chain(subjectLevelsUpdate);
    }),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getUser).mockResolvedValue({ id: "parent-1" } as never);
  vi.mocked(getProfile).mockResolvedValue(parentProfile as never);
  vi.mocked(createClient).mockResolvedValue(makeRegularClient() as never);
  vi.mocked(createAdminClient).mockReturnValue(makeAdminClient() as never);
});

// ── upgradeToParent ────────────────────────────────────────────────────────

describe("upgradeToParent", () => {
  it("does nothing when profile is null", async () => {
    vi.mocked(getProfile).mockResolvedValue(null);
    await upgradeToParent();
    expect(createClient).not.toHaveBeenCalled();
  });

  it("does nothing when profile is already a parent", async () => {
    vi.mocked(getProfile).mockResolvedValue({ ...parentProfile, role: "parent" } as never);
    await upgradeToParent();
    expect(createClient).not.toHaveBeenCalled();
  });

  it("does nothing when profile belongs to a child (parent_id set)", async () => {
    vi.mocked(getProfile).mockResolvedValue({ ...parentProfile, parent_id: "someone", role: "student" } as never);
    await upgradeToParent();
    expect(createClient).not.toHaveBeenCalled();
  });

  it("promotes eligible user to parent role", async () => {
    vi.mocked(getProfile).mockResolvedValue({ id: "user-1", role: "student", parent_id: null } as never);
    const mockClient = makeRegularClient();
    vi.mocked(createClient).mockResolvedValue(mockClient as never);
    await upgradeToParent();
    expect(mockClient.from).toHaveBeenCalledWith("users");
  });
});

// ── createChildAccount ─────────────────────────────────────────────────────

describe("createChildAccount", () => {
  it("returns error when profile is not a parent", async () => {
    vi.mocked(getProfile).mockResolvedValue({ ...parentProfile, role: "student" } as never);
    const result = await createChildAccount("Sam", "sam_01", "pw123");
    expect(result.error).toBe("Not a parent account");
  });

  it("returns error when auth user creation fails", async () => {
    vi.mocked(createAdminClient).mockReturnValue(
      makeAdminClient({ createUser: { data: { user: null }, error: { message: "email taken" } } }) as never
    );
    const result = await createChildAccount("Sam", "sam_01", "pw123");
    expect(result.error).toBe("email taken");
  });

  it("rolls back auth user when profile update fails and returns error", async () => {
    const deleteUserMock = vi.fn().mockResolvedValue({ error: null });
    vi.mocked(createAdminClient).mockReturnValue({
      ...makeAdminClient({
        usersUpdate: { data: [], error: { message: "trigger not fired yet" } },
      }),
      auth: {
        admin: {
          createUser: vi.fn().mockResolvedValue({ data: { user: { id: "new-child-1" } }, error: null }),
          deleteUser: deleteUserMock,
        },
      },
    } as never);

    const result = await createChildAccount("Sam", "sam_01", "pw123");
    expect(deleteUserMock).toHaveBeenCalledWith("new-child-1");
    expect(result.error).toBe("Failed to link child account");
  });

  it("returns null error on full success", async () => {
    const result = await createChildAccount("Sam", "sam_01", "pw123");
    expect(result.error).toBeNull();
  });

  describe("Pro-gated starting belts", () => {
    const activeEntitlement = {
      data: {
        parent_id: null,
        role: "parent",
        entitlement_status: "active",
        trial_ends_at: null,
        grace_period_ends_at: null,
        current_period_ends_at: null,
      },
      error: null,
    };

    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it("does not seed belts when billing is disabled, even if the parent would otherwise be Pro", async () => {
      vi.stubEnv("NEXT_PUBLIC_BILLING_ENABLED", "");
      const adminMock = makeAdminClient({ usersEntitlementSelect: activeEntitlement });
      vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
      await createChildAccount("Sam", "sam_01", "pw123", undefined, undefined, undefined, undefined, { math: 11 });
      expect(adminMock.from).not.toHaveBeenCalledWith("subject_levels");
    });

    it("does not seed belts when billing is enabled but the parent is free", async () => {
      vi.stubEnv("NEXT_PUBLIC_BILLING_ENABLED", "true");
      const adminMock = makeAdminClient({
        usersEntitlementSelect: { data: { entitlement_status: "free" }, error: null },
      });
      vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
      await createChildAccount("Sam", "sam_01", "pw123", undefined, undefined, undefined, undefined, { math: 11 });
      expect(adminMock.from).not.toHaveBeenCalledWith("subject_levels");
    });

    it("seeds non-White-Belt subjects and skips level-1 entries for a Pro parent", async () => {
      vi.stubEnv("NEXT_PUBLIC_BILLING_ENABLED", "true");
      const seededSubjects: string[] = [];
      const adminMock = makeAdminClient({ usersEntitlementSelect: activeEntitlement });
      const originalFrom = adminMock.from.getMockImplementation()!;
      adminMock.from = vi.fn((table: string) => {
        if (table === "subject_levels") {
          return {
            upsert: (row: Record<string, unknown>) => {
              seededSubjects.push(row["subject"] as string);
              return Promise.resolve({ error: null });
            },
          } as never;
        }
        return originalFrom(table);
      });
      vi.mocked(createAdminClient).mockReturnValue(adminMock as never);

      const result = await createChildAccount("Sam", "sam_01", "pw123", undefined, undefined, undefined, undefined, {
        math: 1,
        reading: 11,
      });
      expect(result.error).toBeNull();
      expect(seededSubjects).toEqual(["reading"]);
    });

    it("does not fail account creation when a belt-seed write errors", async () => {
      vi.stubEnv("NEXT_PUBLIC_BILLING_ENABLED", "true");
      const adminMock = makeAdminClient({
        usersEntitlementSelect: activeEntitlement,
        subjectLevelsUpdate: { error: { message: "boom" } },
      });
      vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
      const result = await createChildAccount("Sam", "sam_01", "pw123", undefined, undefined, undefined, undefined, {
        math: 11,
      });
      expect(result.error).toBeNull();
    });
  });
});

// ── pauseChild ─────────────────────────────────────────────────────────────

describe("pauseChild", () => {
  it("applies parent_id filter so only own children can be paused", async () => {
    const mockClient = makeRegularClient();
    vi.mocked(createClient).mockResolvedValue(mockClient as never);
    await pauseChild(childId, true);
    expect(mockClient.from).toHaveBeenCalledWith("users");
  });
});

// ── resetSubjectProgress ───────────────────────────────────────────────────

describe("resetSubjectProgress", () => {
  it("does nothing when child ownership check fails", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeRegularClient({ usersSingle: { data: null } }) as never
    );
    const adminMock = makeAdminClient();
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
    await resetSubjectProgress(childId, "math");
    // game_sessions should not be touched
    expect(adminMock.from).not.toHaveBeenCalled();
  });

  it("closes open sessions and resets subject_levels when owner is verified", async () => {
    const mockClient = makeRegularClient();
    vi.mocked(createClient).mockResolvedValue(mockClient as never);
    const adminMock = makeAdminClient();
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
    await resetSubjectProgress(childId, "math");
    expect(adminMock.from).toHaveBeenCalledWith("game_sessions");
    expect(adminMock.from).toHaveBeenCalledWith("subject_levels");
  });
});

// ── updateReminderOptIn ────────────────────────────────────────────────────

describe("updateReminderOptIn", () => {
  it("returns error when profile is null", async () => {
    vi.mocked(getProfile).mockResolvedValue(null);
    const result = await updateReminderOptIn(false);
    expect(result.error).toBe("Unauthorized");
    expect(createClient).not.toHaveBeenCalled();
  });

  it("returns error when profile is not a parent", async () => {
    vi.mocked(getProfile).mockResolvedValue({ ...parentProfile, role: "student" } as never);
    const result = await updateReminderOptIn(false);
    expect(result.error).toBe("Unauthorized");
  });

  it("updates the parent's own row and returns null error on success", async () => {
    const mockClient = makeRegularClient();
    vi.mocked(createClient).mockResolvedValue(mockClient as never);
    const result = await updateReminderOptIn(false);
    expect(mockClient.from).toHaveBeenCalledWith("users");
    expect(result.error).toBeNull();
  });

  it("surfaces the update error", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeRegularClient({ usersUpdate: { error: { message: "db error" } } }) as never
    );
    const result = await updateReminderOptIn(true);
    expect(result.error).toBe("db error");
  });
});

// ── deleteParentAccount ────────────────────────────────────────────────────

describe("deleteParentAccount", () => {
  it("returns error when profile is null", async () => {
    vi.mocked(getProfile).mockResolvedValue(null);
    const result = await deleteParentAccount();
    expect(result.error).toBe("Unauthorized");
    expect(createClient).not.toHaveBeenCalled();
  });

  it("returns error when profile is not a parent", async () => {
    vi.mocked(getProfile).mockResolvedValue({ ...parentProfile, role: "student" } as never);
    const result = await deleteParentAccount();
    expect(result.error).toBe("Unauthorized");
  });

  it("blocks deletion and reports the count when children remain", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeRegularClient({ usersChildren: { data: [{ id: "c1" }, { id: "c2" }] } }) as never
    );
    const adminMock = makeAdminClient();
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
    const result = await deleteParentAccount();
    expect(result.error).toBe("Remove all children before deleting your account (2 remaining).");
    expect(adminMock.auth.admin.deleteUser).not.toHaveBeenCalled();
  });

  it("deletes the account when no children remain", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeRegularClient({ usersChildren: { data: [] } }) as never
    );
    const adminMock = makeAdminClient();
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
    const result = await deleteParentAccount();
    expect(adminMock.auth.admin.deleteUser).toHaveBeenCalledWith(parentProfile.id);
    expect(result.error).toBeNull();
  });

  it("surfaces the deleteUser error", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeRegularClient({ usersChildren: { data: [] } }) as never
    );
    vi.mocked(createAdminClient).mockReturnValue(
      makeAdminClient({ deleteUser: { error: { message: "delete failed" } } }) as never
    );
    const result = await deleteParentAccount();
    expect(result.error).toBe("delete failed");
  });

  it("blocks deletion when MFA is enrolled but the session hasn't stepped up", async () => {
    vi.mocked(createClient).mockResolvedValue(makeRegularClient({ aal: AAL_NEEDS_STEP_UP }) as never);
    const adminMock = makeAdminClient();
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
    const result = await deleteParentAccount();
    expect(result.error).toBe("Please verify your authenticator app code, then try again.");
    expect(adminMock.auth.admin.deleteUser).not.toHaveBeenCalled();
  });
});

// ── updateParentEmail ──────────────────────────────────────────────────────

describe("updateParentEmail", () => {
  it("returns error when profile is null", async () => {
    vi.mocked(getProfile).mockResolvedValue(null);
    const result = await updateParentEmail("new@test.com");
    expect(result.error).toBe("Unauthorized");
    expect(createClient).not.toHaveBeenCalled();
  });

  it("returns error when profile is not a parent", async () => {
    vi.mocked(getProfile).mockResolvedValue({ ...parentProfile, role: "student" } as never);
    const result = await updateParentEmail("new@test.com");
    expect(result.error).toBe("Unauthorized");
  });

  it("blocks the change when MFA is enrolled but the session hasn't stepped up", async () => {
    const mockClient = makeRegularClient({ aal: AAL_NEEDS_STEP_UP });
    vi.mocked(createClient).mockResolvedValue(mockClient as never);
    const result = await updateParentEmail("new@test.com");
    expect(result.error).toBe("Please verify your authenticator app code, then try again.");
    expect(mockClient.auth.updateUser).not.toHaveBeenCalled();
  });

  it("updates the email and returns null error on success", async () => {
    const mockClient = makeRegularClient();
    vi.mocked(createClient).mockResolvedValue(mockClient as never);
    const result = await updateParentEmail("new@test.com");
    expect(mockClient.auth.updateUser).toHaveBeenCalledWith({ email: "new@test.com" });
    expect(result.error).toBeNull();
  });

  it("surfaces the updateUser error", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeRegularClient({ updateUser: { data: {}, error: { message: "email taken" } } }) as never
    );
    const result = await updateParentEmail("new@test.com");
    expect(result.error).toBe("email taken");
  });
});

// ── removeChild ────────────────────────────────────────────────────────────

describe("removeChild", () => {
  it("returns error when unauthenticated", async () => {
    vi.mocked(getUser).mockResolvedValue(null);
    const result = await removeChild(childId, true);
    expect(result.error).toBe("Unauthorized");
    expect(createClient).not.toHaveBeenCalled();
  });

  it("blocks removal when MFA is enrolled but the session hasn't stepped up", async () => {
    vi.mocked(createClient).mockResolvedValue(makeRegularClient({ aal: AAL_NEEDS_STEP_UP }) as never);
    const adminMock = makeAdminClient();
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
    const result = await removeChild(childId, true);
    expect(result.error).toBe("Please verify your authenticator app code, then try again.");
    expect(adminMock.auth.admin.deleteUser).not.toHaveBeenCalled();
  });

  it("returns error when the child isn't owned by this parent", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeRegularClient({ usersSingle: { data: null } }) as never
    );
    const result = await removeChild(childId, true);
    expect(result.error).toBe("Not your child");
  });

  it("hard-deletes via admin.auth.admin.deleteUser", async () => {
    vi.mocked(createClient).mockResolvedValue(makeRegularClient() as never);
    const adminMock = makeAdminClient();
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
    const result = await removeChild(childId, true);
    expect(adminMock.auth.admin.deleteUser).toHaveBeenCalledWith(childId);
    expect(result.error).toBeNull();
  });

  it("soft-unlinks (clears parent_id) when hard is false", async () => {
    vi.mocked(createClient).mockResolvedValue(makeRegularClient() as never);
    const adminMock = makeAdminClient();
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
    const result = await removeChild(childId, false);
    expect(adminMock.auth.admin.deleteUser).not.toHaveBeenCalled();
    expect(adminMock.from).toHaveBeenCalledWith("users");
    expect(result.error).toBeNull();
  });
});
