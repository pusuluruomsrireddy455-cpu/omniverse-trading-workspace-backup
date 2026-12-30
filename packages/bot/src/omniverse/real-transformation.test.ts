import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createAdminAuthenticator } from "../auth.js";
import { createServer } from "../server.js";
import { executePermittedAgentTool, getBoardroomAgentSpec } from "./boardroom/orchestrator.js";
import type { BoardroomContextSnapshot } from "./boardroom/types.js";
import { evaluateIndianBrokerCompliance, inspectBrokerAccountReadOnly } from "./brokers/compliance.js";
import { ApiManagementCentre } from "./integrations/api-management-centre.js";
import { validateHistoricalCandles } from "./omni-backtest.js";
import { generateSimulatedCandles } from "./omni-data.js";
import { buildLiveSystemAuditReport } from "./ops/system-audit.js";
import { OmniverseRegistry } from "./registry.js";
import { UpstoxHttpExecutionClient } from "./trading-mode/upstox-http-client.js";

function makeTempDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "omniverse-real-test-"));
}

function makeTestContext(): BoardroomContextSnapshot {
  return {
    generatedAt: Date.now(),
    paperTradingOnly: true,
    adminAuthEnabled: true,
    singleTenantMode: true,
    istClock: "2026-12-29 10:15:00 IST",
    nseSession: "OPEN",
    bseSession: "OPEN",
    opsStatus: "HEALTHY",
    databaseStatus: "HEALTHY",
    persistenceStatus: "READY",
    auditChainValid: true,
    providers: { yahoo: "OK", coingecko: "OK" },
    fxUsdInr: { available: true, rate: 86.25, provider: "test", provenance: "DELAYED", timestamp: Date.now() },
    apiMetrics: {
      totalRequests: 12,
      error4xxCount: 0,
      error5xxCount: 0,
      serverErrorRatePct: 0,
      avgLatencyMs: 8.4,
      p95LatencyMs: 18.2,
    },
  };
}

