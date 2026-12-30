import Fastify from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createAdminAuthenticator } from "../auth.js";
import { registerBoardroomRoutes } from "./boardroom/routes.js";
import { registerEngineCommandRoutes } from "./engine-command-routes.js";
import { getOmniverseRegistry } from "./registry.js";
import { registerOmniverseRoutes } from "./routes.js";
import { registerTradingModeRoutes } from "./trading-mode/routes.js";

const TEST_ADMIN_PASS = "OmniverseUpgradeTest#2026!";

describe("OMNIVERSE Platform Upgrade — Real 8-Agent Boardroom, Admin Live Unlock & Beginner APIs", () => {
  const app = Fastify();
  const authHeader = { authorization: `Bearer ${TEST_ADMIN_PASS}` };
  const prevAllowTestRef = process.env.ALLOW_TEST_REFERENCE_PRICE;

  beforeAll(async () => {
    process.env.ALLOW_TEST_REFERENCE_PRICE = "true";
    const adminAuth = createAdminAuthenticator({ ADMIN_PASSWORD: TEST_ADMIN_PASS });
    registerOmniverseRoutes(app, adminAuth);
    registerBoardroomRoutes(app, adminAuth);
    registerTradingModeRoutes(app, adminAuth);
    registerEngineCommandRoutes(app, adminAuth);
    await app.ready();
  });

  beforeEach(() => {
    const registry = getOmniverseRegistry();
    registry.guard.setKillSwitch(false, "Test reset", "Test");
    registry.startAllSupported("Test");
    registry.tradingMode.lockLiveTrading("Test", "Reset to paper trading");
  });

  afterAll(async () => {
    const registry = getOmniverseRegistry();
    registry.guard.setKillSwitch(false, "Test cleanup", "Test");
    registry.startAllSupported("Test");
    if (prevAllowTestRef === undefined) delete process.env.ALLOW_TEST_REFERENCE_PRICE;
    else process.env.ALLOW_TEST_REFERENCE_PRICE = prevAllowTestRef;
    await app.close();
  });

  it("enforces fail-closed 401 authentication on all new Boardroom, Beginner, and Live Unlock routes", async () => {
    const endpoints: Array<{ method: "GET" | "POST"; url: string; payload?: Record<string, unknown> }> = [
      { method: "GET", url: "/api/omniverse/beginner/home" },
      { method: "GET", url: "/api/omniverse/trading-mode/unlock-checklist" },
      { method: "POST", url: "/api/omniverse/trading-mode/test-broker", payload: {} },
      { method: "POST", url: "/api/omniverse/trading-mode/test-risk", payload: {} },
      { method: "POST", url: "/api/omniverse/trading-mode/unlock-live", payload: {} },
      { method: "POST", url: "/api/omniverse/trading-mode/lock-live", payload: {} },
      { method: "POST", url: "/api/omniverse/boardroom/meetings/MTG-NONE/invite-all", payload: {} },
      { method: "POST", url: "/api/omniverse/boardroom/meetings/MTG-NONE/retry-failed", payload: {} },
      { method: "POST", url: "/api/omniverse/boardroom/meetings/MTG-NONE/heartbeat", payload: {} },
    ];

    for (const ep of endpoints) {
      const res = await app.inject({
        method: ep.method,
        url: ep.url,
        payload: ep.payload,
      });
      expect(res.statusCode, `${ep.method} ${ep.url} must fail closed`).toBe(401);
    }
  });

  it("genuinely connects and joins all 8 AI agents with unique ackIds, heartbeats, activity log, and plain-English summary", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/omniverse/boardroom/meetings/start",
      headers: authHeader,
      payload: { title: "Full 8-Agent Verification Meeting" },
    });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    const mtg = body.meeting;

    expect(mtg.id).toMatch(/^MTG-/);
    expect(mtg.status).toBe("ACTIVE");
    expect(mtg.joinedCount).toBe(8);
    expect(mtg.failedCount).toBe(0);
    expect(mtg.heartbeatActive).toBe(true);
    expect(mtg.memberReports).toHaveLength(8);
    expect(Object.keys(mtg.participantStates)).toHaveLength(8);

    const ackIds = new Set<string>();
    for (const engineId of mtg.participants) {
      const ps = mtg.participantStates[engineId];
      expect(ps.state).toBe("COMPLETED");
      expect(ps.ackId).toMatch(/^ack_e\d_/);
      expect(ps.joinedAt).toBeTypeOf("number");
      expect(ps.lastHeartbeatAt).toBeTypeOf("number");
      ackIds.add(ps.ackId);
    }
    expect(ackIds.size).toBe(8);
    expect(mtg.activityLog.length).toBeGreaterThanOrEqual(8);
    expect(mtg.beginnerSummary.agentBullets).toHaveLength(8);
    expect(["Positive", "Negative", "Uncertain"]).toContain(mtg.beginnerSummary.marketTrend);
    expect(["Lower Risk", "Moderate Risk", "High Risk"]).toContain(mtg.beginnerSummary.riskLevel);
  });

  it("honestly marks stopped engines as FAILED without faking JOINED, then reconnects them on Retry Join", async () => {
    const registry = getOmniverseRegistry();
    // Stop E4 OMNI_PREDICT before starting the meeting
    const stopRes = registry.controlEngine("OMNI_PREDICT", "STOP", "Test");
    expect(stopRes.ok).toBe(true);

    const startRes = await app.inject({
      method: "POST",
      url: "/api/omniverse/boardroom/meetings/start",
      headers: authHeader,
      payload: { title: "Partial Failure & Retry Test" },
    });
    expect(startRes.statusCode).toBe(201);
    const mtg = startRes.json().meeting;

    expect(mtg.joinedCount).toBe(7);
    expect(mtg.failedCount).toBe(1);
    expect(mtg.participantStates.OMNI_PREDICT.state).toBe("FAILED");
    expect(mtg.participantStates.OMNI_PREDICT.ackId).toBeNull();
    expect(mtg.participantStates.OMNI_PREDICT.failureReason).toMatch(/STOPPED|OFFLINE/i);

    // Restart OMNI_PREDICT and retry failed agents
    registry.controlEngine("OMNI_PREDICT", "START", "Test");
    const retryRes = await app.inject({
      method: "POST",
      url: `/api/omniverse/boardroom/meetings/${encodeURIComponent(mtg.id)}/retry-failed`,
      headers: authHeader,
      payload: { engineId: "OMNI_PREDICT" },
    });
    expect(retryRes.statusCode).toBe(200);
    const updated = retryRes.json().meeting;

    expect(updated.joinedCount).toBe(8);
    expect(updated.failedCount).toBe(0);
    expect(updated.participantStates.OMNI_PREDICT.state).toBe("COMPLETED");
    expect(updated.participantStates.OMNI_PREDICT.ackId).toMatch(/^ack_e4_/);
    expect(updated.participantStates.OMNI_PREDICT.retryCount).toBe(1);
  });

  it("detects mid-meeting engine stop via real heartbeat check and marks participant DISCONNECTED", async () => {
    const startRes = await app.inject({
      method: "POST",
      url: "/api/omniverse/boardroom/meetings/start",
      headers: authHeader,
      payload: { title: "Heartbeat Disconnect Verification" },
    });
    const mtg = startRes.json().meeting;
    expect(mtg.joinedCount).toBe(8);

    const registry = getOmniverseRegistry();
    registry.controlEngine("OMNI_BACKTEST", "STOP", "Test");

    const hbRes = await app.inject({
      method: "POST",
      url: `/api/omniverse/boardroom/meetings/${encodeURIComponent(mtg.id)}/heartbeat`,
      headers: authHeader,
      payload: {},
    });
    expect(hbRes.statusCode, hbRes.body).toBe(200);
    const hbBody = hbRes.json();
    expect(hbBody.joinedCount).toBe(7);
    expect(hbBody.failedCount).toBe(1);
    expect(hbBody.meeting.participantStates.OMNI_BACKTEST.state).toBe("DISCONNECTED");
  });

  it("handles simultaneous meeting start requests and clean meeting termination without state corruption", async () => {
    const [resA, resB] = await Promise.all([
      app.inject({
        method: "POST",
        url: "/api/omniverse/boardroom/meetings/start",
        headers: authHeader,
        payload: { title: "Concurrent Session Alpha" },
      }),
      app.inject({
        method: "POST",
        url: "/api/omniverse/boardroom/meetings/start",
        headers: authHeader,
        payload: { title: "Concurrent Session Beta" },
      }),
    ]);

    expect(resA.statusCode).toBe(201);
    expect(resB.statusCode).toBe(201);
    const mtgA = resA.json().meeting;
    const mtgB = resB.json().meeting;
    expect(mtgA.id).not.toBe(mtgB.id);
    expect(mtgA.joinedCount).toBe(8);
    expect(mtgB.joinedCount).toBe(8);

    // End Session Alpha and verify post-end questions are blocked cleanly
    const endRes = await app.inject({
      method: "POST",
      url: `/api/omniverse/boardroom/meetings/${encodeURIComponent(mtgA.id)}/end`,
      headers: authHeader,
      payload: { closingNote: "Completed QA check" },
    });
    expect(endRes.statusCode).toBe(200);
    expect(endRes.json().meeting.status).toBe("ENDED");
    expect(endRes.json().meeting.heartbeatActive).toBe(false);

    const askEnded = await app.inject({
      method: "POST",
      url: `/api/omniverse/boardroom/meetings/${encodeURIComponent(mtgA.id)}/ask`,
      headers: authHeader,
      payload: { question: "Should not run after end" },
    });
    expect(askEnded.statusCode).toBe(400);
  });

  it("enforces all 11 Admin Live Trading Unlock checks and blocks unlock when password is wrong or broker/policy is unmet", async () => {
    // 1. Inspect 11-check checklist
    const clRes = await app.inject({
      method: "GET",
      url: "/api/omniverse/trading-mode/unlock-checklist",
      headers: authHeader,
    });
    expect(clRes.statusCode).toBe(200);
    const cl = clRes.json();
    expect(cl.checks).toHaveLength(11);
    expect(cl.paperTradingOnly).toBe(true);
    expect(cl.liveTradingEnabled).toBe(false);
    expect(cl.allPassed).toBe(false);

    // 2. Broker connectivity test honestly fails when no Upstox token is configured
    const brokerTestRes = await app.inject({
      method: "POST",
      url: "/api/omniverse/trading-mode/test-broker",
      headers: authHeader,
      payload: {},
    });
    expect(brokerTestRes.statusCode).toBe(200);
    expect(brokerTestRes.json().test.passed).toBe(false);

    // 3. Risk-engine test passes when OMNI GUARD is running, protected, and kill switch is clear
    const riskTestRes = await app.inject({
      method: "POST",
      url: "/api/omniverse/trading-mode/test-risk",
      headers: authHeader,
      payload: {},
    });
    expect(riskTestRes.statusCode).toBe(200);
    expect(riskTestRes.json().test.passed).toBe(true);

    // 4. Wrong password is rejected with 401
    const wrongPassRes = await app.inject({
      method: "POST",
      url: "/api/omniverse/trading-mode/unlock-live",
      headers: authHeader,
      payload: {
        adminPassword: "WrongPassword#9999!",
        confirmRealMoneyLossRisk: true,
        confirmAccountOwnership: true,
        confirmRegulatoryCompliance: true,
      },
    });
    expect(wrongPassRes.statusCode).toBe(401);
    expect(wrongPassRes.json().mode).toBe("PAPER");

    // 5. Correct password + all confirmations STILL blocked (409) because broker is disconnected & PAPER_TRADING_ONLY=true
    const unlockBlockedRes = await app.inject({
      method: "POST",
      url: "/api/omniverse/trading-mode/unlock-live",
      headers: authHeader,
      payload: {
        adminPassword: TEST_ADMIN_PASS,
        confirmRealMoneyLossRisk: true,
        confirmAccountOwnership: true,
        confirmRegulatoryCompliance: true,
      },
    });
    expect(unlockBlockedRes.statusCode).toBe(409);
    const unlockBody = unlockBlockedRes.json();
    expect(unlockBody.ok).toBe(false);
    expect(unlockBody.mode).toBe("PAPER");
    expect(unlockBody.failedChecks.some((c: { id: string }) => c.id === "BROKER_API_CONNECTED")).toBe(true);
    expect(unlockBody.failedChecks.some((c: { id: string }) => c.id === "REGULATORY_RESTRICTIONS_VERIFIED")).toBe(true);
  });

  it("prevents OMNI GUARD from ever being disabled and enforces risk limits & duplicate paper order prevention", async () => {
    // OMNI GUARD cannot be stopped directly
    const stopGuard = await app.inject({
      method: "POST",
      url: "/api/omniverse/engines/OMNI_GUARD/control",
      headers: authHeader,
      payload: { action: "STOP" },
    });
    expect(stopGuard.statusCode).toBe(409);
    expect(stopGuard.json().code).toBe("CRITICAL_ENGINE_PROTECTED");

    // Oversized order rejected by OMNI GUARD risk limits
    const oversized = await app.inject({
      method: "POST",
      url: "/api/omniverse/orders",
      headers: authHeader,
      payload: {
        symbol: "BTC/USDT",
        side: "BUY",
        quantity: 500,
        type: "MARKET",
        dataMode: "simulated",
        referencePrice: 50000,
      },
    });
    expect([400, 422]).toContain(oversized.statusCode);
    expect(oversized.json().ok).toBe(false);

    // Valid small paper order executes cleanly
    const order1 = await app.inject({
      method: "POST",
      url: "/api/omniverse/orders",
      headers: authHeader,
      payload: {
        symbol: "BTC/USDT",
        side: "BUY",
        quantity: 0.01,
        type: "MARKET",
        dataMode: "simulated",
        referencePrice: 50000,
      },
    });
    expect([200, 201]).toContain(order1.statusCode);
    expect(order1.json().ok).toBe(true);

    // Duplicate clientOrderId prevention via India Paper Trading adapter
    const registry = getOmniverseRegistry();
    const dupKey = `dup-check-${Date.now()}`;
    const verifiedQuoteOverride = {
      symbol: "RELIANCE.NS",
      price: 1450,
      bid: 1449.5,
      ask: 1450.5,
      change24hPct: 0.5,
      volume24h: 1000000,
      currency: "INR" as const,
      source: "TEST_VERIFIED",
      provenance: "DELAYED" as const,
      timestamp: Date.now(),
      fresh: true,
    };
    const ind1 = await registry.indiaPaper.submitOrder({
      symbol: "RELIANCE.NS",
      side: "BUY",
      quantity: 1,
      type: "MARKET",
      clientOrderId: dupKey,
      verifiedQuoteOverride,
    });
    const ind2 = await registry.indiaPaper.submitOrder({
      symbol: "RELIANCE.NS",
      side: "BUY",
      quantity: 1,
      type: "MARKET",
      clientOrderId: dupKey,
      verifiedQuoteOverride,
    });
    expect(ind1.ok).toBe(true);
    expect(ind1.order?.id).toBeTruthy();
    // Same clientOrderId must be rejected as duplicate without creating a second fill
    expect(ind2.ok).toBe(false);
    expect(ind2.code).toBe("DUPLICATE_CLIENT_ORDER_ID");
  });

  it("returns real plain-English answers for all 5 Beginner Home questions", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/omniverse/beginner/home",
      headers: authHeader,
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.ok).toBe(true);
    expect(body.questions.market.summary).toBeTypeOf("string");
    expect(body.questions.aiAgents.totalCount).toBe(8);
    expect(body.questions.portfolioSafety.omniGuardActive).toBe(true);
    expect(body.questions.tradingMode.paperTradingOnly).toBe(true);
    expect(body.questions.nextLearningStep.recommendedLessonTitle).toBeTypeOf("string");
  });
});
