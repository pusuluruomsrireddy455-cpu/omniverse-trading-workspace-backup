import { PrismaClient } from "@prisma/client";
import type { Instrument } from "../types.js";
import { canonicalInstrumentId, resolveExchangeTimezone } from "./normalizer.js";
import type {
  CanonicalCandleSeries,
  CanonicalMarketQuote,
  ProviderRuntimeTelemetry,
} from "./types.js";

export interface QualityEventRecord {
  symbol: string;
  provider: string;
  eventType: "STALE_DATA" | "MISSING_FIELD" | "DUPLICATE" | "OUTLIER" | "SOURCE_DISCREPANCY" | "INVALID_RESPONSE";
  severity: "INFO" | "WARNING" | "CRITICAL";
  details: string;
  detectedAt: number;
}

export interface ScanSignalRecord {
  scanId: string;
  symbol: string;
  assetClass: string;
  exchange: string;
  marketStatus: string;
  price: number;
  currency: string;
  changePct: number | null;
  volatilityPct: number | null;
  volumeRatio: number | null;
  trend: "UPTREND" | "DOWNTREND" | "SIDEWAYS" | "UNKNOWN";
  unusualVolume: boolean;
  provider: string;
  classification: string;
  scannedAt: number;
}

/**
 * Persistence store for Global Market Intelligence models (Phase 8).
 * Uses Prisma SQLite lazily when DATABASE_URL is configured and migrated, while always
 * keeping bounded in-memory buffers so isolated unit tests run without touching dev.db.
 */
export class MarketIntelligenceStore {
  private prisma: PrismaClient | null = null;
  private prismaDisabled = false;
  private readonly recentQuotes: CanonicalMarketQuote[] = [];
  private readonly qualityEvents: QualityEventRecord[] = [];
  private readonly scanSignals: ScanSignalRecord[] = [];

  private client(): PrismaClient | null {
    if (this.prismaDisabled) return null;
    const url = (process.env.DATABASE_URL || "").trim();
    if (!url) return null;
    if (!this.prisma) {
      try {
        this.prisma = new PrismaClient();
      } catch {
        this.prismaDisabled = true;
        return null;
      }
    }
    return this.prisma;
  }

  async syncInstruments(instruments: Instrument[]): Promise<number> {
    const db = this.client();
    if (!db) return 0;
    let count = 0;
    try {
      for (const inst of instruments) {
        const instrumentId = canonicalInstrumentId(inst);
        await db.marketInstrument.upsert({
          where: { symbol: inst.symbol },
          create: {
            instrumentId,
            symbol: inst.symbol,
            displayName: inst.displayName,
            assetClass: inst.marketClass,
            exchange: inst.exchange ?? inst.venue,
            currency: inst.quoteCurrency,
            baseCurrency: inst.baseCurrency,
            providerSymbol: inst.providerSymbol,
            tickSize: inst.tickSize,
            minQty: inst.minQty,
            tradable: inst.tradable !== false,
            timezone: resolveExchangeTimezone(inst),
          },
          update: {
            displayName: inst.displayName,
            assetClass: inst.marketClass,
            exchange: inst.exchange ?? inst.venue,
            currency: inst.quoteCurrency,
            providerSymbol: inst.providerSymbol,
            tickSize: inst.tickSize,
            minQty: inst.minQty,
            tradable: inst.tradable !== false,
            timezone: resolveExchangeTimezone(inst),
          },
        });
        count += 1;
      }
    } catch {
      // Table may not be migrated yet in lightweight unit tests
    }
    return count;
  }

  async recordQuote(quote: CanonicalMarketQuote): Promise<void> {
    this.recentQuotes.unshift(quote);
    if (this.recentQuotes.length > 250) this.recentQuotes.length = 250;

    if (quote.quality.isStale && quote.marketStatus === "OPEN") {
      await this.recordQualityEvent({
        symbol: quote.symbol,
        provider: String(quote.provider),
        eventType: "STALE_DATA",
        severity: "WARNING",
        details: `Stale quote (${quote.quality.stalenessMs ?? 0}ms old) while ${quote.exchange} is OPEN.`,
        detectedAt: quote.retrievalTimestamp,
      });
    }

    const db = this.client();
    if (!db || quote.validationStatus === "REJECTED") return;
    try {
      await db.marketQuoteRecord.create({
        data: {
          instrumentId: quote.instrumentId,
          symbol: quote.symbol,
          assetClass: quote.assetClass,
          exchange: quote.exchange,
          price: quote.price,
          currency: quote.currency,
          volume: quote.volume,
          marketCap: quote.marketCap,
          eventTimestamp: quote.eventTimestamp ? new Date(quote.eventTimestamp) : null,
          retrievedAt: new Date(quote.retrievalTimestamp),
          provider: String(quote.provider),
          dataSource: quote.dataSource,
          classification: quote.classification,
          validationStatus: quote.validationStatus,
          qualityScore: quote.quality.score,
          issuesJson: JSON.stringify(quote.quality.issues),
        },
      });
    } catch {
      // Non-fatal persistence best-effort
    }
  }

