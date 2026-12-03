function getEnv(key: string, defaultValue?: string): string {
  const value = process.env[key] ?? defaultValue;
  if (value === undefined) throw new Error(`${key} not found!`);
  return value;
}

export const PORT = getEnv("PORT", "3002");
export const NODE_ENV = getEnv("NODE_ENV", "development");
export const JWT_SECRET = getEnv("JWT_SECRET");
export const FRONTEND_URL = getEnv("FRONTEND_URL", "http://localhost:3000");

if (NODE_ENV !== "test" && JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters outside tests");
}
