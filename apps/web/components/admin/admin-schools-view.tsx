"use client";

import { useMemo, useState } from "react";
import type { SchoolWithRoster } from "@/lib/queries/schools";
import { STAFF_ROLE_LABELS } from "@/lib/staff-roles";

interface Props {
  schoolGroups: SchoolWithRoster[];
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function matches(group: SchoolWithRoster, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const { school, staff, classGroups } = group;
  return (
    [school.name, school.address, school.country].some((field) => field?.toLowerCase().includes(q)) ||
    staff.some((s) => s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)) ||
    classGroups.some(
      (cg) =>
        cg.class.name.toLowerCase().includes(q) ||
        cg.students.some((s) => s.name.toLowerCase().includes(q) || (s.username ?? "").toLowerCase().includes(q))
    )
  );
}

function SchoolListRow({
  group,
  isActive,
  onSelect,
}: {
  group: SchoolWithRoster;
  isActive: boolean;
  onSelect: () => void;
}) {
  const { school } = group;
  return (
    <button
      onClick={onSelect}
      aria-current={isActive}
      className={`w-full flex items-center justify-between gap-2.5 px-4 py-3 rounded-xl text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
        isActive ? "bg-kid-surface-sunken" : "hover:bg-kid-surface-sunken/60"
      }`}
    >
      <div className="min-w-0">
        <p className="text-sm font-medium text-kid-text truncate">{school.name}</p>
        <p className="text-xs text-kid-text-tertiary mt-0.5 truncate">
          {[school.address, school.country].filter(Boolean).join(" · ") || "No address on file"}
        </p>
      </div>
      <span className="flex-none text-xs text-kid-text-tertiary">{formatDate(school.createdAt)}</span>
    </button>
  );
}

function StaffTable({ staff }: { staff: SchoolWithRoster["staff"] }) {
  if (staff.length === 0) return <p className="text-sm text-kid-text-tertiary">No staff yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-kid-text-tertiary border-b border-[color:var(--kid-border)]">
            <th className="text-left pb-2 font-normal">Name</th>
            <th className="text-left pb-2 font-normal">Email</th>
            <th className="text-left pb-2 font-normal">Role</th>
          </tr>
        </thead>
        <tbody>
          {staff.map((member) => (
            <tr key={member.userId} className="border-b border-[color:var(--kid-border)] last:border-0">
              <td className="py-3 pr-3 text-kid-text-secondary">{member.name}</td>
              <td className="py-3 pr-3 text-kid-text-tertiary">{member.email}</td>
              <td className="py-3 pr-3 text-kid-text-tertiary">{STAFF_ROLE_LABELS[member.staffRole]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ClassRoster({ classGroup }: { classGroup: SchoolWithRoster["classGroups"][number] }) {
  const { class: schoolClass, students } = classGroup;
  const location = [
    schoolClass.floor ? `Floor ${schoolClass.floor}` : null,
    schoolClass.building,
  ].filter(Boolean).join(" · ");

  return (
    <div>
      <h4 className="text-sm font-semibold text-kid-text mb-2">
        {schoolClass.name} ({students.length})
        {location && <span className="font-normal text-kid-text-tertiary"> · {location}</span>}
      </h4>
      {students.length === 0 ? (
        <p className="text-sm text-kid-text-tertiary">No students yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-kid-text-tertiary border-b border-[color:var(--kid-border)]">
                <th className="text-left pb-2 font-normal">Student</th>
                <th className="text-left pb-2 font-normal">Username</th>
                <th className="text-left pb-2 font-normal">Status</th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.id} className="border-b border-[color:var(--kid-border)] last:border-0">
                  <td className="py-3 pr-3 text-kid-text-secondary">{student.name}</td>
                  <td className="py-3 pr-3 text-kid-text-tertiary">{student.username ?? "—"}</td>
                  <td className="py-3 pr-3 text-kid-text-tertiary">{student.paused ? "Paused" : "Active"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function SchoolDetail({ group }: { group: SchoolWithRoster }) {
  const { school, staff, classGroups } = group;
  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-base font-extrabold text-kid-text">{school.name}</p>
        <p className="text-xs text-kid-text-tertiary">
          {[school.address, school.country].filter(Boolean).join(" · ") || "No address on file"} · joined{" "}
          {formatDate(school.createdAt)}
        </p>
      </div>

      <div>
        <h3 className="text-xs uppercase tracking-wide text-kid-text-tertiary mb-2">Staff ({staff.length})</h3>
        <StaffTable staff={staff} />
      </div>

      <div>
        <h3 className="text-xs uppercase tracking-wide text-kid-text-tertiary mb-3">Classes</h3>
        {classGroups.length === 0 ? (
          <p className="text-sm text-kid-text-tertiary">No classes yet.</p>
        ) : (
          <div className="flex flex-col gap-5">
            {classGroups.map((cg) => (
              <ClassRoster key={cg.class.id} classGroup={cg} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminSchoolsView({ schoolGroups }: Props) {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(() => schoolGroups.filter((g) => matches(g, query)), [schoolGroups, query]);
  const selected = filtered.find((g) => g.school.id === selectedId) ?? filtered[0] ?? null;

  if (!schoolGroups.length) {
    return <p className="text-sm text-kid-text-tertiary">No schools yet.</p>;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6">
      <div className="flex flex-col gap-2 md:border-r md:border-[color:var(--kid-border)] md:pr-5">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, address, country…"
          className="bg-kid-surface-sunken rounded-full px-3.5 py-2 text-sm text-kid-text placeholder:text-kid-text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        />
        <div className="flex flex-col gap-1 max-h-[560px] overflow-y-auto">
          {filtered.length === 0 && <p className="text-xs text-kid-text-tertiary px-2.5 py-2">No matches.</p>}
          {filtered.map((group) => (
            <SchoolListRow
              key={group.school.id}
              group={group}
              isActive={selected?.school.id === group.school.id}
              onSelect={() => setSelectedId(group.school.id)}
            />
          ))}
        </div>
      </div>

      {selected ? <SchoolDetail group={selected} /> : <p className="text-sm text-kid-text-tertiary">No matches.</p>}
    </div>
  );
}
