"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClass } from "@/app/(app)/educator/actions";

export function CreateClassForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [floor, setFloor] = useState("");
  const [building, setBuilding] = useState("");
  const [grade, setGrade] = useState("");
  const [division, setDivision] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const inputClass =
    "px-4 py-2.5 rounded-full bg-kid-surface-sunken border-none text-sm text-kid-text placeholder:text-kid-text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50";

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const { error, classId } = await createClass(
        name.trim(),
        floor.trim() || null,
        building.trim() || null,
        grade.trim() || null,
        division.trim() || null
      );
      if (error || !classId) {
        setError(error ?? "Failed to create class");
        return;
      }
      router.push(`/educator/classes/${classId}`);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 max-w-sm">
      <div className="flex flex-col gap-1">
        <label htmlFor="class-name" className="text-xs text-kid-text-tertiary">
          Class name
        </label>
        <input
          id="class-name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={isPending}
          placeholder="Room 4"
          className={inputClass}
        />
      </div>
      <div className="flex gap-2">
        <div className="flex flex-col gap-1 flex-1">
          <label htmlFor="class-building" className="text-xs text-kid-text-tertiary">
            Building (optional)
          </label>
          <input
            id="class-building"
            value={building}
            onChange={(e) => setBuilding(e.target.value)}
            disabled={isPending}
            placeholder="Main building"
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1 flex-1">
          <label htmlFor="class-floor" className="text-xs text-kid-text-tertiary">
            Floor (optional)
          </label>
          <input
            id="class-floor"
            value={floor}
            onChange={(e) => setFloor(e.target.value)}
            disabled={isPending}
            placeholder="2nd floor"
            className={inputClass}
          />
        </div>
      </div>
      <div className="flex gap-2">
        <div className="flex flex-col gap-1 flex-1">
          <label htmlFor="class-grade" className="text-xs text-kid-text-tertiary">
            Grade (optional)
          </label>
          <input
            id="class-grade"
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            disabled={isPending}
            placeholder="5th Grade"
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1 flex-1">
          <label htmlFor="class-division" className="text-xs text-kid-text-tertiary">
            Division (optional)
          </label>
          <input
            id="class-division"
            value={division}
            onChange={(e) => setDivision(e.target.value)}
            disabled={isPending}
            placeholder="Section A"
            className={inputClass}
          />
        </div>
      </div>
      {error && <p className="text-xs text-error">{error}</p>}
      <button
        type="submit"
        disabled={isPending}
        className="self-start px-5 py-2.5 rounded-full bg-brand-400 text-neutral-950 text-sm font-bold hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
      >
        {isPending ? "Creating…" : "Create class"}
      </button>
    </form>
  );
}
