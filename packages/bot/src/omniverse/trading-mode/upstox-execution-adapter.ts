import type { OrderType } from "../types.js";
import type {
  BrokerAccountIdentity,
  BrokerCapabilityReport,
  BrokerMarginInfo,
  BrokerOrderRequest,
  BrokerOrderResult,
  BrokerPositionRecord,
  BrokerReconciliationResult,
  LiveBrokerExecutionAdapter,
} from "./types.js";

/**
 * Optional mock transport injected ONLY in automated tests.
 * Never used for real live execution or fabricated production confirmations.
 */
export interface MockUpstoxTransport {
  tokenExpiresAt: number | null;
  authenticated: boolean;
  connected: boolean;
  accountLabel: string;
  rateLimitNext?: boolean;
  failNextError?: string;
  positions?: BrokerPositionRecord[];
  margins?: BrokerMarginInfo;
  orders?: Map<string, BrokerOrderResult>;
}

/**
 * Upstox Execution Adapter — future authenticated live-trading architecture.
 *
 * CRITICAL SAFETY GUARANTEE:
 * - Contains ZERO real HTTP POST calls to Upstox live order endpoints.
 * - While PAPER_TRADING_ONLY !== "false" (permanently enforced in this build),
 *   every mutating execution method fails closed with LIVE_TRADING_DISABLED_SAFETY_LOCK.
 * - Even if a real token were stored in the read-only BrokerTokenVault, real-money
 *   order placement stays unavailable until a separately authorized & audited release.
 * - Automated tests may inject a MockUpstoxTransport to verify contracts,
 *   idempotency, token expiry, rate limits, error normalization, and reconciliation.
 */
export class UpstoxExecutionAdapter implements LiveBrokerExecutionAdapter {
  readonly brokerId = "UPSTOX" as const;
  readonly isMockAdapter: boolean;

  private readonly idempotencyCache = new Map<string, BrokerOrderResult>();
  private readonly mock?: MockUpstoxTransport;
  private orderSeq = 1;

  constructor(options?: { mockTransport?: MockUpstoxTransport }) {
    this.mock = options?.mockTransport;
    this.isMockAdapter = Boolean(options?.mockTransport);
  }

  private isSafetyLocked(): boolean {
    // Only allow mock transport during isolated automated tests; real execution is ALWAYS locked when PAPER_TRADING_ONLY !== "false"
    if (this.isMockAdapter) return false;
    return process.env.PAPER_TRADING_ONLY !== "false";
  }

  checkAuthStatus(nowMs = Date.now()) {
    if (!this.mock) {
      return {
        connected: false,
        authenticated: false,
        tokenExpired: false,
        expiresAt: null,
        reason: "BROKER_NOT_CONNECTED — Upstox execution credentials are not connected.",
      };
    }
    if (!this.mock.connected) {
      return {
        connected: false,
        authenticated: false,
        tokenExpired: false,
        expiresAt: null,
        reason: "BROKER_NOT_CONNECTED — Mock Upstox session disconnected.",
      };
    }
    if (!this.mock.authenticated) {
      return {
        connected: true,
        authenticated: false,
        tokenExpired: false,
        expiresAt: this.mock.tokenExpiresAt,
        reason: "AUTH_REQUIRED — Upstox OAuth authentication required.",
      };
    }
    if (this.mock.tokenExpiresAt !== null && this.mock.tokenExpiresAt <= nowMs) {
      return {
        connected: true,
        authenticated: false,
        tokenExpired: true,
        expiresAt: this.mock.tokenExpiresAt,
        reason: "TOKEN_EXPIRED — Upstox access token has expired and must be refreshed.",
      };
    }
    return {
      connected: true,
      authenticated: true,
      tokenExpired: false,
      expiresAt: this.mock.tokenExpiresAt,
      reason: "OK — Mock Upstox session authenticated.",
    };
  }

  async verifyAccountIdentity(): Promise<BrokerAccountIdentity> {
    const auth = this.checkAuthStatus();
    if (!auth.connected || !auth.authenticated || !this.mock) {
      return {
        verified: false,
        accountLabel: null,
        brokerId: "UPSTOX",
        exchangesEnabled: [],
        checkedAt: Date.now(),
        error: auth.reason,
      };
    }
    return {
      verified: true,
      accountLabel: this.mock.accountLabel,
      brokerId: "UPSTOX",
      exchangesEnabled: ["NSE", "BSE"],
      checkedAt: Date.now(),
    };
  }

