import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect } from "next/navigation";
import { verifyClassOwnership } from "@/lib/queries/schools";
import { BulkAddRosterForm } from "@/components/educator/bulk-add-roster-form";

export default async function RosterAddPage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string }>;
}) {
  const { classId } = await searchParams;
  const profile = await getProfile();
  if (!profile) redirect("/");
  if (!classId) redirect("/educator/dashboard");

  const supabase = await createClient();
  const owns = await verifyClassOwnership(supabase, classId, profile.id);
  if (!owns) redirect("/educator/dashboard");

  const { data: classRow } = (await supabase
    .from("classes")
    .select("name")
    .eq("id", classId)
    .single()) as { data: { name: string } | null };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-base font-semibold text-kid-text">Add students to {classRow?.name ?? "class"}</h1>
        <p className="text-xs text-kid-text-tertiary mt-1">
          Usernames and temporary passwords are generated automatically — no student email required.
        </p>
      </div>
      <BulkAddRosterForm classId={classId} />
    </div>
  );
}
