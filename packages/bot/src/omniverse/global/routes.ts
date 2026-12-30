import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { AdminAuthenticator } from "../../auth.js";
import { getOmniverseRegistry } from "../registry.js";
import type { MarketClass, Timeframe } from "../types.js";
import { detectGlobalMarketSession } from "./normalizer.js";
import type { GlobalProviderId } from "./types.js";

const VALID_CLASSES: MarketClass[] = ["NSE_BSE", "INTL_EQUITIES", "CRYPTO", "FOREX", "COMMODITIES"];
const VALID_TF: Timeframe[] = ["5m", "15m", "1h", "4h", "1d"];
const VALID_PROVIDERS: GlobalProviderId[] = ["alphavantage", "twelvedata", "coingecko", "binance", "yahoo", "upstox"];

function asObj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function requireAdmin(auth: AdminAuthenticator, req: FastifyRequest, reply: FastifyReply): boolean {
  if (!auth.enabled) {
    reply.status(401).send({ ok: false, code: "UNAUTHORIZED", error: "Administrator authorization required." });
    return false;
  }
  const clientKey = req.ip || req.socket?.remoteAddress || "unknown";
  if (!auth.verifyRequest(req.headers, clientKey).authenticated) {
    reply.status(401).send({ ok: false, code: "UNAUTHORIZED", error: "Administrator authorization required." });
    return false;
  }
  return true;
}

