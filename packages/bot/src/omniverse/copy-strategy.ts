import crypto from "node:crypto";
import type { OmniBacktestEngine } from "./omni-backtest.js";
import type { OmniDataEngine } from "./omni-data.js";
import type { OmniExecuteEngine } from "./omni-execute.js";
import type { OmniQuantEngine } from "./omni-quant.js";
import type { DataProvenance, OrderSide, StrategyId, Timeframe } from "./types.js";

export type CopySubscriptionStatus = "ACTIVE" | "PAUSED" | "STOPPED";

export interface CopyStrategyProfile {
  strategyId: StrategyId;
  name: string;
  version: string;
  category: string;
  description: string;
  defaultParams: Record<string, number>;
  copyMode: "PAPER_SIGNAL_COPY_ONLY";
  liveBrokerCopyEnabled: false;
  historicalSummary: {
    backtestCount: number;
    latestBacktestId: string | null;
    latestSymbol: string | null;
    latestTimeframe: Timeframe | null;
    latestProvenance: DataProvenance | null;
    totalReturnPct: number | null;
    maxDrawdownPct: number | null;
    winRatePct: number | null;
    profitFactor: number | null;
    tradeCount: number | null;
    executedAt: number | null;
    honestNote: string;
  };
}

export interface CopySubscription {
  id: string;
  strategyId: StrategyId;
  strategyName: string;
  symbol: string;
  timeframe: Timeframe;
  allocatedCapitalUsd: number;
  maxOrderNotionalUsd: number;
  params: Record<string, number>;
  status: CopySubscriptionStatus;
  copyMode: "PAPER_SIGNAL_COPY_ONLY";
  liveBrokerCopyEnabled: false;
  createdAt: number;
  updatedAt: number;
  lastEvaluatedAt: number | null;
  lastSignalAction: "BUY" | "SELL" | "HOLD" | null;
  stats: {
    signalsEvaluated: number;
    ordersSubmitted: number;
    ordersFilled: number;
    ordersRejectedByGuard: number;
    holdSignals: number;
    cumulativeNotionalUsd: number;
    cumulativeFeesUsd: number;
  };
}

export interface CopiedSignalRecord {
  id: string;
  subscriptionId: string;
  strategyId: StrategyId;
  symbol: string;
  timeframe: Timeframe;
  action: "BUY" | "SELL" | "HOLD";
  signalReason: string;
  dataSource: string;
  dataProvenance: DataProvenance;
  referencePrice: number | null;
  computedQuantity: number;
  guardDecision: "NOT_APPLICABLE" | "ALLOWED" | "REJECTED";
  guardReason: string;
  paperOrderId: string | null;
  paperOrderStatus: string | null;
  riskAuditId: string | null;
  copyMode: "PAPER_SIGNAL_COPY_ONLY";
  liveBrokerOrderSent: false;
  evaluatedAt: number;
}

export interface PersistedCopyStrategyState {
  subscriptions: CopySubscription[];
  signalHistory: CopiedSignalRecord[];
  processedSignalKeys: string[];
}

export class CopyStrategyCentre {
  private subscriptions: CopySubscription[] = [];
  private signalHistory: CopiedSignalRecord[] = [];
  private processedSignalKeys: string[] = [];

  constructor(
    private readonly data: OmniDataEngine,
    private readonly quant: OmniQuantEngine,
    private readonly backtest: OmniBacktestEngine,
    private readonly execute: OmniExecuteEngine,
    private readonly onStateChange?: () => void,
  ) {}

  getRuntimeSafetyFlags() {
    return {
      PAPER_TRADING_ONLY: true as const,
      LIVE_TRADING_ENABLED: false as const,
      BROKER_CONNECTED: false as const,
      COPY_MODE: "PAPER_SIGNAL_COPY_ONLY" as const,
      LIVE_ORDER_COPYING_ENABLED: false as const,
      disclosure:
        "Copy Strategy Centre copies quantitative research signals into your virtual paper-trading account after mandatory OMNI GUARD validation. Live broker order copying is permanently disabled.",
    };
  }

  private extractDefaultParams(def: { params: Array<{ key: string; defaultValue: number }> }): Record<string, number> {
    const out: Record<string, number> = {};
    for (const p of def.params) out[p.key] = p.defaultValue;
    return out;
  }