  async recordCandles(series: CanonicalCandleSeries): Promise<void> {
    if (series.quality.outliersDetected > 0) {
      await this.recordQualityEvent({
        symbol: series.symbol,
        provider: String(series.provider),
        eventType: "OUTLIER",
        severity: "WARNING",
        details: `Detected ${series.quality.outliersDetected} price-spike outlier bar(s) on ${series.timeframe}.`,
        detectedAt: series.retrievalTimestamp,
      });
    }
    const db = this.client();
    if (!db || series.candles.length === 0) return;
    try {
      // Persist latest 40 bars incrementally via upsert to avoid bloating SQLite
      const tail = series.candles.slice(-40);
      for (const bar of tail) {
        const ts = new Date(bar.timestamp);
        await db.historicalCandleRecord.upsert({
          where: {
            symbol_timeframe_timestamp_provider: {
              symbol: series.symbol,
              timeframe: series.timeframe,
              timestamp: ts,
              provider: String(series.provider),
            },
          },
          create: {
            instrumentId: series.instrumentId,
            symbol: series.symbol,
            timeframe: series.timeframe,
            timestamp: ts,
            open: bar.open,
            high: bar.high,
            low: bar.low,
            close: bar.close,
            volume: bar.volume,
            currency: series.currency,
            provider: String(series.provider),
            classification: series.classification,
            retrievedAt: new Date(series.retrievalTimestamp),
          },
          update: {
            open: bar.open,
            high: bar.high,
            low: bar.low,
            close: bar.close,
            volume: bar.volume,
            classification: series.classification,
            retrievedAt: new Date(series.retrievalTimestamp),
          },
        });
      }
    } catch {
      // Non-fatal persistence best-effort
    }
  }

  async recordProviderTelemetry(telemetry: ProviderRuntimeTelemetry): Promise<void> {
    const db = this.client();
    if (!db) return;
    try {
      await db.marketProviderRecord.upsert({
        where: { providerId: telemetry.providerId },
        create: {
          providerId: telemetry.providerId,
          displayName: telemetry.displayName,
          tier: "FREE",
          enabled: telemetry.enabled,
          configured: telemetry.configured,
          minuteQuotaLimit: telemetry.usage.minuteLimit,
          dailyQuotaLimit: telemetry.usage.dailyLimit,
          monthlyQuotaLimit: telemetry.usage.monthlyLimit,
          priority: telemetry.priority,
        },
        update: {
          enabled: telemetry.enabled,
          configured: telemetry.configured,
          minuteQuotaLimit: telemetry.usage.minuteLimit,
          dailyQuotaLimit: telemetry.usage.dailyLimit,
          monthlyQuotaLimit: telemetry.usage.monthlyLimit,
          priority: telemetry.priority,
        },
      });
      await db.providerApiUsage.upsert({
        where: {
          providerId_periodType_periodKey: {
            providerId: telemetry.providerId,
            periodType: "DAILY",
            periodKey: telemetry.usage.dailyKey,
          },
        },
        create: {
          providerId: telemetry.providerId,
          periodType: "DAILY",
          periodKey: telemetry.usage.dailyKey,
          requestCount: telemetry.usage.dailyUsed,
          cachedCount: telemetry.usage.cachedHits,
          throttledCount: telemetry.usage.throttledCount,
          errorCount: telemetry.usage.errorCount,
          quotaLimit: telemetry.usage.dailyLimit,
        },
        update: {
          requestCount: telemetry.usage.dailyUsed,
          cachedCount: telemetry.usage.cachedHits,
          throttledCount: telemetry.usage.throttledCount,
          errorCount: telemetry.usage.errorCount,
          quotaLimit: telemetry.usage.dailyLimit,
        },
      });
      await db.providerApiUsage.upsert({
        where: {
          providerId_periodType_periodKey: {
            providerId: telemetry.providerId,
            periodType: "MONTHLY",
            periodKey: telemetry.usage.monthlyKey,
          },
        },
        create: {
          providerId: telemetry.providerId,
          periodType: "MONTHLY",
          periodKey: telemetry.usage.monthlyKey,
          requestCount: telemetry.usage.monthlyUsed,
          cachedCount: telemetry.usage.cachedHits,
          throttledCount: telemetry.usage.throttledCount,
          errorCount: telemetry.usage.errorCount,
          quotaLimit: telemetry.usage.monthlyLimit,
        },
        update: {
          requestCount: telemetry.usage.monthlyUsed,
          cachedCount: telemetry.usage.cachedHits,
          throttledCount: telemetry.usage.throttledCount,
          errorCount: telemetry.usage.errorCount,
          quotaLimit: telemetry.usage.monthlyLimit,
        },
      });
      await db.providerHealthLog.create({
        data: {
          providerId: telemetry.providerId,
          status: !telemetry.enabled ? "DISABLED" : !telemetry.configured ? "NOT_CONFIGURED" : telemetry.circuitState === "OPEN" ? "DEGRADED" : "HEALTHY",
          circuitState: telemetry.circuitState,
          latencyMs: telemetry.lastLatencyMs,
          consecutiveFailures: telemetry.consecutiveFailures,
          errorClass: telemetry.lastErrorClass,
          message: telemetry.lastErrorMessage,
        },
      });
    } catch {
      // Non-fatal
    }
  }

