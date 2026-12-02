import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    // The server reads these at import time. PORT=0 asks the OS for a free
    // port; dotenv won't override values already present in process.env.
    env: {
      PORT: "0",
      NODE_ENV: "test",
      JWT_SECRET: "test-secret",
    },
    testTimeout: 5000,
    hookTimeout: 5000,
  },
});
