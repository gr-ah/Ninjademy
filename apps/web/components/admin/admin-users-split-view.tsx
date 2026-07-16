"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import type { AdminUserRow } from "@ninjademy/types";
import { setUserPaused, setUserRole, deleteUser } from "@/app/(app)/admin/actions";
import { groupIntoFamilies, filterFamilies, ENTITLEMENT_LABELS, type FamilyGroup } from "@/lib/admin-families";
import { getBeltForLevel, getLevelWithinBelt } from "@/lib/belts";

interface Props {
  users: AdminUserRow[];
  currentUserId: string;
}

const ASSIGNABLE_ROLES: AdminUserRow["role"][] = ["student", "parent", "admin", "educator"];

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function subscriptionBadgeClass(status: AdminUserRow["entitlementStatus"]): string {
  switch (status) {
    case "active":
    case "trialing":
      return "bg-brand-400/14 text-brand-400";
    case "past_due":
      return "bg-accent/18 text-accent-bright";
    case "canceled":
      return "bg-error/14 text-error";
    default:
      return "bg-kid-surface-sunken text-kid-text-tertiary";
  }
}

function subscriptionDotClass(status: AdminUserRow["entitlementStatus"]): string {
  switch (status) {
    case "active":
    case "trialing":
      return "bg-brand-500";
    case "past_due":
      return "bg-accent";
    case "canceled":
      return "bg-error";
    default:
      return "bg-kid-text-tertiary";
  }
}

function SubscriptionBadge({ user }: { user: AdminUserRow }) {
  return (
    <span
      className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${subscriptionBadgeClass(user.entitlementStatus)}`}
    >
      {ENTITLEMENT_LABELS[user.entitlementStatus]}
    </span>
  );
}

// Same account-management actions the old flat table exposed per row (role
// change, pause/resume, delete) — shared here so both the selected root and
// each child row get identical behavior.
function useAccountControls(user: AdminUserRow) {
  const [pausePending, startPauseTransition] = useTransition();
  const [rolePending, startRoleTransition] = useTransition();
  const [deletePending, startDeleteTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const togglePause = () => {
    setError(null);
    startPauseTransition(async () => {
      const { error } = await setUserPaused(user.id, !user.paused);
      if (error) setError(error);
    });
  };

  const changeRole = (role: string) => {
    setError(null);
    startRoleTransition(async () => {
      const { error } = await setUserRole(user.id, role);
      if (error) setError(error);
    });
  };

  const confirmDelete = () => {
    dialogRef.current?.close();
    setError(null);
    startDeleteTransition(async () => {
      const { error } = await deleteUser(user.id);
      if (error) setError(error);
    });
  };

  return { pausePending, rolePending, deletePending, error, dialogRef, togglePause, changeRole, confirmDelete };
}

function AccountControls({ user, isSelf }: { user: AdminUserRow; isSelf: boolean }) {
  const c = useAccountControls(user);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        value={user.role}
        onChange={(e) => c.changeRole(e.target.value)}
        disabled={c.rolePending || isSelf}
        className="capitalize bg-kid-surface-sunken text-kid-text-tertiary text-xs rounded-full px-2.5 py-1 border-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
      >
        {ASSIGNABLE_ROLES.map((role) => (
          <option key={role} value={role} className="capitalize">
            {role}
          </option>
        ))}
      </select>
      <button
        onClick={c.togglePause}
        disabled={c.pausePending || isSelf}
        className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 ${
          user.paused
            ? "bg-error/14 text-error hover:bg-error/20"
            : "bg-brand-400/14 text-brand-400 hover:bg-brand-400/20"
        }`}
      >
        {c.pausePending ? "…" : user.paused ? "Paused" : "Active"}
      </button>
      <button
        onClick={() => c.dialogRef.current?.showModal()}
        disabled={c.deletePending || isSelf}
        className="px-3 py-1.5 rounded-full text-xs font-semibold text-error bg-error/14 hover:bg-error/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
      >
        {c.deletePending ? "…" : "Delete"}
      </button>
      {c.error && <p className="w-full text-xs text-error">{c.error}</p>}

      <dialog
        ref={c.dialogRef}
        className="rounded-2xl bg-kid-surface-raised text-kid-text p-5 max-w-xs w-full backdrop:bg-black/60"
        style={{ border: "1px solid var(--kid-border-strong)" }}
      >
        <p className="text-sm font-medium mb-1">Delete {user.email}?</p>
        <p className="text-xs text-kid-text-tertiary mb-4">
          {user.role === "parent"
            ? "This permanently deletes this account and all of its child accounts. This cannot be undone."
            : "This permanently deletes this account. This cannot be undone."}
        </p>
        <div className="flex gap-2 justify-end">
          <button
            onClick={() => c.dialogRef.current?.close()}
            className="px-3 py-1.5 rounded-full bg-kid-surface-sunken text-xs text-kid-text-tertiary hover:text-kid-text transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Cancel
          </button>
          <button
            onClick={c.confirmDelete}
            className="px-3 py-1.5 rounded-full bg-error text-white text-xs font-medium hover:bg-error/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Delete
          </button>
        </div>
      </dialog>
    </div>
  );
}

