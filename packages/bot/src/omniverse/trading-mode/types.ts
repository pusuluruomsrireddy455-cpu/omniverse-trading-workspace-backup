/**
 * OMNIVERSE TRADING — Separated Trading-Mode & Future Live-Broker Execution Contracts.
 *
 * SAFETY INVARIANT:
 * - PAPER mode is fully operational immediately (₹10,00,000.00 virtual capital).
 * - LIVE mode architecture is prepared for future authenticated Upstox integration ONLY.
 * - Real-money HTTP order placement remains strictly LOCKED while PAPER_TRADING_ONLY=true.
 */

import type { MarketSessionState, OrderSide, OrderType } from "../types.js";

export type TradingMode = "PAPER" | "LIVE";

/**
 * Explicit operational state taxonomy required by the autonomous orchestration engine.
 */
export type OperationalState =
  | "MARKET_CLOSED"
  | "MARKET_DATA_UNAVAILABLE"
  | "BROKER_DISCONNECTED"
  | "SCHEDULER_PAUSED"
  | "STRATEGY_INACTIVE"
  | "RISK_LIMIT_REACHED"
  | "ORDER_REJECTED"
  | "ORDER_PENDING"
  | "ORDER_COMPLETED"
  | "OPERATIONAL_PAPER_READY";

export type BrokerOrderStatus = "PENDING" | "OPEN" | "PARTIALLY_FILLED" | "COMPLETED" | "CANCELLED" | "REJECTED";

export interface BrokerOrderRequest {
  clientOrderId: string; // Idempotency key
  symbol: string;
  exchange: "NSE" | "BSE";
  instrumentToken: string;
  side: OrderSide;
  orderType: OrderType;
  product: "CNC" | "MIS";
  quantity: number;
  price?: number;
  validity: "DAY" | "IOC";
}

export interface BrokerOrderResult {
  ok: boolean;
  brokerOrderId?: string;
  clientOrderId: string;
  status: BrokerOrderStatus;
  filledQuantity?: number;
  averagePriceInr?: number;
  message?: string;
  errorCode?: string;
  rateLimited?: boolean;
  timestamp: number;
  source: "MOCK_BROKER_TEST" | "SAFETY_LOCK_BLOCKED";
}

export interface BrokerPositionRecord {
  symbol: string;
  exchange: "NSE" | "BSE";
  instrumentToken: string;
  quantity: number;
  averagePriceInr: number;
  lastPriceInr: number;
  realizedPnlInr: number;
  unrealizedPnlInr: number;
}

export interface BrokerMarginInfo {
  availableMarginInr: number;
  usedMarginInr: number;
  totalCollateralInr: number;
  currency: "INR";
  asOf: number;
}

export interface BrokerAccountIdentity {
  verified: boolean;
  accountLabel: string | null;
  brokerId: "UPSTOX";
  exchangesEnabled: ("NSE" | "BSE")[];
  checkedAt: number;
  error?: string;
}

export interface BrokerCapabilityReport {
  ok: boolean;
  canFetchMarketData: boolean;
  canReadPositions: boolean;
  canReadMargins: boolean;
  canRouteOrdersWhenUnlocked: boolean;
  checkedAt: number;
  issues: string[];
}

export interface BrokerReconciliationResult {
  ok: boolean;
  reconciled: boolean;
  openOrdersCount: number;
  positionsCount: number;
  discrepancies: string[];
  checkedAt: number;
}

/**
 * Full execution interface prepared for future authenticated Upstox integration.
 * Implementations MUST enforce safety locks, idempotency, token expiry checks,
 * rate-limit handling, and audit logging.
 */
export interface LiveBrokerExecutionAdapter {
  readonly brokerId: "UPSTOX";
  readonly isMockAdapter: boolean;
  checkAuthStatus(nowMs?: number): {
    connected: boolean;
    authenticated: boolean;
    tokenExpired: boolean;
    expiresAt: number | null;
    reason: string;
  };
  verifyAccountIdentity(): Promise<BrokerAccountIdentity>;
  checkCapabilities(): Promise<BrokerCapabilityReport>;
  getMargins(): Promise<{ ok: boolean; margin?: BrokerMarginInfo; error?: string }>;
  placeOrder(req: BrokerOrderRequest): Promise<BrokerOrderResult>;
  modifyOrder(
    brokerOrderId: string,
    patch: { quantity?: number; price?: number; orderType?: OrderType },
  ): Promise<BrokerOrderResult>;
  cancelOrder(brokerOrderId: string): Promise<BrokerOrderResult>;
  getOrderStatus(brokerOrderId: string): Promise<BrokerOrderResult>;
  getPositions(): Promise<{ ok: boolean; positions: BrokerPositionRecord[]; error?: string }>;
  reconcileOrdersAndPositions(expectedSymbols?: string[]): Promise<BrokerReconciliationResult>;
  healthCheck(): Promise<{ healthy: boolean; latencyMs: number; message: string }>;
}

export type TradingAccessState =
  | "PAPER_TRADING"
  | "LIVE_TRADING_LOCKED"
  | "LIVE_TRADING_AUTHORISED";

export type AdminLiveUnlockRequirementId =
  | "ADMIN_SESSION"
  | "STRONG_ADMIN_VERIFICATION"
  | "EXPLICIT_REAL_MONEY_CONFIRMATION"
  | "BROKER_API_CONNECTED"
  | "BROKER_ACCOUNT_AUTHORISED"
  | "ACCOUNT_OWNERSHIP_CONFIRMED"
  | "RISK_CONFIG_COMPLETE"
  | "REGULATORY_RESTRICTIONS_VERIFIED"
  | "BROKER_CONNECTIVITY_TEST"
  | "RISK_ENGINE_TEST"
  | "AUDIT_RECORD_READY";

export interface AdminLiveUnlockCheck {
  id: AdminLiveUnlockRequirementId;
  step: number;
  label: string;
  passed: boolean;
  required: true;
  detail: string;
  checkedAt: number;
}

export interface LiveUnlockTestResult {
  passed: boolean;
  checkedAt: number;
  latencyMs: number;
  message: string;
  details: Record<string, unknown>;
}

export interface AdminLiveUnlockRequest {
  adminPasswordVerified: boolean;
  confirmRealMoneyLossRisk: boolean;
  confirmAccountOwnership: boolean;
  confirmRegulatoryCompliance: boolean;
  reason?: string;
}

export interface LiveGateCheck {
  id:
    | "BROKER_CONNECTED"
    | "AUTH_TOKEN_VALID"
    | "IDENTITY_VERIFIED"
    | "CAPABILITIES_VERIFIED"
    | "RECONCILIATION_VERIFIED"
    | "RISK_LIMITS_CONFIGURED"
    | "SAFETY_POLICY_UNLOCKED"
    | "OWNER_EXPLICIT_ACTIVATION";
  label: string;
  passed: boolean;
  detail: string;
}

export interface TradingModeAuditEntry {
  id: string;
  timestamp: number;
  action: string;
  mode: TradingMode;
  actor: string;
  allowed: boolean;
  reason: string;
}

export interface OperationalStateInput {
  sessionState: MarketSessionState;
  marketDataAvailable: boolean;
  brokerConnected: boolean;
  schedulerRunning: boolean;
  strategyActive: boolean;
  riskLimitReached: boolean;
  latestOrderStatus?: "REJECTED" | "PENDING" | "OPEN" | "COMPLETED" | "FILLED" | null;
}
