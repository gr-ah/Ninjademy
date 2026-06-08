import { EmailSignIn } from "@/components/auth/email-sign-in";
import { OAuthButtons } from "@/components/auth/oauth-buttons";
import { PasswordToggle } from "@/components/auth/password-toggle";

export const metadata = { title: "Sign in — Kids Online Learning" };

export default function SignInPage() {
  return (
    <div className="flex flex-col gap-6 w-full max-w-sm">
      <div>
        <h1 className="text-xl font-semibold text-brand-400">Kids Online Learning</h1>
        <p className="mt-1 text-sm text-neutral-400">Sign in or create an account</p>
      </div>

      {/* Magic link — parents and new users */}
      <div className="flex flex-col gap-2">
        <p className="text-xs text-neutral-500 font-medium">Sign in with magic link</p>
        <EmailSignIn />
        <p className="text-xs text-neutral-500">
          No account yet? We&apos;ll create one when you click the link.
        </p>
      </div>

      {/* Password — child accounts; hidden until toggled */}
      <PasswordToggle />

      <div className="flex items-center gap-3">
        <div className="flex-1 border-t border-neutral-800" />
        <span className="text-xs text-neutral-500">or</span>
        <div className="flex-1 border-t border-neutral-800" />
      </div>

      <OAuthButtons />
    </div>
  );
}
