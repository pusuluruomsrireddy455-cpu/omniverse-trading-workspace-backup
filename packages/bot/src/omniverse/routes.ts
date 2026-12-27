import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { AdminAuthenticator } from "../auth.js";
import { getOmniverseRegistry } from "./registry.js";
import type {
  BusinessDivision,
  MarketClass,
  OrderSide,
  OrderType,
  StrategyId,
  Timeframe,
} from "./types.js";

const VALID_TIMEFRAMES: Timeframe[] = ["5m", "15m", "1h", "4h", "1d"];
const VALID_STRATEGIES: StrategyId[] = [
  "EMA_CROSSOVER",
  "RSI_MEAN_REVERSION",
  "BOLLINGER_BREAKOUT",
  "MACD_MOMENTUM",
  "DUAL_FACTOR_VOL",
];
const VALID_MARKETS: MarketClass[] = ["CRYPTO", "NSE_BSE", "INTL_EQUITIES", "FOREX"];

function parseTimeframe(val: unknown, fallback: Timeframe = "1h"): Timeframe {
  return typeof val === "string" && VALID_TIMEFRAMES.includes(val as Timeframe)
    ? (val as Timeframe)
    : fallback;
}

function parseMode(val: unknown): "auto" | "live" | "simulated" {
  if (val === "simulated") return "simulated";
  if (val === "live") return "live";
  return "auto";
}

function parseLimit(val: unknown, fallback = 120): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(500, Math.max(30, Math.round(n)));
}

function requireAdmin(auth: AdminAuthenticator, req: FastifyRequest, reply: FastifyReply): boolean {
  if (!auth.enabled) {
    reply.status(401).send({
      ok: false,
      code: "ADMIN_AUTH_DISABLED",
      error: "Administrator access is disabled (fail-closed). Set ADMIN_PASSWORD (12+ chars) or ADMIN_PASSWORD_HASH in server environment.",
    });
    return false;
  }
  const header = req.headers.authorization;
  const authHeader = Array.isArray(header) ? header[0] : header;
  const clientKey = req.ip || req.socket?.remoteAddress || "unknown";
  if (!auth.verify(authHeader, clientKey)) {
    reply.status(401).send({
      ok: false,
      code: "UNAUTHORIZED",
      error: "Invalid or missing administrator authorization.",
    });
    return false;
  }
  return true;
}

