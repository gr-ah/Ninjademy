// Weekly report Edge Function — sends parent summary emails every Sunday.
// Schedule via Supabase Dashboard → Edge Functions → Schedules: "0 8 * * 0"
// Required env vars: RESEND_API_KEY (set via Supabase Dashboard → Settings → Edge Functions)

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const FROM_EMAIL = Deno.env.get("FROM_EMAIL") ?? "reports@kidsonlinelearning.com";

interface ReportRow {
  parent_email: string;
  parent_name: string;
  child_id: string;
  child_name: string;
  child_email: string;
  subject: string | null;
  session_count: number;
  correct_count: number;
  total_count: number;
}

Deno.serve(async (_req) => {
  try {
    // Fetch weekly report data via RPC
    const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_weekly_report_data`, {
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

    const rows: ReportRow[] = await rpcRes.json();

    // Group by parent email → child → subjects
    const parentMap = new Map<string, {
      parentName: string;
      children: Map<string, { name: string; email: string; subjects: ReportRow[] }>;
    }>();

    for (const row of rows) {
      if (!parentMap.has(row.parent_email)) {
        parentMap.set(row.parent_email, { parentName: row.parent_name, children: new Map() });
      }
      const parent = parentMap.get(row.parent_email)!;
      if (!parent.children.has(row.child_id)) {
        parent.children.set(row.child_id, { name: row.child_name, email: row.child_email, subjects: [] });
      }
      if (row.subject) {
        parent.children.get(row.child_id)!.subjects.push(row);
      }
    }

    let sent = 0;
    let failed = 0;

    for (const [parentEmail, { parentName, children }] of parentMap) {
      const html = buildEmailHtml(parentName, children);
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${RESEND_API_KEY}`,
        },
        body: JSON.stringify({
          from: FROM_EMAIL,
          to: parentEmail,
          subject: "Your KOL Weekly Report",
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

function buildEmailHtml(
  parentName: string,
  children: Map<string, { name: string; email: string; subjects: ReportRow[] }>
): string {
  const childSections = [...children.values()].map(({ name, subjects }) => {
    if (!subjects.length) {
      return `<tr><td colspan="4" style="padding:8px 0;color:#737373;font-size:13px">${name} had no sessions this week.</td></tr>`;
    }
    const rows = subjects.map((s) => {
      const accuracy = s.total_count > 0 ? Math.round((s.correct_count / s.total_count) * 100) : 0;
      return `
        <tr>
          <td style="padding:6px 12px 6px 0;font-size:13px;color:#e5e5e5;text-transform:capitalize">${s.subject}</td>
          <td style="padding:6px 12px 6px 0;font-size:13px;color:#a3a3a3">${s.session_count}</td>
          <td style="padding:6px 12px 6px 0;font-size:13px;color:#a3a3a3">${s.total_count}</td>
          <td style="padding:6px 0;font-size:13px;color:${accuracy >= 70 ? "#4ade80" : accuracy >= 50 ? "#fbbf24" : "#f87171"}">${accuracy}%</td>
        </tr>`;
    }).join("");

    return `
      <tr><td colspan="4" style="padding:12px 0 4px;font-size:14px;font-weight:600;color:#f5f5f5">${name}</td></tr>
      <tr style="border-bottom:1px solid #262626">
        <th style="text-align:left;font-size:11px;color:#525252;padding-bottom:4px;font-weight:normal">Subject</th>
        <th style="text-align:left;font-size:11px;color:#525252;padding-bottom:4px;font-weight:normal">Sessions</th>
        <th style="text-align:left;font-size:11px;color:#525252;padding-bottom:4px;font-weight:normal">Questions</th>
        <th style="text-align:left;font-size:11px;color:#525252;padding-bottom:4px;font-weight:normal">Accuracy</th>
      </tr>
      ${rows}`;
  }).join("");

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="background:#0a0a0a;color:#e5e5e5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;padding:32px;max-width:520px;margin:0 auto">
  <h1 style="font-size:18px;font-weight:600;color:#4ade80;margin:0 0 4px">KOL Weekly Report</h1>
  <p style="font-size:13px;color:#737373;margin:0 0 24px">Hi ${parentName}, here's what your kids learned this week.</p>
  <table style="width:100%;border-collapse:collapse">
    ${childSections}
  </table>
  <p style="font-size:12px;color:#525252;margin:24px 0 0">
    View full progress at <a href="https://kidsonlinelearning.com/parent/dashboard" style="color:#4ade80">your parent dashboard</a>.
  </p>
</body>
</html>`;
}
