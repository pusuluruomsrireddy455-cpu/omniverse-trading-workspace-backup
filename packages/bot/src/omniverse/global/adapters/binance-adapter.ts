import type { Candle, Instrument, Timeframe } from "../../types.js";
import {
  ProviderFetchError,
  type GlobalMarketProviderAdapter,
  type HttpFetchFn,
  type RawProviderCandles,
  type RawProviderQuote,
} from "../types.js";

const BINANCE_BASE = "https://api.binance.com/api/v3";

const BINANCE_INTERVAL: Record<Timeframe, string> = {
  "5m": "5m",
  "15m": "15m",
  "1h": "1h",
  "4h": "4h",
  "1d": "1d",
};

function defaultFetch(timeoutMs = 4500): HttpFetchFn {
  return (url, init) =>
    fetch(url, {
      ...init,
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: "application/json", "User-Agent": "OmniverseTrading/1.0", ...(init?.headers || {}) },
    });
}

/**
 * Binance Public Market Data Adapter (keyless /api/v3/ticker/24hr and /api/v3/klines).
 * Never requires or sends API credentials. Classifies HTTP 451 regional blocks explicitly
 * so the router falls back immediately to CoinGecko.
 */
export class BinancePublicAdapter implements GlobalMarketProviderAdapter {
  readonly id = "binance" as const;
  readonly displayName = "Binance Public Market Data";
  readonly supportedClasses = ["CRYPTO"] as any;
  readonly requiresApiKey = false;
  private readonly fetchFn: HttpFetchFn;

  constructor(opts?: { fetchFn?: HttpFetchFn }) {
    this.fetchFn = opts?.fetchFn ?? defaultFetch();
  }

  isConfigured(): boolean {
    return true;
  }

  isEnabled(): boolean {
    return true;
  }

  supportsInstrument(instrument: Instrument): boolean {
    return instrument.marketClass === "CRYPTO";
  }

  private pairFor(instrument: Instrument): string {
    return instrument.providerMappings?.binance ?? instrument.providerSymbol;
  }

  private async getJson(path: string, params: Record<string, string>): Promise<unknown> {
    const qs = new URLSearchParams(params).toString();
    let res: Awaited<ReturnType<HttpFetchFn>>;
    try {
      res = await this.fetchFn(`${BINANCE_BASE}${path}?${qs}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: /timeout|abort/i.test(msg) ? "TIMEOUT" : "NETWORK_ERROR",
        message: `Binance public REST failed: ${msg}`,
      });
    }
    if (res.status === 451 || res.status === 403) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "GEO_RESTRICTED",
        httpStatus: res.status,
        message: `Binance public REST unavailable in this host region (HTTP ${res.status}).`,
        retryable: false,
      });
    }
    if (res.status === 429 || res.status === 418) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "RATE_LIMITED",
        httpStatus: res.status,
        message: `Binance rate limit (HTTP ${res.status}).`,
        retryable: false,
      });
    }
    if (!res.ok) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: res.status >= 500 ? "UPSTREAM_5XX" : "INVALID_RESPONSE",
        httpStatus: res.status,
        message: `Binance public REST returned HTTP ${res.status}.`,
      });
    }
    return res.json();
  }

  async fetchQuote(instrument: Instrument): Promise<RawProviderQuote> {
    const data = (await this.getJson("/ticker/24hr", { symbol: this.pairFor(instrument) })) as Record<string, unknown>;
    const price = Number(data?.lastPrice);
    if (!Number.isFinite(price) || price <= 0) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "INVALID_RESPONSE",
        message: "Binance /ticker/24hr missing valid lastPrice.",
        retryable: false,
      });
    }
    const closeTime = Number(data.closeTime);
    return {
      price,
      open: data.openPrice != null ? Number(data.openPrice) : null,
      high: data.highPrice != null ? Number(data.highPrice) : null,
      low: data.lowPrice != null ? Number(data.lowPrice) : null,
      previousClose: data.prevClosePrice != null ? Number(data.prevClosePrice) : null,
      volume: data.volume != null ? Number(data.volume) : null,
      liquidityQuoteVolume: data.quoteVolume != null ? Number(data.quoteVolume) : null,
      currency: instrument.quoteCurrency,
      eventTimestamp: Number.isFinite(closeTime) && closeTime > 0 ? closeTime : Date.now(),
      classification: "LIVE",
      dataSource: "Binance Public Market Data /api/v3/ticker/24hr (keyless)",
      marketStatus: "OPEN",
    };
  }

  async fetchCandles(instrument: Instrument, timeframe: Timeframe, limit: number): Promise<RawProviderCandles> {
    const rows = await this.getJson("/klines", {
      symbol: this.pairFor(instrument),
      interval: BINANCE_INTERVAL[timeframe],
      limit: String(Math.min(Math.max(limit, 20), 500)),
    });
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "INVALID_RESPONSE",
        message: "Malformed Binance /klines response.",
        retryable: false,
      });
    }
    const candles: Candle[] = rows
      .filter((r): r is (string | number)[] => Array.isArray(r) && r.length >= 6)
      .map((r) => ({
        timestamp: Number(r[0]),
        open: Number(r[1]),
        high: Number(r[2]),
        low: Number(r[3]),
        close: Number(r[4]),
        volume: Number(r[5]),
      }));
    return {
      candles,
      currency: instrument.quoteCurrency,
      classification: "LIVE",
      dataSource: "Binance Public Market Data /api/v3/klines (keyless)",
      marketStatus: "OPEN",
    };
  }
}
