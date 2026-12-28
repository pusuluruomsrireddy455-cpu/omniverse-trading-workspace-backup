import crypto from "node:crypto";
import type { OmniverseRegistry } from "./registry.js";
import type { OmniBacktestEngine } from "./omni-backtest.js";
import type { OmniQuantEngine } from "./omni-quant.js";
import type {
  BacktestExecutionTiming,
  Candle,
  CostSensitivityRow,
  DataProvenance,
  MarketRegime,
  ParamSensitivityRow,
  RegimePerformanceRow,
  RobustnessReport,
  SplitSegmentSummary,
  StrategyComparisonEntry,
  StrategyComparisonReport,
  StrategyId,
  Timeframe,
  ValidationStatus,
  WalkForwardFoldResult,
  WalkForwardReport,
} from "./types.js";

export interface ResearchBaseOptions {
  symbol: string;
  timeframe: Timeframe;
  candles: Candle[];
  provenance: DataProvenance;
  source: string;
  initialCapital?: number;
  positionSizePct?: number;
  feeBps?: number;
  slippageBps?: number;
  spreadBps?: number;
  executionTiming?: BacktestExecutionTiming;
  stopLossPct?: number;
  takeProfitPct?: number;
}

/**
 * Chronological 3-way split (TRAIN / VALIDATION / TEST). Never shuffles.
 * Ensures zero overlap between segments and preserves chronological order.
 */
export function computeChronologicalSplits(
  totalBars: number,
  trainPct = 60,
  validationPct = 20,
): {
  train: { start: number; end: number };
  validation: { start: number; end: number };
  test: { start: number; end: number };
  testPct: number;
} {
  const safeTrainPct = Math.min(80, Math.max(40, trainPct));
  const safeValPct = Math.min(90 - safeTrainPct, Math.max(10, validationPct));
  const trainEnd = Math.floor((totalBars * safeTrainPct) / 100);
  const valEnd = Math.floor((totalBars * (safeTrainPct + safeValPct)) / 100);
  return {
    train: { start: 0, end: trainEnd },
    validation: { start: trainEnd, end: valEnd },
    test: { start: valEnd, end: totalBars },
    testPct: 100 - safeTrainPct - safeValPct,
  };
}

function classifyBarRegime(closes: number[], idx: number): MarketRegime {
  if (idx < 25) return "INSUFFICIENT_DATA";
  const window = closes.slice(idx - 25, idx + 1);
  const start = window[0];
  const end = window[window.length - 1];
  const trendPct = start > 0 ? (end - start) / start : 0;

  let sumSq = 0;
  for (let i = 1; i < window.length; i += 1) {
    const r = window[i - 1] > 0 ? (window[i] - window[i - 1]) / window[i - 1] : 0;
    sumSq += r * r;
  }
  const vol = Math.sqrt(sumSq / (window.length - 1));

  if (vol > 0.025) return "HIGH_VOLATILITY";
  if (trendPct > 0.03) return "TRENDING_UP";
  if (trendPct < -0.03) return "TRENDING_DOWN";
  if (vol < 0.006) return "LOW_VOLATILITY";
  return "RANGING";
}

function computeRegimeBreakdown(
  quant: OmniQuantEngine,
  strategyId: StrategyId,
  candles: Candle[],
  params: Record<string, number>,
): RegimePerformanceRow[] {
  const closes = candles.map((c) => c.close);
  const { signals } = quant.generateSignals(strategyId, candles, params);

  const buckets = new Map<MarketRegime, { bars: number; barRetSum: number; stratRetSum: number }>();
  let inPosition = false;

  for (let i = 1; i < candles.length; i += 1) {
    const regime = classifyBarRegime(closes, i - 1);
    const barRet = closes[i - 1] > 0 ? ((closes[i] - closes[i - 1]) / closes[i - 1]) * 100 : 0;
    const stratRet = inPosition ? barRet : 0;

    const bucket = buckets.get(regime) ?? { bars: 0, barRetSum: 0, stratRetSum: 0 };
    bucket.bars += 1;
    bucket.barRetSum += barRet;
    bucket.stratRetSum += stratRet;
    buckets.set(regime, bucket);

    if (signals[i] === "BUY") inPosition = true;
    else if (signals[i] === "SELL") inPosition = false;
  }

  const totalBars = Math.max(1, candles.length - 1);
  return Array.from(buckets.entries())
    .map(([regime, stats]) => ({
      regime,
      bars: stats.bars,
      sharePct: Number(((stats.bars / totalBars) * 100).toFixed(1)),
      meanBarReturnPct: Number((stats.barRetSum / stats.bars).toFixed(4)),
      strategyMeanReturnPct: Number((stats.stratRetSum / stats.bars).toFixed(4)),
    }))
    .sort((a, b) => b.bars - a.bars);
}

