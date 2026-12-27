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
    expect(strategies).toHaveLength(5);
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
});
