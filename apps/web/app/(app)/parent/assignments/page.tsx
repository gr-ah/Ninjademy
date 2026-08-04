import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getChildren } from "@/lib/queries/users";
import { listAssignmentsForCreator } from "@/lib/queries/assignments";
import { GenerateAssignmentForm } from "@/components/parent/generate-assignment-form";
import { ProductTour } from "@/components/product-tour";
import { getParentAssignmentsTourSteps } from "@/lib/tours/parent-assignments";
import { SUBJECT_CONFIG } from "@/lib/subject-config";

function formatCreatedAt(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default async function ParentAssignmentsPage() {
  const profile = await getProfile();
  if (!profile) redirect("/");

  const supabase = await createClient();
  const [children, assignments] = await Promise.all([
    getChildren(supabase, profile.id),
    listAssignmentsForCreator(supabase, profile.id),
  ]);

  const card = {
    background: "var(--color-kid-surface)",
    border: "1px solid var(--kid-border)",
    borderRadius: 20,
  } as const;
  const hasChildren = children.length > 0;
  const tourAutoStart = !profile.completed_tours.includes("parent-assignments");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-base font-semibold text-kid-text">Assignments</h1>
        <ProductTour
          tourId="parent-assignments"
          steps={getParentAssignmentsTourSteps({ hasChildren })}
          autoStart={tourAutoStart}
        />
      </div>

      <section className="p-6" style={card}>
        <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">Generate new assignment</h2>
        {children.length === 0 ? (
          <p data-tour="assignment-no-children" className="text-sm text-kid-text-tertiary">
            Add a child first before generating an assignment.
          </p>
        ) : (
          <GenerateAssignmentForm children={children} />
        )}
      </section>

      <section data-tour="assignment-list" className="flex flex-col gap-3">
        <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary">Your assignments</h2>
        {assignments.length === 0 && <p className="text-sm text-kid-text-tertiary">No assignments yet.</p>}
        {assignments.map((a) => (
          <Link
            key={a.id}
            href={`/parent/assignments/${a.id}`}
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
            <span className="text-xs text-kid-text-tertiary">{a.targetCount} child{a.targetCount === 1 ? "" : "ren"}</span>
          </Link>
        ))}
      </section>
    </div>
  );
}
