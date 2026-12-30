import crypto from "node:crypto";
import { BaseOmniverseEngine } from "./engine-base.js";
import type { OmniQuantEngine } from "./omni-quant.js";
import type {
  BacktestConfig,
  BacktestDataValidationReport,
  BacktestEquityPoint,
  BacktestMetrics,
  BacktestResult,
  BacktestTrade,
  Candle,
  Timeframe,
} from "./types.js";

const BARS_PER_YEAR: Record<Timeframe, number> = {
  "5m": 105_120,
  "15m": 35_040,
  "1h": 8_760,
  "4h": 2_190,
  "1d": 252,
};

const TIMEFRAME_EXPECTED_MS: Record<Timeframe, number> = {
  "5m": 5 * 60_000,
  "15m": 15 * 60_000,
  "1h": 60 * 60_000,
  "4h": 4 * 60 * 60_000,
  "1d": 24 * 60 * 60_000,
};

/**
 * Validates historical OHLCV candle integrity before backtesting:
 * - Strict monotonically increasing timestamps (no out-of-order or duplicate bars)
 * - Finite positive open/high/low/close prices
 * - Consistent OHLC bounds (low <= open,close <= high)
 * - Non-negative finite volume
 * - Flags multi-bar timestamp gaps transparently
 */
export function validateHistoricalCandles(
  candles: Candle[],
  timeframe: Timeframe,
): BacktestDataValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!Array.isArray(candles) || candles.length === 0) {
    return {
      valid: false,
      totalBars: 0,
      strictlyMonotonic: false,
      duplicateTimestamps: 0,
      ohlcViolations: 0,
      nonPositivePrices: 0,
      negativeVolumes: 0,
      gapCount: 0,
      errors: ["Historical candle array is empty."],
      warnings: [],
    };
  }

  let strictlyMonotonic = true;
  let duplicateTimestamps = 0;
  let ohlcViolations = 0;
  let nonPositivePrices = 0;
  let negativeVolumes = 0;
  let gapCount = 0;
  const expectedStepMs = TIMEFRAME_EXPECTED_MS[timeframe] ?? 60 * 60_000;

  for (let i = 0; i < candles.length; i += 1) {
    const c = candles[i];
    if (
      !c ||
      !Number.isFinite(c.timestamp) ||
      c.timestamp <= 0 ||
      !Number.isFinite(c.open) ||
      !Number.isFinite(c.high) ||
      !Number.isFinite(c.low) ||
      !Number.isFinite(c.close) ||
      c.open <= 0 ||
      c.high <= 0 ||
      c.low <= 0 ||
      c.close <= 0
    ) {
      nonPositivePrices += 1;
      continue;
    }
    if (!Number.isFinite(c.volume) || c.volume < 0) {
      negativeVolumes += 1;
    }
    if (c.low > c.high || c.low > c.open || c.low > c.close || c.high < c.open || c.high < c.close) {
      ohlcViolations += 1;
    }
    if (i > 0) {
      const prevTs = candles[i - 1].timestamp;
      if (c.timestamp === prevTs) {
        duplicateTimestamps += 1;
        strictlyMonotonic = false;
      } else if (c.timestamp < prevTs) {
        strictlyMonotonic = false;
      } else if (c.timestamp - prevTs > expectedStepMs * 4) {
        gapCount += 1;
      }
    }
  }

  if (nonPositivePrices > 0) {
    errors.push(`Detected ${nonPositivePrices} bar(s) with non-finite or non-positive OHLC/timestamp values.`);
  }
  if (ohlcViolations > 0) {
    errors.push(`Detected ${ohlcViolations} bar(s) with OHLC bound inversions (low > open/close or high < open/close).`);
  }
  if (negativeVolumes > 0) {
    errors.push(`Detected ${negativeVolumes} bar(s) with invalid or negative volume.`);
  }
  if (!strictlyMonotonic) {
    errors.push(
      duplicateTimestamps > 0
        ? `Historical timestamps are not strictly increasing (${duplicateTimestamps} duplicate timestamp(s)).`
        : "Historical timestamps are out of chronological order (potential look-ahead corruption).",
    );
  }
  if (gapCount > 0) {
    warnings.push(`Detected ${gapCount} multi-bar timestamp gap(s) (normal for equity market closures/weekends).`);
  }

  return {
    valid: errors.length === 0,
    totalBars: candles.length,
    strictlyMonotonic,
    duplicateTimestamps,
    ohlcViolations,
    nonPositivePrices,
    negativeVolumes,
    gapCount,
    errors,
    warnings,
  };
}

