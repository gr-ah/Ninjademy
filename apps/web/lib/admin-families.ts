import type { AdminUserRow, EntitlementStatus } from "@ninjademy/types";

export interface FamilyGroup {
  root: AdminUserRow;
  children: AdminUserRow[];
}

export const ENTITLEMENT_LABELS: Record<EntitlementStatus, string> = {
  free: "Free plan",
  trialing: "Free trial",
  active: "Ninjademy Pro",
  past_due: "Payment issue — Pro access ending soon",
  canceled: "Canceled — Pro access ending soon",
};

// Default list order: Ninjademy Pro subscribers first, then trialing/at-risk/
// canceled, free (and admins/orphaned students, who are always "free") last.
const ENTITLEMENT_SORT_RANK: Record<EntitlementStatus, number> = {
  active: 0,
  trialing: 1,
  past_due: 2,
  canceled: 3,
  free: 4,
};

// Parents, admins, and any orphaned student (parent account deleted, FK set
// null) all stand alone as a "root" in the left-hand list; only parent roots
// have children underneath them.
export function groupIntoFamilies(users: AdminUserRow[]): FamilyGroup[] {
  const byParent = new Map<string, AdminUserRow[]>();
  for (const user of users) {
    if (!user.parentId) continue;
    const siblings = byParent.get(user.parentId) ?? [];
    siblings.push(user);
    byParent.set(user.parentId, siblings);
  }

  return users
    .filter((user) => !user.parentId)
    .map((root) => ({
      root,
      children: [...(byParent.get(root.id) ?? [])].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      ),
    }))
    .sort((a, b) => ENTITLEMENT_SORT_RANK[a.root.entitlementStatus] - ENTITLEMENT_SORT_RANK[b.root.entitlementStatus]);
}

function matches(user: AdminUserRow, query: string): boolean {
  return (
    user.email.toLowerCase().includes(query) ||
    (user.name ?? "").toLowerCase().includes(query) ||
    (user.username ?? "").toLowerCase().includes(query) ||
    // Both the polished label ("Ninjademy Pro") and the raw status code
    // ("past_due"/"past due") match — covers new EntitlementStatus values
    // automatically, since TS requires ENTITLEMENT_LABELS to stay exhaustive.
    ENTITLEMENT_LABELS[user.entitlementStatus].toLowerCase().includes(query) ||
    // Normalize only this comparison's query copy — usernames/emails can
    // legitimately contain underscores, so the general `query` stays untouched.
    user.entitlementStatus.replaceAll("_", " ").includes(query.replaceAll("_", " ")) ||
    (user.paused ? "paused" : "active").includes(query)
  );
}

// A family stays in the results if the root matches, or any child does —
// so searching a kid's name, subscription status, or active/paused state
// still surfaces the right parent's account.
export function filterFamilies(families: FamilyGroup[], query: string): FamilyGroup[] {
  const q = query.trim().toLowerCase();
  if (!q) return families;
  return families.filter((f) => matches(f.root, q) || f.children.some((c) => matches(c, q)));
}
