import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Fastify from "fastify";
import { describe, expect, it } from "vitest";
import { AuthRateLimiter, createAdminAuthenticator } from "../auth.js";
import { createServer } from "../server.js";
import {
  OmniverseRegistry,
  calcRSI,
  compareStrategies,
  computeChronologicalSplits,
  evaluateRobustness,
  generateSimulatedCandles,
  getPersistenceStatus,
  loadOmniverseState,
  registerOmniverseRoutes,
  runResearchPipeline,
  runWalkForwardValidation,
  validateAndNormalizeCandles,
} from "./index.js";
import type { Candle } from "./types.js";

function createTestRegistry() {
  return new OmniverseRegistry({ persist: false });
}

describe("Stage E — Reliability, Security & Recovery", () => {
  it("E1 handles case-insensitive simulated seed prices and flags stale candles", () => {
    const now = 1_750_000_000_000;
    const upper = generateSimulatedCandles("BTC/USDT", "1h", 40, now);
    const lower = generateSimulatedCandles("btc/usdt", "1h", 40, now);
    expect(lower[0].close).toBe(upper[0].close);
    expect(lower[0].close).toBeGreaterThan(10_000);

    const oldCandles = generateSimulatedCandles("ETH/USDT", "1h", 40, now - 48 * 3_600_000);
    const { quality } = validateAndNormalizeCandles(oldCandles, "1h", now);
    expect(quality.issues.some((i) => i.includes("stale"))).toBe(true);
  });

  it("E6 detects audit-chain tampering (modified payload, stripped prevHash, interleaved unchained entry)", () => {
    const reg = createTestRegistry();
    const baseReq = {
      symbol: "BTC/USDT",
      marketClass: "CRYPTO" as const,
      side: "BUY" as const,
      type: "MARKET" as const,
      quantity: 0.05,
      price: 80_000,
      portfolioEquity: 100_000,
      peakEquity: 100_000,
      dailyRealizedPnl: 0,
      currentPositionNotional: 0,
      totalOpenNotional: 0,
    };

    reg.guard.validateOrder(baseReq);
    reg.guard.validateOrder({ ...baseReq, symbol: "ETH/USDT", price: 2_000, quantity: 1 });
    reg.guard.validateOrder({ ...baseReq, symbol: "SOL/USDT", price: 150, quantity: 10 });
    expect(reg.guard.verifyAuditChain().intact).toBe(true);

    // Tamper with reason field on hydrated copy
    const log = reg.guard.getAuditLog(10).map((e) => ({ ...e }));
    log[1].reason = "TAMPERED_REASON";
    reg.guard.hydrate({ auditLog: log });
    expect(reg.guard.verifyAuditChain().intact).toBe(false);

    // Strip prevHash while recomputing nothing -> caught
    const log2 = reg.guard.getAuditLog(10).map((e) => ({ ...e }));
    const reg2 = createTestRegistry();
    reg2.guard.validateOrder(baseReq);
    reg2.guard.validateOrder({ ...baseReq, symbol: "ETH/USDT", price: 2_000, quantity: 1 });
    const cleanLog = reg2.guard.getAuditLog(10).map((e) => ({ ...e }));
    cleanLog[0].prevHash = "";
    reg2.guard.hydrate({ auditLog: cleanLog });
    expect(reg2.guard.verifyAuditChain().intact).toBe(false);
    expect(log2.length).toBeGreaterThan(0);

    // Interleave unchained entry between chained entries -> caught
    const reg3 = createTestRegistry();
    reg3.guard.validateOrder(baseReq);
    reg3.guard.validateOrder({ ...baseReq, symbol: "ETH/USDT", price: 2_000, quantity: 1 });
    const interleaved = reg3.guard.getAuditLog(10).map((e) => ({ ...e }));
    interleaved.splice(1, 0, {
      id: "rsk_fake",
      timestamp: Date.now(),
      decision: "ALLOWED",
      code: "INJECTED",
      symbol: "BTC/USDT",
      side: "BUY",
      notionalUsd: 100,
      reason: "Unchained injection",
    });
    reg3.guard.hydrate({ auditLog: interleaved });
    expect(reg3.guard.verifyAuditChain().intact).toBe(false);
  });

  it("E6 enforces limit consistency and blocks notional overflow", () => {
    const reg = createTestRegistry();
    const limits = reg.guard.updateLimits({ maxPositionExposurePct: 90, maxPortfolioExposurePct: 40 }, "QA");
    expect(limits.maxPositionExposurePct).toBeLessThanOrEqual(limits.maxPortfolioExposurePct);

    const overflow = reg.guard.validateOrder({
      symbol: "BTC/USDT",
      marketClass: "CRYPTO",
      side: "BUY",
      type: "MARKET",
      quantity: 1e200,
      price: 1e200,
      portfolioEquity: 100_000,
      peakEquity: 100_000,
      dailyRealizedPnl: 0,
      currentPositionNotional: 0,
      totalOpenNotional: 0,
    });
    expect(overflow.allowed).toBe(false);
    expect(overflow.code).toBe("INVALID_ORDER_NOTIONAL");
  });

  it("E7 enforces clientOrderId idempotency, leaves balances untouched on rejection, and respects blocked markets on markToMarket", () => {
    const reg = createTestRegistry();
    const startCash = reg.execute.getSnapshot().cashUsd;

    // Rejected order must never mutate balances or positions
    const bad = reg.execute.submitOrder({
      symbol: "BTC/USDT",
      side: "BUY",
      type: "MARKET",
      quantity: 10,
      referencePrice: 80_000,
    });
    expect(bad.ok).toBe(false);
    expect(reg.execute.getSnapshot().cashUsd).toBe(startCash);
    expect(reg.execute.getSnapshot().positions).toHaveLength(0);

    // ClientOrderId deduplication
    const first = reg.execute.submitOrder({
      symbol: "ETH/USDT",
      side: "BUY",
      type: "MARKET",
      quantity: 1,
      referencePrice: 2_000,
      clientOrderId: "idem-001",
    });
    expect(first.ok).toBe(true);
    const dup = reg.execute.submitOrder({
      symbol: "ETH/USDT",
      side: "BUY",
      type: "MARKET",
      quantity: 1,
      referencePrice: 2_000,
      clientOrderId: "idem-001",
    });
    expect(dup.ok).toBe(false);
    expect(dup.code).toBe("DUPLICATE_CLIENT_ORDER_ID");

    // Resting limit order must NOT auto-fill if market class is disabled in OMNI GUARD
    const resting = reg.execute.submitOrder({
      symbol: "AAPL",
      side: "BUY",
      type: "LIMIT",
      quantity: 5,
      limitPrice: 180,
      referencePrice: 220,
    });
    expect(resting.ok).toBe(true);
    expect(resting.order?.status).toBe("OPEN");
    reg.guard.updateLimits({ allowedMarketClasses: ["CRYPTO"] }, "QA");
    reg.execute.markToMarket("AAPL", 170);
    expect(reg.execute.getSnapshot().openOrders.some((o) => o.id === resting.order!.id)).toBe(true);
  });

  it("E8 stays reconciled even when trade ledger rolls past 500 trades", () => {
    const reg = createTestRegistry();
    reg.guard.updateLimits({ duplicateWindowMs: 500 }, "QA");

    // Execute 260 round trips = 520 trades (evicting oldest 20 from the 500-trade ring buffer)
    for (let i = 0; i < 260; i += 1) {
      const px = 2_000 + i;
      const b = reg.execute.submitOrder({
        symbol: "ETH/USDT",
        side: "BUY",
        type: "MARKET",
        quantity: 0.1,
        referencePrice: px,
        clientOrderId: `b-${i}`,
      });
      expect(b.ok).toBe(true);
      const s = reg.execute.submitOrder({
        symbol: "ETH/USDT",
        side: "SELL",
        type: "MARKET",
        quantity: 0.1,
        referencePrice: px + 5,
        clientOrderId: `s-${i}`,
      });
      expect(s.ok).toBe(true);
    }
    expect(reg.execute.getSnapshot().trades.length).toBeLessThanOrEqual(150);
    const report = reg.performance.getReport();
    expect(report.reconciliation.reconciled).toBe(true);
    expect(report.summary.expectancyUsd).toBeGreaterThan(0);
  });

  it("backs up corrupted state file and safely filters malformed hydrated objects", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "omni-corrupt-"));
    const stateFile = path.join(tmpDir, "state.json");
    const prevEnv = process.env.OMNIVERSE_STATE_PATH;
    process.env.OMNIVERSE_STATE_PATH = stateFile;

    try {
      fs.writeFileSync(stateFile, "{corrupted json", "utf8");
      const loaded = loadOmniverseState();
      expect(loaded).toBeNull();
      const status = getPersistenceStatus();
      expect(status.lastLoadError).not.toBeNull();
      expect(status.corruptBackupPath).not.toBeNull();
      expect(fs.existsSync(status.corruptBackupPath!)).toBe(true);

      // Hydrate with malformed arrays/positions -> never crashes
      const reg = createTestRegistry();
      reg.execute.hydrate({
        initialCashUsd: 100_000,
        cashUsd: 100_000,
        peakEquityUsd: 100_000,
        realizedPnlUsd: 0,
        dailyRealizedPnlUsd: 0,
        dailyPnlDate: "2026-12-28",
        orders: [null as unknown as never],
        positions: { "BTC/USDT": null as unknown as never },
        trades: [null as unknown as never],
        equityHistory: [],
      });
      expect(reg.execute.getSnapshot().positions).toHaveLength(0);
      expect(reg.execute.getSnapshot().orders).toHaveLength(0);
      reg.dispose();
    } finally {
      if (prevEnv === undefined) delete process.env.OMNIVERSE_STATE_PATH;
      else process.env.OMNIVERSE_STATE_PATH = prevEnv;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("bounds AuthRateLimiter memory and ignores stale ADMIN_PASSWORD_HASH", () => {
    const limiter = new AuthRateLimiter(5, 60_000);
    for (let i = 0; i < 10_500; i += 1) {
      limiter.recordFailure(`ip-${i}`, 1_000);
    }
    expect(limiter.size()).toBeLessThanOrEqual(10_000);

    const staleHash = `scrypt$zzzz$${"a".repeat(128)}`;
    const auth = createAdminAuthenticator({ ADMIN_PASSWORD_HASH: staleHash });
    expect(auth.enabled).toBe(false);
    expect(auth.reason).toContain("ADMIN_PASSWORD is not set");
  });

  it("Fastify server blocks sensitive/double-encoded paths, sets security headers, and enforces bodyLimit", async () => {
    const srv = createServer({
      frontendDistPath: "../frontend",
      port: 0,
      host: "127.0.0.1",
    });
    try {
      for (const badPath of [
        "/.env",
        "/.env.local",
        "/dev.db",
        "/opentrader-dev.zip",
        "/packages/bot/src/auth.ts",
        "/assets/aistudio/demo.mov",
        "/%252e%252e/%252eenv",
      ]) {
        const res = await srv.app.inject({ method: "GET", url: badPath });
        expect(res.statusCode, `Expected 403 for ${badPath}`).toBe(403);
      }

      // Single-encoded dot-segment may be normalized by the HTTP client before reaching Fastify
      const dotSeg = await srv.app.inject({ method: "GET", url: "/api/omniverse/%2e%2e/health" });
      expect([403, 404]).toContain(dotSeg.statusCode);

      const health = await srv.app.inject({ method: "GET", url: "/api/omniverse/health" });
      expect(health.statusCode).toBe(200);
      expect(health.headers["x-content-type-options"]).toBe("nosniff");
      expect(health.headers["cache-control"]).toBe("no-store");
      expect(health.headers["permissions-policy"]).toContain("camera=()");
      expect(health.json().paperTradingOnly).toBe(true);

      // Oversized body (> 256 KiB) rejected with 413 without stack trace leak
      const huge = "a".repeat(300 * 1024);
      const bigRes = await srv.app.inject({
        method: "POST",
        url: "/api/omniverse/backtest",
        headers: { "content-type": "application/json" },
        payload: JSON.stringify({ symbol: "BTC/USDT", extra: huge }),
      });
      expect(bigRes.statusCode).toBe(413);
      expect(bigRes.body).not.toContain("at ");
    } finally {
      await srv.app.close();
    }
  });

  it("neutralizes whitespace-prefixed CSV formula injection", () => {
    const reg = createTestRegistry();
    reg.execute.submitOrder({
      symbol: "AAPL",
      side: "BUY",
      type: "MARKET",
      quantity: 2,
      referencePrice: 200,
      strategyId: "  =CMD|'/C calc'!A0",
    });
    const csv = reg.performance.exportTradesCsv();
    expect(csv).toContain("'  =CMD");
  });
});

