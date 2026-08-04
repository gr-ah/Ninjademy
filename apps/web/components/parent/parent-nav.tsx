"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  // "Overview" also covers a child's edit page — that's a drill-in from the
  // dashboard, not a separate top-level section.
  {
    href: "/parent/dashboard",
    label: "Overview",
    isActive: (pathname: string) =>
      pathname === "/parent/dashboard" ||
      (pathname.startsWith("/parent/children/") && pathname !== "/parent/children/new"),
  },
  {
    href: "/parent/children/new",
    label: "Add child",
    isActive: (pathname: string) => pathname === "/parent/children/new",
  },
  {
    href: "/parent/assignments",
    label: "Assignments",
    isActive: (pathname: string) => pathname.startsWith("/parent/assignments"),
  },
  {
    href: "/parent/settings",
    label: "Settings",
    isActive: (pathname: string) => pathname.startsWith("/parent/settings"),
  },
  {
    href: "/parent/help",
    label: "Help",
    isActive: (pathname: string) => pathname.startsWith("/parent/help"),
  },
] as const;

export function ParentNav() {
  const pathname = usePathname();

  return (
    <nav
      data-tour="parent-nav"
      className="flex gap-6 mb-8 text-sm pb-3"
      style={{ borderBottom: "1px solid var(--kid-border-strong)" }}
    >
      {TABS.map((tab) => {
        const isActive = tab.isActive(pathname);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            data-tour={tab.label === "Help" ? "help-link" : undefined}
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
