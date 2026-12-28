import crypto from "node:crypto";
import { BaseOmniverseEngine } from "./engine-base.js";
import type { OmniQuantEngine } from "./omni-quant.js";
import type {
  BacktestConfig,
  BacktestEquityPoint,
  BacktestMetrics,
  BacktestResult,
  BacktestTrade,
  Timeframe,
} from "./types.js";

const BARS_PER_YEAR: Record<Timeframe, number> = {
  "5m": 105_120,
  "15m": 35_040,
  "1h": 8_760,
  "4h": 2_190,
  "1d": 252,
};

function computeMetrics(
  equityPoints: BacktestEquityPoint[],
  trades: BacktestTrade[],
  initialCapital: number,
  exposureBars: number,
  totalBars: number,
  timeframe: Timeframe,
): BacktestMetrics {
  const finalEquity = equityPoints[equityPoints.length - 1]?.equity ?? initialCapital;
  const netPnl = finalEquity - initialCapital;
  const totalReturnPct = initialCapital > 0 ? (netPnl / initialCapital) * 100 : 0;

  let peak = initialCapital;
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
  const totalFees = trades.reduce((s, t) => s + t.fees, 0);
  const totalSlippageCost = trades.reduce((s, t) => s + t.slippageCost, 0);

  const returns: number[] = [];
  for (let i = 1; i < equityPoints.length; i += 1) {
    const prev = equityPoints[i - 1].equity;
    if (prev > 0) returns.push((equityPoints[i].equity - prev) / prev);
  }
  const annFactor = Math.sqrt(BARS_PER_YEAR[timeframe] ?? 252);
  let sharpeRatio: number | null = null;
  let sortinoRatio: number | null = null;
  if (returns.length >= 5) {
    const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
    const variance = returns.reduce((a, r) => a + (r - mean) ** 2, 0) / (returns.length - 1);
    const std = Math.sqrt(variance);
    if (std > 1e-10) {
      sharpeRatio = (mean / std) * annFactor;
    }
    const downside = returns.filter((r) => r < 0);
    if (downside.length > 0) {
      const downDev = Math.sqrt(downside.reduce((a, r) => a + r * r, 0) / downside.length);
      if (downDev > 1e-10) {
        sortinoRatio = (mean / downDev) * annFactor;
      }
    }
  }

  const r = (v: number) => Number(v.toFixed(2));
  return {
    netPnl: r(netPnl),
    totalReturnPct: r(totalReturnPct),
    winRatePct: r(winRatePct),
    profitFactor: profitFactor === null ? null : r(profitFactor),
    maxDrawdownAbs: r(maxDrawdownAbs),
    maxDrawdownPct: r(maxDrawdownPct),
    sharpeRatio: sharpeRatio === null ? null : r(sharpeRatio),
    sortinoRatio: sortinoRatio === null ? null : r(sortinoRatio),
    avgWin: r(avgWin),
    avgLoss: r(avgLoss),
    tradeCount: trades.length,
    tradesPer100Bars: totalBars > 0 ? r((trades.length / totalBars) * 100) : 0,
    exposurePct: totalBars > 0 ? r((exposureBars / totalBars) * 100) : 0,
    totalFees: r(totalFees),
    totalSlippageCost: r(totalSlippageCost),
    finalEquity: r(finalEquity),
  };
}