/**
 * Evaluate overfitting risks, cost sensitivity, parameter stability, and regime performance.
 * Never auto-promotes or claims profitability or live readiness.
 */
export function evaluateRobustness(
  quant: OmniQuantEngine,
  backtest: OmniBacktestEngine,
  options: ResearchBaseOptions & {
    strategyId: StrategyId;
    params?: Record<string, number>;
    outOfSamplePct?: number;
  },
): RobustnessReport {
  const def = quant.getStrategy(options.strategyId);
  if (!def) {
    throw new Error(`Unknown strategy: ${options.strategyId}`);
  }

  const baseFee = options.feeBps ?? 6;
  const baseSlip = options.slippageBps ?? 3;
  const baseSpread = options.spreadBps ?? 4;
  const baseCfg = {
    symbol: options.symbol,
    timeframe: options.timeframe,
    strategyId: options.strategyId,
    params: options.params ?? {},
    initialCapital: options.initialCapital ?? 100_000,
    positionSizePct: options.positionSizePct ?? 50,
    feeBps: baseFee,
    slippageBps: baseSlip,
    spreadBps: baseSpread,
    outOfSamplePct: options.outOfSamplePct ?? 25,
    executionTiming: options.executionTiming ?? "NEXT_OPEN",
    stopLossPct: options.stopLossPct,
    takeProfitPct: options.takeProfitPct,
    candles: options.candles,
    provenance: options.provenance,
    source: options.source,
  };

  const baseline = backtest.simulate(baseCfg);
  const overfitFlags: string[] = [];
  const limitations: string[] = [
    "Robustness diagnostics are retrospective stress checks on a single symbol series.",
    "Passing diagnostic checks does NOT imply future profitability or live-trading readiness.",
  ];

  // 1. Transaction-cost sensitivity sweep (0x, 1x, 2x, 3x)
  const costMultipliers = [0, 1, 2, 3];
  const costSensitivity: CostSensitivityRow[] = costMultipliers.map((mult) => {
    const run = backtest.simulate({
      ...baseCfg,
      feeBps: baseFee * mult,
      slippageBps: baseSlip * mult,
      spreadBps: baseSpread * mult,
    });
    return {
      multiplier: mult,
      feeBps: baseFee * mult,
      slippageBps: baseSlip * mult,
      spreadBps: baseSpread * mult,
      totalReturnPct: run.metrics.totalReturnPct,
      netPnl: run.metrics.netPnl,
      tradeCount: run.metrics.tradeCount,
      totalFees: run.metrics.totalFees,
      totalSlippageCost: run.metrics.totalSlippageCost,
    };
  });

  // 2. Parameter perturbation sensitivity (-20%, +20% within safe parameter bounds)
  const paramSensitivity: ParamSensitivityRow[] = [];
  for (const spec of def.params) {
    const baseVal = baseline.params[spec.key] ?? spec.defaultValue;
    const isInt = Number.isInteger(spec.step);
    const candidates = [baseVal * 0.8, baseVal * 1.2]
      .map((v) => {
        const clamped = Math.min(spec.max, Math.max(spec.min, v));
        return isInt ? Math.round(clamped) : Number(clamped.toFixed(2));
      })
      .filter((v, idx, arr) => v !== baseVal && arr.indexOf(v) === idx);

    for (const val of candidates) {
      const perturbed = { ...baseline.params, [spec.key]: val };
      const run = backtest.simulate({ ...baseCfg, params: perturbed });
      paramSensitivity.push({
        paramKey: spec.key,
        value: val,
        totalReturnPct: run.metrics.totalReturnPct,
        maxDrawdownPct: run.metrics.maxDrawdownPct,
        sharpeRatio: run.metrics.sharpeRatio,
        tradeCount: run.metrics.tradeCount,
      });
    }
  }

  const allReturns = [baseline.metrics.totalReturnPct, ...paramSensitivity.map((r) => r.totalReturnPct)];
  const minRet = Math.min(...allReturns);
  const maxRet = Math.max(...allReturns);
  const paramReturnSpreadPct = Number((maxRet - minRet).toFixed(2));
  const paramSignFlips = minRet < 0 && maxRet > 0;

  // 3. Regime breakdown
  const regimeBreakdown = computeRegimeBreakdown(quant, options.strategyId, options.candles, baseline.params);

  // 4. Overfitting & fragility detection
  if (options.candles.length < 60 || baseline.metrics.tradeCount < 10) {
    overfitFlags.push(
      `INSUFFICIENT_OBSERVATIONS (${baseline.metrics.tradeCount} trade(s) across ${options.candles.length} bars)`,
    );
  }
  if (baseline.inSampleMetrics.totalReturnPct > 1 && baseline.outOfSampleMetrics.totalReturnPct < -1) {
    overfitFlags.push("OOS_COLLAPSE: Positive in-sample return turned negative out-of-sample.");
  }
  if (
    baseline.inSampleMetrics.sharpeRatio !== null &&
    baseline.outOfSampleMetrics.sharpeRatio !== null &&
    baseline.inSampleMetrics.sharpeRatio > 1.0 &&
    baseline.outOfSampleMetrics.sharpeRatio < 0
  ) {
    overfitFlags.push("SHARPE_DECAY: Positive in-sample Sharpe collapsed below zero out-of-sample.");
  }
  if (paramSignFlips && paramReturnSpreadPct > 5) {
    overfitFlags.push(`PARAM_FRAGILITY: +/-20% perturbation flipped return sign (spread ${paramReturnSpreadPct}%).`);
  }
  const zeroCost = costSensitivity[0];
  const doubleCost = costSensitivity[2];
  if (zeroCost && doubleCost && zeroCost.totalReturnPct > 0 && doubleCost.totalReturnPct <= 0) {
    overfitFlags.push("COST_SENSITIVE: Positive gross return disappears at 2x transaction costs.");
  }
  if (options.provenance === "SIMULATED") {
    limitations.push("Computed on mathematically SIMULATED candles; results are for framework validation only.");
  }

  let validationStatus: ValidationStatus = "RESEARCH_CANDIDATE";
  if (options.candles.length < 60 || baseline.metrics.tradeCount < 10) {
    validationStatus = "INSUFFICIENT_EVIDENCE";
  } else if (overfitFlags.some((f) => f.startsWith("OOS_COLLAPSE") || f.startsWith("SHARPE_DECAY"))) {
    validationStatus = "OVERFIT_FLAGGED";
  } else if (overfitFlags.length > 0) {
    validationStatus = "FRAGILE";
  }

  return {
    strategyId: options.strategyId,
    strategyVersion: def.version,
    baselineParams: baseline.params,
    baselineReturnPct: baseline.metrics.totalReturnPct,
    oosReturnPct: baseline.outOfSampleMetrics.totalReturnPct,
    overfitFlags,
    costSensitivity,
    paramSensitivity,
    paramReturnSpreadPct,
    paramSignFlips,
    regimeBreakdown,
    validationStatus,
    limitations,
  };
}

