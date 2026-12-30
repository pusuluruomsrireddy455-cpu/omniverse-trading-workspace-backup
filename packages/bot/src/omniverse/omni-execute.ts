import crypto from "node:crypto";
import { BaseOmniverseEngine } from "./engine-base.js";
import { estimateIndianEquityCharges, validateInstrumentRules, type IndianExchange } from "./india-market.js";
import type { OmniDataEngine } from "./omni-data.js";
import type { OmniGuardEngine } from "./omni-guard.js";
import type {
  PaperOrder,
  PaperOrderRequest,
  PaperPosition,
  PaperTrade,
  PersistedOmniverseState,
} from "./types.js";

export interface ExecutionAdapter {
  readonly id: string;
  readonly mode: "PAPER_ONLY";
  submit(order: PaperOrder, refPrice: number): PaperOrder;
}

const DEFAULT_INITIAL_CASH = 100_000;
const PAPER_FEE_BPS = 6; // 0.06% simulated commission
const PAPER_SLIPPAGE_BPS = 3; // 0.03% simulated market slippage

function utcDayKey(ts = Date.now()): string {
  return new Date(ts).toISOString().slice(0, 10);
}

class PaperExecutionAdapter implements ExecutionAdapter {
  readonly id = "omniverse-paper-adapter";
  readonly mode = "PAPER_ONLY" as const;

  submit(order: PaperOrder, refPrice: number): PaperOrder {
    const now = Date.now();
    if (order.type === "LIMIT" && order.limitPrice !== null) {
      const marketable =
        (order.side === "BUY" && order.limitPrice >= refPrice) ||
        (order.side === "SELL" && order.limitPrice <= refPrice);
      if (!marketable) {
        return {
          ...order,
          status: "OPEN",
          updatedAt: now,
        };
      }
      const fillPrice = order.limitPrice;
      const notional = order.quantity * fillPrice;
      const feeUsd = Number(((notional * PAPER_FEE_BPS) / 10_000).toFixed(4));
      return {
        ...order,
        filledPrice: fillPrice,
        notionalUsd: Number(notional.toFixed(2)),
        feeUsd,
        slippageUsd: 0,
        status: "FILLED",
        updatedAt: now,
      };
    }

    const slipFactor = PAPER_SLIPPAGE_BPS / 10_000;
    const fillPrice =
      order.side === "BUY" ? refPrice * (1 + slipFactor) : refPrice * (1 - slipFactor);
    const notional = order.quantity * fillPrice;
    const slippageUsd = Number((Math.abs(fillPrice - refPrice) * order.quantity).toFixed(4));
    const feeUsd = Number(((notional * PAPER_FEE_BPS) / 10_000).toFixed(4));
    return {
      ...order,
      filledPrice: Number(fillPrice.toFixed(6)),
      notionalUsd: Number(notional.toFixed(2)),
      feeUsd,
      slippageUsd,
      status: "FILLED",
      updatedAt: now,
    };
  }
}

export class OmniExecuteEngine extends BaseOmniverseEngine {
  readonly id = "OMNI_EXECUTE" as const;
  readonly code = "E7";
  readonly name = "OMNI EXECUTE";
  readonly division = "PROPRIETARY_TRADING" as const;
  readonly responsibility =
    "Paper-only order management, simulated fills, commission/slippage accounting, positions, trade history, and adapter architecture locked to PAPER_TRADING_ONLY.";
  protected readonly inputs = ["PaperOrderRequest", "OMNI GUARD approval", "Reference price"];
  protected readonly outputs = ["PaperOrder lifecycle", "PaperPosition map", "PaperTrade ledger"];

  private adapter: ExecutionAdapter = new PaperExecutionAdapter();
  private initialCashUsd = DEFAULT_INITIAL_CASH;
  private cashUsd = DEFAULT_INITIAL_CASH;
  private peakEquityUsd = DEFAULT_INITIAL_CASH;
  private realizedPnlUsd = 0;
  private dailyRealizedPnlUsd = 0;
  private cumulativeBuyFeesUsd = 0;
  private cumulativeFeesUsd = 0;
  private cumulativeSlippageUsd = 0;
  private dailyPnlDate = utcDayKey();
  private orders: PaperOrder[] = [];
  private positions: Record<string, PaperPosition> = {};
  private trades: PaperTrade[] = [];
  private processedClientOrderIds: string[] = [];
  private equityHistory: { timestamp: number; equity: number }[] = [
    { timestamp: Date.now(), equity: DEFAULT_INITIAL_CASH },
  ];

