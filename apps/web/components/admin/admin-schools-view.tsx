"use client";

import { useMemo, useState } from "react";
import type { School } from "@ninjademy/types";

interface Props {
  schools: School[];
}

function matches(school: School, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [school.name, school.address, school.country].some((field) => field?.toLowerCase().includes(q));
}

export function AdminSchoolsView({ schools }: Props) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => schools.filter((s) => matches(s, query)), [schools, query]);

  if (!schools.length) {
    return <p className="text-sm text-kid-text-tertiary">No schools yet.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search name, address, country…"
        className="bg-kid-surface-sunken rounded-full px-3.5 py-2 text-sm text-kid-text placeholder:text-kid-text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 max-w-sm"
      />
      {filtered.length === 0 ? (
        <p className="text-xs text-kid-text-tertiary px-1">No matches.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map((school) => (
            <div key={school.id} className="flex items-center justify-between px-4 py-3 rounded-xl bg-kid-surface-raised">
              <div>
                <p className="text-sm text-kid-text font-medium">{school.name}</p>
                <p className="text-xs text-kid-text-tertiary mt-0.5">
                  {[school.address, school.country].filter(Boolean).join(" · ") || "No address on file"}
                </p>
              </div>
              <span className="text-xs text-kid-text-tertiary">
                {new Date(school.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
