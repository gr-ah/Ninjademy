import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect } from "next/navigation";
import { verifyChildOwnership } from "@/lib/queries/users";
import { EditChildForm } from "@/components/parent/edit-child-form";
import { CopyField } from "@/components/parent/copy-field";

export default async function EditChildPage({
  params,
}: {
  params: Promise<{ childId: string }>;
}) {
  const user = await getUser();
  if (!user) redirect("/");

  const { childId } = await params;
  const supabase = await createClient();

  const owned = await verifyChildOwnership(supabase, childId, user.id);
  if (!owned) redirect("/parent/dashboard");

  type ChildRow = { id: string; name: string | null; email: string | null; username: string | null };
  const { data: child } = (await supabase
    .from("users")
    .select("id, name, email, username")
    .eq("id", childId)
    .single()) as { data: ChildRow | null };
  if (!child) redirect("/parent/dashboard");

  const loginIdentifier = child.username ?? child.email;

  return (
    <div className="max-w-md flex flex-col gap-6">
      <div>
        <h1 className="text-lg font-semibold">Edit child</h1>
        <p className="text-sm text-fg-muted mt-1">{child.email}</p>
      </div>
      {loginIdentifier && (
        <CopyField
          label="Username"
          value={loginIdentifier}
          hint="Sign in on any device with this username and their password — separate from Switch to child, which uses your own login."
        />
      )}
      <EditChildForm childId={childId} currentName={child.name ?? ""} />
    </div>
  );
}
