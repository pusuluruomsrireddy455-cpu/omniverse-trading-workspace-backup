import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Fastify from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import { createAdminAuthenticator } from "../../auth.js";
import { OmniverseRegistry } from "../registry.js";
import { registerOmniverseRoutes } from "../routes.js";
import { registerTradingModeRoutes } from "./routes.js";
import { classifyOperationalState, TradingModeGateService } from "./trading-mode-gate.js";
import { type MockUpstoxTransport, UpstoxExecutionAdapter } from "./upstox-execution-adapter.js";

const STRONG_PW = "TradingModeTest!2026#Safe";
const tempDirs: string[] = [];

function makeTempState() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "omni-tm-"));
  tempDirs.push(dir);
  return path.join(dir, "omniverse-state.json");
}

function cookiePair(header: string | string[] | undefined): string {
  const raw = Array.isArray(header) ? header[0] : header;
  expect(raw).toBeTruthy();
  return String(raw).split(";")[0];
}

afterEach(() => {
  delete process.env.OMNIVERSE_STATE_PATH;
  for (const d of tempDirs.splice(0, tempDirs.length)) {
    fs.rmSync(d, { recursive: true, force: true });
  }
});

describe("Trading-Mode Architecture, Upstox Contract (Mock Only) & 8-Gate Live Activation", () => {
  it("classifies all required operational states distinctly", () => {
    const base = {
      sessionState: "OPEN" as const,
      marketDataAvailable: true,
      brokerConnected: true,
      schedulerRunning: true,
      strategyActive: true,
      riskLimitReached: false,
      latestOrderStatus: null,
    };
    expect(classifyOperationalState({ ...base, sessionState: "CLOSED" })).toBe("MARKET_CLOSED");
    expect(classifyOperationalState({ ...base, marketDataAvailable: false })).toBe("MARKET_DATA_UNAVAILABLE");
    expect(classifyOperationalState({ ...base, brokerConnected: false })).toBe("BROKER_DISCONNECTED");
    expect(classifyOperationalState({ ...base, schedulerRunning: false })).toBe("SCHEDULER_PAUSED");
    expect(classifyOperationalState({ ...base, strategyActive: false })).toBe("STRATEGY_INACTIVE");
    expect(classifyOperationalState({ ...base, riskLimitReached: true })).toBe("RISK_LIMIT_REACHED");
    expect(classifyOperationalState({ ...base, latestOrderStatus: "REJECTED" })).toBe("ORDER_REJECTED");
    expect(classifyOperationalState({ ...base, latestOrderStatus: "PENDING" })).toBe("ORDER_PENDING");
    expect(classifyOperationalState({ ...base, latestOrderStatus: "COMPLETED" })).toBe("ORDER_COMPLETED");
    expect(classifyOperationalState(base)).toBe("OPERATIONAL_PAPER_READY");
  });

  it("keeps real Upstox execution adapter permanently locked when PAPER_TRADING_ONLY=true (BROKER NOT CONNECTED)", async () => {
    process.env.PAPER_TRADING_ONLY = "true";
    const reg = new OmniverseRegistry({ persist: false });
    const adapter = new UpstoxExecutionAdapter();
    expect(adapter.isMockAdapter).toBe(false);
    expect(adapter.checkAuthStatus().connected).toBe(false);
    expect(adapter.checkAuthStatus().reason).toContain("BROKER_NOT_CONNECTED");

    const blocked = await adapter.placeOrder({
      clientOrderId: "NO-REAL-1",
      symbol: "RELIANCE.NS",
      exchange: "NSE",
      instrumentToken: "NSE_EQ|INE002A01018",
      side: "BUY",
      orderType: "MARKET",
      product: "CNC",
      quantity: 1,
      validity: "DAY",
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.errorCode).toBe("LIVE_TRADING_DISABLED_SAFETY_LOCK");

    const gate = new TradingModeGateService({ executionAdapter: adapter });
    const evalRes = await gate.evaluateLiveGates(reg, false);
    expect(evalRes.allPassed).toBe(false);
    expect(evalRes.liveModeAvailable).toBe(false);
    expect(evalRes.liveStatusLabel).toBe("BROKER NOT CONNECTED");
    expect(evalRes.gates).toHaveLength(8);
    expect(evalRes.gates.find((g) => g.id === "SAFETY_POLICY_UNLOCKED")?.passed).toBe(false);

    const deny = await gate.attemptActivateLiveMode(reg, true, "Owner");
    expect(deny.ok).toBe(false);
    expect(deny.mode).toBe("PAPER");

    reg.dispose();
  });

  it("exercises full mock Upstox execution lifecycle: auth, expiry, idempotency, modify/cancel, rate-limit 429, errors & reconciliation", async () => {
    const reg = new OmniverseRegistry({ persist: false });
    const mock: MockUpstoxTransport = {
      connected: true,
      authenticated: true,
      tokenExpiresAt: Date.now() + 3_600_000,
      accountLabel: "TEST-MOCK-UPX",
      positions: [
        {
          symbol: "RELIANCE.NS",
          exchange: "NSE",
          instrumentToken: "NSE_EQ|INE002A01018",
          quantity: 2,
          averagePriceInr: 1200,
          lastPriceInr: 1215,
          realizedPnlInr: 0,
          unrealizedPnlInr: 30,
        },
      ],
      margins: {
        availableMarginInr: 500_000,
        usedMarginInr: 2_400,
        totalCollateralInr: 502_400,
        currency: "INR",
        asOf: Date.now(),
      },
    };
    const adapter = new UpstoxExecutionAdapter({ mockTransport: mock });
    const gate = new TradingModeGateService({ executionAdapter: adapter });

    // 1. All 8 gates pass ONLY with mock transport + explicit owner confirmation
    expect((await gate.evaluateLiveGates(reg, false)).allPassed).toBe(false); // missing owner confirmation
    const activated = await gate.attemptActivateLiveMode(reg, true, "Owner");
    expect(activated.ok).toBe(true);
    expect(activated.mode).toBe("LIVE");

    // 2. Place MARKET order + idempotency duplicate returns same brokerOrderId
    const o1 = await adapter.placeOrder({
      clientOrderId: "MOCK-IDEM-1",
      symbol: "RELIANCE.NS",
      exchange: "NSE",
      instrumentToken: "NSE_EQ|INE002A01018",
      side: "BUY",
      orderType: "MARKET",
      product: "CNC",
      quantity: 1,
      price: 1215,
      validity: "DAY",
    });
    expect(o1.ok).toBe(true);
    expect(o1.source).toBe("MOCK_BROKER_TEST");
    const oDup = await adapter.placeOrder({
      clientOrderId: "MOCK-IDEM-1",
      symbol: "RELIANCE.NS",
      exchange: "NSE",
      instrumentToken: "NSE_EQ|INE002A01018",
      side: "BUY",
      orderType: "MARKET",
      product: "CNC",
      quantity: 1,
      price: 1215,
      validity: "DAY",
    });
    expect(oDup.brokerOrderId).toBe(o1.brokerOrderId);

    // 3. LIMIT order -> modify -> cancel -> reconciliation
    const lim = await adapter.placeOrder({
      clientOrderId: "MOCK-LIM-1",
      symbol: "TCS.NS",
      exchange: "NSE",
      instrumentToken: "NSE_EQ|INE467B01029",
      side: "BUY",
      orderType: "LIMIT",
      product: "CNC",
      quantity: 1,
      price: 2450,
      validity: "DAY",
    });
    expect(lim.status).toBe("OPEN");
    const mod = await adapter.modifyOrder(lim.brokerOrderId!, { price: 2440 });
    expect(mod.ok).toBe(true);
    expect(mod.averagePriceInr).toBe(2440);
    const can = await adapter.cancelOrder(lim.brokerOrderId!);
    expect(can.status).toBe("CANCELLED");

    const reconOk = await adapter.reconcileOrdersAndPositions(["RELIANCE.NS"]);
    expect(reconOk.reconciled).toBe(true);
    const reconMiss = await adapter.reconcileOrdersAndPositions(["INFY.NS"]);
    expect(reconMiss.reconciled).toBe(false);

    // 4. Rate limit (HTTP 429) & broker error normalization
    mock.rateLimitNext = true;
    const rl = await adapter.placeOrder({
      clientOrderId: "MOCK-RL-1",
      symbol: "INFY.NS",
      exchange: "NSE",
      instrumentToken: "NSE_EQ|INE009A01021",
      side: "BUY",
      orderType: "MARKET",
      product: "CNC",
      quantity: 1,
      validity: "DAY",
    });
    expect(rl.ok).toBe(false);
    expect(rl.rateLimited).toBe(true);
    expect(rl.errorCode).toBe("RATE_LIMITED_429");

    mock.failNextError = "Margin shortfall";
    const errRes = await adapter.placeOrder({
      clientOrderId: "MOCK-ERR-1",
      symbol: "INFY.NS",
      exchange: "NSE",
      instrumentToken: "NSE_EQ|INE009A01021",
      side: "BUY",
      orderType: "MARKET",
      product: "CNC",
      quantity: 1,
      validity: "DAY",
    });
    expect(errRes.ok).toBe(false);
    expect(errRes.errorCode).toBe("BROKER_ERROR");

    // 5. Token expiration blocks execution & fails gate 2
    mock.tokenExpiresAt = Date.now() - 1000;
    const authExp = adapter.checkAuthStatus();
    expect(authExp.tokenExpired).toBe(true);
    expect(authExp.authenticated).toBe(false);
    expect((await gate.evaluateLiveGates(reg, true)).allPassed).toBe(false);

    // 6. Pause new orders keeps monitoring active; Emergency Stop engages kill switch & resets to PAPER
    const paused = gate.setNewOrdersPaused(true, "Owner");
    expect(paused.newOrdersPaused).toBe(true);
    expect(paused.monitoringActive).toBe(true);
    const estop = gate.emergencyStop(reg, "Test emergency shutdown", "Owner");
    expect(estop.mode).toBe("PAPER");
    expect(estop.killSwitchEngaged).toBe(true);
    expect(reg.guard.getKillSwitch().engaged).toBe(true);

    reg.dispose();
  });

  it("protects all /api/omniverse/trading-mode/* HTTP routes with fail-closed auth and returns 409 on live activation", async () => {
    process.env.OMNIVERSE_STATE_PATH = makeTempState();
    process.env.PAPER_TRADING_ONLY = "true";

    const app = Fastify();
    const adminAuth = createAdminAuthenticator({ ADMIN_PASSWORD: STRONG_PW });
    registerOmniverseRoutes(app, adminAuth);
    registerTradingModeRoutes(app, adminAuth);
    await app.ready();

    try {
      for (const req of [
        { method: "GET" as const, url: "/api/omniverse/trading-mode/status" },
        { method: "GET" as const, url: "/api/omniverse/trading-mode/live-gates" },
        { method: "POST" as const, url: "/api/omniverse/trading-mode/new-orders-toggle", payload: { paused: true } },
        { method: "POST" as const, url: "/api/omniverse/trading-mode/activate-live", payload: { ownerConfirmed: true } },
        { method: "POST" as const, url: "/api/omniverse/trading-mode/emergency-stop", payload: { reason: "test" } },
      ]) {
        const res = await app.inject(req);
        expect(res.statusCode).toBe(401);
      }

      const login = await app.inject({ method: "POST", url: "/api/omniverse/auth/login", payload: { password: STRONG_PW } });
      const headers = { cookie: cookiePair(login.headers["set-cookie"]) };

      const st = await app.inject({ method: "GET", url: "/api/omniverse/trading-mode/status", headers });
      expect(st.statusCode).toBe(200);
      expect(st.json().mode).toBe("PAPER");
      expect(st.json().paperTradingOnly).toBe(true);
      expect(st.json().live.liveStatusLabel).toBe("BROKER NOT CONNECTED");

      const act = await app.inject({
        method: "POST",
        url: "/api/omniverse/trading-mode/activate-live",
        headers,
        payload: { ownerConfirmed: true },
      });
      expect(act.statusCode).toBe(409);
      expect(act.json().code).toBe("BROKER_NOT_CONNECTED");

      const tog = await app.inject({
        method: "POST",
        url: "/api/omniverse/trading-mode/new-orders-toggle",
        headers,
        payload: { paused: true },
      });
      expect(tog.statusCode).toBe(200);
      expect(tog.json().newOrdersPaused).toBe(true);
    } finally {
      await app.close();
    }
  });
});
