import { supabase } from "./supabase";
import type { Subject, ApiResponse } from "@kol/types";
import type { ClientQuestion } from "./session-store";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

async function getAuthHeader(): Promise<string> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Not authenticated");
  return `Bearer ${session.access_token}`;
}

export interface SessionData {
  sessionId: string;
  questions: ClientQuestion[];
  currentLevel: number;
  currentXp: number;
  consecutiveCorrect: number;
}

export interface AnswerResult {
  correct: boolean;
  explanation: string | null;
  xpEarned: number;
  newXp: number;
  newLevel: number;
  leveledUp: boolean;
  consecutiveCorrect: number;
}

export async function createSession(subject: Subject): Promise<SessionData> {
  const authorization = await getAuthHeader();
  const res = await fetch(`${API_URL}/api/sessions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", authorization },
    body: JSON.stringify({ subject }),
  });
  const json: ApiResponse<SessionData> = await res.json();
  if (json.error || !json.data) throw new Error(json.error ?? "Failed to create session");
  return json.data;
}

export async function submitAnswer(
  sessionId: string,
  questionId: string,
  answer: string
): Promise<AnswerResult> {
  const authorization = await getAuthHeader();
  const res = await fetch(`${API_URL}/api/sessions/${sessionId}/answer`, {
    method: "POST",
    headers: { "Content-Type": "application/json", authorization },
    body: JSON.stringify({ questionId, answer }),
  });
  const json: ApiResponse<AnswerResult> = await res.json();
  if (json.error || !json.data) throw new Error(json.error ?? "Failed to submit answer");
  return json.data;
}

export async function endSession(sessionId: string): Promise<void> {
  const authorization = await getAuthHeader();
  await fetch(`${API_URL}/api/sessions/${sessionId}/end`, {
    method: "POST",
    headers: { authorization },
  });
}
