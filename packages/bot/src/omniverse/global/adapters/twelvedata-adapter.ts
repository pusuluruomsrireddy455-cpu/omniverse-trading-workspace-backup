import type { Candle, Instrument, Timeframe } from "../../types.js";
import { redactSecrets } from "../quota-and-circuit.js";
import {
  ProviderFetchError,
  type GlobalMarketProviderAdapter,
  type HttpFetchFn,
  type RawProviderCandles,
  type RawProviderQuote,
} from "../types.js";

const TD_BASE = "https://api.twelvedata.com";

const TD_INTERVAL: Record<Timeframe, string> = {
  "5m": "5min",
  "15m": "15min",
  "1h": "1h",
  "4h": "4h",
  "1d": "1day",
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
 * Twelve Data Basic Free-Tier Adapter (800 credits/day, 8 credits/min).
 * Authenticates via `Authorization: apikey <TWELVEDATA_API_KEY>` header so the API key
 * never appears in request URLs.
 */
export class TwelveDataAdapter implements GlobalMarketProviderAdapter {
  readonly id = "twelvedata" as const;
  readonly displayName = "Twelve Data";
  readonly supportedClasses = ["INTL_EQUITIES", "FOREX", "COMMODITIES", "CRYPTO", "NSE_BSE"] as any;
  readonly requiresApiKey = true;
  readonly requiredEnvVar = "TWELVEDATA_API_KEY";
  private readonly fetchFn: HttpFetchFn;
  private readonly envGetter: () => NodeJS.ProcessEnv;

  constructor(opts?: { fetchFn?: HttpFetchFn; envGetter?: () => NodeJS.ProcessEnv }) {
    this.fetchFn = opts?.fetchFn ?? defaultFetch();
    this.envGetter = opts?.envGetter ?? (() => process.env);
  }

  private apiKey(): string {
    return (this.envGetter().TWELVEDATA_API_KEY || "").trim();
  }

  isConfigured(env = this.envGetter()): boolean {
    return Boolean((env.TWELVEDATA_API_KEY || "").trim());
  }

  isEnabled(): boolean {
    return true;
  }

  supportsInstrument(instrument: Instrument): boolean {
    return instrument.segment !== "INDEX";
  }

  private symbolFor(instrument: Instrument): string {
    if (instrument.providerMappings?.twelveData) return instrument.providerMappings.twelveData;
    if (instrument.marketClass === "FOREX" || instrument.marketClass === "COMMODITIES") return instrument.symbol;
    if (instrument.marketClass === "CRYPTO") return `${instrument.baseCurrency}/USD`;
    if (instrument.marketClass === "NSE_BSE") {
      const base = instrument.tradingsymbol || instrument.symbol.replace(/\.(NS|BO)$/i, "");
      return `${base}:${instrument.exchange === "BSE" ? "BSE" : "NSE"}`;
    }
    return instrument.symbol;
  }

  private async getJson(path: string, params: Record<string, string>): Promise<Record<string, unknown>> {
    const key = this.apiKey();
    if (!key) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "AUTH_MISSING",
        message: "TWELVEDATA_API_KEY is not configured.",
        retryable: false,
      });
    }
    const qs = new URLSearchParams(params).toString();
    let res: Awaited<ReturnType<HttpFetchFn>>;
    try {
      res = await this.fetchFn(`${TD_BASE}${path}?${qs}`, {
        headers: { Authorization: `apikey ${key}` },
      });
    } catch (err) {
      const msg = redactSecrets(err instanceof Error ? err.message : String(err));
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: /timeout|abort/i.test(msg) ? "TIMEOUT" : "NETWORK_ERROR",
        message: `Twelve Data request failed: ${msg}`,
      });
    }
    if (res.status === 401 || res.status === 403) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "AUTH_INVALID",
        httpStatus: res.status,
        message: `Twelve Data rejected credentials (HTTP ${res.status}).`,
        retryable: false,
      });
    }
    if (res.status === 429) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "RATE_LIMITED",
        httpStatus: 429,
        message: "Twelve Data HTTP 429 rate limit.",
        retryable: false,
      });
    }
    if (!res.ok) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: res.status >= 500 ? "UPSTREAM_5XX" : "INVALID_RESPONSE",
        httpStatus: res.status,
        message: `Twelve Data returned HTTP ${res.status}.`,
      });
    }
    const data = (await res.json()) as unknown;
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "INVALID_RESPONSE",
        message: "Malformed Twelve Data JSON response.",
        retryable: false,
      });
    }
    const obj = data as Record<string, unknown>;
    if (obj.status === "error") {
      const code = Number(obj.code || 0);
      const msg = redactSecrets(String(obj.message || "Twelve Data API error"));
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: code === 429 ? "RATE_LIMITED" : code === 401 ? "AUTH_INVALID" : "SYMBOL_UNSUPPORTED",
        httpStatus: code || 400,
        message: msg.slice(0, 180),
        retryable: false,
      });
    }
    return obj;
  }

  async fetchQuote(instrument: Instrument): Promise<RawProviderQuote> {
    const obj = await this.getJson("/quote", { symbol: this.symbolFor(instrument) });
    const price = Number(obj.close);
    if (!Number.isFinite(price) || price <= 0) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "INVALID_RESPONSE",
        message: "Twelve Data /quote missing valid close price.",
        retryable: false,
      });
    }
    const tsSec = Number(obj.timestamp);
    return {
      price,
      open: obj.open != null ? Number(obj.open) : null,
      high: obj.high != null ? Number(obj.high) : null,
      low: obj.low != null ? Number(obj.low) : null,
      previousClose: obj.previous_close != null ? Number(obj.previous_close) : null,
      volume: obj.volume != null ? Number(obj.volume) : null,
      currency: typeof obj.currency === "string" ? obj.currency : instrument.quoteCurrency,
      eventTimestamp: Number.isFinite(tsSec) && tsSec > 0 ? tsSec * 1000 : Date.now(),
      classification: "DELAYED",
      dataSource: "Twelve Data /quote (Basic free tier)",
      marketStatus: obj.is_market_open === true ? "OPEN" : obj.is_market_open === false ? "CLOSED" : "UNKNOWN",
    };
  }

  async fetchCandles(instrument: Instrument, timeframe: Timeframe, limit: number): Promise<RawProviderCandles> {
    const obj = await this.getJson("/time_series", {
      symbol: this.symbolFor(instrument),
      interval: TD_INTERVAL[timeframe],
      outputsize: String(Math.min(Math.max(limit, 30), 500)),
    });
    const values = Array.isArray(obj.values) ? (obj.values as Array<Record<string, string>>) : [];
    if (values.length === 0) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "INVALID_RESPONSE",
        message: "Twelve Data /time_series returned empty values array.",
        retryable: false,
      });
    }
    const meta = (obj.meta && typeof obj.meta === "object" ? obj.meta : {}) as Record<string, unknown>;
    const candles: Candle[] = values
      .map((row) => ({
        timestamp: Date.parse(row.datetime?.includes(" ") ? `${row.datetime.replace(" ", "T")}Z` : `${row.datetime}T00:00:00Z`),
        open: Number(row.open),
        high: Number(row.high),
        low: Number(row.low),
        close: Number(row.close),
        volume: Number(row.volume ?? 0),
      }))
      .sort((a, b) => a.timestamp - b.timestamp);
    return {
      candles,
      currency: typeof meta.currency === "string" ? meta.currency : instrument.quoteCurrency,
      classification: "DELAYED",
      dataSource: "Twelve Data /time_series (Basic free tier)",
    };
  }
}
