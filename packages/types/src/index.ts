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
  role: "student" | "parent" | "admin" | "educator";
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
  role: "student" | "parent" | "admin" | "educator";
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

// Educator dashboard — schools, classes, roster
export type SchoolStaffRole = "owner" | "teacher";

export interface School {
  id: string;
  name: string;
  logoUrl: string | null;
  accentColor: string | null;
  address: string | null;
  // Kept separate from `address` so it stays a clean, filterable value —
  // used for tax logic, not just display.
  country: string | null;
  // Nullable: audit reference only, set null if the creating account is
  // later deleted — the school and its other staff outlive it.
  createdBy: string | null;
  createdAt: string;
  // Admin-only kill switch — non-null blocks staff/student sign-in access.
  disabledAt: string | null;
  // Admin approval gate — null blocks rostered students' sign-in/play
  // access (staff are unaffected) until an admin approves. No
  // grandfathering: every school, new or existing, starts null.
  approvedAt: string | null;
}

export interface SchoolStaffMember {
  schoolId: string;
  userId: string;
  name: string;
  email: string;
  staffRole: SchoolStaffRole;
  createdAt: string;
}

export interface SchoolClass {
  id: string;
  schoolId: string;
  name: string;
  floor: string | null;
  building: string | null;
  grade: string | null;
  division: string | null;
  studentCount: number;
  // Opt-in local leaderboard scoped to this class, off by default.
  leaderboardEnabled: boolean;
  createdAt: string;
}

// A student rostered in a class — subject access is never scoped by class;
// every student gets all five subjects, same as students under a parent.
export interface StudentRosterRow {
  id: string;
  name: string;
  username: string | null;
  classId: string;
  paused: boolean;
  leaderboardOptOut: boolean;
  hintsDisabled: boolean;
  createdAt: string;
}

// Bulk import result — one row per attempted CSV/paste line, regardless of
// success or failure, so the UI can render a 1:1 results table.
export interface BulkImportResultRow {
  rowIndex: number;
  name: string;
  status: "success" | "error";
  error?: string;
  studentId?: string;
  username?: string;
  temporaryPassword?: string;
}

// Assignments — AI-generated question sets an educator/parent reviews and
// approves for one or more students. One assignment is one shared question
// set; it can target many students at once (a class, hand-picked students,
// one child, or all of a parent's children), each tracked independently.
export type AssignmentStatus = "draft" | "approved" | "archived";

export type AssignmentTargetType = "student" | "students" | "class" | "child" | "allChildren";

export type AssignmentTargetInput =
  | { type: "student"; studentId: string }
  | { type: "students"; studentIds: string[] }
  | { type: "class"; classId: string }
  | { type: "child"; childId: string }
  | { type: "allChildren" };

export interface Assignment {
  id: string;
  createdBy: string;
  subject: Subject;
  topic: string;
  gradeLabel: string;
  status: AssignmentStatus;
  // Null for assignments created before this was tracked — review UI falls
  // back to a count-based label ("Approve for N students") in that case.
  targetType: AssignmentTargetType | null;
  questionCount: number;
  targetCount: number;
  answeredCount: number;
  correctCount: number;
  createdAt: string;
  approvedAt: string | null;
}

export interface AssignmentTargetSummary {
  studentId: string;
  studentName: string;
  answeredCount: number;
  correctCount: number;
}

// Display-safe shape for review/progress views — never carries
// answer/explanation; those are only ever released via
// get_assignment_review_questions (creator-only) or
// get_assignment_question_detail (server-side grading only).
export interface AssignmentQuestionSummary {
  id: string;
  position: number;
  type: QuestionType;
  prompt: string;
  options: string[] | null;
}

export interface AssignmentGenerationQuota {
  used: number;
  max: number;
  weekStart: string;
}
