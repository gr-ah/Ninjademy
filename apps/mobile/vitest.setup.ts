import { vi } from "vitest";

// expo-modules-core ships TS source and calls native APIs at module load time.
// Replace with a minimal stub so unit tests don't hit native module errors.
vi.mock("expo-modules-core", () => ({
  NativeModulesProxy: {},
  EventEmitter: class EventEmitter {
    addListener() {}
    removeListener() {}
    removeAllListeners() {}
    emit() {}
    listenerCount() { return 0; }
  },
  Platform: { OS: "ios" },
}));

vi.mock("expo-haptics", () => ({
  impactAsync: vi.fn().mockResolvedValue(undefined),
  ImpactFeedbackStyle: { Light: "LIGHT", Medium: "MEDIUM", Heavy: "HEAVY" },
}));

vi.mock("expo-status-bar", () => ({
  StatusBar: () => null,
  setStatusBarStyle: vi.fn(),
}));
