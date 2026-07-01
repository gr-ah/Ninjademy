// Subjects
export type Subject = "math" | "reading" | "science" | "writing" | "coding";

// Theme preference ('system' follows the OS setting)
export type ThemePreference = "system" | "light" | "dark";

// User & auth
export interface User {
  id: string;
  email: string;
  name: string;
  role: "student" | "parent" | "admin";
  theme: ThemePreference;
  // Birth month (1-12) + year only — enough to compute age, minimizes PII. Null
  // until captured at onboarding.
  birthMonth?: number | null;
  birthYear?: number | null;
  // Login username for students (null for parents/grandfathered accounts).
  username?: string | null;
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
  username?: string | null;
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
