import { HTTP_STATUS } from "../constants/http";
import { ApiError } from "../utils/api-error";

function getEnv(key: string, defaultValue?: string): string {
  const value = process.env[key] ?? defaultValue;
  if (value === undefined) {
    throw new ApiError(HTTP_STATUS.INTERNAL_SERVER_ERROR, `${key} not found!`);
  }
  return value;
}

export const PORT = getEnv("PORT", "3001");
export const NODE_ENV = getEnv("NODE_ENV", "development");
export const JWT_SECRET = getEnv("JWT_SECRET");
export const DATABASE_URL = getEnv("DATABASE_URL");
export const FRONTEND_URL = getEnv("FRONTEND_URL", "http://localhost:3000");
export const COOKIE_DOMAIN = process.env.COOKIE_DOMAIN || undefined;

if (NODE_ENV !== "test" && JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters outside tests");
}
