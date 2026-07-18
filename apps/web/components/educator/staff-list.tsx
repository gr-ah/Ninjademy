"use client";

import { useTransition, useState } from "react";
import { removeStaffMember, revokeStaffInvite } from "@/app/(app)/educator/actions";
import { STAFF_ROLE_LABELS } from "@/lib/staff-roles";
import type { SchoolStaffMember, SchoolStaffRole } from "@ninjademy/types";

interface PendingInvite {
  id: string;
  email: string;
  staffRole: SchoolStaffRole;
}

interface Props {
  staff: SchoolStaffMember[];
  pendingInvites: PendingInvite[];
  currentUserId: string;
  isOwner: boolean;
}

export function StaffList({ staff, pendingInvites, currentUserId, isOwner }: Props) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleRemove(userId: string) {
    setError(null);
    startTransition(async () => {
      const { error } = await removeStaffMember(userId);
      if (error) setError(error);
    });
  }

  function handleRevoke(inviteId: string) {
    setError(null);
    startTransition(async () => {
      const { error } = await revokeStaffInvite(inviteId);
      if (error) setError(error);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <p className="text-xs text-error">{error}</p>}
      <div className="flex flex-col gap-2">
        {staff.map((member) => (
          <div
            key={member.userId}
            className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-kid-surface-raised"
          >
            <div>
              <p className="text-sm text-kid-text">
                {member.name} {member.userId === currentUserId && <span className="text-kid-text-tertiary">(you)</span>}
              </p>
              <p className="text-xs text-kid-text-tertiary">
                {member.email} · {STAFF_ROLE_LABELS[member.staffRole]}
              </p>
            </div>
            {isOwner && member.userId !== currentUserId && (
              <button
                type="button"
                onClick={() => handleRemove(member.userId)}
                disabled={isPending}
                className="px-3 py-1.5 rounded-full text-xs font-semibold text-error bg-error/14 hover:bg-error/20 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              >
                Remove
              </button>
            )}
          </div>
        ))}
      </div>
      {pendingInvites.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-xs uppercase tracking-wide text-kid-text-tertiary">Pending invites</h3>
          {pendingInvites.map((invite) => (
            <div
              key={invite.id}
              className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-kid-surface-sunken"
            >
              <p className="text-sm text-kid-text-tertiary">
                {invite.email} · {STAFF_ROLE_LABELS[invite.staffRole]}
              </p>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => handleRevoke(invite.id)}
                  disabled={isPending}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold text-error bg-error/14 hover:bg-error/20 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                >
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
