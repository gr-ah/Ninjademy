import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  css: {
    postcss: { plugins: [] }, // skip postcss.config.mjs in test env
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    css: false,
    include: ["__tests__/**/*.{test,spec}.{ts,tsx}"],
    server: {
      deps: {
        inline: ["react-dom", "@testing-library/react", "@testing-library/user-event"],
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
      "@ninjademy/types": path.resolve(__dirname, "../../packages/types/src/index.ts"),
    },
  },
});
