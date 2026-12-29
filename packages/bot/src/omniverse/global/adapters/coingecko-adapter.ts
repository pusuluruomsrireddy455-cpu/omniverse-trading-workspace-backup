import type { Candle, Instrument, Timeframe } from "../../types.js";
import { redactSecrets } from "../quota-and-circuit.js";
import {
  ProviderFetchError,
  type GlobalMarketProviderAdapter,
  type HttpFetchFn,
  type RawProviderCandles,
  type RawProviderQuote,
} from "../types.js";

const CG_BASE = "https://api.coingecko.com/api/v3";

const DEFAULT_COIN_IDS: Record<string, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  SOL: "solana",
  XRP: "ripple",
  BNB: "binancecoin",
  ADA: "cardano",
};

const CG_DAYS_BY_TF: Record<Timeframe, string> = {
  "5m": "1",
  "15m": "1",
  "1h": "7",
  "4h": "30",
  "1d": "365",
};

function defaultFetch(timeoutMs = 6000): HttpFetchFn {
  return (url, init) =>
    fetch(url, {
      ...init,
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: "application/json", "User-Agent": "OmniverseTrading/1.0", ...(init?.headers || {}) },
    });
}

/**
 * CoinGecko API v3 Adapter (Public keyless OR Demo free API key via `x-cg-demo-api-key`).
 * Provides batch crypto quotes with market capitalisation, 24h liquidity volume, and OHLC history,
 * serving as an automatic zero-cost fallback when Binance returns regional HTTP 451.
 */
export class CoinGeckoAdapter implements GlobalMarketProviderAdapter {
  readonly id = "coingecko" as const;
  readonly displayName = "CoinGecko";
  readonly supportedClasses = ["CRYPTO"] as any;
  readonly requiresApiKey = false;
  readonly requiredEnvVar = "COINGECKO_API_KEY";
  private readonly fetchFn: HttpFetchFn;
  private readonly envGetter: () => NodeJS.ProcessEnv;

  constructor(opts?: { fetchFn?: HttpFetchFn; envGetter?: () => NodeJS.ProcessEnv }) {
    this.fetchFn = opts?.fetchFn ?? defaultFetch();
    this.envGetter = opts?.envGetter ?? (() => process.env);
  }

  isConfigured(): boolean {
    // Works keyless on public /api/v3 AND upgrades rate-limit headroom when COINGECKO_API_KEY is set
    return true;
  }

  isEnabled(): boolean {
    return true;
  }

  private coinIdFor(instrument: Instrument): string | null {
    if (instrument.marketClass !== "CRYPTO") return null;
    return instrument.providerMappings?.coingeckoId ?? DEFAULT_COIN_IDS[instrument.baseCurrency.toUpperCase()] ?? null;
  }

  supportsInstrument(instrument: Instrument): boolean {
    return Boolean(this.coinIdFor(instrument));
  }

