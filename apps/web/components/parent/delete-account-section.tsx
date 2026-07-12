"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { deleteParentAccount } from "@/app/(app)/parent/actions";
import { createClient } from "@/lib/supabase-browser";

export function DeleteAccountSection() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      const { error } = await deleteParentAccount();
      if (error) {
        setError(error);
        return;
      }
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/");
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-medium text-error">Delete account</h3>
      <p className="text-xs text-kid-text-tertiary">
        Permanently deletes your account. You must remove all children first.
      </p>
      {error && <p className="text-xs text-error">{error}</p>}
      {!confirmDelete ? (
        <button
          onClick={() => setConfirmDelete(true)}
          className="self-start px-4 py-2 rounded-full bg-error/14 text-error text-sm font-semibold hover:bg-error/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        >
          Delete my account
        </button>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-kid-text-tertiary">This cannot be undone. Are you sure?</p>
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={handleDelete}
              disabled={isPending}
              className="px-4 py-2 rounded-full bg-error text-white text-sm font-bold hover:bg-error/80 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            >
              {isPending ? "Deleting…" : "Delete permanently"}
            </button>
            <button
              onClick={() => setConfirmDelete(false)}
              className="px-4 py-2 rounded-full bg-kid-surface-sunken text-kid-text-tertiary hover:text-kid-text text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
