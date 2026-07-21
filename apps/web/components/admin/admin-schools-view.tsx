"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import type { SchoolWithRoster } from "@/lib/queries/schools";
import { STAFF_ROLE_LABELS } from "@/lib/staff-roles";
import { setSchoolDisabled, setSchoolApproved, deleteSchool } from "@/app/(app)/admin/schools/actions";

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
        <p className="text-sm font-medium text-kid-text truncate flex items-center gap-1.5">
          {school.name}
          {school.disabledAt && (
            <span className="flex-none px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-error/14 text-error">
              Disabled
            </span>
          )}
          {!school.approvedAt && (
            <span className="flex-none px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-accent/18 text-accent-bright">
              Pending approval
            </span>
          )}
        </p>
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
      <table className="w-full text-sm table-fixed">
        <thead>
          <tr className="text-xs text-kid-text-tertiary border-b border-[color:var(--kid-border)]">
            <th className="w-[35%] text-left pb-2 font-normal">Name</th>
            <th className="w-[45%] text-left pb-2 font-normal">Email</th>
            <th className="w-[20%] text-left pb-2 font-normal">Role</th>
          </tr>
        </thead>
        <tbody>
          {staff.map((member) => (
            <tr key={member.userId} className="border-b border-[color:var(--kid-border)] last:border-0">
              <td className="py-3 pr-3 text-kid-text-secondary truncate" title={member.name}>
                {member.name}
              </td>
              <td className="py-3 pr-3 text-kid-text-tertiary truncate" title={member.email}>
                {member.email}
              </td>
              <td className="py-3 pr-3 text-kid-text-tertiary truncate">{STAFF_ROLE_LABELS[member.staffRole]}</td>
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
          <table className="w-full text-sm table-fixed">
            <thead>
              <tr className="text-xs text-kid-text-tertiary border-b border-[color:var(--kid-border)]">
                <th className="w-[40%] text-left pb-2 font-normal">Student</th>
                <th className="w-[35%] text-left pb-2 font-normal">Username</th>
                <th className="w-[25%] text-left pb-2 font-normal">Status</th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.id} className="border-b border-[color:var(--kid-border)] last:border-0">
                  <td className="py-3 pr-3 text-kid-text-secondary truncate" title={student.name}>
                    {student.name}
                  </td>
                  <td className="py-3 pr-3 text-kid-text-tertiary truncate" title={student.username ?? undefined}>
                    {student.username ?? "—"}
                  </td>
                  <td className="py-3 pr-3 text-kid-text-tertiary truncate">
                    {student.paused ? "Paused" : "Active"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function SchoolControls({ school }: { school: SchoolWithRoster["school"] }) {
  const [togglePending, startToggleTransition] = useTransition();
  const [approvePending, startApproveTransition] = useTransition();
  const [deletePending, startDeleteTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const toggleDisabled = () => {
    setError(null);
    startToggleTransition(async () => {
      const { error } = await setSchoolDisabled(school.id, !school.disabledAt);
      if (error) setError(error);
    });
  };

  const toggleApproved = () => {
    setError(null);
    startApproveTransition(async () => {
      const { error } = await setSchoolApproved(school.id, !school.approvedAt);
      if (error) setError(error);
    });
  };

  const confirmDelete = () => {
    dialogRef.current?.close();
    setError(null);
    startDeleteTransition(async () => {
      const { error } = await deleteSchool(school.id);
      if (error) setError(error);
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        onClick={toggleDisabled}
        disabled={togglePending}
        className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 ${
          school.disabledAt
            ? "bg-error/14 text-error hover:bg-error/20"
            : "bg-brand-400/14 text-brand-400 hover:bg-brand-400/20"
        }`}
      >
        {togglePending ? "…" : school.disabledAt ? "Disabled" : "Active"}
      </button>
      <button
        onClick={toggleApproved}
        disabled={approvePending}
        className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 ${
          school.approvedAt
            ? "bg-brand-400/14 text-brand-400 hover:bg-brand-400/20"
            : "bg-accent/18 text-accent-bright hover:bg-accent/24"
        }`}
      >
        {approvePending ? "…" : school.approvedAt ? "Approved" : "Pending"}
      </button>
      <button
        onClick={() => dialogRef.current?.showModal()}
        disabled={deletePending}
        className="px-3 py-1.5 rounded-full text-xs font-semibold text-error bg-error/14 hover:bg-error/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
      >
        {deletePending ? "…" : "Delete"}
      </button>
      {error && <p className="w-full text-xs text-error">{error}</p>}

      <dialog
        ref={dialogRef}
        className="rounded-2xl bg-kid-surface-raised text-kid-text p-5 max-w-xs w-full backdrop:bg-black/60"
        style={{ border: "1px solid var(--kid-border-strong)" }}
      >
        <p className="text-sm font-medium mb-1">Delete {school.name}?</p>
        <p className="text-xs text-kid-text-tertiary mb-4">
          This permanently deletes the school and its classes. Staff and student accounts aren&apos;t deleted — they&apos;ll
          just no longer be linked to this school. This cannot be undone.
        </p>
        <div className="flex gap-2 justify-end">
          <button
            onClick={() => dialogRef.current?.close()}
            className="px-3 py-1.5 rounded-full bg-kid-surface-sunken text-xs text-kid-text-tertiary hover:text-kid-text transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Cancel
          </button>
          <button
            onClick={confirmDelete}
            className="px-3 py-1.5 rounded-full bg-error text-white text-xs font-medium hover:bg-error/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Delete
          </button>
        </div>
      </dialog>
    </div>
  );
}

function SchoolDetail({ group }: { group: SchoolWithRoster }) {
  const { school, staff, classGroups } = group;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-base font-extrabold text-kid-text">{school.name}</p>
          <p className="text-xs text-kid-text-tertiary">
            {[school.address, school.country].filter(Boolean).join(" · ") || "No address on file"} · joined{" "}
            {formatDate(school.createdAt)}
          </p>
        </div>
        <SchoolControls school={school} />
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
