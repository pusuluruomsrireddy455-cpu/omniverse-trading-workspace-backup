import crypto from "node:crypto";
import { formatInr } from "./currency.js";
import { estimateIndianEquityCharges, validateInstrumentRules, type IndianExchange } from "./india-market.js";
import type { OmniDataEngine } from "./omni-data.js";
import type { OmniGuardEngine } from "./omni-guard.js";
import type { DataProvenance, OrderSide, OrderStatus, OrderType, VerifiedQuote } from "./types.js";

export const DEFAULT_INDIA_INITIAL_CASH_INR = 1_000_000; // ₹10,00,000
const DEFAULT_SLIPPAGE_BPS = 3; // 0.03% simulated market slippage
const DEFAULT_STALE_QUOTE_MS = 180_000; // 3 min max quote age for LIVE execution

export interface IndiaPaperOrder {
  id: string;
  portfolioId: string;
  symbol: string;
  exchange: IndianExchange;
  segment: string;
  productType: "CNC" | "MIS";
  side: OrderSide;
  type: OrderType;
  quantity: number;
  filledQuantity: number;
  remainingQuantity: number;
  limitPrice: number | null;
  avgFilledPrice: number | null;
  chargesInr: number;
  slippageInr: number;
  notionalInr: number;
  status: OrderStatus;
  strategyId: string;
  riskAuditId: string;
  priceSource: string;
  priceProvenance: DataProvenance;
  priceTimestamp: number | null;
  createdAt: number;
  updatedAt: number;
  executionMode: "PAPER_ONLY";
  currency: "INR";
  rejectionReason?: string;
}

export interface IndiaPaperPosition {
  symbol: string;
  exchange: IndianExchange;
  quantity: number;
  avgEntryPrice: number;
  lastPrice: number;
  marketValueInr: number;
  unrealizedPnlInr: number;
  unrealizedPnlPct: number;
  realizedPnlInr: number;
  priceProvenance: DataProvenance;
  priceTimestamp: number | null;
  updatedAt: number;
}

export interface IndiaPaperTrade {
  id: string;
  portfolioId: string;
  orderId: string;
  symbol: string;
  exchange: IndianExchange;
  productType: "CNC" | "MIS";
  side: OrderSide;
  quantity: number;
  price: number;
  chargesInr: number;
  chargeBreakdown: {
    brokerageInr: number;
    sttInr: number;
    exchangeTxnInr: number;
    sebiChargesInr: number;
    stampDutyInr: number;
    gstInr: number;
  };
  slippageInr: number;
  realizedPnlInr: number;
  strategyId: string;
  priceSource: string;
  priceProvenance: DataProvenance;
  priceTimestamp: number | null;
  executedAt: number;
  executionMode: "PAPER_ONLY";
  currency: "INR";
}

export interface IndiaPaperPortfolioState {
  portfolioId: string;
  name: string;
  currency: "INR";
  initialCashInr: number;
  cashInr: number;
  peakEquityInr: number;
  realizedPnlInr: number;
  dailyRealizedPnlInr: number;
  dailyPnlDate: string;
  cumulativeBuyChargesInr: number;
  cumulativeChargesInr: number;
  cumulativeSlippageInr: number;
  orders: IndiaPaperOrder[];
  positions: Record<string, IndiaPaperPosition>;
  trades: IndiaPaperTrade[];
  processedClientOrderIds: string[];
  equityHistory: { timestamp: number; equity: number }[];
}

export interface IndiaOrderRequest {
  portfolioId?: string;
  symbol: string;
  side: OrderSide;
  type: OrderType;
  quantity: number;
  productType?: "CNC" | "MIS";
  limitPrice?: number;
  fillFraction?: number; // Optional explicit simulated partial-fill fraction (0 < f <= 1) for LIMIT orders
  strategyId?: string;
  clientOrderId?: string;
  mode?: string;
  dataMode?: "auto" | "live" | "simulated";
  allowStaleForTesting?: boolean;
  allowSimulatedForTesting?: boolean;
  verifiedQuoteOverride?: VerifiedQuote; // Internal/unit-test injection only (never accepted from public HTTP body)
}

function utcDayKey(ts = Date.now()): string {
  return new Date(ts).toISOString().slice(0, 10);
}

/**
 * Isolated INR Paper Portfolio Manager for NSE & BSE equities and ETFs.
 * - Uses verified market quotes from OMNI_DATA (connected broker or delayed public feed).
 * - Never fabricates LIVE prices; rejects UNAVAILABLE/stale quotes unless disclosed test mode.
 * - Enforces instrument tick size, quantity rules, non-tradable index checks, Indian statutory charges,
 *   partial fills, cancellations, idempotency, reconciliation, and mandatory OMNI_GUARD risk checks.
 */
