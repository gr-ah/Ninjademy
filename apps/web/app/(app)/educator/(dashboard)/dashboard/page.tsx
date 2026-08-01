import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getStaffSchool, getClassesForSchool } from "@/lib/queries/schools";
import { OnboardingChecklist } from "@/components/onboarding-checklist";
import { ProductTour } from "@/components/product-tour";
import { getEducatorDashboardTourSteps } from "@/lib/tours/educator-dashboard";
import { markTourComplete } from "@/app/(app)/actions";

export default async function EducatorDashboardPage() {
  const profile = await getProfile();
  if (!profile) redirect("/");

  const supabase = await createClient();
  const school = await getStaffSchool(supabase, profile.id);
  if (!school) redirect("/educator/onboarding");

  const classes = await getClassesForSchool(supabase, school.id);
  const hasClasses = classes.length > 0;
  const tourAutoStart = !profile.completed_tours.includes("educator-dashboard");
  const productTour = (
    <ProductTour
      tourId="educator-dashboard"
      steps={getEducatorDashboardTourSteps({ hasClasses })}
      autoStart={tourAutoStart}
      onComplete={markTourComplete.bind(null, "educator-dashboard")}
    />
  );

  const card = {
    background: "var(--color-kid-surface)",
    border: "1px solid var(--kid-border)",
    borderRadius: 20,
  } as const;

  const pendingNotice = !school.approvedAt ? (
    <div className="px-4 py-3 rounded-2xl text-sm bg-accent/18 text-accent-bright">
      Your school is pending Ninjademy approval — students won&apos;t be able to sign in until then. We&apos;ve
      notified our team.
    </div>
  ) : null;

  const onboardingChecklist = (
    <OnboardingChecklist
      storageKey="onboarding-dismissed-educator"
      title="Getting started"
      items={[
        { label: "Create your school", href: "/educator/dashboard", done: true },
        { label: "Create your first class", href: "/educator/classes/new", done: classes.length > 0 },
        {
          label: "Add students to a class",
          href: "/educator/roster/add",
          done: classes.some((c) => c.studentCount > 0),
        },
      ]}
      helpHref="/educator/help"
      helpLabel="Educator help & FAQ"
    />
  );

  if (classes.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        {pendingNotice}
        {onboardingChecklist}
        {productTour}
        <div className="flex flex-col gap-3 p-8 max-w-sm" style={card}>
          <h1 className="text-lg font-semibold text-kid-text">No classes yet</h1>
          <p className="text-sm text-kid-text-secondary">Create a class to start building your roster.</p>
          <Link
            href="/educator/classes/new"
            data-tour="create-class-cta"
            className="inline-block px-4 py-2 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors w-fit focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Create first class
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {pendingNotice}
      {onboardingChecklist}
      {productTour}
      <div className="flex items-center justify-between">
        <h1 className="text-base font-semibold text-kid-text">Classes</h1>
        <Link
          href="/educator/classes/new"
          data-tour="new-class-link"
          className="text-xs text-brand-400 hover:text-brand-300 transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        >
          + New class
        </Link>
      </div>
      <div data-tour="class-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {classes.map((c) => {
          const location = [c.building, c.floor].filter(Boolean).join(" · ");
          return (
            <Link
              key={c.id}
              href={`/educator/classes/${c.id}`}
              className="flex flex-col gap-1 p-5 hover:bg-kid-surface-sunken transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              style={card}
            >
              <p className="text-sm font-semibold text-kid-text">{c.name}</p>
              {location && <p className="text-xs text-kid-text-tertiary">{location}</p>}
              <p className="text-xs text-kid-text-tertiary">
                {c.studentCount} student{c.studentCount === 1 ? "" : "s"}
              </p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