export class OmniBacktestEngine extends BaseOmniverseEngine {
  readonly id = "OMNI_BACKTEST" as const;
  readonly code = "E5";
  readonly name = "OMNI BACKTEST";
  readonly division = "PROPRIETARY_TRADING" as const;
  readonly responsibility =
    "Historical event-driven simulation with commission, spread, slippage, out-of-sample split validation, and risk-adjusted performance metrics.";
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
    this.history = Array.isArray(history) ? history.slice(0, 25) : [];
  }

  getHistory(): BacktestResult[] {
    return this.history;
  }

  run(config: BacktestConfig): BacktestResult {
    const started = performance.now();
    const { candles } = config;
    if (candles.length < 30) {
      this.recordError("INSUFFICIENT_DATA", new Error("Need at least 30 candles to run backtest"), false);
      throw new Error("Minimum 30 validated candles required for backtesting.");
    }

    const def = this.quant.getStrategy(config.strategyId);
    if (!def) {
      throw new Error(`Unknown strategy: ${config.strategyId}`);
    }

    const initialCapital = Math.max(100, config.initialCapital);
    const positionSizePct = Math.min(100, Math.max(5, config.positionSizePct));
    const feeRate = Math.max(0, config.feeBps) / 10_000;
    const halfSpreadRate = Math.max(0, config.spreadBps) / 20_000;
    const slippageRate = Math.max(0, config.slippageBps) / 10_000;
    const impactRate = halfSpreadRate + slippageRate;
    const oosPct = Math.min(50, Math.max(0, config.outOfSamplePct));
    const splitIndex = Math.max(20, Math.min(candles.length - 5, Math.floor(candles.length * (1 - oosPct / 100))));

    const { signals, resolvedParams } = this.quant.generateSignals(config.strategyId, candles, config.params);

    let cash = initialCapital;
    let positionQty = 0;
    let entryPrice = 0;
    let entryFee = 0;
    let entrySlippage = 0;
    let entryTime = 0;
    let entryBarIndex = 0;
    let peakEquity = initialCapital;
    let exposureBars = 0;
    let isExposureBars = 0;
    let oosExposureBars = 0;

    const trades: BacktestTrade[] = [];
    const equityCurve: BacktestEquityPoint[] = [];

    for (let i = 0; i < candles.length; i += 1) {
      const c = candles[i];
      const segment: "IN_SAMPLE" | "OUT_OF_SAMPLE" = i < splitIndex ? "IN_SAMPLE" : "OUT_OF_SAMPLE";
      const signal = signals[i];

      // Execute BUY on close of signal bar (realistic cost + slippage)
      if (signal === "BUY" && positionQty === 0) {
        const execPrice = c.close * (1 + impactRate);
        const targetNotional = cash * (positionSizePct / 100);
        const qty = targetNotional / (execPrice * (1 + feeRate));
        if (qty > 0) {
          const grossNotional = qty * execPrice;
          const fee = grossNotional * feeRate;
          const slipCost = qty * (execPrice - c.close);
          cash = Math.max(0, cash - (grossNotional + fee));
          positionQty = qty;
          entryPrice = execPrice;
          entryFee = fee;
          entrySlippage = slipCost;
          entryTime = c.timestamp;
          entryBarIndex = i;
        }
      } else if ((signal === "SELL" || i === candles.length - 1) && positionQty > 0) {
        const execPrice = c.close * (1 - impactRate);
        const grossProceeds = positionQty * execPrice;
        const exitFee = grossProceeds * feeRate;
        const exitSlippage = positionQty * (c.close - execPrice);
        cash += grossProceeds - exitFee;
        const grossPnl = positionQty * (c.close - candles[entryBarIndex].close);
        const totalFees = entryFee + exitFee;
        const totalSlip = entrySlippage + exitSlippage;
        const netPnl = grossProceeds - exitFee - (positionQty * entryPrice + entryFee);
        trades.push({
          entryTime,
          exitTime: c.timestamp,
          side: "LONG",
          entryPrice: Number(entryPrice.toFixed(6)),
          exitPrice: Number(execPrice.toFixed(6)),
          quantity: Number(positionQty.toFixed(6)),
          grossPnl: Number(grossPnl.toFixed(2)),
          fees: Number(totalFees.toFixed(2)),
          slippageCost: Number(totalSlip.toFixed(2)),
          netPnl: Number(netPnl.toFixed(2)),
          returnPct: Number(((netPnl / Math.max(1e-9, positionQty * entryPrice)) * 100).toFixed(2)),
          barsHeld: Math.max(1, i - entryBarIndex),
          segment,
        });
        positionQty = 0;
        entryPrice = 0;
        entryFee = 0;
        entrySlippage = 0;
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

    const result: BacktestResult = {
      id: `bt_${crypto.randomUUID().slice(0, 8)}`,
      symbol: config.symbol,
      timeframe: config.timeframe,
      strategyId: config.strategyId,
      strategyName: def.name,
      params: resolvedParams,
      provenance: config.provenance,
      source: config.source,
      periodStart: candles[0].timestamp,
      periodEnd: candles[candles.length - 1].timestamp,
      barCount: candles.length,
      splitIndex,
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
      equityCurve,
      trades,
      assumptions: [
        `Long-only spot simulation; no leverage, margin, or borrowing cost modeled.`,
        `Commission ${config.feeBps} bps/side, half-spread ${config.spreadBps / 2} bps/side, slippage ${config.slippageBps} bps/side.`,
        `Fills executed at signal-bar close adjusted for spread and slippage.`,
        `Open positions force-closed on the final bar for realized P&L reporting.`,
      ],
      limitations: [
        "Historical backtests do not guarantee future performance.",
        config.provenance === "SIMULATED"
          ? "Dataset is mathematically SIMULATED; use for engine/logic verification only."
          : `Data provenance is ${config.provenance}; intraday liquidity and order-book depth are not modeled.`,
        "No survivorship-bias correction or multi-asset correlation limits applied in single-asset runs.",
        "Trades opened in-sample and closed out-of-sample are attributed to the segment in which they close.",
      ],
      executedAt: Date.now(),
    };

    this.runsCompleted += 1;
    this.history.unshift(result);
    if (this.history.length > 25) this.history.length = 25;
    this.onStateChange?.();
    this.recordSuccess(performance.now() - started);
    return result;
  }

  protected getMetrics() {
    return {
      runsCompleted: this.runsCompleted,
      savedReports: this.history.length,
    };
  }
}
