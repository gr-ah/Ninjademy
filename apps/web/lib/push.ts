import type { Subject } from "@ninjademy/types";
import { createAdminClient } from "./supabase-admin";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

interface PushTicket {
  status: string;
  details?: { error?: string };
}

// Fire-and-forget: called via after() from the answer route — must never throw.
async function sendPush(
  userId: string,
  title: string,
  body: string,
  data: Record<string, unknown>
): Promise<void> {
  try {
    const admin = createAdminClient();
    const { data: tokens, error } = (await admin
      .from("push_tokens")
      .select("token")
      .eq("user_id", userId)) as { data: { token: string }[] | null; error: { message: string } | null };
    if (error || !tokens?.length) return;

    const messages = tokens.map(({ token }) => ({ to: token, title, body, data }));

    const res = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(messages),
    });
    if (!res.ok) {
      console.error("Push failed:", await res.text());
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
    console.error("Push failed:", err);
  }
}

export async function sendLevelUpPush(
  userId: string,
  subject: Subject,
  newLevel: number
): Promise<void> {
  await sendPush(userId, "Level up!", `You reached level ${newLevel} in ${subject}!`, { subject });
}

export async function sendBlackBeltAchievedPush(userId: string, subject: Subject): Promise<void> {
  await sendPush(
    userId,
    "🥋 Black Belt Achieved!",
    `You reached Black Belt in ${subject}! You're in the Hall of Fame.`,
    { subject, hallOfFame: true }
  );
}
