import type { SupabaseClient } from "@supabase/supabase-js";
import type { EntitlementStatus } from "@ninjademy/types";
import type { EntitlementRow } from "@/lib/entitlements";

// Without generated Supabase DB types, any is required to accept all client variants
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DBClient = SupabaseClient<any, any>;

type ChildRow = { id: string; email: string | null; name: string | null; paused: boolean | null; created_at: string };

type EntitlementDBRow = {
  parent_id: string | null;
  entitlement_status: EntitlementStatus;
  trial_ends_at: string | null;
  grace_period_ends_at: string | null;
  current_period_ends_at: string | null;
};

type ParentEntitlementRPCRow = Omit<EntitlementDBRow, "parent_id">;

function toEntitlementRow(row: ParentEntitlementRPCRow | null): EntitlementRow {
  return {
    entitlementStatus: row?.entitlement_status ?? "free",
    trialEndsAt: row?.trial_ends_at ?? null,
    gracePeriodEndsAt: row?.grace_period_ends_at ?? null,
    currentPeriodEndsAt: row?.current_period_ends_at ?? null,
  };
}

// Billing lives on the parent's row (kids have no email/card, one family
// subscription unlocks every child) — resolve through parent_id so a Paddle
// webhook flipping the parent's status unlocks the kid's session too. The
// parent hop goes through a SECURITY DEFINER RPC (see migration 038), not a
// raw select, so a child's own RLS-scoped session can't read anything on the
// parent's row beyond these four columns.
//
// TODO(educator-billing): students added by an educator have parent_id =
// null, so this falls through to their own row's entitlement_status, which
// defaults to "free" and is never otherwise set — school students get free
// access indefinitely today. Seat/volume billing for schools is explicitly
// out of scope for the educator dashboard's first pass (see
// docs/PHASE1_STATUS.md's "Educator Role" backlog entry).
export async function getEntitlement(supabase: DBClient, userId: string): Promise<EntitlementRow> {
  const { data } = await supabase
    .from("users")
    .select("parent_id, entitlement_status, trial_ends_at, grace_period_ends_at, current_period_ends_at")
    .eq("id", userId)
    .single();
  const row = data as EntitlementDBRow | null;
  if (row?.parent_id) {
    const { data: parentRow } = await supabase
      .rpc("get_parent_entitlement", { p_child_id: userId })
      .single();
    return toEntitlementRow(parentRow as ParentEntitlementRPCRow | null);
  }
  return toEntitlementRow(row);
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

export async function setChildHintsDisabled(
  supabase: DBClient,
  childId: string,
  parentId: string,
  disabled: boolean
) {
  const { error } = await supabase
    .from("users")
    .update({ hints_disabled: disabled })
    .eq("id", childId)
    .eq("parent_id", parentId);
  return { error };
}

export async function getHintsDisabled(supabase: DBClient, userId: string): Promise<boolean> {
  const { data } = await supabase
    .from("users")
    .select("hints_disabled")
    .eq("id", userId)
    .single();
  return (data as { hints_disabled: boolean | null } | null)?.hints_disabled ?? false;
}
