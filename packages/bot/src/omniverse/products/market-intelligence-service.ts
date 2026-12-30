import type { OmniverseRegistry } from "../registry.js";
import type { MarketClass, Timeframe } from "../types.js";
import {
  deriveProductStatus,
  getProductDefinition,
  paginateSlice,
  type ProductHealthReport,
} from "./product-registry.js";

const SUPPORTED_TIMEFRAMES: Timeframe[] = ["5m", "15m", "1h", "4h", "1d"];

export class MarketIntelligenceProductService {
  readonly definition = getProductDefinition("MARKET_INTELLIGENCE");

  constructor(private readonly registry: OmniverseRegistry) {}

  discoverMarkets(options: {
    marketClass?: MarketClass;
    search?: string;
    page?: unknown;
    pageSize?: unknown;
  }) {
    const search = (options.search ?? "").trim().toLowerCase();
    let list = this.registry.data.listInstruments(options.marketClass);
    if (search) {
      list = list.filter(
        (i) =>
          i.symbol.toLowerCase().includes(search) ||
          i.displayName.toLowerCase().includes(search) ||
          i.venue.toLowerCase().includes(search) ||
          i.marketClass.toLowerCase().includes(search),
      );
    }

    const enriched = list.map((inst) => ({
      symbol: inst.symbol.trim().toUpperCase(),
      displayName: inst.displayName,
      marketClass: inst.marketClass,
      venue: inst.venue,
      exchange: inst.exchange ?? inst.venue,
      instrumentType: inst.segment ?? (inst.marketClass === "CRYPTO" ? "CRYPTO" : inst.marketClass === "FOREX" ? "FOREX" : "EQUITY"),
      sector: null,
      currency: inst.quoteCurrency,
      timezone: inst.marketClass === "NSE_BSE" ? "Asia/Kolkata" : "UTC",
      isDirectlyTradable: inst.tradable !== false && inst.segment !== "INDEX",
      lotSize: inst.lotSize ?? 1,
      derivativesEnabled: false,
      baseCurrency: inst.baseCurrency,
      quoteCurrency: inst.quoteCurrency,
      minQty: inst.minQty,
      tickSize: inst.tickSize,
      historicalAvailability: {
        supportedTimeframes: SUPPORTED_TIMEFRAMES,
        minBarsPerRequest: 30,
        maxBarsPerRequest: 500,
        primaryFeedProvenance: inst.marketClass === "CRYPTO" ? "LIVE" : "DELAYED",
        offlineFallbackAvailable: true,
        offlineFallbackProvenance: "SIMULATED",
      },
    }));

    const paged = paginateSlice(enriched, options.page, options.pageSize, 25, 100);
    return {
      product: { id: this.definition.id, code: this.definition.code, version: this.definition.version },
      instruments: paged.items,
      pagination: paged.pagination,
      supportedMarketClasses: ["CRYPTO", "NSE_BSE", "INTL_EQUITIES", "FOREX", "COMMODITIES"] as MarketClass[],
      disclaimer:
        "Catalog metadata only. Live or delayed feed availability depends on external read-only public providers; SIMULATED mode is strictly synthetic.",
      generatedAt: Date.now(),
    };
  }

  async getHistoricalSeries(options: {
    symbol: string;
    timeframe: Timeframe;
    limit: number;
    mode: "auto" | "live" | "simulated";
    bypassCache?: boolean;
  }) {
    const normalizedSymbol = options.symbol.trim().toUpperCase();
    const series = await this.registry.data.getMarketSeries({
      symbol: normalizedSymbol,
      timeframe: options.timeframe,
      limit: options.limit,
      mode: options.mode,
      bypassCache: options.bypassCache,
    });

    const indicators = series.candles.length > 0 ? this.registry.quant.computeIndicators(series.candles) : null;
    const stats =
      series.candles.length > 0 ? this.registry.quant.computeStats(series.candles, options.timeframe) : null;

    const firstTimestamp = series.candles[0]?.timestamp ?? null;
    const lastTimestamp = series.candles[series.candles.length - 1]?.timestamp ?? null;

    return {
      product: { id: this.definition.id, code: this.definition.code, version: this.definition.version },
      symbol: series.symbol.toUpperCase(),
      marketClass: series.marketClass,
      timeframe: series.timeframe,
      provenance: series.provenance,
      isSimulated: series.provenance === "SIMULATED",
      isDelayed: series.provenance === "DELAYED",
      isHistorical: series.provenance === "HISTORICAL",
      isCached: series.provenance === "CACHED",
      isLive: series.provenance === "LIVE",
      source: series.source,
      dataAgeMs: series.dataAgeMs ?? null,
      marketStatus: series.marketStatus ?? null,
      freshness: {
        fetchedAt: series.fetchedAt,
        fetchedAtIso: new Date(series.fetchedAt).toISOString(),
        dataAgeMs: series.dataAgeMs ?? null,
        marketStatus: series.marketStatus ?? null,
        firstCandleTimestamp: firstTimestamp,
        lastCandleTimestamp: series.lastCandleTimestamp ?? lastTimestamp,
        stalenessMs: series.quality.stalenessMs,
        qualityScore: series.quality.qualityScore,
        issues: series.quality.issues,
      },
      quality: series.quality,
      barCount: series.candles.length,
      candles: series.candles,
      latestIndicators:
        indicators && series.candles.length > 0
          ? {
              ema12: indicators.ema12[series.candles.length - 1],
              ema26: indicators.ema26[series.candles.length - 1],
              sma20: indicators.sma20[series.candles.length - 1],
              sma50: indicators.sma50[series.candles.length - 1],
              rsi14: indicators.rsi14[series.candles.length - 1],
              atr14: indicators.atr14[series.candles.length - 1],
              momentum10: indicators.momentum10[series.candles.length - 1],
              zScore20: indicators.zScore20[series.candles.length - 1],
            }
          : null,
      stats,
      disclaimer: series.disclaimer,
      error: series.error ?? null,
    };
  }

