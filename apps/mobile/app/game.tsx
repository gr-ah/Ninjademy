import { Redirect, useLocalSearchParams } from "expo-router";
import type { Subject } from "@kol/types";
import { SUBJECTS } from "@/lib/subject-config";

// Maps kol://game?subject=math onto the (game) route group.
export default function GameDeepLink() {
  const { subject } = useLocalSearchParams<{ subject?: string }>();
  return SUBJECTS.includes(subject as Subject) ? (
    <Redirect href={{ pathname: "/(game)/[subject]", params: { subject: subject! } }} />
  ) : (
    <Redirect href="/(app)/" />
  );
}