describe("Stage F — Quantitative Research, No-Look-Ahead & Robustness", () => {
  it("calcRSI returns neutral 50 on constant flat prices", () => {
    const flat = new Array(30).fill(100);
    const rsi = calcRSI(flat, 14);
    expect(rsi[14]).toBe(50);
    expect(rsi[29]).toBe(50);
  });

  it("proves strict causality (zero look-ahead) for ALL 6 strategies", () => {
    const reg = createTestRegistry();
    const fullCandles = generateSimulatedCandles("BTC/USDT", "1h", 200);
    const prefixLen = 130;
    const prefixCandles = fullCandles.slice(0, prefixLen);

    // Construct an extreme future shock on bars >= prefixLen
    const shockedCandles: Candle[] = fullCandles.map((c, idx) =>
      idx >= prefixLen
        ? { ...c, open: c.open * 5, high: c.high * 5, low: c.low * 5, close: c.close * 5, volume: c.volume * 20 }
        : c,
    );

    const strategies = reg.quant.listStrategies();
    expect(strategies).toHaveLength(6);

    for (const s of strategies) {
      const sigPrefix = reg.quant.generateSignals(s.id, prefixCandles, {}).signals;
      const sigShocked = reg.quant.generateSignals(s.id, shockedCandles, {}).signals.slice(0, prefixLen);
      expect(sigShocked).toEqual(sigPrefix);
    }
  });

  it("VOL_CONFIRMED_EMA_ATR handles zero-volume feeds gracefully", () => {
    const reg = createTestRegistry();
    const candles = generateSimulatedCandles("EUR/USD", "1h", 160).map((c) => ({ ...c, volume: 0 }));
    const { signals } = reg.quant.generateSignals("VOL_CONFIRMED_EMA_ATR", candles, {});
    expect(signals).toHaveLength(candles.length);
  });

  it("enforces deterministic configHash, NEXT_OPEN timing, stop-loss priority, non-negative cash, and safe zero-trade metrics", () => {
    const reg = createTestRegistry();
    const candles = generateSimulatedCandles("SOL/USDT", "1h", 180);

    const r1 = reg.backtest.simulate({
      symbol: "SOL/USDT",
      timeframe: "1h",
      strategyId: "EMA_CROSSOVER",
      params: { fastPeriod: 8, slowPeriod: 21 },
      initialCapital: 50_000,
      positionSizePct: 100,
      feeBps: 6,
      slippageBps: 3,
      spreadBps: 4,
      outOfSamplePct: 25,
      executionTiming: "NEXT_OPEN",
      stopLossPct: 2,
      takeProfitPct: 4,
      candles,
      provenance: "SIMULATED",
      source: "stage-f-test",
    });
    const r2 = reg.backtest.simulate({
      symbol: "SOL/USDT",
      timeframe: "1h",
      strategyId: "EMA_CROSSOVER",
      params: { fastPeriod: 8, slowPeriod: 21 },
      initialCapital: 50_000,
      positionSizePct: 100,
      feeBps: 6,
      slippageBps: 3,
      spreadBps: 4,
      outOfSamplePct: 25,
      executionTiming: "NEXT_OPEN",
      stopLossPct: 2,
      takeProfitPct: 4,
      candles,
      provenance: "SIMULATED",
      source: "stage-f-test",
    });
    expect(r1.configHash).toBe(r2.configHash);
    expect(r1.cashMinObserved).toBeGreaterThanOrEqual(0);
    expect(r1.executionTiming).toBe("NEXT_OPEN");
    expect(r1.inSampleRange.end).toBeLessThan(r1.outOfSampleRange!.start);

    // Zero-trade / zero-volatility flat series metrics must never yield NaN or Infinity
    const baseTs = 1_700_000_000_000;
    const flatCandles: Candle[] = Array.from({ length: 80 }, (_, i) => ({
      timestamp: baseTs + i * 3_600_000,
      open: 100,
      high: 100,
      low: 100,
      close: 100,
      volume: 1000,
    }));
    const zeroRun = reg.backtest.simulate({
      symbol: "AAPL",
      timeframe: "1h",
      strategyId: "EMA_CROSSOVER",
      params: {},
      initialCapital: 50_000,
      positionSizePct: 50,
      feeBps: 6,
      slippageBps: 3,
      spreadBps: 4,
      outOfSamplePct: 25,
      candles: flatCandles,
      provenance: "SIMULATED",
      source: "flat-test",
    });
    expect(zeroRun.metrics.tradeCount).toBe(0);
    expect(zeroRun.metrics.profitFactor).toBe(0);
    expect(zeroRun.metrics.sharpeRatio).toBeNull();
    expect(zeroRun.metrics.sortinoRatio).toBeNull();
    expect(zeroRun.sampleAdequacy).toBe("INSUFFICIENT_EVIDENCE");
  });

  it("produces non-overlapping chronological 3-way splits and walk-forward validation", () => {
    const reg = createTestRegistry();
    const bounds = computeChronologicalSplits(200, 60, 20);
    expect(bounds.train.end).toBe(bounds.validation.start);
    expect(bounds.validation.end).toBe(bounds.test.start);
    expect(bounds.test.end).toBe(200);

    const candles = generateSimulatedCandles("ETH/USDT", "1h", 240);
    const wf = runWalkForwardValidation(reg.quant, reg.backtest, {
      symbol: "ETH/USDT",
      timeframe: "1h",
      candles,
      provenance: "SIMULATED",
      source: "wf-test",
      strategyId: "EMA_CROSSOVER",
      foldCount: 3,
    });
    expect(wf.status).toBe("COMPLETED");
    expect(wf.folds.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < wf.folds.length; i += 1) {
      expect(wf.folds[i - 1].testRange.end).toBeLessThan(wf.folds[i].testRange.start);
    }

    const shortWf = runWalkForwardValidation(reg.quant, reg.backtest, {
      symbol: "ETH/USDT",
      timeframe: "1h",
      candles: candles.slice(0, 50),
      provenance: "SIMULATED",
      source: "wf-short",
      strategyId: "EMA_CROSSOVER",
    });
    expect(shortWf.status).toBe("INSUFFICIENT_EVIDENCE");
  });

  it("runs robustness diagnostics, multi-strategy comparison, and traceable E1->E8 research pipeline without mutating live paper balances", async () => {
    const reg = createTestRegistry();
    const initialCash = reg.execute.getSnapshot().cashUsd;
    const candles = generateSimulatedCandles("BTC/USDT", "1h", 240);

    const rob = evaluateRobustness(reg.quant, reg.backtest, {
      symbol: "BTC/USDT",
      timeframe: "1h",
      candles,
      provenance: "SIMULATED",
      source: "rob-test",
      strategyId: "EMA_CROSSOVER",
    });
    expect(rob.costSensitivity).toHaveLength(4);
    expect(rob.paramSensitivity.length).toBeGreaterThan(0);
    expect(rob.regimeBreakdown.length).toBeGreaterThan(0);

    const cmp = compareStrategies(reg.quant, reg.backtest, {
      symbol: "BTC/USDT",
      timeframe: "1h",
      candles,
      provenance: "SIMULATED",
      source: "cmp-test",
    });
    expect(cmp.strategies).toHaveLength(6);
    expect(cmp.selectionPolicy).toContain("NO_AUTO_SELECTION");

    const pipe = await runResearchPipeline(reg, {
      symbol: "BTC/USDT",
      timeframe: "1h",
      strategyId: "VOL_CONFIRMED_EMA_ATR",
      limit: 180,
      mode: "simulated",
      executionTiming: "NEXT_OPEN",
    });
    expect(pipe.ok).toBe(true);
    expect(pipe.executionMode).toBe("PAPER_RESEARCH_ONLY");
    expect(pipe.stages?.E5_backtest.configHash).toBeTruthy();
    expect(pipe.stages?.E6_guardPreview.readOnlyPreview).toBe(true);
    expect(reg.execute.getSnapshot().cashUsd).toBe(initialCash);
  });

  it("exposes Stage F research HTTP endpoints and validates backtest date ranges", async () => {
    const app = Fastify({ logger: false });
    const secret = `test-${crypto.randomBytes(12).toString("base64url")}`;
    const auth = createAdminAuthenticator({ ADMIN_PASSWORD: secret });
    registerOmniverseRoutes(app, auth);

    try {
      const badDate = await app.inject({
        method: "POST",
        url: "/api/omniverse/backtest",
        payload: {
          symbol: "BTC/USDT",
          startDate: "2026-12-31",
          endDate: "2026-01-01",
          mode: "simulated",
        },
      });
      expect(badDate.statusCode).toBe(400);
      expect(badDate.json().code).toBe("INVALID_DATE_RANGE");

      const cmpRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/research/compare",
        payload: { symbol: "BTC/USDT", timeframe: "1h", limit: 200, mode: "simulated" },
      });
      expect(cmpRes.statusCode).toBe(200);
      expect(cmpRes.json().report.strategies).toHaveLength(6);

      const wfRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/research/walk-forward",
        payload: { symbol: "ETH/USDT", strategyId: "EMA_CROSSOVER", limit: 200, mode: "simulated" },
      });
      expect(wfRes.statusCode).toBe(200);
      expect(wfRes.json().report.status).toBe("COMPLETED");

      const pipeRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/research/pipeline",
        payload: { symbol: "SOL/USDT", strategyId: "VOL_CONFIRMED_EMA_ATR", limit: 180, mode: "simulated" },
      });
      expect(pipeRes.statusCode).toBe(200);
      expect(pipeRes.json().ok).toBe(true);
    } finally {
      await app.close();
    }
  });
});