  async analyzeConditions(options: {
    symbol: string;
    timeframe: Timeframe;
    mode: "auto" | "live" | "simulated";
    includeMultiTimeframe: boolean;
  }) {
    const normalizedSymbol = options.symbol.trim().toUpperCase();
    const series = await this.registry.data.getMarketSeries({
      symbol: normalizedSymbol,
      timeframe: options.timeframe,
      limit: 120,
      mode: options.mode,
    });
    const report = this.registry.intelligence.analyze(
      series.symbol,
      options.timeframe,
      series.candles,
      series.provenance,
    );

    let multiTimeframe = null;
    if (options.includeMultiTimeframe) {
      const tfs: Timeframe[] = ["15m", "1h", "4h", "1d"];
      const allSeries = await Promise.all(
        tfs.map(async (tf) => {
          const s = await this.registry.data.getMarketSeries({
            symbol: normalizedSymbol,
            timeframe: tf,
            limit: 120,
            mode: options.mode,
          });
          return { timeframe: tf, candles: s.candles, provenance: s.provenance };
        }),
      );
      multiTimeframe = this.registry.intelligence.analyzeMultiTimeframe(series.symbol, allSeries);
    }

    return {
      product: { id: this.definition.id, code: this.definition.code, version: this.definition.version },
      symbol: series.symbol.toUpperCase(),
      provenance: series.provenance,
      isSimulated: series.provenance === "SIMULATED",
      dataQuality: series.quality,
      conditionSummary: report,
      multiTimeframe,
      limitations: [
        ...report.limitations,
        "Market condition summaries never trigger trading decisions or guarantee future price direction.",
      ],
      generatedAt: Date.now(),
    };
  }

  getProviderFreshness() {
    const dataSnap = this.registry.data.health();
    const m = dataSnap.metrics;
    const binanceStatus = String(m.binanceStatus ?? "UNKNOWN");
    const binanceMirrorStatus = String(m.binanceMirrorStatus ?? "UNKNOWN");
    const yahooStatus = String(m.yahooStatus ?? "UNKNOWN");

    return {
      product: { id: this.definition.id, code: this.definition.code, version: this.definition.version },
      engineStatus: dataSnap.status,
      providers: [
        {
          id: "binance-public-rest",
          assetClasses: ["CRYPTO"],
          provenanceType: "LIVE",
          status: binanceStatus,
          readOnly: true,
        },
        {
          id: "binance-vision-mirror",
          assetClasses: ["CRYPTO"],
          provenanceType: "LIVE",
          status: binanceMirrorStatus,
          readOnly: true,
        },
        {
          id: "yahoo-public-chart",
          assetClasses: ["NSE_BSE", "INTL_EQUITIES", "FOREX"],
          provenanceType: "DELAYED",
          status: yahooStatus,
          readOnly: true,
        },
        {
          id: "deterministic-offline-sim",
          assetClasses: ["CRYPTO", "NSE_BSE", "INTL_EQUITIES", "FOREX"],
          provenanceType: "SIMULATED",
          status: "AVAILABLE",
          readOnly: true,
        },
      ],
      cache: {
        entries: m.cacheEntries ?? 0,
        hits: m.cacheHits ?? 0,
        misses: m.cacheMisses ?? 0,
        inFlightCoalesced: m.inFlightCoalesced ?? 0,
      },
      rateLimit: {
        requestsLastMinute: m.requestsLastMinute ?? 0,
        limitPerMinute: m.rateLimitPerMinute ?? 60,
        rateLimitedCount: m.rateLimitedCount ?? 0,
      },
      disclaimer:
        "Provider status reflects the most recent observed fetch attempt; UNKNOWN indicates no live fetch has been executed in this process.",
      checkedAt: Date.now(),
    };
  }

  health(): ProductHealthReport {
    const snapshots = this.registry.getAllSnapshots();
    const dataSnap = snapshots.find((s) => s.id === "OMNI_DATA");
    const extraReasons: string[] = [];
    let degraded = false;
    if (dataSnap) {
      if (dataSnap.metrics.binanceStatus === "UNAVAILABLE" || dataSnap.metrics.yahooStatus === "UNAVAILABLE") {
        degraded = true;
        extraReasons.push("One or more external public market-data providers reported UNAVAILABLE.");
      }
    }
    return deriveProductStatus(this.definition, snapshots, extraReasons, degraded);
  }
}
