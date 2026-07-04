// Daily reminder Edge Function — emails parents whose child hasn't practiced
// yet today. Distinct from streak-reminder (mobile push, "played yesterday
// but not today"): this fires any day the child simply hasn't played yet, so
// it should run late in the day rather than right after the mobile push.
// Schedule via Supabase Dashboard → Edge Functions → Schedules: "0 23 * * *"
// (23:00 UTC ≈ 7pm Eastern / 4pm Pacific — no per-user timezone support
// exists yet, same gap noted in get_streak_reminder_targets; this is a
// single-timezone-biased compromise, not a real fix.)
// Required env vars: RESEND_API_KEY (set via Supabase Dashboard → Settings → Edge Functions)

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const FROM_EMAIL = Deno.env.get("FROM_EMAIL") ?? "reports@ninjademy.com";

interface TargetRow {
  parent_email: string;
  parent_name: string;
  child_name: string;
}

Deno.serve(async (_req) => {
  try {
    const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_daily_parent_reminder_targets`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        "apikey": SUPABASE_SERVICE_ROLE_KEY,
      },
      body: "{}",
    });

    if (!rpcRes.ok) {
      throw new Error(`RPC failed: ${await rpcRes.text()}`);
    }

    const rows: TargetRow[] = await rpcRes.json();

    // Group by parent email — a parent with multiple kids who haven't played
    // gets one email listing all of them, not one email per child.
    const parentMap = new Map<string, { parentName: string; childNames: string[] }>();
    for (const row of rows) {
      if (!parentMap.has(row.parent_email)) {
        parentMap.set(row.parent_email, { parentName: row.parent_name, childNames: [] });
      }
      parentMap.get(row.parent_email)!.childNames.push(row.child_name);
    }

    let sent = 0;
    let failed = 0;

    for (const [parentEmail, { parentName, childNames }] of parentMap) {
      const html = buildEmailHtml(parentName, childNames);
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${RESEND_API_KEY}`,
        },
        body: JSON.stringify({
          from: FROM_EMAIL,
          to: parentEmail,
          subject: "A quick Ninjademy reminder",
          html,
        }),
      });
      if (res.ok) {
        sent++;
      } else {
        console.error(`Failed to send to ${parentEmail}:`, await res.text());
        failed++;
      }
    }

    return new Response(JSON.stringify({ sent, failed }), {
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

function buildEmailHtml(parentName: string, childNames: string[]): string {
  const names = childNames.length === 1
    ? childNames[0]
    : `${childNames.slice(0, -1).join(", ")} and ${childNames[childNames.length - 1]}`;
  const verb = childNames.length === 1 ? "hasn't" : "haven't";

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="background:#0a0a0a;color:#e5e5e5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;padding:32px;max-width:520px;margin:0 auto">
  <h1 style="font-size:18px;font-weight:600;color:#4ade80;margin:0 0 4px">Ninjademy Reminder</h1>
  <p style="font-size:13px;color:#e5e5e5;margin:0 0 8px">Hi ${parentName},</p>
  <p style="font-size:13px;color:#e5e5e5;margin:0 0 24px">${names} ${verb} practiced yet today — a quick session keeps the streak going.</p>
  <p style="font-size:12px;color:#525252;margin:0">
    View progress at <a href="https://ninjademy.ca/parent/dashboard" style="color:#4ade80">your parent dashboard</a>.
  </p>
</body>
</html>`;
}
