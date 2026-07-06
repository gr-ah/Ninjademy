import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/auth", () => ({ getUser: vi.fn(), getProfile: vi.fn() }));
vi.mock("@/lib/supabase-admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/app/(app)/parent/actions", () => ({ upgradeToParent: vi.fn() }));

import { createPendingChildSignup, createPendingChildSignupUnauth, approveConsent } from "@/app/consent/actions";
import { getUser, getProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase-admin";
import { upgradeToParent } from "@/app/(app)/parent/actions";

const CURRENT_YEAR = new Date().getFullYear();
const MINOR_YEAR = CURRENT_YEAR - 8; // ~8 years old
const ADULT_YEAR = 1990;

function makeAdmin({
  pending = null as unknown,
  insertError = null as unknown,
} = {}) {
  const insert = vi.fn().mockResolvedValue({ error: insertError });
  const update = vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ error: null }) }));
  const single = vi.fn().mockResolvedValue({ data: pending });
  const deleteUser = vi.fn().mockResolvedValue({ error: null });
  const invoke = vi.fn().mockResolvedValue({ data: null, error: null });
  const admin = {
    from: vi.fn(() => ({
      insert,
      update,
      select: () => ({ eq: () => ({ single }) }),
    })),
    functions: { invoke },
    auth: { admin: { deleteUser } },
  };
  return { admin, insert, update, deleteUser, invoke };
}

const childProfile = { id: "child-1", role: "student", parent_id: null };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("createPendingChildSignup", () => {
  beforeEach(() => {
    vi.mocked(getProfile).mockResolvedValue(childProfile as Awaited<ReturnType<typeof getProfile>>);
  });

  it("records the request, emails the parent, and removes the child account", async () => {
    const { admin, insert, deleteUser, invoke } = makeAdmin();
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const result = await createPendingChildSignup({
      childName: "Alex", month: 6, year: MINOR_YEAR, parentEmail: "Parent@Example.com",
    });
    expect(result.ok).toBe(true);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ child_name: "Alex", parent_email: "parent@example.com" }));
    expect(invoke).toHaveBeenCalledWith("send-consent-email", expect.anything());
    expect(deleteUser).toHaveBeenCalledWith("child-1");
  });

  it("rejects a non-minor (no record, no deletion)", async () => {
    const { admin, insert, deleteUser } = makeAdmin();
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const result = await createPendingChildSignup({
      childName: "Alex", month: 6, year: ADULT_YEAR, parentEmail: "parent@example.com",
    });
    expect(result.ok).toBe(false);
    expect(insert).not.toHaveBeenCalled();
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("rejects an invalid parent email", async () => {
    const { admin, insert } = makeAdmin();
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const result = await createPendingChildSignup({
      childName: "Alex", month: 6, year: MINOR_YEAR, parentEmail: "not-an-email",
    });
    expect(result.ok).toBe(false);
    expect(insert).not.toHaveBeenCalled();
  });
});

describe("createPendingChildSignupUnauth", () => {
  it("records the request and emails the parent without an auth check or account deletion", async () => {
    const { admin, insert, deleteUser, invoke } = makeAdmin();
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const result = await createPendingChildSignupUnauth({
      childName: "Alex", month: 6, year: MINOR_YEAR, parentEmail: "Parent@Example.com",
    });
    expect(result.ok).toBe(true);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ child_name: "Alex", parent_email: "parent@example.com" }));
    expect(invoke).toHaveBeenCalledWith("send-consent-email", expect.anything());
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("rejects a non-minor", async () => {
    const { admin, insert } = makeAdmin();
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const result = await createPendingChildSignupUnauth({
      childName: "Alex", month: 6, year: ADULT_YEAR, parentEmail: "parent@example.com",
    });
    expect(result.ok).toBe(false);
    expect(insert).not.toHaveBeenCalled();
  });

  it("rejects an invalid parent email", async () => {
    const { admin, insert } = makeAdmin();
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const result = await createPendingChildSignupUnauth({
      childName: "Alex", month: 6, year: MINOR_YEAR, parentEmail: "not-an-email",
    });
    expect(result.ok).toBe(false);
    expect(insert).not.toHaveBeenCalled();
  });

  it("rejects a missing name", async () => {
    const { admin, insert } = makeAdmin();
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const result = await createPendingChildSignupUnauth({
      childName: "  ", month: 6, year: MINOR_YEAR, parentEmail: "parent@example.com",
    });
    expect(result.ok).toBe(false);
    expect(insert).not.toHaveBeenCalled();
  });
});

describe("approveConsent", () => {
  const future = new Date(Date.now() + 86400000).toISOString();
  const past = new Date(Date.now() - 1000).toISOString();
  const parent = { id: "parent-1", email: "parent@example.com" };

  it("approves when the signed-in email owns the request", async () => {
    vi.mocked(getUser).mockResolvedValue(parent as Awaited<ReturnType<typeof getUser>>);
    const { admin, insert } = makeAdmin({
      pending: { id: "p1", child_name: "Alex", parent_email: "parent@example.com", status: "pending", expires_at: future },
    });
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const result = await approveConsent("tok");
    expect(result.ok).toBe(true);
    expect(result.childName).toBe("Alex");
    expect(upgradeToParent).toHaveBeenCalled();
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ parent_id: "parent-1" }));
  });

  it("rejects when the signed-in email does not match", async () => {
    vi.mocked(getUser).mockResolvedValue({ id: "x", email: "someone@else.com" } as Awaited<ReturnType<typeof getUser>>);
    const { admin, insert } = makeAdmin({
      pending: { id: "p1", child_name: "Alex", parent_email: "parent@example.com", status: "pending", expires_at: future },
    });
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const result = await approveConsent("tok");
    expect(result.ok).toBe(false);
    expect(upgradeToParent).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it("rejects an expired request", async () => {
    vi.mocked(getUser).mockResolvedValue(parent as Awaited<ReturnType<typeof getUser>>);
    const { admin } = makeAdmin({
      pending: { id: "p1", child_name: "Alex", parent_email: "parent@example.com", status: "pending", expires_at: past },
    });
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const result = await approveConsent("tok");
    expect(result.ok).toBe(false);
  });

  it("rejects an invalid token", async () => {
    vi.mocked(getUser).mockResolvedValue(parent as Awaited<ReturnType<typeof getUser>>);
    const { admin } = makeAdmin({ pending: null });
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const result = await approveConsent("tok");
    expect(result.ok).toBe(false);
  });

  it("is idempotent when already approved (no duplicate consent)", async () => {
    vi.mocked(getUser).mockResolvedValue(parent as Awaited<ReturnType<typeof getUser>>);
    const { admin, insert } = makeAdmin({
      pending: { id: "p1", child_name: "Alex", parent_email: "parent@example.com", status: "approved", expires_at: future },
    });
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const result = await approveConsent("tok");
    expect(result.ok).toBe(true);
    expect(result.childName).toBe("Alex");
    expect(insert).not.toHaveBeenCalled();
  });
});
