"use client";

import { useState, useTransition } from "react";
import { createSchoolAndUpgrade } from "@/app/(app)/educator/actions";

export function EducatorRoleGateBanner() {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const { error } = await createSchoolAndUpgrade(name.trim());
      if (error) setError(error);
      // On success the server action revalidates /educator and this banner
      // is replaced by the real dashboard on next render.
    });
  }

  return (
    <div className="max-w-lg">
      <div className="rounded-md border border-brand-600 bg-brand-400/5 px-6 py-5 flex flex-col gap-4">
        <div>
          <h1 className="text-base font-semibold text-fg">Educator Dashboard</h1>
          <p className="mt-1 text-sm text-fg-muted">
            Set up your school to manage classes, bulk-add students, and brand the dashboard with your
            school&apos;s name, logo, and colors.
          </p>
        </div>
        <ul className="text-sm text-fg-muted flex flex-col gap-1 list-disc list-inside">
          <li>Create classes and manage student rosters</li>
          <li>Bulk-import students from a CSV or a pasted list</li>
          <li>Invite co-teachers to help manage your school</li>
          <li>White-label the dashboard with your school&apos;s branding</li>
        </ul>
        <form onSubmit={handleSubmit} className="flex flex-col gap-2">
          <label htmlFor="school-name" className="text-xs text-fg-muted">
            School name
          </label>
          <input
            id="school-name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={isPending}
            placeholder="Lincoln Elementary"
            className="px-4 py-2.5 rounded-md bg-surface border border-border-strong text-sm text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
          />
          {error && <p className="text-xs text-error">{error}</p>}
          <button
            type="submit"
            disabled={isPending}
            className="self-start px-4 py-2 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
          >
            {isPending ? "Creating…" : "Create school"}
          </button>
        </form>
        <p className="text-xs text-fg-faint">
          New schools are reviewed by our team before students can sign in — you can create classes and add
          students right away while that&apos;s pending.
        </p>
        <p className="text-xs text-fg-faint">
          Invited to co-teach at an existing school? Check your email for an invite link instead.
        </p>
      </div>
    </div>
  );
}