function ChildRow({ child, isSelf }: { child: AdminUserRow; isSelf: boolean }) {
  const c = useAccountControls(child);
  const belt = getBeltForLevel(child.topLevel ?? 1);
  const levelWithinBelt = getLevelWithinBelt(child.topLevel ?? 1);

  return (
    <tr className="border-b border-[color:var(--kid-border)] last:border-0">
      <td className="py-3 pr-3">
        <div className="flex items-center gap-2">
          <span className="flex-none w-2 h-2 rounded-full" style={{ background: belt.hex }} />
          <div className="min-w-0">
            <p className="text-sm text-kid-text-secondary truncate">{child.name ?? child.username ?? child.email}</p>
            <p className="text-xs text-kid-text-tertiary truncate">{child.username ?? child.email}</p>
          </div>
        </div>
      </td>
      <td className="py-3 pr-3 text-xs text-kid-text-tertiary whitespace-nowrap">
        {belt.name} · Lvl {levelWithinBelt}
      </td>
      <td className="py-3 pr-3">
        <select
          value={child.role}
          onChange={(e) => c.changeRole(e.target.value)}
          disabled={c.rolePending || isSelf}
          className="capitalize bg-kid-surface-sunken text-kid-text-tertiary text-xs rounded-full px-2.5 py-1 border-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
        >
          {ASSIGNABLE_ROLES.map((role) => (
            <option key={role} value={role} className="capitalize">
              {role}
            </option>
          ))}
        </select>
      </td>
      <td className="py-3 pr-3">
        <button
          onClick={c.togglePause}
          disabled={c.pausePending || isSelf}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 ${
            child.paused
              ? "bg-error/14 text-error hover:bg-error/20"
              : "bg-brand-400/14 text-brand-400 hover:bg-brand-400/20"
          }`}
        >
          {c.pausePending ? "…" : child.paused ? "Paused" : "Active"}
        </button>
      </td>
      <td className="py-3 text-right">
        <button
          onClick={() => c.dialogRef.current?.showModal()}
          disabled={c.deletePending || isSelf}
          className="px-3 py-1.5 rounded-full text-xs font-semibold text-error bg-error/14 hover:bg-error/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
        >
          {c.deletePending ? "…" : "Delete"}
        </button>
        {c.error && <p className="text-xs text-error mt-1">{c.error}</p>}

        <dialog
          ref={c.dialogRef}
          className="rounded-2xl bg-kid-surface-raised text-kid-text p-5 max-w-xs w-full backdrop:bg-black/60"
          style={{ border: "1px solid var(--kid-border-strong)" }}
        >
          <p className="text-sm font-medium mb-1">Delete {child.email}?</p>
          <p className="text-xs text-kid-text-tertiary mb-4">This permanently deletes this account. This cannot be undone.</p>
          <div className="flex gap-2 justify-end">
            <button
              onClick={() => c.dialogRef.current?.close()}
              className="px-3 py-1.5 rounded-full bg-kid-surface-sunken text-xs text-kid-text-tertiary hover:text-kid-text transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            >
              Cancel
            </button>
            <button
              onClick={c.confirmDelete}
              className="px-3 py-1.5 rounded-full bg-error text-white text-xs font-medium hover:bg-error/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            >
              Delete
            </button>
          </div>
        </dialog>
      </td>
    </tr>
  );
}

function FamilyListRow({
  family,
  isActive,
  onSelect,
}: {
  family: FamilyGroup;
  isActive: boolean;
  onSelect: () => void;
}) {
  const { root } = family;
  return (
    <button
      onClick={onSelect}
      aria-current={isActive}
      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
        isActive ? "bg-kid-surface-sunken" : "hover:bg-kid-surface-sunken/60"
      }`}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-kid-text truncate">{root.name ?? root.email}</span>
        <span className="block text-xs text-kid-text-tertiary truncate">{root.email}</span>
      </span>
      {root.role === "parent" && (
        <span className={`flex-none w-2 h-2 rounded-full ${subscriptionDotClass(root.entitlementStatus)}`} />
      )}
    </button>
  );
}

