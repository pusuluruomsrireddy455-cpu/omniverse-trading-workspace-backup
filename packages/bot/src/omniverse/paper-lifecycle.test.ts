import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Fastify from "fastify";
import { describe, expect, it } from "vitest";
import { createAdminAuthenticator, hashPassword } from "../auth.js";
import { OperationalHealthMonitor } from "./ops/health-monitor.js";
import { OmniverseRegistry } from "./registry.js";
import { registerOmniverseRoutes } from "./routes.js";

function makeTempEnv() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "omniverse-e2e-"));
  const statePath = path.join(tmpDir, "omniverse-state.json");
  const prevState = process.env.OMNIVERSE_STATE_PATH;
  process.env.OMNIVERSE_STATE_PATH = statePath;
  return {
    tmpDir,
    statePath,
    cleanup() {
      if (prevState === undefined) delete process.env.OMNIVERSE_STATE_PATH;
      else process.env.OMNIVERSE_STATE_PATH = prevState;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

describe("Production Paper Trading Repair & Validation — E2E Suite (T1–T15)", () => {
  it("T1: enforces fail-closed admin auth, validates scrypt format, normalizes quoted/$$ hashes, and rejects invalid requests", async () => {
    const ephemeralPw = crypto.randomBytes(18).toString("base64url");
    const validHash = hashPassword(ephemeralPw);

    // Missing env -> disabled fail-closed
    const missingAuth = createAdminAuthenticator({});
    expect(missingAuth.enabled).toBe(false);
    expect(missingAuth.reason).toContain("ADMIN_PASSWORD is not set");

    // Plaintext mistakenly placed in ADMIN_PASSWORD_HASH matching ADMIN_PASSWORD -> fail-closed with clear diagnostic
    const samePlaintextAuth = createAdminAuthenticator({
      ADMIN_PASSWORD: ephemeralPw,
      ADMIN_PASSWORD_HASH: ephemeralPw,
    });
    expect(samePlaintextAuth.enabled).toBe(false);
    expect(samePlaintextAuth.reason).toContain("plaintext value matching ADMIN_PASSWORD");
    expect(samePlaintextAuth.reason).not.toContain(ephemeralPw);

    // Malformed hash format -> fail-closed without leaking value
    const badFormatAuth = createAdminAuthenticator({
      ADMIN_PASSWORD_HASH: "not_a_valid_scrypt_hash",
    });
    expect(badFormatAuth.enabled).toBe(false);
    expect(badFormatAuth.reason).toContain("scrypt$<saltHex>$<hashHex>");
    expect(badFormatAuth.reason).not.toContain("not_a_valid_scrypt_hash");

    // Quoted valid scrypt hash -> accepted
    const quotedAuth = createAdminAuthenticator({
      ADMIN_PASSWORD_HASH: `"${validHash}"`,
    });
    expect(quotedAuth.enabled).toBe(true);
    expect(quotedAuth.verify(`Bearer ${ephemeralPw}`, "t1-quoted")).toBe(true);
    expect(quotedAuth.verify(`Bearer wrong-${ephemeralPw}`, "t1-quoted")).toBe(false);

    // Doubled $$ escaped scrypt hash -> accepted
    const escapedAuth = createAdminAuthenticator({
      ADMIN_PASSWORD_HASH: validHash.replaceAll("$", "$$"),
    });
    expect(escapedAuth.enabled).toBe(true);
    expect(escapedAuth.verify(`Bearer ${ephemeralPw}`, "t1-escaped")).toBe(true);

    // Protected route returns 401 without token or with wrong token, 200 on status with valid token
    const env = makeTempEnv();
    const app = Fastify({ logger: false });
    registerOmniverseRoutes(app, quotedAuth);
    await app.ready();
    try {
      const noToken = await app.inject({
        method: "POST",
        url: "/api/omniverse/orders",
        payload: { symbol: "BTC/USDT", side: "BUY", type: "MARKET", quantity: 0.01 },
      });
      expect(noToken.statusCode).toBe(401);

      const badToken = await app.inject({
        method: "POST",
        url: "/api/omniverse/orders",
        headers: { authorization: "Bearer invalid-passcode-attempt" },
        payload: { symbol: "BTC/USDT", side: "BUY", type: "MARKET", quantity: 0.01 },
      });
      expect(badToken.statusCode).toBe(401);

      const statusOk = await app.inject({
        method: "GET",
        url: "/api/omniverse/auth/status",
        headers: { authorization: `Bearer ${ephemeralPw}` },
      });
      expect(statusOk.statusCode).toBe(200);
      expect(statusOk.json().enabled).toBe(true);
      expect(statusOk.json().authenticated).toBe(true);
    } finally {
      await app.close();
      env.cleanup();
    }
  });

  it("T1b: protects all 5 admin mutations under missing, malformed-hash, invalid-token, and valid ADMIN_PASSWORD-only auth", async () => {
    const ephemeralPw = crypto.randomBytes(18).toString("base64url");
    const protectedMutations = [
      {
        url: "/api/omniverse/orders",
        payload: {
          symbol: "BTC/USDT",
          side: "BUY",
          type: "MARKET",
          quantity: 0.01,
          referencePrice: 50000,
          clientOrderId: "t1b-order-1",
        },
      },
      {
        url: "/api/omniverse/risk/limits",
        payload: { maxOrderNotionalUsd: 25000 },
      },
      {
        url: "/api/omniverse/risk/kill-switch",
        payload: { engaged: false, reason: "T1b auth verification" },
      },
      {
        url: "/api/omniverse/notes",
        payload: {
          symbol: "BTC/USDT",
          title: "T1b auth check",
          summary: "Protected note mutation check",
          sentiment: "NEUTRAL",
        },
      },
      {
        url: "/api/omniverse/journal",
        payload: {
          symbol: "BTC/USDT",
          title: "T1b journal check",
          rationale: "Protected journal mutation check",
          outcome: "Verified",
        },
      },
    ];

    const scenarios = [
      {
        name: "missing credentials",
        auth: createAdminAuthenticator({}),
        headers: {},
        expectedStatus: 401,
        expectedCode: "ADMIN_AUTH_DISABLED",
      },
      {
        name: "malformed ADMIN_PASSWORD_HASH alongside valid ADMIN_PASSWORD",
        auth: createAdminAuthenticator({
          ADMIN_PASSWORD: ephemeralPw,
          ADMIN_PASSWORD_HASH: "malformed-not-scrypt-value",
        }),
        headers: { authorization: `Bearer ${ephemeralPw}` },
        expectedStatus: 401,
        expectedCode: "ADMIN_AUTH_DISABLED",
      },
      {
        name: "invalid Bearer token",
        auth: createAdminAuthenticator({ ADMIN_PASSWORD: ephemeralPw }),
        headers: { authorization: `Bearer invalid-${ephemeralPw}` },
        expectedStatus: 401,
        expectedCode: "UNAUTHORIZED",
      },
      {
        name: "valid ADMIN_PASSWORD only (no ADMIN_PASSWORD_HASH)",
        auth: createAdminAuthenticator({ ADMIN_PASSWORD: ephemeralPw }),
        headers: { authorization: `Bearer ${ephemeralPw}` },
        expectedStatus: 200,
        expectedCode: null,
      },
    ];

    const env = makeTempEnv();
    try {
      for (const scenario of scenarios) {
        const app = Fastify({ logger: false });
        registerOmniverseRoutes(app, scenario.auth);
        await app.ready();
        try {
          for (const mutation of protectedMutations) {
            const res = await app.inject({
              method: "POST",
              url: mutation.url,
              headers: scenario.headers,
              payload: mutation.payload,
            });
            expect(res.statusCode, `${scenario.name} -> ${mutation.url}`).toBe(scenario.expectedStatus);
            const body = res.json();
            if (scenario.expectedCode) {
              expect(body.ok).toBe(false);
              expect(body.code).toBe(scenario.expectedCode);
              expect(String(body.error || "")).not.toContain(ephemeralPw);
              expect(String(body.error || "")).not.toContain("malformed-not-scrypt-value");
            } else {
              expect(body.ok).toBe(true);
            }
          }
        } finally {
          await app.close();
        }
      }
    } finally {
      env.cleanup();
    }
  });

  it("T2 & T3: checks live market-data connectivity, freshness, timestamps, and honest provenance tagging", async () => {
    const reg = new OmniverseRegistry({ persist: false });

    // Simulated explicitly labeled SIMULATED
    const sim = await reg.data.getMarketSeries({
      symbol: "BTC/USDT",
      timeframe: "5m",
      limit: 30,
      mode: "simulated",
    });
    expect(sim.provenance).toBe("SIMULATED");
    expect(sim.candles.length).toBe(30);
    expect(sim.lastCandleTimestamp).toBeGreaterThan(0);

    // Live crypto fetch (honestly check upstream; accept LIVE or DELAYED if stale)
    const btc = await reg.data.getMarketSeries({
      symbol: "BTC/USDT",
      timeframe: "5m",
      limit: 30,
      mode: "live",
      bypassCache: true,
    });
    expect(["LIVE", "DELAYED", "UNAVAILABLE"]).toContain(btc.provenance);
    if (btc.provenance !== "UNAVAILABLE") {
      expect(btc.candles.length).toBeGreaterThan(0);
      expect(btc.lastCandleTimestamp).toBeTypeOf("number");
      expect(btc.candles[btc.candles.length - 1].close).toBeGreaterThan(0);

      // Second fetch within TTL must return CACHED
      const cached = await reg.data.getMarketSeries({
        symbol: "BTC/USDT",
        timeframe: "5m",
        limit: 30,
        mode: "auto",
      });
      expect(cached.provenance).toBe("CACHED");
    }

    // Unknown instrument must return UNAVAILABLE with empty candles
    const missing = await reg.data.getMarketSeries({ symbol: "FAKE/XYZ", mode: "auto" });
    expect(missing.provenance).toBe("UNAVAILABLE");
    expect(missing.candles).toHaveLength(0);
  });

  it("T4–T12: validates full paper trading accounting, partial/full sells, realized/unrealized P&L, persistence, and recovery", async () => {
    const env = makeTempEnv();
    try {
      const reg1 = new OmniverseRegistry({ persist: true });

      // T4: Initialization
      const initSnap = reg1.execute.getSnapshot();
      expect(initSnap.executionMode).toBe("PAPER_ONLY");
      expect(initSnap.initialCashUsd).toBe(100_000);
      expect(initSnap.cashUsd).toBe(100_000);
      expect(initSnap.availableCashUsd).toBe(100_000);
      expect(initSnap.reservedCashUsd).toBe(0);
      expect(initSnap.investedUsd).toBe(0);
      expect(initSnap.equityUsd).toBe(100_000);
      expect(initSnap.realizedPnlUsd).toBe(0);
      expect(initSnap.unrealizedPnlUsd).toBe(0);
      expect(initSnap.positions).toHaveLength(0);

      // T5 & T6: Simulated BUY order (deterministic fixture: 2 ETH @ $2,000 ref, +3 bps slip, 6 bps fee)
      const buy1 = reg1.execute.submitOrder({
        symbol: "ETH/USDT",
        side: "BUY",
        type: "MARKET",
        quantity: 2,
        referencePrice: 2000,
        priceSource: "Deterministic E2E test fixture",
        priceProvenance: "SIMULATED",
        priceTimestamp: 1700000000000,
        clientOrderId: "e2e-buy-1",
      });
      expect(buy1.ok).toBe(true);
      expect(buy1.order?.status).toBe("FILLED");
      expect(buy1.order?.priceProvenance).toBe("SIMULATED");
      const buy1Fill = buy1.order!.filledPrice!;
      const buy1Fee = buy1.order!.feeUsd;
      const expectedCashAfterBuy1 = Number((100_000 - (2 * buy1Fill + buy1Fee)).toFixed(2));
      const snapAfterBuy1 = reg1.execute.getSnapshot();
      expect(snapAfterBuy1.cashUsd).toBeCloseTo(expectedCashAfterBuy1, 2);

      // T7: Holdings (2 ETH @ buy1Fill) + second buy to verify weighted avg entry
      const buy2 = reg1.execute.submitOrder({
        symbol: "ETH/USDT",
        side: "BUY",
        type: "MARKET",
        quantity: 1,
        referencePrice: 2300,
        priceSource: "Deterministic E2E test fixture",
        priceProvenance: "SIMULATED",
        clientOrderId: "e2e-buy-2",
      });
      expect(buy2.ok).toBe(true);
      const buy2Fill = buy2.order!.filledPrice!;
      const expectedAvgEntry = Number(((buy1Fill * 2 + buy2Fill * 1) / 3).toFixed(6));
      const posAfterBuy2 = reg1.execute.getSnapshot().positions[0];
      expect(posAfterBuy2.quantity).toBe(3);
      expect(posAfterBuy2.avgEntryPrice).toBeCloseTo(expectedAvgEntry, 4);
      expect(posAfterBuy2.marketValueUsd).toBeCloseTo(3 * buy2Fill, 1);

      // T8: Unrealised P&L via mark-to-market ($2,500)
      reg1.execute.markToMarket("ETH/USDT", 2500, { provenance: "LIVE", timestamp: Date.now() });
      const snapMtm = reg1.execute.getSnapshot();
      const expectedUnrealized = Number(((2500 - posAfterBuy2.avgEntryPrice) * 3).toFixed(2));
      expect(snapMtm.unrealizedPnlUsd).toBeCloseTo(expectedUnrealized, 1);
      expect(snapMtm.realizedPnlUsd).toBe(0);
      expect(snapMtm.positions[0].priceProvenance).toBe("LIVE");

      // T9 & T10: Partial SELL (1 ETH @ $2,500 ref) then verify realized vs unrealized separation
      const partialSell = reg1.execute.submitOrder({
        symbol: "ETH/USDT",
        side: "SELL",
        type: "MARKET",
        quantity: 1,
        referencePrice: 2500,
        priceProvenance: "SIMULATED",
        clientOrderId: "e2e-sell-partial",
      });
      expect(partialSell.ok).toBe(true);
      const psFill = partialSell.order!.filledPrice!;
      const psFee = partialSell.order!.feeUsd;
      const expectedPartialRealized = Number(((psFill - posAfterBuy2.avgEntryPrice) * 1 - psFee).toFixed(2));
      const snapAfterPartial = reg1.execute.getSnapshot();
      expect(snapAfterPartial.positions[0].quantity).toBe(2);
      expect(snapAfterPartial.realizedPnlUsd).toBeCloseTo(expectedPartialRealized, 1);
      expect(snapAfterPartial.unrealizedPnlUsd).toBeCloseTo((psFill - posAfterBuy2.avgEntryPrice) * 2, 1);

      // Full SELL remaining 2 ETH
      const fullSell = reg1.execute.submitOrder({
        symbol: "ETH/USDT",
        side: "SELL",
        type: "MARKET",
        quantity: 2,
        referencePrice: 2400,
        priceProvenance: "SIMULATED",
        clientOrderId: "e2e-sell-full",
      });
      expect(fullSell.ok).toBe(true);
      const snapAfterFull = reg1.execute.getSnapshot();
      expect(snapAfterFull.positions).toHaveLength(0);
      expect(snapAfterFull.unrealizedPnlUsd).toBe(0);
      expect(snapAfterFull.equityUsd).toBeCloseTo(snapAfterFull.cashUsd, 2);

      // Reconciliation check
      const perf1 = reg1.performance.getReport();
      expect(perf1.reconciliation.reconciled).toBe(true);
      expect(perf1.summary.closedRoundTrips).toBe(2);
      expect(reg1.flushPersist()).toBe(true);

      // T11 & T12: Persist -> fresh registry hydrate (simulates full server restart + reload)
      const reg2 = new OmniverseRegistry({ persist: true });
      const snapReloaded = reg2.execute.getSnapshot();
      expect(snapReloaded.cashUsd).toBe(snapAfterFull.cashUsd);
      expect(snapReloaded.equityUsd).toBe(snapAfterFull.equityUsd);
      expect(snapReloaded.realizedPnlUsd).toBe(snapAfterFull.realizedPnlUsd);
      expect(snapReloaded.unrealizedPnlUsd).toBe(0);
      expect(snapReloaded.positions).toHaveLength(0);
      expect(snapReloaded.orders).toHaveLength(4);
      expect(snapReloaded.trades).toHaveLength(4);
      expect(reg2.guard.verifyAuditChain().intact).toBe(true);

      // Health monitor detects root dev.db cleanly even when cwd is app/
      const monitor = new OperationalHealthMonitor();
      const health = monitor.getPublicHealth(reg2, createAdminAuthenticator({}));
      expect(health.databaseStatus).toBe("HEALTHY");
      expect(health.persistenceStatus).toBe("HEALTHY");
      expect(health.reconciled).toBe(true);
    } finally {
      env.cleanup();
    }
  });

  it("T13–T15: enforces paper/live isolation, duplicate protection, insufficient funds, excess sell, minQty, invalid symbol, and kill switch", async () => {
    const env = makeTempEnv();
    const ephemeralPw = crypto.randomBytes(18).toString("base64url");
    const adminAuth = createAdminAuthenticator({ ADMIN_PASSWORD_HASH: hashPassword(ephemeralPw) });
    const reg = new OmniverseRegistry({ persist: false });

    const app = Fastify({ logger: false });
    registerOmniverseRoutes(app, adminAuth);
    await app.ready();

    try {
      // T13: Live mode blocked at both engine and HTTP route layers
      const liveEngine = reg.execute.submitOrder({
        symbol: "BTC/USDT",
        side: "BUY",
        type: "MARKET",
        quantity: 0.1,
        referencePrice: 50000,
        mode: "LIVE",
      });
      expect(liveEngine.ok).toBe(false);
      expect(liveEngine.code).toBe("PAPER_TRADING_ONLY");

      const liveHttp = await app.inject({
        method: "POST",
        url: "/api/omniverse/orders",
        headers: { authorization: `Bearer ${ephemeralPw}` },
        payload: { symbol: "BTC/USDT", side: "BUY", type: "MARKET", quantity: 0.1, mode: "LIVE" },
      });
      expect(liveHttp.statusCode).toBe(400);
      expect(liveHttp.json().code).toBe("PAPER_TRADING_ONLY");

      // T14: Duplicate clientOrderId protection
      const ok1 = reg.execute.submitOrder({
        symbol: "AAPL",
        side: "BUY",
        type: "MARKET",
        quantity: 2,
        referencePrice: 200,
        clientOrderId: "dup-key-xyz",
      });
      expect(ok1.ok).toBe(true);
      const dup1 = reg.execute.submitOrder({
        symbol: "AAPL",
        side: "BUY",
        type: "MARKET",
        quantity: 2,
        referencePrice: 200,
        clientOrderId: "dup-key-xyz",
      });
      expect(dup1.ok).toBe(false);
      expect(dup1.code).toBe("DUPLICATE_CLIENT_ORDER_ID");

      // T15a: Insufficient cash balance
      const broke = reg.execute.submitOrder({
        symbol: "AAPL",
        side: "BUY",
        type: "MARKET",
        quantity: 1000,
        referencePrice: 200,
      });
      expect(broke.ok).toBe(false);
      expect(broke.code).toBe("INSUFFICIENT_PAPER_CASH");

      // T15b: Excess sell quantity
      const excessSell = reg.execute.submitOrder({
        symbol: "AAPL",
        side: "SELL",
        type: "MARKET",
        quantity: 5,
        referencePrice: 200,
      });
      expect(excessSell.ok).toBe(false);
      expect(excessSell.code).toBe("INSUFFICIENT_POSITION");

      // T15c: Below minQty (EUR/USD minQty is 100)
      const belowMin = reg.execute.submitOrder({
        symbol: "EUR/USD",
        side: "BUY",
        type: "MARKET",
        quantity: 10,
        referencePrice: 1.07,
      });
      expect(belowMin.ok).toBe(false);
      expect(belowMin.code).toBe("BELOW_MIN_QTY");

      // T15d: Invalid instrument
      const badSym = await app.inject({
        method: "POST",
        url: "/api/omniverse/orders",
        headers: { authorization: `Bearer ${ephemeralPw}` },
        payload: { symbol: "UNKNOWN/ZZZ", side: "BUY", type: "MARKET", quantity: 1 },
      });
      expect(badSym.statusCode).toBe(400);
      expect(badSym.json().code).toBe("UNKNOWN_INSTRUMENT");

      // T15e: Kill switch blocks all new orders
      reg.guard.setKillSwitch(true, "E2E emergency halt", "TestRunner");
      const halted = reg.execute.submitOrder({
        symbol: "AAPL",
        side: "SELL",
        type: "MARKET",
        quantity: 1,
        referencePrice: 200,
      });
      expect(halted.ok).toBe(false);
      expect(halted.code).toBe("KILL_SWITCH_ACTIVE");
    } finally {
      await app.close();
      env.cleanup();
    }
  });
});
