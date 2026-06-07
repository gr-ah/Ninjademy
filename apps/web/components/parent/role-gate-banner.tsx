import { upgradeToParent } from "@/app/(app)/parent/actions";

export function RoleGateBanner() {
  return (
    <div className="max-w-lg">
      <div className="rounded-md border border-brand-600 bg-brand-400/5 px-6 py-5 flex flex-col gap-4">
        <div>
          <h1 className="text-base font-semibold text-neutral-100">Parent Dashboard</h1>
          <p className="mt-1 text-sm text-neutral-400">
            Monitor your children&apos;s learning progress, manage their accounts, and receive weekly reports.
          </p>
        </div>
        <ul className="text-sm text-neutral-400 flex flex-col gap-1 list-disc list-inside">
          <li>View subject levels and XP for each child</li>
          <li>See session history and accuracy trends</li>
          <li>Pause accounts or reset subject progress</li>
          <li>Weekly email summaries every Sunday</li>
        </ul>
        <form action={upgradeToParent}>
          <button
            type="submit"
            className="px-4 py-2 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Set up parent account
          </button>
        </form>
      </div>
    </div>
  );
}
