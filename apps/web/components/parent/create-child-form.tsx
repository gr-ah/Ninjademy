"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createChildAccount } from "@/app/(app)/parent/actions";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 18 }, (_, i) => CURRENT_YEAR - i);

export function CreateChildForm({
  initialName = "",
  consentToken,
}: {
  initialName?: string | undefined;
  consentToken?: string | undefined;
} = {}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [birthMonth, setBirthMonth] = useState("");
  const [birthYear, setBirthYear] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const result = await createChildAccount(
      name.trim(),
      email.trim(),
      password,
      Number(birthMonth),
      Number(birthYear),
      consentToken
    );
    setLoading(false);
    if (result.error) {
      setError(result.error);
    } else {
      setDone(true);
      router.push("/parent/dashboard");
    }
  };

  if (done) {
    return <p className="text-sm text-brand-400">Child account created. Redirecting…</p>;
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 max-w-sm">
      <div className="flex flex-col gap-1">
        <label htmlFor="child-name" className="text-xs text-fg-muted">Name</label>
        <input
          id="child-name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={loading}
          placeholder="Alex"
          className="px-3 py-2 rounded-md bg-surface border border-border-strong text-sm text-fg placeholder:text-fg-faint focus:outline-none focus:ring-2 focus:ring-brand-400 disabled:opacity-50"
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="child-email" className="text-xs text-fg-muted">Email</label>
        <input
          id="child-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={loading}
          placeholder="alex@example.com"
          className="px-3 py-2 rounded-md bg-surface border border-border-strong text-sm text-fg placeholder:text-fg-faint focus:outline-none focus:ring-2 focus:ring-brand-400 disabled:opacity-50"
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="child-password" className="text-xs text-fg-muted">Password</label>
        <input
          id="child-password"
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={loading}
          placeholder="At least 8 characters"
          className="px-3 py-2 rounded-md bg-surface border border-border-strong text-sm text-fg placeholder:text-fg-faint focus:outline-none focus:ring-2 focus:ring-brand-400 disabled:opacity-50"
        />
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-xs text-fg-muted">Date of birth</span>
        <div className="flex gap-2">
          <select
            aria-label="Birth month"
            required
            value={birthMonth}
            onChange={(e) => setBirthMonth(e.target.value)}
            disabled={loading}
            className="flex-1 px-3 py-2 rounded-md bg-surface border border-border-strong text-sm text-fg focus:outline-none focus:ring-2 focus:ring-brand-400 disabled:opacity-50"
          >
            <option value="" disabled>Month</option>
            {MONTHS.map((label, i) => (
              <option key={label} value={i + 1}>{label}</option>
            ))}
          </select>
          <select
            aria-label="Birth year"
            required
            value={birthYear}
            onChange={(e) => setBirthYear(e.target.value)}
            disabled={loading}
            className="flex-1 px-3 py-2 rounded-md bg-surface border border-border-strong text-sm text-fg focus:outline-none focus:ring-2 focus:ring-brand-400 disabled:opacity-50"
          >
            <option value="" disabled>Year</option>
            {YEARS.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>
      {error && <p className="text-xs text-error">{error}</p>}
      <button
        type="submit"
        disabled={loading}
        className="px-4 py-2.5 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? "Creating…" : "Create account"}
      </button>
    </form>
  );
}
