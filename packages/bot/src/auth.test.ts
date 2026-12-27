import { describe, expect, it } from "vitest";
import {
  AuthRateLimiter,
  createAdminAuthenticator,
  hashPassword,
  isWeakOrDefaultPassword,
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

  it("fails closed when neither ADMIN_PASSWORD nor ADMIN_PASSWORD_HASH is set", () => {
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

  it("authenticates pre-hashed ADMIN_PASSWORD_HASH without plaintext", () => {
    const pw = "PreHashed!Secret#2026";
    const hash = hashPassword(pw);
    const auth = createAdminAuthenticator({ ADMIN_PASSWORD_HASH: hash });
    expect(auth.enabled).toBe(true);
    expect(auth.verify(pw, "10.0.0.2")).toBe(true);
    expect(auth.verify("incorrect", "10.0.0.2")).toBe(false);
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
});
