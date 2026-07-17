// Validates a `next` query param before using it as a post-auth redirect
// target (auth callback, onboarding, MFA step-up). Same-origin paths only —
// rejects absolute URLs and protocol-relative (`//`) or backslash (`/\`)
// paths, both of which browsers normalize to `//host`, enabling an open
// redirect to an external host via window.location/next/navigation.
//
// Strips tab/newline/CR first: browsers silently strip those characters
// anywhere in a URL before parsing, so "/\t/evil.com" would otherwise slip
// past the check below as a same-origin path yet actually resolve to
// https://evil.com once navigated to.
export function safeRedirectPath(rawPath: string | null | undefined, fallback: string): string {
  if (!rawPath) return fallback;
  const stripped = rawPath.replace(/[\t\n\r]/g, "");
  return /^\/(?![/\\])/.test(stripped) ? stripped : fallback;
}
