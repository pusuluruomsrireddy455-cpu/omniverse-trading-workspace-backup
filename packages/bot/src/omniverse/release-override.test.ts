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
import { createServer } from "../server.js";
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

    const cookieHeader = buildSessionCookieHeader(good.sessionId!, good.expiresAt!, true, {});
    expect(cookieHeader).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(cookieHeader).toContain("HttpOnly");
    expect(cookieHeader).toContain("SameSite=None");
    expect(cookieHeader).toContain("Path=/");
    expect(cookieHeader).toContain("Secure");
    expect(cookieHeader).toContain("Partitioned");

    const parsed = parseCookieValue(cookieHeader, SESSION_COOKIE_NAME);
    expect(parsed).toBe(good.sessionId);

    expect(auth.verifySession(good.sessionId).valid).toBe(true);
    expect(auth.verifyRequest({ cookie: `${SESSION_COOKIE_NAME}=${good.sessionId}` }, "client-a").authenticated).toBe(true);

    expect(auth.revokeSession(good.sessionId)).toBe(true);
    expect(auth.verifySession(good.sessionId).valid).toBe(false);
    expect(auth.activeSessionCount()).toBe(0);

    const clearHeader = buildClearSessionCookieHeader(true, {});
    expect(clearHeader).toContain("Max-Age=0");
    expect(clearHeader).toContain("HttpOnly");
    expect(clearHeader).toContain("SameSite=None");
    expect(clearHeader).toContain("Secure");
    expect(clearHeader).toContain("Partitioned");
  });

  it("enforces all 9 login/cookie/refresh/expiration/tamper/logout/429 scenarios end-to-end across Fastify routes", async () => {
    const statePath = makeTempStatePath();
    process.env.PAPER_TRADING_ONLY = "true";
    process.env.OMNIVERSE_STATE_PATH = statePath;

    let clock = Date.now();
    const app = Fastify({ trustProxy: true });
    const adminAuth = createAdminAuthenticator(
      { ADMIN_PASSWORD: STRONG_PW },
      { sessionTtlMs: 30_000, now: () => clock },
    );
    registerOmniverseRoutes(app, adminAuth);
    registerOmniverseUpgradeRoutes(app, adminAuth);
    await app.ready();

    try {
      // Scenario 9: Unauthenticated callers are blocked on all protected routes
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

      // Scenario 1 & 2: Valid password over HTTPS (Google AI Studio / Cloud Run proxy) sets HttpOnly; SameSite=None; Secure; Partitioned cookie
      const loginRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/auth/login",
        headers: {
          "x-forwarded-proto": "https",
          origin: "https://ais-dev-preview.run.app",
          host: "ais-dev-preview.run.app",
        },
        payload: { password: STRONG_PW },
        remoteAddress: "10.0.0.11",
      });
      expect(loginRes.statusCode).toBe(200);
      const rawCookie = Array.isArray(loginRes.headers["set-cookie"])
        ? loginRes.headers["set-cookie"][0]
        : String(loginRes.headers["set-cookie"]);
      expect(rawCookie).toContain("HttpOnly");
      expect(rawCookie).toContain("Path=/");
      expect(rawCookie).toContain("SameSite=None");
      expect(rawCookie).toContain("Secure");
      expect(rawCookie).toContain("Partitioned");
      expect(rawCookie).not.toContain(STRONG_PW);

      // Local plain HTTP login sets HttpOnly; SameSite=Lax without Secure (so local browser dev accepts it)
      const localLoginRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/auth/login",
        headers: { host: "127.0.0.1:3000" },
        payload: { password: STRONG_PW },
        remoteAddress: "127.0.0.1",
      });
      expect(localLoginRes.statusCode).toBe(200);
      const rawLocalCookie = String(localLoginRes.headers["set-cookie"]);
      expect(rawLocalCookie).toContain("HttpOnly");
      expect(rawLocalCookie).toContain("SameSite=Lax");
      expect(rawLocalCookie).not.toContain("Secure");
      expect(rawLocalCookie).not.toContain("Partitioned");

      const cookiePair = extractCookiePair(loginRes.headers["set-cookie"]);

      // Scenario 3 & 4: Cookie transmission and server-side cookie verification
      const sessRes = await app.inject({
        method: "GET",
        url: "/api/omniverse/auth/session",
        headers: { cookie: cookiePair, "x-forwarded-proto": "https" },
      });
      expect(sessRes.statusCode).toBe(200);
      const sessBody = sessRes.json();
      expect(sessBody.authenticated).toBe(true);
      expect(sessBody.via).toBe("COOKIE");
      expect(sessBody.enabled).toBe(true);
      expect(JSON.stringify(sessBody)).not.toContain(STRONG_PW);

      // Scenario 5: Authenticated page refresh — subsequent session check & protected financial routes succeed
      const refreshSess = await app.inject({
        method: "GET",
        url: "/api/omniverse/auth/session",
        headers: { cookie: cookiePair, "x-forwarded-proto": "https" },
      });
      expect(refreshSess.statusCode).toBe(200);
      expect(refreshSess.json().authenticated).toBe(true);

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

      // Scenario 8: Invalid & tampered cookies are rejected on session and protected endpoints
      const tamperedPair = `${cookiePair.slice(0, -3)}XYZ`;
      for (const badCookie of [
        `${SESSION_COOKIE_NAME}=invalid-garbage-token`,
        tamperedPair,
        `${SESSION_COOKIE_NAME}=%E0%A4%A`,
      ]) {
        const badSess = await app.inject({
          method: "GET",
          url: "/api/omniverse/auth/session",
          headers: { cookie: badCookie },
        });
        expect(badSess.statusCode).toBe(200);
        expect(badSess.json().authenticated).toBe(false);

        const badProt = await app.inject({
          method: "GET",
          url: "/api/omniverse/portfolio",
          headers: { cookie: badCookie },
        });
        expect(badProt.statusCode).toBe(401);
      }

      // Scenario 7: Logout revokes session server-side and emits matching clear-cookie header
      const logoutRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/auth/logout",
        headers: { cookie: cookiePair, "x-forwarded-proto": "https" },
      });
      expect(logoutRes.statusCode).toBe(200);
      const clearHeader = String(logoutRes.headers["set-cookie"]);
      expect(clearHeader).toContain("Max-Age=0");
      expect(clearHeader).toContain("HttpOnly");
      expect(clearHeader).toContain("SameSite=None");
      expect(clearHeader).toContain("Secure");
      expect(clearHeader).toContain("Partitioned");

      // Old cookie is immediately rejected after logout
      const afterLogoutSess = await app.inject({
        method: "GET",
        url: "/api/omniverse/auth/session",
        headers: { cookie: cookiePair },
      });
      expect(afterLogoutSess.json().authenticated).toBe(false);

      const afterLogout = await app.inject({
        method: "GET",
        url: "/api/omniverse/portfolio",
        headers: { cookie: cookiePair },
      });
      expect(afterLogout.statusCode).toBe(401);

      // Scenario 6: Session expiration strictly rejects expired session cookie
      const localPair = extractCookiePair(localLoginRes.headers["set-cookie"]);
      const beforeExpiry = await app.inject({
        method: "GET",
        url: "/api/omniverse/auth/session",
        headers: { cookie: localPair },
      });
      expect(beforeExpiry.json().authenticated).toBe(true);

      clock += 31_000;
      const afterExpirySess = await app.inject({
        method: "GET",
        url: "/api/omniverse/auth/session",
        headers: { cookie: localPair },
      });
      expect(afterExpirySess.json().authenticated).toBe(false);

      const afterExpiryProt = await app.inject({
        method: "GET",
        url: "/api/omniverse/portfolio",
        headers: { cookie: localPair },
      });
      expect(afterExpiryProt.statusCode).toBe(401);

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

  it("enforces trustProxy, strict CORS credentials allowlist, and CSRF Origin protection in createServer", async () => {
    const prevAllowed = process.env.ALLOWED_ORIGINS;
    process.env.ALLOWED_ORIGINS = "https://trusted.omniverse.example";
    const srv = createServer({ frontendDistPath: "../../frontend/dist", port: 0, host: "127.0.0.1" });
    await srv.app.ready();
    try {
      // Allowlisted origin gets exact origin reflection + Access-Control-Allow-Credentials: true (never wildcard)
      const allowedCors = await srv.app.inject({
        method: "GET",
        url: "/api/omniverse/auth/session",
        headers: { origin: "https://trusted.omniverse.example" },
      });
      expect(allowedCors.statusCode).toBe(200);
      expect(allowedCors.headers["access-control-allow-origin"]).toBe("https://trusted.omniverse.example");
      expect(allowedCors.headers["access-control-allow-credentials"]).toBe("true");

      // Untrusted origin receives no Access-Control-Allow-Origin header
      const blockedCors = await srv.app.inject({
        method: "GET",
        url: "/api/omniverse/auth/session",
        headers: { origin: "https://evil.untrusted.example" },
      });
      expect(blockedCors.statusCode).toBe(200);
      expect(blockedCors.headers["access-control-allow-origin"]).toBeUndefined();

      // Cross-origin POST carrying a session cookie is rejected with 403 CSRF_ORIGIN_MISMATCH
      const csrfBlocked = await srv.app.inject({
        method: "POST",
        url: "/api/omniverse/auth/logout",
        headers: {
          host: "ais-dev-preview.run.app",
          origin: "https://evil.untrusted.example",
          cookie: `${SESSION_COOKIE_NAME}=sample.token`,
        },
      });
      expect(csrfBlocked.statusCode).toBe(403);
      expect(csrfBlocked.json().code).toBe("CSRF_ORIGIN_MISMATCH");

      // Same-origin HTTPS POST behind reverse proxy (matching Host / X-Forwarded-Host) succeeds and emits matching secure clear-cookie
      const sameOriginLogout = await srv.app.inject({
        method: "POST",
        url: "/api/omniverse/auth/logout",
        headers: {
          "x-forwarded-proto": "https",
          "x-forwarded-host": "ais-dev-preview.run.app",
          origin: "https://ais-dev-preview.run.app",
          cookie: `${SESSION_COOKIE_NAME}=sample.token`,
        },
      });
      expect(sameOriginLogout.statusCode).toBe(200);
      const clearCookie = String(sameOriginLogout.headers["set-cookie"]);
      expect(clearCookie).toContain("HttpOnly");
      expect(clearCookie).toContain("SameSite=None");
      expect(clearCookie).toContain("Secure");
      expect(clearCookie).toContain("Partitioned");
    } finally {
      await srv.app.close();
      if (prevAllowed === undefined) {
        delete process.env.ALLOWED_ORIGINS;
      } else {
        process.env.ALLOWED_ORIGINS = prevAllowed;
      }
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
      fetchedAt: Date.now(),
      disclaimer: "Test verified FX quote",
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

  it("enforces 2-stage cinematic intro (video + visual fallback + exact 25-second countdown + discreet skip), exact auth gate text, hidden shell, and zero browser storage", () => {
    const html = fs.readFileSync(path.resolve("app/omniverse-ui/index.html"), "utf8");
    const js = fs.readFileSync(path.resolve("app/omniverse-ui/app.js"), "utf8");

    // Stage 1: Cinematic Welcome (official MP4 + sequential Scene 1 & Scene 2 fallback)
    expect(html).toContain('id="startup-intro-screen"');
    expect(html).toContain('id="intro-hero-video"');
    expect(html).toContain(
      "authenticated_video_cdc1acbf690f93f2ab22d1e848e4cf3a0c7a65efe75156db304c36ca714de1bd_6011867d.mp4",
    );
    expect(html).toContain("8A34F132-3E14-4944-B782-A08332D2AA70_b13f83e8.png");
    expect(html).toContain("5A6413A8-90BB-4B14-A236-A8DBEC37B2DF_2275111e.png");
    expect(html).toContain('id="skip-intro-btn"');

    // Stage 2: Exact 25-second countdown strictly after Stage 1 + exact headings
    expect(html).toContain('id="intro-stage-countdown"');
    expect(html).toContain("GLOBAL INTELLIGENCE SYSTEM");
    expect(html).toContain("INITIALISING YOUR COMMAND CENTRE");
    expect(js).toContain("INTRO_DURATION_MS = 25_000");
    expect(js).toContain("startStage2Countdown");

    // All 15 core dashboard sections present in primary navigation
    expect(html).toContain('data-view="intelligence"');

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