  discoverStrategies(): CopyStrategyProfile[] {
    const definitions = this.quant.listStrategies();
    const history = this.backtest.getHistory();
    return definitions.map((def) => {
      const matching = history.filter((b) => b.strategyId === def.id);
      const latest = matching[0] ?? null;
      return {
        strategyId: def.id,
        name: def.name,
        version: def.version,
        category: def.category,
        description: def.description,
        defaultParams: this.extractDefaultParams(def),
        copyMode: "PAPER_SIGNAL_COPY_ONLY",
        liveBrokerCopyEnabled: false,
        historicalSummary: latest
          ? {
              backtestCount: matching.length,
              latestBacktestId: latest.id,
              latestSymbol: latest.symbol,
              latestTimeframe: latest.timeframe,
              latestProvenance: latest.provenance,
              totalReturnPct: latest.metrics.totalReturnPct,
              maxDrawdownPct: latest.metrics.maxDrawdownPct,
              winRatePct: latest.metrics.winRatePct,
              profitFactor: latest.metrics.profitFactor,
              tradeCount: latest.metrics.tradeCount,
              executedAt: latest.executedAt,
              honestNote: `Derived from real persisted backtest ${latest.id} (${latest.provenance}). Past performance never guarantees future results.`,
            }
          : {
              backtestCount: 0,
              latestBacktestId: null,
              latestSymbol: null,
              latestTimeframe: null,
              latestProvenance: null,
              totalReturnPct: null,
              maxDrawdownPct: null,
              winRatePct: null,
              profitFactor: null,
              tradeCount: null,
              executedAt: null,
              honestNote:
                "No historical backtest executed yet for this strategy. Run a real backtest in Backtest Centre or Compare Strategies before copying.",
            },
      };
    });
  }

  async compareStrategies(params: {
    symbol: string;
    timeframe: Timeframe;
    strategyIds?: StrategyId[];
    mode?: "auto" | "live" | "simulated";
    limit?: number;
    initialCapital?: number;
  }) {
    const allIds = this.quant.listStrategies().map((s) => s.id);
    const chosen =
      params.strategyIds && params.strategyIds.length > 0
        ? params.strategyIds.filter((id) => allIds.includes(id))
        : allIds.slice(0, 4);

    const series = await this.data.getMarketSeries({
      symbol: params.symbol,
      timeframe: params.timeframe,
      limit: Math.min(300, Math.max(80, params.limit ?? 180)),
      mode: params.mode ?? "auto",
    });

    if (!series.candles || series.candles.length < 40) {
      return {
        ok: false as const,
        error: `Insufficient historical candles (${series.candles?.length ?? 0}) for ${params.symbol} ${params.timeframe}.`,
      };
    }

    const rows = chosen.map((strategyId) => {
      const def = this.quant.listStrategies().find((s) => s.id === strategyId)!;
      const result = this.backtest.simulate({
        symbol: series.symbol,
        timeframe: series.timeframe,
        strategyId,
        params: this.extractDefaultParams(def),
        initialCapital: params.initialCapital ?? 100_000,
        positionSizePct: 40,
        feeBps: 6,
        slippageBps: 3,
        spreadBps: 4,
        outOfSamplePct: 25,
        executionTiming: "NEXT_OPEN",
        candles: series.candles,
        provenance: series.provenance,
        source: series.source,
      });
      return {
        strategyId,
        strategyName: def.name,
        category: def.category,
        backtestId: result.id,
        totalReturnPct: result.metrics.totalReturnPct,
        oosReturnPct: result.outOfSampleMetrics.totalReturnPct,
        maxDrawdownPct: result.metrics.maxDrawdownPct,
        winRatePct: result.metrics.winRatePct,
        profitFactor: result.metrics.profitFactor,
        sharpeRatio: result.metrics.sharpeRatio,
        tradeCount: result.metrics.tradeCount,
        totalFees: result.metrics.totalFees,
        sampleAdequacy: result.sampleAdequacy,
        dataValidationPassed: Boolean(result.dataValidation?.valid),
      };
    });

    rows.sort((a, b) => b.totalReturnPct - a.totalReturnPct);
    return {
      ok: true as const,
      symbol: series.symbol,
      timeframe: series.timeframe,
      provenance: series.provenance,
      source: series.source,
      barCount: series.candles.length,
      copyMode: "PAPER_SIGNAL_COPY_ONLY" as const,
      rows,
      disclaimer:
        "Historical comparison calculated chronologically with fees, slippage, and next-bar open execution. Paper research only; never guarantees future profits.",
    };
  }

  listSubscriptions(): CopySubscription[] {
    return this.subscriptions.map((s) => ({ ...s, stats: { ...s.stats }, params: { ...s.params } }));
  }

