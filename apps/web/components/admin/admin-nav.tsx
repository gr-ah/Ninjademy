"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin", label: "Users" },
  { href: "/admin/schools", label: "Schools" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/certificates", label: "Certificates" },
] as const;

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav
      className="flex gap-6 mb-8 text-sm pb-3"
      style={{ borderBottom: "1px solid var(--kid-border-strong)" }}
    >
      {TABS.map((tab) => {
        const isActive = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className={`pb-3 -mb-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-sm ${
              isActive
                ? "text-kid-text font-semibold border-b-2 border-brand-400"
                : "text-kid-text-tertiary hover:text-kid-text border-b-2 border-transparent"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
