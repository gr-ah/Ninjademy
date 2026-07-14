"use client";

import { useMemo, useState } from "react";
import type { AdminUserRow, Subject } from "@ninjademy/types";
import { BELTS } from "@/lib/belts";
import { Certificate } from "@/components/certificate/certificate";
import { CertificatePrintButton } from "@/components/certificate/certificate-print-button";

type CertRow = { id: string; subject: Subject; belt_index: number; achieved_at: string };

interface Props {
  students: AdminUserRow[];
  certificatesByStudent: Record<string, CertRow[]>;
}

export function AdminCertificatesSplitView({ students, certificatesByStudent }: Props) {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      students.filter((s) =>
        `${s.name ?? ""} ${s.username ?? ""} ${s.email}`.toLowerCase().includes(query.toLowerCase())
      ),
    [students, query]
  );
  const selected = filtered.find((s) => s.id === selectedId) ?? filtered[0] ?? null;
  const selectedCerts = selected ? certificatesByStudent[selected.id] ?? [] : [];

  if (!students.length) {
    return <p className="text-sm text-kid-text-tertiary">No students yet.</p>;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6">
      <div className="flex flex-col gap-2 md:border-r md:border-[color:var(--kid-border)] md:pr-5">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search student…"
          className="bg-kid-surface-sunken rounded-full px-3.5 py-2 text-sm text-kid-text placeholder:text-kid-text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        />
        <div className="flex flex-col gap-1 max-h-[560px] overflow-y-auto">
          {filtered.length === 0 && <p className="text-xs text-kid-text-tertiary px-2.5 py-2">No matches.</p>}
          {filtered.map((s) => {
            const count = certificatesByStudent[s.id]?.length ?? 0;
            return (
              <button
                key={s.id}
                onClick={() => setSelectedId(s.id)}
                aria-current={selected?.id === s.id}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                  selected?.id === s.id ? "bg-kid-surface-sunken" : "hover:bg-kid-surface-sunken/60"
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-kid-text truncate">
                    {s.name ?? s.username ?? s.email}
                  </span>
                  <span className="block text-xs text-kid-text-tertiary truncate">
                    {count} certificate{count === 1 ? "" : "s"}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {selected ? (
        <div className="flex flex-col gap-8">
          <p className="text-sm font-bold text-kid-text">{selected.name ?? selected.email}</p>
          {selectedCerts.length === 0 ? (
            <p className="text-sm text-kid-text-tertiary">No belts earned yet.</p>
          ) : (
            selectedCerts.map((cert) => (
              <section key={cert.id} className="flex flex-col gap-3">
                <Certificate
                  id={cert.id}
                  studentName={selected.name ?? selected.email}
                  subject={cert.subject}
                  belt={BELTS[cert.belt_index]!}
                  dateEarned={cert.achieved_at.slice(0, 10)}
                />
                <CertificatePrintButton certificateId={cert.id} />
              </section>
            ))
          )}
        </div>
      ) : (
        <p className="text-sm text-kid-text-tertiary">No matches.</p>
      )}
    </div>
  );
}
