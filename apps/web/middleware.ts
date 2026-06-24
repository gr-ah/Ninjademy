import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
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

  let user = null;
  try {
    ({ data: { user } } = await supabase.auth.getUser());
  } catch {
    // Network error or misconfigured env — treat as unauthenticated rather than 500.
  }

  const isAuth = !!user;
  const { pathname } = request.nextUrl;

  // Extend this list when adding new unauthenticated routes (e.g. webhooks).
  // All other routes require auth — middleware will redirect to /sign-in.
  const PUBLIC_PREFIXES = ["/sign-in", "/auth"];
  const isPublic = pathname === "/" || PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const isAuthRoute = pathname === "/" || pathname.startsWith("/sign-in");
  // API routes self-authenticate (cookie or Bearer via lib/api-auth) and must
  // return JSON 401s — redirecting them to the HTML sign-in page breaks
  // non-cookie clients like the mobile app.
  const isApi = pathname.startsWith("/api/");

  if (!isAuth && !isPublic && !isApi) {
    // Copy any refreshed session cookies onto the redirect so the browser
    // receives them — without this, a token refresh triggered by getUser()
    // would be silently dropped and cause a redirect loop on the next request.
    return copyCookies(
      response,
      NextResponse.redirect(new URL("/sign-in", request.url))
    );
  }

  if (isAuth && isAuthRoute) {
    return copyCookies(
      response,
      NextResponse.redirect(new URL("/dashboard", request.url))
    );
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
