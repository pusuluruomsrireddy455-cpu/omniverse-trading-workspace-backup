import type { BrokerOrderRequest, BrokerOrderResult, BrokerPositionRecord, BrokerMarginInfo } from "./types.js";

export const UPSTOX_API_V2_BASE = "https://api.upstox.com/v2";

export interface UpstoxHttpResponse {
  status: number;
  ok: boolean;
  json(): Promise<unknown>;
}

export type UpstoxHttpTransport = (
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string; signal?: AbortSignal },
) => Promise<UpstoxHttpResponse>;

export interface UpstoxHoldingRecord {
  tradingSymbol: string;
  isin: string;
  quantity: number;
  averagePriceInr: number;
  lastPriceInr: number;
  pnlInr: number;
}

export interface UpstoxTradeRecord {
  tradeId: string;
  orderId: string;
  tradingSymbol: string;
  side: "BUY" | "SELL";
  quantity: number;
  averagePriceInr: number;
  exchangeTimestamp: string;
}

export interface UpstoxOrderRecord {
  orderId: string;
  exchangeOrderId: string | null;
  tradingSymbol: string;
  instrumentToken: string;
  side: "BUY" | "SELL";
  orderType: string;
  product: string;
  status: string;
  quantity: number;
  filledQuantity: number;
  pendingQuantity: number;
  priceInr: number;
  averagePriceInr: number;
  tag: string | null;
  statusMessage: string | null;
  orderTimestamp: string;
}

export interface UpstoxReconciliationReport {
  ok: boolean;
  reconciledAt: number;
  broker: "UPSTOX";
  ordersCount: number;
  openOrdersCount: number;
  filledOrdersCount: number;
  tradesCount: number;
  positionsCount: number;
  holdingsCount: number;
  availableMarginInr: number | null;
  usedMarginInr: number | null;
  discrepancies: string[];
  reconciled: boolean;
  orders: UpstoxOrderRecord[];
  trades: UpstoxTradeRecord[];
  positions: BrokerPositionRecord[];
  holdings: UpstoxHoldingRecord[];
  margin?: BrokerMarginInfo;
  errors: string[];
}

/**
 * Official Upstox API v2 HTTP Execution & Portfolio Client.
 *
 * SAFETY INVARIANT:
 * - Real network order routing is STRICTLY blocked while process.env.PAPER_TRADING_ONLY !== "false".
 * - Automated tests pass a mock UpstoxHttpTransport so ZERO real orders or live HTTP requests ever run.
 * - Enforces idempotency keys, Bearer token auth, rate-limit (429) detection, and clean error parsing.
 */
export class UpstoxHttpExecutionClient {
  private readonly transport: UpstoxHttpTransport;
  private readonly isMockTransport: boolean;
  private readonly idempotency = new Map<string, BrokerOrderResult>();

  constructor(private readonly getAccessToken: () => string | null, options?: { transport?: UpstoxHttpTransport }) {
    this.isMockTransport = Boolean(options?.transport);
    this.transport =
      options?.transport ??
      (async (url, init) => {
        const res = await fetch(url, init);
        return { status: res.status, ok: res.ok, json: () => res.json() };
      });
  }

  private assertAllowedForMutation(clientOrderId: string): BrokerOrderResult | null {
    if (!this.isMockTransport && process.env.PAPER_TRADING_ONLY !== "false") {
      return {
        ok: false,
        clientOrderId,
        status: "REJECTED",
        errorCode: "LIVE_TRADING_DISABLED_SAFETY_LOCK",
        message: "Live Upstox HTTP order routing is blocked because PAPER_TRADING_ONLY=true.",
        timestamp: Date.now(),
        source: "SAFETY_LOCK_BLOCKED",
      };
    }
    if (!this.getAccessToken()) {
      return {
        ok: false,
        clientOrderId,
        status: "REJECTED",
        errorCode: "BROKER_NOT_CONNECTED",
        message: "Upstox access token missing or expired.",
        timestamp: Date.now(),
        source: "SAFETY_LOCK_BLOCKED",
      };
    }
    return null;
  }

