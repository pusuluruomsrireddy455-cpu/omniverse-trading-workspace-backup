import type { Candle, Instrument, MarketSessionState, Timeframe } from "../../types.js";
import {
  ProviderFetchError,
  type GlobalMarketProviderAdapter,
  type HttpFetchFn,
  type RawProviderCandles,
  type RawProviderQuote,
} from "../types.js";

const YAHOO_INTERVAL: Record<Timeframe, { interval: string; range: string }> = {
  "5m": { interval: "5m", range: "5d" },
  "15m": { interval: "15m", range: "1mo" },
  "1h": { interval: "60m", range: "1mo" },
  "4h": { interval: "60m", range: "3mo" },
  "1d": { interval: "1d", range: "1y" },
};

function defaultFetch(timeoutMs = 5000): HttpFetchFn {
  return (url, init) =>
    fetch(url, {
      ...init,
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 OmniverseTrading/1.0", ...(init?.headers || {}) },
    });
}

function aggregate4h(candles: Candle[]): Candle[] {
  const bucketMs = 4 * 3_600_000;
  const buckets = new Map<number, Candle>();
  for (const c of candles) {
    const start = Math.floor(c.timestamp / bucketMs) * bucketMs;
    const prev = buckets.get(start);
    if (!prev) buckets.set(start, { ...c, timestamp: start });
    else {
      prev.high = Math.max(prev.high, c.high);
      prev.low = Math.min(prev.low, c.low);
      prev.close = c.close;
      prev.volume += c.volume;
    }
  }
  return Array.from(buckets.values()).sort((a, b) => a.timestamp - b.timestamp);
}

/**
 * Existing Yahoo Finance Public Chart Feed Adapter (Always labeled DELAYED, never LIVE).
 * Covers NSE (.NS), BSE (.BO), Indian & Global indices, US/UK/EU/Asia equities, Forex (=X),
 * and Commodities (GC=F, SI=F, CL=F, BZ=F, NG=F).
 */
export class YahooFinanceAdapter implements GlobalMarketProviderAdapter {
  readonly id = "yahoo" as const;
  readonly displayName = "Yahoo Finance Public Chart (Delayed)";
  readonly supportedClasses = ["NSE_BSE", "INTL_EQUITIES", "FOREX", "COMMODITIES"] as any;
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
    return instrument.marketClass !== "CRYPTO";
  }

  private tickerFor(instrument: Instrument): string {
    return instrument.providerMappings?.yahoo ?? instrument.providerSymbol;
  }

  private async fetchChart(instrument: Instrument, timeframe: Timeframe) {
    const cfg = YAHOO_INTERVAL[timeframe];
    const ticker = this.tickerFor(instrument);
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?interval=${encodeURIComponent(cfg.interval)}&range=${encodeURIComponent(cfg.range)}`;
    let res: Awaited<ReturnType<HttpFetchFn>>;
    try {
      res = await this.fetchFn(url);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: /timeout|abort/i.test(msg) ? "TIMEOUT" : "NETWORK_ERROR",
        message: `Yahoo Finance chart feed failed: ${msg}`,
      });
    }
    if (res.status === 429) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "RATE_LIMITED",
        httpStatus: 429,
        message: "Yahoo Finance HTTP 429 rate limit.",
        retryable: false,
      });
    }
    if (!res.ok) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: res.status >= 500 ? "UPSTREAM_5XX" : "INVALID_RESPONSE",
        httpStatus: res.status,
        message: `Yahoo Finance returned HTTP ${res.status}.`,
      });
    }
    const data = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            currency?: string;
            marketState?: string;
            regularMarketPrice?: number;
            regularMarketTime?: number;
            chartPreviousClose?: number;
          };
          timestamp?: number[];
          indicators?: {
            quote?: Array<{
              open?: (number | null)[];
              high?: (number | null)[];
              low?: (number | null)[];
              close?: (number | null)[];
              volume?: (number | null)[];
            }>;
          };
        }>;
      };
    };
    const result = data.chart?.result?.[0];
    const timestamps = result?.timestamp ?? [];
    const quote = result?.indicators?.quote?.[0];
    if (!result || !quote || timestamps.length === 0) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "INVALID_RESPONSE",
        message: `Yahoo Finance returned empty OHLCV series for ${ticker}.`,
        retryable: false,
      });
    }
    const st = result.meta?.marketState?.toUpperCase();
    const marketStatus: MarketSessionState =
      st === "REGULAR"
        ? "OPEN"
        : st === "PRE" || st === "PREPRE"
          ? "PRE_OPEN"
          : st === "POST" || st === "POSTPOST"
            ? "POST_CLOSE"
            : st === "CLOSED"
              ? "CLOSED"
              : "UNKNOWN";
    const candles: Candle[] = [];
    for (let i = 0; i < timestamps.length; i += 1) {
      const o = quote.open?.[i];
      const h = quote.high?.[i];
      const l = quote.low?.[i];
      const c = quote.close?.[i];
      const v = quote.volume?.[i] ?? 0;
      if (o == null || h == null || l == null || c == null) continue;
      candles.push({
        timestamp: timestamps[i]! * 1000,
        open: Number(o),
        high: Number(h),
        low: Number(l),
        close: Number(c),
        volume: Number(v),
      });
    }
    if (candles.length === 0) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "INVALID_RESPONSE",
        message: `Yahoo Finance series contained only null bars for ${ticker}.`,
        retryable: false,
      });
    }
    return {
      candles,
      currency: result.meta?.currency || instrument.quoteCurrency,
      marketStatus,
      previousClose: result.meta?.chartPreviousClose ?? null,
      regularMarketPrice: result.meta?.regularMarketPrice ?? null,
      regularMarketTime: result.meta?.regularMarketTime ? result.meta.regularMarketTime * 1000 : null,
    };
  }

  async fetchQuote(instrument: Instrument): Promise<RawProviderQuote> {
    const tf: Timeframe = instrument.marketClass === "NSE_BSE" ? "5m" : "1d";
    const chart = await this.fetchChart(instrument, tf);
    const last = chart.candles[chart.candles.length - 1]!;
    const price = chart.regularMarketPrice && chart.regularMarketPrice > 0 ? chart.regularMarketPrice : last.close;
    return {
      price,
      open: last.open,
      high: last.high,
      low: last.low,
      previousClose: chart.previousClose,
      volume: last.volume,
      currency: chart.currency,
      eventTimestamp: chart.regularMarketTime ?? last.timestamp,
      classification: "DELAYED",
      dataSource: "Yahoo Finance Public Chart Feed (delayed, read-only)",
      marketStatus: chart.marketStatus,
    };
  }

  async fetchCandles(instrument: Instrument, timeframe: Timeframe, limit: number): Promise<RawProviderCandles> {
    const chart = await this.fetchChart(instrument, timeframe);
    const normalized = timeframe === "4h" ? aggregate4h(chart.candles) : chart.candles;
    return {
      candles: normalized.slice(-Math.min(Math.max(limit, 20), 500)),
      currency: chart.currency,
      classification: "DELAYED",
      dataSource: "Yahoo Finance Public Chart Feed (delayed, read-only)",
      marketStatus: chart.marketStatus,
    };
  }
}
