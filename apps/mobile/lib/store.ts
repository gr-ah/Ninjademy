import type { Session } from "@supabase/supabase-js";
import { create } from "zustand";
import type { User } from "@ninjademy/types";

interface ProfileFields {
  role: User["role"];
  parentId: string | null;
  birthMonth: number | null;
  birthYear: number | null;
  username: string | null;
  // True when a student was rostered by a teacher/school admin rather than
  // self-signing up — such students never collect a birth date and already
  // have role "student" set directly, so without this they'd look identical
  // to a genuine pre-onboarding self-signup. Always false for non-students.
  isSchoolManagedStudent: boolean;
}

interface AuthState {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  roleResolved: boolean;
  // True once the profile is known and a self-signup still owes us their age.
  needsOnboarding: boolean;
  setSession: (session: Session | null) => void;
  applyProfile: (p: ProfileFields) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  user: null,
  isLoading: true,
  roleResolved: false,
  needsOnboarding: false,
  setSession: (session) =>
    set({
      session,
      isLoading: false,
      roleResolved: false,
      needsOnboarding: false,
      user: session
        ? {
            id: session.user.id,
            email: session.user.email ?? "",
            name: (session.user.user_metadata?.["full_name"] as string) ?? "",
            role: "student",
            theme: "dark",
            createdAt: session.user.created_at,
          }
        : null,
    }),
  applyProfile: ({ role, parentId, birthMonth, birthYear, username, isSchoolManagedStudent }) =>
    set((state) => ({
      user: state.user ? { ...state.user, role, birthMonth, birthYear, username } : null,
      roleResolved: true,
      needsOnboarding:
        role === "student" &&
        !parentId &&
        !isSchoolManagedStudent &&
        (birthMonth == null || birthYear == null),
    })),
}));