  async recordQualityEvent(ev: QualityEventRecord): Promise<void> {
    this.qualityEvents.unshift(ev);
    if (this.qualityEvents.length > 200) this.qualityEvents.length = 200;
    const db = this.client();
    if (!db) return;
    try {
      await db.dataQualityEvent.create({
        data: {
          symbol: ev.symbol,
          provider: ev.provider,
          eventType: ev.eventType,
          severity: ev.severity,
          details: ev.details.slice(0, 500),
          detectedAt: new Date(ev.detectedAt),
        },
      });
    } catch {
      // Non-fatal
    }
  }

  async recordScanSignal(sig: ScanSignalRecord): Promise<void> {
    this.scanSignals.unshift(sig);
    if (this.scanSignals.length > 250) this.scanSignals.length = 250;
    const db = this.client();
    if (!db) return;
    try {
      await db.marketScanResultRecord.create({
        data: {
          scanId: sig.scanId,
          symbol: sig.symbol,
          assetClass: sig.assetClass,
          exchange: sig.exchange,
          marketStatus: sig.marketStatus,
          price: sig.price,
          currency: sig.currency,
          changePct: sig.changePct,
          volatilityPct: sig.volatilityPct,
          volumeRatio: sig.volumeRatio,
          trend: sig.trend,
          unusualVolume: sig.unusualVolume,
          provider: sig.provider,
          classification: sig.classification,
          scannedAt: new Date(sig.scannedAt),
        },
      });
    } catch {
      // Non-fatal
    }
  }

  async pruneOldRecords(retentionDays = 30): Promise<void> {
    const db = this.client();
    if (!db) return;
    const cutoff = new Date(Date.now() - retentionDays * 86_400_000);
    try {
      await db.marketQuoteRecord.deleteMany({ where: { retrievedAt: { lt: cutoff } } });
      await db.providerHealthLog.deleteMany({ where: { checkedAt: { lt: cutoff } } });
      await db.dataQualityEvent.deleteMany({ where: { detectedAt: { lt: cutoff } } });
      await db.marketScanResultRecord.deleteMany({ where: { scannedAt: { lt: cutoff } } });
    } catch {
      // Non-fatal
    }
  }

  getRecentQuotes(limit = 50): CanonicalMarketQuote[] {
    return this.recentQuotes.slice(0, limit);
  }

  getQualityEvents(limit = 50): QualityEventRecord[] {
    return this.qualityEvents.slice(0, limit);
  }

  getRecentScanSignals(limit = 60): ScanSignalRecord[] {
    return this.scanSignals.slice(0, limit);
  }

  async disconnect(): Promise<void> {
    if (this.prisma) {
      await this.prisma.$disconnect().catch(() => {});
      this.prisma = null;
    }
  }
}
