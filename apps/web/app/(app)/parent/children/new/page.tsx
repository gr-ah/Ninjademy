import { CreateChildForm } from "@/components/parent/create-child-form";

export default function NewChildPage() {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-lg font-semibold">Add child account</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Your child will use this email and password to sign in.
        </p>
      </div>
      <CreateChildForm />
    </div>
  );
}
