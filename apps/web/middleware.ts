import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { DELEGATE_COOKIE } from "@/lib/delegate";
import { needsMfaStepUp } from "@/lib/mfa";

const MFA_VERIFY_PATH = "/mfa-verify";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Client creation and the auth call are both inside this try/catch — a
  // missing/malformed NEXT_PUBLIC_SUPABASE_* env var makes createServerClient
  // throw synchronously, which previously crashed middleware (and therefore
  // every request, site-wide) instead of just leaving the visitor signed out.
  let user = null;
  let supabase: ReturnType<typeof createServerClient> | null = null;
  try {
    supabase = createServerClient(
      process.env["NEXT_PUBLIC_SUPABASE_URL"]!,
      process.env["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"]!,
      {
        cookies: {
          getAll: () => request.cookies.getAll(),
          setAll: (cookiesToSet: { name: string; value: string; options: CookieOptions }[]) => {
            cookiesToSet.forEach(({ name, value }) =>
              request.cookies.set(name, value)
            );
            response = NextResponse.next({ request });
            cookiesToSet.forEach(({ name, value, options }) =>
              response.cookies.set(name, value, options)
            );
          },
        },
      }
    );
    ({ data: { user } } = await supabase.auth.getUser());
  } catch {
    // Network error or misconfigured env — treat as unauthenticated rather than 500.
  }

  const isAuth = !!user;
  const { pathname } = request.nextUrl;

  // /consent/<token> must be reachable by a parent who isn't signed in yet so
  // they can authenticate and approve a child's request.
  const PUBLIC_PREFIXES = ["/auth", "/consent", "/educator-invite"];
  const PUBLIC_STATIC = ["/robots.txt", "/sitemap.xml", "/favicon.ico"];
  const PUBLIC_LEGAL_PATHS = ["/about", "/terms", "/privacy", "/refund-policy"];
  const isPublic =
    pathname === "/" ||
    PUBLIC_STATIC.includes(pathname) ||
    PUBLIC_LEGAL_PATHS.includes(pathname) ||
    PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const isAuthRoute = pathname === "/";
  const isApi = pathname.startsWith("/api/");

  // A parent in delegate mode should be allowed through kid routes (/dashboard, /play/*, /subject/*).
  // The delegate cookie is verified server-side in each page — middleware just grants access.
  const isKidRoute =
    pathname === "/dashboard" || pathname.startsWith("/play/") || pathname.startsWith("/subject/");
  const inDelegateMode = isKidRoute && !!request.cookies.get(DELEGATE_COOKIE)?.value;

  if (!isAuth && !isPublic && !isApi) {
    return copyCookies(
      response,
      NextResponse.redirect(new URL("/", request.url))
    );
  }

  // A parent with a verified TOTP factor must complete a fresh challenge once
  // per session before reaching anything else — sign-in alone (magic link,
  // OAuth, password) only ever gets them to aal1. Own try/catch, separate
  // from the getUser() one above: this fails *open* (skip the redirect) on
  // error rather than risk poisoning `isAuth`, matching this file's existing
  // bias toward availability over blocking on a transient hiccup. The
  // server-action-level checks (parent/actions.ts) are the actual security
  // backstop for anything this misses.
  if (isAuth && supabase && !isPublic && !isApi && pathname !== MFA_VERIFY_PATH) {
    try {
      if (await needsMfaStepUp(supabase)) {
        const url = new URL(MFA_VERIFY_PATH, request.url);
        url.searchParams.set("next", pathname);
        return copyCookies(response, NextResponse.redirect(url));
      }
    } catch {
      // Treat as not needing step-up — see comment above.
    }
  }

  if (isAuth && isAuthRoute) {
    return copyCookies(
      response,
      NextResponse.redirect(new URL("/dashboard", request.url))
    );
  }

  // Prevent parents from hitting kid routes unless they're in delegate mode.
  // Without this guard, a parent visiting /dashboard would loop (middleware
  // skips this check) — the page itself also enforces the redirect, but this
  // makes the intent explicit and avoids an extra server round-trip.
  if (isAuth && isKidRoute && !inDelegateMode) {
    // Let the page handle the redirect (it knows the user's role).
    return response;
  }

  return response;
}

function copyCookies(source: NextResponse, target: NextResponse): NextResponse {
  source.cookies.getAll().forEach((cookie) => target.cookies.set(cookie));
  return target;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
