// Admin notification email — sent the moment a new school self-serve signs
// up, so a Ninjademy admin knows to go review/approve it via /admin/schools
// (see 074_school_approval.sql — schools start pending until approved).
// Invoked from createSchoolAndUpgrade.
// Required env vars: RESEND_API_KEY (Supabase Dashboard → Settings → Edge Functions).
// Optional: FROM_EMAIL, SITE_URL, ADMIN_NOTIFICATION_EMAIL.

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const FROM_EMAIL = Deno.env.get("FROM_EMAIL") ?? "noreply@ninjademy.com";
const SITE_URL = Deno.env.get("SITE_URL") ?? "https://ninjademy.ca";
const ADMIN_NOTIFICATION_EMAIL = Deno.env.get("ADMIN_NOTIFICATION_EMAIL") ?? "admin@ninjademy.ca";

interface SchoolSignupRequest {
  schoolName: string;
  creatorEmail: string;
}

Deno.serve(async (req) => {
  try {
    const { schoolName, creatorEmail }: SchoolSignupRequest = await req.json();
    if (!schoolName) {
      return new Response(JSON.stringify({ error: "Missing schoolName" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const link = `${SITE_URL}/admin/schools`;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: ADMIN_NOTIFICATION_EMAIL,
        subject: `New school signup: ${schoolName} — approval needed`,
        html: buildEmailHtml(schoolName, creatorEmail, link),
      }),
    });

    if (!res.ok) {
      console.error("Resend failed:", await res.text());
      return new Response(JSON.stringify({ error: "send_failed" }), {
        status: 502,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildEmailHtml(schoolName: string, creatorEmail: string, link: string): string {
  const school = escapeHtml(schoolName);
  const creator = escapeHtml(creatorEmail || "unknown");
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="background:#0a0a0a;color:#e5e5e5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;padding:32px;max-width:520px;margin:0 auto">
  <h1 style="font-size:18px;font-weight:600;color:#4ade80;margin:0 0 12px">New school signup: ${school}</h1>
  <p style="font-size:14px;color:#e5e5e5;margin:0 0 16px">
    ${creator} just created ${school} on Ninjademy. Students rostered into this school can't sign in or play
    until it's approved.
  </p>
  <p style="margin:0 0 24px">
    <a href="${link}" style="display:inline-block;background:#22c55e;color:#fff;font-weight:700;font-size:15px;text-decoration:none;padding:12px 24px;border-radius:999px">
      Review in admin
    </a>
  </p>
</body>
</html>`;
}