  constructor(
    private dataEngine: OmniDataEngine,
    private guardEngine: OmniGuardEngine,
    private onStateChange?: () => void,
  ) {
    super();
  }

  isPaperTradingOnly(): true {
    return true;
  }

  getCumulativeCosts() {
    return {
      buyFeesUsd: this.cumulativeBuyFeesUsd,
      totalFeesUsd: this.cumulativeFeesUsd,
      totalSlippageUsd: this.cumulativeSlippageUsd,
    };
  }

  hydrate(paper?: PersistedOmniverseState["paper"]) {
    if (!paper || typeof paper !== "object") return;
    this.initialCashUsd =
      Number.isFinite(paper.initialCashUsd) && paper.initialCashUsd > 0
        ? paper.initialCashUsd
        : DEFAULT_INITIAL_CASH;
    this.cashUsd =
      Number.isFinite(paper.cashUsd) && paper.cashUsd >= 0 ? paper.cashUsd : this.initialCashUsd;
    this.peakEquityUsd =
      Number.isFinite(paper.peakEquityUsd) && paper.peakEquityUsd >= 0
        ? paper.peakEquityUsd
        : this.cashUsd;
    this.realizedPnlUsd = Number.isFinite(paper.realizedPnlUsd) ? paper.realizedPnlUsd : 0;
    this.dailyPnlDate = typeof paper.dailyPnlDate === "string" && paper.dailyPnlDate ? paper.dailyPnlDate : utcDayKey();
    this.dailyRealizedPnlUsd =
      this.dailyPnlDate === utcDayKey() && Number.isFinite(paper.dailyRealizedPnlUsd)
        ? paper.dailyRealizedPnlUsd
        : 0;
    this.orders = Array.isArray(paper.orders)
      ? paper.orders
          .filter(
            (o): o is PaperOrder =>
              Boolean(o) &&
              typeof o === "object" &&
              typeof o.id === "string" &&
              typeof o.symbol === "string" &&
              Number.isFinite(o.quantity) &&
              o.quantity > 0,
          )
          .slice(0, 300)
      : [];
    const safePositions: Record<string, PaperPosition> = {};
    if (paper.positions && typeof paper.positions === "object" && !Array.isArray(paper.positions)) {
      for (const [k, p] of Object.entries(paper.positions)) {
        if (
          p &&
          typeof p === "object" &&
          typeof p.symbol === "string" &&
          Number.isFinite(p.quantity) &&
          p.quantity > 0 &&
          Number.isFinite(p.avgEntryPrice) &&
          p.avgEntryPrice > 0 &&
          Number.isFinite(p.lastPrice) &&
          p.lastPrice > 0
        ) {
          safePositions[k.toUpperCase()] = p;
        }
      }
    }
    this.positions = safePositions;
    this.trades = Array.isArray(paper.trades)
      ? paper.trades
          .filter(
            (t): t is PaperTrade =>
              Boolean(t) &&
              typeof t === "object" &&
              typeof t.id === "string" &&
              typeof t.symbol === "string" &&
              Number.isFinite(t.quantity) &&
              Number.isFinite(t.price),
          )
          .slice(0, 500)
      : [];
    this.cumulativeBuyFeesUsd = Number.isFinite(paper.cumulativeBuyFeesUsd)
      ? (paper.cumulativeBuyFeesUsd as number)
      : this.trades.filter((t) => t.side === "BUY").reduce((s, t) => s + t.feeUsd, 0);
    this.cumulativeFeesUsd = Number.isFinite(paper.cumulativeFeesUsd)
      ? (paper.cumulativeFeesUsd as number)
      : this.trades.reduce((s, t) => s + t.feeUsd, 0);
    this.cumulativeSlippageUsd = Number.isFinite(paper.cumulativeSlippageUsd)
      ? (paper.cumulativeSlippageUsd as number)
      : this.trades.reduce((s, t) => s + t.slippageUsd, 0);
    this.processedClientOrderIds = Array.isArray(paper.processedClientOrderIds)
      ? paper.processedClientOrderIds.filter((s): s is string => typeof s === "string").slice(-500)
      : [];
    this.equityHistory =
      Array.isArray(paper.equityHistory) && paper.equityHistory.length > 0
        ? paper.equityHistory
            .filter((p) => p && Number.isFinite(p.timestamp) && Number.isFinite(p.equity))
            .slice(-300)
        : [{ timestamp: Date.now(), equity: this.getEquity() }];
    if (this.equityHistory.length === 0) {
      this.equityHistory = [{ timestamp: Date.now(), equity: this.getEquity() }];
    }
  }