describe("OMNIVERSE REAL SOFTWARE TRANSFORMATION", () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop()!;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  // -------------------------------------------------------------------------
  // 1. API MANAGEMENT CENTRE (5 CATEGORIES, AES-256-GCM, MASKING, SSRF, WIRING)
  // -------------------------------------------------------------------------
  it("encrypts credentials at rest with AES-256-GCM, masks secrets, blocks SSRF webhooks, and wires into live adapters", async () => {
    const dir = makeTempDir();
    tempDirs.push(dir);
    const vaultFile = path.join(dir, "integrations-vault.enc.json");
    const secretValue = "AIzaSyRealSecretTestKey9876543210";

    const centre = new ApiManagementCentre({
      secret: "super-strong-vault-passphrase-2026!",
      vaultPath: vaultFile,
      env: {},
      fetchFn: async (url) => {
        if (url.includes("generativelanguage.googleapis.com")) {
          return { status: 200, ok: true, text: async () => JSON.stringify({ models: [{ name: "models/gemini-2.5-flash" }] }) };
        }
        if (url.includes("api.twelvedata.com")) {
          return { status: 401, ok: false, text: async () => JSON.stringify({ status: "error", message: "Invalid API key" }) };
        }
        return { status: 200, ok: true, text: async () => "{}" };
      },
    });

    // Verify all 5 distinct categories exist
    const byCat = centre.listByCategory();
    expect(Object.keys(byCat).sort()).toEqual(["AI", "BROKER", "MARKET_DATA", "NEWS", "NOTIFICATION"]);
    expect(centre.getStorageBackend()).toBe("ENCRYPTED_FILE_PERSISTENT");

    // Save Gemini credential and verify encryption on disk + strict masking
    const saved = centre.saveCredentials("GEMINI", { apiKey: secretValue, model: "gemini-2.5-flash" });
    expect(saved.ok).toBe(true);
    expect(saved.integration?.configured).toBe(true);
    expect(saved.integration?.maskedFields.apiKey).toBe("••••3210");
    expect(JSON.stringify(saved.integration)).not.toContain(secretValue);

    const diskRaw = fs.readFileSync(vaultFile, "utf8");
    expect(diskRaw).not.toContain(secretValue);
    expect(diskRaw).toContain("ciphertextHex");

    // Reload from encrypted disk in a fresh instance and verify runtime env + AI provider retrieval
    const reloaded = new ApiManagementCentre({
      secret: "super-strong-vault-passphrase-2026!",
      vaultPath: vaultFile,
      env: {},
    });
    expect(reloaded.getConfiguredAiProvider()?.provider).toBe("GEMINI");
    expect(reloaded.getMergedRuntimeEnv().GEMINI_API_KEY).toBe(secretValue);

    // Live connection test: 200 OK -> CONNECTED_VERIFIED
    const geminiTest = await centre.testConnection("GEMINI");
    expect(geminiTest.ok).toBe(true);
    expect(geminiTest.status).toBe("CONNECTED_VERIFIED");

    // Auth failure test: 401 -> AUTH_FAILED
    centre.saveCredentials("TWELVEDATA", { apiKey: "bad-twelve-key-1234" });
    const tdTest = await centre.testConnection("TWELVEDATA");
    expect(tdTest.ok).toBe(false);
    expect(tdTest.status).toBe("AUTH_FAILED");

    // SSRF protection: reject private/non-allowlisted Slack webhook URLs
    const ssrfAttempt = centre.saveCredentials("SLACK_WEBHOOK", {
      webhookUrl: "http://169.254.169.254/latest/meta-data/",
    });
    expect(ssrfAttempt.ok).toBe(false);
    expect(ssrfAttempt.error).toMatch(/https|allowlisted|Slack/i);

    // Delete removes credential cleanly
    const del = centre.deleteCredentials("GEMINI");
    expect(del.ok).toBe(true);
    expect(centre.getConfiguredAiProvider()).toBeNull();
  });

  it("hot-wires Market Data and Broker credentials saved in ApiManagementCentre into OmniDataEngine and BrokerConnectionManager", () => {
    const registry = new OmniverseRegistry({ persist: false });
    try {
      const avBefore = registry.data.globalRouter.getAdapter("alphavantage")?.isConfigured();
      registry.integrations.saveCredentials("ALPHAVANTAGE", { apiKey: "AV_DEMO_LIVE_KEY_9999" });
      expect(registry.data.globalRouter.getAdapter("alphavantage")?.isConfigured()).toBe(true);

      registry.integrations.saveCredentials("UPSTOX", {
        clientId: "upstox-client-id-1234",
        apiSecret: "upstox-secret-5678",
        redirectUri: "https://example.com/callback",
        staticIp: "203.0.113.42",
      });
      const upstoxStatus = registry.brokers.getStatus("UPSTOX");
      expect(upstoxStatus?.credentialsConfigured).toBe(true);
      expect(upstoxStatus?.connectionState).toBe("AUTH_REQUIRED");
      expect(registry.brokers.getRuntimeEnv().UPSTOX_STATIC_IP).toBe("203.0.113.42");
      expect(typeof avBefore).toBe("boolean");
    } finally {
      registry.dispose();
    }
  });

  // -------------------------------------------------------------------------
  // 2. REAL AI BOARDROOM ASYNC ORCHESTRATION (PERMISSIONS, TIMEOUTS, FAILURES, LLM)
  // -------------------------------------------------------------------------
  it("enforces agent tool permissions, captures real timeouts/failures without faking attendance, and supports real LLM synthesis", async () => {
    const savedGemini = process.env.GEMINI_API_KEY;
    const savedOpenAi = process.env.OPENAI_API_KEY;
    const savedAnthropic = process.env.ANTHROPIC_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;

    const registry = new OmniverseRegistry({ persist: false });
    const ctx = makeTestContext();
    try {
      // Tool permission boundary test: E1 OMNI_DATA must NOT be allowed to call E6's verify_audit_chain or live execution
      const e1Spec = getBoardroomAgentSpec("OMNI_DATA");
      const denied = await executePermittedAgentTool(e1Spec, "live_order_execution", registry, ctx);
      expect(denied.ok).toBe(false);
      expect(denied.error).toBe("TOOL_PERMISSION_DENIED");

      const allowed = await executePermittedAgentTool(e1Spec, "inspect_provider_telemetry", registry, ctx);
      expect(allowed.ok).toBe(true);

      // Async orchestration with genuine timeout on E2 and runtime failure on E3
      const meeting = await registry.boardroom.startMeetingOrchestrated(registry, ctx, {
        title: "Timeout & Failure Honesty Test",
        participants: ["OMNI_DATA", "OMNI_INTELLIGENCE", "OMNI_QUANT"],
        timeoutMs: 60,
        customExecutor: async (spec) => {
          if (spec.engineId === "OMNI_INTELLIGENCE") {
            await new Promise((resolve) => setTimeout(resolve, 250));
            return { outputSummary: "Should never complete" };
          }
          if (spec.engineId === "OMNI_QUANT") {
            throw new Error("Simulated backend strategy error");
          }
          return {
            outputSummary: "E1 completed cleanly",
            report: {
              engineId: "OMNI_DATA",
              code: "E1",
              name: "OMNI DATA",
              roleTitle: spec.roleTitle,
              responsibilities: [],
              reportMode: "DETERMINISTIC_BACKEND_ADAPTER",
              status: "HEALTHY",
              latencyAvgMs: 5,
              invocationCount: 1,
              errorCount: 0,
              lastRunAt: Date.now(),
              lastError: null,
              summary: "E1 completed cleanly",
              doingNow: "Serving quotes",
              completedFacts: [],
              blockersOrLimitations: [],
              unavailableData: [],
              evidence: [],
              generatedAt: Date.now(),
            },
          };
        },
      });

      expect(meeting.orchestration?.totalInvited).toBe(3);
      expect(meeting.orchestration?.completedCount).toBe(1);
      expect(meeting.orchestration?.timedOutCount).toBe(1);
      expect(meeting.orchestration?.failedCount).toBe(1);
      // Only genuinely COMPLETED agent appears in memberReports — NEVER fake attendance!
      expect(meeting.memberReports.length).toBe(1);
      expect(meeting.memberReports[0].engineId).toBe("OMNI_DATA");
      expect(meeting.orchestration?.aiSynthesis.mode).toBe("DETERMINISTIC_ONLY");

      // Persistent per-agent run history recorded
      expect(registry.boardroom.getAgentHistory("OMNI_INTELLIGENCE")[0]?.status).toBe("TIMED_OUT");
      expect(registry.boardroom.getAgentHistory("OMNI_QUANT")[0]?.status).toBe("FAILED");

      // Real LLM synthesis path when Gemini key is configured
      registry.integrations.saveCredentials("GEMINI", { apiKey: "AIzaRealGeminiKey12345678", model: "gemini-2.5-flash" });
      const askRes = await registry.boardroom.askQuestionOrchestrated(
        meeting.id,
        "Summarize E1 data status",
        registry,
        ctx,
        {
          targetEngines: ["OMNI_DATA"],
          aiFetchFn: async (url) => {
            expect(url).toContain("generativelanguage.googleapis.com");
            return {
              status: 200,
              ok: true,
              text: async () =>
                JSON.stringify({
                  candidates: [{ content: { parts: [{ text: "Verified E1 summary: public feeds active; PAPER_TRADING_ONLY=true." }] } }],
                }),
            };
          },
        },
      );
      expect(askRes.ok).toBe(true);
      expect(askRes.orchestration?.aiSynthesis.mode).toBe("REAL_LLM_SYNTHESIS");
      expect(askRes.orchestration?.aiSynthesis.provider).toBe("GEMINI");
    } finally {
      registry.dispose();
      if (savedGemini !== undefined) process.env.GEMINI_API_KEY = savedGemini;
      if (savedOpenAi !== undefined) process.env.OPENAI_API_KEY = savedOpenAi;
      if (savedAnthropic !== undefined) process.env.ANTHROPIC_API_KEY = savedAnthropic;
    }
  });

  // -------------------------------------------------------------------------
  // 3. BROKER RECONCILIATION & INDIAN SEBI RETAIL ALGO COMPLIANCE
  // -------------------------------------------------------------------------
  it("reconciles Upstox v2 orders/trades/positions/funds, detects discrepancies, evaluates SEBI gates, and never fabricates disconnected accounts", async () => {
    const mockClient = new UpstoxHttpExecutionClient(() => "valid-oauth-token", {
      transport: async (url) => {
        if (url.includes("/order/details")) {
          return {
            status: 200,
            ok: true,
            json: async () => ({
              data: {
                order_id: "ORD-101",
                trading_symbol: "RELIANCE",
                instrument_token: "NSE_EQ|INE002A01018",
                transaction_type: "BUY",
                order_type: "LIMIT",
                product: "D",
                status: "COMPLETE",
                quantity: 10,
                filled_quantity: 10,
                pending_quantity: 0,
                price: 1280,
                average_price: 1279.5,
              },
            }),
          };
        }
        if (url.includes("/order/retrieve-all")) {
          return {
            status: 200,
            ok: true,
            json: async () => ({
              data: [
                {
                  order_id: "ORD-101",
                  trading_symbol: "RELIANCE",
                  transaction_type: "BUY",
                  status: "COMPLETE",
                  quantity: 10,
                  filled_quantity: 10,
                  pending_quantity: 0,
                },
              ],
            }),
          };
        }
        if (url.includes("/order/trades/get-trades-for-day")) {
          return {
            status: 200,
            ok: true,
            json: async () => ({
              // Intentional mismatch: trade book shows 8 filled vs order book 10 filled
              data: [{ trade_id: "TRD-1", order_id: "ORD-101", trading_symbol: "RELIANCE", transaction_type: "BUY", quantity: 8, average_price: 1279.5 }],
            }),
          };
        }
        if (url.includes("/portfolio/short-term-positions")) {
          return { status: 200, ok: true, json: async () => ({ data: [] }) };
        }
        if (url.includes("/portfolio/long-term-holdings")) {
          return { status: 200, ok: true, json: async () => ({ data: [] }) };
        }
        if (url.includes("/user/get-funds-and-margin")) {
          return { status: 200, ok: true, json: async () => ({ data: { equity: { available_margin: 150000, used_margin: 12000, collateral: 0 } } }) };
        }
        return { status: 404, ok: false, json: async () => ({}) };
      },
    });

    const status = await mockClient.getOrderStatus("ORD-101");
    expect(status.ok).toBe(true);
    expect(status.order?.filledQuantity).toBe(10);

    const recon = await mockClient.reconcileOrdersAndPositions();
    expect(recon.ok).toBe(true);
    expect(recon.availableMarginInr).toBe(150000);
    // Reconciliation MUST catch the 10 vs 8 discrepancy!
    expect(recon.reconciled).toBe(false);
    expect(recon.discrepancies.length).toBe(1);

    // SEBI compliance & honest 409 when disconnected
    const registry = new OmniverseRegistry({ persist: false });
    try {
      const compliance = evaluateIndianBrokerCompliance(registry);
      expect(compliance.paperTradingOnlyEnforced).toBe(true);
      expect(compliance.liveExecutionUnlocked).toBe(false);
      expect(compliance.gates.some((g) => g.id === "STATIC_IP_WHITELIST" && g.status === "BLOCKED")).toBe(true);

      const disconnected = await inspectBrokerAccountReadOnly(registry, "UPSTOX");
      expect(disconnected.ok).toBe(false);
      expect(disconnected.statusCode).toBe(409);
      expect(disconnected.code).toBe("BROKER_NOT_CONNECTED");
    } finally {
      registry.dispose();
    }
  });

  // -------------------------------------------------------------------------
  // 4. HISTORICAL BACKTEST DATA INTEGRITY VALIDATION & AUTOMATION HONESTY
  // -------------------------------------------------------------------------
  it("rejects corrupted historical OHLCV datasets before backtesting and discloses non-24/7 hosting honestly", () => {
    const validCandles = generateSimulatedCandles("RELIANCE.NS", "1d", 80);
    const okReport = validateHistoricalCandles(validCandles, "1d");
    expect(okReport.valid).toBe(true);
    expect(okReport.strictlyMonotonic).toBe(true);

    // Corrupt bar 10 with OHLC inversion (low > high) and duplicate timestamp
    const corrupted = validCandles.map((c, idx) =>
      idx === 10
        ? { ...c, timestamp: validCandles[9].timestamp, low: c.high + 50 }
        : c,
    );
    const badReport = validateHistoricalCandles(corrupted, "1d");
    expect(badReport.valid).toBe(false);
    expect(badReport.ohlcViolations).toBeGreaterThan(0);
    expect(badReport.duplicateTimestamps).toBeGreaterThan(0);

    const registry = new OmniverseRegistry({ persist: false });
    try {
      expect(() =>
        registry.backtest.simulate({
          symbol: "RELIANCE.NS",
          timeframe: "1d",
          strategyId: "EMA_CROSSOVER",
          params: {},
          initialCapital: 100_000,
          positionSizePct: 50,
          feeBps: 5,
          spreadBps: 2,
          slippageBps: 3,
          outOfSamplePct: 25,
          candles: corrupted,
          provenance: "SIMULATED",
          source: "test",
        }),
      ).toThrow(/Historical candle integrity validation failed/i);

      // Valid dataset runs cleanly and includes dataValidation report
      const bt = registry.backtest.simulate({
        symbol: "RELIANCE.NS",
        timeframe: "1d",
        strategyId: "EMA_CROSSOVER",
        params: {},
        initialCapital: 100_000,
        positionSizePct: 50,
        feeBps: 5,
        spreadBps: 2,
        slippageBps: 3,
        executionTiming: "NEXT_OPEN",
        outOfSamplePct: 25,
        candles: validCandles,
        provenance: "SIMULATED",
        source: "test",
      });
      expect(bt.dataValidation?.valid).toBe(true);

      // Honest scheduler hosting capability disclosure
      const schedStatus = registry.scheduler.getStatus();
      expect(schedStatus.alwaysOnGuaranteed).toBe(false);
      expect(schedStatus.hostingCapability.honestDisclosure).toContain("NOT GUARANTEED 24/7");

      // Live System Audit report
      const adminAuth = createAdminAuthenticator({ ADMIN_PASSWORD: "StrongTestPassword#2026!" });
      const audit = buildLiveSystemAuditReport(registry, adminAuth);
      expect(audit.paperTradingOnly).toBe(true);
      expect(audit.features.length).toBe(9);
      expect(audit.regulatoryPrerequisites.length).toBeGreaterThanOrEqual(3);
    } finally {
      registry.dispose();
    }
  });

  // -------------------------------------------------------------------------
  // 5. END-TO-END HTTP ROUTES VERIFICATION (FAIL-CLOSED AUTH + NEW ENDPOINTS)
  // -------------------------------------------------------------------------
  it("protects new API Management Centre, Boardroom Agents, Broker Compliance, and System Audit routes", async () => {
    const srv = createServer({
      frontendDistPath: "../../frontend/dist",
      port: 0,
      host: "127.0.0.1",
    });

    try {
      // Unauthenticated requests MUST fail closed with 401
      const unauth1 = await srv.app.inject({ method: "GET", url: "/api/omniverse/integrations" });
      expect(unauth1.statusCode).toBe(401);

      const unauth2 = await srv.app.inject({ method: "GET", url: "/api/omniverse/boardroom/agents" });
      expect(unauth2.statusCode).toBe(401);

      const unauth3 = await srv.app.inject({ method: "GET", url: "/api/omniverse/brokers/compliance" });
      expect(unauth3.statusCode).toBe(401);

      const unauth4 = await srv.app.inject({ method: "GET", url: "/api/omniverse/system/audit" });
      expect(unauth4.statusCode).toBe(401);
    } finally {
      await srv.close();
    }
  });
});
