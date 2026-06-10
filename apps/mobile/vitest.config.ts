import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    globals: true,
    passWithNoTests: true,
    setupFiles: ["./vitest.setup.ts"],
    server: {
      deps: {
        // These expo packages ship TypeScript source as their main entry,
        // so Vitest must transform them rather than loading them as-is.
        inline: [/expo-modules-core/, /expo-haptics/, /expo-status-bar/],
      },
    },
  },
});
