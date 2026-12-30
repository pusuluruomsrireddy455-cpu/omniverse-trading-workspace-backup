import type { Instrument, MarketClass, Timeframe, VerifiedQuote } from "../types.js";
import { AlphaVantageAdapter } from "./adapters/alphavantage-adapter.js";
import { BinancePublicAdapter } from "./adapters/binance-adapter.js";
import { CoinGeckoAdapter } from "./adapters/coingecko-adapter.js";
import { TwelveDataAdapter } from "./adapters/twelvedata-adapter.js";
import { UpstoxBoundaryAdapter } from "./adapters/upstox-boundary-adapter.js";
import { YahooFinanceAdapter } from "./adapters/yahoo-adapter.js";
import { MarketIntelligenceStore } from "./market-intelligence-store.js";
import {
  canonicalInstrumentId,
  convertCurrencyExplicit,
  detectGlobalMarketSession,
  detectSourceDiscrepancy,
  normalizeProviderCandles,
  normalizeProviderQuote,
} from "./normalizer.js";
import { ZeroCostApiCoordinator, redactSecrets, withProviderRetry } from "./quota-and-circuit.js";
import {
  ProviderFetchError,
  type CanonicalCandleSeries,
  type CanonicalMarketQuote,
  type GlobalMarketProviderAdapter,
  type GlobalProviderId,
  type ProviderErrorClass,
  type ProviderRuntimeTelemetry,
} from "./types.js";

export interface RouterFetchOptions {
  preferredProvider?: GlobalProviderId;
  backgroundScan?: boolean;
  bypassCache?: boolean;
  now?: number;
}

export class MultiProviderMarketRouter {
  readonly coordinator: ZeroCostApiCoordinator;
  readonly store: MarketIntelligenceStore;
  readonly upstoxAdapter: UpstoxBoundaryAdapter;
  private readonly adapters = new Map<GlobalProviderId, GlobalMarketProviderAdapter>();

  constructor(opts?: {
    coordinator?: ZeroCostApiCoordinator;
    store?: MarketIntelligenceStore;
    adapters?: GlobalMarketProviderAdapter[];
    envGetter?: () => NodeJS.ProcessEnv;
  }) {
    this.coordinator = opts?.coordinator ?? new ZeroCostApiCoordinator();
    this.store = opts?.store ?? new MarketIntelligenceStore();
    this.upstoxAdapter = new UpstoxBoundaryAdapter();
    const envGetter = opts?.envGetter ?? (() => process.env);

    const list = opts?.adapters ?? [
      new AlphaVantageAdapter({ envGetter }),
      new TwelveDataAdapter({ envGetter }),
      new BinancePublicAdapter(),
      new CoinGeckoAdapter({ envGetter }),
      new YahooFinanceAdapter(),
      this.upstoxAdapter,
    ];
    for (const a of list) {
      this.adapters.set(a.id, a);
    }
  }

  setBrokerQuoteHook(hook: (instrument: Instrument) => Promise<VerifiedQuote | null>) {
    this.upstoxAdapter.setBrokerHook(hook);
  }

  getAdapter(id: GlobalProviderId): GlobalMarketProviderAdapter | undefined {
    return this.adapters.get(id);
  }

  /**
   * Priority ordering per asset class:
   * - Alpha Vantage is Priority #1 for INTL_EQUITIES, FOREX, and COMMODITIES (and on-demand NSE/BSE equities)
   *   whenever ALPHAVANTAGE_API_KEY is configured.
   * - During continuous 24/7 background scans, higher-quota free feeds run first so the 25/day Alpha Vantage
   *   free budget is preserved for priority refreshes and user queries.
   */
  getPriorityChain(instrument: Instrument, opts?: RouterFetchOptions): GlobalProviderId[] {
    if (opts?.preferredProvider) {
      const rest = this.defaultChain(instrument.marketClass, Boolean(opts.backgroundScan)).filter(
        (p) => p !== opts.preferredProvider,
      );
      return [opts.preferredProvider, ...rest];
    }
    return this.defaultChain(instrument.marketClass, Boolean(opts?.backgroundScan));
  }

  private defaultChain(marketClass: MarketClass, backgroundScan: boolean): GlobalProviderId[] {
    switch (marketClass) {
      case "CRYPTO":
        return ["binance", "coingecko", "twelvedata", "alphavantage"];
      case "NSE_BSE":
        return backgroundScan
          ? ["upstox", "yahoo", "twelvedata", "alphavantage"]
          : ["upstox", "alphavantage", "twelvedata", "yahoo"];
      case "INTL_EQUITIES":
      case "FOREX":
      case "COMMODITIES":
        return backgroundScan
          ? ["twelvedata", "yahoo", "alphavantage"]
          : ["alphavantage", "twelvedata", "yahoo"];
    }
  }

