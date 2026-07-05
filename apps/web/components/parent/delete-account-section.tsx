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
      <h2 className="text-sm font-medium text-red-400">Delete account</h2>
      <p className="text-xs text-fg-faint">
        Permanently deletes your account. You must remove all children first.
      </p>
      {error && <p className="text-xs text-red-400">{error}</p>}
      {!confirmDelete ? (
        <button
          onClick={() => setConfirmDelete(true)}
          className="self-start px-4 py-2 rounded-md border border-red-400/40 text-red-400 text-sm hover:bg-red-400/10 transition-colors"
        >
          Delete my account
        </button>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-fg-muted">This cannot be undone. Are you sure?</p>
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={handleDelete}
              disabled={isPending}
              className="px-4 py-2 rounded-md bg-red-500 text-white text-sm hover:bg-red-600 transition-colors disabled:opacity-50"
            >
              {isPending ? "Deleting…" : "Delete permanently"}
            </button>
            <button
              onClick={() => setConfirmDelete(false)}
              className="px-4 py-2 rounded-md text-fg-faint text-sm hover:text-fg-muted transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
