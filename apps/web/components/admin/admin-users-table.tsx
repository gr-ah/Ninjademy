"use client";

import { useTransition, useRef, useState } from "react";
import type { AdminUserRow } from "@ninjademy/types";
import { setUserPaused, setUserRole, deleteUser } from "@/app/(app)/admin/actions";

interface Props {
  users: AdminUserRow[];
  currentUserId: string;
}

const ASSIGNABLE_ROLES: AdminUserRow["role"][] = ["student", "parent", "admin"];

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function UserRow({ user, isSelf }: { user: AdminUserRow; isSelf: boolean }) {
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

  return (
    <>
      <tr className="border-b border-[color:var(--kid-border)]">
        <td className="py-2 text-kid-text-secondary">{user.email}</td>
        <td className="py-2 text-kid-text-tertiary">{user.name ?? user.username ?? "—"}</td>
        <td className="py-2">
          <select
            value={user.role}
            onChange={(e) => changeRole(e.target.value)}
            disabled={rolePending || isSelf}
            className="capitalize bg-kid-surface-sunken text-kid-text-tertiary text-xs rounded-full px-2.5 py-1 border-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
          >
            {ASSIGNABLE_ROLES.map((role) => (
              <option key={role} value={role} className="capitalize">
                {role}
              </option>
            ))}
          </select>
        </td>
        <td className="py-2">
          <button
            onClick={togglePause}
            disabled={pausePending || isSelf}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 ${
              user.paused
                ? "bg-error/14 text-error hover:bg-error/20"
                : "bg-brand-400/14 text-brand-400 hover:bg-brand-400/20"
            }`}
          >
            {pausePending ? "…" : user.paused ? "Paused" : "Active"}
          </button>
        </td>
        <td className="py-2 text-kid-text-tertiary">{formatDate(user.createdAt)}</td>
        <td className="py-2 text-right">
          <button
            onClick={() => dialogRef.current?.showModal()}
            disabled={deletePending || isSelf}
            className="px-3 py-1.5 rounded-full text-xs font-semibold text-error bg-error/14 hover:bg-error/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
          >
            {deletePending ? "…" : "Delete"}
          </button>
        </td>
      </tr>
      {error && (
        <tr>
          <td colSpan={6} className="pb-2 text-xs text-error">
            {error}
          </td>
        </tr>
      )}

      <dialog
        ref={dialogRef}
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
            onClick={() => dialogRef.current?.close()}
            className="px-3 py-1.5 rounded-full bg-kid-surface-sunken text-xs text-kid-text-tertiary hover:text-kid-text transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Cancel
          </button>
          <button
            onClick={confirmDelete}
            className="px-3 py-1.5 rounded-full bg-error text-white text-xs font-medium hover:bg-error/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Delete
          </button>
        </div>
      </dialog>
    </>
  );
}

export function AdminUsersTable({ users, currentUserId }: Props) {
  if (!users.length) {
    return <p className="text-sm text-kid-text-tertiary">No users yet.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-kid-text-tertiary border-b border-[color:var(--kid-border)]">
            <th className="text-left pb-2 font-normal">Email</th>
            <th className="text-left pb-2 font-normal">Name</th>
            <th className="text-left pb-2 font-normal">Role</th>
            <th className="text-left pb-2 font-normal">Status</th>
            <th className="text-left pb-2 font-normal">Joined</th>
            <th className="text-right pb-2 font-normal">Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <UserRow key={user.id} user={user} isSelf={user.id === currentUserId} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
