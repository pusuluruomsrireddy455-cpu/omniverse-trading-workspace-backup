import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Fastify from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  createAdminAuthenticator,
  hashPassword,
  parseCookieValue,
  SESSION_COOKIE_NAME,
} from "../auth.js";
import { convertToInr, formatInr, formatOriginalCurrency } from "./currency.js";
import { registerOmniverseRoutes } from "./routes.js";
import { registerOmniverseUpgradeRoutes } from "./upgrade-routes.js";
import type { VerifiedQuote } from "./types.js";

const STRONG_PW = "OmniverseReleaseTest!2026#Secure";
const tempDirs: string[] = [];

function makeTempStatePath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "omni-override-test-"));
  tempDirs.push(dir);
  return path.join(dir, "state.json");
}

function extractCookiePair(setCookieHeader: string | string[] | undefined): string {
  const raw = Array.isArray(setCookieHeader) ? setCookieHeader[0] : setCookieHeader;
  expect(raw).toBeTruthy();
  return String(raw).split(";")[0];
}

afterEach(() => {
  for (const dir of tempDirs.splice(0, tempDirs.length)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("Final Release Override — Auth, Sessions & Security", () => {
  it("fails closed when ADMIN_PASSWORD is missing or ADMIN_PASSWORD_HASH alone is provided", () => {
    const emptyAuth = createAdminAuthenticator({});
    expect(emptyAuth.enabled).toBe(false);
    expect(emptyAuth.loginWithPassword(STRONG_PW, "t1").ok).toBe(false);
    expect(emptyAuth.verifyRequest({}, "t1").authenticated).toBe(false);

    const legacyHash = hashPassword(STRONG_PW);
    const hashOnlyAuth = createAdminAuthenticator({ ADMIN_PASSWORD_HASH: legacyHash });
    expect(hashOnlyAuth.enabled).toBe(false);
    expect(hashOnlyAuth.reason).toContain("ADMIN_PASSWORD");
    expect(hashOnlyAuth.loginWithPassword(STRONG_PW, "t2").ok).toBe(false);
  });

  it("rejects weak/default passwords fail-closed", () => {
    const weakAuth = createAdminAuthenticator({ ADMIN_PASSWORD: "password123" });
    expect(weakAuth.enabled).toBe(false);
    expect(weakAuth.loginWithPassword("password123", "t3").ok).toBe(false);
  });

  it("issues, verifies, revokes HttpOnly sessions and builds secure cookie headers", () => {
    const auth = createAdminAuthenticator({ ADMIN_PASSWORD: STRONG_PW });
    expect(auth.enabled).toBe(true);

    const bad = auth.loginWithPassword("wrong-password-1234", "client-a");
    expect(bad.ok).toBe(false);
    expect(auth.activeSessionCount()).toBe(0);

    const good = auth.loginWithPassword(STRONG_PW, "client-a");
    expect(good.ok).toBe(true);
    expect(good.sessionId).toBeTruthy();
    expect(good.expiresAt).toBeGreaterThan(Date.now());
    expect(auth.activeSessionCount()).toBe(1);

    const cookieHeader = buildSessionCookieHeader(good.sessionId!, good.expiresAt!, true);
    expect(cookieHeader).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(cookieHeader).toContain("HttpOnly");
    expect(cookieHeader).toContain("SameSite=Strict");
    expect(cookieHeader).toContain("Path=/");
    expect(cookieHeader).toContain("Secure");

    const parsed = parseCookieValue(cookieHeader, SESSION_COOKIE_NAME);
    expect(parsed).toBe(good.sessionId);

    expect(auth.verifySession(good.sessionId).valid).toBe(true);
    expect(auth.verifyRequest({ cookie: `${SESSION_COOKIE_NAME}=${good.sessionId}` }, "client-a").authenticated).toBe(true);

    expect(auth.revokeSession(good.sessionId)).toBe(true);
    expect(auth.verifySession(good.sessionId).valid).toBe(false);
    expect(auth.activeSessionCount()).toBe(0);

    const clearHeader = buildClearSessionCookieHeader(true);
    expect(clearHeader).toContain("Max-Age=0");
    expect(clearHeader).toContain("HttpOnly");
    expect(clearHeader).toContain("Secure");
  });

  it("enforces login/cookie/logout/429 rate-limit end-to-end across Fastify routes", async () => {
    const statePath = makeTempStatePath();
    process.env.PAPER_TRADING_ONLY = "true";
    process.env.OMNIVERSE_STATE_PATH = statePath;

    const app = Fastify();
    const adminAuth = createAdminAuthenticator({ ADMIN_PASSWORD: STRONG_PW });
    registerOmniverseRoutes(app, adminAuth);
    registerOmniverseUpgradeRoutes(app, adminAuth);
    await app.ready();

    try {
      // Unauthenticated callers are blocked on all protected routes
      for (const url of [
        "/api/omniverse/portfolio",
        "/api/omniverse/risk",
        "/api/omniverse/events",
        "/api/omniverse/performance",
        "/api/omniverse/india/portfolios",
        "/api/omniverse/india/watchlist",
        "/api/omniverse/brokers/status",
      ]) {
        const res = await app.inject({ method: "GET", url });
        expect(res.statusCode, `expected 401 on ${url}`).toBe(401);
      }

      // Wrong password returns 401 and sets no cookie
      const badLogin = await app.inject({
        method: "POST",
        url: "/api/omniverse/auth/login",
        payload: { password: "definitely-wrong-password" },
        remoteAddress: "10.0.0.10",
      });
      expect(badLogin.statusCode).toBe(401);
      expect(badLogin.headers["set-cookie"]).toBeUndefined();

      // Valid password over simulated HTTPS sets HttpOnly; SameSite=Strict; Secure cookie
      const loginRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/auth/login",
        headers: { "x-forwarded-proto": "https" },
        payload: { password: STRONG_PW },
        remoteAddress: "10.0.0.11",
      });
      expect(loginRes.statusCode).toBe(200);
      const rawCookie = Array.isArray(loginRes.headers["set-cookie"])
        ? loginRes.headers["set-cookie"][0]
        : String(loginRes.headers["set-cookie"]);
      expect(rawCookie).toContain("HttpOnly");
      expect(rawCookie).toContain("SameSite=Strict");
      expect(rawCookie).toContain("Secure");
      expect(rawCookie).not.toContain(STRONG_PW);

      const cookiePair = extractCookiePair(loginRes.headers["set-cookie"]);

      // Session endpoint confirms auth without exposing secret
      const sessRes = await app.inject({
        method: "GET",
        url: "/api/omniverse/auth/session",
        headers: { cookie: cookiePair },
      });
      expect(sessRes.statusCode).toBe(200);
      const sessBody = sessRes.json();
      expect(sessBody.authenticated).toBe(true);
      expect(sessBody.enabled).toBe(true);
      expect(JSON.stringify(sessBody)).not.toContain(STRONG_PW);

      // Cookie grants access to protected financial & Indian market routes
      const pfRes = await app.inject({
        method: "GET",
        url: "/api/omniverse/india/portfolios",
        headers: { cookie: cookiePair },
      });
      expect(pfRes.statusCode).toBe(200);
      const pfBody = pfRes.json();
      expect(pfBody.portfolios[0].isVirtualMoney).toBe(true);
      expect(pfBody.portfolios[0].initialCashInr).toBe(1_000_000);
      expect(pfBody.portfolios[0].equityInrFormatted).toBe("₹10,00,000.00");

      // Logout revokes session and clears cookie
      const logoutRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/auth/logout",
        headers: { cookie: cookiePair },
      });
      expect(logoutRes.statusCode).toBe(200);
      expect(String(logoutRes.headers["set-cookie"])).toContain("Max-Age=0");

      // Old cookie is immediately rejected
      const afterLogout = await app.inject({
        method: "GET",
        url: "/api/omniverse/portfolio",
        headers: { cookie: cookiePair },
      });
      expect(afterLogout.statusCode).toBe(401);

      // Brute-force protection returns 429 after repeated failures from same client (maxFailures = 10)
      let lastStatus = 0;
      for (let i = 0; i < 12; i += 1) {
        const res = await app.inject({
          method: "POST",
          url: "/api/omniverse/auth/login",
          payload: { password: `wrong-attempt-${i}-1234` },
          remoteAddress: "10.0.0.99",
        });
        lastStatus = res.statusCode;
        if (lastStatus === 429) break;
      }
      expect(lastStatus).toBe(429);
    } finally {
      await app.close();
      delete process.env.OMNIVERSE_STATE_PATH;
    }
  });
});

