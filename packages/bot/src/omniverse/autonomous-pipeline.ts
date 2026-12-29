import crypto from "node:crypto";
import { formatInr } from "./currency.js";
import { getIndianMarketSession } from "./india-market.js";
import type { OmniverseRegistry } from "./registry.js";
import type { DataProvenance, EngineId, StrategyId, Timeframe } from "./types.js";

export type PipelineMode = "RUNNING" | "PAUSED" | "STOPPED";
export type PipelineStepStatus = "PASSED" | "WAITING" | "REJECTED" | "SKIPPED" | "FAILED";

export interface PipelineStepRecord {
  step: number;
  engineId: EngineId;
  code: string;
  label: string;
  status: PipelineStepStatus;
  plainSummary: string;
  durationMs: number;
  details?: Record<string, string | number | boolean | null>;
}

export interface PipelineDecisionRecord {
  id: string;
  timestamp: number;
  isoTime: string;
  istTime: string;
  symbol: string;
  strategyId: StrategyId;
  timeframe: Timeframe;
  dataMode: "auto" | "simulated";
  provenance: DataProvenance;
  finalOutcome: "PAPER_ORDER_EXECUTED" | "NO_SIGNAL_HOLD" | "REJECTED_SAFE" | "STOPPED_ENGINE_ERROR" | "ADVISORY_ONLY_PAUSED";
  plainExplanation: string;
  rejectionReason: string | null;
  orderId: string | null;
  executedPriceInr: number | null;
  quantity: number;
  steps: PipelineStepRecord[];
  paperTradingOnly: true;
}

export interface PersistedPipelineState {
  mode: PipelineMode;
  defaultSymbol: string;
  defaultStrategyId: StrategyId;
  defaultQuantity: number;
  defaultDataMode: "auto" | "simulated";
  decisions: PipelineDecisionRecord[];
  lastCycleAt: number | null;
}

const PLAIN_ENGINE_LABELS: Record<EngineId, { code: string; label: string }> = {
  OMNI_DATA: { code: "E1", label: "Collecting market information" },
  OMNI_INTELLIGENCE: { code: "E2", label: "Researching market conditions" },
  OMNI_QUANT: { code: "E3", label: "Evaluating trading strategies" },
  OMNI_PREDICT: { code: "E4", label: "Estimating possible market movements" },
  OMNI_BACKTEST: { code: "E5", label: "Testing strategies against historical data" },
  OMNI_GUARD: { code: "E6", label: "Protecting the paper portfolio" },
  OMNI_EXECUTE: { code: "E7", label: "Managing simulated trades" },
  OMNI_PERFORMANCE: { code: "E8", label: "Measuring results" },
};

const PERIOD_MS: Record<"daily" | "weekly" | "monthly", number> = {
  daily: 24 * 60 * 60 * 1000,
  weekly: 7 * 24 * 60 * 60 * 1000,
  monthly: 30 * 24 * 60 * 60 * 1000,
};

/**
 * Coordinates all 8 OMNIVERSE engines in strict sequential order:
 *   E1 DATA -> E2 INTELLIGENCE -> E3 QUANT -> E4 PREDICT -> E5 BACKTEST -> E6 GUARD -> E7 EXECUTE -> E8 PERFORMANCE
 *
 * Safety invariants:
 * - Defaults to PAUSED (owner must explicitly start paper trading).
 * - PAPER_TRADING_ONLY=true is permanently enforced.
 * - Any mandatory engine failure halts the cycle safely with a plain-English reason.
 * - No engine can bypass E6 OMNI GUARD.
 * - Zero fabricated activity, prices, or returns.
 */
export class AutonomousPipelineController {
  private mode: PipelineMode = "PAUSED";
  private defaultSymbol = "RELIANCE.NS";
  private defaultStrategyId: StrategyId = "EMA_CROSSOVER";
  private defaultQuantity = 1;
  private defaultDataMode: "auto" | "simulated" = "auto";
  private decisions: PipelineDecisionRecord[] = [];
  private lastCycleAt: number | null = null;

