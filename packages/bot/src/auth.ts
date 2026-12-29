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

export const SESSION_COOKIE_NAME = "omniverse_session";
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours absolute expiration
const MAX_ACTIVE_SESSIONS = 100;

export interface AdminSessionRecord {
  id: string;
  createdAt: number;
  expiresAt: number;
  lastSeenAt: number;
  clientKey: string;
}

export interface AdminLoginResult {
  ok: boolean;
  sessionId?: string;
  expiresAt?: number;
  code?: "ADMIN_AUTH_DISABLED" | "RATE_LIMITED" | "INVALID_PASSWORD";
  error?: string;
}

export type AdminAuthenticator = {
  enabled: boolean;
  reason?: string;
  verify: (authorizationHeader: string | undefined, clientKey?: string) => boolean;
  loginWithPassword: (password: string, clientKey?: string) => AdminLoginResult;
  verifySession: (sessionId: string | undefined) => { valid: boolean; expiresAt?: number };
  revokeSession: (sessionId: string | undefined) => boolean;
  verifyRequest: (
    headers: { authorization?: string | string[]; cookie?: string | string[] },
    clientKey?: string,
  ) => { authenticated: boolean; via: "COOKIE" | "BEARER" | "NONE"; expiresAt?: number };
  activeSessionCount: () => number;
};

/**
 * Parse a specific cookie value from a raw HTTP Cookie header safely.
 */
export function parseCookieValue(cookieHeader: string | string[] | undefined, name: string): string | undefined {
  const raw = Array.isArray(cookieHeader) ? cookieHeader.join("; ") : cookieHeader;
  if (!raw || typeof raw !== "string") return undefined;
  const parts = raw.split(";");
  for (const part of parts) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    if (key === name) {
      const value = part.slice(eq + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

/**
 * Build Set-Cookie header for an HttpOnly, SameSite=Strict admin session cookie.
 * Adds Secure attribute automatically over HTTPS or when FORCE_SECURE_COOKIE=true.
 */
export function buildSessionCookieHeader(sessionId: string, expiresAtMs: number, isSecure: boolean): string {
  const maxAge = Math.max(1, Math.floor((expiresAtMs - Date.now()) / 1000));
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(sessionId)}`,
    "Path=/",
    `Max-Age=${maxAge}`,
    "HttpOnly",
    "SameSite=Strict",
  ];
  if (isSecure) attrs.push("Secure");
  return attrs.join("; ");
}

export function buildClearSessionCookieHeader(isSecure: boolean): string {
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "Max-Age=0",
    "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
    "HttpOnly",
    "SameSite=Strict",
  ];
  if (isSecure) attrs.push("Secure");
  return attrs.join("; ");
}

/**
 * Build a fail-closed admin authenticator from ADMIN_PASSWORD only.
 * ADMIN_PASSWORD (12+ chars, non-default) is the sole administrator credential:
 * it is hashed with scrypt in memory on startup and deleted from process.env.
 * If ADMIN_PASSWORD is missing, short, or weak/default, authentication fails closed.
 */
export function createAdminAuthenticator(env: NodeJS.ProcessEnv = process.env): AdminAuthenticator {
  const rateLimiter = new AuthRateLimiter();
  const sessions = new Map<string, AdminSessionRecord>();
  const configuredPlaintext = env.ADMIN_PASSWORD?.trim();

  let passwordHash: string | null = null;
  let reason: string | undefined;

  if (!configuredPlaintext) {
    reason = "ADMIN_PASSWORD is not set in the environment.";
  } else if (isWeakOrDefaultPassword(configuredPlaintext)) {
    reason = `ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters and must not be a default/common password.`;
  } else {
    passwordHash = hashPassword(configuredPlaintext);
    // Remove plaintext password from runtime env after hashing into memory
    if (env === process.env) {
      delete process.env.ADMIN_PASSWORD;
    }
  }

  const pruneSessions = (now = Date.now()) => {
    for (const [id, rec] of sessions.entries()) {
      if (now >= rec.expiresAt) {
        sessions.delete(id);
      }
    }
    while (sessions.size >= MAX_ACTIVE_SESSIONS) {
      const oldest = sessions.keys().next().value;
      if (oldest === undefined) break;
      sessions.delete(oldest);
    }
  };

  if (!passwordHash) {
    return {
      enabled: false,
      reason,
      verify: () => false,
      loginWithPassword: () => ({
        ok: false,
        code: "ADMIN_AUTH_DISABLED",
        error: reason || "Administrator authorization is disabled (ADMIN_PASSWORD not configured or weak).",
      }),
      verifySession: () => ({ valid: false }),
      revokeSession: () => false,
      verifyRequest: () => ({ authenticated: false, via: "NONE" }),
      activeSessionCount: () => 0,
    };
  }

  const verifyBearer = (authorizationHeader: string | undefined, clientKey = "unknown"): boolean => {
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
  };

  const verifySession = (sessionId: string | undefined): { valid: boolean; expiresAt?: number } => {
    if (!sessionId || typeof sessionId !== "string" || sessionId.length < 16) {
      return { valid: false };
    }
    const rec = sessions.get(sessionId);
    if (!rec) return { valid: false };
    const now = Date.now();
    if (now >= rec.expiresAt) {
      sessions.delete(sessionId);
      return { valid: false };
    }
    rec.lastSeenAt = now;
    return { valid: true, expiresAt: rec.expiresAt };
  };

  return {
    enabled: true,
    verify: verifyBearer,
    loginWithPassword: (password: string, clientKey = "unknown"): AdminLoginResult => {
      if (rateLimiter.isBlocked(clientKey)) {
        return {
          ok: false,
          code: "RATE_LIMITED",
          error: "Too many failed authorization attempts. Please wait 15 minutes before trying again.",
        };
      }
      if (!password || typeof password !== "string" || !verifyPasswordHash(password, passwordHash)) {
        rateLimiter.recordFailure(clientKey);
        return {
          ok: false,
          code: "INVALID_PASSWORD",
          error: "Incorrect authorization password.",
        };
      }
      rateLimiter.reset(clientKey);
      const now = Date.now();
      pruneSessions(now);
      const sessionId = crypto.randomBytes(32).toString("base64url");
      const expiresAt = now + SESSION_TTL_MS;
      sessions.set(sessionId, {
        id: sessionId,
        createdAt: now,
        expiresAt,
        lastSeenAt: now,
        clientKey,
      });
      return { ok: true, sessionId, expiresAt };
    },
    verifySession,
    revokeSession: (sessionId: string | undefined): boolean => {
      if (!sessionId || typeof sessionId !== "string") return false;
      return sessions.delete(sessionId);
    },
    verifyRequest: (headers, clientKey = "unknown") => {
      const cookieSid = parseCookieValue(headers.cookie, SESSION_COOKIE_NAME);
      if (cookieSid) {
        const s = verifySession(cookieSid);
        if (s.valid) {
          return { authenticated: true, via: "COOKIE", expiresAt: s.expiresAt };
        }
      }
      const authHeader = Array.isArray(headers.authorization) ? headers.authorization[0] : headers.authorization;
      if (authHeader && verifyBearer(authHeader, clientKey)) {
        return { authenticated: true, via: "BEARER" };
      }
      return { authenticated: false, via: "NONE" };
    },
    activeSessionCount: () => {
      pruneSessions();
      return sessions.size;
    },
  };
}
