import { describe, it, expect, beforeEach, vi } from "vitest";
import { storage } from "@/lib/storage";
import { enqueue, getQueue } from "@/lib/offline-queue";
import { syncOfflineQueue, queueAnswer, useSyncStore } from "@/lib/sync";
import { submitAnswer, NetworkError, ApiError } from "@/lib/game-api";

vi.mock("@/lib/game-api", () => {
  class NetworkError extends Error {}
  class ApiError extends Error {
    status: number;
    constructor(message: string, status: number) {
      super(message);
      this.status = status;
    }
  }
  return { NetworkError, ApiError, submitAnswer: vi.fn() };
});

const submitMock = vi.mocked(submitAnswer);

const ok = {
  correct: true, explanation: null, xpEarned: 10, newXp: 10,
  newLevel: 1, leveledUp: false, firstAttemptsAnswered: 1, levelComplete: false,
};

beforeEach(() => {
  storage.clearAll();
  submitMock.mockReset();
  useSyncStore.setState({ pendingCount: 0, lastSyncedAt: null });
});

describe("queueAnswer", () => {
  it("enqueues and bumps pendingCount", () => {
    queueAnswer({ sessionId: "s1", questionId: "q1", answer: "A" });
    expect(getQueue()).toHaveLength(1);
    expect(useSyncStore.getState().pendingCount).toBe(1);
  });
});

describe("syncOfflineQueue", () => {
  it("drains the queue in FIFO order and marks synced", async () => {
    enqueue({ sessionId: "s1", questionId: "q1", answer: "A" });
    enqueue({ sessionId: "s1", questionId: "q2", answer: "B" });
    submitMock.mockResolvedValue(ok);

    const synced = await syncOfflineQueue();

    expect(synced).toBe(2);
    expect(submitMock.mock.calls.map((c) => c[1])).toEqual(["q1", "q2"]);
    expect(getQueue()).toHaveLength(0);
    expect(useSyncStore.getState().pendingCount).toBe(0);
    expect(useSyncStore.getState().lastSyncedAt).not.toBeNull();
  });

  it("stops on NetworkError and leaves the remainder queued", async () => {
    enqueue({ sessionId: "s1", questionId: "q1", answer: "A" });
    enqueue({ sessionId: "s1", questionId: "q2", answer: "B" });
    submitMock.mockResolvedValueOnce(ok).mockRejectedValueOnce(new NetworkError());

    const synced = await syncOfflineQueue();

    expect(synced).toBe(1);
    expect(getQueue().map((q) => q.questionId)).toEqual(["q2"]);
    expect(useSyncStore.getState().lastSyncedAt).not.toBeNull();
  });

  it("drops items that fail with ApiError and continues", async () => {
    enqueue({ sessionId: "s1", questionId: "q1", answer: "A" });
    enqueue({ sessionId: "s1", questionId: "q2", answer: "B" });
    submitMock
      .mockRejectedValueOnce(new ApiError("Session not found", 404))
      .mockResolvedValueOnce(ok);

    const synced = await syncOfflineQueue();

    expect(synced).toBe(1);
    expect(getQueue()).toHaveLength(0);
  });

  it("stops on unknown errors (e.g. not authenticated) without dropping", async () => {
    enqueue({ sessionId: "s1", questionId: "q1", answer: "A" });
    submitMock.mockRejectedValue(new Error("Not authenticated"));

    const synced = await syncOfflineQueue();

    expect(synced).toBe(0);
    expect(getQueue()).toHaveLength(1);
  });

  it("ignores concurrent calls while a drain is in flight", async () => {
    enqueue({ sessionId: "s1", questionId: "q1", answer: "A" });
    let release!: () => void;
    submitMock.mockImplementation(
      () => new Promise((resolve) => { release = () => resolve(ok); })
    );

    const first = syncOfflineQueue();
    const second = await syncOfflineQueue();
    expect(second).toBe(0);
    expect(submitMock).toHaveBeenCalledTimes(1);

    release();
    expect(await first).toBe(1);
  });
});
