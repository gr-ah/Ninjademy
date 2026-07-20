import { getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase-admin";
import { getEntitlement } from "@/lib/queries/users";
import { isBillingEnabled, hasProAccess } from "@/lib/entitlements";
import { CreateChildForm } from "@/components/parent/create-child-form";

export default async function NewChildPage({
  searchParams,
}: {
  searchParams: Promise<{ name?: string; consent?: string }>;
}) {
  const { name, consent } = await searchParams;

  const profile = await getProfile();
  if (!profile) redirect("/");
  const entitlement = isBillingEnabled() ? await getEntitlement(createAdminClient(), profile.id) : null;
  const hasPro = entitlement !== null && hasProAccess(entitlement);

  return (
    <section
      className="max-w-md"
      style={{ background: "var(--color-kid-surface)", border: "1px solid var(--kid-border)", borderRadius: 20, padding: 24 }}
    >
      <h1 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-1">Add child account</h1>
      <p className="text-xs text-kid-text-tertiary mb-4">
        Your child will use this username and password to sign in.
      </p>
      <CreateChildForm initialName={name} consentToken={consent} hasPro={hasPro} />
    </section>
  );
}
