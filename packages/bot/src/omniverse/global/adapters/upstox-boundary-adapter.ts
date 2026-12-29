import type { Instrument, Timeframe, VerifiedQuote } from "../../types.js";
import {
  ProviderFetchError,
  type GlobalMarketProviderAdapter,
  type RawProviderCandles,
  type RawProviderQuote,
} from "../types.js";

/**
 * Clean Integration Boundary for Future Upstox Market-Data Connection (Phase 2).
 *
 * Strict safety rules:
 * - Kept OPTIONAL and DISABLED by default (`ENABLE_UPSTOX=false`).
 * - Does NOT require a Demat account for OMNIVERSE operation.
 * - NEVER places broker orders (read-only market-data boundary only).
 */
export class UpstoxBoundaryAdapter implements GlobalMarketProviderAdapter {
  readonly id = "upstox" as const;
  readonly displayName = "Upstox Market Data (Optional Boundary)";
  readonly supportedClasses = ["NSE_BSE"] as any;
  readonly requiresApiKey = true;
  readonly requiredEnvVar = "ENABLE_UPSTOX";
  private readonly envGetter: () => NodeJS.ProcessEnv;
  private brokerHook: ((instrument: Instrument) => Promise<VerifiedQuote | null>) | null = null;

  constructor(opts?: {
    envGetter?: () => NodeJS.ProcessEnv;
    brokerHook?: (instrument: Instrument) => Promise<VerifiedQuote | null>;
  }) {
    this.envGetter = opts?.envGetter ?? (() => process.env);
    this.brokerHook = opts?.brokerHook ?? null;
  }

  setBrokerHook(hook: (instrument: Instrument) => Promise<VerifiedQuote | null>) {
    this.brokerHook = hook;
  }

  isEnabled(env = this.envGetter()): boolean {
    return (env.ENABLE_UPSTOX || "false").trim().toLowerCase() === "true";
  }

  isConfigured(env = this.envGetter()): boolean {
    return (
      this.isEnabled(env) &&
      Boolean((env.UPSTOX_CLIENT_ID || "").trim()) &&
      Boolean((env.UPSTOX_CLIENT_SECRET || "").trim())
    );
  }

  supportsInstrument(instrument: Instrument): boolean {
    return instrument.marketClass === "NSE_BSE" && Boolean(instrument.brokerSymbols?.upstox);
  }

  async fetchQuote(instrument: Instrument): Promise<RawProviderQuote> {
    if (!this.isEnabled()) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "DISABLED_BY_CONFIG",
        message: "Upstox integration is disabled (ENABLE_UPSTOX=false).",
        retryable: false,
      });
    }
    if (!this.brokerHook) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "AUTH_MISSING",
        message: "Upstox OAuth read-only session is not connected.",
        retryable: false,
      });
    }
    const q = await this.brokerHook(instrument);
    if (!q || !Number.isFinite(q.price) || q.price <= 0) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "AUTH_MISSING",
        message: "Upstox read-only quote unavailable (no active OAuth token).",
        retryable: false,
      });
    }
    return {
      price: q.price,
      open: q.open,
      high: q.high,
      low: q.low,
      previousClose: q.previousClose,
      volume: q.volume,
      currency: q.currency,
      eventTimestamp: q.timestamp,
      classification: q.provenance === "LIVE" ? "LIVE" : "DELAYED",
      dataSource: q.provider,
      marketStatus: q.marketStatus,
    };
  }

  async fetchCandles(_instrument: Instrument, _timeframe: Timeframe, _limit: number): Promise<RawProviderCandles> {
    throw new ProviderFetchError({
      providerId: this.id,
      errorClass: "DISABLED_BY_CONFIG",
      message: "Upstox historical candles disabled while ENABLE_UPSTOX=false; falling back to free providers.",
      retryable: false,
    });
  }
}
