import { OAuthButtons } from "@/components/auth/oauth-buttons";

export const metadata = { title: "Sign in — Kids Online Learning" };

export default function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div className="flex flex-col gap-6 w-full max-w-sm">
      <div>
        <h1 className="text-xl font-semibold text-brand-400">Kids Online Learning</h1>
        <p className="mt-1 text-sm text-neutral-400">Sign in to continue learning</p>
      </div>
      <OAuthButtons />
    </div>
  );
}
