// Runs before the server module is imported. dotenv doesn't override values
// that are already present in process.env, so the real .env is never used.
process.env.PORT = "0";
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret";
