"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase";
import { getProfile } from "@/lib/auth";
import { upgradeToParent } from "@/app/(app)/parent/actions";
import { parseBirthInput, isMinor } from "@/lib/age";

export type OnboardingResult =
  | { ok: true }
  | { ok: false; minor: true }
  | { ok: false; minor: false; error: string };

// Captures birth month/year (+ parent vs learner intent) for a self-signup.
// Under-13 is blocked here (no birth persisted, account stays gated) and routed
// to the parental-consent flow in Phase 2. 13+ has their age recorded and, if
// they're a parent, is promoted via the existing upgradeToParent path.
export async function submitOnboarding(
  month: unknown,
  year: unknown,
  intent: unknown
): Promise<OnboardingResult> {
  const profile = await getProfile();
  if (!profile) return { ok: false, minor: false, error: "Not signed in" };

  const birth = parseBirthInput(month, year);
  if (!birth) return { ok: false, minor: false, error: "Enter a valid month and year" };

  if (isMinor(birth.birthMonth, birth.birthYear)) {
    return { ok: false, minor: true };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("users")
    .update({ birth_month: birth.birthMonth, birth_year: birth.birthYear })
    .eq("id", profile.id);
  if (error) return { ok: false, minor: false, error: "Could not save. Please try again." };

  if (intent === "parent") {
    await upgradeToParent();
  }

  revalidatePath("/", "layout");
  return { ok: true };
}