function FamilyDetail({ family, currentUserId }: { family: FamilyGroup; currentUserId: string }) {
  const { root, children } = family;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-base font-extrabold text-kid-text">{root.name ?? root.email}</p>
          <p className="text-xs text-kid-text-tertiary">
            {root.email} · joined {formatDate(root.createdAt)}
          </p>
        </div>
        <AccountControls user={root} isSelf={root.id === currentUserId} />
      </div>

      {root.role === "parent" && (
        <div>
          <h3 className="text-xs uppercase tracking-wide text-kid-text-tertiary mb-2">Subscription</h3>
          <div className="flex flex-wrap items-center gap-3 bg-kid-surface-sunken rounded-xl px-4 py-3">
            <SubscriptionBadge user={root} />
            {root.currentPeriodEndsAt && root.entitlementStatus !== "free" && (
              <span className="text-xs text-kid-text-tertiary">
                {root.entitlementStatus === "active" ? "Renews " : "Access ends "}
                {formatDate(root.currentPeriodEndsAt)}
                {root.paddleCustomerId && ` · Paddle customer ${root.paddleCustomerId}`}
              </span>
            )}
          </div>
        </div>
      )}

      {root.role === "parent" && (
        <div>
          <h3 className="text-xs uppercase tracking-wide text-kid-text-tertiary mb-2">Children ({children.length})</h3>
          {children.length === 0 ? (
            <p className="text-sm text-kid-text-tertiary">No children yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-kid-text-tertiary border-b border-[color:var(--kid-border)]">
                    <th className="text-left pb-2 font-normal">Student</th>
                    <th className="text-left pb-2 font-normal">Progress</th>
                    <th className="text-left pb-2 font-normal">Role</th>
                    <th className="text-left pb-2 font-normal">Status</th>
                    <th className="text-right pb-2 font-normal">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {children.map((child) => (
                    <ChildRow key={child.id} child={child} isSelf={child.id === currentUserId} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function AdminUsersSplitView({ users, currentUserId }: Props) {
  const families = useMemo(() => groupIntoFamilies(users), [users]);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(() => filterFamilies(families, query), [families, query]);
  const selected = filtered.find((f) => f.root.id === selectedId) ?? filtered[0] ?? null;

  if (!users.length) {
    return <p className="text-sm text-kid-text-tertiary">No users yet.</p>;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6">
      <div className="flex flex-col gap-2 md:border-r md:border-[color:var(--kid-border)] md:pr-5">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, email, subscription, status…"
          className="bg-kid-surface-sunken rounded-full px-3.5 py-2 text-sm text-kid-text placeholder:text-kid-text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        />
        <div className="flex flex-col gap-1 max-h-[560px] overflow-y-auto">
          {filtered.length === 0 && <p className="text-xs text-kid-text-tertiary px-2.5 py-2">No matches.</p>}
          {filtered.map((family) => (
            <FamilyListRow
              key={family.root.id}
              family={family}
              isActive={selected?.root.id === family.root.id}
              onSelect={() => setSelectedId(family.root.id)}
            />
          ))}
        </div>
      </div>

      {selected ? (
        <FamilyDetail family={selected} currentUserId={currentUserId} />
      ) : (
        <p className="text-sm text-kid-text-tertiary">No matches.</p>
      )}
    </div>
  );
}
