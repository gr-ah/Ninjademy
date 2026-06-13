import { create } from "zustand";
import { submitAnswer, ApiError } from "./game-api";
import {
  enqueue,
  getQueue,
  pendingCount,
  removeFromQueue,
  type QueuedAnswer,
} from "./offline-queue";

interface SyncState {
  pendingCount: number;
  lastSyncedAt: number | null;
  setPending: (n: number) => void;
  markSynced: () => void;
}

export const useSyncStore = create<SyncState>((set) => ({
  pendingCount: pendingCount(),
  lastSyncedAt: null,
  setPending: (pendingCount) => set({ pendingCount }),
  markSynced: () => set({ lastSyncedAt: Date.now() }),
}));

export function queueAnswer(answer: Omit<QueuedAnswer, "id" | "queuedAt">): void {
  enqueue(answer);
  useSyncStore.getState().setPending(pendingCount());
}

let inFlight = false;

// Drains the offline queue in FIFO order. The answer endpoint is idempotent
// (answered_at replay guard), so replaying after a partial drain is safe.
export async function syncOfflineQueue(): Promise<number> {
  if (inFlight) return 0;
  inFlight = true;
  let synced = 0;
  try {
    for (const item of getQueue()) {
      try {
        await submitAnswer(item.sessionId, item.questionId, item.answer);
      } catch (err) {
        if (err instanceof ApiError) {
          // Permanent failure (e.g. session deleted) — drop so the queue
          // can't wedge on a poison pill.
          console.warn(`Dropping unsyncable answer ${item.id}: ${err.message}`);
          removeFromQueue(item.id);
          useSyncStore.getState().setPending(pendingCount());
          continue;
        }
        // Still offline or not authenticated — retry on the next trigger.
        break;
      }
      removeFromQueue(item.id);
      synced++;
      useSyncStore.getState().setPending(pendingCount());
    }
    if (synced > 0) useSyncStore.getState().markSynced();
  } finally {
    inFlight = false;
  }
  return synced;
}
