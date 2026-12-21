import crypto from "node:crypto";

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LEN = 64;

/**
 * Hash a plaintext password using scrypt with a unique random 16-byte salt.
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto
    .scryptSync(password, salt, KEY_LEN, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P })
    .toString("hex");
  return `scrypt:${SCRYPT_N}:${SCRYPT_R}:${SCRYPT_P}:${salt}:${derived}`;
}

/**
 * Constant-time password verification against a stored scrypt hash.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash) return false;
  const parts = storedHash.split(":");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, nStr, rStr, pStr, salt, expectedHex] = parts;
  const N = Number(nStr);
  const r = Number(rStr);
  const p = Number(pStr);
  if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p) || !salt || !expectedHex) {
    return false;
  }
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (expectedBuf.length !== KEY_LEN) return false;

  const derived = crypto.scryptSync(password, salt, KEY_LEN, { N, r, p });
  return crypto.timingSafeEqual(derived, expectedBuf);
}

/**
 * Generate a 256-bit cryptographically secure session token.
 * Only its SHA-256 hash is stored in PostgreSQL.
 */
export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashSessionToken(token: string): string {
  const secret = process.env.SESSION_SECRET || "";
  return crypto.createHash("sha256").update(`${secret}:${token}`).digest("hex");
}

/**
 * Generate a clean, URL-safe unique user ID from an evaluator's full name.
 * Example: "Rahul Kumar" -> "rahul_kumar_4821"
 */
export function slugifyNameForUserId(fullName: string): string {
  const slug = fullName
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32);
  return slug || "evaluator";
}

export function generateUniqueUserId(fullName: string, existingIds: Set<string> = new Set()): string {
  const base = slugifyNameForUserId(fullName);
  for (let attempt = 0; attempt < 50; attempt++) {
    const suffix = crypto.randomInt(1000, 10000);
    const candidate = `${base}_${suffix}`;
    if (!existingIds.has(candidate)) return candidate;
  }
  const hexSuffix = crypto.randomBytes(3).toString("hex");
  return `${base}_${hexSuffix}`;
}

/**
 * Generate a readable, secure temporary password/access code (avoiding ambiguous chars like 0/O, 1/l/I).
 * Example: "K7mP-9xQ4-Rt2W"
 */
export function generateTemporaryPassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const all = upper + lower + digits;

  const chars: string[] = [
    upper[crypto.randomInt(upper.length)],
    lower[crypto.randomInt(lower.length)],
    digits[crypto.randomInt(digits.length)],
  ];

  while (chars.length < 12) {
    chars.push(all[crypto.randomInt(all.length)]);
  }

  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return `${chars.slice(0, 4).join("")}-${chars.slice(4, 8).join("")}-${chars.slice(8, 12).join("")}`;
}
