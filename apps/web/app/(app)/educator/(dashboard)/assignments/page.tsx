import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getStaffSchool, getClassesForSchool, getRosterForClass } from "@/lib/queries/schools";
import { listAssignmentsForCreator } from "@/lib/queries/assignments";
import { GenerateAssignmentForm } from "@/components/educator/generate-assignment-form";
import { ProductTour } from "@/components/product-tour";
import { getEducatorAssignmentsTourSteps } from "@/lib/tours/educator-assignments";
import { SUBJECT_CONFIG } from "@/lib/subject-config";

function formatCreatedAt(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default async function EducatorAssignmentsPage() {
  const profile = await getProfile();
  if (!profile) redirect("/");

  const supabase = await createClient();
  const school = await getStaffSchool(supabase, profile.id);
  if (!school) redirect("/educator/onboarding");

  const [classes, assignments] = await Promise.all([
    getClassesForSchool(supabase, school.id),
    listAssignmentsForCreator(supabase, profile.id),
  ]);
  const rosterByClass = Object.fromEntries(
    await Promise.all(classes.map(async (c) => [c.id, await getRosterForClass(supabase, c.id)] as const))
  );

  const card = {
    background: "var(--color-kid-surface)",
    border: "1px solid var(--kid-border)",
    borderRadius: 20,
  } as const;
  const hasClasses = classes.length > 0;
  const tourAutoStart = !profile.completed_tours.includes("educator-assignments");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-base font-semibold text-kid-text">Assignments</h1>
        <ProductTour
          tourId="educator-assignments"
          steps={getEducatorAssignmentsTourSteps({ hasClasses })}
          autoStart={tourAutoStart}
        />
      </div>

      <section className="p-6" style={card}>
        <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">Generate new assignment</h2>
        {classes.length === 0 ? (
          <p data-tour="assignment-no-classes" className="text-sm text-kid-text-tertiary">
            Create a class first before generating an assignment.
          </p>
        ) : (
          <GenerateAssignmentForm classes={classes} rosterByClass={rosterByClass} />
        )}
      </section>

      <section data-tour="assignment-list" className="flex flex-col gap-3">
        <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary">Your assignments</h2>
        {assignments.length === 0 && <p className="text-sm text-kid-text-tertiary">No assignments yet.</p>}
        {assignments.map((a) => (
          <Link
            key={a.id}
            href={`/educator/assignments/${a.id}`}
            className="flex items-center justify-between p-4 hover:bg-kid-surface-sunken transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            style={card}
          >
            <div>
              <p className="text-sm font-semibold text-kid-text">
                {SUBJECT_CONFIG[a.subject].label} — {a.gradeLabel}
              </p>
              <p className="text-xs text-kid-text-tertiary">
                {a.status === "draft" ? "Draft — needs review" : `${a.answeredCount} / ${a.questionCount * a.targetCount} answered`}
                {" · "}Created {formatCreatedAt(a.createdAt)}
              </p>
            </div>
            <span className="text-xs text-kid-text-tertiary">{a.targetCount} student{a.targetCount === 1 ? "" : "s"}</span>
          </Link>
        ))}
      </section>
    </div>
  );
}