  getAllTelemetry(now = Date.now()): ProviderRuntimeTelemetry[] {
    const order: GlobalProviderId[] = ["alphavantage", "twelvedata", "coingecko", "binance", "yahoo", "upstox"];
    return order.map((id) => {
      const ad = this.adapters.get(id);
      return this.coordinator.getTelemetry(
        id,
        {
          configured: ad ? ad.isConfigured() : false,
          enabled: ad ? ad.isEnabled() : false,
        },
        now,
      );
    });
  }

  async fetchCanonicalQuote(instrument: Instrument, opts?: RouterFetchOptions): Promise<CanonicalMarketQuote> {
    const now = opts?.now ?? Date.now();
    const cacheKey = `quote:${instrument.symbol}`;

    if (!opts?.bypassCache) {
      const cached = this.coordinator.getCachedQuote<CanonicalMarketQuote>(cacheKey, false, now);
      if (cached) {
        if (cached.hit.provider !== "none" && cached.hit.provider !== "deterministic-sim") {
          this.coordinator.recordCacheHit(cached.hit.provider, now);
        }
        return {
          ...cached.hit,
          classification: "CACHED",
          retrievalTimestamp: now,
        };
      }
    }

    const chain = this.getPriorityChain(instrument, opts);
    const errors: string[] = [];

    for (const providerId of chain) {
      const adapter = this.adapters.get(providerId);
      if (!adapter || !adapter.isEnabled() || !adapter.isConfigured() || !adapter.supportsInstrument(instrument)) {
        continue;
      }
      const gate = this.coordinator.canDispatch(providerId, { backgroundScan: opts?.backgroundScan, now });
      if (!gate.allowed) {
        errors.push(`${providerId}: ${gate.reason}`);
        continue;
      }

      const started = performance.now();
      this.coordinator.recordDispatch(providerId, 1, now);
      try {
        const raw = await withProviderRetry(() => adapter.fetchQuote(instrument));
        const normalized = normalizeProviderQuote(instrument, providerId, raw, { now });
        if (normalized.validationStatus === "REJECTED") {
          this.coordinator.recordFailure(providerId, "INVALID_RESPONSE", normalized.quality.issues.join("; "), now);
          await this.store.recordQualityEvent({
            symbol: instrument.symbol,
            provider: providerId,
            eventType: "INVALID_RESPONSE",
            severity: "CRITICAL",
            details: normalized.quality.issues.join("; ") || "Rejected malformed quote.",
            detectedAt: now,
          });
          errors.push(`${providerId}: rejected invalid quote`);
          continue;
        }
        this.coordinator.recordSuccess(providerId, performance.now() - started, now);
        this.coordinator.setCachedQuote(providerId, cacheKey, normalized, now);
        await this.store.recordQuote(normalized);
        await this.store.recordProviderTelemetry(
          this.coordinator.getTelemetry(providerId, { configured: adapter.isConfigured(), enabled: adapter.isEnabled() }, now),
        );
        return normalized;
      } catch (err) {
        const cls: ProviderErrorClass = err instanceof ProviderFetchError ? err.errorClass : "NETWORK_ERROR";
        const msg = redactSecrets(err instanceof Error ? err.message : String(err));
        this.coordinator.recordFailure(providerId, cls, msg, now);
        await this.store.recordProviderTelemetry(
          this.coordinator.getTelemetry(providerId, { configured: adapter.isConfigured(), enabled: adapter.isEnabled() }, now),
        );
        errors.push(`${providerId} (${cls}): ${msg}`);
      }
    }

    // Safe degradation when free quotas are exhausted or providers fail: serve stale cache labeled CACHED
    const stale = this.coordinator.getCachedQuote<CanonicalMarketQuote>(cacheKey, true, now);
    if (stale) {
      return {
        ...stale.hit,
        classification: "CACHED",
        validationStatus: "DEGRADED",
        retrievalTimestamp: now,
        quality: {
          ...stale.hit.quality,
          issues: [...stale.hit.quality.issues, "All live/delayed feeds unavailable or throttled; serving stale CACHED quote."],
        },
      };
    }

    const sessionInfo = detectGlobalMarketSession(instrument, now);
    return {
      instrumentId: canonicalInstrumentId(instrument),
      symbol: instrument.symbol,
      displayName: instrument.displayName,
      assetClass: instrument.marketClass,
      exchange: instrument.exchange ?? instrument.venue,
      exchangeTimezone: sessionInfo.timezone,
      marketStatus: sessionInfo.session,
      price: 0,
      open: null,
      high: null,
      low: null,
      previousClose: null,
      changePct: null,
      currency: instrument.quoteCurrency,
      volume: null,
      marketCap: null,
      liquidityQuoteVolume: null,
      eventTimestamp: null,
      retrievalTimestamp: now,
      provider: "none",
      dataSource: errors.join(" | ").slice(0, 260) || "No configured provider available",
      classification: "UNAVAILABLE",
      validationStatus: "REJECTED",
      quality: {
        score: 0,
        missingFields: ["price"],
        outliersDetected: 0,
        duplicatesRemoved: 0,
        isStale: true,
        stalenessMs: null,
        sourceDiscrepancyPct: null,
        issues: errors.length > 0 ? errors : ["No configured provider available for instrument."],
      },
    };
  }