  exportState(): PersistedOmniverseState["paper"] {
    return {
      initialCashUsd: this.initialCashUsd,
      cashUsd: this.cashUsd,
      peakEquityUsd: this.peakEquityUsd,
      realizedPnlUsd: this.realizedPnlUsd,
      dailyRealizedPnlUsd: this.dailyRealizedPnlUsd,
      dailyPnlDate: this.dailyPnlDate,
      cumulativeBuyFeesUsd: Number(this.cumulativeBuyFeesUsd.toFixed(6)),
      cumulativeFeesUsd: Number(this.cumulativeFeesUsd.toFixed(6)),
      cumulativeSlippageUsd: Number(this.cumulativeSlippageUsd.toFixed(6)),
      orders: this.orders,
      positions: this.positions,
      trades: this.trades,
      equityHistory: this.equityHistory,
      processedClientOrderIds: this.processedClientOrderIds,
    };
  }

  private rollDailyPnlIfNeeded() {
    const today = utcDayKey();
    if (this.dailyPnlDate !== today) {
      this.dailyPnlDate = today;
      this.dailyRealizedPnlUsd = 0;
    }
  }

  getTotalOpenNotional(): number {
    return Object.values(this.positions).reduce((sum, p) => sum + p.quantity * p.lastPrice, 0);
  }

  getUnrealizedPnl(): number {
    return Object.values(this.positions).reduce((sum, p) => sum + p.unrealizedPnlUsd, 0);
  }

  getEquity(): number {
    return this.cashUsd + this.getTotalOpenNotional();
  }

  getSnapshot() {
    this.rollDailyPnlIfNeeded();
    const equity = this.getEquity();
    if (equity > this.peakEquityUsd) this.peakEquityUsd = equity;
    const drawdownPct = this.peakEquityUsd > 0 ? ((this.peakEquityUsd - equity) / this.peakEquityUsd) * 100 : 0;
    const invested = this.getTotalOpenNotional();
    const reservedCash = this.getReservedBuyCashUsd();
    const availableCash = Math.max(0, this.cashUsd - reservedCash);
    const exposurePct = equity > 0 ? (invested / equity) * 100 : 0;
    return {
      executionMode: "PAPER_ONLY" as const,
      adapterId: this.adapter.id,
      initialCashUsd: Number(this.initialCashUsd.toFixed(2)),
      cashUsd: Number(this.cashUsd.toFixed(2)),
      reservedCashUsd: Number(reservedCash.toFixed(2)),
      availableCashUsd: Number(availableCash.toFixed(2)),
      investedUsd: Number(invested.toFixed(2)),
      equityUsd: Number(equity.toFixed(2)),
      peakEquityUsd: Number(this.peakEquityUsd.toFixed(2)),
      drawdownPct: Number(drawdownPct.toFixed(2)),
      exposurePct: Number(exposurePct.toFixed(2)),
      realizedPnlUsd: Number(this.realizedPnlUsd.toFixed(2)),
      dailyRealizedPnlUsd: Number(this.dailyRealizedPnlUsd.toFixed(2)),
      unrealizedPnlUsd: Number(this.getUnrealizedPnl().toFixed(2)),
      positions: Object.values(this.positions),
      openOrders: this.orders.filter((o) => o.status === "OPEN"),
      orders: this.orders.slice(0, 100),
      trades: this.trades.slice(0, 150),
      equityHistory: this.equityHistory,
    };
  }

  private getReservedBuyCashUsd(): number {
    return this.orders
      .filter((o) => o.status === "OPEN" && o.side === "BUY")
      .reduce((sum, o) => {
        const px = o.limitPrice ?? 0;
        return sum + o.quantity * px * (1 + PAPER_FEE_BPS / 10_000);
      }, 0);
  }

  private getReservedSellQty(symbol: string): number {
    const key = symbol.toUpperCase();
    return this.orders
      .filter((o) => o.status === "OPEN" && o.side === "SELL" && o.symbol.toUpperCase() === key)
      .reduce((sum, o) => sum + o.quantity, 0);
  }

