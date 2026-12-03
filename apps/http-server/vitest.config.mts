import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    // The app reads these at import time. PORT=0 asks the OS for a free port;
    // dotenv won't override values already present in process.env.
    env: {
      NODE_ENV: "test",
      PORT: "0",
      JWT_SECRET: "test-secret",
      DATABASE_URL: "postgresql://test:test@127.0.0.1:5432/test",
      BCRYPT_COST: "4",
    },
    testTimeout: 5000,
    hookTimeout: 5000,
  },
});
