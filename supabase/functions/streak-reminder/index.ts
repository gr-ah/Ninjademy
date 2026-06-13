// Streak reminder Edge Function — nudges players who practiced yesterday but
// not yet today, via Expo push.
// Schedule via Supabase Dashboard → Edge Functions → Schedules: "0 17 * * *"
// No extra env vars — uses the platform-provided SUPABASE_URL / service role key.

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const CHUNK_SIZE = 100;

interface TargetRow {
  user_id: string;
  name: string;
  token: string;
  last_subject: string;
}

interface PushTicket {
  status: string;
  details?: { error?: string };
}

Deno.serve(async (_req) => {
  try {
    const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_streak_reminder_targets`, {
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

    const targets: TargetRow[] = await rpcRes.json();

    let sent = 0;
    let failed = 0;
    const deadTokens: string[] = [];

    for (let i = 0; i < targets.length; i += CHUNK_SIZE) {
      const chunk = targets.slice(i, i + CHUNK_SIZE);
      const messages = chunk.map((t) => ({
        to: t.token,
        title: "Keep your streak alive!",
        body: `${t.name}, you played ${t.last_subject} yesterday — don't break the chain.`,
        data: { subject: t.last_subject },
      }));

      const res = await fetch(EXPO_PUSH_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(messages),
      });

      if (!res.ok) {
        console.error("Expo push failed:", await res.text());
        failed += chunk.length;
        continue;
      }

      // Immediate tickets only; async receipt polling is a Phase 2 refinement.
      const { data: tickets } = (await res.json()) as { data?: PushTicket[] };
      (tickets ?? []).forEach((ticket, idx) => {
        if (ticket.status === "ok") {
          sent++;
        } else {
          failed++;
          if (ticket.details?.error === "DeviceNotRegistered") {
            deadTokens.push(chunk[idx].token);
          }
        }
      });
    }

    if (deadTokens.length > 0) {
      const del = await fetch(
        `${SUPABASE_URL}/rest/v1/push_tokens?token=in.(${deadTokens.map((t) => `"${t}"`).join(",")})`,
        {
          method: "DELETE",
          headers: {
            "Authorization": `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
            "apikey": SUPABASE_SERVICE_ROLE_KEY,
          },
        }
      );
      if (!del.ok) console.error("Token prune failed:", await del.text());
    }

    return new Response(JSON.stringify({ sent, failed, pruned: deadTokens.length }), {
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