/**
 * Chronological rolling walk-forward validation (non-overlapping OOS test folds).
 */
export function runWalkForwardValidation(
  quant: OmniQuantEngine,
  backtest: OmniBacktestEngine,
  options: ResearchBaseOptions & {
    strategyId: StrategyId;
    params?: Record<string, number>;
    foldCount?: number;
  },
): WalkForwardReport {
  const def = quant.getStrategy(options.strategyId);
  if (!def) {
    throw new Error(`Unknown strategy: ${options.strategyId}`);
  }
  const n = options.candles.length;
  const desiredFolds = Math.min(6, Math.max(2, Math.round(options.foldCount ?? 3)));
  const minTrainBars = 40;
  const minTestBars = 30;
  const minTotal = minTrainBars + minTestBars * 2;

  if (n < minTotal) {
    return {
      strategyId: options.strategyId,
      strategyVersion: def.version,
      symbol: options.symbol,
      timeframe: options.timeframe,
      provenance: options.provenance,
      folds: [],
      aggregateTestReturnPct: null,
      meanFoldTestReturnPct: null,
      positiveFoldRatePct: null,
      status: "INSUFFICIENT_EVIDENCE",
      limitations: [
        `Walk-forward requires at least ${minTotal} candles (${n} provided) for non-overlapping train/test folds.`,
      ],
    };
  }

  const availableForTest = n - minTrainBars;
  const maxPossibleFolds = Math.max(2, Math.floor(availableForTest / minTestBars));
  const foldCount = Math.min(desiredFolds, maxPossibleFolds);
  const foldTestLen = Math.floor(availableForTest / foldCount);
  const folds: WalkForwardFoldResult[] = [];
  let compoundedEquity = 1.0;

  for (let f = 0; f < foldCount; f += 1) {
    const trainEnd = minTrainBars + f * foldTestLen;
    const testStart = trainEnd;
    const testEnd = f === foldCount - 1 ? n : Math.min(n, testStart + foldTestLen);
    if (testEnd - testStart < minTestBars) continue;

    const trainCandles = options.candles.slice(0, trainEnd);
    const testCandles = options.candles.slice(testStart, testEnd);

    const trainRun = backtest.simulate({
      symbol: options.symbol,
      timeframe: options.timeframe,
      strategyId: options.strategyId,
      params: options.params ?? {},
      initialCapital: options.initialCapital ?? 100_000,
      positionSizePct: options.positionSizePct ?? 50,
      feeBps: options.feeBps ?? 6,
      slippageBps: options.slippageBps ?? 3,
      spreadBps: options.spreadBps ?? 4,
      outOfSamplePct: 0,
      executionTiming: options.executionTiming ?? "NEXT_OPEN",
      stopLossPct: options.stopLossPct,
      takeProfitPct: options.takeProfitPct,
      candles: trainCandles,
      provenance: options.provenance,
      source: options.source,
    });

    // Test segment is strictly untouched and evaluated with fixed params (never tuned on test)
    const testRun = backtest.simulate({
      symbol: options.symbol,
      timeframe: options.timeframe,
      strategyId: options.strategyId,
      params: trainRun.params,
      initialCapital: options.initialCapital ?? 100_000,
      positionSizePct: options.positionSizePct ?? 50,
      feeBps: options.feeBps ?? 6,
      slippageBps: options.slippageBps ?? 3,
      spreadBps: options.spreadBps ?? 4,
      outOfSamplePct: 0,
      executionTiming: options.executionTiming ?? "NEXT_OPEN",
      stopLossPct: options.stopLossPct,
      takeProfitPct: options.takeProfitPct,
      candles: testCandles,
      provenance: options.provenance,
      source: options.source,
    });

    compoundedEquity *= 1 + testRun.metrics.totalReturnPct / 100;
    folds.push({
      foldIndex: f + 1,
      trainRange: {
        start: trainCandles[0].timestamp,
        end: trainCandles[trainCandles.length - 1].timestamp,
        bars: trainCandles.length,
      },
      testRange: {
        start: testCandles[0].timestamp,
        end: testCandles[testCandles.length - 1].timestamp,
        bars: testCandles.length,
      },
      trainReturnPct: trainRun.metrics.totalReturnPct,
      testReturnPct: testRun.metrics.totalReturnPct,
      testTradeCount: testRun.metrics.tradeCount,
      testMaxDrawdownPct: testRun.metrics.maxDrawdownPct,
      testSharpeRatio: testRun.metrics.sharpeRatio,
    });
  }

  const meanFold =
    folds.length > 0 ? folds.reduce((s, x) => s + x.testReturnPct, 0) / folds.length : null;
  const posRate =
    folds.length > 0 ? (folds.filter((x) => x.testReturnPct > 0).length / folds.length) * 100 : null;

  return {
    strategyId: options.strategyId,
    strategyVersion: def.version,
    symbol: options.symbol,
    timeframe: options.timeframe,
    provenance: options.provenance,
    folds,
    aggregateTestReturnPct: folds.length > 0 ? Number(((compoundedEquity - 1) * 100).toFixed(2)) : null,
    meanFoldTestReturnPct: meanFold !== null ? Number(meanFold.toFixed(2)) : null,
    positiveFoldRatePct: posRate !== null ? Number(posRate.toFixed(1)) : null,
    status: folds.length >= 2 ? "COMPLETED" : "INSUFFICIENT_EVIDENCE",
    limitations: [
      "Expanding-window walk-forward uses fixed strategy parameters across folds (no automated re-optimization).",
      "Each test fold starts flat in cash to prevent cross-fold position leakage; warmup bars limit early trades on short folds.",
      options.provenance === "SIMULATED"
        ? "SIMULATED data used — results validate engine mechanics only."
        : `Data provenance is ${options.provenance}.`,
    ],
  };
}

