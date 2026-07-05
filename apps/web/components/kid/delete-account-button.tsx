"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { deleteStudentAccount } from "@/app/(kid)/actions";
import { createClient } from "@/lib/supabase-browser";

export function DeleteAccountButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      const { error } = await deleteStudentAccount();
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
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
      {error && (
        <p style={{ fontSize: 11, color: "var(--color-error, #f87171)", textAlign: "center" }}>{error}</p>
      )}
      {!confirmDelete ? (
        <button
          onClick={() => setConfirmDelete(true)}
          style={{
            fontSize: 12,
            color: "var(--color-kid-text-tertiary)",
            background: "none",
            border: "none",
            cursor: "pointer",
            padding: "4px 8px",
          }}
        >
          Delete my account
        </button>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
          <p style={{ fontSize: 11, color: "var(--color-kid-text-secondary)", textAlign: "center" }}>
            This cannot be undone. Are you sure?
          </p>
          <div style={{ display: "flex", gap: 12 }}>
            <button
              onClick={handleDelete}
              disabled={isPending}
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: "var(--color-error, #f87171)",
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: "4px 8px",
              }}
            >
              {isPending ? "Deleting…" : "Delete permanently"}
            </button>
            <button
              onClick={() => setConfirmDelete(false)}
              style={{
                fontSize: 12,
                color: "var(--color-kid-text-tertiary)",
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: "4px 8px",
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
