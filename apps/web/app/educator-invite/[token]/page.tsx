import { createAdminClient } from "@/lib/supabase-admin";
import { getUser } from "@/lib/auth";
import { EducatorInviteApproval } from "@/components/educator/educator-invite-approval";
import { STAFF_ROLE_LABELS } from "@/lib/staff-roles";

export const dynamic = "force-dynamic";

function Notice({ message }: { message: string }) {
  return <p className="text-sm text-fg-muted">{message}</p>;
}

export default async function EducatorInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const admin = createAdminClient();
  type PendingRow = {
    school_id: string;
    email: string;
    staff_role: string;
    status: string;
    expires_at: string;
  };
  const { data } = await admin
    .from("pending_school_staff_invite")
    .select("school_id, email, staff_role, status, expires_at")
    .eq("token", token)
    .single();
  const pending = data as PendingRow | null;

  let body: React.ReactNode;
  if (!pending) {
    body = <Notice message="This invite link is invalid." />;
  } else if (pending.status === "accepted") {
    body = <Notice message="This invite has already been accepted." />;
  } else if (pending.status === "revoked") {
    body = <Notice message="This invite has been revoked." />;
  } else if (pending.status === "expired" || new Date(pending.expires_at) < new Date()) {
    body = <Notice message={`This invite has expired. Ask the ${STAFF_ROLE_LABELS.owner} to send a new one.`} />;
  } else {
    const { data: schoolRow } = await admin
      .from("schools")
      .select("name")
      .eq("id", pending.school_id)
      .single();
    const user = await getUser();
    const canApprove = !!user && (user.email ?? "").toLowerCase() === pending.email;
    body = (
      <EducatorInviteApproval
        token={token}
        schoolName={(schoolRow as { name: string } | null)?.name ?? ""}
        staffRole={pending.staff_role}
        inviteEmail={pending.email}
        canApprove={canApprove}
      />
    );
  }

  return (
    <main
      className="min-h-screen flex items-center justify-center p-6 text-fg"
      style={{ background: "var(--bg)" }}
    >
      <div className="w-full max-w-sm">{body}</div>
    </main>
  );
}