  getSubscription(id: string): CopySubscription | undefined {
    return this.subscriptions.find((s) => s.id === id);
  }

  listSignalHistory(subscriptionId?: string, limit = 100): CopiedSignalRecord[] {
    const filtered = subscriptionId
      ? this.signalHistory.filter((h) => h.subscriptionId === subscriptionId)
      : this.signalHistory;
    return filtered.slice(0, Math.min(200, Math.max(1, limit)));
  }

  startCopying(input: {
    strategyId: StrategyId;
    symbol: string;
    timeframe?: Timeframe;
    allocatedCapitalUsd: number;
    maxOrderNotionalUsd?: number;
    params?: Record<string, number>;
  }): { ok: boolean; subscription?: CopySubscription; error?: string } {
    const def = this.quant.listStrategies().find((s) => s.id === input.strategyId);
    if (!def) {
      return { ok: false, error: `Unknown strategyId: ${String(input.strategyId)}` };
    }
    const inst = this.data.getInstrument(input.symbol);
    if (!inst) {
      return { ok: false, error: `Unsupported instrument: ${String(input.symbol)}` };
    }
    if (inst.tradable === false) {
      return {
        ok: false,
        error: `${inst.symbol} is a non-tradable benchmark index. Select a tradable equity, ETF, or crypto pair for paper signal copying.`,
      };
    }

    const allocated = Number(input.allocatedCapitalUsd);
    if (!Number.isFinite(allocated) || allocated < 100 || allocated > 10_000_000) {
      return { ok: false, error: "allocatedCapitalUsd must be between 100 and 10,000,000 virtual USD." };
    }

    const acct = this.execute.getSnapshot();
    if (allocated > acct.equityUsd) {
      return {
        ok: false,
        error: `Allocated virtual capital ($${allocated.toFixed(2)}) exceeds virtual paper account equity ($${acct.equityUsd.toFixed(2)}).`,
      };
    }

    const maxOrder = Number.isFinite(Number(input.maxOrderNotionalUsd)) && Number(input.maxOrderNotionalUsd) > 0
      ? Math.min(allocated, Number(input.maxOrderNotionalUsd))
      : Math.min(allocated, Math.max(250, Math.round(allocated * 0.5)));

    const now = Date.now();
    const sub: CopySubscription = {
      id: `copy_${crypto.randomUUID().slice(0, 8)}`,
      strategyId: def.id,
      strategyName: def.name,
      symbol: inst.symbol,
      timeframe: input.timeframe ?? "1h",
      allocatedCapitalUsd: Number(allocated.toFixed(2)),
      maxOrderNotionalUsd: Number(maxOrder.toFixed(2)),
      params: { ...this.extractDefaultParams(def), ...(input.params ?? {}) },
      status: "ACTIVE",
      copyMode: "PAPER_SIGNAL_COPY_ONLY",
      liveBrokerCopyEnabled: false,
      createdAt: now,
      updatedAt: now,
      lastEvaluatedAt: null,
      lastSignalAction: null,
      stats: {
        signalsEvaluated: 0,
        ordersSubmitted: 0,
        ordersFilled: 0,
        ordersRejectedByGuard: 0,
        holdSignals: 0,
        cumulativeNotionalUsd: 0,
        cumulativeFeesUsd: 0,
      },
    };

    this.subscriptions.unshift(sub);
    if (this.subscriptions.length > 50) this.subscriptions.length = 50;
    this.onStateChange?.();
    return { ok: true, subscription: { ...sub, stats: { ...sub.stats } } };
  }

  updateStatus(id: string, status: CopySubscriptionStatus): { ok: boolean; subscription?: CopySubscription; error?: string } {
    const sub = this.subscriptions.find((s) => s.id === id);
    if (!sub) return { ok: false, error: `Copy subscription not found: ${id}` };
    sub.status = status;
    sub.updatedAt = Date.now();
    this.onStateChange?.();
    return { ok: true, subscription: { ...sub, stats: { ...sub.stats } } };
  }

