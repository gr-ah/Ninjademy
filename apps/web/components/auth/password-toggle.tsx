"use client";

import { useState } from "react";
import { PasswordSignIn } from "./password-sign-in";

export function PasswordToggle() {
  const [show, setShow] = useState(false);

  if (!show) {
    return (
      <button
        onClick={() => setShow(true)}
        className="text-xs text-neutral-500 hover:text-neutral-300 text-left transition-colors"
      >
        Use password instead
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-neutral-500 font-medium">Sign in with password</p>
      <PasswordSignIn />
    </div>
  );
}
