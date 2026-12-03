import bcrypt from "bcryptjs";

const DEFAULT_COST = 12;

function getBcryptCost(): number {
  const raw = process.env.BCRYPT_COST;
  if (!raw) return DEFAULT_COST;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 4 || parsed > 15) {
    return DEFAULT_COST;
  }
  return parsed;
}

/**
 * Hash a plaintext password with bcrypt.
 */
export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, getBcryptCost());
}

/**
 * Verify a plaintext password against a bcrypt hash.
 */
export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/**
 * Check whether a stored password value is already a bcrypt hash.
 */
export function isHashed(value: string): boolean {
  return value.startsWith("$2");
}
