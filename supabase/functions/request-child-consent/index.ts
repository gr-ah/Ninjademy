// Mobile parental-consent request. Mobile (Expo) can't run the web server actions
// or use the admin client, so it invokes this service-role function instead.
// Two callers share this endpoint:
//   - Onboarding (authenticated): an existing magic-link/OAuth account turns out
//     to be under 13. Mirrors createPendingChildSignup — verify the caller is a
//     self-signup student with no parent, record the request, email the parent,
//     then delete the provisional account.
//   - StudentAuthForm signup (unauthenticated): mirrors createPendingChildSignupUnauth
//     — no account was ever created, so there's nothing to verify or delete.
// supabase-js always sends *some* bearer (anon key when signed out), so the two
// cases are told apart by whether that bearer resolves to a real user via
// /auth/v1/user, not by the header's mere presence.
// Required env: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (all
// injected by the Supabase runtime) + RESEND_API_KEY for the email step.

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Conservative month-only turn-13 rule — mirrors apps/web/lib/age.ts.
function isMinor(month: number, year: number): boolean {
  const now = new Date();
  let age = now.getFullYear() - year;
  if (now.getMonth() + 1 <= month) age--;
  return age < 13;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  try {
    const authHeader = req.headers.get("Authorization");

    // Resolve a real user from the bearer, if any. An anon-key bearer (signed-out
    // caller) resolves to no user here — that's the no-account signup path.
    let userId: string | null = null;
    if (authHeader) {
      const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        headers: { Authorization: authHeader, apikey: ANON_KEY },
      });
      if (userRes.ok) {
        const user = await userRes.json();
        userId = user.id ?? null;
      }
    }

    const { childName, birthMonth, birthYear, parentEmail } = await req.json();
    const name = String(childName ?? "").trim();
    const email = String(parentEmail ?? "").trim().toLowerCase();
    const month = Number(birthMonth);
    const year = Number(birthYear);

    if (!name) return json({ error: "Enter your first name" }, 400);
    if (!EMAIL_RE.test(email)) return json({ error: "Enter a valid parent email" }, 400);
    if (!Number.isInteger(month) || month < 1 || month > 12) return json({ error: "Invalid birth month" }, 400);
    if (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear()) {
      return json({ error: "Invalid birth year" }, 400);
    }
    if (!isMinor(month, year)) return json({ error: "Not available for this account" }, 400);

    const svc = {
      "Content-Type": "application/json",
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
    };

    // Authenticated case only: only a student self-signup (no parent yet) may
    // use this path. Unauthenticated callers have no account to check.
    if (userId) {
      const profileRes = await fetch(
        `${SUPABASE_URL}/rest/v1/users?id=eq.${userId}&select=role,parent_id`,
        { headers: svc },
      );
      const rows = await profileRes.json();
      const profile = Array.isArray(rows) ? rows[0] : null;
      if (!profile || profile.role !== "student" || profile.parent_id) {
        return json({ error: "Not available for this account" }, 400);
      }
    }

    const token = crypto.randomUUID();
    const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/pending_child_signup`, {
      method: "POST",
      headers: svc,
      body: JSON.stringify({
        token,
        child_name: name,
        birth_month: month,
        birth_year: year,
        parent_email: email,
      }),
    });
    if (!insertRes.ok) {
      console.error("pending insert failed:", await insertRes.text());
      return json({ error: "Could not send the request. Please try again." }, 500);
    }

    // Best-effort email — the request is already recorded.
    await fetch(`${SUPABASE_URL}/functions/v1/send-consent-email`, {
      method: "POST",
      headers: svc,
      body: JSON.stringify({ token, childName: name, parentEmail: email }),
    }).catch((err) => console.error("consent email invoke failed:", err));

    // Remove the child's provisional account, if one exists — no account
    // persists without consent.
    if (userId) {
      await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${userId}`, {
        method: "DELETE",
        headers: svc,
      });
    }

    return json({ ok: true });
  } catch (err) {
    console.error(err);
    return json({ error: String(err) }, 500);
  }
});