/**
 * Compare registered strategies on the EXACT same validated dataset, costs,
 * timing rule, and chronological TRAIN / VALIDATION / TEST splits.
 * Never auto-selects highest historical return and never triggers deployment.
 */
export function compareStrategies(
  quant: OmniQuantEngine,
  backtest: OmniBacktestEngine,
  options: ResearchBaseOptions & {
    strategyIds?: StrategyId[];
    trainPct?: number;
    validationPct?: number;
  },
): StrategyComparisonReport {
  const executionTiming: BacktestExecutionTiming = options.executionTiming ?? "NEXT_OPEN";
  const feeBps = options.feeBps ?? 6;
  const slippageBps = options.slippageBps ?? 3;
  const spreadBps = options.spreadBps ?? 4;
  const initialCapital = options.initialCapital ?? 100_000;
  const positionSizePct = options.positionSizePct ?? 50;

  const allDefs = quant.listStrategies();
  const targetDefs =
    options.strategyIds && options.strategyIds.length > 0
      ? allDefs.filter((d) => options.strategyIds!.includes(d.id))
      : allDefs;

  const splitBounds = computeChronologicalSplits(
    options.candles.length,
    options.trainPct ?? 60,
    options.validationPct ?? 20,
  );
  const trainCandles = options.candles.slice(splitBounds.train.start, splitBounds.train.end);
  const valCandles = options.candles.slice(splitBounds.validation.start, splitBounds.validation.end);
  const testCandles = options.candles.slice(splitBounds.test.start, splitBounds.test.end);

  const entries: StrategyComparisonEntry[] = targetDefs.map((def) => {
    const fullRun = backtest.simulate({
      symbol: options.symbol,
      timeframe: options.timeframe,
      strategyId: def.id,
      params: {},
      initialCapital,
      positionSizePct,
      feeBps,
      slippageBps,
      spreadBps,
      outOfSamplePct: splitBounds.testPct,
      executionTiming,
      stopLossPct: options.stopLossPct,
      takeProfitPct: options.takeProfitPct,
      candles: options.candles,
      provenance: options.provenance,
      source: options.source,
    });

    const evalSplit = (
      segment: SplitSegmentSummary["segment"],
      slice: Candle[],
    ): SplitSegmentSummary | null => {
      if (slice.length < 30) return null;
      const run = backtest.simulate({
        symbol: options.symbol,
        timeframe: options.timeframe,
        strategyId: def.id,
        params: fullRun.params,
        initialCapital,
        positionSizePct,
        feeBps,
        slippageBps,
        spreadBps,
        outOfSamplePct: 0,
        executionTiming,
        stopLossPct: options.stopLossPct,
        takeProfitPct: options.takeProfitPct,
        candles: slice,
        provenance: options.provenance,
        source: options.source,
      });
      return {
        segment,
        startTimestamp: slice[0].timestamp,
        endTimestamp: slice[slice.length - 1].timestamp,
        barCount: slice.length,
        metrics: run.metrics,
        sampleAdequacy: run.sampleAdequacy,
      };
    };

    const splits: SplitSegmentSummary[] = [];
    const sTrain = evalSplit("TRAIN", trainCandles);
    const sVal = evalSplit("VALIDATION", valCandles);
    const sTest = evalSplit("TEST", testCandles);
    if (sTrain) splits.push(sTrain);
    if (sVal) splits.push(sVal);
    if (sTest) splits.push(sTest);

    const robustness = evaluateRobustness(quant, backtest, {
      ...options,
      strategyId: def.id,
      params: fullRun.params,
      executionTiming,
      outOfSamplePct: splitBounds.testPct,
    });

    const entryLimitations = [...fullRun.limitations];
    if (splits.length < 3) {
      entryLimitations.push(
        "Dataset too short to form independent 30+ bar TRAIN, VALIDATION, and TEST splits.",
      );
    }

    const validationStatus: ValidationStatus =
      splits.length < 3 ? "INSUFFICIENT_EVIDENCE" : robustness.validationStatus;

    return {
      strategyId: def.id,
      strategyVersion: def.version,
      strategyName: def.name,
      category: def.category,
      params: fullRun.params,
      datasetRange: {
        start: options.candles[0].timestamp,
        end: options.candles[options.candles.length - 1].timestamp,
        barCount: options.candles.length,
      },
      provenance: options.provenance,
      splits,
      fullPeriodMetrics: fullRun.metrics,
      robustness,
      validationStatus,
      limitations: entryLimitations,
    };
  });

  return {
    id: `cmp_${crypto.randomUUID().slice(0, 8)}`,
    symbol: options.symbol,
    timeframe: options.timeframe,
    provenance: options.provenance,
    source: options.source,
    datasetRange: {
      start: options.candles[0].timestamp,
      end: options.candles[options.candles.length - 1].timestamp,
      barCount: options.candles.length,
    },
    costAssumptions: { feeBps, slippageBps, spreadBps, executionTiming },
    splitPolicy: {
      trainPct: options.trainPct ?? 60,
      validationPct: options.validationPct ?? 20,
      testPct: splitBounds.testPct,
    },
    strategies: entries,
    selectionPolicy:
      "NO_AUTO_SELECTION: Strategies are returned in registry order with risk and out-of-sample diagnostics. Highest historical return is never auto-selected or deployed.",
    disclaimer:
      "Research comparison only. PAPER_TRADING_ONLY enforced. Historical simulation does not establish future profitability.",
    generatedAt: Date.now(),
  };
}

