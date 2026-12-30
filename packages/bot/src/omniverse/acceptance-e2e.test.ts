import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Fastify from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import { createAdminAuthenticator } from "../auth.js";
import { registerBoardroomRoutes } from "./boardroom/routes.js";
import { registerCopyStrategyRoutes } from "./copy-strategy-routes.js";
import { registerIntegrationCentreRoutes } from "./integrations/routes.js";
import { registerOmniverseV1Routes } from "./products/routes.js";
import { OmniverseRegistry, getOmniverseRegistry } from "./registry.js";
import { registerOmniverseRoutes } from "./routes.js";

const STRONG_PW = "OmniverseMasterE2E!2026#Pass";
const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "omniverse-e2e-"));
  tempDirs.push(dir);
  return dir;
}

function extractCookie(setCookie: string | string[] | undefined): string {
  const raw = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  expect(raw).toBeTruthy();
  return String(raw).split(";")[0];
}

describe("OMNIVERSE TRADING — MANDATORY END-TO-END ACCEPTANCE SCENARIOS (TEST A – TEST H)", () => {
  const savedStatePath = process.env.OMNIVERSE_STATE_PATH;

  afterEach(() => {
    if (savedStatePath !== undefined) process.env.OMNIVERSE_STATE_PATH = savedStatePath;
    else delete process.env.OMNIVERSE_STATE_PATH;
    while (tempDirs.length > 0) {
      fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
    }
  });

  it("executes TEST A through TEST H + Financial Document Analysis end-to-end over HTTP and disk restart recovery", async () => {
    const dir = makeTempDir();
    const stateFile = path.join(dir, "omniverse-state.json");
    process.env.OMNIVERSE_STATE_PATH = stateFile;
    process.env.PAPER_TRADING_ONLY = "true";

    const adminAuth = createAdminAuthenticator({ ADMIN_PASSWORD: STRONG_PW });
    const app = Fastify({ logger: false, trustProxy: true });
    registerOmniverseRoutes(app, adminAuth);
    registerBoardroomRoutes(app, adminAuth);
    registerCopyStrategyRoutes(app, adminAuth);
    registerIntegrationCentreRoutes(app, adminAuth);
    registerOmniverseV1Routes(app, adminAuth);

    const registry = getOmniverseRegistry();
    // Reset paper account & risk cleanly for deterministic E2E assertions
    registry.guard.setKillSwitch(false, "E2E test reset", "test-harness");
    registry.execute.resetAccount(100_000);

    try {
      // ---------------------------------------------------------------------
      // SIGN IN (HttpOnly Cookie Session)
      // ---------------------------------------------------------------------
      const loginRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/auth/login",
        payload: { password: STRONG_PW },
      });
      expect(loginRes.statusCode).toBe(200);
      const cookie = extractCookie(loginRes.headers["set-cookie"]);

      // Verify mandatory safety flags exposed on /api/omniverse/health
      const healthRes = await app.inject({ method: "GET", url: "/api/omniverse/health" });
      expect(healthRes.statusCode).toBe(200);
      const health = healthRes.json();
      expect(health.PAPER_TRADING_ONLY).toBe(true);
      expect(health.LIVE_TRADING_ENABLED).toBe(false);
      expect(health.BROKER_CONNECTED).toBe(false);
      expect(health.engineCount).toBe(8);

      // ---------------------------------------------------------------------
      // TEST A: Sign in -> Market Terminal -> Retrieve quote -> provider, timestamp, freshness
      // ---------------------------------------------------------------------
      const marketRes = await app.inject({
        method: "GET",
        url: "/api/omniverse/market-data?symbol=BTC/USDT&timeframe=1h&limit=60&mode=simulated",
        headers: { cookie },
      });
      expect(marketRes.statusCode).toBe(200);
      const marketBody = marketRes.json();
      expect(marketBody.symbol).toBe("BTC/USDT");
      expect(typeof marketBody.source).toBe("string");
      expect(marketBody.provenance).toBe("SIMULATED");
      expect(Array.isArray(marketBody.candles)).toBe(true);
      expect(marketBody.candles.length).toBeGreaterThanOrEqual(40);
      expect(typeof marketBody.fetchedAt).toBe("number");
      expect(typeof marketBody.candles[0].timestamp).toBe("number");

      // ---------------------------------------------------------------------
      // TEST B: Boardroom -> Create Meeting -> Select Agents -> Start -> Actual Agents Join -> Report Saved
      // ---------------------------------------------------------------------
      const startMeetingRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/boardroom/meetings/start",
        headers: { cookie },
        payload: {
          title: "Acceptance Test B — Governance Review",
          topic: "Verify real backend agent attendance and paper safety",
          participants: ["OMNI_DATA", "OMNI_QUANT", "OMNI_GUARD"],
        },
      });
      expect(startMeetingRes.statusCode).toBe(201);
      const meetingBody = startMeetingRes.json();
      expect(meetingBody.ok).toBe(true);
      expect(meetingBody.meeting.id).toBeTruthy();
      expect(meetingBody.meeting.orchestration.totalInvited).toBe(3);
      expect(meetingBody.meeting.orchestration.completedCount).toBe(3);
      expect(meetingBody.meeting.memberReports.length).toBe(3);
      expect(meetingBody.meeting.minutesMarkdown).toContain("PAPER_TRADING_ONLY=true");

      // ---------------------------------------------------------------------
      // TEST C: Configure Strategy -> Run Backtest -> Inspect Trades -> Save Results
      // ---------------------------------------------------------------------
      const btRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/backtest",
        headers: { cookie },
        payload: {
          symbol: "BTC/USDT",
          timeframe: "1h",
          strategyId: "EMA_CROSSOVER",
          params: { fastPeriod: 8, slowPeriod: 21 },
          initialCapital: 100_000,
          positionSizePct: 40,
          feeBps: 6,
          slippageBps: 3,
          outOfSamplePct: 25,
          executionTiming: "NEXT_OPEN",
          mode: "simulated",
          limit: 160,
        },
      });
      expect(btRes.statusCode).toBe(200);
      const btBody = btRes.json().result;
      expect(btBody.id).toBeTruthy();
      expect(btBody.executionTiming).toBe("NEXT_OPEN");
      expect(btBody.dataValidation?.valid).toBe(true);
      expect(typeof btBody.metrics.totalReturnPct).toBe("number");
      expect(typeof btBody.metrics.maxDrawdownPct).toBe("number");
      expect(Array.isArray(btBody.trades)).toBe(true);

      // ---------------------------------------------------------------------
      // TEST D: Paper Account -> Submit Virtual Order -> OMNI GUARD -> Simulated Execution -> Balance & Position Updated
      // ---------------------------------------------------------------------
      const acctBefore = (await app.inject({ method: "GET", url: "/api/omniverse/portfolio", headers: { cookie } })).json();
      const orderRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/orders",
        headers: { cookie },
        payload: {
          symbol: "BTC/USDT",
          side: "BUY",
          type: "MARKET",
          quantity: 0.05,
          strategyId: "ACCEPTANCE_TEST_D",
          mode: "PAPER",
          dataMode: "simulated",
          clientOrderId: "e2e-order-d-001",
        },
      });
      expect(orderRes.statusCode).toBe(200);
      const orderBody = orderRes.json();
      expect(orderBody.ok).toBe(true);
      expect(orderBody.order.executionMode).toBe("PAPER_ONLY");
      expect(orderBody.order.status).toBe("FILLED");
      expect(orderBody.order.riskAuditId).toBeTruthy();

      const acctAfter = (await app.inject({ method: "GET", url: "/api/omniverse/portfolio", headers: { cookie } })).json();
      expect(acctAfter.cashUsd).toBeLessThan(acctBefore.cashUsd);
      expect(acctAfter.positions.some((p: { symbol: string; quantity: number }) => p.symbol === "BTC/USDT" && p.quantity >= 0.05)).toBe(true);

      // ---------------------------------------------------------------------
      // TEST E: Copy Strategy -> Start Copying -> Receive Signal -> OMNI GUARD -> Paper Execute -> Record Copy History
      // ---------------------------------------------------------------------
      const createSubRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/copy-strategies/subscriptions",
        headers: { cookie },
        payload: {
          strategyId: "EMA_CROSSOVER",
          symbol: "ETH/USDT",
          timeframe: "1h",
          allocatedCapitalUsd: 8000,
          maxOrderNotionalUsd: 3000,
        },
      });
      expect(createSubRes.statusCode).toBe(200);
      const subId = createSubRes.json().subscription.id;
      expect(createSubRes.json().safety.LIVE_ORDER_COPYING_ENABLED).toBe(false);

      const evalCopyRes = await app.inject({
        method: "POST",
        url: `/api/omniverse/copy-strategies/subscriptions/${subId}/evaluate`,
        headers: { cookie },
        payload: {
          mode: "simulated",
          signalAction: "BUY",
          signalReason: "EMA fast crossed above slow on 1h simulated candles",
          clientSignalId: "e2e-sig-001",
        },
      });
      expect(evalCopyRes.statusCode).toBe(200);
      const evalCopyBody = evalCopyRes.json();
      expect(evalCopyBody.record.guardDecision).toBe("ALLOWED");
      expect(evalCopyBody.record.liveBrokerOrderSent).toBe(false);
      expect(evalCopyBody.record.paperOrderStatus).toBe("FILLED");
      expect(evalCopyBody.record.paperOrderId).toBeTruthy();

      // Duplicate signal idempotency check
      const dupCopyRes = await app.inject({
        method: "POST",
        url: `/api/omniverse/copy-strategies/subscriptions/${subId}/evaluate`,
        headers: { cookie },
        payload: {
          mode: "simulated",
          signalAction: "BUY",
          signalReason: "Duplicate signal replay",
          clientSignalId: "e2e-sig-001",
        },
      });
      expect(dupCopyRes.statusCode).toBe(409);

      // Stop copying cleanly
      const stopSubRes = await app.inject({
        method: "POST",
        url: `/api/omniverse/copy-strategies/subscriptions/${subId}/status`,
        headers: { cookie },
        payload: { status: "STOPPED" },
      });
      expect(stopSubRes.statusCode).toBe(200);
      expect(stopSubRes.json().subscription.status).toBe("STOPPED");

      // ---------------------------------------------------------------------
      // TEST F: API Settings -> Configure provider -> Protect secret -> Accurate masked status
      // ---------------------------------------------------------------------
      const rawKey = "TWELVE_SECRET_ACCEPTANCE_998877";
      const saveApiRes = await app.inject({
        method: "PUT",
        url: "/api/omniverse/integrations/TWELVEDATA",
        headers: { cookie },
        payload: { apiKey: rawKey },
      });
      expect(saveApiRes.statusCode).toBe(200);
      const saveApiText = saveApiRes.body;
      expect(saveApiText).not.toContain(rawKey);
      expect(saveApiRes.json().integration.maskedFields.apiKey).toBe("••••8877");
      expect(saveApiRes.json().integration.connectionStatus).toBe("CONFIGURED_UNTESTED");

      // Clean up saved integration
      await app.inject({ method: "DELETE", url: "/api/omniverse/integrations/TWELVEDATA", headers: { cookie } });

      // ---------------------------------------------------------------------
      // FINTECH DOCUMENT ANALYSIS: Deterministic extraction & persistence
      // ---------------------------------------------------------------------
      const docRes = await app.inject({
        method: "POST",
        url: "/api/v1/products/fintech/documents/analyze",
        headers: { cookie },
        payload: {
          title: "Reliance Industries Q3 FY26 Results",
          ticker: "RELIANCE.NS",
          documentType: "EARNINGS_RELEASE",
          content: [
            "Total Revenue stood at ₹2,40,000 crore with strong demand and growth across segments.",
            "EBITDA reached ₹44,000 crore reflecting margin expansion.",
            "Profit After Tax (PAT) was ₹21,600 crore; Diluted EPS was ₹31.90.",
            "Cash and cash equivalents stood at ₹1,85,000 crore against Total Debt of ₹3,10,000 crore.",
            "Risk note: Refinery margins face inflationary pressure and regulatory risk headwind.",
            "FY27 Outlook: Management expects to maintain disciplined capital expenditure.",
          ].join("\n"),
        },
      });
      expect(docRes.statusCode).toBe(200);
      const docBody = docRes.json();
      expect(docBody.report.analysisMode).toBe("DETERMINISTIC_EXTRACTION");
      expect(docBody.report.extractedMetrics.length).toBeGreaterThanOrEqual(5);
      const netMargin = docBody.report.derivedRatios.find((r: { name: string }) => r.name === "Net Profit Margin");
      expect(netMargin?.status).toBe("COMPUTED");
      expect(netMargin?.valuePct).toBeCloseTo(9.0, 1);
      expect(docBody.report.riskClauses.length).toBeGreaterThanOrEqual(1);
      expect(docBody.report.guidanceClauses.length).toBeGreaterThanOrEqual(1);

      // ---------------------------------------------------------------------
      // TEST H: Exceed risk threshold -> Reject order -> Save audit event -> Confirm Kill Switch
      // ---------------------------------------------------------------------
      const excessiveRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/orders",
        headers: { cookie },
        payload: {
          symbol: "BTC/USDT",
          side: "BUY",
          type: "MARKET",
          quantity: 100, // Far exceeds maxOrderNotionalUsd
          strategyId: "ACCEPTANCE_TEST_H",
          mode: "PAPER",
          dataMode: "simulated",
        },
      });
      expect(excessiveRes.statusCode).toBe(400);
      const excessiveBody = excessiveRes.json();
      expect(excessiveBody.ok).toBe(false);
      expect(excessiveBody.code || excessiveBody.order?.status).toBeTruthy();

      // Engage Kill Switch & confirm even a tiny order is rejected
      const ksRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/risk/kill-switch",
        headers: { cookie },
        payload: { engaged: true, reason: "Acceptance Test H Emergency Halt" },
      });
      expect(ksRes.statusCode).toBe(200);
      expect(ksRes.json().killSwitch.engaged).toBe(true);

      const blockedByKs = await app.inject({
        method: "POST",
        url: "/api/omniverse/orders",
        headers: { cookie },
        payload: {
          symbol: "BTC/USDT",
          side: "BUY",
          type: "MARKET",
          quantity: 0.001,
          strategyId: "ACCEPTANCE_TEST_H_KS",
          mode: "PAPER",
          dataMode: "simulated",
        },
      });
      expect(blockedByKs.statusCode).toBe(400);
      expect(blockedByKs.json().code).toBe("KILL_SWITCH_ACTIVE");

      // ---------------------------------------------------------------------
      // TEST G: Flush & simulate full process restart -> recover all persisted records without duplicates
      // ---------------------------------------------------------------------
      expect(registry.flushPersist()).toBe(true);
      expect(fs.existsSync(stateFile)).toBe(true);

      const restarted = new OmniverseRegistry({ persist: true });
      try {
        expect(restarted.execute.getSnapshot().orders.length).toBeGreaterThanOrEqual(2);
        expect(restarted.boardroom.listMeetings().some((m) => m.id === meetingBody.meeting.id)).toBe(true);
        expect(restarted.copyStrategy.listSubscriptions().some((s) => s.id === subId)).toBe(true);
        expect(restarted.copyStrategy.listSignalHistory(subId).length).toBe(1);
        expect(restarted.financialDocs.listReports().some((r) => r.id === docBody.report.id)).toBe(true);
        expect(restarted.guard.getKillSwitch().engaged).toBe(true);
        expect(restarted.guard.verifyAuditChain().intact).toBe(true);

        // Replaying the same clientOrderId after restart must NOT create a duplicate execution!
        restarted.guard.setKillSwitch(false, "Post-restart duplicate check", "test-harness");
        const replay = restarted.execute.submitOrder({
          symbol: "BTC/USDT",
          side: "BUY",
          type: "MARKET",
          quantity: 0.05,
          strategyId: "ACCEPTANCE_TEST_D",
          mode: "PAPER",
          clientOrderId: "e2e-order-d-001",
        });
        expect(replay.ok).toBe(false);
        expect(replay.code).toBe("DUPLICATE_CLIENT_ORDER_ID");
      } finally {
        restarted.dispose();
      }
    } finally {
      registry.guard.setKillSwitch(false, "Cleanup", "test-harness");
      await app.close();
    }
  });
});
