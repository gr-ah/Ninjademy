import { CreateChildForm } from "@/components/parent/create-child-form";

export default async function NewChildPage({
  searchParams,
}: {
  searchParams: Promise<{ name?: string; consent?: string }>;
}) {
  const { name, consent } = await searchParams;
  return (
    <section
      className="max-w-md"
      style={{ background: "var(--color-kid-surface)", border: "1px solid var(--kid-border)", borderRadius: 20, padding: 24 }}
    >
      <h1 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-1">Add child account</h1>
      <p className="text-xs text-kid-text-tertiary mb-4">
        Your child will use this username and password to sign in.
      </p>
      <CreateChildForm initialName={name} consentToken={consent} />
    </section>
  );
}
