import type { SupabaseClient } from "@supabase/supabase-js";
import type { EntitlementStatus } from "@ninjademy/types";
import type { EntitlementRow } from "@/lib/entitlements";

// Without generated Supabase DB types, any is required to accept all client variants
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DBClient = SupabaseClient<any, any>;

type ChildRow = { id: string; email: string | null; name: string | null; paused: boolean | null; created_at: string };

type EntitlementDBRow = {
  entitlement_status: EntitlementStatus;
  trial_ends_at: string | null;
  grace_period_ends_at: string | null;
  current_period_ends_at: string | null;
};

export async function getEntitlement(supabase: DBClient, userId: string): Promise<EntitlementRow> {
  const { data } = await supabase
    .from("users")
    .select("entitlement_status, trial_ends_at, grace_period_ends_at, current_period_ends_at")
    .eq("id", userId)
    .single();
  const row = data as EntitlementDBRow | null;
  return {
    entitlementStatus: row?.entitlement_status ?? "free",
    trialEndsAt: row?.trial_ends_at ?? null,
    gracePeriodEndsAt: row?.grace_period_ends_at ?? null,
    currentPeriodEndsAt: row?.current_period_ends_at ?? null,
  };
}

export async function getChildren(
  supabase: DBClient,
  parentId: string
): Promise<ChildRow[]> {
  const { data } = await supabase
    .from("users")
    .select("id, email, name, paused, created_at")
    .eq("parent_id", parentId)
    .order("created_at", { ascending: true });
  return (data ?? []) as ChildRow[];
}

export async function verifyChildOwnership(
  supabase: DBClient,
  childId: string,
  parentId: string
): Promise<boolean> {
  const { data } = await supabase
    .from("users")
    .select("id")
    .eq("id", childId)
    .eq("parent_id", parentId)
    .single();
  return !!data;
}

export async function setChildPaused(
  supabase: DBClient,
  childId: string,
  parentId: string,
  paused: boolean
) {
  const { error } = await supabase
    .from("users")
    .update({ paused })
    .eq("id", childId)
    .eq("parent_id", parentId);
  return { error };
}

export async function setChildLeaderboardOptOut(
  supabase: DBClient,
  childId: string,
  parentId: string,
  optOut: boolean
) {
  const { error } = await supabase
    .from("users")
    .update({ leaderboard_opt_out: optOut })
    .eq("id", childId)
    .eq("parent_id", parentId);
  return { error };
}
