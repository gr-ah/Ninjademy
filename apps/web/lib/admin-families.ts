import type { AdminUserRow, EntitlementStatus } from "@ninjademy/types";

export interface FamilyGroup {
  root: AdminUserRow;
  children: AdminUserRow[];
}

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
    }));
}

function matches(user: AdminUserRow, query: string): boolean {
  return (
    user.email.toLowerCase().includes(query) ||
    (user.name ?? "").toLowerCase().includes(query) ||
    (user.username ?? "").toLowerCase().includes(query)
  );
}

// A family stays in the results if the root matches, or any child does —
// so searching a kid's name still surfaces their parent's account.
export function filterFamilies(families: FamilyGroup[], query: string): FamilyGroup[] {
  const q = query.trim().toLowerCase();
  if (!q) return families;
  return families.filter((f) => matches(f.root, q) || f.children.some((c) => matches(c, q)));
}

export const ENTITLEMENT_LABELS: Record<EntitlementStatus, string> = {
  free: "Free plan",
  trialing: "Free trial",
  active: "Ninjademy Pro",
  past_due: "Payment issue — Pro access ending soon",
  canceled: "Canceled — Pro access ending soon",
};
