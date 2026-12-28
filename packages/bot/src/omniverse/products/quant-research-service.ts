import type { OmniverseRegistry } from "../registry.js";
import {
  compareStrategies,
  evaluateRobustness,
  runWalkForwardValidation,
} from "../omni-research.js";
import type {
  BacktestConfig,
  BacktestExecutionTiming,
  StrategyId,
  Timeframe,
} from "../types.js";
import {
  csvEscapeFormulaSafe,
  deriveProductStatus,
  getProductDefinition,
  paginateSlice,
  type ProductHealthReport,
} from "./product-registry.js";

const INDICATOR_CATALOG = [
  {
    id: "SMA",
    name: "Simple Moving Average (20 / 50)",
    category: "TREND",
    description: "Unweighted arithmetic mean of closing prices over the trailing window.",
    causal: true,
    caveats: "Lags sharp price reversals.",
  },
  {
    id: "EMA",
    name: "Exponential Moving Average (12 / 26)",
    category: "TREND",
    description: "Exponentially weighted moving average placing higher weight on recent closes.",
    causal: true,
    caveats: "Can produce whipsaws in sideways markets.",
  },
  {
    id: "RSI_14",
    name: "Relative Strength Index (14)",
    category: "MOMENTUM",
    description: "Wilder-smoothed momentum oscillator bounded [0, 100]; flat constant series resolves to neutral 50.",
    causal: true,
    caveats: "Can remain overbought or oversold for extended trends.",
  },
  {
    id: "MACD",
    name: "Moving Average Convergence Divergence",
    category: "MOMENTUM",
    description: "Difference between EMA(12) and EMA(26) with a 9-bar signal line and histogram.",
    causal: true,
    caveats: "Derived from lagging moving averages.",
  },
  {
    id: "BOLLINGER_20_2",
    name: "Bollinger Bands (20, 2σ)",
    category: "VOLATILITY",
    description: "SMA(20) middle band with upper/lower envelopes at ±2 sample standard deviations and bandwidth.",
    causal: true,
    caveats: "Band touch alone is not a guaranteed reversal signal.",
  },
  {
    id: "ATR_14",
    name: "Average True Range (14)",
    category: "VOLATILITY",
    description: "Smoothed volatility range across high-low and prior-close gaps; used in causal ATR trailing stops.",
    causal: true,
    caveats: "Measures magnitude, not direction.",
  },
  {
    id: "MOMENTUM_10",
    name: "Price Momentum (10-bar)",
    category: "MOMENTUM",
    description: "Percentage change between the current close and the close 10 bars earlier.",
    causal: true,
    caveats: "Sensitive to single-bar outlier spikes.",
  },
  {
    id: "Z_SCORE_20",
    name: "Rolling Z-Score (20-bar)",
    category: "MEAN_REVERSION",
    description: "Distance of current close from its 20-bar mean in standard-deviation units.",
    causal: true,
    caveats: "Assumes local stationarity which breaks during structural regime shifts.",
  },
];

const RESEARCH_DISCLAIMER =
  "RESEARCH ONLY — NO_AUTO_SELECTION enforced. Results reflect historical or mathematically simulated data and do not guarantee future returns or authorize live trading.";

/**
 * Quantitative Research Product (P2).
 * Structurally read-only: holds NO reference to OMNI EXECUTE and cannot place orders.
 */
export class QuantResearchProductService {
  readonly definition = getProductDefinition("QUANT_RESEARCH");

  constructor(private readonly registry: OmniverseRegistry) {}

  listStrategyCatalog(options: { page?: unknown; pageSize?: unknown; category?: string }) {
    let strategies = this.registry.quant.listStrategies();
    if (options.category && options.category.trim()) {
      const cat = options.category.trim().toUpperCase();
      strategies = strategies.filter((s) => s.category === cat);
    }
    const paged = paginateSlice(strategies, options.page, options.pageSize, 20, 50);
    return {
      product: { id: this.definition.id, code: this.definition.code, version: this.definition.version },
      selectionPolicy: "NO_AUTO_SELECTION",
      canExecuteOrders: false,
      strategies: paged.items,
      pagination: paged.pagination,
      disclaimer: RESEARCH_DISCLAIMER,
      generatedAt: Date.now(),
    };
  }