export class IndiaPaperPortfolioManager {
  private portfolios = new Map<string, IndiaPaperPortfolioState>();
  // INR-scaled risk limits for OMNI_GUARD equity comparisons (default ₹10,00,000 portfolio => ~₹85/USD)
  // Internal dimensionless scaling constant ONLY for mapping INR notional into
  // OMNI_GUARD's legacy USD-denominated risk cap comparisons. Never exposed as an FX conversion rate.
  private readonly riskScaleInrPerUsd = 85;

  constructor(
    private dataEngine: OmniDataEngine,
    private guardEngine: OmniGuardEngine,
    private onStateChange?: () => void,
  ) {
    this.ensurePortfolio("india-paper", "India Equity Paper Portfolio (NSE/BSE)", DEFAULT_INDIA_INITIAL_CASH_INR, false);
  }

  ensurePortfolio(
    portfolioId: string,
    name: string,
    initialCashInr = DEFAULT_INDIA_INITIAL_CASH_INR,
    notify = true,
  ): IndiaPaperPortfolioState {
    const cleanId = portfolioId.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40) || "india-paper";
    let p = this.portfolios.get(cleanId);
    if (!p) {
      const cash = Number.isFinite(initialCashInr) ? Math.min(100_000_000, Math.max(10_000, initialCashInr)) : DEFAULT_INDIA_INITIAL_CASH_INR;
      p = {
        portfolioId: cleanId,
        name: name.trim().slice(0, 80) || cleanId,
        currency: "INR",
        initialCashInr: cash,
        cashInr: cash,
        peakEquityInr: cash,
        realizedPnlInr: 0,
        dailyRealizedPnlInr: 0,
        dailyPnlDate: utcDayKey(),
        cumulativeBuyChargesInr: 0,
        cumulativeChargesInr: 0,
        cumulativeSlippageInr: 0,
        orders: [],
        positions: {},
        trades: [],
        processedClientOrderIds: [],
        equityHistory: [{ timestamp: Date.now(), equity: cash }],
      };
      this.portfolios.set(cleanId, p);
      if (notify) this.onStateChange?.();
    }
    return p;
  }

  listPortfolios() {
    return Array.from(this.portfolios.values()).map((p) => this.getSnapshot(p.portfolioId)!);
  }

  exportState(): Record<string, IndiaPaperPortfolioState> {
    const out: Record<string, IndiaPaperPortfolioState> = {};
    for (const [k, v] of this.portfolios.entries()) {
      out[k] = v;
    }
    return out;
  }

  hydrate(saved?: Record<string, IndiaPaperPortfolioState>) {
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return;
    for (const [k, p] of Object.entries(saved)) {
      if (!p || typeof p !== "object" || !Number.isFinite(p.initialCashInr) || p.initialCashInr <= 0) continue;
      this.portfolios.set(k, {
        ...p,
        portfolioId: k,
        currency: "INR",
        cashInr: Number.isFinite(p.cashInr) && p.cashInr >= 0 ? p.cashInr : p.initialCashInr,
        peakEquityInr: Number.isFinite(p.peakEquityInr) ? p.peakEquityInr : p.initialCashInr,
        realizedPnlInr: Number.isFinite(p.realizedPnlInr) ? p.realizedPnlInr : 0,
        dailyRealizedPnlInr: p.dailyPnlDate === utcDayKey() && Number.isFinite(p.dailyRealizedPnlInr) ? p.dailyRealizedPnlInr : 0,
        dailyPnlDate: typeof p.dailyPnlDate === "string" ? p.dailyPnlDate : utcDayKey(),
        cumulativeBuyChargesInr: Number.isFinite(p.cumulativeBuyChargesInr) ? p.cumulativeBuyChargesInr : 0,
        cumulativeChargesInr: Number.isFinite(p.cumulativeChargesInr) ? p.cumulativeChargesInr : 0,
        cumulativeSlippageInr: Number.isFinite(p.cumulativeSlippageInr) ? p.cumulativeSlippageInr : 0,
        orders: Array.isArray(p.orders) ? p.orders.slice(0, 300) : [],
        positions: p.positions && typeof p.positions === "object" ? p.positions : {},
        trades: Array.isArray(p.trades) ? p.trades.slice(0, 500) : [],
        processedClientOrderIds: Array.isArray(p.processedClientOrderIds) ? p.processedClientOrderIds.slice(-500) : [],
        equityHistory: Array.isArray(p.equityHistory) && p.equityHistory.length > 0 ? p.equityHistory.slice(-300) : [{ timestamp: Date.now(), equity: p.initialCashInr }],
      });
    }
    this.ensurePortfolio("india-paper", "India Equity Paper Portfolio (NSE/BSE)", DEFAULT_INDIA_INITIAL_CASH_INR);
  }

  private getReservedBuyCash(p: IndiaPaperPortfolioState): number {
    return p.orders
      .filter((o) => (o.status === "OPEN" || o.status === "PARTIALLY_FILLED") && o.side === "BUY")
      .reduce((sum, o) => {
        const px = o.limitPrice ?? 0;
        const est = estimateIndianEquityCharges({
          exchange: o.exchange,
          side: "BUY",
          turnoverInr: o.remainingQuantity * px,
          productType: o.productType,
        });
        return sum + o.remainingQuantity * px + est.totalChargesInr;
      }, 0);
  }

  private getReservedSellQty(p: IndiaPaperPortfolioState, symbol: string): number {
    const key = symbol.toUpperCase();
    return p.orders
      .filter((o) => (o.status === "OPEN" || o.status === "PARTIALLY_FILLED") && o.side === "SELL" && o.symbol.toUpperCase() === key)
      .reduce((sum, o) => sum + o.remainingQuantity, 0);
  }

  private getEquity(p: IndiaPaperPortfolioState): number {
    const invested = Object.values(p.positions).reduce((s, pos) => s + pos.quantity * pos.lastPrice, 0);
    return p.cashInr + invested;
  }

  getReconciliation(portfolioId = "india-paper") {
    const p = this.portfolios.get(portfolioId);
    if (!p) return null;
    const equity = this.getEquity(p);
    const unrealized = Object.values(p.positions).reduce((s, pos) => s + pos.unrealizedPnlInr, 0);
    const expectedEquity = p.initialCashInr + p.realizedPnlInr + unrealized - p.cumulativeBuyChargesInr;
    const discrepancyInr = Number((equity - expectedEquity).toFixed(2));
    return {
      portfolioId: p.portfolioId,
      currency: "INR" as const,
      initialCashInr: Number(p.initialCashInr.toFixed(2)),
      realizedPnlInr: Number(p.realizedPnlInr.toFixed(2)),
      unrealizedPnlInr: Number(unrealized.toFixed(2)),
      cumulativeBuyChargesInr: Number(p.cumulativeBuyChargesInr.toFixed(2)),
      expectedEquityInr: Number(expectedEquity.toFixed(2)),
      actualEquityInr: Number(equity.toFixed(2)),
      discrepancyInr,
      reconciled: Math.abs(discrepancyInr) <= 1.0,
    };
  }

  getSnapshot(portfolioId = "india-paper") {
    const p = this.portfolios.get(portfolioId);
    if (!p) return null;
    const invested = Object.values(p.positions).reduce((s, pos) => s + pos.quantity * pos.lastPrice, 0);
    const unrealized = Object.values(p.positions).reduce((s, pos) => s + pos.unrealizedPnlInr, 0);
    const equity = p.cashInr + invested;
    if (equity > p.peakEquityInr) p.peakEquityInr = equity;
    const reservedCash = this.getReservedBuyCash(p);
    const availableCash = Math.max(0, p.cashInr - reservedCash);
    const drawdownPct = p.peakEquityInr > 0 ? ((p.peakEquityInr - equity) / p.peakEquityInr) * 100 : 0;
    const exposurePct = equity > 0 ? (invested / equity) * 100 : 0;

    const initialCashInr = Number(p.initialCashInr.toFixed(2));
    const cashInr = Number(p.cashInr.toFixed(2));
    const reservedCashInr = Number(reservedCash.toFixed(2));
    const availableCashInr = Number(availableCash.toFixed(2));
    const investedInr = Number(invested.toFixed(2));
    const equityInr = Number(equity.toFixed(2));
    const peakEquityInr = Number(p.peakEquityInr.toFixed(2));
    const realizedPnlInr = Number(p.realizedPnlInr.toFixed(2));
    const dailyRealizedPnlInr = Number(p.dailyRealizedPnlInr.toFixed(2));
    const unrealizedPnlInr = Number(unrealized.toFixed(2));
    const cumulativeChargesInr = Number(p.cumulativeChargesInr.toFixed(2));
    const cumulativeSlippageInr = Number(p.cumulativeSlippageInr.toFixed(2));

    return {
      executionMode: "PAPER_ONLY" as const,
      isVirtualMoney: true,
      portfolioId: p.portfolioId,
      name: p.name,
      currency: "INR" as const,
      initialCashInr,
      initialCashInrFormatted: formatInr(initialCashInr),
      cashInr,
      cashInrFormatted: formatInr(cashInr),
      reservedCashInr,
      reservedCashInrFormatted: formatInr(reservedCashInr),
      availableCashInr,
      availableCashInrFormatted: formatInr(availableCashInr),
      investedInr,
      investedInrFormatted: formatInr(investedInr),
      equityInr,
      equityInrFormatted: formatInr(equityInr),
      peakEquityInr,
      peakEquityInrFormatted: formatInr(peakEquityInr),
      drawdownPct: Number(drawdownPct.toFixed(2)),
      exposurePct: Number(exposurePct.toFixed(2)),
      realizedPnlInr,
      realizedPnlInrFormatted: formatInr(realizedPnlInr),
      dailyRealizedPnlInr,
      dailyRealizedPnlInrFormatted: formatInr(dailyRealizedPnlInr),
      unrealizedPnlInr,
      unrealizedPnlInrFormatted: formatInr(unrealizedPnlInr),
      cumulativeChargesInr,
      cumulativeChargesInrFormatted: formatInr(cumulativeChargesInr),
      cumulativeSlippageInr,
      cumulativeSlippageInrFormatted: formatInr(cumulativeSlippageInr),
      positions: Object.values(p.positions),
      openOrders: p.orders.filter((o) => o.status === "OPEN" || o.status === "PARTIALLY_FILLED"),
      orders: p.orders.slice(0, 100),
      trades: p.trades.slice(0, 150),
      equityHistory: p.equityHistory,
      reconciliation: this.getReconciliation(p.portfolioId),
    };
  }

  async submitOrder(req: IndiaOrderRequest): Promise<{ ok: boolean; order?: IndiaPaperOrder; code?: string; error?: string }> {
    const paperFlag = process.env.PAPER_TRADING_ONLY?.trim().toLowerCase();
    if (paperFlag && paperFlag !== "true") {
      return { ok: false, code: "PAPER_TRADING_ONLY", error: "OMNIVERSE TRADING is locked in PAPER_TRADING_ONLY mode." };
    }
    if (req.mode && req.mode.toUpperCase() !== "PAPER" && req.mode.toUpperCase() !== "PAPER_ONLY") {
      return { ok: false, code: "PAPER_TRADING_ONLY", error: "Live execution is permanently disabled. Only PAPER mode is allowed." };
    }

    const portfolio = this.ensurePortfolio(req.portfolioId || "india-paper", "India Equity Paper Portfolio (NSE/BSE)");
    if (portfolio.dailyPnlDate !== utcDayKey()) {
      portfolio.dailyPnlDate = utcDayKey();
      portfolio.dailyRealizedPnlInr = 0;
    }

    const instrument = this.dataEngine.getInstrument(req.symbol);
    if (!instrument || instrument.marketClass !== "NSE_BSE") {
      return {
        ok: false,
        code: "INVALID_INDIAN_INSTRUMENT",
        error: `Instrument "${req.symbol}" is not a supported NSE/BSE security.`,
      };
    }

    const clientOrderId = req.clientOrderId?.trim().slice(0, 64);
    if (clientOrderId && portfolio.processedClientOrderIds.includes(clientOrderId)) {
      return { ok: false, code: "DUPLICATE_CLIENT_ORDER_ID", error: `Duplicate clientOrderId "${clientOrderId}".` };
    }

    const rules = validateInstrumentRules({
      symbol: instrument.symbol,
      tradable: instrument.tradable,
      minQty: instrument.minQty,
      qtyStep: instrument.qtyStep,
      tickSize: instrument.tickSize,
      quantity: Number(req.quantity),
      limitPrice: req.type === "LIMIT" ? Number(req.limitPrice) : undefined,
    });
    if (!rules.ok) {
      return { ok: false, code: rules.code, error: rules.error };
    }

    const productType = req.productType === "MIS" ? "MIS" : "CNC";
    const exchange: IndianExchange = instrument.exchange === "BSE" ? "BSE" : "NSE";

    // Server-side verified quote (never trust arbitrary client prices)
    const quote: VerifiedQuote =
      req.verifiedQuoteOverride ??
      (await this.dataEngine.getVerifiedQuote(instrument.symbol, {
        mode: req.dataMode ?? "auto",
        maxAgeMs: DEFAULT_STALE_QUOTE_MS,
      }));

    if (quote.provenance === "UNAVAILABLE" || !Number.isFinite(quote.price) || quote.price <= 0) {
      return {
        ok: false,
        code: "MARKET_PRICE_UNAVAILABLE",
        error: `Verified INR market price for ${instrument.symbol} is unavailable (${quote.error || "no connected feed"}). Order rejected fail-closed.`,
      };
    }
    if (quote.provenance === "SIMULATED" && !req.allowSimulatedForTesting && req.dataMode !== "simulated") {
      return {
        ok: false,
        code: "SIMULATED_PRICE_BLOCKED",
        error: `Only SIMULATED data is available for ${instrument.symbol}. Connect a broker or explicitly enable simulated testing mode.`,
      };
    }
    if (quote.isStale && !req.allowStaleForTesting && quote.provenance !== "SIMULATED" && quote.provenance !== "DELAYED") {
      return {
        ok: false,
        code: "STALE_QUOTE_REJECTED",
        error: `Market quote for ${instrument.symbol} is stale (age=${Math.round((quote.dataAgeMs ?? 0) / 1000)}s). Order rejected fail-closed.`,
      };
    }

    const refPrice = quote.price;
    const validationPrice = req.type === "LIMIT" ? (req.limitPrice as number) : refPrice;
    const key = instrument.symbol.toUpperCase();
    const existingPos = portfolio.positions[key];
    const reservedCash = this.getReservedBuyCash(portfolio);
    const availableCash = Math.max(0, portfolio.cashInr - reservedCash);

    if (req.side === "BUY") {
      const slipMult = req.type === "MARKET" ? 1 + DEFAULT_SLIPPAGE_BPS / 10_000 : 1;
      const estTurnover = req.quantity * validationPrice * slipMult;
      const estCharges = estimateIndianEquityCharges({ exchange, side: "BUY", turnoverInr: estTurnover, productType });
      const estTotal = estTurnover + estCharges.totalChargesInr;
      if (estTotal > availableCash) {
        return {
          ok: false,
          code: "INSUFFICIENT_PAPER_CASH",
          error: `Insufficient virtual INR cash (₹${availableCash.toFixed(2)} free after ₹${reservedCash.toFixed(2)} reserved, ~₹${estTotal.toFixed(2)} required incl. statutory charges).`,
        };
      }
    } else {
      const freeQty = Math.max(0, (existingPos?.quantity ?? 0) - this.getReservedSellQty(portfolio, instrument.symbol));
      if (!existingPos || freeQty + 1e-8 < req.quantity) {
        return {
          ok: false,
          code: "INSUFFICIENT_POSITION",
          error: `Insufficient ${instrument.symbol} holdings (${freeQty} free, ${req.quantity} requested).`,
        };
      }
    }

    // Mandatory fail-closed OMNI_GUARD risk validation (USD-normalized for single guard policy)
    const equityInr = this.getEquity(portfolio);
    const openBuyNotionalInr = portfolio.orders
      .filter((o) => (o.status === "OPEN" || o.status === "PARTIALLY_FILLED") && o.side === "BUY")
      .reduce((s, o) => s + o.remainingQuantity * (o.limitPrice ?? 0), 0);
    const openPosBuyInr = portfolio.orders
      .filter(
        (o) =>
          (o.status === "OPEN" || o.status === "PARTIALLY_FILLED") &&
          o.side === "BUY" &&
          o.symbol.toUpperCase() === key,
      )
      .reduce((s, o) => s + o.remainingQuantity * (o.limitPrice ?? 0), 0);
    const currentOpenInr = Object.values(portfolio.positions).reduce((s, p) => s + p.quantity * p.lastPrice, 0);

    const riskCheck = this.guardEngine.validateOrder({
      symbol: instrument.symbol,
      marketClass: "NSE_BSE",
      side: req.side,
      type: req.type,
      quantity: req.quantity,
      price: validationPrice / this.riskScaleInrPerUsd,
      portfolioEquity: equityInr / this.riskScaleInrPerUsd,
      peakEquity: portfolio.peakEquityInr / this.riskScaleInrPerUsd,
      dailyRealizedPnl: portfolio.dailyRealizedPnlInr / this.riskScaleInrPerUsd,
      currentPositionNotional:
        ((existingPos ? existingPos.quantity * existingPos.lastPrice : 0) + openPosBuyInr) / this.riskScaleInrPerUsd,
      totalOpenNotional: (currentOpenInr + openBuyNotionalInr) / this.riskScaleInrPerUsd,
      strategyId: req.strategyId,
    });

    const now = Date.now();
    if (!riskCheck.allowed) {
      const rejected: IndiaPaperOrder = {
        id: `in_ord_${crypto.randomUUID().slice(0, 8)}`,
        portfolioId: portfolio.portfolioId,
        symbol: instrument.symbol,
        exchange,
        segment: instrument.segment ?? "EQUITY",
        productType,
        side: req.side,
        type: req.type,
        quantity: req.quantity,
        filledQuantity: 0,
        remainingQuantity: req.quantity,
        limitPrice: req.type === "LIMIT" ? req.limitPrice ?? null : null,
        avgFilledPrice: null,
        chargesInr: 0,
        slippageInr: 0,
        notionalInr: Number((req.quantity * validationPrice).toFixed(2)),
        status: "REJECTED",
        strategyId: (req.strategyId || "MANUAL_INDIA_PAPER").slice(0, 40),
        riskAuditId: riskCheck.auditId,
        priceSource: quote.provider,
        priceProvenance: quote.provenance,
        priceTimestamp: quote.timestamp,
        createdAt: now,
        updatedAt: now,
        executionMode: "PAPER_ONLY",
        currency: "INR",
        rejectionReason: riskCheck.reason,
      };
      portfolio.orders.unshift(rejected);
      if (portfolio.orders.length > 300) portfolio.orders.length = 300;
      this.onStateChange?.();
      return { ok: false, order: rejected, code: riskCheck.code, error: riskCheck.reason };
    }

    const order: IndiaPaperOrder = {
      id: `in_ord_${crypto.randomUUID().slice(0, 8)}`,
      portfolioId: portfolio.portfolioId,
      symbol: instrument.symbol,
      exchange,
      segment: instrument.segment ?? "EQUITY",
      productType,
      side: req.side,
      type: req.type,
      quantity: req.quantity,
      filledQuantity: 0,
      remainingQuantity: req.quantity,
      limitPrice: req.type === "LIMIT" ? Number((req.limitPrice as number).toFixed(2)) : null,
      avgFilledPrice: null,
      chargesInr: 0,
      slippageInr: 0,
      notionalInr: 0,
      status: "OPEN",
      strategyId: (req.strategyId || "MANUAL_INDIA_PAPER").slice(0, 40),
      riskAuditId: riskCheck.auditId,
      priceSource: quote.provider,
      priceProvenance: quote.provenance,
      priceTimestamp: quote.timestamp,
      createdAt: now,
      updatedAt: now,
      executionMode: "PAPER_ONLY",
      currency: "INR",
    };

    const marketableLimit =
      order.type === "LIMIT" &&
      order.limitPrice !== null &&
      ((order.side === "BUY" && order.limitPrice >= refPrice) ||
        (order.side === "SELL" && order.limitPrice <= refPrice));

    if (order.type === "MARKET" || marketableLimit) {
      const fraction =
        order.type === "LIMIT" && req.fillFraction !== undefined && req.fillFraction > 0 && req.fillFraction < 1
          ? req.fillFraction
          : 1;
      const fillQty =
        fraction < 1 ? Math.max(instrument.minQty, Math.floor(order.quantity * fraction)) : order.quantity;
      const safeFillQty = Math.min(order.quantity, fillQty);
      const fillPrice =
        order.type === "LIMIT"
          ? (order.limitPrice as number)
          : Number(
              (order.side === "BUY"
                ? refPrice * (1 + DEFAULT_SLIPPAGE_BPS / 10_000)
                : refPrice * (1 - DEFAULT_SLIPPAGE_BPS / 10_000)
              ).toFixed(2),
            );
      const slippageInr =
        order.type === "MARKET" ? Number((Math.abs(fillPrice - refPrice) * safeFillQty).toFixed(2)) : 0;

      this.applyFill(portfolio, order, safeFillQty, fillPrice, slippageInr, quote);
    }

    portfolio.orders.unshift(order);
    if (portfolio.orders.length > 300) portfolio.orders.length = 300;
    if (clientOrderId) {
      portfolio.processedClientOrderIds.push(clientOrderId);
      if (portfolio.processedClientOrderIds.length > 500) {
        portfolio.processedClientOrderIds.splice(0, portfolio.processedClientOrderIds.length - 500);
      }
    }
    this.recordEquity(portfolio);
    this.onStateChange?.();
    return { ok: true, order };
  }

  private applyFill(
    p: IndiaPaperPortfolioState,
    order: IndiaPaperOrder,
    fillQty: number,
    fillPrice: number,
    slippageInr: number,
    quote: Pick<VerifiedQuote, "provider" | "provenance" | "timestamp">,
  ) {
    const key = order.symbol.toUpperCase();
    const turnover = Number((fillQty * fillPrice).toFixed(2));
    const chargeEst = estimateIndianEquityCharges({
      exchange: order.exchange,
      side: order.side,
      turnoverInr: turnover,
      productType: order.productType,
    });
    const charges = chargeEst.totalChargesInr;
    let realizedPnl = 0;

    if (order.side === "BUY") {
      const debit = Number((turnover + charges).toFixed(2));
      if (debit > p.cashInr + 0.01) {
        throw new Error(`INR cash invariant violated: debit ₹${debit} exceeds cash ₹${p.cashInr}`);
      }
      p.cashInr = Math.max(0, Number((p.cashInr - debit).toFixed(2)));
      p.cumulativeBuyChargesInr = Number((p.cumulativeBuyChargesInr + charges).toFixed(2));
      const prev = p.positions[key];
      if (!prev) {
        p.positions[key] = {
          symbol: order.symbol,
          exchange: order.exchange,
          quantity: fillQty,
          avgEntryPrice: fillPrice,
          lastPrice: fillPrice,
          marketValueInr: turnover,
          unrealizedPnlInr: 0,
          unrealizedPnlPct: 0,
          realizedPnlInr: 0,
          priceProvenance: quote.provenance,
          priceTimestamp: quote.timestamp,
          updatedAt: Date.now(),
        };
      } else {
        const totalQty = prev.quantity + fillQty;
        const avg = (prev.avgEntryPrice * prev.quantity + fillPrice * fillQty) / totalQty;
        prev.quantity = totalQty;
        prev.avgEntryPrice = Number(avg.toFixed(4));
        prev.lastPrice = fillPrice;
        prev.marketValueInr = Number((totalQty * fillPrice).toFixed(2));
        prev.unrealizedPnlInr = Number(((fillPrice - prev.avgEntryPrice) * totalQty).toFixed(2));
        prev.unrealizedPnlPct = Number((((fillPrice - prev.avgEntryPrice) / prev.avgEntryPrice) * 100).toFixed(2));
        prev.priceProvenance = quote.provenance;
        prev.priceTimestamp = quote.timestamp;
        prev.updatedAt = Date.now();
      }
    } else {
      const pos = p.positions[key];
      if (!pos) return;
      const proceeds = Number((turnover - charges).toFixed(2));
      p.cashInr = Number((p.cashInr + proceeds).toFixed(2));
      realizedPnl = Number(((fillPrice - pos.avgEntryPrice) * fillQty - charges).toFixed(2));
      p.realizedPnlInr = Number((p.realizedPnlInr + realizedPnl).toFixed(2));
      p.dailyRealizedPnlInr = Number((p.dailyRealizedPnlInr + realizedPnl).toFixed(2));
      const remaining = pos.quantity - fillQty;
      if (remaining <= 1e-6) {
        delete p.positions[key];
      } else {
        pos.quantity = remaining;
        pos.lastPrice = fillPrice;
        pos.realizedPnlInr = Number((pos.realizedPnlInr + realizedPnl).toFixed(2));
        pos.marketValueInr = Number((remaining * fillPrice).toFixed(2));
        pos.unrealizedPnlInr = Number(((fillPrice - pos.avgEntryPrice) * remaining).toFixed(2));
        pos.unrealizedPnlPct = Number((((fillPrice - pos.avgEntryPrice) / pos.avgEntryPrice) * 100).toFixed(2));
        pos.priceProvenance = quote.provenance;
        pos.priceTimestamp = quote.timestamp;
        pos.updatedAt = Date.now();
      }
    }

    p.cumulativeChargesInr = Number((p.cumulativeChargesInr + charges).toFixed(2));
    p.cumulativeSlippageInr = Number((p.cumulativeSlippageInr + slippageInr).toFixed(2));

    const prevFilledQty = order.filledQuantity;
    const prevAvg = order.avgFilledPrice ?? 0;
    const newFilledQty = prevFilledQty + fillQty;
    order.filledQuantity = newFilledQty;
    order.remainingQuantity = Math.max(0, order.quantity - newFilledQty);
    order.avgFilledPrice = Number(((prevAvg * prevFilledQty + fillPrice * fillQty) / newFilledQty).toFixed(4));
    order.chargesInr = Number((order.chargesInr + charges).toFixed(2));
    order.slippageInr = Number((order.slippageInr + slippageInr).toFixed(2));
    order.notionalInr = Number((order.notionalInr + turnover).toFixed(2));
    order.status = order.remainingQuantity <= 1e-6 ? "FILLED" : "PARTIALLY_FILLED";
    order.updatedAt = Date.now();

    p.trades.unshift({
      id: `in_trd_${crypto.randomUUID().slice(0, 8)}`,
      portfolioId: p.portfolioId,
      orderId: order.id,
      symbol: order.symbol,
      exchange: order.exchange,
      productType: order.productType,
      side: order.side,
      quantity: fillQty,
      price: fillPrice,
      chargesInr: charges,
      chargeBreakdown: {
        brokerageInr: chargeEst.brokerageInr,
        sttInr: chargeEst.sttInr,
        exchangeTxnInr: chargeEst.exchangeTxnInr,
        sebiChargesInr: chargeEst.sebiChargesInr,
        stampDutyInr: chargeEst.stampDutyInr,
        gstInr: chargeEst.gstInr,
      },
      slippageInr,
      realizedPnlInr: realizedPnl,
      strategyId: order.strategyId,
      priceSource: quote.provider,
      priceProvenance: quote.provenance,
      priceTimestamp: quote.timestamp,
      executedAt: Date.now(),
      executionMode: "PAPER_ONLY",
      currency: "INR",
    });
    if (p.trades.length > 500) p.trades.length = 500;
  }

  private recordEquity(p: IndiaPaperPortfolioState) {
    const eq = this.getEquity(p);
    if (eq > p.peakEquityInr) p.peakEquityInr = eq;
    p.equityHistory.push({ timestamp: Date.now(), equity: Number(eq.toFixed(2)) });
    if (p.equityHistory.length > 300) p.equityHistory.splice(0, p.equityHistory.length - 300);
  }

  markToMarket(symbol: string, lastPrice: number, meta?: { provider?: string; provenance?: DataProvenance; timestamp?: number | null }) {
    if (!Number.isFinite(lastPrice) || lastPrice <= 0) return;
    const key = symbol.toUpperCase();
    for (const p of this.portfolios.values()) {
      let changed = false;
      const open = p.orders.filter(
        (o) => (o.status === "OPEN" || o.status === "PARTIALLY_FILLED") && o.type === "LIMIT" && o.symbol.toUpperCase() === key && o.limitPrice !== null,
      );
      for (const o of open) {
        if (this.guardEngine.getKillSwitch().engaged) break;
        const marketable =
          (o.side === "BUY" && (o.limitPrice as number) >= lastPrice) ||
          (o.side === "SELL" && (o.limitPrice as number) <= lastPrice);
        if (!marketable) continue;
        this.applyFill(p, o, o.remainingQuantity, o.limitPrice as number, 0, {
          provider: meta?.provider ?? o.priceSource,
          provenance: meta?.provenance ?? o.priceProvenance,
          timestamp: meta?.timestamp ?? Date.now(),
        });
        this.recordEquity(p);
        changed = true;
      }
      const pos = p.positions[key];
      if (pos) {
        pos.lastPrice = lastPrice;
        pos.marketValueInr = Number((pos.quantity * lastPrice).toFixed(2));
        pos.unrealizedPnlInr = Number(((lastPrice - pos.avgEntryPrice) * pos.quantity).toFixed(2));
        pos.unrealizedPnlPct = Number((((lastPrice - pos.avgEntryPrice) / pos.avgEntryPrice) * 100).toFixed(2));
        if (meta?.provenance) pos.priceProvenance = meta.provenance;
        if (meta?.timestamp !== undefined) pos.priceTimestamp = meta.timestamp;
        pos.updatedAt = Date.now();
        changed = true;
      }
      if (changed) this.onStateChange?.();
    }
  }

  cancelOrder(orderId: string, portfolioId = "india-paper") {
    const p = this.portfolios.get(portfolioId);
    if (!p) return { ok: false, error: "Portfolio not found." };
    const order = p.orders.find((o) => o.id === orderId);
    if (!order) return { ok: false, error: "Order not found." };
    if (order.status !== "OPEN" && order.status !== "PARTIALLY_FILLED") {
      return { ok: false, error: `Cannot cancel order with status ${order.status}.` };
    }
    order.status = "CANCELLED";
    order.updatedAt = Date.now();
    this.onStateChange?.();
    return { ok: true, order };
  }

  resetPortfolio(portfolioId = "india-paper", startingCashInr = DEFAULT_INDIA_INITIAL_CASH_INR) {
    const safeCash = Number.isFinite(startingCashInr)
      ? Math.min(100_000_000, Math.max(10_000, startingCashInr))
      : DEFAULT_INDIA_INITIAL_CASH_INR;
    const existing = this.portfolios.get(portfolioId);
    const name = existing?.name ?? "India Equity Paper Portfolio (NSE/BSE)";
    this.portfolios.delete(portfolioId);
    this.ensurePortfolio(portfolioId, name, safeCash);
    return this.getSnapshot(portfolioId)!;
  }
}
