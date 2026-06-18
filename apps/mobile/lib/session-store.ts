import { create } from "zustand";
import type { QuestionType } from "@ninjademy/types";

export type ClientQuestion = {
  id: string;
  type: QuestionType;
  prompt: string;
  options: string[] | null;
};

interface SessionState {
  activeSession: string | null;
  currentQuestion: ClientQuestion | null;
  sessionXP: number;
  sessionAccuracy: number;

  queue: ClientQuestion[];
  currentIndex: number;
  correctCount: number;
  totalAnswered: number;
  queuedCount: number;
  requeuedIds: Set<string>;

  initSession: (sessionId: string, questions: ClientQuestion[], initialXp: number) => void;
  markAnswered: (correct: boolean, xpEarned: number) => void;
  markQueued: () => void;
  requeueCurrent: () => void;
  advance: () => void;
  reset: () => void;
}

export const useSessionStore = create<SessionState>((set) => ({
  activeSession: null,
  currentQuestion: null,
  sessionXP: 0,
  sessionAccuracy: 0,
  queue: [],
  currentIndex: 0,
  correctCount: 0,
  totalAnswered: 0,
  queuedCount: 0,
  requeuedIds: new Set(),

  initSession: (sessionId, questions, initialXp) =>
    set({
      activeSession: sessionId,
      queue: questions,
      currentIndex: 0,
      currentQuestion: questions[0] ?? null,
      sessionXP: initialXp,
      sessionAccuracy: 0,
      correctCount: 0,
      totalAnswered: 0,
      queuedCount: 0,
      requeuedIds: new Set(),
    }),

  markAnswered: (correct, xpEarned) =>
    set((state) => {
      const totalAnswered = state.totalAnswered + 1;
      const correctCount = state.correctCount + (correct ? 1 : 0);
      return {
        totalAnswered,
        correctCount,
        sessionXP: state.sessionXP + xpEarned,
        sessionAccuracy: correctCount / totalAnswered,
      };
    }),

  // Offline submission — correctness unknown, so accuracy stats are untouched.
  markQueued: () => set((state) => ({ queuedCount: state.queuedCount + 1 })),

  requeueCurrent: () =>
    set((state) => {
      const q = state.queue[state.currentIndex];
      if (!q || state.requeuedIds.has(q.id)) return state;
      const next = [...state.queue];
      next.splice(state.currentIndex, 1);
      next.splice(Math.min(state.currentIndex + 3, next.length), 0, q);
      return { queue: next, requeuedIds: new Set([...state.requeuedIds, q.id]) };
    }),

  advance: () =>
    set((state) => {
      const nextIndex = state.currentIndex + 1;
      return {
        currentIndex: nextIndex,
        currentQuestion: state.queue[nextIndex] ?? null,
      };
    }),

  reset: () =>
    set({
      activeSession: null,
      currentQuestion: null,
      sessionXP: 0,
      sessionAccuracy: 0,
      queue: [],
      currentIndex: 0,
      correctCount: 0,
      totalAnswered: 0,
      queuedCount: 0,
      requeuedIds: new Set(),
    }),
}));
