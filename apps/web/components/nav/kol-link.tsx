"use client";

import { useRouter } from "next/navigation";
import { useSessionStore } from "@/lib/store/session-store";

export function KolLink() {
  const router = useRouter();
  const activeSession = useSessionStore((s) => s.activeSession);
  const reset = useSessionStore((s) => s.reset);

  const handleClick = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (activeSession) {
      await fetch(`/api/sessions/${activeSession}/end`, { method: "POST" });
      reset();
    }
    router.push("/dashboard");
  };

  return (
    <a
      href="/dashboard"
      onClick={handleClick}
      className="text-sm font-semibold text-brand-400 hover:text-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-sm"
    >
      KOL
    </a>
  );
}
