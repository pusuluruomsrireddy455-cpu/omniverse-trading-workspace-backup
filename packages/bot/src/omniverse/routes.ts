import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  parseCookieValue,
  SESSION_COOKIE_NAME,
  type AdminAuthenticator,
} from "../auth.js";
import { getOmniverseRegistry } from "./registry.js";
import {
  compareStrategies,
  evaluateRobustness,
  runResearchPipeline,
  runWalkForwardValidation,
} from "./omni-research.js";
import type {
  BacktestExecutionTiming,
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
  "VOL_CONFIRMED_EMA_ATR",
];
const VALID_MARKETS: MarketClass[] = ["CRYPTO", "NSE_BSE", "INTL_EQUITIES", "FOREX", "COMMODITIES"];

function asPlainObject(val: unknown): Record<string, unknown> {
  return val && typeof val === "object" && !Array.isArray(val) ? (val as Record<string, unknown>) : {};
}

export function isSecureRequest(req: FastifyRequest): boolean {
  if (process.env.FORCE_SECURE_COOKIE === "true") return true;

  const protoHeader = req.headers["x-forwarded-proto"];
  const protoRaw = Array.isArray(protoHeader) ? protoHeader[0] : protoHeader;
  if (protoRaw) {
    const firstProto = protoRaw.split(",")[0]?.trim().toLowerCase();
    if (firstProto === "https") return true;
  }

  const forwardedHeader = req.headers.forwarded;
  const forwardedRaw = Array.isArray(forwardedHeader) ? forwardedHeader[0] : forwardedHeader;
  if (forwardedRaw && /\bproto=https\b/i.test(forwardedRaw)) return true;

  if ((req as { protocol?: string }).protocol === "https") return true;

  // Defensive fallback behind reverse proxies that omit X-Forwarded-Proto:
  // browsers only emit https:// Origin or Referer headers when the document was served over HTTPS.
  const originHeader = Array.isArray(req.headers.origin) ? req.headers.origin[0] : req.headers.origin;
  if (typeof originHeader === "string" && originHeader.toLowerCase().startsWith("https://")) {
    return true;
  }
  const refererHeader = Array.isArray(req.headers.referer) ? req.headers.referer[0] : req.headers.referer;
  if (typeof refererHeader === "string" && refererHeader.toLowerCase().startsWith("https://")) {
    return true;
  }

  return false;
}

function parseExecutionTiming(val: unknown): BacktestExecutionTiming {
  return val === "NEXT_OPEN" ? "NEXT_OPEN" : "SIGNAL_CLOSE";
}