describe("Final Release Override — INR Formatting, FX & Watchlist", () => {
  it("formats INR values using en-IN grouping without inventing FX rates", () => {
    expect(formatInr(1_000_000)).toBe("₹10,00,000.00");
    expect(formatInr(25_450.75)).toBe("₹25,450.75");
    expect(formatInr(1_250)).toBe("₹1,250.00");
    expect(formatInr(null)).toBe("—");
    expect(formatOriginalCurrency(100, "USD")).toBe("$100.00");
    expect(formatOriginalCurrency(100, "INR")).toBe("₹100.00");

    // INR -> INR is exact identity (prevents double conversion)
    const id = convertToInr(1234.56, "INR");
    expect(id.available).toBe(true);
    expect(id.rateUsed).toBe(1);
    expect(id.inrAmount).toBe(1234.56);
    expect(id.inrFormatted).toBe("₹1,234.56");

    // Missing FX quote never fabricates a conversion rate
    const missing = convertToInr(100, "USD", null);
    expect(missing.available).toBe(false);
    expect(missing.inrAmount).toBeNull();
    expect(missing.rateUsed).toBeNull();
    expect(missing.inrFormatted).toBe("INR FX unavailable");

    // Verified FX quote converts accurately and retains provenance metadata
    const fxQuote: VerifiedQuote = {
      symbol: "USD/INR",
      exchange: "FOREX",
      provider: "TEST_VERIFIED_FX",
      price: 84.5,
      timestamp: Date.now(),
      dataAgeMs: 500,
      isStale: false,
      provenance: "DELAYED",
      marketStatus: "OPEN",
      currency: "INR",
    };
    const converted = convertToInr(100, "USD", fxQuote);
    expect(converted.available).toBe(true);
    expect(converted.inrAmount).toBe(8450);
    expect(converted.inrFormatted).toBe("₹8,450.00");
    expect(converted.fxSource).toBe("TEST_VERIFIED_FX");
    expect(converted.originalFormatted).toBe("$100.00");
  });

  it("supports persistent Indian watchlist add/dedupe/reject/remove and honest FX endpoint", async () => {
    const statePath = makeTempStatePath();
    process.env.PAPER_TRADING_ONLY = "true";
    process.env.OMNIVERSE_STATE_PATH = statePath;

    const app = Fastify();
    const adminAuth = createAdminAuthenticator({ ADMIN_PASSWORD: STRONG_PW });
    registerOmniverseRoutes(app, adminAuth);
    registerOmniverseUpgradeRoutes(app, adminAuth);
    await app.ready();

    try {
      const loginRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/auth/login",
        payload: { password: STRONG_PW },
      });
      const cookiePair = extractCookiePair(loginRes.headers["set-cookie"]);

      const initial = await app.inject({
        method: "GET",
        url: "/api/omniverse/india/watchlist",
        headers: { cookie: cookiePair },
      });
      expect(initial.statusCode).toBe(200);
      expect(Array.isArray(initial.json().watchlist)).toBe(true);

      const addRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/india/watchlist",
        headers: { cookie: cookiePair },
        payload: { symbol: "INFY.NS" },
      });
      expect(addRes.statusCode).toBe(200);
      expect(addRes.json().watchlist).toContain("INFY.NS");

      // Duplicate add is idempotent
      const dupRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/india/watchlist",
        headers: { cookie: cookiePair },
        payload: { symbol: "INFY.NS" },
      });
      expect(dupRes.statusCode).toBe(200);
      expect(dupRes.json().watchlist.filter((s: string) => s === "INFY.NS")).toHaveLength(1);

      // Non-Indian / unknown symbol rejected
      const badRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/india/watchlist",
        headers: { cookie: cookiePair },
        payload: { symbol: "FAKE.XX" },
      });
      expect(badRes.statusCode).toBe(400);

      // Remove works
      const delRes = await app.inject({
        method: "DELETE",
        url: "/api/omniverse/india/watchlist/INFY.NS",
        headers: { cookie: cookiePair },
      });
      expect(delRes.statusCode).toBe(200);
      expect(delRes.json().watchlist).not.toContain("INFY.NS");

      // FX endpoint responds honestly without throwing or fabricating values
      const fxRes = await app.inject({ method: "GET", url: "/api/omniverse/fx/usd-inr" });
      expect(fxRes.statusCode).toBe(200);
      const fxJson = fxRes.json();
      expect(typeof fxJson.available).toBe("boolean");
      expect(fxJson.pair).toBe("USD/INR");
      if (!fxJson.available) {
        expect(fxJson.rate).toBeNull();
      }
    } finally {
      await app.close();
      delete process.env.OMNIVERSE_STATE_PATH;
    }
  });

  it("enforces mandatory 25-second intro, exact auth gate text, hidden shell, and no skip button in UI assets", () => {
    const html = fs.readFileSync(path.resolve("app/omniverse-ui/index.html"), "utf8");
    const js = fs.readFileSync(path.resolve("app/omniverse-ui/app.js"), "utf8");

    // Screen 1
    expect(html).toContain('id="startup-intro-screen"');
    expect(html).toContain("8A34F132-3E14-4944-B782-A08332D2AA70_b13f83e8.png");
    expect(html).not.toMatch(/skip intro|continue to app/i);
    expect(js).toContain("INTRO_DURATION_MS = 25_000");

    // Screen 2 exact required wording
    expect(html).toContain("OMNIVERSE TRADING");
    expect(html).toContain("ADMINISTRATOR AUTHORIZATION");
    expect(html).toContain("Enter your authorization password");
    expect(html).toContain("UNLOCK OMNIVERSE TERMINAL");

    // Screen 3 hidden until server session verified
    expect(html).toMatch(/<div class="ref-shell" id="app-shell" hidden>/);
    expect(js).toContain('credentials: "same-origin"');
    expect(js).not.toContain("localStorage");
    expect(js).not.toContain("sessionStorage");
    expect(js).not.toContain("state.adminToken");
  });
});
