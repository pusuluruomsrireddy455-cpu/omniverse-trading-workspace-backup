import { describe, expect, it } from "vitest";
import {
  AuthRateLimiter,
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  createAdminAuthenticator,
  hashPassword,
  isWeakOrDefaultPassword,
  parseCookieValue,
  resolveSessionCookiePolicy,
  SESSION_COOKIE_NAME,
  verifyPasswordHash,
} from "./auth.js";

describe("admin auth security", () => {
  it("hashes passwords with unique random salts and verifies in constant time", () => {
    const pw = "Str0ng!Trading#Pass2026";
    const h1 = hashPassword(pw);
    const h2 = hashPassword(pw);

    expect(h1.startsWith("scrypt$")).toBe(true);
    expect(h1).not.toContain(pw);
    expect(h1).not.toBe(h2);
    expect(verifyPasswordHash(pw, h1)).toBe(true);
    expect(verifyPasswordHash("wrong-password-1234", h1)).toBe(false);
    expect(verifyPasswordHash("", h1)).toBe(false);
  });

  it("rejects default and short passwords", () => {
    expect(isWeakOrDefaultPassword("")).toBe(true);
    expect(isWeakOrDefaultPassword("opentrader")).toBe(true);
    expect(isWeakOrDefaultPassword("OPENTRADER")).toBe(true);
    expect(isWeakOrDefaultPassword("password")).toBe(true);
    expect(isWeakOrDefaultPassword("short1!")).toBe(true);
    expect(isWeakOrDefaultPassword("Str0ng!Trading#Pass2026")).toBe(false);
  });

  it("fails closed when ADMIN_PASSWORD is not set", () => {
    const auth = createAdminAuthenticator({});
    expect(auth.enabled).toBe(false);
    expect(auth.verify(undefined, "127.0.0.1")).toBe(false);
    expect(auth.verify("", "127.0.0.1")).toBe(false);
    expect(auth.verify("opentrader", "127.0.0.1")).toBe(false);
  });

  it("refuses to enable admin access when ADMIN_PASSWORD is 'opentrader' or weak", () => {
    expect(createAdminAuthenticator({ ADMIN_PASSWORD: "opentrader" }).enabled).toBe(false);
    expect(createAdminAuthenticator({ ADMIN_PASSWORD: "password" }).enabled).toBe(false);
    expect(createAdminAuthenticator({ ADMIN_PASSWORD: "short" }).enabled).toBe(false);
  });

  it("authenticates valid strong ADMIN_PASSWORD and Bearer format", () => {
    const env: NodeJS.ProcessEnv = { ADMIN_PASSWORD: "Str0ng!Trading#Pass2026" };
    const auth = createAdminAuthenticator(env);
    expect(auth.enabled).toBe(true);
    expect(auth.verify("Str0ng!Trading#Pass2026", "10.0.0.1")).toBe(true);
    expect(auth.verify("Bearer Str0ng!Trading#Pass2026", "10.0.0.1")).toBe(true);
    expect(auth.verify("WrongPass!123456", "10.0.0.1")).toBe(false);
  });

  it("ignores stale ADMIN_PASSWORD_HASH completely when verifying ADMIN_PASSWORD", () => {
    const pw = "Str0ng!IgnoredHash#2026";
    // Missing ADMIN_PASSWORD must remain fail-closed even if stale hash var is present
    const missingWithStale = createAdminAuthenticator({ ADMIN_PASSWORD_HASH: hashPassword(pw) });
    expect(missingWithStale.enabled).toBe(false);
    expect(missingWithStale.verify(`Bearer ${pw}`, "10.0.0.2")).toBe(false);

    // Malformed or matching-plaintext stale hash var must NEVER disable valid ADMIN_PASSWORD
    const withMalformedStale = createAdminAuthenticator({
      ADMIN_PASSWORD: pw,
      ADMIN_PASSWORD_HASH: "malformed-plaintext-value",
    });
    expect(withMalformedStale.enabled).toBe(true);
    expect(withMalformedStale.verify(`Bearer ${pw}`, "10.0.0.2")).toBe(true);
    expect(withMalformedStale.verify("incorrect", "10.0.0.2")).toBe(false);

    const withMatchingPlaintextStale = createAdminAuthenticator({
      ADMIN_PASSWORD: pw,
      ADMIN_PASSWORD_HASH: pw,
    });
    expect(withMatchingPlaintextStale.enabled).toBe(true);
    expect(withMatchingPlaintextStale.verify(`Bearer ${pw}`, "10.0.0.3")).toBe(true);
    expect(withMatchingPlaintextStale.verify("incorrect", "10.0.0.3")).toBe(false);
  });

  it("blocks brute-force attempts after repeated failures", () => {
    const limiter = new AuthRateLimiter(3, 60_000);
    expect(limiter.isBlocked("ip1", 1000)).toBe(false);
    limiter.recordFailure("ip1", 1000);
    limiter.recordFailure("ip1", 1001);
    expect(limiter.isBlocked("ip1", 1002)).toBe(false);
    limiter.recordFailure("ip1", 1003);
    expect(limiter.isBlocked("ip1", 1004)).toBe(true);
    expect(limiter.isBlocked("ip1", 62_000)).toBe(false);
  });

  it("resolves secure HTTPS iframe-compatible cookie policy and plain HTTP local policy consistently", () => {
    // HTTPS default: SameSite=None; Secure; Partitioned for Google AI Studio iframe + standalone HTTPS
    const httpsDefault = resolveSessionCookiePolicy(true, {});
    expect(httpsDefault).toEqual({ sameSite: "None", secure: true, partitioned: true });
    const setHttps = buildSessionCookieHeader("tok.sig", Date.now() + 60_000, true, {});
    expect(setHttps).toContain("HttpOnly");
    expect(setHttps).toContain("Path=/");
    expect(setHttps).toContain("SameSite=None");
    expect(setHttps).toContain("Secure");
    expect(setHttps).toContain("Partitioned");
    const clearHttps = buildClearSessionCookieHeader(true, {});
    expect(clearHttps).toContain("Max-Age=0");
    expect(clearHttps).toContain("HttpOnly");
    expect(clearHttps).toContain("Path=/");
    expect(clearHttps).toContain("SameSite=None");
    expect(clearHttps).toContain("Secure");
    expect(clearHttps).toContain("Partitioned");

    // Explicit COOKIE_SAME_SITE=Strict override on HTTPS
    expect(resolveSessionCookiePolicy(true, { COOKIE_SAME_SITE: "Strict" })).toEqual({
      sameSite: "Strict",
      secure: true,
      partitioned: false,
    });

    // Plain HTTP local dev: never emits SameSite=None without Secure
    const httpDefault = resolveSessionCookiePolicy(false, {});
    expect(httpDefault).toEqual({ sameSite: "Lax", secure: false, partitioned: false });
    const setHttp = buildSessionCookieHeader("tok.sig", Date.now() + 60_000, false, { COOKIE_SAME_SITE: "None" });
    expect(setHttp).toContain("HttpOnly");
    expect(setHttp).toContain("Path=/");
    expect(setHttp).toContain("SameSite=Lax");
    expect(setHttp).not.toContain("Secure");
    expect(setHttp).not.toContain("Partitioned");
  });

  it("verifies signed session tokens across replicas, enforces expiration, rejects tampering, and invalidates on logout", () => {
    let clock = 1_700_000_000_000;
    const pw = "Str0ng!SignedSession#2026";
    const instanceA = createAdminAuthenticator({ ADMIN_PASSWORD: pw }, { sessionTtlMs: 5_000, now: () => clock });
    const instanceB = createAdminAuthenticator({ ADMIN_PASSWORD: pw }, { sessionTtlMs: 5_000, now: () => clock });
    const wrongSecretInstance = createAdminAuthenticator(
      { ADMIN_PASSWORD: "Different!Password#2026" },
      { sessionTtlMs: 5_000, now: () => clock },
    );

    const login = instanceA.loginWithPassword(pw, "10.0.0.5");
    expect(login.ok).toBe(true);
    const token = login.sessionId!;
    expect(token).toContain(".");
    expect(token).not.toContain(pw);

    // Server-side verification on issuing instance AND second replica sharing the same secret
    expect(instanceA.verifySession(token).valid).toBe(true);
    expect(instanceB.verifySession(token).valid).toBe(true);
    expect(wrongSecretInstance.verifySession(token).valid).toBe(false);

    // Cookie parsing round-trip preserves signed token verbatim
    const header = buildSessionCookieHeader(token, login.expiresAt!, true, {});
    expect(parseCookieValue(header, SESSION_COOKIE_NAME)).toBe(token);

    // Tampered payload, tampered signature, malformed tokens rejected
    const [payloadPart, sigPart] = token.split(".");
    const tamperedPayload = Buffer.from(
      JSON.stringify({ v: 1, jti: "forged-session-id-1234", iat: clock, exp: clock + 5_000 }),
      "utf8",
    ).toString("base64url");
    const tamperedSig = sigPart.slice(0, -2) + (sigPart.endsWith("AA") ? "BB" : "AA");
    expect(instanceA.verifySession(`${tamperedPayload}.${sigPart}`).valid).toBe(false);
    expect(instanceA.verifySession(`${payloadPart}.${tamperedSig}`).valid).toBe(false);
    expect(instanceA.verifySession("not-a-valid-token").valid).toBe(false);
    expect(instanceA.verifySession(`${payloadPart}.${sigPart}.extra`).valid).toBe(false);

    // Logout revokes immediately and blocks replay
    expect(instanceA.revokeSession(token)).toBe(true);
    expect(instanceA.verifySession(token).valid).toBe(false);
    expect(instanceA.revokeSession(token)).toBe(false);

    // Session expiration strictly enforced
    const login2 = instanceA.loginWithPassword(pw, "10.0.0.5");
    expect(login2.ok).toBe(true);
    expect(instanceA.verifySession(login2.sessionId).valid).toBe(true);
    clock += 5_001;
    expect(instanceA.verifySession(login2.sessionId).valid).toBe(false);
    expect(
      instanceA.verifyRequest({ cookie: `${SESSION_COOKIE_NAME}=${login2.sessionId}` }, "10.0.0.5").authenticated,
    ).toBe(false);
  });
});