  markToMarket(
    symbol: string,
    lastPrice: number,
    meta?: { provenance?: PaperOrder["priceProvenance"]; timestamp?: number | null },
  ) {
    if (!Number.isFinite(lastPrice) || lastPrice <= 0) return;
    const key = symbol.toUpperCase();
    let changed = false;

    // Fill any resting OPEN LIMIT orders that have become marketable at the observed price
    const openMatching = this.orders.filter(
      (o) => o.status === "OPEN" && o.type === "LIMIT" && o.symbol.toUpperCase() === key && o.limitPrice !== null,
    );
    const allowedMarkets = this.guardEngine.getLimits().allowedMarketClasses;
    for (const openOrder of openMatching) {
      if (this.guardEngine.getKillSwitch().engaged) break;
      if (!allowedMarkets.includes(openOrder.marketClass)) continue;
      const marketable =
        (openOrder.side === "BUY" && (openOrder.limitPrice as number) >= lastPrice) ||
        (openOrder.side === "SELL" && (openOrder.limitPrice as number) <= lastPrice);
      if (!marketable) continue;
      if (openOrder.side === "BUY") {
        const needed = openOrder.quantity * (openOrder.limitPrice as number) * (1 + PAPER_FEE_BPS / 10_000);
        if (needed > this.cashUsd) continue;
      } else {
        const held = this.positions[key]?.quantity ?? 0;
        if (held < openOrder.quantity) continue;
      }
      const filled = this.adapter.submit(openOrder, lastPrice);
      if (filled.status === "FILLED" && filled.filledPrice !== null) {
        if (meta?.provenance) filled.priceProvenance = meta.provenance;
        if (meta?.timestamp !== undefined) filled.priceTimestamp = meta.timestamp;
        Object.assign(openOrder, filled);
        this.applyFill(openOrder, openOrder.marketClass);
        this.recordEquityPoint();
        changed = true;
      }
    }

    const pos = this.positions[key];
    if (pos) {
      pos.lastPrice = lastPrice;
      pos.marketValueUsd = Number((pos.quantity * lastPrice).toFixed(2));
      pos.unrealizedPnlUsd = Number(((lastPrice - pos.avgEntryPrice) * pos.quantity).toFixed(2));
      pos.unrealizedPnlPct =
        pos.avgEntryPrice > 0 ? Number((((lastPrice - pos.avgEntryPrice) / pos.avgEntryPrice) * 100).toFixed(2)) : 0;
      if (meta?.provenance) pos.priceProvenance = meta.provenance;
      if (meta?.timestamp !== undefined) pos.priceTimestamp = meta.timestamp;
      pos.updatedAt = Date.now();
    }
    if (changed) {
      this.onStateChange?.();
    }
  }

