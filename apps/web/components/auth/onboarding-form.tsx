"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { submitOnboarding } from "@/app/onboarding/actions";
import { signOut } from "@/app/(app)/actions";
import { ConsentCaptureForm } from "@/components/auth/consent-capture-form";
import { safeRedirectPath } from "@/lib/safe-redirect";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 100 }, (_, i) => CURRENT_YEAR - i);

const inputClass =
  "px-3 py-2.5 rounded-md bg-surface border border-border-strong text-sm text-fg focus:outline-none focus:ring-2 focus:ring-brand-400 disabled:opacity-50";

type Intent = "student" | "parent" | "educator";

export function OnboardingForm({ next }: { next?: string | undefined } = {}) {
  const router = useRouter();
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [intent, setIntent] = useState<Intent>("student");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blockedMinor, setBlockedMinor] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const result = await submitOnboarding(month, year, intent);
    setLoading(false);
    if (result.ok) {
      // Explicitly picking "Educator" here always wins over whatever `next`
      // was threaded in — someone who reaches onboarding via the Parent/
      // Student tab but says "actually I'm an educator" should land on the
      // self-serve "create a school" flow regardless. Otherwise fall back to
      // `next` (already validated once by the page that passed it down; kept
      // consistent with the other branch by re-validating here too, since
      // this is a reusable client component).
      router.replace(intent === "educator" ? "/educator" : safeRedirectPath(next, "/dashboard"));
      return;
    }
    if (result.minor) {
      setBlockedMinor(true);
      return;
    }
    setError(result.error);
  };

  if (blockedMinor) {
    return <ConsentCaptureForm month={month} year={year} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <fieldset className="flex flex-col gap-2">
          <legend className="text-xs text-fg-muted mb-1">When were you born?</legend>
          <div className="flex gap-2">
            <select
              aria-label="Birth month"
              required
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              disabled={loading}
              className={`${inputClass} flex-1`}
            >
              <option value="" disabled>Month</option>
              {MONTHS.map((label, i) => (
                <option key={label} value={i + 1}>{label}</option>
              ))}
            </select>
            <select
              aria-label="Birth year"
              required
              value={year}
              onChange={(e) => setYear(e.target.value)}
              disabled={loading}
              className={`${inputClass} flex-1`}
            >
              <option value="" disabled>Year</option>
              {YEARS.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-xs text-fg-muted mb-1">I&apos;m setting up Ninjademy as a…</legend>
          <div className="flex flex-col gap-1.5" role="radiogroup" aria-label="Account type">
            <label className="flex items-center gap-2 text-sm text-fg">
              <input
                type="radio"
                name="intent"
                value="student"
                checked={intent === "student"}
                onChange={() => setIntent("student")}
                disabled={loading}
              />
              Learner — I&apos;m here to learn
            </label>
            <label className="flex items-center gap-2 text-sm text-fg">
              <input
                type="radio"
                name="intent"
                value="parent"
                checked={intent === "parent"}
                onChange={() => setIntent("parent")}
                disabled={loading}
              />
              Parent — I&apos;m setting up my kids
            </label>
            <label className="flex items-center gap-2 text-sm text-fg">
              <input
                type="radio"
                name="intent"
                value="educator"
                checked={intent === "educator"}
                onChange={() => setIntent("educator")}
                disabled={loading}
              />
              Educator — I&apos;m setting up my school
            </label>
          </div>
        </fieldset>

        {error && <p role="alert" className="text-xs text-error">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2.5 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? "Saving…" : "Continue"}
        </button>
      </form>

      <form action={signOut}>
        <button
          type="submit"
          disabled={loading}
          className="text-xs text-fg-faint hover:text-fg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Cancel and sign out
        </button>
      </form>
    </div>
  );
}
