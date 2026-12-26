import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { "/api": "http://127.0.0.1:8000" },
  },
  test: {
    environment: "jsdom",
    setupFiles: "src/testSetup.ts",
    restoreMocks: true,
    // A fixed zone away from UTC, so tests catch local times sent without conversion.
    env: { TZ: "America/Denver" },
  },
});
