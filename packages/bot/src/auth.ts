import crypto from "node:crypto";

const SCRYPT_PREFIX = "scrypt";
const SCRYPT_KEYLEN = 64;
const SCRYPT_COST = 16384;
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLELIZATION = 1;
const MIN_PASSWORD_LENGTH = 12;

const DISALLOWED_DEFAULT_PASSWORDS = new Set([
  "opentrader",
  "password",
  "password123",
  "password1234",
  "admin",
  "admin123",
  "admin1234567",
  "changeme",
  "changeme1234",
  "root",
  "123456789012",
  "qwertyuiopas",
  "omniverse",
]);

/**
 * Hash a password using Node's built-in scrypt KDF with a random per-password salt.
 * Format: scrypt$<saltHex>$<derivedKeyHex>
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_COST,
    r: SCRYPT_BLOCK_SIZE,
    p: SCRYPT_PARALLELIZATION,
  });
  return `${SCRYPT_PREFIX}$${salt}$${derivedKey.toString("hex")}`;
}

/**
 * Verify a candidate password against a stored scrypt hash using constant-time comparison.
 */
export function verifyPasswordHash(password: string, storedHash: string): boolean {
  if (!password || typeof storedHash !== "string") return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== SCRYPT_PREFIX) return false;

  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex || expectedHex.length !== SCRYPT_KEYLEN * 2) return false;
  if (!/^[0-9a-f]+$/i.test(salt) || !/^[0-9a-f]+$/i.test(expectedHex)) return false;

  const derivedKey = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_COST,
    r: SCRYPT_BLOCK_SIZE,
    p: SCRYPT_PARALLELIZATION,
  });
  const expectedKey = Buffer.from(expectedHex, "hex");
  if (derivedKey.length !== expectedKey.length) return false;

  return crypto.timingSafeEqual(derivedKey, expectedKey);
}

/**
 * Reject empty, short, or known default passwords.
 */
export function isWeakOrDefaultPassword(password: string): boolean {
  const trimmed = password.trim();
  if (trimmed.length < MIN_PASSWORD_LENGTH) return true;
  if (DISALLOWED_DEFAULT_PASSWORDS.has(trimmed.toLowerCase())) return true;
  return false;
}

export interface RateLimitEntry {
  count: number;
  resetAt: number;
}

/**
 * Simple in-memory per-IP failed-authentication limiter.
 */
export class AuthRateLimiter {
  private attempts = new Map<string, RateLimitEntry>();
  private readonly maxEntries = 10_000;

  constructor(
    private readonly maxFailures = 10,
    private readonly windowMs = 15 * 60 * 1000,
  ) {}

  private pruneExpired(now: number): void {
    for (const [k, v] of this.attempts.entries()) {
      if (now >= v.resetAt) {
        this.attempts.delete(k);
      }
    }
  }

  isBlocked(key: string, now = Date.now()): boolean {
    const entry = this.attempts.get(key);
    if (!entry) return false;
    if (now >= entry.resetAt) {
      this.attempts.delete(key);
      return false;
    }
    return entry.count >= this.maxFailures;
  }

  recordFailure(key: string, now = Date.now()): void {
    const entry = this.attempts.get(key);
    if (!entry || now >= entry.resetAt) {
      if (this.attempts.size >= this.maxEntries) {
        this.pruneExpired(now);
      }
      if (this.attempts.size >= this.maxEntries) {
        const oldestKey = this.attempts.keys().next().value;
        if (oldestKey !== undefined) this.attempts.delete(oldestKey);
      }
      this.attempts.set(key, { count: 1, resetAt: now + this.windowMs });
      return;
    }
    entry.count += 1;
  }

  reset(key: string): void {
    this.attempts.delete(key);
  }

  size(): number {
    return this.attempts.size;
  }
}

export type AdminAuthenticator = {
  enabled: boolean;
  reason?: string;
  verify: (authorizationHeader: string | undefined, clientKey?: string) => boolean;
};

/**
 * Build a fail-closed admin authenticator from environment variables.
 * ADMIN_PASSWORD (12+ chars, non-default) is the primary required credential:
 * it is hashed with scrypt in memory on startup and deleted from process.env.
 * ADMIN_PASSWORD_HASH (scrypt$<saltHex>$<hashHex>) is strictly optional backward
 * compatibility. If present and invalid, authentication fails closed with a
 * non-secret diagnostic so malformed credentials are never accepted.
 */
