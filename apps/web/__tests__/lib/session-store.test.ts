import { describe, it, expect, beforeEach } from "vitest";
import { useSessionStore } from "@/lib/store/session-store";
import type { ClientQuestion } from "@/lib/questions";

function makeQ(id: string): ClientQuestion {
  return { id, type: "multiple-choice", prompt: `Q ${id}`, options: ["A", "B"] };
}

const q = [makeQ("a"), makeQ("b"), makeQ("c"), makeQ("d"), makeQ("e")];

beforeEach(() => {
  useSessionStore.getState().reset();
});

describe("initSession", () => {
  it("sets queue, currentQuestion, and sessionXP", () => {
    useSessionStore.getState().initSession("sess-1", q, 50);
    const s = useSessionStore.getState();
    expect(s.activeSession).toBe("sess-1");
    expect(s.queue).toEqual(q);
    expect(s.currentQuestion).toEqual(q[0]);
    expect(s.sessionXP).toBe(50);
  });
});

describe("markAnswered", () => {
  it("updates XP and accuracy", () => {
    useSessionStore.getState().initSession("s", q, 0);
    useSessionStore.getState().markAnswered(true, 10);
    const s = useSessionStore.getState();
    expect(s.sessionXP).toBe(10);
    expect(s.sessionAccuracy).toBe(1);
    expect(s.correctCount).toBe(1);
    expect(s.totalAnswered).toBe(1);
  });

  it("accuracy reflects mixed results", () => {
    useSessionStore.getState().initSession("s", q, 0);
    useSessionStore.getState().markAnswered(true, 10);
    useSessionStore.getState().markAnswered(false, 0);
    expect(useSessionStore.getState().sessionAccuracy).toBe(0.5);
  });
});

describe("requeueCurrent", () => {
  it("moves question at index 0 to index 3", () => {
    useSessionStore.getState().initSession("s", q, 0);
    useSessionStore.getState().requeueCurrent();
    const { queue } = useSessionStore.getState();
    expect(queue[3]).toEqual(q[0]);
    expect(queue[0]).toEqual(q[1]);
  });

  it("moves question at last index to end when +3 exceeds length", () => {
    useSessionStore.getState().initSession("s", q.slice(0, 3), 0);
    // advance to index 2
    useSessionStore.getState().advance();
    useSessionStore.getState().advance();
    useSessionStore.getState().requeueCurrent();
    const { queue } = useSessionStore.getState();
    // original q[2] should be at the end (index 2 in 3-item queue)
    expect(queue[queue.length - 1]).toEqual(q[2]);
  });

  it("does not change currentIndex", () => {
    useSessionStore.getState().initSession("s", q, 0);
    useSessionStore.getState().requeueCurrent();
    expect(useSessionStore.getState().currentIndex).toBe(0);
  });

  it("does not re-queue a question that was already re-queued", () => {
    useSessionStore.getState().initSession("s", q, 0);
    useSessionStore.getState().requeueCurrent(); // first re-queue of q[0]
    const lenAfterFirst = useSessionStore.getState().queue.length;
    useSessionStore.getState().requeueCurrent(); // second call — should be a no-op
    expect(useSessionStore.getState().queue.length).toBe(lenAfterFirst);
  });
});

describe("advance", () => {
  it("increments currentIndex and updates currentQuestion", () => {
    useSessionStore.getState().initSession("s", q, 0);
    useSessionStore.getState().advance();
    expect(useSessionStore.getState().currentIndex).toBe(1);
    expect(useSessionStore.getState().currentQuestion).toEqual(q[1]);
  });
});