export function registerOmniverseRoutes(fastify: FastifyInstance, adminAuth: AdminAuthenticator) {
  const registry = getOmniverseRegistry();

  // --- Public read-only status & engine health ---
  fastify.get("/api/omniverse/health", async () => {
    const overview = registry.getHealthOverview();
    return {
      status: overview.status,
      service: "OMNIVERSE TRADING",
      paperTradingOnly: true,
      adminAuthEnabled: adminAuth.enabled,
      killSwitchEngaged: overview.killSwitchEngaged,
      engineCount: overview.engineCount,
      healthyCount: overview.healthyCount,
      degradedCount: overview.degradedCount,
      timestamp: overview.timestamp,
    };
  });

  fastify.get("/api/omniverse/auth/status", async (req) => {
    const header = req.headers.authorization;
    const authHeader = Array.isArray(header) ? header[0] : header;
    const clientKey = req.ip || req.socket?.remoteAddress || "unknown";
    const authenticated = Boolean(authHeader && adminAuth.enabled && adminAuth.verify(authHeader, clientKey));
    return {
      enabled: adminAuth.enabled,
      authenticated,
      reason: adminAuth.enabled ? null : adminAuth.reason,
    };
  });

  fastify.get("/api/omniverse/engines", async () => {
    return registry.getHealthOverview();
  });

  fastify.get("/api/omniverse/instruments", async (req) => {
    const q = (req.query ?? {}) as Record<string, unknown>;
    const market =
      typeof q.marketClass === "string" && VALID_MARKETS.includes(q.marketClass as MarketClass)
        ? (q.marketClass as MarketClass)
        : undefined;
    const search = typeof q.search === "string" ? q.search.trim().toLowerCase() : "";
    let list = registry.data.listInstruments(market);
    if (search) {
      list = list.filter(
        (i) =>
          i.symbol.toLowerCase().includes(search) ||
          i.displayName.toLowerCase().includes(search) ||
          i.venue.toLowerCase().includes(search),
      );
    }
    return { instruments: list };
  });

  // --- Engine 1 & 3: Market Data + Indicators ---
  fastify.get("/api/omniverse/market-data", async (req) => {
    const q = (req.query ?? {}) as Record<string, unknown>;
    const symbol = typeof q.symbol === "string" && q.symbol.trim() ? q.symbol.trim() : "BTC/USDT";
    const timeframe = parseTimeframe(q.timeframe, "1h");
    const limit = parseLimit(q.limit, 120);
    const mode = parseMode(q.mode);

    const series = await registry.data.getMarketSeries({ symbol, timeframe, limit, mode });
    const indicators = series.candles.length > 0 ? registry.quant.computeIndicators(series.candles) : null;
    const stats = series.candles.length > 0 ? registry.quant.computeStats(series.candles, timeframe) : null;

    if (series.candles.length > 0) {
      const latestClose = series.candles[series.candles.length - 1].close;
      registry.execute.markToMarket(series.symbol, latestClose);
    }

    return {
      ...series,
      indicators,
      stats,
    };
  });

  // --- Engine 2: Intelligence ---
  fastify.get("/api/omniverse/intelligence", async (req) => {
    const q = (req.query ?? {}) as Record<string, unknown>;
    const symbol = typeof q.symbol === "string" && q.symbol.trim() ? q.symbol.trim() : "BTC/USDT";
    const timeframe = parseTimeframe(q.timeframe, "1h");
    const mode = parseMode(q.mode);

    const series = await registry.data.getMarketSeries({ symbol, timeframe, limit: 120, mode });
    const report = registry.intelligence.analyze(series.symbol, timeframe, series.candles, series.provenance);
    return {
      report,
      notes: registry.intelligence.getNotes(q.allNotes === "true" ? undefined : series.symbol),
      allNotes: registry.intelligence.getNotes(),
    };
  });

  // --- Engine 3: Strategy Library ---
  fastify.get("/api/omniverse/strategies", async () => {
    return { strategies: registry.quant.listStrategies() };
  });

  // --- Engine 4: Statistical Forecast ---
  fastify.get("/api/omniverse/predict", async (req, reply) => {
    const q = (req.query ?? {}) as Record<string, unknown>;
    const symbol = typeof q.symbol === "string" && q.symbol.trim() ? q.symbol.trim() : "BTC/USDT";
    const timeframe = parseTimeframe(q.timeframe, "1h");
    const mode = parseMode(q.mode);
    const horizon = Math.min(36, Math.max(3, Number(q.horizon) || 12));

    const series = await registry.data.getMarketSeries({ symbol, timeframe, limit: 140, mode });
    if (series.candles.length < 30) {
      return reply.status(422).send({
        ok: false,
        provenance: series.provenance,
        error: "Insufficient validated market data for forecasting. Try switching to SIMULATED mode if live feeds are unreachable.",
      });
    }
    const forecast = registry.predict.forecast(
      series.symbol,
      timeframe,
      series.candles,
      series.provenance,
      horizon,
    );
    return { forecast };
  });

  // --- Engine 5: Backtest (pure read-only paper simulation) ---
  fastify.post("/api/omniverse/backtest", async (req, reply) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const symbol = typeof body.symbol === "string" && body.symbol.trim() ? body.symbol.trim() : "BTC/USDT";
    const timeframe = parseTimeframe(body.timeframe, "1h");
    const strategyId =
      typeof body.strategyId === "string" && VALID_STRATEGIES.includes(body.strategyId as StrategyId)
        ? (body.strategyId as StrategyId)
        : "EMA_CROSSOVER";
    const mode = parseMode(body.mode);
    const limit = parseLimit(body.limit, 220);

    const series = await registry.data.getMarketSeries({ symbol, timeframe, limit, mode });
    if (series.candles.length < 30) {
      return reply.status(422).send({
        ok: false,
        provenance: series.provenance,
        error: "Insufficient validated candles to execute backtest. Switch to SIMULATED mode if public feeds are unreachable.",
      });
    }

    const rawParams = body.params && typeof body.params === "object" ? (body.params as Record<string, unknown>) : {};
    const params: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawParams)) {
      const n = Number(v);
      if (Number.isFinite(n)) params[k] = n;
    }

    const clamp = (v: unknown, min: number, max: number, fb: number) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb;
    };

    const result = registry.backtest.run({
      symbol: series.symbol,
      timeframe,
      strategyId,
      params,
      initialCapital: clamp(body.initialCapital, 500, 10_000_000, 100_000),
      positionSizePct: clamp(body.positionSizePct, 5, 100, 50),
      feeBps: clamp(body.feeBps, 0, 100, 6),
      slippageBps: clamp(body.slippageBps, 0, 100, 3),
      spreadBps: clamp(body.spreadBps, 0, 100, 4),
      outOfSamplePct: clamp(body.outOfSamplePct, 0, 50, 25),
      candles: series.candles,
      provenance: series.provenance,
      source: series.source,
    });

    return { ok: true, result };
  });

  fastify.get("/api/omniverse/backtests", async () => {
    return { history: registry.backtest.getHistory() };
  });

  // --- Engine 6 & 7: Risk & Paper Portfolio (read-only paper state) ---
  fastify.get("/api/omniverse/portfolio", async () => {
    return registry.execute.getSnapshot();
  });

  fastify.get("/api/omniverse/risk", async () => {
    const snap = registry.execute.getSnapshot();
    return {
      limits: registry.guard.getLimits(),
      killSwitch: registry.guard.getKillSwitch(),
      utilization: {
        equityUsd: snap.equityUsd,
        exposureUsd: snap.investedUsd,
        exposurePct: snap.exposurePct,
        drawdownPct: snap.drawdownPct,
        dailyRealizedPnlUsd: snap.dailyRealizedPnlUsd,
      },
      auditLog: registry.guard.getAuditLog(60),
    };
  });

  // --- Engine 8: Performance & Export ---
  fastify.get("/api/omniverse/performance", async () => {
    return registry.performance.getReport();
  });

  fastify.get("/api/omniverse/export", async (req, reply) => {
    const q = (req.query ?? {}) as Record<string, unknown>;
    const format = q.format === "csv" ? "csv" : "json";
    if (format === "csv") {
      const csv = registry.performance.exportTradesCsv();
      return reply
        .header("Content-Type", "text/csv; charset=utf-8")
        .header("Content-Disposition", 'attachment; filename="omniverse-paper-trades.csv"')
        .send(csv);
    }
    const report = registry.performance.getReport();
    return reply
      .header("Content-Type", "application/json; charset=utf-8")
      .header("Content-Disposition", 'attachment; filename="omniverse-performance-report.json"')
      .send(JSON.stringify(report, null, 2));
  });

  // --- Protected Admin Mutations (fail-closed scrypt auth required) ---
  fastify.post("/api/omniverse/orders", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const side: OrderSide = body.side === "SELL" ? "SELL" : "BUY";
    const type: OrderType = body.type === "LIMIT" ? "LIMIT" : "MARKET";
    const symbol = typeof body.symbol === "string" ? body.symbol.trim() : "";
    const quantity = Number(body.quantity);
    const limitPrice = body.limitPrice !== undefined && body.limitPrice !== "" ? Number(body.limitPrice) : undefined;
    const referencePrice =
      body.referencePrice !== undefined && body.referencePrice !== "" ? Number(body.referencePrice) : undefined;

    const outcome = registry.execute.submitOrder({
      symbol,
      side,
      type,
      quantity,
      limitPrice,
      referencePrice,
      strategyId: typeof body.strategyId === "string" ? body.strategyId : "MANUAL_PAPER",
      mode: typeof body.mode === "string" ? body.mode : "PAPER_ONLY",
    });

    if (!outcome.ok) {
      return reply.status(400).send(outcome);
    }
    return outcome;
  });

  fastify.post("/api/omniverse/orders/:id/cancel", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const params = req.params as { id?: string };
    const result = registry.execute.cancelOrder(String(params.id || ""));
    if (!result.ok) {
      return reply.status(400).send(result);
    }
    return result;
  });

  fastify.post("/api/omniverse/portfolio/reset", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const startingCash = body.startingCashUsd !== undefined ? Number(body.startingCashUsd) : 100_000;
    const snapshot = registry.execute.resetAccount(startingCash);
    return { ok: true, portfolio: snapshot };
  });

  fastify.post("/api/omniverse/risk/limits", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const limits = registry.guard.updateLimits(body, process.env.ADMIN_DISPLAY_NAME || "Admin");
    return { ok: true, limits };
  });

  fastify.post("/api/omniverse/risk/kill-switch", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const engaged = Boolean(body.engaged);
    const reason = typeof body.reason === "string" ? body.reason : null;
    const killSwitch = registry.guard.setKillSwitch(engaged, reason, process.env.ADMIN_DISPLAY_NAME || "Admin");
    return { ok: true, killSwitch };
  });

  fastify.post("/api/omniverse/notes", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const summary = typeof body.summary === "string" ? body.summary.trim() : "";
    if (!title || !summary) {
      return reply.status(400).send({ ok: false, error: "Title and summary are required." });
    }
    const division: BusinessDivision =
      body.division === "FINANCIAL_TECHNOLOGY" ? "FINANCIAL_TECHNOLOGY" : "PROPRIETARY_TRADING";
    const sentiment =
      body.sentiment === "BULLISH" || body.sentiment === "BEARISH" ? body.sentiment : "NEUTRAL";
    const note = registry.intelligence.addNote({
      symbol: typeof body.symbol === "string" && body.symbol.trim() ? body.symbol : "BTC/USDT",
      division,
      title,
      summary,
      sentiment,
      tags: Array.isArray(body.tags) ? body.tags.map(String) : [],
      author: process.env.ADMIN_DISPLAY_NAME || "Admin",
    });
    return { ok: true, note };
  });

  fastify.post("/api/omniverse/journal", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const rationale = typeof body.rationale === "string" ? body.rationale.trim() : "";
    if (!title || !rationale) {
      return reply.status(400).send({ ok: false, error: "Title and rationale are required." });
    }
    const entry = registry.performance.addJournalEntry({
      symbol: typeof body.symbol === "string" && body.symbol.trim() ? body.symbol : "BTC/USDT",
      strategyId: typeof body.strategyId === "string" ? body.strategyId : "MANUAL_PAPER",
      title,
      rationale,
      outcome: typeof body.outcome === "string" ? body.outcome : "Pending",
    });
    return { ok: true, entry };
  });
}