function computeMetrics(
  equityPoints: BacktestEquityPoint[],
  trades: BacktestTrade[],
  initialCapital: number,
  exposureBars: number,
  totalBars: number,
  timeframe: Timeframe,
): BacktestMetrics {
  const safeInitial = Number.isFinite(initialCapital) && initialCapital > 0 ? initialCapital : 0;
  const finalEquity = equityPoints[equityPoints.length - 1]?.equity ?? safeInitial;
  const netPnl = finalEquity - safeInitial;
  const totalReturnPct = safeInitial > 0 ? (netPnl / safeInitial) * 100 : 0;
  const grossPnl = trades.reduce((s, t) => s + t.grossPnl, 0);
  const grossReturnPct = safeInitial > 0 ? (grossPnl / safeInitial) * 100 : 0;

  let peak = safeInitial;
  let maxDrawdownAbs = 0;
  let maxDrawdownPct = 0;
  for (const pt of equityPoints) {
    if (pt.equity > peak) peak = pt.equity;
    const ddAbs = peak - pt.equity;
    const ddPct = peak > 0 ? (ddAbs / peak) * 100 : 0;
    if (ddAbs > maxDrawdownAbs) maxDrawdownAbs = ddAbs;
    if (ddPct > maxDrawdownPct) maxDrawdownPct = ddPct;
  }

  const wins = trades.filter((t) => t.netPnl > 0);
  const losses = trades.filter((t) => t.netPnl <= 0);
  const winRatePct = trades.length > 0 ? (wins.length / trades.length) * 100 : 0;
  const grossProfit = wins.reduce((s, t) => s + t.netPnl, 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.netPnl, 0));
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? null : 0;
  const avgWin = wins.length > 0 ? grossProfit / wins.length : 0;
  const avgLoss = losses.length > 0 ? losses.reduce((s, t) => s + t.netPnl, 0) / losses.length : 0;
  const largestWinUsd = wins.length > 0 ? Math.max(...wins.map((t) => t.netPnl)) : 0;
  const largestLossUsd = losses.length > 0 ? Math.min(...losses.map((t) => t.netPnl)) : 0;
  const winFrac = trades.length > 0 ? wins.length / trades.length : 0;
  const expectancyUsd = trades.length > 0 ? winFrac * avgWin + (1 - winFrac) * avgLoss : 0;
  const avgHoldingBars =
    trades.length > 0 ? trades.reduce((s, t) => s + t.barsHeld, 0) / trades.length : 0;

  let maxConsecutiveLosses = 0;
  let currentLossStreak = 0;
  for (const t of trades) {
    if (t.netPnl <= 0) {
      currentLossStreak += 1;
      if (currentLossStreak > maxConsecutiveLosses) maxConsecutiveLosses = currentLossStreak;
    } else {
      currentLossStreak = 0;
    }
  }

  const totalFees = trades.reduce((s, t) => s + t.fees, 0);
  const totalSlippageCost = trades.reduce((s, t) => s + t.slippageCost, 0);

  const returns: number[] = [];
  for (let i = 1; i < equityPoints.length; i += 1) {
    const prev = equityPoints[i - 1].equity;
    if (prev > 0) returns.push((equityPoints[i].equity - prev) / prev);
  }
  const barsPerYear = BARS_PER_YEAR[timeframe] ?? 252;
  const annFactor = Math.sqrt(barsPerYear);
  let sharpeRatio: number | null = null;
  let sortinoRatio: number | null = null;
  let volatilityAnnualizedPct: number | null = null;
  if (returns.length >= 5) {
    const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
    const variance = returns.reduce((a, r) => a + (r - mean) ** 2, 0) / (returns.length - 1);
    const std = Math.sqrt(variance);
    volatilityAnnualizedPct = std * annFactor * 100;
    if (std > 1e-10) {
      sharpeRatio = (mean / std) * annFactor;
    }
    // Standard target downside deviation (MAR = 0) across all observations
    const downsideVar = returns.reduce((a, r) => a + (r < 0 ? r * r : 0), 0) / returns.length;
    const downDev = Math.sqrt(downsideVar);
    if (downDev > 1e-10) {
      sortinoRatio = (mean / downDev) * annFactor;
    }
  }

  let calmarRatio: number | null = null;
  if (maxDrawdownPct > 0.01 && totalBars > 0) {
    const years = Math.max(totalBars / barsPerYear, 1 / 365);
    const annualizedReturnPct =
      safeInitial > 0 && finalEquity > 0 ? (Math.pow(finalEquity / safeInitial, 1 / years) - 1) * 100 : totalReturnPct;
    const rawCalmar = annualizedReturnPct / maxDrawdownPct;
    calmarRatio = Number.isFinite(rawCalmar) ? Math.max(-100, Math.min(100, rawCalmar)) : null;
  }

  const r = (v: number) => (Number.isFinite(v) ? Number(v.toFixed(2)) : 0);
  return {
    netPnl: r(netPnl),
    grossPnl: r(grossPnl),
    grossReturnPct: r(grossReturnPct),
    totalReturnPct: r(totalReturnPct),
    winRatePct: r(winRatePct),
    profitFactor: profitFactor === null ? null : r(profitFactor),
    maxDrawdownAbs: r(maxDrawdownAbs),
    maxDrawdownPct: r(maxDrawdownPct),
    sharpeRatio: sharpeRatio === null ? null : r(sharpeRatio),
    sortinoRatio: sortinoRatio === null ? null : r(sortinoRatio),
    calmarRatio: calmarRatio === null ? null : r(calmarRatio),
    volatilityAnnualizedPct: volatilityAnnualizedPct === null ? null : r(volatilityAnnualizedPct),
    expectancyUsd: r(expectancyUsd),
    avgWin: r(avgWin),
    avgLoss: r(avgLoss),
    largestWinUsd: r(largestWinUsd),
    largestLossUsd: r(largestLossUsd),
    avgHoldingBars: r(avgHoldingBars),
    maxConsecutiveLosses,
    tradeCount: trades.length,
    tradesPer100Bars: totalBars > 0 ? r((trades.length / totalBars) * 100) : 0,
    exposurePct: totalBars > 0 ? r((exposureBars / totalBars) * 100) : 0,
    totalFees: r(totalFees),
    totalSlippageCost: r(totalSlippageCost),
    finalEquity: r(finalEquity),
  };
}

