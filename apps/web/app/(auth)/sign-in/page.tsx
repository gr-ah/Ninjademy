import { AuthErrorBanner } from "@/components/auth/auth-error-banner";
import { EmailSignIn } from "@/components/auth/email-sign-in";
import { OAuthButtons } from "@/components/auth/oauth-buttons";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in — Ninjademy" };

export default function SignInPage() {
  return (
    <div className="flex flex-col gap-6 w-full max-w-sm">
      <h1 className="text-xl font-semibold text-brand-400">Ninjademy</h1>

      <AuthErrorBanner />

      <div className="flex flex-col gap-2">
        <p className="text-xs text-neutral-500 font-medium">Sign in with magic link</p>
        <EmailSignIn />
        <p className="text-xs text-neutral-500">
          No account yet? We&apos;ll create one when you click the link.
        </p>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex-1 border-t border-neutral-800" />
        <span className="text-xs text-neutral-500">or</span>
        <div className="flex-1 border-t border-neutral-800" />
      </div>

      <OAuthButtons />
    </div>
  );
}
