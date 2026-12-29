import type { Candle, Instrument, Timeframe } from "../../types.js";
import { redactSecrets } from "../quota-and-circuit.js";
import {
  ProviderFetchError,
  type GlobalMarketProviderAdapter,
  type HttpFetchFn,
  type RawProviderCandles,
  type RawProviderQuote,
} from "../types.js";

const AV_BASE = "https://www.alphavantage.co/query";

const AV_COMMODITY_FN: Record<string, string> = {
  "WTI/USD": "WTI",
  "BRENT/USD": "BRENT",
  "NATGAS/USD": "NATURAL_GAS",
};

function defaultFetch(timeoutMs = 6000): HttpFetchFn {
  return (url, init) =>
    fetch(url, {
      ...init,
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: "application/json", "User-Agent": "OmniverseTrading/1.0", ...(init?.headers || {}) },
    });
}

function aggregateCandles(candles: Candle[], bucketMs: number): Candle[] {
  if (candles.length === 0) return [];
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
 * Alpha Vantage Official Free-Tier Adapter (Priority #1 when ALPHAVANTAGE_API_KEY is configured).
 * Supports US/International equities & ETFs, BSE/Indian tickers where supported, Forex, Crypto daily,
 * and WTI / Brent / Natural Gas / XAU / XAG commodities.
 */
export class AlphaVantageAdapter implements GlobalMarketProviderAdapter {
  readonly id = "alphavantage" as const;
  readonly displayName = "Alpha Vantage";
  readonly supportedClasses = ["INTL_EQUITIES", "FOREX", "COMMODITIES", "CRYPTO", "NSE_BSE"] as const satisfies never[] extends never ? any : never;
  readonly requiresApiKey = true;
  readonly requiredEnvVar = "ALPHAVANTAGE_API_KEY";
  private readonly fetchFn: HttpFetchFn;
  private readonly envGetter: () => NodeJS.ProcessEnv;

  constructor(opts?: { fetchFn?: HttpFetchFn; envGetter?: () => NodeJS.ProcessEnv }) {
    this.fetchFn = opts?.fetchFn ?? defaultFetch();
    this.envGetter = opts?.envGetter ?? (() => process.env);
  }

  private apiKey(): string {
    return (this.envGetter().ALPHAVANTAGE_API_KEY || "").trim();
  }

  isConfigured(env = this.envGetter()): boolean {
    return Boolean((env.ALPHAVANTAGE_API_KEY || "").trim());
  }

  isEnabled(): boolean {
    return true;
  }

  supportsInstrument(instrument: Instrument): boolean {
    if (instrument.segment === "INDEX") return false; // Free Alpha Vantage does not serve ^NSEI / ^GSPC cash index tickers
    if (instrument.marketClass === "COMMODITIES") {
      return Boolean(AV_COMMODITY_FN[instrument.symbol] || instrument.symbol === "XAU/USD" || instrument.symbol === "XAG/USD");
    }
    return true;
  }

  private symbolFor(instrument: Instrument): string {
    if (instrument.providerMappings?.alphaVantage) return instrument.providerMappings.alphaVantage;
    if (instrument.marketClass === "NSE_BSE") {
      // Alpha Vantage supports BSE symbols via .BSE suffix (e.g., RELIANCE.BSE)
      const base = instrument.tradingsymbol || instrument.symbol.replace(/\.(NS|BO)$/i, "");
      return `${base}.BSE`;
    }
    return instrument.providerSymbol;
  }

  private async getJson(params: Record<string, string>): Promise<Record<string, unknown>> {
    const key = this.apiKey();
    if (!key) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "AUTH_MISSING",
        message: "ALPHAVANTAGE_API_KEY is not configured.",
        retryable: false,
      });
    }
    const qs = new URLSearchParams({ ...params, apikey: key }).toString();
    let res: Awaited<ReturnType<HttpFetchFn>>;
    try {
      res = await this.fetchFn(`${AV_BASE}?${qs}`);
    } catch (err) {
      const msg = redactSecrets(err instanceof Error ? err.message : String(err));
      const isTimeout = /timeout|abort/i.test(msg);
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: isTimeout ? "TIMEOUT" : "NETWORK_ERROR",
        message: `Alpha Vantage request failed: ${msg}`,
      });
    }
    if (res.status === 429) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "RATE_LIMITED",
        httpStatus: 429,
        message: "Alpha Vantage returned HTTP 429 rate limit.",
        retryable: false,
      });
    }
    if (!res.ok) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: res.status >= 500 ? "UPSTREAM_5XX" : "INVALID_RESPONSE",
        httpStatus: res.status,
        message: `Alpha Vantage returned HTTP ${res.status}.`,
      });
    }
    const data = (await res.json()) as unknown;
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "INVALID_RESPONSE",
        message: "Malformed JSON object from Alpha Vantage.",
        retryable: false,
      });
    }
    const obj = data as Record<string, unknown>;
    // Alpha Vantage returns HTTP 200 with "Note" or "Information" when rate-limited / free-tier capped!
    if (typeof obj.Note === "string" || typeof obj.Information === "string") {
      const notice = redactSecrets(String(obj.Note || obj.Information));
      const isDaily = /25 requests per day|daily|premium/i.test(notice);
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: isDaily ? "QUOTA_EXHAUSTED" : "RATE_LIMITED",
        message: `Alpha Vantage free-tier limit notice: ${notice.slice(0, 180)}`,
        retryable: false,
      });
    }
    if (typeof obj["Error Message"] === "string") {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "SYMBOL_UNSUPPORTED",
        message: `Alpha Vantage error: ${redactSecrets(String(obj["Error Message"])).slice(0, 160)}`,
        retryable: false,
      });
    }
    return obj;
  }

  async fetchQuote(instrument: Instrument): Promise<RawProviderQuote> {
    if (instrument.marketClass === "FOREX" || instrument.symbol === "XAU/USD" || instrument.symbol === "XAG/USD" || instrument.marketClass === "CRYPTO") {
      const from = instrument.baseCurrency;
      const to = instrument.marketClass === "CRYPTO" && instrument.quoteCurrency === "USDT" ? "USD" : instrument.quoteCurrency;
      const obj = await this.getJson({
        function: "CURRENCY_EXCHANGE_RATE",
        from_currency: from,
        to_currency: to,
      });
      const rateObj = obj["Realtime Currency Exchange Rate"] as Record<string, string> | undefined;
      if (!rateObj || !rateObj["5. Exchange Rate"]) {
        throw new ProviderFetchError({
          providerId: this.id,
          errorClass: "INVALID_RESPONSE",
          message: "Alpha Vantage CURRENCY_EXCHANGE_RATE missing exchange rate.",
          retryable: false,
        });
      }
      const price = Number(rateObj["5. Exchange Rate"]);
      const tsRaw = rateObj["6. Last Refreshed"] ? Date.parse(`${rateObj["6. Last Refreshed"]}Z`) : NaN;
      return {
        price,
        currency: to,
        eventTimestamp: Number.isFinite(tsRaw) ? tsRaw : Date.now(),
        classification: "DELAYED",
        dataSource: "Alpha Vantage CURRENCY_EXCHANGE_RATE (free tier)",
      };
    }

    if (instrument.marketClass === "COMMODITIES" && AV_COMMODITY_FN[instrument.symbol]) {
      const fn = AV_COMMODITY_FN[instrument.symbol]!;
      const obj = await this.getJson({ function: fn, interval: "daily" });
      const rows = Array.isArray(obj.data) ? (obj.data as Array<{ date?: string; value?: string }>) : [];
      const valid = rows.find((r) => r.value && r.value !== "." && Number.isFinite(Number(r.value)));
      if (!valid) {
        throw new ProviderFetchError({
          providerId: this.id,
          errorClass: "INVALID_RESPONSE",
          message: `Alpha Vantage ${fn} returned no valid observations.`,
          retryable: false,
        });
      }
      const ts = valid.date ? Date.parse(`${valid.date}T00:00:00Z`) : null;
      return {
        price: Number(valid.value),
        currency: "USD",
        eventTimestamp: ts && Number.isFinite(ts) ? ts : null,
        classification: "DELAYED",
        dataSource: `Alpha Vantage ${fn} Benchmark (free tier, daily)`,
      };
    }

    const sym = this.symbolFor(instrument);
    const obj = await this.getJson({ function: "GLOBAL_QUOTE", symbol: sym });
    const gq = obj["Global Quote"] as Record<string, string> | undefined;
    if (!gq || !gq["05. price"]) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "INVALID_RESPONSE",
        message: `Alpha Vantage GLOBAL_QUOTE returned empty payload for ${sym}.`,
        retryable: false,
      });
    }
    const dayStr = gq["07. latest trading day"];
    const ts = dayStr ? Date.parse(`${dayStr}T16:00:00Z`) : null;
    return {
      price: Number(gq["05. price"]),
      open: gq["02. open"] ? Number(gq["02. open"]) : null,
      high: gq["03. high"] ? Number(gq["03. high"]) : null,
      low: gq["04. low"] ? Number(gq["04. low"]) : null,
      previousClose: gq["08. previous close"] ? Number(gq["08. previous close"]) : null,
      volume: gq["06. volume"] ? Number(gq["06. volume"]) : null,
      currency: instrument.quoteCurrency,
      eventTimestamp: ts && Number.isFinite(ts) ? ts : null,
      classification: "DELAYED",
      dataSource: "Alpha Vantage GLOBAL_QUOTE (free tier, delayed/EOD)",
    };
  }

  async fetchCandles(instrument: Instrument, timeframe: Timeframe, limit: number): Promise<RawProviderCandles> {
    if (instrument.marketClass === "COMMODITIES" && AV_COMMODITY_FN[instrument.symbol]) {
      const fn = AV_COMMODITY_FN[instrument.symbol]!;
      const obj = await this.getJson({ function: fn, interval: "daily" });
      const rows = Array.isArray(obj.data) ? (obj.data as Array<{ date?: string; value?: string }>) : [];
      const candles: Candle[] = rows
        .filter((r) => r.date && r.value && r.value !== "." && Number.isFinite(Number(r.value)))
        .map((r) => {
          const px = Number(r.value);
          return { timestamp: Date.parse(`${r.date}T00:00:00Z`), open: px, high: px, low: px, close: px, volume: 0 };
        })
        .sort((a, b) => a.timestamp - b.timestamp)
        .slice(-limit);
      return {
        candles,
        currency: "USD",
        classification: "HISTORICAL",
        dataSource: `Alpha Vantage ${fn} Daily Series`,
      };
    }

    if (instrument.marketClass === "FOREX") {
      const obj = await this.getJson({
        function: "FX_DAILY",
        from_symbol: instrument.baseCurrency,
        to_symbol: instrument.quoteCurrency,
        outputsize: "compact",
      });
      const series = obj["Time Series FX (Daily)"] as Record<string, Record<string, string>> | undefined;
      if (!series) {
        throw new ProviderFetchError({
          providerId: this.id,
          errorClass: "INVALID_RESPONSE",
          message: "Alpha Vantage FX_DAILY missing Time Series FX (Daily).",
          retryable: false,
        });
      }
      const candles: Candle[] = Object.entries(series)
        .map(([date, row]) => ({
          timestamp: Date.parse(`${date}T00:00:00Z`),
          open: Number(row["1. open"]),
          high: Number(row["2. high"]),
          low: Number(row["3. low"]),
          close: Number(row["4. close"]),
          volume: 0,
        }))
        .sort((a, b) => a.timestamp - b.timestamp)
        .slice(-limit);
      return {
        candles,
        currency: instrument.quoteCurrency,
        classification: "DELAYED",
        dataSource: "Alpha Vantage FX_DAILY (free tier)",
      };
    }

    if (instrument.marketClass === "CRYPTO") {
      const obj = await this.getJson({
        function: "DIGITAL_CURRENCY_DAILY",
        symbol: instrument.baseCurrency,
        market: "USD",
      });
      const series = obj["Time Series (Digital Currency Daily)"] as Record<string, Record<string, string>> | undefined;
      if (!series) {
        throw new ProviderFetchError({
          providerId: this.id,
          errorClass: "INVALID_RESPONSE",
          message: "Alpha Vantage DIGITAL_CURRENCY_DAILY missing series.",
          retryable: false,
        });
      }
      const candles: Candle[] = Object.entries(series)
        .map(([date, row]) => ({
          timestamp: Date.parse(`${date}T00:00:00Z`),
          open: Number(row["1. open"] ?? row["1a. open (USD)"]),
          high: Number(row["2. high"] ?? row["2a. high (USD)"]),
          low: Number(row["3. low"] ?? row["3a. low (USD)"]),
          close: Number(row["4. close"] ?? row["4a. close (USD)"]),
          volume: Number(row["5. volume"] ?? 0),
        }))
        .sort((a, b) => a.timestamp - b.timestamp)
        .slice(-limit);
      return {
        candles,
        currency: "USD",
        classification: "DELAYED",
        dataSource: "Alpha Vantage DIGITAL_CURRENCY_DAILY (free tier)",
      };
    }

    // Equities / ETFs: use TIME_SERIES_DAILY on free tier for 1d (or intraday when explicitly supported;
    // free-tier intraday premium restrictions are cleanly caught and routed to fallback providers).
    const sym = this.symbolFor(instrument);
    const useDaily = timeframe === "1d";
    const intervalMap: Record<Exclude<Timeframe, "1d">, string> = {
      "5m": "5min",
      "15m": "15min",
      "1h": "60min",
      "4h": "60min",
    };
    const obj = useDaily
      ? await this.getJson({ function: "TIME_SERIES_DAILY", symbol: sym, outputsize: "compact" })
      : await this.getJson({
          function: "TIME_SERIES_INTRADAY",
          symbol: sym,
          interval: intervalMap[timeframe],
          outputsize: "compact",
        });
    const seriesKey = useDaily ? "Time Series (Daily)" : `Time Series (${intervalMap[timeframe]})`;
    const series = obj[seriesKey] as Record<string, Record<string, string>> | undefined;
    if (!series) {
      throw new ProviderFetchError({
        providerId: this.id,
        errorClass: "INVALID_RESPONSE",
        message: `Alpha Vantage response missing ${seriesKey}.`,
        retryable: false,
      });
    }
    const rawCandles: Candle[] = Object.entries(series)
      .map(([dt, row]) => ({
        timestamp: Date.parse(dt.includes(" ") ? `${dt.replace(" ", "T")}Z` : `${dt}T16:00:00Z`),
        open: Number(row["1. open"]),
        high: Number(row["2. high"]),
        low: Number(row["3. low"]),
        close: Number(row["4. close"]),
        volume: Number(row["5. volume"] ?? 0),
      }))
      .sort((a, b) => a.timestamp - b.timestamp);
    const candles = (timeframe === "4h" ? aggregateCandles(rawCandles, 4 * 3_600_000) : rawCandles).slice(-limit);
    return {
      candles,
      currency: instrument.quoteCurrency,
      classification: "DELAYED",
      dataSource: `Alpha Vantage ${useDaily ? "TIME_SERIES_DAILY" : "TIME_SERIES_INTRADAY"} (free tier)`,
    };
  }
}
