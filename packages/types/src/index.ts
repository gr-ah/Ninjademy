// Subjects
export type Subject = "math" | "reading" | "science" | "writing" | "coding";

// Entitlement (paid access) — see docs/ninjademy-entitlement-model.md
export type EntitlementStatus = "free" | "trialing" | "active" | "past_due" | "canceled";

// Theme preference
export type ThemePreference = "light" | "dark";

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
  leaderboardOptOut: boolean;
  hintsDisabled: boolean;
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

// Admin user management
export interface AdminUserRow {
  id: string;
  email: string;
  name: string | null;
  username?: string | null;
  role: "student" | "parent" | "admin";
  paused: boolean;
  parentId: string | null;
  createdAt: string;
  // Billing lives on the parent's row (see lib/queries/users.ts) — meaningless
  // for student/admin rows, always "free"/null there.
  entitlementStatus: EntitlementStatus;
  currentPeriodEndsAt: string | null;
  paddleCustomerId: string | null;
  // Highest subject_levels.level across all 5 subjects — null for parent/admin rows.
  topLevel: number | null;
}

export interface SubjectLevelReset {
  id: string;
  subject: Subject;
  previousLevel: number;
  targetLevel: number;
  resetAt: string;
}

export interface DailyAccuracyPoint {
  dayStart: string;
  subject: Subject;
  accuracy: number;
}

export interface WeeklyAccuracyPoint {
  weekStart: string;
  subject: Subject;
  accuracy: number;
}

// Leaderboard & Hall of Fame
export type LeaderboardPeriod = "week" | "month" | "all";

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  displayName: string;
  xp: number;
}

export interface MyLeaderboardRank {
  rank: number | null; // null when the user has 0 XP or is opted out / unranked
  xp: number;
}

export interface HallOfFameEntry {
  userId: string;
  displayName: string;
  achievedAt: string;
  isFirst: boolean;
}