  private headers(): Record<string, string> {
    const token = this.getAccessToken() ?? "";
    return {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };
  }

  async placeOrder(req: BrokerOrderRequest): Promise<BrokerOrderResult> {
    const prev = this.idempotency.get(req.clientOrderId);
    if (prev) return prev;
    const blocked = this.assertAllowedForMutation(req.clientOrderId);
    if (blocked) return blocked;

    const payload = {
      quantity: req.quantity,
      product: req.product === "MIS" ? "I" : "D",
      validity: req.validity,
      price: req.orderType === "LIMIT" ? req.price ?? 0 : 0,
      tag: req.clientOrderId.slice(0, 20),
      instrument_token: req.instrumentToken,
      order_type: req.orderType,
      transaction_type: req.side,
      disclosed_quantity: 0,
      trigger_price: 0,
      is_amo: false,
    };

    const res = await this.transport(`${UPSTOX_API_V2_BASE}/order/place`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify(payload),
    });
    const body = (await res.json().catch(() => ({}))) as {
      data?: { order_id?: string };
      errors?: Array<{ message?: string; errorCode?: string }>;
    };

    if (res.status === 429) {
      return {
        ok: false,
        clientOrderId: req.clientOrderId,
        status: "REJECTED",
        rateLimited: true,
        errorCode: "RATE_LIMITED_429",
        message: "Upstox HTTP 429 rate limit reached. Retry with exponential backoff.",
        timestamp: Date.now(),
        source: this.isMockTransport ? "MOCK_BROKER_TEST" : "SAFETY_LOCK_BLOCKED",
      };
    }

    if (!res.ok || !body.data?.order_id) {
      return {
        ok: false,
        clientOrderId: req.clientOrderId,
        status: "REJECTED",
        errorCode: body.errors?.[0]?.errorCode || `HTTP_${res.status}`,
        message: body.errors?.[0]?.message || `Upstox order placement failed (HTTP ${res.status}).`,
        timestamp: Date.now(),
        source: this.isMockTransport ? "MOCK_BROKER_TEST" : "SAFETY_LOCK_BLOCKED",
      };
    }

