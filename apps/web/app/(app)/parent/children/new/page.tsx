import { CreateChildForm } from "@/components/parent/create-child-form";

export default async function NewChildPage({
  searchParams,
}: {
  searchParams: Promise<{ name?: string; consent?: string }>;
}) {
  const { name, consent } = await searchParams;
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-lg font-semibold">Add child account</h1>
        <p className="mt-1 text-sm text-fg-muted">
          Your child will use this username and password to sign in.
        </p>
      </div>
      <CreateChildForm initialName={name} consentToken={consent} />
    </div>
  );
}