  submitOrder(request: PaperOrderRequest): { ok: boolean; order?: PaperOrder; error?: string; code?: string } {
    const started = performance.now();
    this.rollDailyPnlIfNeeded();

    if (this.isStopped()) {
      return {
        ok: false,
        code: "ENGINE_STOPPED",
        error: "OMNI EXECUTE (E7) is currently STOPPED by administrator. Start the engine to resume paper order execution.",
      };
    }

    // Hard PAPER_TRADING_ONLY lock (case-insensitive; any explicit value other than "true" is blocked)
    const paperFlag = process.env.PAPER_TRADING_ONLY?.trim().toLowerCase();
    if (paperFlag && paperFlag !== "true") {
      this.recordError("LIVE_MODE_BLOCKED", new Error("Live execution is prohibited"), true);
      return {
        ok: false,
        code: "PAPER_TRADING_ONLY",
        error: "OMNIVERSE TRADING is locked in PAPER_TRADING_ONLY mode.",
      };
    }
    if (request.mode && request.mode.toUpperCase() !== "PAPER" && request.mode.toUpperCase() !== "PAPER_ONLY") {
      return {
        ok: false,
        code: "PAPER_TRADING_ONLY",
        error: "Live execution mode is strictly disabled. Only PAPER execution is allowed.",
      };
    }

    const instrument = this.dataEngine.getInstrument(request.symbol);
    if (!instrument) {
      return { ok: false, code: "UNKNOWN_INSTRUMENT", error: `Unsupported symbol: ${request.symbol}` };
    }
    if (instrument.tradable === false || instrument.segment === "INDEX") {
      return {
        ok: false,
        code: "INDEX_NOT_TRADABLE",
        error: `${instrument.symbol} (${instrument.displayName}) is a non-tradable index. Select an underlying equity instead (no F&O/derivatives enabled).`,
      };
    }

    const clientOrderId =
      typeof request.clientOrderId === "string" && request.clientOrderId.trim()
        ? request.clientOrderId.trim().slice(0, 64)
        : undefined;
    if (clientOrderId && this.processedClientOrderIds.includes(clientOrderId)) {
      return {
        ok: false,
        code: "DUPLICATE_CLIENT_ORDER_ID",
        error: `Order with clientOrderId "${clientOrderId}" has already been submitted.`,
      };
    }

    const quantity = Number(request.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return { ok: false, code: "INVALID_QUANTITY", error: "Order quantity must be a positive number." };
    }
    if (request.type === "LIMIT" && (!Number.isFinite(request.limitPrice) || (request.limitPrice as number) <= 0)) {
      return { ok: false, code: "INVALID_LIMIT_PRICE", error: "LIMIT orders require a positive finite limitPrice." };
    }
    const ruleCheck = validateInstrumentRules({
      symbol: instrument.symbol,
      tradable: instrument.tradable,
      minQty: instrument.minQty,
      qtyStep: instrument.qtyStep,
      tickSize: instrument.tickSize,
      quantity,
      limitPrice: request.type === "LIMIT" ? (request.limitPrice as number) : undefined,
    });
    if (!ruleCheck.ok) {
      return {
        ok: false,
        code: ruleCheck.code ?? "INVALID_ORDER",
        error: ruleCheck.error ?? `Order failed validation for ${instrument.symbol}.`,
      };
    }

    if (request.priceProvenance === "UNAVAILABLE") {
      return {
        ok: false,
        code: "MARKET_PRICE_UNAVAILABLE",
        error: `Verified market price for ${instrument.symbol} is UNAVAILABLE. Order was not submitted.`,
      };
    }

    const refPrice =
      request.referencePrice && Number.isFinite(request.referencePrice) && request.referencePrice > 0
        ? request.referencePrice
        : this.dataEngine.getSimulatedReferencePrice(instrument.symbol);
    const priceProvenance = request.priceProvenance ?? "SIMULATED";
    const priceSource =
      request.priceSource ??
      (request.referencePrice && Number.isFinite(request.referencePrice) && request.referencePrice > 0
        ? "Client/test reference price (non-live)"
        : "Deterministic offline seed price");
    const priceTimestamp = request.priceTimestamp ?? null;

    const currency = instrument.marketClass === "NSE_BSE" ? "INR" : instrument.quoteCurrency;
    const exchange =
      instrument.exchange ||
      (instrument.marketClass === "NSE_BSE"
        ? instrument.symbol.toUpperCase().endsWith(".BO")
          ? "BSE"
          : "NSE"
        : instrument.venue);

    const validationPrice =
      request.type === "LIMIT" && request.limitPrice && request.limitPrice > 0 ? request.limitPrice : refPrice;

    const provenanceWarning =
      priceProvenance === "DELAYED"
        ? "Simulated fill priced using DELAYED public market data (not a real-time exchange quote)."
        : priceProvenance === "HISTORICAL"
        ? "Simulated fill priced using HISTORICAL candle data (stale/end-of-day quote, not real-time)."
        : priceProvenance === "CACHED"
        ? "Simulated fill priced using a recently CACHED market quote (not freshly polled)."
        : undefined;

    const estimatedCharges =
      instrument.marketClass === "NSE_BSE"
        ? (() => {
            const indiaExchange: IndianExchange = exchange === "BSE" ? "BSE" : "NSE";
            const est = estimateIndianEquityCharges({
              exchange: indiaExchange,
              side: request.side,
              turnoverInr: quantity * validationPrice,
            });
            return {
              exchange: indiaExchange,
              currency: "INR" as const,
              brokerageInr: est.brokerageInr,
              sttInr: est.sttInr,
              exchangeTxnChargeInr: est.exchangeTxnInr,
              sebiFeeInr: est.sebiChargesInr,
              stampDutyInr: est.stampDutyInr,
              gstInr: est.gstInr,
              totalChargesInr: est.totalChargesInr,
              effectiveBps: est.effectiveBps,
              isEstimate: true as const,
              disclaimer: est.disclaimer,
            };
          })()
        : undefined;

    // 1. Check available virtual cash / position sufficiency (accounting for OPEN resting LIMIT orders)
    const existingPos = this.positions[instrument.symbol.toUpperCase()];
    const reservedBuyCash = this.getReservedBuyCashUsd();
    const availableCash = Math.max(0, this.cashUsd - reservedBuyCash);
    if (request.side === "BUY") {
      const slipMult = request.type === "MARKET" ? 1 + PAPER_SLIPPAGE_BPS / 10_000 : 1;
      const estCost = quantity * validationPrice * slipMult * (1 + PAPER_FEE_BPS / 10_000);
      if (estCost > availableCash) {
        return {
          ok: false,
          code: "INSUFFICIENT_PAPER_CASH",
          error: `Insufficient available paper cash ($${availableCash.toFixed(2)} free after $${reservedBuyCash.toFixed(2)} reserved, ~$${estCost.toFixed(2)} required).`,
        };
      }
    } else {
      const availableQty = Math.max(0, (existingPos?.quantity ?? 0) - this.getReservedSellQty(instrument.symbol));
      if (!existingPos || availableQty < quantity) {
        return {
          ok: false,
          code: "INSUFFICIENT_POSITION",
          error: `Insufficient available paper position for ${instrument.symbol} (${availableQty} free, ${quantity} requested).`,
        };
      }
    }

    // 2. Mandatory fail-closed OMNI GUARD validation (cannot be bypassed)
    const equity = this.getEquity();
    const openBuyNotional = this.orders
      .filter((o) => o.status === "OPEN" && o.side === "BUY")
      .reduce((sum, o) => sum + o.quantity * (o.limitPrice ?? 0), 0);
    const openPosBuyNotional = this.orders
      .filter((o) => o.status === "OPEN" && o.side === "BUY" && o.symbol.toUpperCase() === instrument.symbol.toUpperCase())
      .reduce((sum, o) => sum + o.quantity * (o.limitPrice ?? 0), 0);
    const riskCheck = this.guardEngine.validateOrder({
      symbol: instrument.symbol,
      marketClass: instrument.marketClass,
      side: request.side,
      type: request.type,
      quantity,
      price: validationPrice,
      portfolioEquity: equity,
      peakEquity: this.peakEquityUsd,
      dailyRealizedPnl: this.dailyRealizedPnlUsd,
      currentPositionNotional: (existingPos ? existingPos.quantity * existingPos.lastPrice : 0) + openPosBuyNotional,
      totalOpenNotional: this.getTotalOpenNotional() + openBuyNotional,
      strategyId: request.strategyId,
      isDirectlyTradable: true,
      priceProvenance,
      priceTimestamp,
      isStaleQuote: request.isStaleQuote,
    });

    if (!riskCheck.allowed) {
      const rejectedOrder: PaperOrder = {
        id: `ord_${crypto.randomUUID().slice(0, 8)}`,
        symbol: instrument.symbol,
        marketClass: instrument.marketClass,
        side: request.side,
        type: request.type,
        quantity,
        limitPrice: request.type === "LIMIT" ? request.limitPrice ?? null : null,
        filledPrice: null,
        feeUsd: 0,
        slippageUsd: 0,
        notionalUsd: Number((quantity * validationPrice).toFixed(2)),
        status: "REJECTED",
        strategyId: (request.strategyId || "MANUAL_PAPER").slice(0, 40),
        riskAuditId: riskCheck.auditId,
        priceSource,
        priceProvenance,
        priceTimestamp,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        executionMode: "PAPER_ONLY",
        rejectionReason: riskCheck.reason,
        currency,
        exchange,
        ...(provenanceWarning ? { warning: provenanceWarning } : {}),
      };
      this.orders.unshift(rejectedOrder);
      if (this.orders.length > 300) this.orders.length = 300;
      this.onStateChange?.();
      this.recordSuccess(performance.now() - started);
      return { ok: false, order: rejectedOrder, code: riskCheck.code, error: riskCheck.reason };
    }

    // 3. Submit to PaperExecutionAdapter
    const baseOrder: PaperOrder = {
      id: `ord_${crypto.randomUUID().slice(0, 8)}`,
      symbol: instrument.symbol,
      marketClass: instrument.marketClass,
      side: request.side,
      type: request.type,
      quantity,
      limitPrice: request.type === "LIMIT" ? Number((request.limitPrice ?? refPrice).toFixed(6)) : null,
      filledPrice: null,
      feeUsd: 0,
      slippageUsd: 0,
      notionalUsd: 0,
      status: "OPEN",
      strategyId: (request.strategyId || "MANUAL_PAPER").slice(0, 40),
      riskAuditId: riskCheck.auditId,
      priceSource,
      priceProvenance,
      priceTimestamp,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      executionMode: "PAPER_ONLY",
      currency,
      exchange,
      ...(provenanceWarning ? { warning: provenanceWarning } : {}),
      ...(estimatedCharges ? { estimatedCharges } : {}),
    };

    const resultOrder = this.adapter.submit(baseOrder, refPrice);
    if (resultOrder.status === "FILLED" && resultOrder.filledPrice !== null) {
      this.applyFill(resultOrder, instrument.marketClass);
    }

    this.orders.unshift(resultOrder);
    if (this.orders.length > 300) this.orders.length = 300;
    if (clientOrderId) {
      this.processedClientOrderIds.push(clientOrderId);
      if (this.processedClientOrderIds.length > 500) {
        this.processedClientOrderIds.splice(0, this.processedClientOrderIds.length - 500);
      }
    }
    this.recordEquityPoint();
    this.onStateChange?.();
    this.recordSuccess(performance.now() - started);
    return { ok: true, order: resultOrder };
  }

