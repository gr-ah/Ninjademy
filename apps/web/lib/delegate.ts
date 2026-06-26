// "Delegate mode": parent session stays active but the kid UI shows a child's data.
// The cookie value is just the child's UUID — trust is enforced server-side by
// verifying the current user is that child's parent before reading any data.
export const DELEGATE_COOKIE = "ninjademy-delegate";

export const DELEGATE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 8, // 8 hours
};