  constructor(private onStateChange?: () => void) {}

  exportState(): PersistedPipelineState {
    return {
      mode: this.mode,
      defaultSymbol: this.defaultSymbol,
      defaultStrategyId: this.defaultStrategyId,
      defaultQuantity: this.defaultQuantity,
      defaultDataMode: this.defaultDataMode,
      decisions: this.decisions.slice(0, 100),
      lastCycleAt: this.lastCycleAt,
    };
  }

  hydrate(saved?: Partial<PersistedPipelineState>) {
    if (!saved || typeof saved !== "object") return;
    if (saved.mode === "RUNNING" || saved.mode === "PAUSED" || saved.mode === "STOPPED") {
      this.mode = saved.mode;
    }
    if (typeof saved.defaultSymbol === "string" && saved.defaultSymbol.trim()) {
      this.defaultSymbol = saved.defaultSymbol.trim();
    }
    if (typeof saved.defaultStrategyId === "string" && saved.defaultStrategyId.trim()) {
      this.defaultStrategyId = saved.defaultStrategyId as StrategyId;
    }
    if (typeof saved.defaultQuantity === "number" && Number.isFinite(saved.defaultQuantity) && saved.defaultQuantity >= 1) {
      this.defaultQuantity = Math.min(100, Math.round(saved.defaultQuantity));
    }
    if (saved.defaultDataMode === "auto" || saved.defaultDataMode === "simulated") {
      this.defaultDataMode = saved.defaultDataMode;
    }
    if (Array.isArray(saved.decisions)) {
      this.decisions = saved.decisions.slice(0, 100);
    }
    if (typeof saved.lastCycleAt === "number" || saved.lastCycleAt === null) {
      this.lastCycleAt = saved.lastCycleAt;
    }
  }

  getStatus() {
    return {
      mode: this.mode,
      paperTradingOnly: true as const,
      liveTradingAllowed: false as const,
      defaultSymbol: this.defaultSymbol,
      defaultStrategyId: this.defaultStrategyId,
      defaultQuantity: this.defaultQuantity,
      defaultDataMode: this.defaultDataMode,
      lastCycleAt: this.lastCycleAt,
      totalDecisionsRecorded: this.decisions.length,
      latestDecision: this.decisions[0] ?? null,
    };
  }

  listDecisions(limit = 30): PipelineDecisionRecord[] {
    return this.decisions.slice(0, Math.min(100, Math.max(1, limit)));
  }

  setMode(
    action: "start" | "pause" | "resume" | "stop",
    registry: OmniverseRegistry,
  ): { ok: boolean; mode: PipelineMode; message: string; error?: string } {
    if (action === "start" || action === "resume") {
      if (registry.guard.getKillSwitch().engaged) {
        return {
          ok: false,
          mode: this.mode,
          message: "Cannot start paper trading while the Emergency Stop (Kill Switch) is active.",
          error: "KILL_SWITCH_ENGAGED",
        };
      }
      this.mode = "RUNNING";
      this.onStateChange?.();
      return {
        ok: true,
        mode: this.mode,
        message: "Paper trading is now ACTIVE (virtual INR only — zero real money). All orders still pass OMNI GUARD.",
      };
    }
    if (action === "pause") {
      this.mode = "PAUSED";
      this.onStateChange?.();
      return {
        ok: true,
        mode: this.mode,
        message: "Paper trading is PAUSED. Research and checks remain available, but no new simulated orders will run automatically.",
      };
    }
    // stop
    this.mode = "STOPPED";
    registry.automation.emergencyStop();
    this.onStateChange?.();
    return {
      ok: true,
      mode: this.mode,
      message: "All automated paper trading has been STOPPED. Existing holdings and history are preserved safely.",
    };
  }

  private pushDecision(record: PipelineDecisionRecord) {
    this.decisions.unshift(record);
    if (this.decisions.length > 100) this.decisions.length = 100;
    this.lastCycleAt = record.timestamp;
    this.onStateChange?.();
  }

