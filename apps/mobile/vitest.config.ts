import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    globals: true,
    passWithNoTests: true,
    setupFiles: ["./vitest.setup.ts"],
    server: {
      deps: {
        // All expo-* packages may ship TypeScript source as their main entry.
        // Pattern matches resolved file paths (e.g. .../node_modules/expo-haptics/...).
        inline: [/node_modules[\\/]expo/],
      },
    },
  },
});
