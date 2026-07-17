import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { storage } from "@/lib/storage";
import {
  saveBatch,
  loadBatch,
  clearBatch,
  enqueue,
  getQueue,
  removeFromQueue,
  pendingCount,
} from "@/lib/offline-queue";
import type { ClientQuestion } from "@/lib/session-store";

function makeQ(id: string): ClientQuestion {
  return { id, type: "multiple-choice", prompt: `Q ${id}`, options: ["A", "B"] };
}

const batch = {
  sessionId: "sess-1",
  subject: "math" as const,
  questions: [makeQ("a"), makeQ("b")],
  currentLevel: 2,
  currentXp: 120,
  firstAttemptsAnswered: 1,
  hintsDisabled: false,
};

beforeEach(() => {
  storage.clearAll();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("batch cache", () => {
  it("round-trips a saved batch for the same subject", () => {
    saveBatch(batch);
    const loaded = loadBatch("math");
    expect(loaded).toMatchObject(batch);
    expect(loaded?.cachedAt).toBeTruthy();
  });

  it("returns null for a different subject", () => {
    saveBatch(batch);
    expect(loadBatch("reading")).toBeNull();
  });

  it("returns null when the batch is older than 24h", () => {
    saveBatch(batch);
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 25 * 60 * 60 * 1000);
    expect(loadBatch("math")).toBeNull();
  });

  it("clearBatch removes the cache", () => {
    saveBatch(batch);
    clearBatch();
    expect(loadBatch("math")).toBeNull();
  });
});

describe("answer queue", () => {
  it("enqueues in FIFO order with deterministic ids", () => {
    enqueue({ sessionId: "s1", questionId: "q1", answer: "A" });
    enqueue({ sessionId: "s1", questionId: "q2", answer: "B" });
    const queue = getQueue();
    expect(queue.map((q) => q.id)).toEqual(["s1:q1", "s1:q2"]);
    expect(pendingCount()).toBe(2);
  });

  it("dedupes re-submission of the same question", () => {
    enqueue({ sessionId: "s1", questionId: "q1", answer: "A" });
    enqueue({ sessionId: "s1", questionId: "q1", answer: "B" });
    const queue = getQueue();
    expect(queue).toHaveLength(1);
    expect(queue[0]?.answer).toBe("B");
  });

  it("removeFromQueue removes only the given item", () => {
    enqueue({ sessionId: "s1", questionId: "q1", answer: "A" });
    enqueue({ sessionId: "s1", questionId: "q2", answer: "B" });
    removeFromQueue("s1:q1");
    expect(getQueue().map((q) => q.id)).toEqual(["s1:q2"]);
  });

  it("persists across reads (storage-backed, not in-memory state)", () => {
    enqueue({ sessionId: "s1", questionId: "q1", answer: "A" });
    expect(JSON.parse(storage.getString("kol.offline.queue.v1")!)).toHaveLength(1);
  });
});
