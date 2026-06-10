import { describe, it, expect, beforeEach } from "vitest";
import { useSessionStore } from "@/lib/session-store";
import type { ClientQuestion } from "@/lib/session-store";

function makeQ(id: string): ClientQuestion {
  return { id, type: "multiple-choice", prompt: `Q ${id}`, options: ["A", "B"] };
}

const q = [makeQ("a"), makeQ("b"), makeQ("c"), makeQ("d"), makeQ("e")];

beforeEach(() => {
  useSessionStore.getState().reset();
});

describe("initSession", () => {
  it("sets activeSession, queue, currentQuestion, and sessionXP", () => {
    useSessionStore.getState().initSession("sess-1", q, 50);
    const s = useSessionStore.getState();
    expect(s.activeSession).toBe("sess-1");
    expect(s.queue).toEqual(q);
    expect(s.currentQuestion).toEqual(q[0]);
    expect(s.sessionXP).toBe(50);
    expect(s.currentIndex).toBe(0);
    expect(s.correctCount).toBe(0);
    expect(s.totalAnswered).toBe(0);
    expect(s.sessionAccuracy).toBe(0);
  });

  it("handles empty question list", () => {
    useSessionStore.getState().initSession("sess-2", [], 0);
    const s = useSessionStore.getState();
    expect(s.queue).toHaveLength(0);
    expect(s.currentQuestion).toBeNull();
  });

  it("resets previous session state on re-init", () => {
    useSessionStore.getState().initSession("old", q, 100);
    useSessionStore.getState().markAnswered(true, 10);
    useSessionStore.getState().initSession("new", q.slice(0, 2), 0);
    const s = useSessionStore.getState();
    expect(s.activeSession).toBe("new");
    expect(s.sessionXP).toBe(0);
    expect(s.totalAnswered).toBe(0);
    expect(s.requeuedIds.size).toBe(0);
  });
});

describe("markAnswered", () => {
  it("increments XP and accuracy on correct answer", () => {
    useSessionStore.getState().initSession("s", q, 0);
    useSessionStore.getState().markAnswered(true, 10);
    const s = useSessionStore.getState();
    expect(s.sessionXP).toBe(10);
    expect(s.correctCount).toBe(1);
    expect(s.totalAnswered).toBe(1);
    expect(s.sessionAccuracy).toBe(1);
  });

  it("adds zero to correctCount on wrong answer", () => {
    useSessionStore.getState().initSession("s", q, 0);
    useSessionStore.getState().markAnswered(false, 0);
    const s = useSessionStore.getState();
    expect(s.correctCount).toBe(0);
    expect(s.totalAnswered).toBe(1);
    expect(s.sessionAccuracy).toBe(0);
  });

  it("accuracy reflects mixed results (1 correct, 1 wrong = 0.5)", () => {
    useSessionStore.getState().initSession("s", q, 0);
    useSessionStore.getState().markAnswered(true, 10);
    useSessionStore.getState().markAnswered(false, 0);
    expect(useSessionStore.getState().sessionAccuracy).toBe(0.5);
  });

  it("accumulates XP across multiple answers", () => {
    useSessionStore.getState().initSession("s", q, 20);
    useSessionStore.getState().markAnswered(true, 10);
    useSessionStore.getState().markAnswered(true, 25);
    expect(useSessionStore.getState().sessionXP).toBe(55);
  });
});

describe("requeueCurrent", () => {
  it("moves question at index 0 to position 3", () => {
    useSessionStore.getState().initSession("s", q, 0);
    useSessionStore.getState().requeueCurrent();
    const { queue } = useSessionStore.getState();
    expect(queue[0]).toEqual(q[1]);
    expect(queue[3]).toEqual(q[0]);
  });

  it("does not change currentIndex", () => {
    useSessionStore.getState().initSession("s", q, 0);
    useSessionStore.getState().requeueCurrent();
    expect(useSessionStore.getState().currentIndex).toBe(0);
  });

  it("clamps requeue position when +3 exceeds queue length", () => {
    useSessionStore.getState().initSession("s", q.slice(0, 3), 0);
    useSessionStore.getState().advance();
    useSessionStore.getState().advance(); // currentIndex = 2
    useSessionStore.getState().requeueCurrent();
    const { queue } = useSessionStore.getState();
    expect(queue[queue.length - 1]).toEqual(q[2]);
  });

  it("is idempotent: second call on same question is a no-op", () => {
    useSessionStore.getState().initSession("s", q, 0);
    useSessionStore.getState().requeueCurrent();
    const lenAfterFirst = useSessionStore.getState().queue.length;
    useSessionStore.getState().requeueCurrent();
    expect(useSessionStore.getState().queue.length).toBe(lenAfterFirst);
    expect(useSessionStore.getState().requeuedIds.has("a")).toBe(true);
  });

  it("tracks requeued ids to prevent double-queue", () => {
    useSessionStore.getState().initSession("s", q, 0);
    useSessionStore.getState().requeueCurrent();
    expect(useSessionStore.getState().requeuedIds.has("a")).toBe(true);
    expect(useSessionStore.getState().requeuedIds.has("b")).toBe(false);
  });
});

describe("advance", () => {
  it("moves to next question", () => {
    useSessionStore.getState().initSession("s", q, 0);
    useSessionStore.getState().advance();
    const s = useSessionStore.getState();
    expect(s.currentIndex).toBe(1);
    expect(s.currentQuestion).toEqual(q[1]);
  });

  it("sets currentQuestion to null past end of queue", () => {
    useSessionStore.getState().initSession("s", [makeQ("x")], 0);
    useSessionStore.getState().advance();
    expect(useSessionStore.getState().currentQuestion).toBeNull();
  });

  it("advances through all questions in order", () => {
    useSessionStore.getState().initSession("s", q, 0);
    for (let i = 0; i < q.length; i++) {
      expect(useSessionStore.getState().currentQuestion).toEqual(q[i]);
      useSessionStore.getState().advance();
    }
    expect(useSessionStore.getState().currentQuestion).toBeNull();
  });
});

describe("reset", () => {
  it("clears all session state", () => {
    useSessionStore.getState().initSession("s", q, 100);
    useSessionStore.getState().markAnswered(true, 10);
    useSessionStore.getState().reset();
    const s = useSessionStore.getState();
    expect(s.activeSession).toBeNull();
    expect(s.currentQuestion).toBeNull();
    expect(s.sessionXP).toBe(0);
    expect(s.sessionAccuracy).toBe(0);
    expect(s.queue).toHaveLength(0);
    expect(s.currentIndex).toBe(0);
    expect(s.correctCount).toBe(0);
    expect(s.totalAnswered).toBe(0);
    expect(s.requeuedIds.size).toBe(0);
  });
});
