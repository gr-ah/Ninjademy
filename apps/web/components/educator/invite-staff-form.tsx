"use client";

import { useState, useTransition } from "react";
import { inviteStaffMember } from "@/app/(app)/educator/actions";
import { STAFF_ROLE_LABELS } from "@/lib/staff-roles";
import type { SchoolStaffRole } from "@ninjademy/types";

export function InviteStaffForm() {
  const [email, setEmail] = useState("");
  const [staffRole, setStaffRole] = useState<SchoolStaffRole>("teacher");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      const { error } = await inviteStaffMember(email.trim(), staffRole);
      if (error) setError(error);
      else {
        setSuccess(true);
        setEmail("");
      }
    });
  }

  const inputClass =
    "px-4 py-2.5 rounded-full bg-kid-surface-sunken border-none text-sm text-kid-text placeholder:text-kid-text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50";

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 max-w-sm">
      <div className="flex flex-col gap-1">
        <label htmlFor="invite-email" className="text-xs text-kid-text-tertiary">
          Email
        </label>
        <input
          id="invite-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={isPending}
          placeholder="teacher@example.com"
          className={inputClass}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="invite-role" className="text-xs text-kid-text-tertiary">
          Role
        </label>
        <select
          id="invite-role"
          value={staffRole}
          onChange={(e) => setStaffRole(e.target.value as SchoolStaffRole)}
          disabled={isPending}
          className={inputClass}
        >
          <option value="teacher">{STAFF_ROLE_LABELS.teacher}</option>
          <option value="owner">{STAFF_ROLE_LABELS.owner}</option>
        </select>
      </div>
      {error && <p className="text-xs text-error">{error}</p>}
      {success && <p className="text-xs text-brand-400">Invite sent.</p>}
      <button
        type="submit"
        disabled={isPending}
        className="self-start px-5 py-2.5 rounded-full bg-brand-400 text-neutral-950 text-sm font-bold hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
      >
        {isPending ? "Sending…" : "Send invite"}
      </button>
    </form>
  );
}
