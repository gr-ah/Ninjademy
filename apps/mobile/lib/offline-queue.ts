import type { Subject } from "@ninjademy/types";
import { getJSON, setJSON, removeKey } from "./storage";
import type { ClientQuestion } from "./session-store";

const BATCH_KEY = "kol.offline.batch.v1";
const QUEUE_KEY = "kol.offline.queue.v1";
// Matches the server's 24h idle-session cron — older sessions may be closed.
const BATCH_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export interface CachedBatch {
  sessionId: string;
  subject: Subject;
  questions: ClientQuestion[];
  currentLevel: number;
  currentXp: number;
  firstAttemptsAnswered: number;
  hintsDisabled: boolean;
  cachedAt: string;
}

export interface QueuedAnswer {
  id: string;
  sessionId: string;
  questionId: string;
  answer: string;
  queuedAt: string;
}

export function saveBatch(batch: Omit<CachedBatch, "cachedAt">): void {
  setJSON(BATCH_KEY, { ...batch, cachedAt: new Date().toISOString() });
}

export function loadBatch(subject: Subject): CachedBatch | null {
  const batch = getJSON<CachedBatch>(BATCH_KEY);
  if (!batch || batch.subject !== subject) return null;
  if (Date.now() - new Date(batch.cachedAt).getTime() > BATCH_MAX_AGE_MS) return null;
  return batch;
}

export function clearBatch(): void {
  removeKey(BATCH_KEY);
}

export function getQueue(): QueuedAnswer[] {
  return getJSON<QueuedAnswer[]>(QUEUE_KEY) ?? [];
}

export function enqueue(answer: Omit<QueuedAnswer, "id" | "queuedAt">): QueuedAnswer {
  const item: QueuedAnswer = {
    ...answer,
    id: `${answer.sessionId}:${answer.questionId}`,
    queuedAt: new Date().toISOString(),
  };
  const queue = getQueue().filter((q) => q.id !== item.id);
  queue.push(item);
  setJSON(QUEUE_KEY, queue);
  return item;
}

export function removeFromQueue(id: string): void {
  setJSON(
    QUEUE_KEY,
    getQueue().filter((q) => q.id !== id)
  );
}

export function pendingCount(): number {
  return getQueue().length;
}
