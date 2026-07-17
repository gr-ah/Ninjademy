import { createClient } from "@/lib/supabase";
import { getProfile } from "@/lib/auth";
import { needsOnboarding } from "@/lib/onboarding";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeRedirectPath(searchParams.get("next"), "/dashboard");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // A brand-new (or not-yet-onboarded) account must capture a birth date
      // before reaching anything under (app)/(kid) — those layouts redirect
      // to /onboarding anyway, which would otherwise silently drop `next`
      // (e.g. the Educator tab's /educator destination) and strand the user
      // on /dashboard after they finish. Preserve it through that detour.
      if (needsOnboarding(await getProfile())) {
        const onboardingUrl = new URL("/onboarding", origin);
        onboardingUrl.searchParams.set("next", next);
        return NextResponse.redirect(onboardingUrl);
      }
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/?error=auth`);
}