function parseOptionalBoundedNumber(val: unknown, min: number, max: number): number | undefined {
  if (val === undefined || val === null || val === "") return undefined;
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return Math.min(max, Math.max(min, n));
}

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
      error:
        auth.reason ||
        "Administrator access is disabled (fail-closed). Set a strong ADMIN_PASSWORD (12+ chars) in the server environment.",
    });
    return false;
  }
  const clientKey = req.ip || req.socket?.remoteAddress || "unknown";
  if (!auth.verifyRequest(req.headers, clientKey).authenticated) {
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
      PAPER_TRADING_ONLY: true,
      LIVE_TRADING_ENABLED: false,
      BROKER_CONNECTED: overview.BROKER_CONNECTED,
      adminAuthEnabled: adminAuth.enabled,
      killSwitchEngaged: overview.killSwitchEngaged,
      engineCount: overview.engineCount,
      healthyCount: overview.healthyCount,
      degradedCount: overview.degradedCount,
      timestamp: overview.timestamp,
    };
  });

  // --- HttpOnly Server-Side Admin Session Endpoints ---
  fastify.post("/api/omniverse/auth/login", async (req, reply) => {
    const body = asPlainObject(req.body);
    const password = typeof body.password === "string" ? body.password : "";
    const clientKey = req.ip || req.socket?.remoteAddress || "unknown";
    const result = adminAuth.loginWithPassword(password, clientKey);
    if (!result.ok || !result.sessionId || !result.expiresAt) {
      const status = result.code === "RATE_LIMITED" ? 429 : 401;
      return reply.status(status).send({
        ok: false,
        code: result.code ?? "UNAUTHORIZED",
        error: result.error ?? "Incorrect authorization password.",
      });
    }
    reply.header("Set-Cookie", buildSessionCookieHeader(result.sessionId, result.expiresAt, isSecureRequest(req)));
    return {
      ok: true,
      authenticated: true,
      expiresAt: result.expiresAt,
      sessionMode: "HTTPONLY_COOKIE",
    };
  });

  fastify.post("/api/omniverse/auth/logout", async (req, reply) => {
    const sid = parseCookieValue(req.headers.cookie, SESSION_COOKIE_NAME);
    if (sid) adminAuth.revokeSession(sid);
    reply.header("Set-Cookie", buildClearSessionCookieHeader(isSecureRequest(req)));
    return { ok: true, authenticated: false };
  });

  fastify.get("/api/omniverse/auth/session", async (req) => {
    const clientKey = req.ip || req.socket?.remoteAddress || "unknown";
    const check = adminAuth.enabled
      ? adminAuth.verifyRequest(req.headers, clientKey)
      : { authenticated: false, via: "NONE" as const };
    return {
      enabled: adminAuth.enabled,
      authenticated: check.authenticated,
      via: check.via,
      expiresAt: check.expiresAt ?? null,
      reason: adminAuth.enabled ? null : adminAuth.reason,
    };
  });

  fastify.get("/api/omniverse/auth/status", async (req) => {
    const clientKey = req.ip || req.socket?.remoteAddress || "unknown";
    const check = adminAuth.enabled
      ? adminAuth.verifyRequest(req.headers, clientKey)
      : { authenticated: false, via: "NONE" as const };
    return {
      enabled: adminAuth.enabled,
      authenticated: check.authenticated,
      via: check.via,
      expiresAt: check.expiresAt ?? null,
      reason: adminAuth.enabled ? null : adminAuth.reason,
    };
  });

  fastify.get("/api/omniverse/engines", async () => {
    return registry.getHealthOverview();
  });

  // Real backend-aggregated event stream (protected — contains audit & order history)
  fastify.get("/api/omniverse/events", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    type StreamEvent = {
      id: string;
      timestamp: number;
      source: string;
      severity: "INFO" | "SUCCESS" | "WARN" | "CRITICAL";
      code: string;
      message: string;
    };
    const events: StreamEvent[] = [];

    for (const a of registry.guard.getAuditLog(20)) {
      events.push({
        id: `evt_${a.id}`,
        timestamp: a.timestamp,
        source: "OMNI GUARD",
        severity:
          a.decision === "REJECTED" || a.decision === "KILL_SWITCH"
            ? "CRITICAL"
            : a.decision === "ALLOWED"
            ? "SUCCESS"
            : "WARN",
        code: a.code,
        message: a.reason,
      });
    }

    const snap = registry.execute.getSnapshot();
    for (const o of snap.orders.slice(0, 12)) {
      events.push({
        id: `evt_${o.id}`,
        timestamp: o.updatedAt,
        source: "OMNI EXECUTE",
        severity: o.status === "FILLED" ? "SUCCESS" : o.status === "REJECTED" ? "CRITICAL" : "INFO",
        code: `ORDER_${o.status}`,
        message: `${o.side} ${o.quantity} ${o.symbol} (${o.type})${o.filledPrice ? ` filled @ ${o.filledPrice}` : ""}`,
      });
    }

    for (const b of registry.backtest.getHistory().slice(0, 6)) {
      events.push({
        id: `evt_${b.id}`,
        timestamp: b.executedAt,
        source: "OMNI BACKTEST",
        severity: "INFO",
        code: "SIM_COMPLETE",
        message: `${b.strategyName} on ${b.symbol} (${b.timeframe}, ${b.provenance}): ${b.metrics.totalReturnPct >= 0 ? "+" : ""}${b.metrics.totalReturnPct}%`,
      });
    }

    for (const eng of registry.getAllSnapshots()) {
      for (const err of eng.recentErrors.slice(0, 3)) {
        events.push({
          id: `evt_${eng.code}_${err.timestamp}`,
          timestamp: err.timestamp,
          source: eng.name,
          severity: "WARN",
          code: err.code,
          message: err.message,
        });
      }
    }

    events.sort((a, b) => b.timestamp - a.timestamp);
    return {
      events: events.slice(0, 35),
      count: events.length,
      paperTradingOnly: true,
      timestamp: Date.now(),
    };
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
      const lastBar = series.candles[series.candles.length - 1];
      registry.execute.markToMarket(series.symbol, lastBar.close, {
        provenance: series.provenance,
        timestamp: lastBar.timestamp,
      });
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
    let multiTimeframe = null;
    if (q.multiTimeframe === "true") {
      const tfs: Timeframe[] = ["15m", "1h", "4h", "1d"];
      const allSeries = await Promise.all(
        tfs.map(async (tf) => {
          const s = await registry.data.getMarketSeries({ symbol, timeframe: tf, limit: 120, mode });
          return { timeframe: tf, candles: s.candles, provenance: s.provenance };
        }),
      );
      multiTimeframe = registry.intelligence.analyzeMultiTimeframe(series.symbol, allSeries);
    }
    return {
      report,
      multiTimeframe,
      notes: registry.intelligence.getNotes(q.allNotes === "true" ? undefined : series.symbol),
      allNotes: registry.intelligence.getNotes(),
    };
  });

  // --- Engine 3: Strategy Library & Signal History ---
  fastify.get("/api/omniverse/strategies", async () => {
    return { strategies: registry.quant.listStrategies() };
  });

  fastify.get("/api/omniverse/signals", async (req) => {
    const q = (req.query ?? {}) as Record<string, unknown>;
    const symbol = typeof q.symbol === "string" && q.symbol.trim() ? q.symbol.trim() : "BTC/USDT";
    const timeframe = parseTimeframe(q.timeframe, "1h");
    const mode = parseMode(q.mode);
    const strategyId =
      typeof q.strategyId === "string" && VALID_STRATEGIES.includes(q.strategyId as StrategyId)
        ? (q.strategyId as StrategyId)
        : "EMA_CROSSOVER";

    const series = await registry.data.getMarketSeries({ symbol, timeframe, limit: 180, mode });
    if (series.candles.length < 30) {
      return {
        symbol: series.symbol,
        timeframe,
        strategyId,
        provenance: series.provenance,
        signals: [],
        resolvedParams: {},
      };
    }

    const { resolvedParams, events } = registry.quant.generateSignalEvents(strategyId, series.candles, {});

    return {
      symbol: series.symbol,
      timeframe,
      strategyId,
      provenance: series.provenance,
      resolvedParams,
      barCount: series.candles.length,
      buyCount: events.filter((e) => e.signal === "BUY").length,
      sellCount: events.filter((e) => e.signal === "SELL").length,
      signals: [...events].reverse().slice(0, 40),
    };
  });

  // --- Safe read-only platform settings & security posture ---
  fastify.get("/api/omniverse/settings", async () => {
    const overview = registry.getHealthOverview();
    return {
      platform: "OMNIVERSE TRADING",
      edition: "Institutional Quantitative Terminal",
      license: "Apache-2.0 (OpenTrader core preserved)",
      paperTradingOnly: true,
      liveTradingAllowed: false,
      adminAuthEnabled: adminAuth.enabled,
      killSwitchEngaged: overview.killSwitchEngaged,
      engineCount: overview.engineCount,
      instrumentCount: registry.data.listInstruments().length,
      divisions: [
        { id: "PROPRIETARY_TRADING", name: "Omniverse Proprietary Trading", scope: "Quant research, backtesting, risk-adjusted paper execution" },
        { id: "FINANCIAL_TECHNOLOGY", name: "Omniverse Financial Technology", scope: "Institutional terminal, data pipelines, analytics & reporting" },
      ],
      securityPosture: {
        authScheme: "scrypt + timingSafeEqual + per-IP rate limiter",
        failClosedAuth: true,
        browserCredentialStorage: "In-memory tab state only (no localStorage)",
        exchangeMode: "PaperExchange enforced (no real API keys accepted)",
        riskGate: "OMNI GUARD independent pre-trade validation",
      },
      marketProviders: [
        { id: "binance-public-rest", assetClass: "CRYPTO", type: "Public read-only REST (LIVE)" },
        { id: "yahoo-public-chart", assetClass: "NSE_BSE / INTL_EQUITIES / FOREX", type: "Public chart API (DELAYED)" },
        { id: "deterministic-sim", assetClass: "ALL", type: "Offline mathematical generator (SIMULATED)" },
      ],
    };
  });

  // --- Engine 4: Statistical Forecast ---
  fastify.get("/api/omniverse/predict", async (req, reply) => {
    const q = (req.query ?? {}) as Record<string, unknown>;
    const symbol = typeof q.symbol === "string" && q.symbol.trim() ? q.symbol.trim() : "BTC/USDT";
    const timeframe = parseTimeframe(q.timeframe, "1h");
    const mode = parseMode(q.mode);
    const rawHorizon = Number(q.horizon);
    const horizon = Number.isFinite(rawHorizon) ? Math.min(36, Math.max(3, Math.round(rawHorizon))) : 12;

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
    const body = asPlainObject(req.body);
    const symbol = typeof body.symbol === "string" && body.symbol.trim() ? body.symbol.trim() : "BTC/USDT";
    const timeframe = parseTimeframe(body.timeframe, "1h");
    const strategyId =
      typeof body.strategyId === "string" && VALID_STRATEGIES.includes(body.strategyId as StrategyId)
        ? (body.strategyId as StrategyId)
        : "EMA_CROSSOVER";
    const mode = parseMode(body.mode);
    const limit = parseLimit(body.limit, 220);

    let startMs: number | null = null;
    let endMs: number | null = null;
    if (typeof body.startDate === "string" && body.startDate.trim()) {
      const parsed = Date.parse(body.startDate);
      if (!Number.isFinite(parsed)) {
        return reply.status(400).send({ ok: false, code: "INVALID_DATE", error: "Invalid startDate format." });
      }
      startMs = parsed;
    }
    if (typeof body.endDate === "string" && body.endDate.trim()) {
      const parsed = Date.parse(body.endDate);
      if (!Number.isFinite(parsed)) {
        return reply.status(400).send({ ok: false, code: "INVALID_DATE", error: "Invalid endDate format." });
      }
      endMs = parsed + 86_399_999;
    }
    if (startMs !== null && endMs !== null && startMs > endMs) {
      return reply.status(400).send({ ok: false, code: "INVALID_DATE_RANGE", error: "startDate must precede endDate." });
    }

    const series = await registry.data.getMarketSeries({ symbol, timeframe, limit, mode });
    let btCandles = series.candles;
    if (startMs !== null) btCandles = btCandles.filter((c) => c.timestamp >= startMs!);
    if (endMs !== null) btCandles = btCandles.filter((c) => c.timestamp <= endMs!);
    if (btCandles.length < 30) {
      return reply.status(422).send({
        ok: false,
        provenance: series.provenance,
        error: "Insufficient validated candles in selected range (minimum 30 required). Clear dates or switch to SIMULATED mode.",
      });
    }

    const rawParams = asPlainObject(body.params);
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
      executionTiming: parseExecutionTiming(body.executionTiming),
      stopLossPct: parseOptionalBoundedNumber(body.stopLossPct, 0.25, 50),
      takeProfitPct: parseOptionalBoundedNumber(body.takeProfitPct, 0.25, 200),
      candles: btCandles,
      provenance: series.provenance,
      source: series.source,
    });

    return { ok: true, result };
  });

  // --- Stage F: Quantitative Research & Strategy Comparison (read-only simulation) ---
  fastify.post("/api/omniverse/research/compare", async (req, reply) => {
    const body = asPlainObject(req.body);
    const symbol = typeof body.symbol === "string" && body.symbol.trim() ? body.symbol.trim() : "BTC/USDT";
    const timeframe = parseTimeframe(body.timeframe, "1h");
    const mode = parseMode(body.mode);
    const limit = parseLimit(body.limit, 240);
    const series = await registry.data.getMarketSeries({ symbol, timeframe, limit, mode });
    if (series.candles.length < 30) {
      return reply.status(422).send({
        ok: false,
        provenance: series.provenance,
        error: "Insufficient validated candles for strategy comparison (minimum 30 required).",
      });
    }
    const strategyIds = Array.isArray(body.strategyIds)
      ? body.strategyIds.filter(
          (id): id is StrategyId => typeof id === "string" && VALID_STRATEGIES.includes(id as StrategyId),
        )
      : undefined;
    const clamp = (v: unknown, min: number, max: number, fb: number) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb;
    };
    const report = compareStrategies(registry.quant, registry.backtest, {
      symbol: series.symbol,
      timeframe,
      candles: series.candles,
      provenance: series.provenance,
      source: series.source,
      strategyIds,
      initialCapital: clamp(body.initialCapital, 500, 10_000_000, 100_000),
      positionSizePct: clamp(body.positionSizePct, 5, 100, 50),
      feeBps: clamp(body.feeBps, 0, 100, 6),
      slippageBps: clamp(body.slippageBps, 0, 100, 3),
      spreadBps: clamp(body.spreadBps, 0, 100, 4),
      executionTiming: body.executionTiming === "SIGNAL_CLOSE" ? "SIGNAL_CLOSE" : "NEXT_OPEN",
      stopLossPct: parseOptionalBoundedNumber(body.stopLossPct, 0.25, 50),
      takeProfitPct: parseOptionalBoundedNumber(body.takeProfitPct, 0.25, 200),
      trainPct: clamp(body.trainPct, 40, 75, 60),
      validationPct: clamp(body.validationPct, 10, 30, 20),
    });
    return { ok: true, report };
  });

  fastify.post("/api/omniverse/research/walk-forward", async (req, reply) => {
    const body = asPlainObject(req.body);
    const symbol = typeof body.symbol === "string" && body.symbol.trim() ? body.symbol.trim() : "BTC/USDT";
    const timeframe = parseTimeframe(body.timeframe, "1h");
    const mode = parseMode(body.mode);
    const limit = parseLimit(body.limit, 240);
    const strategyId =
      typeof body.strategyId === "string" && VALID_STRATEGIES.includes(body.strategyId as StrategyId)
        ? (body.strategyId as StrategyId)
        : "EMA_CROSSOVER";
    const series = await registry.data.getMarketSeries({ symbol, timeframe, limit, mode });
    if (series.candles.length < 30) {
      return reply.status(422).send({
        ok: false,
        provenance: series.provenance,
        error: "Insufficient validated candles for walk-forward validation.",
      });
    }
    const rawParams = asPlainObject(body.params);
    const params: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawParams)) {
      const n = Number(v);
      if (Number.isFinite(n)) params[k] = n;
    }
    const report = runWalkForwardValidation(registry.quant, registry.backtest, {
      symbol: series.symbol,
      timeframe,
      candles: series.candles,
      provenance: series.provenance,
      source: series.source,
      strategyId,
      params,
      foldCount: Number.isFinite(Number(body.foldCount)) ? Number(body.foldCount) : 3,
      executionTiming: body.executionTiming === "SIGNAL_CLOSE" ? "SIGNAL_CLOSE" : "NEXT_OPEN",
    });
    return { ok: true, report };
  });

  fastify.post("/api/omniverse/research/robustness", async (req, reply) => {
    const body = asPlainObject(req.body);
    const symbol = typeof body.symbol === "string" && body.symbol.trim() ? body.symbol.trim() : "BTC/USDT";
    const timeframe = parseTimeframe(body.timeframe, "1h");
    const mode = parseMode(body.mode);
    const limit = parseLimit(body.limit, 240);
    const strategyId =
      typeof body.strategyId === "string" && VALID_STRATEGIES.includes(body.strategyId as StrategyId)
        ? (body.strategyId as StrategyId)
        : "EMA_CROSSOVER";
    const series = await registry.data.getMarketSeries({ symbol, timeframe, limit, mode });
    if (series.candles.length < 30) {
      return reply.status(422).send({
        ok: false,
        provenance: series.provenance,
        error: "Insufficient validated candles for robustness evaluation.",
      });
    }
    const rawParams = asPlainObject(body.params);
    const params: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawParams)) {
      const n = Number(v);
      if (Number.isFinite(n)) params[k] = n;
    }
    const report = evaluateRobustness(registry.quant, registry.backtest, {
      symbol: series.symbol,
      timeframe,
      candles: series.candles,
      provenance: series.provenance,
      source: series.source,
      strategyId,
      params,
      executionTiming: body.executionTiming === "SIGNAL_CLOSE" ? "SIGNAL_CLOSE" : "NEXT_OPEN",
    });
    return { ok: true, report };
  });

  fastify.post("/api/omniverse/research/pipeline", async (req, reply) => {
    const body = asPlainObject(req.body);
    const symbol = typeof body.symbol === "string" && body.symbol.trim() ? body.symbol.trim() : "BTC/USDT";
    const timeframe = parseTimeframe(body.timeframe, "1h");
    const mode = parseMode(body.mode);
    const limit = parseLimit(body.limit, 200);
    const strategyId =
      typeof body.strategyId === "string" && VALID_STRATEGIES.includes(body.strategyId as StrategyId)
        ? (body.strategyId as StrategyId)
        : "EMA_CROSSOVER";
    const result = await runResearchPipeline(registry, {
      symbol,
      timeframe,
      strategyId,
      limit,
      mode,
      executionTiming: body.executionTiming === "SIGNAL_CLOSE" ? "SIGNAL_CLOSE" : "NEXT_OPEN",
    });
    if (!result.ok) {
      return reply.status(422).send(result);
    }
    return result;
  });

  fastify.get("/api/omniverse/backtests", async () => {
    return { history: registry.backtest.getHistory() };
  });

  // --- Protected Read-Only Private Account, Risk, Audit & Performance Endpoints ---
  fastify.get("/api/omniverse/portfolio", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    return registry.execute.getSnapshot();
  });

  fastify.get("/api/omniverse/risk", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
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
      auditChain: registry.guard.verifyAuditChain(),
      auditLog: registry.guard.getAuditLog(60),
    };
  });

  // --- Engine 8: Performance & Export ---
  fastify.get("/api/omniverse/performance", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    return registry.performance.getReport();
  });

  fastify.get("/api/omniverse/export", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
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
    const body = asPlainObject(req.body);
    const rawSide = typeof body.side === "string" ? body.side.toUpperCase() : "";
    const rawType = typeof body.type === "string" ? body.type.toUpperCase() : "";
    if (rawSide !== "BUY" && rawSide !== "SELL") {
      return reply.status(400).send({ ok: false, code: "INVALID_SIDE", error: "Order side must be BUY or SELL." });
    }
    if (rawType !== "MARKET" && rawType !== "LIMIT") {
      return reply.status(400).send({ ok: false, code: "INVALID_TYPE", error: "Order type must be MARKET or LIMIT." });
    }
    const side: OrderSide = rawSide;
    const type: OrderType = rawType;
    const symbol = typeof body.symbol === "string" ? body.symbol.trim() : "";
    if (!symbol) {
      return reply.status(400).send({ ok: false, code: "INVALID_SYMBOL", error: "Order symbol is required." });
    }
    const quantity = Number(body.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return reply.status(400).send({ ok: false, code: "INVALID_QUANTITY", error: "Order quantity must be a positive finite number." });
    }
    const limitPrice = body.limitPrice !== undefined && body.limitPrice !== "" ? Number(body.limitPrice) : undefined;
    if (type === "LIMIT" && (limitPrice === undefined || !Number.isFinite(limitPrice) || limitPrice <= 0)) {
      return reply.status(400).send({ ok: false, code: "INVALID_LIMIT_PRICE", error: "LIMIT orders require a positive finite limitPrice." });
    }
    const reqMode = typeof body.mode === "string" ? body.mode : "PAPER_ONLY";
    if (reqMode.toUpperCase() !== "PAPER" && reqMode.toUpperCase() !== "PAPER_ONLY") {
      return reply.status(400).send({
        ok: false,
        code: "PAPER_TRADING_ONLY",
        error: "Live execution mode is strictly disabled. Only PAPER execution is allowed.",
      });
    }
    const rawDataMode = typeof body.dataMode === "string" ? body.dataMode.toLowerCase() : "auto";
    const dataMode: "auto" | "live" | "simulated" =
      rawDataMode === "simulated" ? "simulated" : rawDataMode === "live" ? "live" : "auto";

    const suppliedRef =
      body.referencePrice !== undefined && body.referencePrice !== "" ? Number(body.referencePrice) : undefined;
    if (suppliedRef !== undefined && (!Number.isFinite(suppliedRef) || suppliedRef <= 0)) {
      return reply.status(400).send({ ok: false, code: "INVALID_REFERENCE_PRICE", error: "referencePrice must be a positive finite number." });
    }
    const allowClientRefPrice = process.env.ALLOW_TEST_REFERENCE_PRICE === "true" && dataMode === "simulated";
    if (suppliedRef !== undefined && !allowClientRefPrice) {
      return reply.status(400).send({
        ok: false,
        code: "CLIENT_REFERENCE_PRICE_BLOCKED",
        error: "Arbitrary client-supplied referencePrice is disabled. Server-verified market prices are required (set ALLOW_TEST_REFERENCE_PRICE=true with dataMode='simulated' only in isolated testing).",
      });
    }

    if (registry.execute.isStopped()) {
      return reply.status(400).send({
        ok: false,
        code: "ENGINE_STOPPED",
        error: "OMNI EXECUTE (E7) is currently STOPPED by administrator. Start the engine to resume paper order execution.",
      });
    }

    const instrument = registry.data.getInstrument(symbol);
    if (!instrument) {
      return reply.status(400).send({ ok: false, code: "UNKNOWN_INSTRUMENT", error: `Unsupported symbol: ${symbol}` });
    }

    // Enforce server-verified market price whenever dataMode === "live" OR no explicit test referencePrice is supplied.
    // Never silently substitute hardcoded seed prices for live/auto paper orders.
    let resolvedRefPrice: number | undefined = suppliedRef;
    let priceSource: string | undefined;
    let priceProvenance: "LIVE" | "DELAYED" | "HISTORICAL" | "CACHED" | "SIMULATED" | "UNAVAILABLE" | undefined;
    let priceTimestamp: number | null = null;

    if (dataMode === "live" || suppliedRef === undefined) {
      const verified = await registry.data.getVerifiedQuote(instrument.symbol, { mode: dataMode });
      if (verified.provenance === "UNAVAILABLE" || !Number.isFinite(verified.price) || verified.price <= 0) {
        return reply.status(503).send({
          ok: false,
          code: "MARKET_PRICE_UNAVAILABLE",
          error: `Verified market price for ${instrument.symbol} is currently unavailable (${verified.error || "upstream feed unreachable"}). Order was not submitted.`,
          provenance: "UNAVAILABLE",
        });
      }
      if (verified.isStale && verified.provenance === "LIVE" && process.env.ALLOW_STALE_TEST_QUOTES !== "true") {
        return reply.status(400).send({
          ok: false,
          code: "STALE_QUOTE_REJECTED",
          error: `Market quote for ${instrument.symbol} is stale. Order rejected fail-closed.`,
        });
      }
      resolvedRefPrice = verified.price;
      priceSource = verified.provider;
      priceProvenance = verified.provenance;
      priceTimestamp = verified.timestamp;
    } else {
      priceSource = "Test-mode simulated reference price (non-live)";
      priceProvenance = "SIMULATED";
      priceTimestamp = null;
    }

    const outcome = registry.execute.submitOrder({
      symbol: instrument.symbol,
      side,
      type,
      quantity,
      limitPrice,
      referencePrice: resolvedRefPrice,
      priceSource,
      priceProvenance,
      priceTimestamp,
      strategyId: typeof body.strategyId === "string" ? body.strategyId : "MANUAL_PAPER",
      clientOrderId: typeof body.clientOrderId === "string" ? body.clientOrderId : undefined,
      mode: reqMode,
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
    const body = asPlainObject(req.body);
    const startingCash = body.startingCashUsd !== undefined ? Number(body.startingCashUsd) : 100_000;
    const snapshot = registry.execute.resetAccount(startingCash);
    return { ok: true, portfolio: snapshot };
  });

  fastify.post("/api/omniverse/risk/limits", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asPlainObject(req.body);
    const limits = registry.guard.updateLimits(body, process.env.ADMIN_DISPLAY_NAME || "Admin");
    return { ok: true, limits };
  });

  fastify.post("/api/omniverse/risk/kill-switch", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asPlainObject(req.body);
    const engaged = Boolean(body.engaged);
    const reason = typeof body.reason === "string" ? body.reason : null;
    const killSwitch = registry.guard.setKillSwitch(engaged, reason, process.env.ADMIN_DISPLAY_NAME || "Admin");
    return { ok: true, killSwitch };
  });

  fastify.post("/api/omniverse/notes", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asPlainObject(req.body);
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
    const body = asPlainObject(req.body);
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