  /**
   * Evaluates a real strategy signal for an ACTIVE copy subscription, passes every actionable
   * BUY/SELL signal through OMNI GUARD, executes only in the virtual paper account, and
   * persists full copy signal & order history.
   */
  async evaluateAndCopySignal(
    subscriptionId: string,
    options?: {
      mode?: "auto" | "live" | "simulated";
      signalOverride?: { action: OrderSide; reason: string; clientSignalId?: string };
    },
  ): Promise<{
    ok: boolean;
    record?: CopiedSignalRecord;
    subscription?: CopySubscription;
    error?: string;
    code?: string;
  }> {
    const sub = this.subscriptions.find((s) => s.id === subscriptionId);
    if (!sub) return { ok: false, code: "NOT_FOUND", error: `Copy subscription not found: ${subscriptionId}` };
    if (sub.status !== "ACTIVE") {
      return {
        ok: false,
        code: "SUBSCRIPTION_NOT_ACTIVE",
        error: `Subscription ${sub.id} is ${sub.status}. Activate it before evaluating signals.`,
      };
    }

    const dedupeKey = options?.signalOverride?.clientSignalId
      ? `${sub.id}:${options.signalOverride.clientSignalId}`
      : null;
    if (dedupeKey && this.processedSignalKeys.includes(dedupeKey)) {
      return {
        ok: false,
        code: "DUPLICATE_SIGNAL",
        error: `Signal ${options?.signalOverride?.clientSignalId} was already processed for ${sub.id}.`,
      };
    }

    const series = await this.data.getMarketSeries({
      symbol: sub.symbol,
      timeframe: sub.timeframe,
      limit: 120,
      mode: options?.mode ?? "auto",
    });
    if (!series.candles || series.candles.length < 30) {
      return {
        ok: false,
        code: "INSUFFICIENT_MARKET_DATA",
        error: `Insufficient market data candles (${series.candles?.length ?? 0}) to evaluate ${sub.strategyId} on ${sub.symbol}.`,
      };
    }

    const lastBar = series.candles[series.candles.length - 1];
    const refPrice = lastBar.close;
    let action: "BUY" | "SELL" | "HOLD";
    let signalReason: string;

    if (options?.signalOverride) {
      action = options.signalOverride.action;
      signalReason = options.signalOverride.reason || `Explicit strategy signal (${sub.strategyId})`;
    } else {
      const stratRes = this.quant.generateSignals(sub.strategyId, series.candles, sub.params);
      action = stratRes.signals[stratRes.signals.length - 1] ?? "HOLD";
      signalReason = `${sub.strategyName} evaluated ${series.candles.length} candles -> ${action}.`;
    }

    const now = Date.now();
    sub.lastEvaluatedAt = now;
    sub.lastSignalAction = action;
    sub.updatedAt = now;
    sub.stats.signalsEvaluated += 1;

    if (action === "HOLD") {
      sub.stats.holdSignals += 1;
      const rec: CopiedSignalRecord = {
        id: `csig_${crypto.randomUUID().slice(0, 8)}`,
        subscriptionId: sub.id,
        strategyId: sub.strategyId,
        symbol: sub.symbol,
        timeframe: sub.timeframe,
        action: "HOLD",
        signalReason,
        dataSource: series.source,
        dataProvenance: series.provenance,
        referencePrice: refPrice,
        computedQuantity: 0,
        guardDecision: "NOT_APPLICABLE",
        guardReason: "Strategy returned HOLD — no paper order submitted.",
        paperOrderId: null,
        paperOrderStatus: null,
        riskAuditId: null,
        copyMode: "PAPER_SIGNAL_COPY_ONLY",
        liveBrokerOrderSent: false,
        evaluatedAt: now,
      };
      this.signalHistory.unshift(rec);
      if (this.signalHistory.length > 250) this.signalHistory.length = 250;
      this.onStateChange?.();
      return { ok: true, record: rec, subscription: { ...sub, stats: { ...sub.stats } } };
    }

    // Compute paper order quantity bounded by allocated virtual capital & maxOrderNotionalUsd
    const acct = this.execute.getSnapshot();
    const existingPos = acct.positions.find((p) => p.symbol.toUpperCase() === sub.symbol.toUpperCase());
    let quantity: number;
    if (action === "SELL") {
      if (!existingPos || existingPos.quantity <= 0) {
        sub.stats.ordersRejectedByGuard += 1;
        const rec: CopiedSignalRecord = {
          id: `csig_${crypto.randomUUID().slice(0, 8)}`,
          subscriptionId: sub.id,
          strategyId: sub.strategyId,
          symbol: sub.symbol,
          timeframe: sub.timeframe,
          action: "SELL",
          signalReason,
          dataSource: series.source,
          dataProvenance: series.provenance,
          referencePrice: refPrice,
          computedQuantity: 0,
          guardDecision: "REJECTED",
          guardReason: `No open paper position in ${sub.symbol} to close on copied SELL signal.`,
          paperOrderId: null,
          paperOrderStatus: "REJECTED",
          riskAuditId: null,
          copyMode: "PAPER_SIGNAL_COPY_ONLY",
          liveBrokerOrderSent: false,
          evaluatedAt: now,
        };
        this.signalHistory.unshift(rec);
        if (this.signalHistory.length > 250) this.signalHistory.length = 250;
        this.onStateChange?.();
        return { ok: true, record: rec, subscription: { ...sub, stats: { ...sub.stats } } };
      }
      quantity = existingPos.quantity;
    } else {
      const targetNotional = Math.min(sub.maxOrderNotionalUsd, sub.allocatedCapitalUsd);
      const rawQty = targetNotional / refPrice;
      const inst = this.data.getInstrument(sub.symbol);
      quantity =
        inst?.marketClass === "CRYPTO"
          ? Number(Math.max(0.0001, rawQty).toFixed(6))
          : Math.max(1, Math.floor(rawQty));
    }

    // Route strictly through OmniExecuteEngine.submitOrder -> mandatory OMNI GUARD validation
    sub.stats.ordersSubmitted += 1;
    const orderResult = this.execute.submitOrder({
      symbol: sub.symbol,
      side: action,
      type: "MARKET",
      quantity,
      referencePrice: refPrice,
      priceSource: series.source,
      priceProvenance: series.provenance,
      priceTimestamp: lastBar.timestamp,
      strategyId: `COPY:${sub.strategyId}`,
      mode: "PAPER",
      clientOrderId: dedupeKey ? `copy_${dedupeKey}` : undefined,
    });

    if (dedupeKey) {
      this.processedSignalKeys.push(dedupeKey);
      if (this.processedSignalKeys.length > 300) this.processedSignalKeys.shift();
    }

    const order = orderResult.order;
    const approved = Boolean(orderResult.ok && order && order.status !== "REJECTED");
    if (approved && order) {
      sub.stats.ordersFilled += order.status === "FILLED" ? 1 : 0;
      sub.stats.cumulativeNotionalUsd = Number((sub.stats.cumulativeNotionalUsd + order.notionalUsd).toFixed(2));
      sub.stats.cumulativeFeesUsd = Number((sub.stats.cumulativeFeesUsd + order.feeUsd).toFixed(4));
    } else {
      sub.stats.ordersRejectedByGuard += 1;
    }

    const rec: CopiedSignalRecord = {
      id: `csig_${crypto.randomUUID().slice(0, 8)}`,
      subscriptionId: sub.id,
      strategyId: sub.strategyId,
      symbol: sub.symbol,
      timeframe: sub.timeframe,
      action,
      signalReason,
      dataSource: series.source,
      dataProvenance: series.provenance,
      referencePrice: order?.filledPrice ?? refPrice,
      computedQuantity: quantity,
      guardDecision: approved ? "ALLOWED" : "REJECTED",
      guardReason: approved
        ? `OMNI GUARD approved copied paper ${action} (${order?.riskAuditId ?? "VERIFIED"}).`
        : order?.rejectionReason || orderResult.error || "Rejected by OMNI GUARD.",
      paperOrderId: order?.id ?? null,
      paperOrderStatus: order?.status ?? "REJECTED",
      riskAuditId: order?.riskAuditId || null,
      copyMode: "PAPER_SIGNAL_COPY_ONLY",
      liveBrokerOrderSent: false,
      evaluatedAt: now,
    };

    this.signalHistory.unshift(rec);
    if (this.signalHistory.length > 250) this.signalHistory.length = 250;
    this.onStateChange?.();

    return {
      ok: true,
      record: rec,
      subscription: { ...sub, stats: { ...sub.stats } },
    };
  }

  exportState(): PersistedCopyStrategyState {
    return {
      subscriptions: this.subscriptions.slice(0, 50),
      signalHistory: this.signalHistory.slice(0, 250),
      processedSignalKeys: this.processedSignalKeys.slice(-300),
    };
  }

  hydrate(state?: Partial<PersistedCopyStrategyState>) {
    if (!state || typeof state !== "object") return;
    if (Array.isArray(state.subscriptions)) {
      this.subscriptions = state.subscriptions.filter((s) => s && typeof s.id === "string").slice(0, 50);
    }
    if (Array.isArray(state.signalHistory)) {
      this.signalHistory = state.signalHistory.filter((h) => h && typeof h.id === "string").slice(0, 250);
    }
    if (Array.isArray(state.processedSignalKeys)) {
      this.processedSignalKeys = state.processedSignalKeys.filter((k) => typeof k === "string").slice(-300);
    }
  }
}