export function createAdminAuthenticator(env: NodeJS.ProcessEnv = process.env): AdminAuthenticator {
  const rateLimiter = new AuthRateLimiter();
  const rawHash = env.ADMIN_PASSWORD_HASH?.trim();
  const configuredPlaintext = env.ADMIN_PASSWORD?.trim();

  // Safely strip symmetric surrounding quotes and normalize doubled "$$" escaping
  // commonly introduced by secret managers / Docker Compose / dotenv loaders.
  let configuredHash = rawHash;
  if (configuredHash) {
    if (
      (configuredHash.startsWith('"') && configuredHash.endsWith('"')) ||
      (configuredHash.startsWith("'") && configuredHash.endsWith("'"))
    ) {
      configuredHash = configuredHash.slice(1, -1).trim();
    }
    if (configuredHash.includes("$$")) {
      configuredHash = configuredHash.replaceAll("$$", "$");
    }
  }

  let passwordHash: string | null = null;
  let reason: string | undefined;

  if (configuredHash) {
    const parts = configuredHash.split("$");
    const validPrefix = parts[0] === SCRYPT_PREFIX;
    const validSalt = Boolean(parts[1]) && /^[0-9a-f]+$/i.test(parts[1]);
    const validHash =
      Boolean(parts[2]) && parts[2].length === SCRYPT_KEYLEN * 2 && /^[0-9a-f]+$/i.test(parts[2]);
    if (parts.length === 3 && validPrefix && validSalt && validHash) {
      passwordHash = configuredHash;
    } else if (configuredPlaintext && rawHash === configuredPlaintext) {
      reason =
        "Optional ADMIN_PASSWORD_HASH is set to a plaintext value matching ADMIN_PASSWORD instead of a scrypt$<saltHex>$<hashHex> hash. Delete ADMIN_PASSWORD_HASH from deployment environment settings so ADMIN_PASSWORD is used directly.";
    } else if (parts.length !== 3 || !validPrefix) {
      reason = `Optional ADMIN_PASSWORD_HASH format is invalid (expected scrypt$<saltHex>$<hashHex>, got ${parts.length} '$'-separated part(s)). Delete ADMIN_PASSWORD_HASH to use ADMIN_PASSWORD, or supply a valid scrypt hash.`;
    } else if (!validSalt) {
      reason =
        "Optional ADMIN_PASSWORD_HASH format is invalid (salt segment must be non-empty hexadecimal). Delete ADMIN_PASSWORD_HASH to use ADMIN_PASSWORD.";
    } else {
      reason = `Optional ADMIN_PASSWORD_HASH format is invalid (hash segment must be ${SCRYPT_KEYLEN * 2} hexadecimal characters). Delete ADMIN_PASSWORD_HASH to use ADMIN_PASSWORD.`;
    }
  } else if (configuredPlaintext) {
    if (isWeakOrDefaultPassword(configuredPlaintext)) {
      reason = `ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters and must not be a default/common password.`;
    } else {
      passwordHash = hashPassword(configuredPlaintext);
      // Remove plaintext password from runtime env after hashing into memory
      if (env === process.env) {
        delete process.env.ADMIN_PASSWORD;
      }
    }
  } else {
    reason = "ADMIN_PASSWORD is not set in the environment.";
  }

  if (!passwordHash) {
    return {
      enabled: false,
      reason,
      verify: () => false,
    };
  }

  return {
    enabled: true,
    verify: (authorizationHeader: string | undefined, clientKey = "unknown"): boolean => {
      if (!authorizationHeader || typeof authorizationHeader !== "string") {
        return false;
      }
      if (rateLimiter.isBlocked(clientKey)) {
        return false;
      }

      const candidate = authorizationHeader.startsWith("Bearer ")
        ? authorizationHeader.slice("Bearer ".length)
        : authorizationHeader;

      const valid = candidate.length > 0 && verifyPasswordHash(candidate, passwordHash);
      if (valid) {
        rateLimiter.reset(clientKey);
      } else {
        rateLimiter.recordFailure(clientKey);
      }
      return valid;
    },
  };
}