  async checkCapabilities(): Promise<BrokerCapabilityReport> {
    const auth = this.checkAuthStatus();
    if (!auth.connected || !auth.authenticated) {
      return {
        ok: false,
        canFetchMarketData: false,
        canReadPositions: false,
        canReadMargins: false,
        canRouteOrdersWhenUnlocked: false,
        checkedAt: Date.now(),
        issues: [auth.reason],
      };
    }
    return {
      ok: true,
      canFetchMarketData: true,
      canReadPositions: true,
      canReadMargins: true,
      canRouteOrdersWhenUnlocked: true,
      checkedAt: Date.now(),
      issues: [],
    };
  }

  async getMargins(): Promise<{ ok: boolean; margin?: BrokerMarginInfo; error?: string }> {
    const auth = this.checkAuthStatus();
    if (!auth.connected || !auth.authenticated || !this.mock) {
      return { ok: false, error: auth.reason };
    }
    return {
      ok: true,
      margin: this.mock.margins ?? {
        availableMarginInr: 0,
        usedMarginInr: 0,
        totalCollateralInr: 0,
        currency: "INR",
        asOf: Date.now(),
      },
    };
  }

  private blocked(clientOrderId: string, errorCode: string, message: string, rateLimited = false): BrokerOrderResult {
    return {
      ok: false,
      clientOrderId,
      status: "REJECTED",
      errorCode,
      message,
      rateLimited,
      timestamp: Date.now(),
      source: this.isMockAdapter ? "MOCK_BROKER_TEST" : "SAFETY_LOCK_BLOCKED",
    };
  }

  async placeOrder(req: BrokerOrderRequest): Promise<BrokerOrderResult> {
    if (this.isSafetyLocked()) {
      return this.blocked(
        req.clientOrderId,
        "LIVE_TRADING_DISABLED_SAFETY_LOCK",
        "Real-money order placement is disabled (PAPER_TRADING_ONLY=true / live execution not wired).",
      );
    }
    // Idempotency protection: duplicate clientOrderId never submits twice
    const existing = this.idempotencyCache.get(req.clientOrderId);
    if (existing) return existing;

    const auth = this.checkAuthStatus();
    if (!auth.connected || !auth.authenticated || !this.mock) {
      return this.blocked(req.clientOrderId, auth.tokenExpired ? "TOKEN_EXPIRED" : "BROKER_NOT_CONNECTED", auth.reason);
    }
    if (this.mock.rateLimitNext) {
      this.mock.rateLimitNext = false;
      return this.blocked(req.clientOrderId, "RATE_LIMITED_429", "Broker rate limit reached (HTTP 429). Retry with backoff.", true);
    }
    if (this.mock.failNextError) {
      const msg = this.mock.failNextError;
      this.mock.failNextError = undefined;
      return this.blocked(req.clientOrderId, "BROKER_ERROR", msg);
    }
    if (!Number.isFinite(req.quantity) || req.quantity <= 0) {
      return this.blocked(req.clientOrderId, "INVALID_QUANTITY", "Quantity must be a positive number.");
    }
    if (req.orderType === "LIMIT" && (!Number.isFinite(req.price) || (req.price ?? 0) <= 0)) {
      return this.blocked(req.clientOrderId, "INVALID_PRICE", "Limit orders require a valid positive price.");
    }

    const brokerOrderId = `MOCK-UPX-${String(this.orderSeq++).padStart(5, "0")}`;
    const result: BrokerOrderResult = {
      ok: true,
      brokerOrderId,
      clientOrderId: req.clientOrderId,
      status: req.orderType === "MARKET" ? "COMPLETED" : "OPEN",
      filledQuantity: req.orderType === "MARKET" ? req.quantity : 0,
      averagePriceInr: req.price ?? 0,
      message: "MOCK_BROKER_TEST order accepted (no real money or broker HTTP call).",
      timestamp: Date.now(),
      source: "MOCK_BROKER_TEST",
    };
    this.mock.orders = this.mock.orders ?? new Map();
    this.mock.orders.set(brokerOrderId, result);
    this.idempotencyCache.set(req.clientOrderId, result);
    return result;
  }

