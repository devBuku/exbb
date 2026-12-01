// Runs before src/index.ts is imported. dotenv doesn't override values that
// are already present in process.env, so the real .env is never used.
process.env.NODE_ENV = "test";
process.env.PORT = "0";
process.env.JWT_SECRET = "test-secret";
process.env.DATABASE_URL = "postgresql://test:test@127.0.0.1:5432/test";
