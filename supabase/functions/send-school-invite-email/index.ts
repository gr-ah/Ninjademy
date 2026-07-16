// Co-teacher invite email — sent when a school owner invites another
// educator to join their school. Invoked from inviteStaffMember.
// Required env vars: RESEND_API_KEY (Supabase Dashboard → Settings → Edge Functions).
// Optional: FROM_EMAIL, SITE_URL.

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const FROM_EMAIL = Deno.env.get("FROM_EMAIL") ?? "noreply@ninjademy.com";
const SITE_URL = Deno.env.get("SITE_URL") ?? "https://ninjademy.ca";

interface InviteRequest {
  token: string;
  schoolName: string;
  email: string;
}

Deno.serve(async (req) => {
  try {
    const { token, schoolName, email }: InviteRequest = await req.json();
    if (!token || !email) {
      return new Response(JSON.stringify({ error: "Missing token or email" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const link = `${SITE_URL}/educator-invite/${token}`;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: email,
        subject: `You're invited to co-teach on Ninjademy`,
        html: buildEmailHtml(schoolName, link),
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

function buildEmailHtml(schoolName: string, link: string): string {
  const school = escapeHtml(schoolName || "a school");
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="background:#0a0a0a;color:#e5e5e5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;padding:32px;max-width:520px;margin:0 auto">
  <h1 style="font-size:18px;font-weight:600;color:#4ade80;margin:0 0 12px">Join ${school} on Ninjademy</h1>
  <p style="font-size:14px;color:#e5e5e5;margin:0 0 16px">
    You've been invited to co-teach at ${school} on Ninjademy, a learning game for kids. Accept the
    invite to help manage classes and student rosters.
  </p>
  <p style="margin:0 0 24px">
    <a href="${link}" style="display:inline-block;background:#22c55e;color:#fff;font-weight:700;font-size:15px;text-decoration:none;padding:12px 24px;border-radius:999px">
      Accept invite
    </a>
  </p>
  <p style="font-size:12px;color:#737373;margin:0 0 4px">This link expires in 7 days.</p>
  <p style="font-size:12px;color:#525252;margin:0">
    If you weren't expecting this, you can ignore this email.
  </p>
</body>
</html>`;
}
