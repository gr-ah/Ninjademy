import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { Platform } from "react-native";
import type { Router } from "expo-router";
import type { Subject } from "@ninjademy/types";
import { supabase } from "./supabase";
import { SUBJECTS } from "./subject-config";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function registerPushToken(userId: string): Promise<void> {
  let { status } = await Notifications.getPermissionsAsync();
  if (status === "undetermined") {
    ({ status } = await Notifications.requestPermissionsAsync());
  }
  if (status !== "granted") return;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Default",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  let token: string;
  try {
    const projectId = Constants.expoConfig?.extra?.["eas"]?.["projectId"] as string | undefined;
    ({ data: token } = await Notifications.getExpoPushTokenAsync(
      projectId !== undefined ? { projectId } : {}
    ));
  } catch (err) {
    // Simulators and builds without an EAS project ID can't get a push token.
    console.warn("Push token unavailable:", err);
    return;
  }

  const { error } = await supabase.from("push_tokens").upsert(
    {
      user_id: userId,
      token,
      platform: Platform.OS,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "token" }
  );
  if (error) console.warn("Push token registration failed:", error.message);
}

export function routeFromNotification(data: unknown, router: Router): void {
  const subject = (data as { subject?: string } | null)?.subject;
  if (subject && SUBJECTS.includes(subject as Subject)) {
    router.push({ pathname: "/(game)/[subject]", params: { subject } });
  } else {
    router.push("/(app)/");
  }
}