  /**
   * Batch crypto quote fetch (conserves free API credits via CoinGecko /coins/markets 1-call batch).
   */
  async fetchCryptoMarketTable(instruments: Instrument[], now = Date.now()): Promise<CanonicalMarketQuote[]> {
    const cryptoInsts = instruments.filter((i) => i.marketClass === "CRYPTO");
    const cg = this.adapters.get("coingecko");
    if (cg?.fetchBatchQuotes && cg.isEnabled() && this.coordinator.canDispatch("coingecko", { now }).allowed) {
      const started = performance.now();
      this.coordinator.recordDispatch("coingecko", 1, now);
      try {
        const batch = await cg.fetchBatchQuotes(cryptoInsts);
        this.coordinator.recordSuccess("coingecko", performance.now() - started, now);
        const results: CanonicalMarketQuote[] = [];
        for (const inst of cryptoInsts) {
          const raw = batch.get(inst.symbol);
          if (raw) {
            const norm = normalizeProviderQuote(inst, "coingecko", raw, { now });
            this.coordinator.setCachedQuote("coingecko", `quote:${inst.symbol}`, norm, now);
            await this.store.recordQuote(norm);
            results.push(norm);
          } else {
            results.push(await this.fetchCanonicalQuote(inst, { now }));
          }
        }
        return results;
      } catch (err) {
        const cls: ProviderErrorClass = err instanceof ProviderFetchError ? err.errorClass : "NETWORK_ERROR";
        this.coordinator.recordFailure("coingecko", cls, err instanceof Error ? err.message : String(err), now);
      }
    }
    const out: CanonicalMarketQuote[] = [];
    for (const inst of cryptoInsts) out.push(await this.fetchCanonicalQuote(inst, { now }));
    return out;
  }