  async runCycle(
    registry: OmniverseRegistry,
    options?: {
      symbol?: string;
      strategyId?: StrategyId;
      timeframe?: Timeframe;
      dataMode?: "auto" | "simulated";
      quantity?: number;
      executeIfApproved?: boolean;
      requirePositiveBacktest?: boolean;
    },
  ): Promise<PipelineDecisionRecord> {
    const startedAt = Date.now();
    const nse = getIndianMarketSession("NSE", startedAt);
    const istTime = `${nse.dateIst} ${nse.timeIst} IST`;
    const symbol = (options?.symbol || this.defaultSymbol).trim();
    const strategyId: StrategyId = options?.strategyId || this.defaultStrategyId;
    const timeframe: Timeframe = options?.timeframe || "1d";
    const dataMode: "auto" | "simulated" = options?.dataMode || this.defaultDataMode;
    const quantity = Math.max(1, Math.min(100, Math.round(options?.quantity ?? this.defaultQuantity)));
    const allowExecution = Boolean(options?.executeIfApproved ?? this.mode === "RUNNING");
    const requirePositiveBacktest = options?.requirePositiveBacktest ?? true;

    const steps: PipelineStepRecord[] = [];
    const makeRecord = (
      finalOutcome: PipelineDecisionRecord["finalOutcome"],
      provenance: DataProvenance,
      plainExplanation: string,
      rejectionReason: string | null,
      orderId: string | null = null,
      executedPriceInr: number | null = null,
    ): PipelineDecisionRecord => {
      const rec: PipelineDecisionRecord = {
        id: `cyc_${crypto.randomUUID().slice(0, 8)}`,
        timestamp: startedAt,
        isoTime: new Date(startedAt).toISOString(),
        istTime,
        symbol,
        strategyId,
        timeframe,
        dataMode,
        provenance,
        finalOutcome,
        plainExplanation,
        rejectionReason,
        orderId,
        executedPriceInr,
        quantity,
        steps,
        paperTradingOnly: true,
      };
      this.pushDecision(rec);
      return rec;
    };

    // Guard against hard PAPER_TRADING_ONLY check
    const paperEnv = process.env.PAPER_TRADING_ONLY?.trim().toLowerCase();
    if (paperEnv && paperEnv !== "true") {
      steps.push({
        step: 6,
        engineId: "OMNI_GUARD",
        ...PLAIN_ENGINE_LABELS.OMNI_GUARD,
        status: "FAILED",
        plainSummary: "Safety lock check failed because PAPER_TRADING_ONLY is not set to true.",
        durationMs: 0,
      });
      return makeRecord(
        "STOPPED_ENGINE_ERROR",
        "UNAVAILABLE",
        "Stopped safely: the system will only operate in virtual paper-trading mode.",
        "PAPER_TRADING_ONLY must be true.",
      );
    }

    // STEP 1 — E1 OMNI DATA
    const t1 = performance.now();
    let candles;
    let provenance: DataProvenance = "UNAVAILABLE";
    let providerLabel = "UNAVAILABLE";
    try {
      const series = await registry.data.getMarketSeries({
        symbol,
        timeframe,
        mode: dataMode,
        limit: 90,
      });
      candles = series.candles;
      provenance = series.provenance;
      providerLabel = series.source;
      if (!candles || candles.length < 30 || provenance === "UNAVAILABLE") {
        steps.push({
          step: 1,
          engineId: "OMNI_DATA",
          ...PLAIN_ENGINE_LABELS.OMNI_DATA,
          status: "FAILED",
          plainSummary: `Not enough reliable market history for ${symbol} (received ${candles?.length ?? 0} data points; need at least 30).`,
          durationMs: Number((performance.now() - t1).toFixed(2)),
          details: { provider: providerLabel, provenance, bars: candles?.length ?? 0 },
        });
        return makeRecord(
          "STOPPED_ENGINE_ERROR",
          "UNAVAILABLE",
          `OMNI DATA paused this check safely because reliable market data for ${symbol} is unavailable right now.`,
          `INSUFFICIENT_OR_UNAVAILABLE_DATA (${candles?.length ?? 0} bars)`,
        );
      }
      steps.push({
        step: 1,
        engineId: "OMNI_DATA",
        ...PLAIN_ENGINE_LABELS.OMNI_DATA,
        status: "PASSED",
        plainSummary: `Collected ${candles.length} ${timeframe} prices for ${symbol} from ${providerLabel} (status: ${provenance}).`,
        durationMs: Number((performance.now() - t1).toFixed(2)),
        details: { provider: providerLabel, provenance, bars: candles.length, lastClose: candles[candles.length - 1].close },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown market-data failure";
      steps.push({
        step: 1,
        engineId: "OMNI_DATA",
        ...PLAIN_ENGINE_LABELS.OMNI_DATA,
        status: "FAILED",
        plainSummary: `Could not collect market data for ${symbol}: ${msg}`,
        durationMs: Number((performance.now() - t1).toFixed(2)),
      });
      return makeRecord(
        "STOPPED_ENGINE_ERROR",
        "UNAVAILABLE",
        `Stopped safely at Step 1 (DATA) because market prices for ${symbol} could not be fetched.`,
        msg,
      );
    }

    // STEP 2 — E2 OMNI INTELLIGENCE
    const t2 = performance.now();
    const intel = registry.intelligence.analyze(symbol, timeframe, candles, provenance);
    steps.push({
      step: 2,
      engineId: "OMNI_INTELLIGENCE",
      ...PLAIN_ENGINE_LABELS.OMNI_INTELLIGENCE,
      status: "PASSED",
      plainSummary: `${symbol} looks like a "${intel.regime.replace(/_/g, " ")}" market right now. Note: based on historical price patterns only, not external news.`,
      durationMs: Number((performance.now() - t2).toFixed(2)),
      details: { regime: intel.regime, trendStrength: intel.trendStrength ?? null },
    });

    // STEP 3 — E3 OMNI QUANT
    const t3 = performance.now();
    const def = registry.quant.getStrategy(strategyId);
    const defaultParams: Record<string, number> = {};
    for (const p of def?.params ?? []) defaultParams[p.key] = p.defaultValue;
    const { signals } = registry.quant.generateSignals(strategyId, candles, defaultParams);
    const lastSignal = signals.length > 0 ? signals[signals.length - 1] : null;
    const actionableSide: "BUY" | "SELL" | null =
      lastSignal && (lastSignal.signal === "BUY" || lastSignal.signal === "SELL") ? lastSignal.signal : null;
    steps.push({
      step: 3,
      engineId: "OMNI_QUANT",
      ...PLAIN_ENGINE_LABELS.OMNI_QUANT,
      status: "PASSED",
      plainSummary: actionableSide
        ? `Strategy "${def?.name ?? strategyId}" suggested a possible ${actionableSide} signal for ${symbol}: ${lastSignal?.rationale ?? ""}`
        : `Strategy "${def?.name ?? strategyId}" found no clear BUY or SELL signal for ${symbol} today — waiting patiently.`,
      durationMs: Number((performance.now() - t3).toFixed(2)),
      details: { strategy: strategyId, signal: actionableSide ?? "HOLD" },
    });

    // STEP 4 — E4 OMNI PREDICT
    const t4 = performance.now();
    const fc = registry.predict.forecast(symbol, timeframe, candles, provenance, 12);
    const lastStep = Array.isArray(fc.points) && fc.points.length > 0 ? fc.points[fc.points.length - 1] : null;
    const dirPct =
      lastStep && fc.currentPrice > 0
        ? ((lastStep.mean - fc.currentPrice) / fc.currentPrice) * 100
        : 0;
    steps.push({
      step: 4,
      engineId: "OMNI_PREDICT",
      ...PLAIN_ENGINE_LABELS.OMNI_PREDICT,
      status: "PASSED",
      plainSummary: `Estimated possible drift is ${dirPct >= 0 ? "+" : ""}${dirPct.toFixed(2)}% over the next 12 bars with wide uncertainty. This is an estimate, never a certainty.`,
      durationMs: Number((performance.now() - t4).toFixed(2)),
      details: { currentPrice: fc.currentPrice, meanEnd: lastStep?.mean ?? null, driftPct: Number(dirPct.toFixed(2)) },
    });

    // STEP 5 — E5 OMNI BACKTEST
    const t5 = performance.now();
    const bt = registry.backtest.simulate({
      symbol,
      timeframe,
      strategyId,
      params: defaultParams,
      initialCapital: 1_000_000,
      positionSizePct: 20,
      feeBps: 10,
      slippageBps: 3,
      spreadBps: 2,
      outOfSamplePct: 25,
      candles,
      provenance,
      source: providerLabel,
    });
    const btCredible = bt.metrics.totalReturnPct >= 0 && bt.metrics.maxDrawdownPct <= 20;
    steps.push({
      step: 5,
      engineId: "OMNI_BACKTEST",
      ...PLAIN_ENGINE_LABELS.OMNI_BACKTEST,
      status: btCredible || !requirePositiveBacktest ? "PASSED" : "REJECTED",
      plainSummary: `Historical check (${bt.metrics.tradeCount} simulated trades after fees/slippage): return ${bt.metrics.totalReturnPct.toFixed(2)}%, worst drop -${bt.metrics.maxDrawdownPct.toFixed(2)}%. Past results never guarantee future profits.`,
      durationMs: Number((performance.now() - t5).toFixed(2)),
      details: {
        totalReturnPct: Number(bt.metrics.totalReturnPct.toFixed(2)),
        maxDrawdownPct: Number(bt.metrics.maxDrawdownPct.toFixed(2)),
        trades: bt.metrics.tradeCount,
        winRatePct: Number(bt.metrics.winRatePct.toFixed(2)),
      },
    });

    // If no signal, stop cleanly here (HOLD) after updating E8
    if (!actionableSide) {
      steps.push({
        step: 6,
        engineId: "OMNI_GUARD",
        ...PLAIN_ENGINE_LABELS.OMNI_GUARD,
        status: "SKIPPED",
        plainSummary: "No trade was proposed, so no risk action was needed. Your virtual capital remains protected.",
        durationMs: 0,
      });
      steps.push({
        step: 7,
        engineId: "OMNI_EXECUTE",
        ...PLAIN_ENGINE_LABELS.OMNI_EXECUTE,
        status: "SKIPPED",
        plainSummary: "No simulated trade executed because the strategy chose to wait.",
        durationMs: 0,
      });
      steps.push({
        step: 8,
        engineId: "OMNI_PERFORMANCE",
        ...PLAIN_ENGINE_LABELS.OMNI_PERFORMANCE,
        status: "PASSED",
        plainSummary: "Recorded this research check so you can review it in your Daily Report.",
        durationMs: 0,
      });
      return makeRecord(
        "NO_SIGNAL_HOLD",
        provenance,
        `All engines checked ${symbol}, and there was no strong BUY or SELL opportunity right now. Doing nothing protects your virtual money.`,
        null,
      );
    }

    if (requirePositiveBacktest && !btCredible) {
      steps.push({
        step: 6,
        engineId: "OMNI_GUARD",
        ...PLAIN_ENGINE_LABELS.OMNI_GUARD,
        status: "SKIPPED",
        plainSummary: "Blocked before trading because historical evidence did not meet safety threshold.",
        durationMs: 0,
      });
      steps.push({
        step: 7,
        engineId: "OMNI_EXECUTE",
        ...PLAIN_ENGINE_LABELS.OMNI_EXECUTE,
        status: "SKIPPED",
        plainSummary: "No simulated trade executed.",
        durationMs: 0,
      });
      steps.push({
        step: 8,
        engineId: "OMNI_PERFORMANCE",
        ...PLAIN_ENGINE_LABELS.OMNI_PERFORMANCE,
        status: "PASSED",
        plainSummary: "Logged why this opportunity was safely skipped.",
        durationMs: 0,
      });
      return makeRecord(
        "REJECTED_SAFE",
        provenance,
        `Skipped ${actionableSide} on ${symbol} because historical test results (${bt.metrics.totalReturnPct.toFixed(2)}% return, -${bt.metrics.maxDrawdownPct.toFixed(2)}% drop) were not strong enough.`,
        `BACKTEST_THRESHOLD_NOT_MET (return ${bt.metrics.totalReturnPct.toFixed(2)}%, dd ${bt.metrics.maxDrawdownPct.toFixed(2)}%)`,
      );
    }

    // STEP 6 — E6 OMNI GUARD (mandatory fail-closed risk check)
    const t6 = performance.now();
    const ks = registry.guard.getKillSwitch();
    if (ks.engaged) {
      steps.push({
        step: 6,
        engineId: "OMNI_GUARD",
        ...PLAIN_ENGINE_LABELS.OMNI_GUARD,
        status: "REJECTED",
        plainSummary: `Emergency Stop is ON (${ks.reason ?? "halted by owner"}). Blocked simulated ${actionableSide} on ${symbol}.`,
        durationMs: Number((performance.now() - t6).toFixed(2)),
      });
      steps.push({
        step: 7,
        engineId: "OMNI_EXECUTE",
        ...PLAIN_ENGINE_LABELS.OMNI_EXECUTE,
        status: "SKIPPED",
        plainSummary: "Blocked by OMNI GUARD.",
        durationMs: 0,
      });
      steps.push({
        step: 8,
        engineId: "OMNI_PERFORMANCE",
        ...PLAIN_ENGINE_LABELS.OMNI_PERFORMANCE,
        status: "PASSED",
        plainSummary: "Logged risk block.",
        durationMs: 0,
      });
      return makeRecord(
        "REJECTED_SAFE",
        provenance,
        `OMNI GUARD blocked ${actionableSide} on ${symbol} because the Emergency Stop is engaged.`,
        "KILL_SWITCH_ENGAGED",
      );
    }

    const inPf = registry.indiaPaper.getSnapshot("india-paper");
    if (actionableSide === "SELL" && !(inPf?.positions.some((p) => p.symbol === symbol && p.quantity >= quantity))) {
      steps.push({
        step: 6,
        engineId: "OMNI_GUARD",
        ...PLAIN_ENGINE_LABELS.OMNI_GUARD,
        status: "REJECTED",
        plainSummary: `You do not currently hold ${quantity} share(s) of ${symbol} to sell in your paper portfolio.`,
        durationMs: Number((performance.now() - t6).toFixed(2)),
      });
      steps.push({
        step: 7,
        engineId: "OMNI_EXECUTE",
        ...PLAIN_ENGINE_LABELS.OMNI_EXECUTE,
        status: "SKIPPED",
        plainSummary: "No short-selling executed.",
        durationMs: 0,
      });
      steps.push({
        step: 8,
        engineId: "OMNI_PERFORMANCE",
        ...PLAIN_ENGINE_LABELS.OMNI_PERFORMANCE,
        status: "PASSED",
        plainSummary: "Recorded skipped SELL.",
        durationMs: 0,
      });
      return makeRecord(
        "REJECTED_SAFE",
        provenance,
        `OMNI GUARD skipped selling ${symbol} because you do not own those virtual shares yet.`,
        "INSUFFICIENT_HOLDINGS_TO_SELL",
      );
    }

    steps.push({
      step: 6,
      engineId: "OMNI_GUARD",
      ...PLAIN_ENGINE_LABELS.OMNI_GUARD,
      status: "PASSED",
      plainSummary: `Preliminary risk safety checks passed for virtual ${actionableSide} ${quantity} ${symbol}. Final order validation still runs inside OMNI GUARD at execution.`,
      durationMs: Number((performance.now() - t6).toFixed(2)),
    });

    // STEP 7 — E7 OMNI EXECUTE (only if RUNNING or explicitly requested)
    if (!allowExecution) {
      steps.push({
        step: 7,
        engineId: "OMNI_EXECUTE",
        ...PLAIN_ENGINE_LABELS.OMNI_EXECUTE,
        status: "WAITING",
        plainSummary: `Paper trading is currently ${this.mode}. Found a virtual ${actionableSide} candidate on ${symbol}, but did not place any order until you click "Start Paper Trading".`,
        durationMs: 0,
      });
      steps.push({
        step: 8,
        engineId: "OMNI_PERFORMANCE",
        ...PLAIN_ENGINE_LABELS.OMNI_PERFORMANCE,
        status: "PASSED",
        plainSummary: "Recorded advisory candidate in Today's Activity.",
        durationMs: 0,
      });
      return makeRecord(
        "ADVISORY_ONLY_PAUSED",
        provenance,
        `Found a virtual ${actionableSide} candidate for ${symbol}, but paper trading is ${this.mode} so no simulated order was placed.`,
        null,
      );
    }

    if (registry.tradingMode?.isNewOrdersPaused()) {
      return makeRecord(
        "ADVISORY_ONLY_PAUSED",
        provenance,
        `Found a virtual ${actionableSide} candidate for ${symbol}, but new order placement is paused (position monitoring remains active).`,
        null,
      );
    }

    const t7 = performance.now();
    const orderRes = await registry.indiaPaper.submitOrder({
      portfolioId: "india-paper",
      symbol,
      side: actionableSide,
      type: "MARKET",
      quantity,
      productType: "CNC",
      dataMode,
      strategyId,
    });
    if (!orderRes.ok || !orderRes.order) {
      steps.push({
        step: 7,
        engineId: "OMNI_EXECUTE",
        ...PLAIN_ENGINE_LABELS.OMNI_EXECUTE,
        status: "REJECTED",
        plainSummary: `Simulated order rejected safely: ${orderRes.error ?? orderRes.code ?? "Rejected"}.`,
        durationMs: Number((performance.now() - t7).toFixed(2)),
      });
      steps.push({
        step: 8,
        engineId: "OMNI_PERFORMANCE",
        ...PLAIN_ENGINE_LABELS.OMNI_PERFORMANCE,
        status: "PASSED",
        plainSummary: "Logged rejected order reason.",
        durationMs: 0,
      });
      return makeRecord(
        "REJECTED_SAFE",
        provenance,
        `The simulated ${actionableSide} order on ${symbol} was stopped safely: ${orderRes.error ?? orderRes.code ?? "guard rejection"}.`,
        orderRes.code ?? orderRes.error ?? "ORDER_REJECTED",
      );
    }

    const avgPx = orderRes.order.avgFilledPrice ?? orderRes.order.referencePrice;
    steps.push({
      step: 7,
      engineId: "OMNI_EXECUTE",
      ...PLAIN_ENGINE_LABELS.OMNI_EXECUTE,
      status: "PASSED",
      plainSummary: `Simulated ${actionableSide} ${quantity} ${symbol} filled at ${formatInr(avgPx)} (virtual money only, status: ${orderRes.order.priceProvenance}).`,
      durationMs: Number((performance.now() - t7).toFixed(2)),
      details: { orderId: orderRes.order.id, status: orderRes.order.status, priceInr: avgPx },
    });

    // STEP 8 — E8 OMNI PERFORMANCE
    const t8 = performance.now();
    const afterPf = registry.indiaPaper.getSnapshot("india-paper");
    steps.push({
      step: 8,
      engineId: "OMNI_PERFORMANCE",
      ...PLAIN_ENGINE_LABELS.OMNI_PERFORMANCE,
      status: "PASSED",
      plainSummary: afterPf
        ? `Updated your virtual portfolio value to ${formatInr(afterPf.equityInr)} (${afterPf.reconciliation.reconciled ? "balanced ₹0.00 diff" : "check reconciliation"}).`
        : "Recorded simulated trade.",
      durationMs: Number((performance.now() - t8).toFixed(2)),
    });

    return makeRecord(
      "PAPER_ORDER_EXECUTED",
      orderRes.order.priceProvenance,
      `Completed all 8 engine checks and executed a virtual ${actionableSide} of ${quantity} ${symbol} at ${formatInr(avgPx)}. Remember: this is virtual money only.`,
      null,
      orderRes.order.id,
      avgPx,
    );
  }

  buildPeriodReport(period: "daily" | "weekly" | "monthly", registry: OmniverseRegistry) {
    const now = Date.now();
    const cutoff = now - PERIOD_MS[period];
    const pf = registry.indiaPaper.getSnapshot("india-paper");
    const periodDecisions = this.decisions.filter((d) => d.timestamp >= cutoff);
    const periodTrades = (pf?.trades ?? []).filter((t) => t.executedAt >= cutoff);
    const rejected = periodDecisions.filter((d) => d.finalOutcome === "REJECTED_SAFE" || d.finalOutcome === "STOPPED_ENGINE_ERROR");
    const strategiesEvaluated = Array.from(new Set(periodDecisions.map((d) => d.strategyId)));
    const symbolsResearched = Array.from(new Set(periodDecisions.map((d) => d.symbol)));
    const realizedPeriodInr = periodTrades.reduce((s, t) => s + (t.realizedPnlInr || 0), 0);
    const chargesPeriodInr = periodTrades.reduce((s, t) => s + (t.chargesInr || 0), 0);
    const snapshots = registry.getAllSnapshots();
    const engineErrors = snapshots.filter((e) => e.errorCount > 0 || e.status === "DEGRADED" || e.status === "OFFLINE");
    const ks = registry.guard.getKillSwitch();
    const chain = registry.guard.verifyAuditChain();

    const summary =
      periodTrades.length === 0 && periodDecisions.length === 0
        ? `No research checks or virtual trades were recorded in this ${period} window. Your virtual capital remains ${pf ? formatInr(pf.equityInr) : "₹10,00,000.00"}.`
        : `Over this ${period} window, the engines ran ${periodDecisions.length} check(s) across ${symbolsResearched.length || 1} symbol(s), safely rejected/stopped ${rejected.length} candidate(s), and executed ${periodTrades.length} virtual trade(s). Net portfolio value: ${pf ? formatInr(pf.equityInr) : "—"} (realized P&L this window: ${formatInr(realizedPeriodInr)}, charges: ${formatInr(chargesPeriodInr)}).`;

    return {
      period,
      generatedAt: now,
      paperTradingOnly: true as const,
      summary,
      metrics: {
        checksRun: periodDecisions.length,
        symbolsResearched,
        strategiesEvaluated,
        rejectedCount: rejected.length,
        rejectedReasons: rejected.map((r) => ({ symbol: r.symbol, reason: r.rejectionReason ?? r.plainExplanation })).slice(0, 10),
        executedPaperTrades: periodTrades.length,
        virtualStartingCapitalInr: pf?.initialCashInr ?? 1_000_000,
        virtualStartingCapitalFormatted: formatInr(pf?.initialCashInr ?? 1_000_000),
        currentEquityInr: pf?.equityInr ?? 1_000_000,
        currentEquityFormatted: formatInr(pf?.equityInr ?? 1_000_000),
        periodRealizedPnlInr: Number(realizedPeriodInr.toFixed(2)),
        periodRealizedPnlFormatted: formatInr(realizedPeriodInr),
        periodChargesInr: Number(chargesPeriodInr.toFixed(2)),
        periodChargesFormatted: formatInr(chargesPeriodInr),
        totalNetPnlInr: pf ? Number((pf.equityInr - pf.initialCashInr).toFixed(2)) : 0,
        totalNetPnlFormatted: formatInr(pf ? pf.equityInr - pf.initialCashInr : 0),
        openPositions: pf?.positions.length ?? 0,
        reconciled: pf?.reconciliation.reconciled ?? true,
      },
      riskStatus: {
        killSwitchEngaged: ks.engaged,
        auditChainIntact: chain.intact,
        pipelineMode: this.mode,
      },
      engineIssues: engineErrors.map((e) => ({
        id: e.id,
        name: e.name,
        status: e.status,
        errorCount: e.errorCount,
        lastError: e.lastError,
      })),
      disclaimer: "Virtual paper-trading report only. Zero real money involved. Past results never guarantee future returns.",
    };
  }
}
