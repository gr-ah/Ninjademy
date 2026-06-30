// Parental-consent email — sent when an under-13 asks a parent to approve their
// sign-up. Invoked from the createPendingChildSignup server action.
// Required env vars: RESEND_API_KEY (Supabase Dashboard → Settings → Edge Functions).
// Optional: FROM_EMAIL, SITE_URL.

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const FROM_EMAIL = Deno.env.get("FROM_EMAIL") ?? "noreply@ninjademy.com";
const SITE_URL = Deno.env.get("SITE_URL") ?? "https://ninjademy.com";

interface ConsentRequest {
  token: string;
  childName: string;
  parentEmail: string;
}

Deno.serve(async (req) => {
  try {
    const { token, childName, parentEmail }: ConsentRequest = await req.json();
    if (!token || !parentEmail) {
      return new Response(JSON.stringify({ error: "Missing token or parentEmail" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const link = `${SITE_URL}/consent/${token}`;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: parentEmail,
        subject: `${childName || "Your child"} wants to join Ninjademy`,
        html: buildEmailHtml(childName, link),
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

function buildEmailHtml(childName: string, link: string): string {
  const who = childName ? `${childName}` : "A child";
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="background:#0a0a0a;color:#e5e5e5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;padding:32px;max-width:520px;margin:0 auto">
  <h1 style="font-size:18px;font-weight:600;color:#4ade80;margin:0 0 12px">Approve a Ninjademy account</h1>
  <p style="font-size:14px;color:#e5e5e5;margin:0 0 16px">
    ${who} asked to join Ninjademy, a learning game for kids. Because they're under 13,
    we need a parent or guardian to approve and set up their account.
  </p>
  <p style="margin:0 0 24px">
    <a href="${link}" style="display:inline-block;background:#22c55e;color:#fff;font-weight:700;font-size:15px;text-decoration:none;padding:12px 24px;border-radius:999px">
      Review &amp; approve
    </a>
  </p>
  <p style="font-size:12px;color:#737373;margin:0 0 4px">This link expires in 7 days.</p>
  <p style="font-size:12px;color:#525252;margin:0">
    If you weren't expecting this, you can ignore this email — no account will be created.
  </p>
</body>
</html>`;
}
