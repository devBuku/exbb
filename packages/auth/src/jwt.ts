import jwt, { type SignOptions } from "jsonwebtoken";
import type { JWTPayload } from "./types";

const generateToken = function (
  payload: JWTPayload,
  secret: string,
  options?: SignOptions,
): string {
  return jwt.sign(payload, secret, { expiresIn: "7d", ...options });
};

const isJWTPayload = function (value: unknown): value is JWTPayload {
  return (
    typeof value === "object" &&
    value !== null &&
    "userId" in value &&
    typeof value.userId === "string"
  );
};

const verifyToken = function (
  token: string,
  secret: string,
): JWTPayload | null {
  try {
    const decoded: unknown = jwt.verify(token, secret);
    return isJWTPayload(decoded) ? decoded : null;
  } catch {
    return null;
  }
};

export type { JWTPayload } from "./types";
export { generateToken, verifyToken };
