import { supabase } from "./supabase";
import type { Subject, ApiResponse } from "@ninjademy/types";
import type { ClientQuestion } from "./session-store";

const API_URL = process.env["EXPO_PUBLIC_API_URL"] ?? "http://localhost:3000";

export class NetworkError extends Error {
  constructor() {
    super("You're offline. Check your connection and try again.");
    this.name = "NetworkError";
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function getAuthHeader(): Promise<string> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Not authenticated");
  return `Bearer ${session.access_token}`;
}

export async function apiFetch<T>(path: string, init: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, init);
  } catch {
    // RN rejects fetch outright when offline or the server is unreachable.
    throw new NetworkError();
  }
  let json: ApiResponse<T>;
  try {
    json = await res.json();
  } catch {
    throw new ApiError("Invalid server response", res.status);
  }
  if (json.error || json.data === null || json.data === undefined) {
    throw new ApiError(json.error ?? "Request failed", res.status);
  }
  return json.data;
}

export interface SessionData {
  sessionId: string;
  questions: ClientQuestion[];
  currentLevel: number;
  currentXp: number;
  firstAttemptsAnswered: number;
  hintsDisabled: boolean;
}

export interface AnswerResult {
  correct: boolean;
  explanation: string | null;
  xpEarned: number;
  newXp: number;
  newLevel: number;
  leveledUp: boolean;
  firstAttemptsAnswered: number;
  levelComplete: boolean;
}

export async function createSession(subject: Subject): Promise<SessionData> {
  const authorization = await getAuthHeader();
  return apiFetch<SessionData>("/api/sessions", {
    method: "POST",
    headers: { "Content-Type": "application/json", authorization },
    body: JSON.stringify({ subject }),
  });
}

export type PowerUp = "double_xp" | "skip_wrong";

export async function submitAnswer(
  sessionId: string,
  questionId: string,
  answer: string,
  powerUp?: PowerUp
): Promise<AnswerResult> {
  const authorization = await getAuthHeader();
  return apiFetch<AnswerResult>(`/api/sessions/${sessionId}/answer`, {
    method: "POST",
    headers: { "Content-Type": "application/json", authorization },
    body: JSON.stringify({ questionId, answer, ...(powerUp ? { powerUp } : {}) }),
  });
}

export async function getHint(sessionId: string, questionId: string): Promise<string> {
  const authorization = await getAuthHeader();
  const result = await apiFetch<{ hint: string }>(`/api/sessions/${sessionId}/hint`, {
    method: "POST",
    headers: { "Content-Type": "application/json", authorization },
    body: JSON.stringify({ questionId }),
  });
  return result.hint;
}

// "Skip one wrong answer" power-up — the server never reveals which option is
// correct, only one that's wrong (and only on a real boss question).
export async function getEliminateOption(sessionId: string, questionId: string): Promise<string | null> {
  const authorization = await getAuthHeader();
  const result = await apiFetch<{ eliminateOption: string | null }>(`/api/sessions/${sessionId}/hint`, {
    method: "POST",
    headers: { "Content-Type": "application/json", authorization },
    body: JSON.stringify({ questionId, type: "eliminate" }),
  });
  return result.eliminateOption;
}

export interface ResetSubjectLevelResult {
  level: number;
  xp: number;
}

export async function resetSubjectLevel(
  subject: Subject,
  targetLevel: number
): Promise<ResetSubjectLevelResult> {
  const authorization = await getAuthHeader();
  return apiFetch<ResetSubjectLevelResult>(`/api/subject-levels/${subject}/reset`, {
    method: "POST",
    headers: { "Content-Type": "application/json", authorization },
    body: JSON.stringify({ targetLevel }),
  });
}

export async function endSession(sessionId: string): Promise<void> {
  // Best-effort: the server's idle cron closes abandoned sessions.
  try {
    const authorization = await getAuthHeader();
    await fetch(`${API_URL}/api/sessions/${sessionId}/end`, {
      method: "POST",
      headers: { authorization },
    });
  } catch {}
}