  private applyFill(order: PaperOrder, marketClass: PaperPosition["marketClass"]) {
    const key = order.symbol.toUpperCase();
    const fillPrice = order.filledPrice as number;
    let realizedPnl = 0;

    if (order.side === "BUY") {
      const totalDebit = Number((order.quantity * fillPrice + order.feeUsd).toFixed(6));
      if (totalDebit > this.cashUsd + 1e-4) {
        throw new Error(`Paper cash invariant violated: debit ${totalDebit} exceeds cash ${this.cashUsd}`);
      }
      this.cashUsd = Math.max(0, Number((this.cashUsd - totalDebit).toFixed(6)));
      const prev = this.positions[key];
      if (!prev) {
        this.positions[key] = {
          symbol: order.symbol,
          marketClass,
          quantity: Number(order.quantity.toFixed(8)),
          avgEntryPrice: fillPrice,
          lastPrice: fillPrice,
          marketValueUsd: Number((order.quantity * fillPrice).toFixed(2)),
          unrealizedPnlUsd: 0,
          unrealizedPnlPct: 0,
          realizedPnlUsd: 0,
          priceProvenance: order.priceProvenance,
          priceTimestamp: order.priceTimestamp ?? null,
          currency: order.currency,
          exchange: order.exchange,
          updatedAt: Date.now(),
        };
      } else {
        const newQty = prev.quantity + order.quantity;
        const newAvg = (prev.avgEntryPrice * prev.quantity + fillPrice * order.quantity) / newQty;
        prev.quantity = Number(newQty.toFixed(8));
        prev.avgEntryPrice = Number(newAvg.toFixed(6));
        prev.lastPrice = fillPrice;
        prev.marketValueUsd = Number((prev.quantity * fillPrice).toFixed(2));
        prev.unrealizedPnlUsd = Number(((fillPrice - prev.avgEntryPrice) * prev.quantity).toFixed(2));
        prev.unrealizedPnlPct =
          prev.avgEntryPrice > 0 ? Number((((fillPrice - prev.avgEntryPrice) / prev.avgEntryPrice) * 100).toFixed(2)) : 0;
        prev.priceProvenance = order.priceProvenance;
        prev.priceTimestamp = order.priceTimestamp ?? null;
        prev.updatedAt = Date.now();
      }
      this.cumulativeBuyFeesUsd = Number((this.cumulativeBuyFeesUsd + order.feeUsd).toFixed(6));
      this.cumulativeFeesUsd = Number((this.cumulativeFeesUsd + order.feeUsd).toFixed(6));
      this.cumulativeSlippageUsd = Number((this.cumulativeSlippageUsd + order.slippageUsd).toFixed(6));
    } else {
      const pos = this.positions[key];
      if (!pos) return;
      const proceeds = Number((order.quantity * fillPrice - order.feeUsd).toFixed(6));
      this.cashUsd = Number((this.cashUsd + proceeds).toFixed(6));
      realizedPnl = (fillPrice - pos.avgEntryPrice) * order.quantity - order.feeUsd;
      this.realizedPnlUsd = Number((this.realizedPnlUsd + realizedPnl).toFixed(6));
      this.dailyRealizedPnlUsd = Number((this.dailyRealizedPnlUsd + realizedPnl).toFixed(6));
      this.cumulativeFeesUsd = Number((this.cumulativeFeesUsd + order.feeUsd).toFixed(6));
      this.cumulativeSlippageUsd = Number((this.cumulativeSlippageUsd + order.slippageUsd).toFixed(6));
      const remaining = pos.quantity - order.quantity;
      if (remaining <= 1e-8) {
        delete this.positions[key];
      } else {
        pos.quantity = Number(remaining.toFixed(8));
        pos.lastPrice = fillPrice;
        pos.realizedPnlUsd = Number((pos.realizedPnlUsd + realizedPnl).toFixed(2));
        pos.marketValueUsd = Number((pos.quantity * fillPrice).toFixed(2));
        pos.unrealizedPnlUsd = Number(((fillPrice - pos.avgEntryPrice) * pos.quantity).toFixed(2));
        pos.unrealizedPnlPct =
          pos.avgEntryPrice > 0 ? Number((((fillPrice - pos.avgEntryPrice) / pos.avgEntryPrice) * 100).toFixed(2)) : 0;
        pos.priceProvenance = order.priceProvenance;
        pos.priceTimestamp = order.priceTimestamp ?? null;
        pos.updatedAt = Date.now();
      }
    }

    const trade: PaperTrade = {
      id: `trd_${crypto.randomUUID().slice(0, 8)}`,
      orderId: order.id,
      symbol: order.symbol,
      side: order.side,
      quantity: order.quantity,
      price: fillPrice,
      feeUsd: order.feeUsd,
      slippageUsd: order.slippageUsd,
      realizedPnlUsd: Number(realizedPnl.toFixed(2)),
      strategyId: order.strategyId,
      priceSource: order.priceSource,
      priceProvenance: order.priceProvenance,
      priceTimestamp: order.priceTimestamp ?? null,
      executedAt: Date.now(),
      executionMode: "PAPER_ONLY",
      currency: order.currency,
      exchange: order.exchange,
    };
    this.trades.unshift(trade);
    if (this.trades.length > 500) this.trades.length = 500;
  }