  private async getJson(path: string, params: Record<string, string>): Promise<unknown> {
    const key = (this.envGetter().COINGECKO_API_KEY || "").trim();
    const headers: Record<string, string> = {};
    if (key) headers["x-cg-demo-api-key"] = key;
    const qs = new URLSearchParams(params).toString();
    let res: Awaited<ReturnType<HttpFetchFn>>;
    try {
      res = await this.fetchFn(`${CG_BASE}${path}?${qs}`, { headers });
    } catch (err) {
      const msg = redactSecrets(err instanceof Error ? err.message : String(err));
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: /timeout|abort/i.test(msg) ? "TIMEOUT" : "NETWORK_ERROR",
        message: `CoinGecko request failed: ${msg}`,
      });
    }
    if (res.status === 429) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "RATE_LIMITED",
        httpStatus: 429,
        message: "CoinGecko HTTP 429 rate limit.",
        retryable: false,
      });
    }
    if (res.status === 401 || res.status === 403) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "AUTH_INVALID",
        httpStatus: res.status,
        message: `CoinGecko returned HTTP ${res.status}.`,
        retryable: false,
      });
    }
    if (!res.ok) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: res.status >= 500 ? "UPSTREAM_5XX" : "INVALID_RESPONSE",
        httpStatus: res.status,
        message: `CoinGecko returned HTTP ${res.status}.`,
      });
    }
    return res.json();
  }

  async fetchBatchQuotes(instruments: Instrument[]): Promise<Map<string, RawProviderQuote>> {
    const byId = new Map<string, Instrument[]>();
    for (const inst of instruments) {
      const cid = this.coinIdFor(inst);
      if (!cid) continue;
      const list = byId.get(cid) ?? [];
      list.push(inst);
      byId.set(cid, list);
    }
    const out = new Map<string, RawProviderQuote>();
    if (byId.size === 0) return out;
    const data = await this.getJson("/coins/markets", {
      vs_currency: "usd",
      ids: Array.from(byId.keys()).join(","),
      sparkline: "false",
    });
    if (!Array.isArray(data)) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "INVALID_RESPONSE",
        message: "CoinGecko /coins/markets did not return an array.",
        retryable: false,
      });
    }
    for (const item of data as Array<Record<string, unknown>>) {
      const id = typeof item.id === "string" ? item.id : "";
      const targets = byId.get(id);
      if (!targets) continue;
      const price = Number(item.current_price);
      if (!Number.isFinite(price) || price <= 0) continue;
      const ts = typeof item.last_updated === "string" ? Date.parse(item.last_updated) : Date.now();
      const raw: RawProviderQuote = {
        price,
        high: item.high_24h != null ? Number(item.high_24h) : null,
        low: item.low_24h != null ? Number(item.low_24h) : null,
        volume: item.total_volume != null ? Number(item.total_volume) : null,
        marketCap: item.market_cap != null ? Number(item.market_cap) : null,
        liquidityQuoteVolume: item.total_volume != null ? Number(item.total_volume) : null,
        currency: "USD",
        eventTimestamp: Number.isFinite(ts) ? ts : Date.now(),
        classification: "LIVE",
        dataSource: "CoinGecko /coins/markets (24/7 crypto market cap & liquidity)",
        marketStatus: "OPEN",
      };
      for (const inst of targets) out.set(inst.symbol, raw);
    }
    return out;
  }

  async fetchQuote(instrument: Instrument): Promise<RawProviderQuote> {
    const batch = await this.fetchBatchQuotes([instrument]);
    const hit = batch.get(instrument.symbol);
    if (!hit) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "INVALID_RESPONSE",
        message: `CoinGecko returned no quote for ${instrument.symbol}.`,
        retryable: false,
      });
    }
    return hit;
  }

  async fetchCandles(instrument: Instrument, timeframe: Timeframe, limit: number): Promise<RawProviderCandles> {
    const cid = this.coinIdFor(instrument);
    if (!cid) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "SYMBOL_UNSUPPORTED",
        message: `CoinGecko coin ID missing for ${instrument.symbol}.`,
        retryable: false,
      });
    }
    const data = await this.getJson(`/coins/${encodeURIComponent(cid)}/ohlc`, {
      vs_currency: "usd",
      days: CG_DAYS_BY_TF[timeframe],
    });
    if (!Array.isArray(data) || data.length === 0) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "INVALID_RESPONSE",
        message: "CoinGecko /ohlc returned empty candle array.",
        retryable: false,
      });
    }
    const candles: Candle[] = data
      .filter((r): r is number[] => Array.isArray(r) && r.length >= 5)
      .map((r) => ({
        timestamp: Number(r[0]),
        open: Number(r[1]),
        high: Number(r[2]),
        low: Number(r[3]),
        close: Number(r[4]),
        volume: 0, // CoinGecko /ohlc endpoint provides [timestamp, open, high, low, close]
      }))
      .slice(-limit);
    return {
      candles,
      currency: "USD",
      classification: "LIVE",
      dataSource: "CoinGecko /coins/{id}/ohlc (public crypto OHLC)",
      marketStatus: "OPEN",
    };
  }
}
