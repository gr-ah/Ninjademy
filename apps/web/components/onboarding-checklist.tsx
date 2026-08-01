"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export interface ChecklistItem {
  label: string;
  href: string;
  done: boolean;
}

interface Props {
  storageKey: string;
  title: string;
  items: ChecklistItem[];
  helpHref: string;
  helpLabel: string;
}

// Dismissal is a client-only preference (localStorage), not account state —
// won't sync across devices, which is fine for a first-run tip banner.
// Defaults to hidden until the mount effect resolves, so returning users who
// already dismissed it never see a flash of the card reappearing.
//
// Items without a server-derivable `done` state (e.g. "visit this page" steps
// with no DB row to check) are tracked the same way: once a link is clicked,
// its href is remembered in localStorage so the item shows as complete on return.
function visitedStorageKey(storageKey: string) {
  return `${storageKey}-visited`;
}

function readVisited(storageKey: string): string[] {
  try {
    const raw = localStorage.getItem(visitedStorageKey(storageKey));
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function OnboardingChecklist({ storageKey, title, items, helpHref, helpLabel }: Props) {
  const [dismissed, setDismissed] = useState(true);
  const [visited, setVisited] = useState<string[]>([]);

  useEffect(() => {
    setDismissed(localStorage.getItem(storageKey) === "1");
    setVisited(readVisited(storageKey));
  }, [storageKey]);

  if (dismissed) return null;

  function dismiss() {
    localStorage.setItem(storageKey, "1");
    setDismissed(true);
  }

  function markVisited(href: string) {
    const next = Array.from(new Set([...readVisited(storageKey), href]));
    localStorage.setItem(visitedStorageKey(storageKey), JSON.stringify(next));
    setVisited(next);
  }

  return (
    <div
      className="flex flex-col gap-3 p-5"
      style={{ background: "var(--color-kid-surface)", border: "1px solid var(--kid-border)", borderRadius: 20 }}
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-sm font-semibold text-kid-text">{title}</h2>
        <button
          onClick={dismiss}
          aria-label="Dismiss"
          className="text-kid-text-tertiary hover:text-kid-text transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 leading-none text-lg"
        >
          ×
        </button>
      </div>
      <ul className="flex flex-col gap-2">
        {items.map((item) => {
          const done = item.done || visited.includes(item.href);
          return (
            <li key={item.label} className="flex items-center gap-2 text-sm">
              <span
                aria-hidden
                className={`flex-shrink-0 w-4 h-4 rounded-full border flex items-center justify-center text-[10px] ${
                  done
                    ? "bg-brand-400 border-brand-400 text-neutral-950"
                    : "border-kid-text-tertiary text-transparent"
                }`}
              >
                ✓
              </span>
              {done ? (
                <span className="text-kid-text-tertiary">{item.label}</span>
              ) : (
                <Link
                  href={item.href}
                  onClick={() => markVisited(item.href)}
                  className="text-kid-text hover:text-brand-400 transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                >
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      <Link
        href={helpHref}
        className="text-xs text-brand-400 hover:text-brand-300 transition-colors w-fit rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
      >
        {helpLabel} →
      </Link>
    </div>
  );
}