  async modifyOrder(
    brokerOrderId: string,
    patch: { quantity?: number; price?: number; orderType?: OrderType },
  ): Promise<BrokerOrderResult> {
    if (this.isSafetyLocked()) {
      return this.blocked(
        brokerOrderId,
        "LIVE_TRADING_DISABLED_SAFETY_LOCK",
        "Real-money order modification is disabled (PAPER_TRADING_ONLY=true).",
      );
    }
    const existing = this.mock?.orders?.get(brokerOrderId);
    if (!existing) {
      return this.blocked(brokerOrderId, "ORDER_NOT_FOUND", `Order ${brokerOrderId} not found.`);
    }
    if (existing.status === "COMPLETED" || existing.status === "CANCELLED") {
      return this.blocked(existing.clientOrderId, "ORDER_NOT_MODIFIABLE", `Cannot modify order in status ${existing.status}.`);
    }
    const updated: BrokerOrderResult = {
      ...existing,
      averagePriceInr: patch.price ?? existing.averagePriceInr,
      message: `Modified mock order (${patch.orderType ?? "unchanged"}).`,
      timestamp: Date.now(),
    };
    this.mock!.orders!.set(brokerOrderId, updated);
    return updated;
  }

  async cancelOrder(brokerOrderId: string): Promise<BrokerOrderResult> {
    if (this.isSafetyLocked()) {
      return this.blocked(
        brokerOrderId,
        "LIVE_TRADING_DISABLED_SAFETY_LOCK",
        "Real-money order cancellation is disabled (PAPER_TRADING_ONLY=true).",
      );
    }
    const existing = this.mock?.orders?.get(brokerOrderId);
    if (!existing) {
      return this.blocked(brokerOrderId, "ORDER_NOT_FOUND", `Order ${brokerOrderId} not found.`);
    }
    const cancelled: BrokerOrderResult = {
      ...existing,
      status: "CANCELLED",
      message: "Cancelled mock order.",
      timestamp: Date.now(),
    };
    this.mock!.orders!.set(brokerOrderId, cancelled);
    return cancelled;
  }

  async getOrderStatus(brokerOrderId: string): Promise<BrokerOrderResult> {
    if (!this.mock) {
      return this.blocked(brokerOrderId, "BROKER_NOT_CONNECTED", "Upstox execution adapter is not connected.");
    }
    const existing = this.mock.orders?.get(brokerOrderId);
    if (!existing) {
      return this.blocked(brokerOrderId, "ORDER_NOT_FOUND", `Order ${brokerOrderId} not found.`);
    }
    return existing;
  }

  async getPositions(): Promise<{ ok: boolean; positions: BrokerPositionRecord[]; error?: string }> {
    const auth = this.checkAuthStatus();
    if (!auth.connected || !auth.authenticated || !this.mock) {
      return { ok: false, positions: [], error: auth.reason };
    }
    return { ok: true, positions: [...(this.mock.positions ?? [])] };
  }

  async reconcileOrdersAndPositions(expectedSymbols: string[] = []): Promise<BrokerReconciliationResult> {
    const auth = this.checkAuthStatus();
    if (!auth.connected || !auth.authenticated || !this.mock) {
      return {
        ok: false,
        reconciled: false,
        openOrdersCount: 0,
        positionsCount: 0,
        discrepancies: [auth.reason],
        checkedAt: Date.now(),
      };
    }
    const positions = this.mock.positions ?? [];
    const openOrders = Array.from(this.mock.orders?.values() ?? []).filter(
      (o) => o.status === "OPEN" || o.status === "PENDING",
    );
    const heldSymbols = new Set(positions.map((p) => p.symbol.toUpperCase()));
    const discrepancies = expectedSymbols
      .filter((s) => !heldSymbols.has(s.toUpperCase()))
      .map((s) => `Expected position ${s} missing at broker.`);
    return {
      ok: true,
      reconciled: discrepancies.length === 0,
      openOrdersCount: openOrders.length,
      positionsCount: positions.length,
      discrepancies,
      checkedAt: Date.now(),
    };
  }

  async healthCheck(): Promise<{ healthy: boolean; latencyMs: number; message: string }> {
    const t0 = performance.now();
    const auth = this.checkAuthStatus();
    return {
      healthy: auth.connected && auth.authenticated,
      latencyMs: Number((performance.now() - t0).toFixed(2)),
      message: auth.reason,
    };
  }
}