  getIndicatorCatalog() {
    return {
      product: { id: this.definition.id, code: this.definition.code, version: this.definition.version },
      indicators: INDICATOR_CATALOG,
      count: INDICATOR_CATALOG.length,
      allCausal: true,
      disclaimer: RESEARCH_DISCLAIMER,
    };
  }

  async runBacktestReport(input: {
    symbol: string;
    timeframe: Timeframe;
    strategyId: StrategyId;
    mode: "auto" | "live" | "simulated";
    limit: number;
    params: Record<string, number>;
    initialCapital: number;
    positionSizePct: number;
    feeBps: number;
    slippageBps: number;
    spreadBps: number;
    outOfSamplePct: number;
    executionTiming: BacktestExecutionTiming;
    stopLossPct?: number;
    takeProfitPct?: number;
  }) {
    const series = await this.registry.data.getMarketSeries({
      symbol: input.symbol.trim().toUpperCase(),
      timeframe: input.timeframe,
      limit: input.limit,
      mode: input.mode,
    });
    if (series.candles.length < 30) {
      return {
        ok: false as const,
        provenance: series.provenance,
        error: "Insufficient validated candles for backtest report (minimum 30 required).",
      };
    }

    const cfg: BacktestConfig = {
      symbol: series.symbol,
      timeframe: input.timeframe,
      strategyId: input.strategyId,
      params: input.params,
      initialCapital: input.initialCapital,
      positionSizePct: input.positionSizePct,
      feeBps: input.feeBps,
      slippageBps: input.slippageBps,
      spreadBps: input.spreadBps,
      outOfSamplePct: input.outOfSamplePct,
      executionTiming: input.executionTiming,
      stopLossPct: input.stopLossPct,
      takeProfitPct: input.takeProfitPct,
      candles: series.candles,
      provenance: series.provenance,
      source: series.source,
    };

    const result = this.registry.backtest.simulate(cfg);
    return {
      ok: true as const,
      product: { id: this.definition.id, code: this.definition.code, version: this.definition.version },
      selectionPolicy: "NO_AUTO_SELECTION",
      canExecuteOrders: false,
      uncertaintyWarnings: [
        ...(result.sampleAdequacy === "INSUFFICIENT_EVIDENCE"
          ? ["Sample size is too small for statistical confidence; treat metrics as exploratory only."]
          : []),
        ...(result.crossSplitTrades > 0
          ? [`${result.crossSplitTrades} trade(s) spanned the in-sample / out-of-sample split boundary.`]
          : []),
        ...(result.provenance === "SIMULATED"
          ? ["Backtest ran on synthetic SIMULATED candles; results do not reflect real market liquidity."]
          : []),
      ],
      disclaimer: RESEARCH_DISCLAIMER,
      report: result,
    };
  }

  async runSplitComparison(input: {
    symbol: string;
    timeframe: Timeframe;
    mode: "auto" | "live" | "simulated";
    limit: number;
    strategyIds?: StrategyId[];
    initialCapital: number;
    positionSizePct: number;
    feeBps: number;
    slippageBps: number;
    spreadBps: number;
    executionTiming: BacktestExecutionTiming;
    stopLossPct?: number;
    takeProfitPct?: number;
    trainPct: number;
    validationPct: number;
  }) {
    const series = await this.registry.data.getMarketSeries({
      symbol: input.symbol.trim().toUpperCase(),
      timeframe: input.timeframe,
      limit: input.limit,
      mode: input.mode,
    });
    if (series.candles.length < 30) {
      return {
        ok: false as const,
        provenance: series.provenance,
        error: "Insufficient validated candles for chronological split comparison (minimum 30 required).",
      };
    }

    const report = compareStrategies(this.registry.quant, this.registry.backtest, {
      symbol: series.symbol,
      timeframe: input.timeframe,
      candles: series.candles,
      provenance: series.provenance,
      source: series.source,
      strategyIds: input.strategyIds,
      initialCapital: input.initialCapital,
      positionSizePct: input.positionSizePct,
      feeBps: input.feeBps,
      slippageBps: input.slippageBps,
      spreadBps: input.spreadBps,
      executionTiming: input.executionTiming,
      stopLossPct: input.stopLossPct,
      takeProfitPct: input.takeProfitPct,
      trainPct: input.trainPct,
      validationPct: input.validationPct,
    });

    return {
      ok: true as const,
      product: { id: this.definition.id, code: this.definition.code, version: this.definition.version },
      canExecuteOrders: false,
      report,
    };
  }