function computeConfigHash(payload: Record<string, unknown>): string {
  return crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex").slice(0, 16);
}

export class OmniBacktestEngine extends BaseOmniverseEngine {
  readonly id = "OMNI_BACKTEST" as const;
  readonly code = "E5";
  readonly name = "OMNI BACKTEST";
  readonly division = "PROPRIETARY_TRADING" as const;
  readonly responsibility =
    "Historical event-driven simulation with commission, spread, slippage, configurable next-bar open fills, stop-loss/take-profit, out-of-sample split validation, and risk-adjusted performance metrics.";
  protected readonly inputs = ["BacktestConfig", "Validated Candle[]", "OMNI QUANT StrategyDefinition"];
  protected readonly outputs = ["BacktestResult", "Equity & drawdown curves", "In-sample vs out-of-sample report"];

  private history: BacktestResult[] = [];
  private runsCompleted = 0;

  constructor(
    private quant: OmniQuantEngine,
    private onStateChange?: () => void,
  ) {
    super();
  }

  hydrateHistory(history: BacktestResult[]) {
    this.history = Array.isArray(history)
      ? history.filter((h): h is BacktestResult => Boolean(h) && typeof h === "object" && typeof h.id === "string").slice(0, 25)
      : [];
  }

  getHistory(): BacktestResult[] {
    return this.history;
  }