  private recordEquityPoint() {
    const equity = this.getEquity();
    if (equity > this.peakEquityUsd) this.peakEquityUsd = equity;
    this.equityHistory.push({ timestamp: Date.now(), equity: Number(equity.toFixed(2)) });
    if (this.equityHistory.length > 300) {
      this.equityHistory.splice(0, this.equityHistory.length - 300);
    }
  }

  cancelOrder(orderId: string): { ok: boolean; order?: PaperOrder; error?: string } {
    const order = this.orders.find((o) => o.id === orderId);
    if (!order) return { ok: false, error: "Order not found." };
    if (order.status !== "OPEN") {
      return { ok: false, error: `Cannot cancel order with status ${order.status}.` };
    }
    order.status = "CANCELLED";
    order.updatedAt = Date.now();
    this.onStateChange?.();
    return { ok: true, order };
  }

  resetAccount(startingCashUsd = DEFAULT_INITIAL_CASH) {
    const parsed = Number(startingCashUsd);
    const safeCash = Number.isFinite(parsed)
      ? Math.min(10_000_000, Math.max(1_000, parsed))
      : DEFAULT_INITIAL_CASH;
    this.initialCashUsd = safeCash;
    this.cashUsd = safeCash;
    this.peakEquityUsd = safeCash;
    this.realizedPnlUsd = 0;
    this.dailyRealizedPnlUsd = 0;
    this.cumulativeBuyFeesUsd = 0;
    this.cumulativeFeesUsd = 0;
    this.cumulativeSlippageUsd = 0;
    this.dailyPnlDate = utcDayKey();
    this.orders = [];
    this.positions = {};
    this.trades = [];
    this.processedClientOrderIds = [];
    this.equityHistory = [{ timestamp: Date.now(), equity: safeCash }];
    this.onStateChange?.();
    return this.getSnapshot();
  }

  protected getMetrics() {
    return {
      executionMode: "PAPER_ONLY",
      equityUsd: Number(this.getEquity().toFixed(2)),
      openPositions: Object.keys(this.positions).length,
      openOrders: this.orders.filter((o) => o.status === "OPEN").length,
      totalTrades: this.trades.length,
    };
  }
}
