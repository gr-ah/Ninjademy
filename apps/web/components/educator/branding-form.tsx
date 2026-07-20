"use client";

import { useState, useTransition } from "react";
import { updateSchoolBranding } from "@/app/(app)/educator/actions";
import { LogoUpload } from "@/components/educator/logo-upload";
import { COUNTRIES } from "@/lib/countries";
import type { School } from "@ninjademy/types";

export function BrandingForm({ school }: { school: School }) {
  const [name, setName] = useState(school.name);
  const [accentColor, setAccentColor] = useState(school.accentColor ?? "");
  const [address, setAddress] = useState(school.address ?? "");
  const [country, setCountry] = useState(school.country ?? "");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      const { error } = await updateSchoolBranding(
        school.id,
        name.trim(),
        accentColor.trim() || null,
        address.trim() || null,
        country.trim() || null
      );
      if (error) setError(error);
      else setSuccess(true);
    });
  }

  const inputClass =
    "px-4 py-2.5 rounded-full bg-kid-surface-sunken border-none text-sm text-kid-text placeholder:text-kid-text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50";

  return (
    <div className="flex flex-col gap-5 max-w-sm">
      <LogoUpload schoolId={school.id} currentLogoUrl={school.logoUrl} />
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="school-name" className="text-xs text-kid-text-tertiary">
            School name
          </label>
          <input
            id="school-name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={isPending}
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="accent-color" className="text-xs text-kid-text-tertiary">
            Accent color (optional)
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Accent color picker"
              value={/^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : "#4ade80"}
              onChange={(e) => setAccentColor(e.target.value)}
              disabled={isPending}
              className="w-10 h-10 rounded-full border-none bg-transparent cursor-pointer disabled:opacity-50"
            />
            <input
              value={accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
              disabled={isPending}
              placeholder="#4ade80"
              className={`flex-1 ${inputClass}`}
            />
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="school-address" className="text-xs text-kid-text-tertiary">
            Address (optional)
          </label>
          <textarea
            id="school-address"
            rows={2}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            disabled={isPending}
            placeholder="123 Main St, Springfield"
            className={`${inputClass} rounded-2xl resize-none`}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="school-country" className="text-xs text-kid-text-tertiary">
            Country (optional)
          </label>
          <select
            id="school-country"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            disabled={isPending}
            className={inputClass}
          >
            <option value="">Select a country…</option>
            {COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        {error && <p className="text-xs text-error">{error}</p>}
        {success && <p className="text-xs text-brand-400">Branding updated.</p>}
        <button
          type="submit"
          disabled={isPending}
          className="self-start px-5 py-2.5 rounded-full bg-brand-400 text-neutral-950 text-sm font-bold hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
        >
          {isPending ? "Saving…" : "Save branding"}
        </button>
      </form>
    </div>
  );
}