    const out: BrokerOrderResult = {
      ok: true,
      brokerOrderId: body.data.order_id,
      clientOrderId: req.clientOrderId,
      status: "PENDING",
      message: "Order submitted to Upstox API v2 (awaiting exchange confirmation).",
      timestamp: Date.now(),
      source: this.isMockTransport ? "MOCK_BROKER_TEST" : "SAFETY_LOCK_BLOCKED",
    };
    this.idempotency.set(req.clientOrderId, out);
    return out;
  }

  async modifyOrder(brokerOrderId: string, patch: { quantity?: number; price?: number; orderType?: "MARKET" | "LIMIT" }): Promise<BrokerOrderResult> {
    const blocked = this.assertAllowedForMutation(brokerOrderId);
    if (blocked) return blocked;
    const res = await this.transport(`${UPSTOX_API_V2_BASE}/order/modify`, {
      method: "PUT",
      headers: this.headers(),
      body: JSON.stringify({
        order_id: brokerOrderId,
        quantity: patch.quantity,
        price: patch.price,
        order_type: patch.orderType,
        validity: "DAY",
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { data?: { order_id?: string }; errors?: Array<{ message?: string }> };
    return {
      ok: res.ok && Boolean(body.data?.order_id),
      brokerOrderId: body.data?.order_id ?? brokerOrderId,
      clientOrderId: brokerOrderId,
      status: res.ok ? "OPEN" : "REJECTED",
      message: res.ok ? "Upstox order modified." : body.errors?.[0]?.message || `Modify failed (HTTP ${res.status}).`,
      timestamp: Date.now(),
      source: this.isMockTransport ? "MOCK_BROKER_TEST" : "SAFETY_LOCK_BLOCKED",
    };
  }

  async cancelOrder(brokerOrderId: string): Promise<BrokerOrderResult> {
    const blocked = this.assertAllowedForMutation(brokerOrderId);
    if (blocked) return blocked;
    const res = await this.transport(`${UPSTOX_API_V2_BASE}/order/cancel?order_id=${encodeURIComponent(brokerOrderId)}`, {
      method: "DELETE",
      headers: this.headers(),
    });
    return {
      ok: res.ok,
      brokerOrderId,
      clientOrderId: brokerOrderId,
      status: res.ok ? "CANCELLED" : "REJECTED",
      message: res.ok ? "Upstox order cancelled." : `Cancel failed (HTTP ${res.status}).`,
      timestamp: Date.now(),
      source: this.isMockTransport ? "MOCK_BROKER_TEST" : "SAFETY_LOCK_BLOCKED",
    };
  }

  async getPositions(): Promise<{ ok: boolean; positions: BrokerPositionRecord[]; error?: string }> {
    if (!this.getAccessToken()) return { ok: false, positions: [], error: "BROKER_NOT_CONNECTED" };
    const res = await this.transport(`${UPSTOX_API_V2_BASE}/portfolio/short-term-positions`, {
      method: "GET",
      headers: this.headers(),
    });
    const body = (await res.json().catch(() => ({}))) as { data?: Array<Record<string, unknown>> };
    if (!res.ok || !Array.isArray(body.data)) return { ok: false, positions: [], error: `HTTP_${res.status}` };
    return {
      ok: true,
      positions: body.data.map((p) => ({
        symbol: String(p.trading_symbol ?? ""),
        exchange: p.exchange === "BSE" ? "BSE" : "NSE",
        instrumentToken: String(p.instrument_token ?? ""),
        quantity: Number(p.quantity ?? 0),
        averagePriceInr: Number(p.average_price ?? 0),
        lastPriceInr: Number(p.last_price ?? 0),
        realizedPnlInr: Number(p.realised ?? 0),
        unrealizedPnlInr: Number(p.unrealised ?? 0),
      })),
    };
  }

  async getHoldings(): Promise<{ ok: boolean; holdings: UpstoxHoldingRecord[]; error?: string }> {
    if (!this.getAccessToken()) return { ok: false, holdings: [], error: "BROKER_NOT_CONNECTED" };
    const res = await this.transport(`${UPSTOX_API_V2_BASE}/portfolio/long-term-holdings`, {
      method: "GET",
      headers: this.headers(),
    });
    const body = (await res.json().catch(() => ({}))) as { data?: Array<Record<string, unknown>> };
    if (!res.ok || !Array.isArray(body.data)) return { ok: false, holdings: [], error: `HTTP_${res.status}` };
    return {
      ok: true,
      holdings: body.data.map((h) => ({
        tradingSymbol: String(h.trading_symbol ?? ""),
        isin: String(h.isin ?? ""),
        quantity: Number(h.quantity ?? 0),
        averagePriceInr: Number(h.average_price ?? 0),
        lastPriceInr: Number(h.last_price ?? 0),
        pnlInr: Number(h.pnl ?? 0),
      })),
    };
  }

  async getFundsAndMargin(): Promise<{ ok: boolean; margin?: BrokerMarginInfo; error?: string }> {
    if (!this.getAccessToken()) return { ok: false, error: "BROKER_NOT_CONNECTED" };
    const res = await this.transport(`${UPSTOX_API_V2_BASE}/user/get-funds-and-margin`, {
      method: "GET",
      headers: this.headers(),
    });
    const body = (await res.json().catch(() => ({}))) as { data?: { equity?: Record<string, unknown> } };
    if (!res.ok || !body.data?.equity) return { ok: false, error: `HTTP_${res.status}` };
    const eq = body.data.equity;
    return {
      ok: true,
      margin: {
        availableMarginInr: Number(eq.available_margin ?? 0),
        usedMarginInr: Number(eq.used_margin ?? 0),
        totalCollateralInr: Number(eq.collateral ?? 0),
        currency: "INR",
        asOf: Date.now(),
      },
    };
  }

  async getDayTrades(): Promise<{ ok: boolean; trades: UpstoxTradeRecord[]; error?: string }> {
    if (!this.getAccessToken()) return { ok: false, trades: [], error: "BROKER_NOT_CONNECTED" };
    const res = await this.transport(`${UPSTOX_API_V2_BASE}/order/trades/get-trades-for-day`, {
      method: "GET",
      headers: this.headers(),
    });
    const body = (await res.json().catch(() => ({}))) as { data?: Array<Record<string, unknown>> };
    if (!res.ok || !Array.isArray(body.data)) return { ok: false, trades: [], error: `HTTP_${res.status}` };
    return {
      ok: true,
      trades: body.data.map((t) => ({
        tradeId: String(t.trade_id ?? ""),
        orderId: String(t.order_id ?? ""),
        tradingSymbol: String(t.trading_symbol ?? ""),
        side: t.transaction_type === "SELL" ? "SELL" : "BUY",
        quantity: Number(t.quantity ?? 0),
        averagePriceInr: Number(t.average_price ?? 0),
        exchangeTimestamp: String(t.exchange_timestamp ?? ""),
      })),
    };
  }

  private mapOrderRow(o: Record<string, unknown>): UpstoxOrderRecord {
    return {
      orderId: String(o.order_id ?? ""),
      exchangeOrderId: o.exchange_order_id ? String(o.exchange_order_id) : null,
      tradingSymbol: String(o.trading_symbol ?? ""),
      instrumentToken: String(o.instrument_token ?? ""),
      side: o.transaction_type === "SELL" ? "SELL" : "BUY",
      orderType: String(o.order_type ?? ""),
      product: String(o.product ?? ""),
      status: String(o.status ?? "UNKNOWN").toUpperCase(),
      quantity: Number(o.quantity ?? 0),
      filledQuantity: Number(o.filled_quantity ?? 0),
      pendingQuantity: Number(o.pending_quantity ?? 0),
      priceInr: Number(o.price ?? 0),
      averagePriceInr: Number(o.average_price ?? 0),
      tag: o.tag ? String(o.tag) : null,
      statusMessage: o.status_message ? String(o.status_message) : null,
      orderTimestamp: String(o.order_timestamp ?? ""),
    };
  }

  /**
   * Official Upstox API v2 Order Details endpoint: GET /v2/order/details?order_id=...
   */
  async getOrderStatus(brokerOrderId: string): Promise<{ ok: boolean; order?: UpstoxOrderRecord; error?: string }> {
    if (!this.getAccessToken()) return { ok: false, error: "BROKER_NOT_CONNECTED" };
    if (!brokerOrderId.trim()) return { ok: false, error: "INVALID_ORDER_ID" };
    const res = await this.transport(
      `${UPSTOX_API_V2_BASE}/order/details?order_id=${encodeURIComponent(brokerOrderId.trim())}`,
      {
        method: "GET",
        headers: this.headers(),
      },
    );
    const body = (await res.json().catch(() => ({}))) as {
      data?: Record<string, unknown> | Array<Record<string, unknown>>;
      errors?: Array<{ message?: string }>;
    };
    const row = Array.isArray(body.data) ? body.data[body.data.length - 1] : body.data;
    if (!res.ok || !row || typeof row !== "object") {
      return { ok: false, error: body.errors?.[0]?.message || `HTTP_${res.status}` };
    }
    return { ok: true, order: this.mapOrderRow(row) };
  }

  /**
   * Official Upstox API v2 Order Book endpoint: GET /v2/order/retrieve-all
   */
  async getOrderBook(): Promise<{ ok: boolean; orders: UpstoxOrderRecord[]; error?: string }> {
    if (!this.getAccessToken()) return { ok: false, orders: [], error: "BROKER_NOT_CONNECTED" };
    const res = await this.transport(`${UPSTOX_API_V2_BASE}/order/retrieve-all`, {
      method: "GET",
      headers: this.headers(),
    });
    const body = (await res.json().catch(() => ({}))) as { data?: Array<Record<string, unknown>> };
    if (!res.ok || !Array.isArray(body.data)) return { ok: false, orders: [], error: `HTTP_${res.status}` };
    return { ok: true, orders: body.data.map((o) => this.mapOrderRow(o)) };
  }

  /**
   * Reconciles live broker orders, day trades, short-term positions, holdings, and funds & margin
   * against official Upstox API v2 endpoints. Never fabricates data when disconnected or failing.
   */
  async reconcileOrdersAndPositions(): Promise<UpstoxReconciliationReport> {
    const reconciledAt = Date.now();
    if (!this.getAccessToken()) {
      return {
        ok: false,
        reconciledAt,
        broker: "UPSTOX",
        ordersCount: 0,
        openOrdersCount: 0,
        filledOrdersCount: 0,
        tradesCount: 0,
        positionsCount: 0,
        holdingsCount: 0,
        availableMarginInr: null,
        usedMarginInr: null,
        discrepancies: [],
        reconciled: false,
        orders: [],
        trades: [],
        positions: [],
        holdings: [],
        errors: ["BROKER_NOT_CONNECTED: Upstox OAuth access token is missing or expired."],
      };
    }

    const [ordersRes, tradesRes, positionsRes, holdingsRes, fundsRes] = await Promise.all([
      this.getOrderBook(),
      this.getDayTrades(),
      this.getPositions(),
      this.getHoldings(),
      this.getFundsAndMargin(),
    ]);

    const errors: string[] = [];
    if (!ordersRes.ok) errors.push(`order_book: ${ordersRes.error || "failed"}`);
    if (!tradesRes.ok) errors.push(`day_trades: ${tradesRes.error || "failed"}`);
    if (!positionsRes.ok) errors.push(`positions: ${positionsRes.error || "failed"}`);
    if (!holdingsRes.ok) errors.push(`holdings: ${holdingsRes.error || "failed"}`);
    if (!fundsRes.ok) errors.push(`funds_margin: ${fundsRes.error || "failed"}`);

    // Cross-check filled order quantities against executed trade book quantities per orderId
    const discrepancies: string[] = [];
    if (ordersRes.ok && tradesRes.ok) {
      const tradedQtyByOrder = new Map<string, number>();
      for (const tr of tradesRes.trades) {
        tradedQtyByOrder.set(tr.orderId, (tradedQtyByOrder.get(tr.orderId) ?? 0) + tr.quantity);
      }
      for (const ord of ordersRes.orders) {
        if (ord.filledQuantity > 0) {
          const tradeQty = tradedQtyByOrder.get(ord.orderId) ?? 0;
          if (Math.abs(ord.filledQuantity - tradeQty) > 0.0001) {
            discrepancies.push(
              `Order ${ord.orderId} (${ord.tradingSymbol}): filled_quantity=${ord.filledQuantity} vs day trades sum=${tradeQty}.`,
            );
          }
        }
      }
    }

    const openOrdersCount = ordersRes.orders.filter(
      (o) => o.status === "OPEN" || o.status === "PENDING" || o.status === "TRIGGER PENDING",
    ).length;
    const filledOrdersCount = ordersRes.orders.filter(
      (o) => o.status === "COMPLETE" || o.status === "FILLED" || o.filledQuantity > 0,
    ).length;

    return {
      ok: errors.length === 0,
      reconciledAt,
      broker: "UPSTOX",
      ordersCount: ordersRes.orders.length,
      openOrdersCount,
      filledOrdersCount,
      tradesCount: tradesRes.trades.length,
      positionsCount: positionsRes.positions.length,
      holdingsCount: holdingsRes.holdings.length,
      availableMarginInr: fundsRes.margin?.availableMarginInr ?? null,
      usedMarginInr: fundsRes.margin?.usedMarginInr ?? null,
      discrepancies,
      reconciled: errors.length === 0 && discrepancies.length === 0,
      orders: ordersRes.orders,
      trades: tradesRes.trades,
      positions: positionsRes.positions,
      holdings: holdingsRes.holdings,
      margin: fundsRes.margin,
      errors,
    };
  }
}
