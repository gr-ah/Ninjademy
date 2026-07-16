import { CreateClassForm } from "@/components/educator/create-class-form";

export default function NewClassPage() {
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-base font-semibold text-kid-text">New class</h1>
      <CreateClassForm />
    </div>
  );
}
