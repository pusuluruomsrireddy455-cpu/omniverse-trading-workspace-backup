/**
 * OMNIVERSE TRADING — Secure Broker Connection Centre Types.
 *
 * Strictly READ-ONLY MARKET DATA integration contract.
 * No live order placement, modification, or cancellation methods exist on BrokerAdapter.
 * PAPER_TRADING_ONLY=true remains permanently enforced.
 */

import type { Candle, DataProvenance, Instrument, Timeframe, VerifiedQuote } from "../types.js";

export type BrokerId = "ZERODHA_KITE" | "UPSTOX" | "DHAN";

export type BrokerConnectionState =
  | "NOT_CONFIGURED"
  | "DISCONNECTED"
  | "AUTH_REQUIRED"
  | "CONNECTED"
  | "TOKEN_EXPIRED"
  | "ERROR";

export type MarketDataPermissionState = "UNKNOWN" | "GRANTED" | "NOT_SUBSCRIBED" | "DENIED";

export interface BrokerMetadata {
  id: BrokerId;
  name: string;
  shortName: string;
  region: "INDIA";
  supportedExchanges: ("NSE" | "BSE")[];
  officialDocsUrl: string;
  authFlow: "OAUTH2_REDIRECT" | "CONSENT_OAUTH2";
  requiredEnvVars: string[];
  redirectUriEnvVar: string;
  supportsWebSocket: boolean;
  websocketNotes: string;
  marketDataPricing: string;
  sandboxAvailable: boolean;
  sandboxNotes: string;
  regulatoryNotes: string;
  tokenExpiryPolicy: string;
  readOnlyScope: "MARKET_DATA_ONLY (Live order placement permanently disabled in Omniverse)";
}

export interface BrokerDiagnosticEvent {
  timestamp: number;
  level: "INFO" | "WARN" | "ERROR";
  code: string;
  message: string;
}

export interface BrokerConnectionStatus {
  id: BrokerId;
  name: string;
  connectionState: BrokerConnectionState;
  credentialsConfigured: boolean;
  missingEnvVars: string[];
  authStatus: "AUTHENTICATED" | "UNAUTHENTICATED" | "EXPIRED" | "NOT_CONFIGURED";
  marketDataPermission: MarketDataPermissionState;
  lastSuccessfulSync: number | null;
  tokenExpiresAt: number | null;
  accountLabel: string | null; // Non-sensitive display label only (no tokens/keys/IDs exposed)
  lastError: string | null;
  diagnostics: BrokerDiagnosticEvent[];
  metadata: BrokerMetadata;
}

export interface BrokerTokenRecord {
  brokerId: BrokerId;
  accessToken: string;
  obtainedAt: number;
  expiresAt: number | null;
  accountLabel?: string;
}

export interface BrokerAdapter {
  readonly id: BrokerId;
  readonly metadata: BrokerMetadata;
  isConfigured(env: NodeJS.ProcessEnv): { configured: boolean; missingEnvVars: string[] };
  buildAuthorizationUrl(env: NodeJS.ProcessEnv, state: string): { ok: boolean; url?: string; error?: string };
  exchangeAuthorizationCode(
    env: NodeJS.ProcessEnv,
    params: { code?: string; requestToken?: string },
  ): Promise<{ ok: boolean; token?: BrokerTokenRecord; marketDataPermission?: MarketDataPermissionState; error?: string }>;
  fetchQuote(
    env: NodeJS.ProcessEnv,
    token: BrokerTokenRecord,
    instrument: Instrument,
  ): Promise<VerifiedQuote>;
  fetchHistoricalCandles(
    env: NodeJS.ProcessEnv,
    token: BrokerTokenRecord,
    instrument: Instrument,
    timeframe: Timeframe,
    limit: number,
  ): Promise<{ candles: Candle[]; provenance: DataProvenance; source: string }>;
  revokeToken?(env: NodeJS.ProcessEnv, token: BrokerTokenRecord): Promise<{ ok: boolean; message: string }>;
}
