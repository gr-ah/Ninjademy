"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  {
    href: "/educator/dashboard",
    label: "Overview",
    isActive: (p: string) =>
      p === "/educator/dashboard" || p.startsWith("/educator/classes/") || p.startsWith("/educator/students/"),
  },
  {
    href: "/educator/roster/add",
    label: "Add students",
    isActive: (p: string) => p.startsWith("/educator/roster"),
  },
  {
    href: "/educator/assignments",
    label: "Assignments",
    isActive: (p: string) => p.startsWith("/educator/assignments"),
  },
  {
    href: "/educator/staff",
    label: "Staff",
    isActive: (p: string) => p.startsWith("/educator/staff"),
  },
  {
    href: "/educator/settings",
    label: "Settings",
    isActive: (p: string) => p.startsWith("/educator/settings"),
  },
  {
    href: "/educator/help",
    label: "Help",
    isActive: (p: string) => p.startsWith("/educator/help"),
  },
] as const;

export function EducatorNav() {
  const pathname = usePathname();

  return (
    <nav
      data-tour="educator-nav"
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
