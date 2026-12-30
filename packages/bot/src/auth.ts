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
const MAX_REVOKED_SESSIONS = 1_000;
const SESSION_TOKEN_VERSION = 1;

export type SameSiteMode = "Strict" | "Lax" | "None";

export interface SessionCookiePolicy {
  sameSite: SameSiteMode;
  secure: boolean;
  partitioned: boolean;
}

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

export interface AdminAuthenticatorOptions {
  sessionTtlMs?: number;
  now?: () => number;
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
 * Resolve consistent, secure session cookie attributes for the current transport & environment:
 * - Over HTTPS (production Cloud Run, Google AI Studio cross-site preview iframe):
 *   defaults to SameSite=None; Secure; Partitioned (CHIPS) so cookies work reliably
 *   inside cross-site HTTPS iframes AND standalone HTTPS tabs while remaining partitioned
 *   per top-level site. Operators may override via COOKIE_SAME_SITE=Strict|Lax|None.
 * - Over plain HTTP (local dev http://localhost:3000):
 *   never emits SameSite=None without Secure (rejected by browsers); defaults to SameSite=Lax.
 */
export function resolveSessionCookiePolicy(
  isSecure: boolean,
  env: NodeJS.ProcessEnv = process.env,
): SessionCookiePolicy {
  const configured = env.COOKIE_SAME_SITE?.trim().toLowerCase();
  if (!isSecure) {
    if (configured === "strict") {
      return { sameSite: "Strict", secure: false, partitioned: false };
    }
    return { sameSite: "Lax", secure: false, partitioned: false };
  }
  if (configured === "strict") {
    return { sameSite: "Strict", secure: true, partitioned: false };
  }
  if (configured === "lax") {
    return { sameSite: "Lax", secure: true, partitioned: false };
  }
  return { sameSite: "None", secure: true, partitioned: true };
}

/**
 * Build Set-Cookie header for an HttpOnly signed admin session cookie.
 * Uses consistent Path=/, HttpOnly, SameSite, Secure, and Partitioned attributes.
 */
export function buildSessionCookieHeader(
  sessionId: string,
  expiresAtMs: number,
  isSecure: boolean,
  env: NodeJS.ProcessEnv = process.env,
): string {
  const maxAge = Math.max(1, Math.floor((expiresAtMs - Date.now()) / 1000));
  const policy = resolveSessionCookiePolicy(isSecure, env);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(sessionId)}`,
    "Path=/",
    `Max-Age=${maxAge}`,
    "HttpOnly",
    `SameSite=${policy.sameSite}`,
  ];
  if (policy.secure) attrs.push("Secure");
  if (policy.partitioned) attrs.push("Partitioned");
  return attrs.join("; ");
}

/**
 * Build Set-Cookie header to clear the admin session cookie with matching attributes.
 */
export function buildClearSessionCookieHeader(
  isSecure: boolean,
  env: NodeJS.ProcessEnv = process.env,
): string {
  const policy = resolveSessionCookiePolicy(isSecure, env);
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "Max-Age=0",
    "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
    "HttpOnly",
    `SameSite=${policy.sameSite}`,
  ];
  if (policy.secure) attrs.push("Secure");
  if (policy.partitioned) attrs.push("Partitioned");
  return attrs.join("; ");
}

interface ParsedSessionPayload {
  v: number;
  jti: string;
  iat: number;
  exp: number;
}

/**
 * Build a fail-closed admin authenticator from ADMIN_PASSWORD only.
 * ADMIN_PASSWORD (12+ chars, non-default) is the sole administrator credential:
 * it is hashed with scrypt in memory on startup and deleted from process.env.
 * Session cookies carry HMAC-SHA256 signed tokens with server-side expiration and revocation.
 * If ADMIN_PASSWORD is missing, short, or weak/default, authentication fails closed.
 */
export function createAdminAuthenticator(
  env: NodeJS.ProcessEnv = process.env,
  options: AdminAuthenticatorOptions = {},
): AdminAuthenticator {
  const effectiveTtlMs =
    typeof options.sessionTtlMs === "number" && Number.isFinite(options.sessionTtlMs) && options.sessionTtlMs > 0
      ? Math.floor(options.sessionTtlMs)
      : SESSION_TTL_MS;
  const getNow = typeof options.now === "function" ? options.now : () => Date.now();

  const rateLimiter = new AuthRateLimiter();
  const sessions = new Map<string, AdminSessionRecord>();
  const revokedSessions = new Map<string, number>();
  const configuredPlaintext = env.ADMIN_PASSWORD?.trim();
  const configuredSessionSecret = env.SESSION_SECRET?.trim();

  let passwordHash: string | null = null;
  let signingKey: Buffer | null = null;
  let reason: string | undefined;

  if (!configuredPlaintext) {
    reason = "ADMIN_PASSWORD is not set in the environment.";
  } else if (isWeakOrDefaultPassword(configuredPlaintext)) {
    reason = `ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters and must not be a default/common password.`;
  } else {
    passwordHash = hashPassword(configuredPlaintext);
    // Derive a dedicated 256-bit HMAC signing key via HKDF-SHA256 (domain-separated from password hashing).
    // Uses optional SESSION_SECRET if provided, otherwise deterministically derives from ADMIN_PASSWORD
    // so multi-instance deployments verify consistently without ever exposing secrets in cookies.
    const keyMaterial = configuredSessionSecret && configuredSessionSecret.length >= 16
      ? configuredSessionSecret
      : configuredPlaintext;
    signingKey = Buffer.from(
      crypto.hkdfSync(
        "sha256",
        Buffer.from(keyMaterial, "utf8"),
        Buffer.from("omniverse-session-salt-v1", "utf8"),
        Buffer.from("omniverse-admin-session-v1", "utf8"),
        32,
      ),
    );
    // Remove plaintext password from runtime env after hashing into memory
    if (env === process.env) {
      delete process.env.ADMIN_PASSWORD;
    }
  }

  const pruneSessions = (now = getNow()) => {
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

  const pruneRevoked = (now = getNow()) => {
    for (const [jti, exp] of revokedSessions.entries()) {
      if (now >= exp) {
        revokedSessions.delete(jti);
      }
    }
    while (revokedSessions.size >= MAX_REVOKED_SESSIONS) {
      const oldest = revokedSessions.keys().next().value;
      if (oldest === undefined) break;
      revokedSessions.delete(oldest);
    }
  };

  if (!passwordHash || !signingKey) {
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

  const activeSigningKey = signingKey;
  const activePasswordHash = passwordHash;

  const signSessionToken = (jti: string, iat: number, exp: number): string => {
    const payload: ParsedSessionPayload = { v: SESSION_TOKEN_VERSION, jti, iat, exp };
    const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
    const sigB64 = crypto.createHmac("sha256", activeSigningKey).update(payloadB64).digest("base64url");
    return `${payloadB64}.${sigB64}`;
  };

  const parseAndVerifyToken = (token: string | undefined): ParsedSessionPayload | null => {
    if (!token || typeof token !== "string" || token.length < 24 || token.length > 512) {
      return null;
    }
    const dotIdx = token.indexOf(".");
    if (dotIdx <= 0 || dotIdx !== token.lastIndexOf(".")) {
      return null;
    }
    const payloadB64 = token.slice(0, dotIdx);
    const sigB64 = token.slice(dotIdx + 1);
    if (!/^[A-Za-z0-9_-]+$/.test(payloadB64) || !/^[A-Za-z0-9_-]+$/.test(sigB64)) {
      return null;
    }

    const expectedSig = crypto.createHmac("sha256", activeSigningKey).update(payloadB64).digest();
    const providedSig = Buffer.from(sigB64, "base64url");
    if (expectedSig.length !== providedSig.length) {
      return null;
    }
    if (!crypto.timingSafeEqual(expectedSig, providedSig)) {
      return null;
    }

    try {
      const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as Partial<ParsedSessionPayload>;
      if (
        !parsed ||
        typeof parsed !== "object" ||
        parsed.v !== SESSION_TOKEN_VERSION ||
        typeof parsed.jti !== "string" ||
        parsed.jti.length < 16 ||
        parsed.jti.length > 64 ||
        typeof parsed.iat !== "number" ||
        !Number.isInteger(parsed.iat) ||
        typeof parsed.exp !== "number" ||
        !Number.isInteger(parsed.exp) ||
        parsed.exp <= parsed.iat ||
        parsed.exp - parsed.iat > effectiveTtlMs + 1000
      ) {
        return null;
      }
      return { v: parsed.v, jti: parsed.jti, iat: parsed.iat, exp: parsed.exp };
    } catch {
      return null;
    }
  };

  const verifyBearer = (authorizationHeader: string | undefined, clientKey = "unknown"): boolean => {
    if (!authorizationHeader || typeof authorizationHeader !== "string") {
      return false;
    }
    const now = getNow();
    if (rateLimiter.isBlocked(clientKey, now)) {
      return false;
    }

    const candidate = authorizationHeader.startsWith("Bearer ")
      ? authorizationHeader.slice("Bearer ".length)
      : authorizationHeader;

    const valid = candidate.length > 0 && verifyPasswordHash(candidate, activePasswordHash);
    if (valid) {
      rateLimiter.reset(clientKey);
    } else {
      rateLimiter.recordFailure(clientKey, now);
    }
    return valid;
  };

  const verifySession = (sessionToken: string | undefined): { valid: boolean; expiresAt?: number } => {
    const parsed = parseAndVerifyToken(sessionToken);
    if (!parsed) {
      return { valid: false };
    }
    const now = getNow();
    pruneRevoked(now);
    if (revokedSessions.has(parsed.jti)) {
      sessions.delete(parsed.jti);
      return { valid: false };
    }
    if (now >= parsed.exp || parsed.iat > now + 60_000) {
      sessions.delete(parsed.jti);
      return { valid: false };
    }

    const existing = sessions.get(parsed.jti);
    if (existing) {
      existing.lastSeenAt = now;
    } else {
      // Valid cryptographically signed session (e.g., from another replica sharing the same signing key)
      pruneSessions(now);
      sessions.set(parsed.jti, {
        id: parsed.jti,
        createdAt: parsed.iat,
        expiresAt: parsed.exp,
        lastSeenAt: now,
        clientKey: "verified-token",
      });
    }
    return { valid: true, expiresAt: parsed.exp };
  };

  return {
    enabled: true,
    verify: verifyBearer,
    loginWithPassword: (password: string, clientKey = "unknown"): AdminLoginResult => {
      const now = getNow();
      if (rateLimiter.isBlocked(clientKey, now)) {
        return {
          ok: false,
          code: "RATE_LIMITED",
          error: "Too many failed authorization attempts. Please wait 15 minutes before trying again.",
        };
      }
      if (!password || typeof password !== "string" || !verifyPasswordHash(password, activePasswordHash)) {
        rateLimiter.recordFailure(clientKey, now);
        return {
          ok: false,
          code: "INVALID_PASSWORD",
          error: "Incorrect authorization password.",
        };
      }
      rateLimiter.reset(clientKey);
      pruneSessions(now);
      pruneRevoked(now);
      const jti = crypto.randomBytes(16).toString("base64url");
      const expiresAt = now + effectiveTtlMs;
      const sessionToken = signSessionToken(jti, now, expiresAt);
      sessions.set(jti, {
        id: jti,
        createdAt: now,
        expiresAt,
        lastSeenAt: now,
        clientKey,
      });
      return { ok: true, sessionId: sessionToken, expiresAt };
    },
    verifySession,
    revokeSession: (sessionToken: string | undefined): boolean => {
      const parsed = parseAndVerifyToken(sessionToken);
      if (!parsed) return false;
      const now = getNow();
      pruneRevoked(now);
      if (revokedSessions.has(parsed.jti)) {
        sessions.delete(parsed.jti);
        return false;
      }
      const hadActive = sessions.delete(parsed.jti);
      revokedSessions.set(parsed.jti, parsed.exp);
      return hadActive || now < parsed.exp;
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
