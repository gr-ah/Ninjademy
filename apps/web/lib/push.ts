import type { Subject } from "@ninjademy/types";
import { createAdminClient } from "./supabase-admin";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

interface PushTicket {
  status: string;
  details?: { error?: string };
}

// Fire-and-forget: runs via after() in the answer route — must never throw.
export async function sendLevelUpPush(
  userId: string,
  subject: Subject,
  newLevel: number
): Promise<void> {
  try {
    const admin = createAdminClient();
    const { data: tokens, error } = (await admin
      .from("push_tokens")
      .select("token")
      .eq("user_id", userId)) as { data: { token: string }[] | null; error: { message: string } | null };
    if (error || !tokens?.length) return;

    const messages = tokens.map(({ token }) => ({
      to: token,
      title: "Level up!",
      body: `You reached level ${newLevel} in ${subject}!`,
      data: { subject },
    }));

    const res = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(messages),
    });
    if (!res.ok) {
      console.error("Level-up push failed:", await res.text());
      return;
    }

    const { data: tickets } = (await res.json()) as { data?: PushTicket[] };
    const dead = (tickets ?? [])
      .map((t, i) =>
        t.details?.error === "DeviceNotRegistered" ? tokens[i]?.token : undefined
      )
      .filter((t): t is string => Boolean(t));
    if (dead.length > 0) {
      await admin.from("push_tokens").delete().in("token", dead);
    }
  } catch (err) {
    console.error("Level-up push failed:", err);
  }
}
