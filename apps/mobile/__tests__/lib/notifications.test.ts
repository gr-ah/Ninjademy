import { describe, it, expect, beforeEach, vi } from "vitest";
import * as Notifications from "expo-notifications";
import type { Router } from "expo-router";
import { registerPushToken, routeFromNotification } from "@/lib/notifications";
import { supabase } from "@/lib/supabase";

const { upsertMock } = vi.hoisted(() => ({
  upsertMock: vi.fn().mockResolvedValue({ error: null }),
}));

vi.mock("expo-notifications", () => ({
  setNotificationHandler: vi.fn(),
  getPermissionsAsync: vi.fn(),
  requestPermissionsAsync: vi.fn(),
  getExpoPushTokenAsync: vi.fn(),
  setNotificationChannelAsync: vi.fn(),
  AndroidImportance: { DEFAULT: 3 },
}));

vi.mock("expo-constants", () => ({
  default: { expoConfig: { extra: { eas: { projectId: "proj-1" } } } },
}));

vi.mock("react-native", () => ({ Platform: { OS: "ios" } }));

vi.mock("@/lib/supabase", () => ({
  supabase: { from: vi.fn(() => ({ upsert: upsertMock })) },
}));

const permissionsMock = vi.mocked(Notifications.getPermissionsAsync);
const requestMock = vi.mocked(Notifications.requestPermissionsAsync);
const tokenMock = vi.mocked(Notifications.getExpoPushTokenAsync);

beforeEach(() => {
  vi.clearAllMocks();
  upsertMock.mockResolvedValue({ error: null });
});

describe("registerPushToken", () => {
  it("does nothing when permission is denied", async () => {
    permissionsMock.mockResolvedValue({ status: "denied" } as never);
    await registerPushToken("user-1");
    expect(tokenMock).not.toHaveBeenCalled();
    expect(upsertMock).not.toHaveBeenCalled();
  });

  it("requests permission when undetermined, then registers", async () => {
    permissionsMock.mockResolvedValue({ status: "undetermined" } as never);
    requestMock.mockResolvedValue({ status: "granted" } as never);
    tokenMock.mockResolvedValue({ data: "ExponentPushToken[abc]" } as never);

    await registerPushToken("user-1");

    expect(tokenMock).toHaveBeenCalledWith({ projectId: "proj-1" });
    expect(supabase.from).toHaveBeenCalledWith("push_tokens");
    expect(upsertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "user-1",
        token: "ExponentPushToken[abc]",
        platform: "ios",
      }),
      { onConflict: "token" }
    );
  });

  it("bails quietly when the push token is unavailable (simulator)", async () => {
    permissionsMock.mockResolvedValue({ status: "granted" } as never);
    tokenMock.mockRejectedValue(new Error("no EAS project"));
    await expect(registerPushToken("user-1")).resolves.toBeUndefined();
    expect(upsertMock).not.toHaveBeenCalled();
  });
});

describe("routeFromNotification", () => {
  function makeRouter() {
    return { push: vi.fn() } as unknown as Router;
  }

  it("routes to the game screen for a valid subject", () => {
    const router = makeRouter();
    routeFromNotification({ subject: "math" }, router);
    expect(router.push).toHaveBeenCalledWith({
      pathname: "/(game)/[subject]",
      params: { subject: "math" },
    });
  });

  it("falls back to the dashboard for unknown or missing subjects", () => {
    const router = makeRouter();
    routeFromNotification({ subject: "astrology" }, router);
    routeFromNotification(null, router);
    expect(router.push).toHaveBeenNthCalledWith(1, "/(app)/");
    expect(router.push).toHaveBeenNthCalledWith(2, "/(app)/");
  });
});
