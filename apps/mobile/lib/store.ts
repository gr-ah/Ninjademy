import type { Session } from "@supabase/supabase-js";
import { create } from "zustand";
import type { User } from "@ninjademy/types";

interface AuthState {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  setSession: (session: Session | null) => void;
  updateUserRole: (role: User["role"]) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  user: null,
  isLoading: true,
  setSession: (session) =>
    set({
      session,
      isLoading: false,
      user: session
        ? {
            id: session.user.id,
            email: session.user.email ?? "",
            name: (session.user.user_metadata?.["full_name"] as string) ?? "",
            role: "student",
            createdAt: session.user.created_at,
          }
        : null,
    }),
  updateUserRole: (role) =>
    set((state) => ({
      user: state.user ? { ...state.user, role } : null,
    })),
}));
