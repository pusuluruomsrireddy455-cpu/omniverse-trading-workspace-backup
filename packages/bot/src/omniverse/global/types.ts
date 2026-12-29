import type {
  Candle,
  DataProvenance,
  Instrument,
  MarketClass,
  MarketSessionState,
  Timeframe,
} from "../types.js";

export type GlobalProviderId =
  | "alphavantage"
  | "twelvedata"
  | "coingecko"
  | "binance"
  | "yahoo"
  | "upstox";

export type ProviderErrorClass =
  | "NONE"
  | "AUTH_MISSING"
  | "AUTH_INVALID"
  | "RATE_LIMITED"
  | "QUOTA_EXHAUSTED"
  | "GEO_RESTRICTED"
  | "TIMEOUT"
  | "UPSTREAM_5XX"
  | "INVALID_RESPONSE"
  | "SYMBOL_UNSUPPORTED"
  | "DISABLED_BY_CONFIG"
  | "NETWORK_ERROR";

export class ProviderFetchError extends Error {
  readonly providerId: GlobalProviderId;
  readonly errorClass: ProviderErrorClass;
  readonly httpStatus?: number;
  readonly retryable: boolean;

  constructor(opts: {
    providerId: GlobalProviderId;
    errorClass: ProviderErrorClass;
    message: string;
    httpStatus?: number;
    retryable?: boolean;
  }) {
    super(opts.message);
    this.name = "ProviderFetchError";
    this.providerId = opts.providerId;
    this.errorClass = opts.errorClass;
    this.httpStatus = opts.httpStatus;
    this.retryable =
      opts.retryable ??
      (opts.errorClass === "TIMEOUT" || opts.errorClass === "UPSTREAM_5XX" || opts.errorClass === "NETWORK_ERROR");
  }
}

export type ValidationStatus = "VALID" | "DEGRADED" | "REJECTED";

export interface CanonicalQuoteQuality {
  score: number;
  missingFields: string[];
  outliersDetected: number;
  duplicatesRemoved: number;
  isStale: boolean;
  stalenessMs: number | null;
  sourceDiscrepancyPct: number | null;
  issues: string[];
}

export interface CanonicalMarketQuote {
  instrumentId: string;
  symbol: string;
  displayName: string;
  assetClass: MarketClass;
  exchange: string;
  exchangeTimezone: string;
  marketStatus: MarketSessionState;
  price: number;
  open: number | null;
  high: number | null;
  low: number | null;
  previousClose: number | null;
  changePct: number | null;
  currency: string;
  volume: number | null;
  marketCap: number | null;
  liquidityQuoteVolume: number | null;
  eventTimestamp: number | null;
  retrievalTimestamp: number;
  provider: GlobalProviderId | "deterministic-sim" | "none";
  dataSource: string;
  classification: DataProvenance;
  validationStatus: ValidationStatus;
  quality: CanonicalQuoteQuality;
}

export interface CanonicalCandleSeries {
  instrumentId: string;
  symbol: string;
  assetClass: MarketClass;
  exchange: string;
  exchangeTimezone: string;
  marketStatus: MarketSessionState;
  timeframe: Timeframe;
  currency: string;
  candles: Candle[];
  eventTimestamp: number | null;
  retrievalTimestamp: number;
  provider: GlobalProviderId | "deterministic-sim" | "none";
  dataSource: string;
  classification: DataProvenance;
  validationStatus: ValidationStatus;
  quality: CanonicalQuoteQuality;
}

export interface RawProviderQuote {
  price: number;
  open?: number | null;
  high?: number | null;
  low?: number | null;
  previousClose?: number | null;
  volume?: number | null;
  marketCap?: number | null;
  liquidityQuoteVolume?: number | null;
  currency: string;
  eventTimestamp: number | null;
  classification: "LIVE" | "DELAYED" | "HISTORICAL";
  dataSource: string;
  marketStatus?: MarketSessionState;
}

export interface RawProviderCandles {
  candles: Candle[];
  currency: string;
  classification: "LIVE" | "DELAYED" | "HISTORICAL";
  dataSource: string;
  marketStatus?: MarketSessionState;
}

export type HttpFetchFn = (url: string, init?: RequestInit) => Promise<{
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
  text?: () => Promise<string>;
}>;

export interface GlobalMarketProviderAdapter {
  readonly id: GlobalProviderId;
  readonly displayName: string;
  readonly supportedClasses: MarketClass[];
  readonly requiresApiKey: boolean;
  readonly requiredEnvVar?: string;
  isConfigured(env?: NodeJS.ProcessEnv): boolean;
  isEnabled(env?: NodeJS.ProcessEnv): boolean;
  supportsInstrument(instrument: Instrument): boolean;
  fetchQuote(instrument: Instrument): Promise<RawProviderQuote>;
  fetchCandles(instrument: Instrument, timeframe: Timeframe, limit: number): Promise<RawProviderCandles>;
  fetchBatchQuotes?(instruments: Instrument[]): Promise<Map<string, RawProviderQuote>>;
}

export interface ProviderQuotaSpec {
  providerId: GlobalProviderId;
  displayName: string;
  priority: number;
  freePlanSummary: string;
  minuteLimit: number;
  dailyLimit: number | null;
  monthlyLimit: number | null;
  softThrottleRatio: number; // e.g. 0.85 -> throttle background scans at 85%
  quoteTtlMs: number;
  candleTtlMs: number;
}

export type CircuitState = "CLOSED" | "OPEN" | "HALF_OPEN";

export interface ProviderRuntimeTelemetry {
  providerId: GlobalProviderId;
  displayName: string;
  configured: boolean;
  enabled: boolean;
  priority: number;
  freePlanSummary: string;
  circuitState: CircuitState;
  circuitCooldownUntil: number | null;
  consecutiveFailures: number;
  lastSuccessAt: number | null;
  lastErrorAt: number | null;
  lastErrorClass: ProviderErrorClass;
  lastErrorMessage: string | null;
  lastLatencyMs: number | null;
  usage: {
    minuteUsed: number;
    minuteLimit: number;
    dailyKey: string;
    dailyUsed: number;
    dailyLimit: number | null;
    monthlyKey: string;
    monthlyUsed: number;
    monthlyLimit: number | null;
    cachedHits: number;
    throttledCount: number;
    errorCount: number;
    softThrottled: boolean;
    quotaExhausted: boolean;
  };
}