export function registerGlobalMarketRoutes(fastify: FastifyInstance, adminAuth: AdminAuthenticator) {
  const registry = getOmniverseRegistry();
  const router = registry.data.globalRouter;

  // 1. Admin-protected Zero-Cost API Provider Monitor (never exposes API keys!)
  fastify.get("/api/omniverse/global/providers", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const telemetry = router.getAllTelemetry();
    return {
      ok: true,
      zeroCostPolicy: true,
      paperTradingOnly: true,
      upstoxEnabled: (process.env.ENABLE_UPSTOX || "false").trim().toLowerCase() === "true",
      alphaVantagePriority: 1,
      alphaVantageConfigured: Boolean((process.env.ALPHAVANTAGE_API_KEY || "").trim()),
      twelveDataConfigured: Boolean((process.env.TWELVEDATA_API_KEY || "").trim()),
      coinGeckoKeyConfigured: Boolean((process.env.COINGECKO_API_KEY || "").trim()),
      providers: telemetry,
      qualityEvents: router.store.getQualityEvents(40),
      recentScanSignals: router.store.getRecentScanSignals(40),
      timestamp: Date.now(),
    };
  });

  // 2. Global Multi-Asset Market Overview (India, US/UK/EU/Asia Equities, Crypto + Market Cap, Forex, Commodities)
  fastify.get("/api/omniverse/global/overview", async (req) => {
    const q = asObj(req.query);
    const mode = q.mode === "simulated" ? "simulated" : "auto";
    const assetClass =
      typeof q.assetClass === "string" && VALID_CLASSES.includes(q.assetClass as MarketClass)
        ? (q.assetClass as MarketClass)
        : undefined;
    const region = typeof q.region === "string" ? q.region.toUpperCase() : undefined;

    let instruments = registry.data.listInstruments(assetClass);
    if (region && region !== "ALL") {
      instruments = instruments.filter((i) => (i.region || "GLOBAL").toUpperCase() === region);
    }

    const now = Date.now();
    // Use batch CoinGecko endpoint when fetching live/auto crypto table to get marketCap & liquidity in 1 credit!
    const cryptoMap = new Map<string, Awaited<ReturnType<typeof router.fetchCanonicalQuote>>>();
    if (mode !== "simulated" && (!assetClass || assetClass === "CRYPTO")) {
      const cryptoQuotes = await router.fetchCryptoMarketTable(
        instruments.filter((i) => i.marketClass === "CRYPTO"),
        now,
      );
      for (const cq of cryptoQuotes) cryptoMap.set(cq.symbol, cq);
    }

    // Cap synchronous upstream fetches per overview call to protect free quotas
    const selected = instruments.slice(0, 24);
    const rows = await Promise.all(
      selected.map(async (inst) => {
        const sess = detectGlobalMarketSession(inst, now);
        if (mode === "simulated") {
          const px = registry.data.getSimulatedReferencePrice(inst.symbol);
          return {
            instrumentId: `${inst.exchange ?? inst.marketClass}:${inst.symbol}`,
            symbol: inst.symbol,
            displayName: inst.displayName,
            assetClass: inst.marketClass,
            region: inst.region ?? "GLOBAL",
            exchange: inst.exchange ?? inst.venue,
            exchangeTimezone: sess.timezone,
            marketStatus: sess.session,
            price: px,
            changePct: 0,
            currency: inst.quoteCurrency,
            volume: null,
            marketCap: null,
            liquidityQuoteVolume: null,
            eventTimestamp: now,
            retrievalTimestamp: now,
            provider: "deterministic-sim",
            dataSource: "Deterministic Offline Simulation",
            classification: "SIMULATED",
            validationStatus: "VALID",
            tradable: inst.tradable !== false,
          };
        }
        const cq =
          cryptoMap.get(inst.symbol) ??
          (await router.fetchCanonicalQuote(inst, { backgroundScan: true, now }));
        return {
          ...cq,
          region: inst.region ?? "GLOBAL",
          tradable: inst.tradable !== false,
        };
      }),
    );

    return {
      ok: true,
      mode,
      count: rows.length,
      totalCatalogInstruments: registry.data.listInstruments().length,
      items: rows,
      providers: router.getAllTelemetry(now).map((p) => ({
        providerId: p.providerId,
        displayName: p.displayName,
        configured: p.configured,
        enabled: p.enabled,
        circuitState: p.circuitState,
        dailyUsed: p.usage.dailyUsed,
        dailyLimit: p.usage.dailyLimit,
      })),
      timestamp: now,
    };
  });

  // 3. Canonical Quote Endpoint with optional preferredProvider
  fastify.get("/api/omniverse/global/quote", async (req, reply) => {
    const q = asObj(req.query);
    const rawSymbol = typeof q.symbol === "string" ? q.symbol : "";
    const inst = registry.data.getInstrument(rawSymbol);
    if (!inst) {
      return reply.status(404).send({ ok: false, code: "UNKNOWN_SYMBOL", error: `Unsupported symbol: ${rawSymbol}` });
    }
    if (q.mode === "simulated") {
      const vq = await registry.data.getVerifiedQuote(inst.symbol, { mode: "simulated" });
      return { ok: true, quote: vq };
    }
    const preferredProvider =
      typeof q.provider === "string" && VALID_PROVIDERS.includes(q.provider as GlobalProviderId)
        ? (q.provider as GlobalProviderId)
        : undefined;
    const quote = await router.fetchCanonicalQuote(inst, {
      preferredProvider,
      bypassCache: q.bypassCache === "true",
    });
    return { ok: true, quote };
  });

  // 4. Canonical Historical Candles + Internal Technical Indicators (E3 OMNI_QUANT)
  fastify.get("/api/omniverse/global/candles", async (req, reply) => {
    const q = asObj(req.query);
    const rawSymbol = typeof q.symbol === "string" ? q.symbol : "AAPL";
    const inst = registry.data.getInstrument(rawSymbol);
    if (!inst) {
      return reply.status(404).send({ ok: false, code: "UNKNOWN_SYMBOL", error: `Unsupported symbol: ${rawSymbol}` });
    }
    const timeframe: Timeframe =
      typeof q.timeframe === "string" && VALID_TF.includes(q.timeframe as Timeframe) ? (q.timeframe as Timeframe) : "1d";
    const limit = Math.min(Math.max(Number(q.limit) || 90, 30), 365);
    const mode = q.mode === "simulated" ? "simulated" : "auto";

    const series = await registry.data.getMarketSeries({ symbol: inst.symbol, timeframe, limit, mode });
    // Compute indicators internally via E3 OMNI_QUANT to conserve external API credits!
    const indicators = series.candles.length >= 20 ? registry.quant.computeIndicators(series.candles) : null;
    const stats = series.candles.length >= 20 ? registry.quant.computeStats(series.candles, timeframe) : null;
    const regime =
      series.candles.length >= 30
        ? registry.intelligence.analyze(inst.symbol, timeframe, series.candles, series.provenance)
        : null;

    return {
      ok: true,
      instrument: inst,
      series,
      quantSummary: indicators
        ? {
            summary: stats,
            latestRsi14: indicators.rsi14[indicators.rsi14.length - 1] ?? null,
            latestAtr14: indicators.atr14[indicators.atr14.length - 1] ?? null,
            latestSma20: indicators.sma20[indicators.sma20.length - 1] ?? null,
            latestEma12: indicators.ema12[indicators.ema12.length - 1] ?? null,
            latestEma26: indicators.ema26[indicators.ema26.length - 1] ?? null,
          }
        : null,
      intelligenceSummary: regime
        ? {
            regime: regime.regime,
            trendStrength: regime.trendStrength,
            volatilityAnnualizedPct: regime.volatilityAnnualizedPct,
            observations: regime.keyObservations,
            narrative: regime.keyObservations[0] ?? null,
          }
        : null,
    };
  });

  // 5. Explicit Verified Currency Conversion (never invents exchange rates!)
  fastify.get("/api/omniverse/global/fx/convert", async (req, reply) => {
    const q = asObj(req.query);
    const amount = Number(q.amount ?? 1);
    const from = String(q.from ?? "USD").trim().toUpperCase();
    const to = String(q.to ?? "INR").trim().toUpperCase();
    const mode = q.mode === "simulated" ? "simulated" : "auto";
    if (!Number.isFinite(amount) || amount < 0) {
      return reply.status(400).send({ ok: false, code: "INVALID_AMOUNT", error: "Amount must be a non-negative number." });
    }

    const fxInsts = registry.data.listInstruments("FOREX");
    const fxQuotes = await Promise.all(
      fxInsts.map(async (inst) => {
        if (mode === "simulated") {
          const px = registry.data.getSimulatedReferencePrice(inst.symbol);
          return {
            instrumentId: `FX:${inst.symbol}`,
            symbol: inst.symbol,
            displayName: inst.displayName,
            assetClass: "FOREX" as const,
            exchange: "FX",
            exchangeTimezone: "UTC",
            marketStatus: "OPEN" as const,
            price: px,
            open: px,
            high: px,
            low: px,
            previousClose: px,
            changePct: 0,
            currency: inst.quoteCurrency,
            volume: null,
            marketCap: null,
            liquidityQuoteVolume: null,
            eventTimestamp: Date.now(),
            retrievalTimestamp: Date.now(),
            provider: "deterministic-sim" as const,
            dataSource: "Deterministic Offline FX Seed",
            classification: "SIMULATED" as const,
            validationStatus: "VALID" as const,
            quality: {
              score: 100,
              missingFields: [],
              outliersDetected: 0,
              duplicatesRemoved: 0,
              isStale: false,
              stalenessMs: 0,
              sourceDiscrepancyPct: null,
              issues: [],
            },
          };
        }
        return router.fetchCanonicalQuote(inst, { backgroundScan: true });
      }),
    );

    const converted = router.convertWithVerifiedRates(amount, from, to, fxQuotes);
    if (!converted.ok) {
      return reply.status(422).send({ amount, from, to, ...converted });
    }
    return { amount, from, to, ...converted };
  });

  // 6. Cross-Provider Source Discrepancy Check (Admin Protected)
  fastify.post("/api/omniverse/global/discrepancy-check", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asObj(req.body);
    const inst = registry.data.getInstrument(String(body.symbol || "AAPL"));
    if (!inst) return reply.status(404).send({ ok: false, error: "Unsupported symbol." });
    const providers: GlobalProviderId[] = Array.isArray(body.providers)
      ? body.providers.filter((p): p is GlobalProviderId => VALID_PROVIDERS.includes(p as GlobalProviderId))
      : ["alphavantage", "yahoo"];
    const result = await router.checkCrossSourceDiscrepancy(inst, providers);
    return { ok: true, symbol: inst.symbol, ...result };
  });
}
