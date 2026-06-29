"use client";

import type { ThemePreference } from "@ninjademy/types";
import { useThemeStore } from "@/lib/theme-store";

const OPTIONS: { value: ThemePreference; label: string; icon: string }[] = [
  { value: "system", label: "System", icon: "🖥️" },
  { value: "light", label: "Light", icon: "☀️" },
  { value: "dark", label: "Dark", icon: "🌙" },
];

const VARIANTS = {
  app: {
    group: "border-border bg-surface",
    active: "bg-brand-400 text-neutral-950",
    inactive: "text-fg-muted hover:text-fg",
  },
  kid: {
    group: "bg-kid-surface",
    active: "bg-brand-400 text-neutral-950",
    inactive: "text-kid-text-tertiary hover:text-kid-text",
  },
} as const;

export function ThemeToggle({
  showLabels = false,
  variant = "app",
}: {
  showLabels?: boolean;
  variant?: keyof typeof VARIANTS;
}) {
  const preference = useThemeStore((s) => s.preference);
  const setPreference = useThemeStore((s) => s.setPreference);
  const v = VARIANTS[variant];

  return (
    <div
      role="radiogroup"
      aria-label="Color theme"
      className={`inline-flex items-center gap-0.5 rounded-full border p-0.5 ${v.group}`}
      style={variant === "kid" ? { borderColor: "var(--kid-border-strong)" } : undefined}
    >
      {OPTIONS.map(({ value, label, icon }) => {
        const active = preference === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            onClick={() => setPreference(value)}
            className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
              active ? v.active : v.inactive
            }`}
          >
            <span aria-hidden="true">{icon}</span>
            {showLabels && <span>{label}</span>}
          </button>
        );
      })}
    </div>
  );
}
