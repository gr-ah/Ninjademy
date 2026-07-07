import { describe, it, expect, vi, beforeEach } from "vitest";
import crypto from "node:crypto";

vi.mock("@/lib/supabase-admin", () => ({ createAdminClient: vi.fn() }));

import { POST } from "@/app/api/webhooks/paddle/route";
import { createAdminClient } from "@/lib/supabase-admin";

const SECRET = "test-secret";

function makeAdmin(eqResult: { error: { message: string } | null; count?: number } = { error: null }) {
  const eq = vi.fn().mockResolvedValue(eqResult);
  const update = vi.fn(() => ({ eq }));
  const admin = { from: vi.fn(() => ({ update })) };
  return { admin, update, eq };
}

function sign(rawBody: string, ts = "1700000000") {
  const h1 = crypto.createHmac("sha256", SECRET).update(`${ts}:${rawBody}`).digest("hex");
  return `ts=${ts};h1=${h1}`;
}

function makeRequest(payload: unknown, signatureHeader?: string) {
  const rawBody = JSON.stringify(payload);
  const headers = new Headers();
  if (signatureHeader !== undefined) headers.set("Paddle-Signature", signatureHeader);
  return new Request("https://example.com/api/webhooks/paddle", {
    method: "POST",
    headers,
    body: rawBody,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  process.env["PADDLE_WEBHOOK_SECRET"] = SECRET;
});

describe("POST /api/webhooks/paddle — signature verification", () => {
  it("returns 500 when PADDLE_WEBHOOK_SECRET isn't configured", async () => {
    delete process.env["PADDLE_WEBHOOK_SECRET"];
    const { admin } = makeAdmin();
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const payload = { event_type: "subscription.activated", data: { id: "sub_1", customer_id: "cus_1", custom_data: { userId: "u1" } } };
    const req = makeRequest(payload, "ts=1700000000;h1=deadbeef");
    const res = await POST(req);
    expect(res.status).toBe(500);
  });

  it("rejects a missing signature header", async () => {
    const { admin } = makeAdmin();
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const payload = { event_type: "subscription.activated", data: { id: "sub_1", customer_id: "cus_1", custom_data: { userId: "u1" } } };
    const req = makeRequest(payload);
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("rejects a short, malformed signature", async () => {
    const { admin } = makeAdmin();
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const payload = { event_type: "subscription.activated", data: { id: "sub_1", customer_id: "cus_1", custom_data: { userId: "u1" } } };
    const req = makeRequest(payload, "ts=1700000000;h1=deadbeef");
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("rejects a full-length but wrong signature", async () => {
    const { admin } = makeAdmin();
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const payload = { event_type: "subscription.activated", data: { id: "sub_1", customer_id: "cus_1", custom_data: { userId: "u1" } } };
    const rawBody = JSON.stringify(payload);
    const wrongButSameLength = crypto.createHmac("sha256", "not-the-secret").update(`1700000000:${rawBody}`).digest("hex");
    const req = makeRequest(payload, `ts=1700000000;h1=${wrongButSameLength}`);
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("accepts a validly signed payload", async () => {
    const { admin, update } = makeAdmin();
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const payload = { event_type: "subscription.activated", data: { id: "sub_1", customer_id: "cus_1", custom_data: { userId: "u1" } } };
    const rawBody = JSON.stringify(payload);
    const req = makeRequest(payload, sign(rawBody));
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(update).toHaveBeenCalled();
  });
});

describe("POST /api/webhooks/paddle — event mapping", () => {
  function send(payload: { event_type: string; data: Record<string, unknown> }) {
    const rawBody = JSON.stringify(payload);
    const req = makeRequest(payload, sign(rawBody));
    return POST(req);
  }

  it("subscription.created sets active + paddle ids + current period", async () => {
    const { admin, update, eq } = makeAdmin();
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    await send({
      event_type: "subscription.created",
      data: { id: "sub_1", customer_id: "cus_1", current_billing_period: { ends_at: "2026-08-01T00:00:00Z" }, custom_data: { userId: "parent-1" } },
    });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        entitlement_status: "active",
        paddle_customer_id: "cus_1",
        paddle_subscription_id: "sub_1",
        current_period_ends_at: "2026-08-01T00:00:00Z",
      }),
      { count: "exact" }
    );
    expect(eq).toHaveBeenCalledWith("id", "parent-1");
  });

  it("subscription.past_due sets past_due + a grace period ~7 days out", async () => {
    const { admin, update } = makeAdmin();
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const before = Date.now();
    await send({ event_type: "subscription.past_due", data: { id: "sub_1", customer_id: "cus_1", custom_data: { userId: "parent-1" } } });
    const call = (update.mock.calls[0] as unknown as [{ entitlement_status: string; grace_period_ends_at: string }])[0];
    expect(call.entitlement_status).toBe("past_due");
    const graceMs = new Date(call.grace_period_ends_at).getTime() - before;
    expect(graceMs).toBeGreaterThan(6 * 24 * 60 * 60 * 1000);
    expect(graceMs).toBeLessThan(8 * 24 * 60 * 60 * 1000);
  });

  it("subscription.canceled sets canceled without touching current_period_ends_at", async () => {
    const { admin, update } = makeAdmin();
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    await send({ event_type: "subscription.canceled", data: { id: "sub_1", customer_id: "cus_1", custom_data: { userId: "parent-1" } } });
    const call = (update.mock.calls[0] as unknown as [Record<string, unknown>])[0];
    expect(call["entitlement_status"]).toBe("canceled");
    expect(call).not.toHaveProperty("current_period_ends_at");
  });

  it("subscription.resumed sets active and clears grace period", async () => {
    const { admin, update } = makeAdmin();
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    await send({ event_type: "subscription.resumed", data: { id: "sub_1", customer_id: "cus_1", custom_data: { userId: "parent-1" } } });
    expect(update).toHaveBeenCalledWith(
      { entitlement_status: "active", grace_period_ends_at: null },
      { count: "exact" }
    );
  });

  it("ignores an unrecognized event type without touching the DB", async () => {
    const { admin, update } = makeAdmin();
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const res = await send({ event_type: "some.unknown.event", data: { id: "sub_1", customer_id: "cus_1", custom_data: { userId: "parent-1" } } });
    expect(res.status).toBe(200);
    expect(update).not.toHaveBeenCalled();
  });

  it("skips the DB update entirely when custom_data.userId is missing", async () => {
    const { admin, update } = makeAdmin();
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const res = await send({ event_type: "subscription.activated", data: { id: "sub_1", customer_id: "cus_1" } });
    expect(res.status).toBe(200);
    expect(update).not.toHaveBeenCalled();
  });

  it("logs a warning when the update matches no user row", async () => {
    const { admin } = makeAdmin({ error: null, count: 0 });
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    await send({ event_type: "subscription.activated", data: { id: "sub_1", customer_id: "cus_1", custom_data: { userId: "ghost" } } });
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("no user row matched id ghost"));
    warnSpy.mockRestore();
  });

  it("logs an error when the Supabase update itself fails", async () => {
    const { admin } = makeAdmin({ error: { message: "permission denied" } });
    vi.mocked(createAdminClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminClient>);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    await send({ event_type: "subscription.activated", data: { id: "sub_1", customer_id: "cus_1", custom_data: { userId: "parent-1" } } });
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining("update failed for user parent-1"), "permission denied");
    errorSpy.mockRestore();
  });
});
