import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    fileParallelism: false,
    env: {
      DATABASE_URL: "file:./dev.db",
      AI_PROVIDER: "mock",
      WHATSAPP_MODE: "mock",
    },
  },
});
