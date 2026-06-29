import type { Session } from "@supabase/supabase-js";
import { create } from "zustand";
import type { User } from "@ninjademy/types";

interface AuthState {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  roleResolved: boolean;
  setSession: (session: Session | null) => void;
  updateUserRole: (role: User["role"]) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  user: null,
  isLoading: true,
  roleResolved: false,
  setSession: (session) =>
    set({
      session,
      isLoading: false,
      roleResolved: false,
      user: session
        ? {
            id: session.user.id,
            email: session.user.email ?? "",
            name: (session.user.user_metadata?.["full_name"] as string) ?? "",
            role: "student",
            theme: "system",
            createdAt: session.user.created_at,
          }
        : null,
    }),
  updateUserRole: (role) =>
    set((state) => ({
      user: state.user ? { ...state.user, role } : null,
      roleResolved: true,
    })),
}));
