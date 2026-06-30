import { createAdminClient } from "@/lib/supabase-admin";
import { getUser } from "@/lib/auth";
import { ConsentApproval } from "@/components/auth/consent-approval";

export const dynamic = "force-dynamic";

function Notice({ message }: { message: string }) {
  return (
    <p className="text-sm text-fg-muted">{message}</p>
  );
}

export default async function ConsentPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const admin = createAdminClient();
  type PendingRow = {
    child_name: string;
    parent_email: string;
    status: string;
    expires_at: string;
  };
  const { data } = await admin
    .from("pending_child_signup")
    .select("child_name, parent_email, status, expires_at")
    .eq("token", token)
    .single();
  const pending = data as PendingRow | null;

  let body: React.ReactNode;
  if (!pending) {
    body = <Notice message="This link is invalid." />;
  } else if (pending.status === "completed") {
    body = <Notice message="This account has already been set up." />;
  } else if (pending.status === "expired" || new Date(pending.expires_at) < new Date()) {
    body = <Notice message="This request has expired. Ask your child to sign up again." />;
  } else {
    const user = await getUser();
    const canApprove =
      !!user && (user.email ?? "").toLowerCase() === pending.parent_email;
    body = (
      <ConsentApproval
        token={token}
        parentEmail={pending.parent_email}
        childName={pending.child_name}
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