  async fetchCanonicalCandles(
    instrument: Instrument,
    timeframe: Timeframe,
    limit: number,
    opts?: RouterFetchOptions,
  ): Promise<CanonicalCandleSeries> {
    const now = opts?.now ?? Date.now();
    const cacheKey = `candles:${instrument.symbol}:${timeframe}`;

    if (!opts?.bypassCache) {
      const cached = this.coordinator.getCachedCandles<Omit<CanonicalCandleSeries, "candles">>(cacheKey, false, now);
      if (cached && cached.candles.length >= Math.min(limit, 20)) {
        if (cached.meta.provider !== "none" && cached.meta.provider !== "deterministic-sim") {
          this.coordinator.recordCacheHit(cached.meta.provider, now);
        }
        return {
          ...cached.meta,
          candles: cached.candles.slice(-limit),
          classification: "CACHED",
          retrievalTimestamp: now,
        };
      }
    }

    const chain = this.getPriorityChain(instrument, opts);
    const errors: string[] = [];

    for (const providerId of chain) {
      const adapter = this.adapters.get(providerId);
      if (!adapter || !adapter.isEnabled() || !adapter.isConfigured() || !adapter.supportsInstrument(instrument)) {
        continue;
      }
      const gate = this.coordinator.canDispatch(providerId, { backgroundScan: opts?.backgroundScan, now });
      if (!gate.allowed) {
        errors.push(`${providerId}: ${gate.reason}`);
        continue;
      }

      const started = performance.now();
      this.coordinator.recordDispatch(providerId, 1, now);
      try {
        const raw = await withProviderRetry(() => adapter.fetchCandles(instrument, timeframe, limit));
        const normalized = normalizeProviderCandles(instrument, providerId, timeframe, raw, { now });
        if (normalized.validationStatus === "REJECTED" || normalized.candles.length === 0) {
          this.coordinator.recordFailure(providerId, "INVALID_RESPONSE", "Empty or invalid candle series.", now);
          errors.push(`${providerId}: empty or invalid candle series`);
          continue;
        }
        this.coordinator.recordSuccess(providerId, performance.now() - started, now);
        const { candles: _c, ...meta } = normalized;
        const merged = this.coordinator.mergeAndCacheCandles(providerId, cacheKey, normalized.candles, meta, 500, now);
        const finalSeries: CanonicalCandleSeries = { ...normalized, candles: merged.slice(-limit) };
        await this.store.recordCandles(finalSeries);
        await this.store.recordProviderTelemetry(
          this.coordinator.getTelemetry(providerId, { configured: adapter.isConfigured(), enabled: adapter.isEnabled() }, now),
        );
        return finalSeries;
      } catch (err) {
        const cls: ProviderErrorClass = err instanceof ProviderFetchError ? err.errorClass : "NETWORK_ERROR";
        const msg = redactSecrets(err instanceof Error ? err.message : String(err));
        this.coordinator.recordFailure(providerId, cls, msg, now);
        await this.store.recordProviderTelemetry(
          this.coordinator.getTelemetry(providerId, { configured: adapter.isConfigured(), enabled: adapter.isEnabled() }, now),
        );
        errors.push(`${providerId} (${cls}): ${msg}`);
      }
    }

    const stale = this.coordinator.getCachedCandles<Omit<CanonicalCandleSeries, "candles">>(cacheKey, true, now);
    if (stale && stale.candles.length > 0) {
      return {
        ...stale.meta,
        candles: stale.candles.slice(-limit),
        classification: "CACHED",
        validationStatus: "DEGRADED",
        retrievalTimestamp: now,
      };
    }

    const sessionInfo = detectGlobalMarketSession(instrument, now);
    return {
      instrumentId: canonicalInstrumentId(instrument),
      symbol: instrument.symbol,
      assetClass: instrument.marketClass,
      exchange: instrument.exchange ?? instrument.venue,
      exchangeTimezone: sessionInfo.timezone,
      marketStatus: sessionInfo.session,
      timeframe,
      currency: instrument.quoteCurrency,
      candles: [],
      eventTimestamp: null,
      retrievalTimestamp: now,
      provider: "none",
      dataSource: errors.join(" | ").slice(0, 260) || "No provider available",
      classification: "UNAVAILABLE",
      validationStatus: "REJECTED",
      quality: {
        score: 0,
        missingFields: ["candles"],
        outliersDetected: 0,
        duplicatesRemoved: 0,
        isStale: true,
        stalenessMs: null,
        sourceDiscrepancyPct: null,
        issues: errors,
      },
    };
  }

  /**
   * Compares quotes from up to two active providers for cross-source discrepancy detection.
   */
  async checkCrossSourceDiscrepancy(instrument: Instrument, providers: GlobalProviderId[], now = Date.now()) {
    const quotes: CanonicalMarketQuote[] = [];
    for (const pid of providers) {
      const q = await this.fetchCanonicalQuote(instrument, { preferredProvider: pid, bypassCache: true, now });
      if (q.provider === pid && q.validationStatus !== "REJECTED") quotes.push(q);
    }
    const check = detectSourceDiscrepancy(quotes);
    if (check.discrepant && check.details) {
      await this.store.recordQualityEvent({
        symbol: instrument.symbol,
        provider: quotes.map((q) => q.provider).join("+") || "multi",
        eventType: "SOURCE_DISCREPANCY",
        severity: "WARNING",
        details: check.details,
        detectedAt: now,
      });
    }
    return { quotes, ...check };
  }

  convertWithVerifiedRates(
    amount: number,
    fromCurrency: string,
    toCurrency: string,
    fxQuotes: CanonicalMarketQuote[],
  ) {
    const map: Record<string, { rate: number; provider: string; timestamp: number | null; classification: CanonicalMarketQuote["classification"] }> = {};
    for (const q of fxQuotes) {
      if (q.validationStatus !== "REJECTED" && q.price > 0) {
        map[q.symbol.toUpperCase()] = {
          rate: q.price,
          provider: String(q.provider),
          timestamp: q.eventTimestamp,
          classification: q.classification,
        };
      }
    }
    return convertCurrencyExplicit(amount, fromCurrency, toCurrency, map);
  }
}
