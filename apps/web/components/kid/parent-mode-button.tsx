"use client";

import { useState } from "react";
import { PasscodeGate } from "@/components/parent/passcode-gate";
import { exitChildView } from "@/app/(kid)/actions";

export function ParentModeButton() {
  const [showGate, setShowGate] = useState(false);

  async function handleVerify(pin: string) {
    return exitChildView(pin);
  }

  function handleSuccess() {
    // Full nav (not router.push) so the parent dashboard re-reads the child's
    // levels instead of serving a stale Router Cache payload after a level-up.
    window.location.assign("/parent/dashboard");
  }

  return (
    <>
      <button
        onClick={() => setShowGate(true)}
        style={{
          fontSize: 12,
          color: "var(--color-kid-text-tertiary)",
          background: "none",
          border: "none",
          cursor: "pointer",
          padding: "4px 8px",
        }}
      >
        Parent mode
      </button>

      {showGate && (
        <PasscodeGate
          onVerify={handleVerify}
          onSuccess={handleSuccess}
          onCancel={() => setShowGate(false)}
          title="Parent mode"
          description="Enter your 4-digit passcode to return to the parent dashboard."
        />
      )}
    </>
  );
}