  async runWalkForward(input: {
    symbol: string;
    timeframe: Timeframe;
    mode: "auto" | "live" | "simulated";
    limit: number;
    strategyId: StrategyId;
    params: Record<string, number>;
    foldCount: number;
    executionTiming: BacktestExecutionTiming;
  }) {
    const series = await this.registry.data.getMarketSeries({
      symbol: input.symbol.trim().toUpperCase(),
      timeframe: input.timeframe,
      limit: input.limit,
      mode: input.mode,
    });
    if (series.candles.length < 30) {
      return {
        ok: false as const,
        provenance: series.provenance,
        error: "Insufficient validated candles for walk-forward validation (minimum 30 required).",
      };
    }

    const report = runWalkForwardValidation(this.registry.quant, this.registry.backtest, {
      symbol: series.symbol,
      timeframe: input.timeframe,
      candles: series.candles,
      provenance: series.provenance,
      source: series.source,
      strategyId: input.strategyId,
      params: input.params,
      foldCount: input.foldCount,
      executionTiming: input.executionTiming,
    });

    return {
      ok: true as const,
      product: { id: this.definition.id, code: this.definition.code, version: this.definition.version },
      selectionPolicy: "NO_AUTO_SELECTION",
      canExecuteOrders: false,
      disclaimer: RESEARCH_DISCLAIMER,
      report,
    };
  }

  async runRobustness(input: {
    symbol: string;
    timeframe: Timeframe;
    mode: "auto" | "live" | "simulated";
    limit: number;
    strategyId: StrategyId;
    params: Record<string, number>;
    executionTiming: BacktestExecutionTiming;
  }) {
    const series = await this.registry.data.getMarketSeries({
      symbol: input.symbol.trim().toUpperCase(),
      timeframe: input.timeframe,
      limit: input.limit,
      mode: input.mode,
    });
    if (series.candles.length < 30) {
      return {
        ok: false as const,
        provenance: series.provenance,
        error: "Insufficient validated candles for robustness analysis (minimum 30 required).",
      };
    }

    const report = evaluateRobustness(this.registry.quant, this.registry.backtest, {
      symbol: series.symbol,
      timeframe: input.timeframe,
      candles: series.candles,
      provenance: series.provenance,
      source: series.source,
      strategyId: input.strategyId,
      params: input.params,
      executionTiming: input.executionTiming,
    });

    return {
      ok: true as const,
      product: { id: this.definition.id, code: this.definition.code, version: this.definition.version },
      selectionPolicy: "NO_AUTO_SELECTION",
      canExecuteOrders: false,
      disclaimer: RESEARCH_DISCLAIMER,
      report,
    };
  }

  exportComparisonCsv(report: Awaited<ReturnType<QuantResearchProductService["runSplitComparison"]>>): string {
    if (!report.ok) return "";
    const header = [
      "StrategyID",
      "StrategyVersion",
      "Category",
      "ValidationStatus",
      "Provenance",
      "TotalReturnPct",
      "MaxDrawdownPct",
      "SharpeRatio",
      "TradeCount",
      "TotalFees",
      "TotalSlippageCost",
      "SelectionPolicy",
    ].join(",");
    const rows = report.report.strategies.map((s) =>
      [
        s.strategyId,
        s.strategyVersion,
        s.category,
        s.validationStatus,
        s.provenance,
        s.fullPeriodMetrics.totalReturnPct,
        s.fullPeriodMetrics.maxDrawdownPct,
        s.fullPeriodMetrics.sharpeRatio ?? "",
        s.fullPeriodMetrics.tradeCount,
        s.fullPeriodMetrics.totalFees,
        s.fullPeriodMetrics.totalSlippageCost,
        report.report.selectionPolicy,
      ]
        .map(csvEscapeFormulaSafe)
        .join(","),
    );
    return [header, ...rows].join("\n");
  }

  health(): ProductHealthReport {
    return deriveProductStatus(this.definition, this.registry.getAllSnapshots());
  }
}
