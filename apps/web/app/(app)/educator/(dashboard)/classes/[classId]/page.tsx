import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { verifyClassOwnership, getRosterForClass } from "@/lib/queries/schools";
import { ClassControls } from "@/components/educator/class-controls";
import { RosterTable } from "@/components/educator/roster-table";
import { SingleAddStudentForm } from "@/components/educator/single-add-student-form";

export default async function ClassDetailPage({ params }: { params: Promise<{ classId: string }> }) {
  const { classId } = await params;
  const profile = await getProfile();
  if (!profile) redirect("/");

  const supabase = await createClient();
  const owns = await verifyClassOwnership(supabase, classId, profile.id);
  if (!owns) notFound();

  const { data: classRow } = (await supabase
    .from("classes")
    .select("id, name, floor, building, grade, division, leaderboard_enabled")
    .eq("id", classId)
    .single()) as {
    data: {
      id: string;
      name: string;
      floor: string | null;
      building: string | null;
      grade: string | null;
      division: string | null;
      leaderboard_enabled: boolean;
    } | null;
  };
  if (!classRow) notFound();

  const location = [classRow.building, classRow.floor].filter(Boolean).join(" · ");
  const gradeDivision = [classRow.grade, classRow.division].filter(Boolean).join(" · ");

  const roster = await getRosterForClass(supabase, classId);

  const card = {
    background: "var(--color-kid-surface)",
    border: "1px solid var(--kid-border)",
    borderRadius: 20,
    padding: 24,
  } as const;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-base font-semibold text-kid-text">{classRow.name}</h1>
          {location && <p className="text-xs text-kid-text-tertiary mt-0.5">{location}</p>}
          {gradeDivision && <p className="text-xs text-kid-text-tertiary mt-0.5">{gradeDivision}</p>}
        </div>
        <ClassControls
          classId={classId}
          currentName={classRow.name}
          currentFloor={classRow.floor}
          currentBuilding={classRow.building}
          currentGrade={classRow.grade}
          currentDivision={classRow.division}
          currentLeaderboardEnabled={classRow.leaderboard_enabled}
        />
      </div>

      <section style={card}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary">Roster ({roster.length})</h2>
          <Link
            href={`/educator/roster/add?classId=${classId}`}
            className="text-xs text-brand-400 hover:text-brand-300 transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Bulk add students
          </Link>
        </div>
        <RosterTable classId={classId} roster={roster} />
      </section>

      <section style={card}>
        <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">Add one student</h2>
        <SingleAddStudentForm classId={classId} />
      </section>
    </div>
  );
}
