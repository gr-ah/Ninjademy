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

// In-memory stand-in for the native MMKV store.
vi.mock("react-native-mmkv", () => ({
  MMKV: class MMKV {
    private store = new Map<string, string>();
    set(key: string, value: string | number | boolean) {
      this.store.set(key, String(value));
    }
    getString(key: string) {
      return this.store.get(key);
    }
    delete(key: string) {
      this.store.delete(key);
    }
    clearAll() {
      this.store.clear();
    }
  },
}));

vi.mock("@react-native-community/netinfo", () => ({
  default: {
    addEventListener: vi.fn(() => () => {}),
    fetch: vi.fn().mockResolvedValue({ isConnected: true, isInternetReachable: true }),
  },
}));
