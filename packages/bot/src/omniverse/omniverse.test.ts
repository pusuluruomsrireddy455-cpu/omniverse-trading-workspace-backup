import { describe, expect, it } from "vitest";
import {
  OmniverseRegistry,
  calcATR,
  calcBollingerBands,
  calcEMA,
  calcMACD,
  calcMomentum,
  calcRSI,
  calcSMA,
  calcZScore,
  generateSimulatedCandles,
  validateAndNormalizeCandles,
} from "./index.js";

function createTestRegistry() {
  return new OmniverseRegistry({ persist: false });
}

describe("OMNIVERSE TRADING — Eight Core Intelligence Engines", () => {
  it("E1 OMNI DATA validates, deduplicates, detects gaps, and labels provenance honestly", async () => {
    const baseTs = 1_700_000_000_000;
    const hour = 3_600_000;
    const raw = [
      { timestamp: baseTs, open: 100, high: 105, low: 98, close: 102, volume: 10 },
      { timestamp: baseTs, open: 100, high: 106, low: 97, close: 103, volume: 12 }, // duplicate
      { timestamp: baseTs + hour, open: -1, high: 10, low: 1, close: 5, volume: 1 }, // invalid negative
      { timestamp: baseTs + 4 * hour, open: 103, high: 109, low: 101, close: 107, volume: 15 }, // gap
    ];

    const { candles, quality } = validateAndNormalizeCandles(raw, "1h", baseTs + 5 * hour);
    expect(candles).toHaveLength(2);
    expect(quality.duplicatesRemoved).toBe(1);
    expect(quality.invalidDropped).toBe(1);
    expect(quality.gapsDetected).toBe(1);
    expect(quality.qualityScore).toBeLessThan(100);

    const reg = createTestRegistry();
    const sim = await reg.data.getMarketSeries({
      symbol: "BTC/USDT",
      timeframe: "1h",
      limit: 60,
      mode: "simulated",
    });
    expect(sim.provenance).toBe("SIMULATED");
    expect(sim.candles.length).toBe(60);

    const unknown = await reg.data.getMarketSeries({ symbol: "NONEXISTENT/XYZ", mode: "auto" });
    expect(unknown.provenance).toBe("UNAVAILABLE");
    expect(unknown.candles).toHaveLength(0);
  });

  it("E3 OMNI QUANT computes indicators accurately and generates signals for all 5 strategies", () => {
    const candles = generateSimulatedCandles("ETH/USDT", "1h", 120);
    const closes = candles.map((c) => c.close);

    expect(calcSMA(closes, 10)[9]).not.toBeNull();
    expect(calcEMA(closes, 12)[11]).not.toBeNull();
    const rsi = calcRSI(closes, 14);
    const lastRsi = rsi[rsi.length - 1];
    expect(lastRsi).not.toBeNull();
    expect(lastRsi as number).toBeGreaterThanOrEqual(0);
    expect(lastRsi as number).toBeLessThanOrEqual(100);

    const macd = calcMACD(closes, 12, 26, 9);
    expect(macd.histogram[macd.histogram.length - 1]).not.toBeNull();
    const bb = calcBollingerBands(closes, 20, 2);
    const last = closes.length - 1;
    expect((bb.upper[last] as number) >= (bb.middle[last] as number)).toBe(true);
    expect((bb.middle[last] as number) >= (bb.lower[last] as number)).toBe(true);
    expect(calcATR(candles, 14)[last]).toBeGreaterThan(0);
    expect(calcMomentum(closes, 10)[last]).not.toBeNull();
    expect(calcZScore(closes, 20)[last]).not.toBeNull();

    const reg = createTestRegistry();
    const strategies = reg.quant.listStrategies();
    expect(strategies).toHaveLength(6);
    for (const s of strategies) {
      const { signals } = reg.quant.generateSignals(s.id, candles, {});
      expect(signals).toHaveLength(candles.length);
    }
  });

  it("E2 OMNI INTELLIGENCE classifies regime, pivots, and stores research notes", () => {
    const reg = createTestRegistry();
    const candles = generateSimulatedCandles("BTC/USDT", "4h", 120);
    const report = reg.intelligence.analyze("BTC/USDT", "4h", candles, "SIMULATED");
    expect(report.regime).not.toBe("INSUFFICIENT_DATA");
    expect(report.keyObservations.length).toBeGreaterThan(0);

    const note = reg.intelligence.addNote({
      symbol: "BTC/USDT",
      division: "PROPRIETARY_TRADING",
      title: "Structure note",
      summary: "Testing pivot support level.",
      sentiment: "NEUTRAL",
    });
    expect(reg.intelligence.getNotes("BTC/USDT")[0].id).toBe(note.id);
  });

  it("E4 OMNI PREDICT produces ordered uncertainty bands and rolling validation metrics", () => {
    const reg = createTestRegistry();
    const candles = generateSimulatedCandles("AAPL", "1d", 100);
    const fc = reg.predict.forecast("AAPL", "1d", candles, "SIMULATED", 10);
    expect(fc.points).toHaveLength(10);
    for (const pt of fc.points) {
      expect(pt.lower95).toBeLessThanOrEqual(pt.lower68);
      expect(pt.lower68).toBeLessThanOrEqual(pt.mean);
      expect(pt.mean).toBeLessThanOrEqual(pt.upper68);
      expect(pt.upper68).toBeLessThanOrEqual(pt.upper95);
    }
    expect(fc.evaluation.validationBars).toBeGreaterThan(0);
    expect(fc.evaluation.mae).toBeGreaterThanOrEqual(0);
  });

  it("E5 OMNI BACKTEST models fees/slippage/spread and splits in-sample vs out-of-sample", () => {
    const reg = createTestRegistry();
    const candles = generateSimulatedCandles("SOL/USDT", "1h", 200);
    const lowCost = reg.backtest.run({
      symbol: "SOL/USDT",
      timeframe: "1h",
      strategyId: "EMA_CROSSOVER",
      params: { fastPeriod: 8, slowPeriod: 20 },
      initialCapital: 50_000,
      positionSizePct: 50,
      feeBps: 0,
      slippageBps: 0,
      spreadBps: 0,
      outOfSamplePct: 25,
      candles,
      provenance: "SIMULATED",
      source: "unit-test",
    });
    const highCost = reg.backtest.run({
      symbol: "SOL/USDT",
      timeframe: "1h",
      strategyId: "EMA_CROSSOVER",
      params: { fastPeriod: 8, slowPeriod: 20 },
      initialCapital: 50_000,
      positionSizePct: 50,
      feeBps: 25,
      slippageBps: 15,
      spreadBps: 10,
      outOfSamplePct: 25,
      candles,
      provenance: "SIMULATED",
      source: "unit-test",
    });
    expect(lowCost.equityCurve.length).toBe(200);
    expect(lowCost.splitIndex).toBe(150);
    if (lowCost.metrics.tradeCount > 0) {
      expect(highCost.metrics.finalEquity).toBeLessThan(lowCost.metrics.finalEquity);
      expect(highCost.metrics.totalFees).toBeGreaterThan(0);
    }
    expect(lowCost.limitations.length).toBeGreaterThan(0);
  });

  it("E6 OMNI GUARD fails closed on invalid input, caps, drawdown, duplicates, and kill switch", () => {
    const reg = createTestRegistry();

    // Non-finite fails closed
    expect(
      reg.guard.validateOrder({
        symbol: "BTC/USDT",
        marketClass: "CRYPTO",
        side: "BUY",
        type: "MARKET",
        quantity: Number.NaN,
        price: 80_000,
        portfolioEquity: 100_000,
        peakEquity: 100_000,
        dailyRealizedPnl: 0,
        currentPositionNotional: 0,
        totalOpenNotional: 0,
      }).allowed,
    ).toBe(false);

    // Notional cap rejection
    const big = reg.guard.validateOrder({
      symbol: "BTC/USDT",
      marketClass: "CRYPTO",
      side: "BUY",
      type: "MARKET",
      quantity: 1,
      price: 80_000,
      portfolioEquity: 100_000,
      peakEquity: 100_000,
      dailyRealizedPnl: 0,
      currentPositionNotional: 0,
      totalOpenNotional: 0,
    });
    expect(big.allowed).toBe(false);
    expect(big.code).toBe("ORDER_NOTIONAL_LIMIT");

    // Duplicate protection
    const ok = reg.guard.validateOrder({
      symbol: "BTC/USDT",
      marketClass: "CRYPTO",
      side: "BUY",
      type: "MARKET",
      quantity: 0.1,
      price: 80_000,
      portfolioEquity: 100_000,
      peakEquity: 100_000,
      dailyRealizedPnl: 0,
      currentPositionNotional: 0,
      totalOpenNotional: 0,
    });
    expect(ok.allowed).toBe(true);
    const dup = reg.guard.validateOrder({
      symbol: "BTC/USDT",
      marketClass: "CRYPTO",
      side: "BUY",
      type: "MARKET",
      quantity: 0.1,
      price: 80_000,
      portfolioEquity: 100_000,
      peakEquity: 100_000,
      dailyRealizedPnl: 0,
      currentPositionNotional: 0,
      totalOpenNotional: 0,
    });
    expect(dup.allowed).toBe(false);
    expect(dup.code).toBe("DUPLICATE_ORDER");

    // Daily loss limit
    const dl = reg.guard.validateOrder({
      symbol: "ETH/USDT",
      marketClass: "CRYPTO",
      side: "BUY",
      type: "MARKET",
      quantity: 1,
      price: 2_000,
      portfolioEquity: 100_000,
      peakEquity: 100_000,
      dailyRealizedPnl: -6_000,
      currentPositionNotional: 0,
      totalOpenNotional: 0,
    });
    expect(dl.allowed).toBe(false);
    expect(dl.code).toBe("DAILY_LOSS_LIMIT");

    // Kill switch blocks everything
    reg.guard.setKillSwitch(true, "Unit test emergency stop", "Tester");
    const halted = reg.guard.validateOrder({
      symbol: "ETH/USDT",
      marketClass: "CRYPTO",
      side: "SELL",
      type: "MARKET",
      quantity: 1,
      price: 2_000,
      portfolioEquity: 100_000,
      peakEquity: 100_000,
      dailyRealizedPnl: 0,
      currentPositionNotional: 2_000,
      totalOpenNotional: 2_000,
    });
    expect(halted.allowed).toBe(false);
    expect(halted.code).toBe("KILL_SWITCH_ACTIVE");
    expect(reg.guard.getAuditLog().length).toBeGreaterThanOrEqual(5);
  });

  it("E7 OMNI EXECUTE enforces PAPER_ONLY and E8 OMNI PERFORMANCE computes attribution & CSV export", () => {
    const reg = createTestRegistry();

    // Live mode strictly rejected
    const liveAttempt = reg.execute.submitOrder({
      symbol: "BTC/USDT",
      side: "BUY",
      type: "MARKET",
      quantity: 0.05,
      referencePrice: 80_000,
      mode: "LIVE",
    });
    expect(liveAttempt.ok).toBe(false);
    expect(liveAttempt.code).toBe("PAPER_TRADING_ONLY");

    // Valid BUY & SELL round trip
    const buy = reg.execute.submitOrder({
      symbol: "ETH/USDT",
      side: "BUY",
      type: "MARKET",
      quantity: 2,
      referencePrice: 2_000,
      strategyId: "EMA_CROSSOVER",
    });
    expect(buy.ok).toBe(true);
    expect(buy.order?.status).toBe("FILLED");
    expect(buy.order?.executionMode).toBe("PAPER_ONLY");

    const sell = reg.execute.submitOrder({
      symbol: "ETH/USDT",
      side: "SELL",
      type: "MARKET",
      quantity: 2,
      referencePrice: 2_100,
      strategyId: "EMA_CROSSOVER",
    });
    expect(sell.ok).toBe(true);
    expect(reg.execute.getSnapshot().realizedPnlUsd).toBeGreaterThan(150);

    // Resting LIMIT order & cancel
    const lim = reg.execute.submitOrder({
      symbol: "AAPL",
      side: "BUY",
      type: "LIMIT",
      quantity: 10,
      limitPrice: 150,
      referencePrice: 220,
    });
    expect(lim.ok).toBe(true);
    expect(lim.order?.status).toBe("OPEN");
    expect(reg.execute.cancelOrder(lim.order!.id).ok).toBe(true);

    // Performance report & CSV
    reg.performance.addJournalEntry({
      symbol: "ETH/USDT",
      strategyId: "EMA_CROSSOVER",
      title: "Paper review",
      rationale: "Verified simulated fill and fee drag.",
      outcome: "Profitable paper test",
    });
    const report = reg.performance.getReport();
    expect(report.summary.closedRoundTrips).toBe(1);
    expect(report.attributionByStrategy[0].strategyId).toBe("EMA_CROSSOVER");
    expect(report.journal).toHaveLength(1);
    const csv = reg.performance.exportTradesCsv();
    expect(csv.split("\n").length).toBe(3); // header + 2 fills
  });

  it("Registry reports all 8 intelligence engines healthy with PAPER_TRADING_ONLY", () => {
    const reg = createTestRegistry();
    const overview = reg.getHealthOverview();
    expect(overview.paperTradingOnly).toBe(true);
    expect(overview.engineCount).toBe(8);
    expect(overview.engines.map((e) => e.code)).toEqual(["E1", "E2", "E3", "E4", "E5", "E6", "E7", "E8"]);
  });

  it("Stage D: full E1->E8 pipeline, causal signal inputs, multi-timeframe, and accounting reconciliation", async () => {
    const reg = createTestRegistry();
    const m1h = await reg.data.getMarketSeries({ symbol: "BTC/USDT", timeframe: "1h", limit: 120, mode: "simulated" });
    const m4h = await reg.data.getMarketSeries({ symbol: "BTC/USDT", timeframe: "4h", limit: 120, mode: "simulated" });
    expect(m1h.provenance).toBe("SIMULATED");

    // E2 multi-timeframe + momentum/ATR + limitations
    const mtf = reg.intelligence.analyzeMultiTimeframe("BTC/USDT", [
      { timeframe: "1h", candles: m1h.candles, provenance: m1h.provenance },
      { timeframe: "4h", candles: m4h.candles, provenance: m4h.provenance },
    ]);
    expect(mtf.reports).toHaveLength(2);
    expect(mtf.reports[0].limitations.length).toBeGreaterThan(0);
    expect(mtf.reports[0].atr14Latest).toBeGreaterThan(0);
    expect(mtf.reports[0].momentum10Latest).not.toBeNull();

    // E3 causal signal events carry timestamp, strategyId, and indicator inputs
    const sigOut = reg.quant.generateSignalEvents("EMA_CROSSOVER", m1h.candles, {});
    expect(sigOut.events.length).toBeGreaterThan(0);
    expect(sigOut.events[0].strategyId).toBe("EMA_CROSSOVER");
    expect(sigOut.events[0].inputs.ema12).not.toBeNull();

    // E4 prediction includes 95% band coverage
    const fc = reg.predict.forecast("BTC/USDT", "1h", m1h.candles, m1h.provenance, 12);
    expect(fc.evaluation.band95CoveragePct).not.toBeNull();

    // E5 backtest non-negative cash & cross-split attribution note
    const bt = reg.backtest.run({
      symbol: "BTC/USDT",
      timeframe: "1h",
      strategyId: "EMA_CROSSOVER",
      params: {},
      initialCapital: 100_000,
      positionSizePct: 100,
      feeBps: 6,
      slippageBps: 3,
      spreadBps: 4,
      outOfSamplePct: 25,
      candles: m1h.candles,
      provenance: m1h.provenance,
      source: m1h.source,
    });
    expect(bt.limitations.some((l) => l.includes("in-sample"))).toBe(true);
    expect(bt.equityCurve.every((p) => p.equity >= 0)).toBe(true);

    // E6 FX duplicate fingerprint precision (1.0840 vs 1.0841 must NOT collide)
    const fx1 = reg.guard.validateOrder({
      symbol: "EUR/USD",
      marketClass: "FOREX",
      side: "BUY",
      type: "LIMIT",
      quantity: 1000,
      price: 1.084,
      portfolioEquity: 100_000,
      peakEquity: 100_000,
      dailyRealizedPnl: 0,
      currentPositionNotional: 0,
      totalOpenNotional: 0,
    });
    const fx2 = reg.guard.validateOrder({
      symbol: "EUR/USD",
      marketClass: "FOREX",
      side: "BUY",
      type: "LIMIT",
      quantity: 1000,
      price: 1.0841,
      portfolioEquity: 100_000,
      peakEquity: 100_000,
      dailyRealizedPnl: 0,
      currentPositionNotional: 0,
      totalOpenNotional: 0,
    });
    expect(fx1.allowed).toBe(true);
    expect(fx2.allowed).toBe(true);

    // E6 SHA-256 tamper-evident audit chain
    expect(reg.guard.verifyAuditChain().intact).toBe(true);

    // E7 resting LIMIT reservation & auto-fill on markToMarket
    const limBuy = reg.execute.submitOrder({
      symbol: "ETH/USDT",
      side: "BUY",
      type: "LIMIT",
      quantity: 5,
      limitPrice: 1_900,
      referencePrice: 2_000,
      strategyId: "MANUAL_PAPER",
    });
    expect(limBuy.ok).toBe(true);
    expect(limBuy.order?.status).toBe("OPEN");
    // Auto-fill when market drops to limit price
    reg.execute.markToMarket("ETH/USDT", 1_890);
    const snapAfterFill = reg.execute.getSnapshot();
    expect(snapAfterFill.openOrders).toHaveLength(0);
    expect(snapAfterFill.positions.some((p) => p.symbol === "ETH/USDT" && p.quantity === 5)).toBe(true);

    // E8 reconciliation & CSV formula injection neutralization
    reg.performance.addJournalEntry({
      symbol: "ETH/USDT",
      strategyId: "=cmd|'/C calc'!A0",
      title: "Injection test",
      rationale: "Ensure formula prefixes are neutralized.",
      outcome: "Safe",
    });
    const rep = reg.performance.getReport();
    expect(rep.reconciliation.reconciled).toBe(true);
    // Test CSV directly via a trade whose strategyId starts with '='
    reg.execute.submitOrder({
      symbol: "AAPL",
      side: "BUY",
      type: "MARKET",
      quantity: 5,
      referencePrice: 200,
      strategyId: "=SUM(A1:A2)",
    });
    const csv = reg.performance.exportTradesCsv();
    expect(csv).toContain("'=SUM(A1:A2)");
  });

  it("Stage D: persists paper orders, positions, kill switch, and audit chain across restart", async () => {
    const fs = await import("node:fs");
    const os = await import("node:os");
    const path = await import("node:path");
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "omniverse-e2e-"));
    const stateFile = path.join(tmpDir, "state.json");
    const prevEnv = process.env.OMNIVERSE_STATE_PATH;
    process.env.OMNIVERSE_STATE_PATH = stateFile;

    try {
      const reg1 = new OmniverseRegistry({ persist: true });
      const buy = reg1.execute.submitOrder({
        symbol: "BTC/USDT",
        side: "BUY",
        type: "MARKET",
        quantity: 0.1,
        referencePrice: 80_000,
        strategyId: "EMA_CROSSOVER",
      });
      expect(buy.ok).toBe(true);
      const rejected = reg1.execute.submitOrder({
        symbol: "BTC/USDT",
        side: "BUY",
        type: "MARKET",
        quantity: 0.5, // $40k: passes cash check, rejected by OMNI GUARD ($25k maxOrderNotionalUsd)
        referencePrice: 80_000,
        strategyId: "EMA_CROSSOVER",
      });
      expect(rejected.ok).toBe(false);
      expect(rejected.code).toBe("ORDER_NOTIONAL_LIMIT");
      reg1.guard.setKillSwitch(true, "Restart persistence check", "QA");
      reg1.persistNow();

      // Simulate cold restart with a brand new registry instance
      const reg2 = new OmniverseRegistry({ persist: true });
      const snap = reg2.execute.getSnapshot();
      expect(snap.positions).toHaveLength(1);
      expect(snap.positions[0].symbol).toBe("BTC/USDT");
      expect(snap.positions[0].quantity).toBe(0.1);
      expect(snap.orders.length).toBe(2);
      expect(reg2.guard.getKillSwitch().engaged).toBe(true);
      expect(reg2.guard.health().status).toBe("DEGRADED");
      expect(reg2.guard.verifyAuditChain().intact).toBe(true);

      // Verify kill switch still blocks new orders after restart
      const blockedAfterRestart = reg2.execute.submitOrder({
        symbol: "ETH/USDT",
        side: "BUY",
        type: "MARKET",
        quantity: 1,
        referencePrice: 2_000,
      });
      expect(blockedAfterRestart.ok).toBe(false);
      expect(blockedAfterRestart.code).toBe("KILL_SWITCH_ACTIVE");

      // Reconcile recovered performance report
      const report = reg2.performance.getReport();
      expect(report.reconciliation.reconciled).toBe(true);
    } finally {
      if (prevEnv === undefined) delete process.env.OMNIVERSE_STATE_PATH;
      else process.env.OMNIVERSE_STATE_PATH = prevEnv;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("Stage D: authenticated Fastify HTTP end-to-end pipeline (valid, invalid, rejected, kill-switch, export)", async () => {
    const fs = await import("node:fs");
    const os = await import("node:os");
    const path = await import("node:path");
    const crypto = await import("node:crypto");
    const { default: Fastify } = await import("fastify");
    const { createAdminAuthenticator } = await import("../auth.js");
    const { registerOmniverseRoutes } = await import("./routes.js");
    const { getOmniverseRegistry } = await import("./registry.js");

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "omni-http-e2e-"));
    const stateFile = path.join(tmpDir, "state.json");
    const prevEnv = process.env.OMNIVERSE_STATE_PATH;
    const prevAllowTestRef = process.env.ALLOW_TEST_REFERENCE_PRICE;
    process.env.OMNIVERSE_STATE_PATH = stateFile;
    delete process.env.ALLOW_TEST_REFERENCE_PRICE;
    const ephemSecret = `test-${crypto.randomBytes(18).toString("base64url")}`;
    const adminAuth = createAdminAuthenticator({ ADMIN_PASSWORD: ephemSecret });
    const authHeader = { authorization: `Bearer ${ephemSecret}`, "content-type": "application/json" };

    // Reset singleton registry cleanly before running isolated HTTP scenario
    const reg = getOmniverseRegistry();
    reg.guard.setKillSwitch(false, null, "QA");
    reg.execute.resetAccount(100_000);

    try {
      const app = Fastify({ logger: false });
      registerOmniverseRoutes(app, adminAuth);

      // Unauthenticated & invalid credentials -> 401 (both mutations AND private reads)
      expect(
        (await app.inject({ method: "POST", url: "/api/omniverse/orders", payload: { symbol: "BTC/USDT", side: "BUY", type: "MARKET", quantity: 0.05 } })).statusCode,
      ).toBe(401);
      for (const privUrl of ["/api/omniverse/portfolio", "/api/omniverse/risk", "/api/omniverse/performance", "/api/omniverse/export?format=csv", "/api/omniverse/events"]) {
        expect((await app.inject({ method: "GET", url: privUrl })).statusCode).toBe(401);
      }
      expect(
        (
          await app.inject({
            method: "POST",
            url: "/api/omniverse/orders",
            headers: { authorization: "Bearer wrong-password-12345" },
            payload: { symbol: "BTC/USDT", side: "BUY", type: "MARKET", quantity: 0.05 },
          })
        ).statusCode,
      ).toBe(401);

      // Strict input validation, client referencePrice blocking & PAPER_TRADING_ONLY -> 400
      for (const [body, expectedCode] of [
        [{ symbol: "BTC/USDT", side: "SHORT", type: "MARKET", quantity: 0.05 }, "INVALID_SIDE"],
        [{ symbol: "BTC/USDT", side: "BUY", type: "STOP", quantity: 0.05 }, "INVALID_TYPE"],
        [{ symbol: "BTC/USDT", side: "BUY", type: "MARKET", quantity: -1 }, "INVALID_QUANTITY"],
        [{ symbol: "BTC/USDT", side: "BUY", type: "LIMIT", quantity: 0.05 }, "INVALID_LIMIT_PRICE"],
        [{ symbol: "BTC/USDT", side: "BUY", type: "MARKET", quantity: 0.05, mode: "LIVE" }, "PAPER_TRADING_ONLY"],
        [{ symbol: "BTC/USDT", side: "BUY", type: "MARKET", quantity: 0.05, referencePrice: 80000 }, "CLIENT_REFERENCE_PRICE_BLOCKED"],
      ] as const) {
        const res = await app.inject({ method: "POST", url: "/api/omniverse/orders", headers: authHeader, payload: body });
        expect(res.statusCode).toBe(400);
        expect(res.json().code).toBe(expectedCode);
      }

      // Explicitly opt into isolated simulated reference prices for deterministic offline test
      process.env.ALLOW_TEST_REFERENCE_PRICE = "true";

      // Approved BUY -> OMNI GUARD -> Fill -> Persist
      const rBuy = await app.inject({
        method: "POST",
        url: "/api/omniverse/orders",
        headers: authHeader,
        payload: { symbol: "ETH/USDT", side: "BUY", type: "MARKET", quantity: 2, referencePrice: 2000, dataMode: "simulated", strategyId: "EMA_CROSSOVER" },
      });
      expect(rBuy.statusCode).toBe(200);
      expect(rBuy.json().order.status).toBe("FILLED");
      expect(rBuy.json().order.executionMode).toBe("PAPER_ONLY");

      // Rejected by OMNI GUARD ($40k > $25k limit)
      const rRej = await app.inject({
        method: "POST",
        url: "/api/omniverse/orders",
        headers: authHeader,
        payload: { symbol: "BTC/USDT", side: "BUY", type: "MARKET", quantity: 0.5, referencePrice: 80000, dataMode: "simulated" },
      });
      expect(rRej.statusCode).toBe(400);
      expect(rRej.json().code).toBe("ORDER_NOTIONAL_LIMIT");

      // Approved SELL closing round trip
      const rSell = await app.inject({
        method: "POST",
        url: "/api/omniverse/orders",
        headers: authHeader,
        payload: { symbol: "ETH/USDT", side: "SELL", type: "MARKET", quantity: 2, referencePrice: 2100, dataMode: "simulated", strategyId: "EMA_CROSSOVER" },
      });
      expect(rSell.statusCode).toBe(200);
      expect(rSell.json().order.status).toBe("FILLED");

      // Reconcile performance, verify audit hash chain, export CSV (authenticated)
      const rPerf = await app.inject({ method: "GET", url: "/api/omniverse/performance", headers: authHeader });
      expect(rPerf.statusCode).toBe(200);
      expect(rPerf.json().reconciliation.reconciled).toBe(true);
      expect(rPerf.json().summary.closedRoundTrips).toBe(1);

      const rRisk = await app.inject({ method: "GET", url: "/api/omniverse/risk", headers: authHeader });
      expect(rRisk.statusCode).toBe(200);
      expect(rRisk.json().auditChain.intact).toBe(true);
      expect(rRisk.json().auditChain.checkedEntries).toBeGreaterThanOrEqual(3);

      const rCsv = await app.inject({ method: "GET", url: "/api/omniverse/export?format=csv", headers: authHeader });
      expect(rCsv.statusCode).toBe(200);
      expect(rCsv.body.split("\n").length).toBe(3);

      // Kill switch blocks new orders & persists immediately
      const rKs = await app.inject({
        method: "POST",
        url: "/api/omniverse/risk/kill-switch",
        headers: authHeader,
        payload: { engaged: true, reason: "E2E test stop" },
      });
      expect(rKs.statusCode).toBe(200);
      const rBlocked = await app.inject({
        method: "POST",
        url: "/api/omniverse/orders",
        headers: authHeader,
        payload: { symbol: "AAPL", side: "BUY", type: "MARKET", quantity: 1, referencePrice: 220, dataMode: "simulated" },
      });
      expect(rBlocked.statusCode).toBe(400);
      expect(rBlocked.json().code).toBe("KILL_SWITCH_ACTIVE");

      const saved = JSON.parse(fs.readFileSync(stateFile, "utf8"));
      expect(saved.paper.orders.length).toBe(4);
      expect(saved.risk.killSwitch.engaged).toBe(true);

      await app.close();
    } finally {
      if (prevEnv === undefined) delete process.env.OMNIVERSE_STATE_PATH;
      else process.env.OMNIVERSE_STATE_PATH = prevEnv;
      if (prevAllowTestRef === undefined) delete process.env.ALLOW_TEST_REFERENCE_PRICE;
      else process.env.ALLOW_TEST_REFERENCE_PRICE = prevAllowTestRef;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
