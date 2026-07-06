// Subjects
export type Subject = "math" | "reading" | "science" | "writing" | "coding";

// Entitlement (paid access) — see docs/ninjademy-entitlement-model.md
export type EntitlementStatus = "free" | "trialing" | "active" | "past_due" | "canceled";

// User & auth
export interface User {
  id: string;
  email: string;
  name: string;
  role: "student" | "parent" | "admin";
  createdAt: string;
}

// Level tracking (per subject)
export interface SubjectLevel {
  userId: string;
  subject: Subject;
  level: number;
  xp: number;
  updatedAt: string;
}

// Questions / challenges
export type QuestionType = "multiple-choice" | "fill-in" | "drag-drop" | "true-false";

export interface Question {
  id: string;
  subject: Subject;
  level: number;
  type: QuestionType;
  prompt: string;
  options?: string[];
  answer: string;
  explanation?: string;
}

// Session (active game session)
export interface GameSession {
  id: string;
  userId: string;
  subject: Subject;
  startedAt: string;
  endedAt?: string;
  questions: SessionQuestion[];
}

export interface SessionQuestion {
  questionId: string;
  answer: string | null;
  correct: boolean | null;
  answeredAt: string | null;
}

// API responses
export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  total: number;
  page: number;
  pageSize: number;
}

// Parent dashboard
export interface ChildProfile {
  id: string;
  email: string;
  name: string;
  paused: boolean;
  createdAt: string;
}

export interface SessionSummary {
  id: string;
  subject: Subject;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  questionCount: number;
  correctCount: number;
  accuracy: number;
}

export interface WeeklyAccuracyPoint {
  weekStart: string;
  subject: Subject;
  accuracy: number;
}