  /**
   * Pure simulation execution that does NOT mutate history/persistence.
   * Used by Stage F research sweeps, walk-forward, and comparison jobs.
   */
  simulate(config: BacktestConfig): BacktestResult {
    const started = performance.now();
    const { candles } = config;
    if (!Array.isArray(candles) || candles.length < 30) {
      this.recordError("INSUFFICIENT_DATA", new Error("Need at least 30 candles to run backtest"), false);
      throw new Error("Minimum 30 validated candles required for backtesting.");
    }

    const dataValidation = validateHistoricalCandles(candles, config.timeframe);
    if (!dataValidation.valid) {
      const reason = `Historical candle integrity validation failed: ${dataValidation.errors.join(" ")}`;
      this.recordError("INVALID_HISTORICAL_DATA", new Error(reason), false);
      throw new Error(reason);
    }

    const def = this.quant.getStrategy(config.strategyId);
    if (!def) {
      throw new Error(`Unknown strategy: ${config.strategyId}`);
    }

    const initialCapital = Number.isFinite(config.initialCapital) ? Math.max(100, config.initialCapital) : 100_000;
    const positionSizePct = Number.isFinite(config.positionSizePct)
      ? Math.min(100, Math.max(5, config.positionSizePct))
      : 50;
    const feeBps = Number.isFinite(config.feeBps) ? Math.max(0, config.feeBps) : 6;
    const spreadBps = Number.isFinite(config.spreadBps) ? Math.max(0, config.spreadBps) : 4;
    const slippageBps = Number.isFinite(config.slippageBps) ? Math.max(0, config.slippageBps) : 3;
    const feeRate = feeBps / 10_000;
    const halfSpreadRate = spreadBps / 20_000;
    const slippageRate = slippageBps / 10_000;
    const impactRate = halfSpreadRate + slippageRate;
    const executionTiming = config.executionTiming === "NEXT_OPEN" ? "NEXT_OPEN" : "SIGNAL_CLOSE";
    const stopLossPct =
      Number.isFinite(config.stopLossPct) && (config.stopLossPct as number) > 0
        ? Math.min(50, config.stopLossPct as number)
        : null;
    const takeProfitPct =
      Number.isFinite(config.takeProfitPct) && (config.takeProfitPct as number) > 0
        ? Math.min(200, config.takeProfitPct as number)
        : null;

    const oosPct = Number.isFinite(config.outOfSamplePct) ? Math.min(50, Math.max(0, config.outOfSamplePct)) : 25;
    const splitIndex =
      oosPct <= 0
        ? candles.length
        : Math.max(20, Math.min(candles.length - 5, Math.floor(candles.length * (1 - oosPct / 100))));

    // Signals are strictly causal: signals[i] depends only on candles[0..i]
    const { signals, resolvedParams } = this.quant.generateSignals(config.strategyId, candles, config.params);

    let cash = initialCapital;
    let cashMinObserved = initialCapital;
    let positionQty = 0;
    let entryPrice = 0;
    let entryRawPrice = 0;
    let entryFee = 0;
    let entrySlippage = 0;
    let entryTime = 0;
    let entryBarIndex = 0;
    let entrySegment: "IN_SAMPLE" | "OUT_OF_SAMPLE" = "IN_SAMPLE";
    let peakEquity = initialCapital;
    let exposureBars = 0;
    let isExposureBars = 0;
    let oosExposureBars = 0;
    let crossSplitTrades = 0;
    let stopLossExits = 0;
    let takeProfitExits = 0;
    let forcedCloseAtEnd = false;

    const trades: BacktestTrade[] = [];
    const equityCurve: BacktestEquityPoint[] = [];

    const openPosition = (
      rawRefPrice: number,
      execTs: number,
      barIndex: number,
      segment: "IN_SAMPLE" | "OUT_OF_SAMPLE",
    ) => {
      if (positionQty > 0 || cash <= 0 || !Number.isFinite(rawRefPrice) || rawRefPrice <= 0) return;
      const execPrice = rawRefPrice * (1 + impactRate);
      const targetNotional = Math.min(cash, cash * (positionSizePct / 100));
      const qty = targetNotional / (execPrice * (1 + feeRate));
      if (!Number.isFinite(qty) || qty <= 0) return;
      const grossNotional = qty * execPrice;
      const fee = grossNotional * feeRate;
      const totalDebit = grossNotional + fee;
      // Strict non-negative cash invariant
      const scale = totalDebit > cash ? cash / totalDebit : 1;
      const finalQty = qty * scale;
      const finalNotional = finalQty * execPrice;
      const finalFee = finalNotional * feeRate;
      const slipCost = finalQty * (execPrice - rawRefPrice);
      cash = Math.max(0, cash - (finalNotional + finalFee));
      if (cash < cashMinObserved) cashMinObserved = cash;
      positionQty = finalQty;
      entryPrice = execPrice;
      entryRawPrice = rawRefPrice;
      entryFee = finalFee;
      entrySlippage = slipCost;
      entryTime = execTs;
      entryBarIndex = barIndex;
      entrySegment = segment;
    };

    const closePosition = (
      rawRefPrice: number,
      execTs: number,
      barIndex: number,
      segment: "IN_SAMPLE" | "OUT_OF_SAMPLE",
      exitReason: "SIGNAL" | "STOP_LOSS" | "TAKE_PROFIT" | "END_OF_DATA",
    ) => {
      if (positionQty <= 0 || !Number.isFinite(rawRefPrice) || rawRefPrice <= 0) return;
      const execPrice = rawRefPrice * (1 - impactRate);
      const grossProceeds = positionQty * execPrice;
      const exitFee = grossProceeds * feeRate;
      const exitSlippage = positionQty * (rawRefPrice - execPrice);
      cash += Math.max(0, grossProceeds - exitFee);
      const grossPnl = positionQty * (rawRefPrice - entryRawPrice);
      const totalFees = entryFee + exitFee;
      const totalSlip = entrySlippage + exitSlippage;
      const netPnl = grossProceeds - exitFee - (positionQty * entryPrice + entryFee);
      if (entrySegment === "IN_SAMPLE" && segment === "OUT_OF_SAMPLE") {
        crossSplitTrades += 1;
      }
      if (exitReason === "STOP_LOSS") stopLossExits += 1;
      else if (exitReason === "TAKE_PROFIT") takeProfitExits += 1;
      else if (exitReason === "END_OF_DATA") forcedCloseAtEnd = true;

      trades.push({
        entryTime,
        exitTime: execTs,
        side: "LONG",
        entryPrice: Number(entryPrice.toFixed(6)),
        exitPrice: Number(execPrice.toFixed(6)),
        quantity: Number(positionQty.toFixed(6)),
        grossPnl: Number(grossPnl.toFixed(2)),
        fees: Number(totalFees.toFixed(2)),
        slippageCost: Number(totalSlip.toFixed(2)),
        netPnl: Number(netPnl.toFixed(2)),
        returnPct: Number(((netPnl / Math.max(1e-9, positionQty * entryPrice + entryFee)) * 100).toFixed(2)),
        barsHeld: Math.max(1, barIndex - entryBarIndex),
        exitReason,
        segment,
      });
      positionQty = 0;
      entryPrice = 0;
      entryRawPrice = 0;
      entryFee = 0;
      entrySlippage = 0;
    };

    for (let i = 0; i < candles.length; i += 1) {
      const c = candles[i];
      const segment: "IN_SAMPLE" | "OUT_OF_SAMPLE" = i < splitIndex ? "IN_SAMPLE" : "OUT_OF_SAMPLE";

      // If NEXT_OPEN mode, execute prior bar's signal at this bar's open (zero same-bar close bias)
      if (executionTiming === "NEXT_OPEN" && i > 0) {
        const prevSig = signals[i - 1];
        if (prevSig === "BUY" && positionQty === 0) {
          openPosition(c.open, c.timestamp, i, segment);
        } else if (prevSig === "SELL" && positionQty > 0) {
          closePosition(c.open, c.timestamp, i, segment, "SIGNAL");
        }
      }

      // Check optional intrabar stop-loss / take-profit (conservative: stop-loss checked BEFORE take-profit)
      if (positionQty > 0 && (stopLossPct !== null || takeProfitPct !== null)) {
        const stopPrice = stopLossPct !== null ? entryPrice * (1 - stopLossPct / 100) : null;
        const tpPrice = takeProfitPct !== null ? entryPrice * (1 + takeProfitPct / 100) : null;
        if (stopPrice !== null && c.low <= stopPrice) {
          closePosition(Math.min(c.open, stopPrice), c.timestamp, i, segment, "STOP_LOSS");
        } else if (tpPrice !== null && c.high >= tpPrice) {
          closePosition(Math.max(c.open, tpPrice), c.timestamp, i, segment, "TAKE_PROFIT");
        }
      }

      // If SIGNAL_CLOSE mode, execute current bar's signal at close
      if (executionTiming === "SIGNAL_CLOSE") {
        const sig = signals[i];
        if (sig === "BUY" && positionQty === 0) {
          openPosition(c.close, c.timestamp, i, segment);
        } else if (sig === "SELL" && positionQty > 0) {
          closePosition(c.close, c.timestamp, i, segment, "SIGNAL");
        }
      }

      // Force close open position on the final bar for realized P&L reporting
      if (i === candles.length - 1 && positionQty > 0) {
        closePosition(c.close, c.timestamp, i, segment, "END_OF_DATA");
      }

      if (positionQty > 0) {
        exposureBars += 1;
        if (segment === "IN_SAMPLE") isExposureBars += 1;
        else oosExposureBars += 1;
      }

      const equity = cash + positionQty * c.close;
      if (equity > peakEquity) peakEquity = equity;
      const drawdownPct = peakEquity > 0 ? ((peakEquity - equity) / peakEquity) * 100 : 0;
      equityCurve.push({
        timestamp: c.timestamp,
        equity: Number(equity.toFixed(2)),
        drawdownPct: Number(drawdownPct.toFixed(2)),
        segment,
      });
    }

    const isEquity = equityCurve.filter((p) => p.segment === "IN_SAMPLE");
    const oosEquity = equityCurve.filter((p) => p.segment === "OUT_OF_SAMPLE");
    const isTrades = trades.filter((t) => t.segment === "IN_SAMPLE");
    const oosTrades = trades.filter((t) => t.segment === "OUT_OF_SAMPLE");
    const oosStartEquity = isEquity[isEquity.length - 1]?.equity ?? initialCapital;
    const sampleAdequacy: BacktestResult["sampleAdequacy"] =
      candles.length >= 60 && trades.length >= 10 ? "SUFFICIENT_SAMPLE" : "INSUFFICIENT_EVIDENCE";

    const configHash = computeConfigHash({
      symbol: config.symbol,
      timeframe: config.timeframe,
      strategyId: config.strategyId,
      strategyVersion: def.version,
      params: resolvedParams,
      initialCapital,
      positionSizePct,
      feeBps,
      slippageBps,
      spreadBps,
      oosPct,
      executionTiming,
      stopLossPct,
      takeProfitPct,
      periodStart: candles[0].timestamp,
      periodEnd: candles[candles.length - 1].timestamp,
      barCount: candles.length,
      firstClose: candles[0].close,
      lastClose: candles[candles.length - 1].close,
    });

    const result: BacktestResult = {
      id: `bt_${crypto.randomUUID().slice(0, 8)}`,
      configHash,
      strategyVersion: def.version,
      symbol: config.symbol,
      timeframe: config.timeframe,
      strategyId: config.strategyId,
      strategyName: def.name,
      params: resolvedParams,
      provenance: config.provenance,
      source: config.source,
      executionTiming,
      periodStart: candles[0].timestamp,
      periodEnd: candles[candles.length - 1].timestamp,
      barCount: candles.length,
      splitIndex,
      inSampleRange: {
        start: candles[0].timestamp,
        end: candles[Math.max(0, splitIndex - 1)].timestamp,
        bars: isEquity.length,
      },
      outOfSampleRange:
        oosEquity.length > 0
          ? {
              start: candles[splitIndex].timestamp,
              end: candles[candles.length - 1].timestamp,
              bars: oosEquity.length,
            }
          : null,
      crossSplitTrades,
      stopLossExits,
      takeProfitExits,
      forcedCloseAtEnd,
      cashMinObserved: Number(cashMinObserved.toFixed(2)),
      initialCapital,
      metrics: computeMetrics(equityCurve, trades, initialCapital, exposureBars, candles.length, config.timeframe),
      inSampleMetrics: computeMetrics(isEquity, isTrades, initialCapital, isExposureBars, isEquity.length, config.timeframe),
      outOfSampleMetrics: computeMetrics(
        oosEquity,
        oosTrades,
        oosStartEquity,
        oosExposureBars,
        oosEquity.length,
        config.timeframe,
      ),
      sampleAdequacy,
      dataValidation,
      equityCurve,
      trades,
      assumptions: [
        `Long-only spot simulation; no leverage, margin, or borrowing cost modeled.`,
        `Commission ${feeBps} bps/side, half-spread ${spreadBps / 2} bps/side, slippage ${slippageBps} bps/side.`,
        executionTiming === "NEXT_OPEN"
          ? "Fills executed strictly at NEXT bar open after signal bar close (anti-look-ahead)."
          : "Fills executed at signal-bar close adjusted for spread and slippage.",
        stopLossPct !== null || takeProfitPct !== null
          ? `Risk exits active (stopLoss=${stopLossPct ?? "off"}%, takeProfit=${takeProfitPct ?? "off"}%); if both hit on same bar, stop-loss executes first.`
          : "No fixed stop-loss / take-profit override configured.",
        `Open positions force-closed on the final bar for realized P&L reporting.`,
      ],
      limitations: [
        "Historical backtests do not guarantee future performance.",
        config.provenance === "SIMULATED"
          ? "Dataset is mathematically SIMULATED; use for engine/logic verification only."
          : `Data provenance is ${config.provenance}; intraday liquidity and order-book depth are not modeled.`,
        "No survivorship-bias correction or multi-asset correlation limits applied in single-asset runs.",
        "Trades opened in-sample and closed out-of-sample are attributed to the segment in which they close.",
        ...(sampleAdequacy === "INSUFFICIENT_EVIDENCE"
          ? [`Insufficient evidence: ${trades.length} trade(s) across ${candles.length} bars (recommend >= 10 trades and >= 60 bars).`]
          : []),
      ],
      executedAt: Date.now(),
    };

    this.recordSuccess(performance.now() - started);
    return result;
  }

  run(config: BacktestConfig): BacktestResult {
    const result = this.simulate(config);
    this.runsCompleted += 1;
    this.history.unshift(result);
    if (this.history.length > 25) this.history.length = 25;
    this.onStateChange?.();
    return result;
  }

  protected getMetrics() {
    return {
      runsCompleted: this.runsCompleted,
      savedReports: this.history.length,
    };
  }
}