/**
 * End-to-end traceable research pipeline (E1 -> E2 -> E3 -> E4 -> E5 -> E6 preview -> E8 snapshot).
 * Strictly read-only: never mutates live paper balances, orders, or risk state.
 */
export async function runResearchPipeline(
  registry: OmniverseRegistry,
  options: {
    symbol: string;
    timeframe: Timeframe;
    strategyId: StrategyId;
    limit?: number;
    mode?: "auto" | "live" | "simulated";
    executionTiming?: BacktestExecutionTiming;
  },
) {
  const traceId = `trc_${crypto.randomUUID().slice(0, 10)}`;
  const series = await registry.data.getMarketSeries({
    symbol: options.symbol,
    timeframe: options.timeframe,
    limit: options.limit ?? 200,
    mode: options.mode ?? "auto",
  });

  if (series.candles.length < 30) {
    return {
      ok: false,
      traceId,
      provenance: series.provenance,
      error: "Insufficient validated candles for end-to-end research pipeline (minimum 30 required).",
    };
  }

  const intelligence = registry.intelligence.analyze(
    series.symbol,
    series.timeframe,
    series.candles,
    series.provenance,
  );
  const signalBundle = registry.quant.generateSignalEvents(options.strategyId, series.candles, {});
  const forecast = registry.predict.forecast(
    series.symbol,
    series.timeframe,
    series.candles,
    series.provenance,
    12,
  );
  const backtestResult = registry.backtest.simulate({
    symbol: series.symbol,
    timeframe: series.timeframe,
    strategyId: options.strategyId,
    params: {},
    initialCapital: 100_000,
    positionSizePct: 50,
    feeBps: 6,
    slippageBps: 3,
    spreadBps: 4,
    outOfSamplePct: 25,
    executionTiming: options.executionTiming ?? "NEXT_OPEN",
    candles: series.candles,
    provenance: series.provenance,
    source: series.source,
  });

  const latestClose = series.candles[series.candles.length - 1].close;
  const lastSignal = signalBundle.events[signalBundle.events.length - 1] ?? null;
  const portfolioSnap = registry.execute.getSnapshot();
  const guardLimits = registry.guard.getLimits();
  const killSwitch = registry.guard.getKillSwitch();
  const sampleNotional = Math.min(guardLimits.maxOrderNotionalUsd, portfolioSnap.equityUsd * 0.1);
  const guardPreview = {
    readOnlyPreview: true,
    killSwitchEngaged: killSwitch.engaged,
    wouldAllowSampleOrder:
      !killSwitch.engaged &&
      guardLimits.allowedMarketClasses.includes(series.marketClass) &&
      sampleNotional > 0 &&
      latestClose > 0,
    maxOrderNotionalUsd: guardLimits.maxOrderNotionalUsd,
    marketClassAllowed: guardLimits.allowedMarketClasses.includes(series.marketClass),
  };

  const performanceSummary = {
    backtestNetPnl: backtestResult.metrics.netPnl,
    backtestSharpe: backtestResult.metrics.sharpeRatio,
    backtestMaxDrawdownPct: backtestResult.metrics.maxDrawdownPct,
    backtestSampleAdequacy: backtestResult.sampleAdequacy,
    livePaperEquityUsd: portfolioSnap.equityUsd,
  };

  return {
    ok: true,
    traceId,
    executionMode: "PAPER_RESEARCH_ONLY" as const,
    provenance: series.provenance,
    stages: {
      E1_data: {
        symbol: series.symbol,
        timeframe: series.timeframe,
        barCount: series.candles.length,
        source: series.source,
        qualityScore: series.quality.qualityScore,
      },
      E2_intelligence: {
        regime: intelligence.regime,
        trendStrength: intelligence.trendStrength,
        volatilityAnnualizedPct: intelligence.volatilityAnnualizedPct,
        evaluatedAt: intelligence.evaluatedAt,
      },
      E3_quant: {
        strategyId: options.strategyId,
        signalCount: signalBundle.events.length,
        latestSignal: lastSignal,
      },
      E4_predict: {
        model: forecast.model,
        horizonSteps: forecast.horizonSteps,
        slopePerBarPct: forecast.slopePerBarPct,
        directionalAccuracyPct: forecast.evaluation.directionalAccuracyPct,
      },
      E5_backtest: {
        id: backtestResult.id,
        configHash: backtestResult.configHash,
        strategyVersion: backtestResult.strategyVersion,
        executionTiming: backtestResult.executionTiming,
        metrics: backtestResult.metrics,
        outOfSampleMetrics: backtestResult.outOfSampleMetrics,
        sampleAdequacy: backtestResult.sampleAdequacy,
      },
      E6_guardPreview: guardPreview,
      E8_performance: performanceSummary,
    },
    generatedAt: Date.now(),
  };
}
