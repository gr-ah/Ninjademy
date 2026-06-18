import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
      "@ninjademy/types": path.resolve(__dirname, "../../packages/types/src/index.ts"),
    },
  },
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
