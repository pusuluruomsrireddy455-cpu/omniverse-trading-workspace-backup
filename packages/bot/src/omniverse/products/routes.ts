import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { AdminAuthenticator } from "../../auth.js";
import { getOmniverseRegistry } from "../registry.js";
import type {
  BacktestExecutionTiming,
  MarketClass,
  StrategyId,
  Timeframe,
} from "../types.js";
import {
  createStateBackup,
  listStateBackups,
  restoreStateBackup,
  validateStateBackup,
} from "../ops/backup-manager.js";
import { getAdminConfigSummary, getPublicConfigSummary, loadAndValidateOpsConfig } from "../ops/config.js";
import { getHealthMonitor } from "../ops/health-monitor.js";
import { getOpsLogger, type StructuredLogCategory, type StructuredLogLevel } from "../ops/structured-logger.js";
import { buildLiveSystemAuditReport } from "../ops/system-audit.js";
import { MarketIntelligenceProductService } from "./market-intelligence-service.js";
import { PortfolioAnalyticsProductService } from "./portfolio-analytics-service.js";
import {
  getCorrelationId,
  PRODUCT_CATALOG,
  ProductRateLimiter,
  requireProductAccountAccess,
  sendProductError,
  type ProductId,
} from "./product-registry.js";
import { QuantResearchProductService } from "./quant-research-service.js";

const VALID_TIMEFRAMES: Timeframe[] = ["5m", "15m", "1h", "4h", "1d"];
const VALID_MARKETS: MarketClass[] = ["CRYPTO", "NSE_BSE", "INTL_EQUITIES", "FOREX", "COMMODITIES"];
const VALID_STRATEGIES: StrategyId[] = [
  "EMA_CROSSOVER",
  "RSI_MEAN_REVERSION",
  "BOLLINGER_BREAKOUT",
  "MACD_MOMENTUM",
  "DUAL_FACTOR_VOL",
  "VOL_CONFIRMED_EMA_ATR",
];
const VALID_LOG_LEVELS: StructuredLogLevel[] = ["INFO", "WARN", "ERROR", "CRITICAL"];
const VALID_LOG_CATEGORIES: StructuredLogCategory[] = [
  "SECURITY",
  "PERSISTENCE",
  "RESEARCH",
  "ORDER_LIFECYCLE",
  "BACKUP",
  "HEALTH",
  "API",
  "SYSTEM",
];

function asPlainObject(val: unknown): Record<string, unknown> {
  return val && typeof val === "object" && !Array.isArray(val) ? (val as Record<string, unknown>) : {};
}

function parseTimeframe(val: unknown, fallback: Timeframe = "1h"): Timeframe {
  return typeof val === "string" && VALID_TIMEFRAMES.includes(val as Timeframe) ? (val as Timeframe) : fallback;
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

function parseExecutionTiming(val: unknown): BacktestExecutionTiming {
  return val === "SIGNAL_CLOSE" ? "SIGNAL_CLOSE" : "NEXT_OPEN";
}

function parseOptionalBoundedNumber(val: unknown, min: number, max: number): number | undefined {
  if (val === undefined || val === null || val === "") return undefined;
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return Math.min(max, Math.max(min, n));
}

function clamp(v: unknown, min: number, max: number, fb: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb;
}

function parseParamsMap(raw: unknown): Record<string, number> {
  const obj = asPlainObject(raw);
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(obj)) {
    const n = Number(v);
    if (Number.isFinite(n)) out[k] = n;
  }
  return out;
}

function checkRateLimit(
  limiter: ProductRateLimiter,
  productId: ProductId,
  maxPerMin: number,
  req: FastifyRequest,
  reply: FastifyReply,
  correlationId: string,
): boolean {
  const clientKey = req.ip || req.socket?.remoteAddress || "unknown";
  const result = limiter.check(`${productId}:${clientKey}`, maxPerMin);
  reply.header("X-RateLimit-Limit", String(maxPerMin));
  reply.header("X-RateLimit-Remaining", String(result.remaining));
  if (!result.allowed) {
    getOpsLogger().log({
      level: "WARN",
      category: "SECURITY",
      event: "RATE_LIMIT_EXCEEDED",
      message: `Rate limit exceeded for product ${productId}.`,
      correlationId,
      meta: { productId },
    });
    sendProductError(
      reply,
      429,
      productId,
      "RATE_LIMIT_EXCEEDED",
      "Rate limit exceeded for this product endpoint. Retry shortly.",
      correlationId,
    );
    return false;
  }
  return true;
}

/**
 * Registers versioned Stage G Financial Technology Product APIs (/api/v1/products/*)
 * and Stage H Operational APIs (/api/v1/ops/*).
 */
export function registerOmniverseV1Routes(fastify: FastifyInstance, adminAuth: AdminAuthenticator) {
  const registry = getOmniverseRegistry();
  const opsLogger = getOpsLogger();
  const healthMonitor = getHealthMonitor();
  const rateLimiter = new ProductRateLimiter(60_000);

  const marketIntel = new MarketIntelligenceProductService(registry);
  const quantResearch = new QuantResearchProductService(registry);
  const portfolioAnalytics = new PortfolioAnalyticsProductService(registry);

  const getPersistedSnapshot = () => ({
    version: 1 as const,
    paper: registry.execute.exportState(),
    risk: {
      limits: registry.guard.getLimits(),
      killSwitch: registry.guard.getKillSwitch(),
      auditLog: registry.guard.getAuditLog(200),
    },
    researchNotes: registry.intelligence.getNotes(),
    journal: registry.performance.getJournal(),
    backtestHistory: registry.backtest.getHistory(),
    indiaPortfolios: registry.indiaPaper?.exportState(),
    indiaWatchlist: registry.getIndiaWatchlist(),
    boardroom: registry.boardroom?.exportState(),
    autonomousPipeline: registry.pipeline?.exportState(),
    marketScheduler: registry.scheduler?.exportState(),
    copyStrategies: registry.copyStrategy?.exportState(),
    financialDocuments: registry.financialDocs?.exportState(),
  });

  // =========================================================================
  // STAGE G: PRODUCT REGISTRY & HEALTH (Public Read-Only)
  // =========================================================================
  fastify.get("/api/v1/products", async () => {
    const cfg = loadAndValidateOpsConfig();
    return {
      ok: true,
      apiVersion: "v1",
      paperTradingOnly: true,
      products: PRODUCT_CATALOG,
      platformDefaults: getPublicConfigSummary(cfg, adminAuth.enabled),
      generatedAt: Date.now(),
    };
  });

  fastify.get("/api/v1/products/health", async () => {
    const reports = [marketIntel.health(), quantResearch.health(), portfolioAnalytics.health()];
    const overallStatus = reports.some((r) => r.status === "FAILED")
      ? "FAILED"
      : reports.some((r) => r.status === "DEGRADED")
      ? "DEGRADED"
      : "HEALTHY";
    return {
      ok: overallStatus !== "FAILED",
      status: overallStatus,
      paperTradingOnly: true,
      products: reports,
      checkedAt: Date.now(),
    };
  });

  // =========================================================================
  // P1: MARKET INTELLIGENCE PRODUCT (Public Read-Only)
  // =========================================================================
  fastify.get("/api/v1/products/market-intelligence/markets", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    if (!checkRateLimit(rateLimiter, "MARKET_INTELLIGENCE", marketIntel.definition.rateLimitPerMin, req, reply, correlationId)) {
      return;
    }
    const q = asPlainObject(req.query);
    const marketClass =
      typeof q.marketClass === "string" && VALID_MARKETS.includes(q.marketClass as MarketClass)
        ? (q.marketClass as MarketClass)
        : undefined;
    return marketIntel.discoverMarkets({
      marketClass,
      search: typeof q.search === "string" ? q.search : undefined,
      page: q.page,
      pageSize: q.pageSize,
    });
  });

  fastify.get("/api/v1/products/market-intelligence/candles", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    if (!checkRateLimit(rateLimiter, "MARKET_INTELLIGENCE", marketIntel.definition.rateLimitPerMin, req, reply, correlationId)) {
      return;
    }
    const q = asPlainObject(req.query);
    const symbol = typeof q.symbol === "string" && q.symbol.trim() ? q.symbol.trim() : "BTC/USDT";
    const timeframe = parseTimeframe(q.timeframe, "1h");
    const limit = parseLimit(q.limit, 120);
    const mode = parseMode(q.mode);
    return marketIntel.getHistoricalSeries({ symbol, timeframe, limit, mode });
  });

  fastify.get("/api/v1/products/market-intelligence/analysis", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    if (!checkRateLimit(rateLimiter, "MARKET_INTELLIGENCE", marketIntel.definition.rateLimitPerMin, req, reply, correlationId)) {
      return;
    }
    const q = asPlainObject(req.query);
    const symbol = typeof q.symbol === "string" && q.symbol.trim() ? q.symbol.trim() : "BTC/USDT";
    const timeframe = parseTimeframe(q.timeframe, "1h");
    const mode = parseMode(q.mode);
    return marketIntel.analyzeConditions({
      symbol,
      timeframe,
      mode,
      includeMultiTimeframe: q.multiTimeframe === "true",
    });
  });

  fastify.get("/api/v1/products/market-intelligence/providers", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    if (!checkRateLimit(rateLimiter, "MARKET_INTELLIGENCE", marketIntel.definition.rateLimitPerMin, req, reply, correlationId)) {
      return;
    }
    return marketIntel.getProviderFreshness();
  });

  // =========================================================================
  // P2: QUANTITATIVE RESEARCH PRODUCT (Public Read-Only — NO Execution Path)
  // =========================================================================
  fastify.get("/api/v1/products/quant-research/strategies", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    if (!checkRateLimit(rateLimiter, "QUANT_RESEARCH", quantResearch.definition.rateLimitPerMin, req, reply, correlationId)) {
      return;
    }
    const q = asPlainObject(req.query);
    return quantResearch.listStrategyCatalog({
      category: typeof q.category === "string" ? q.category : undefined,
      page: q.page,
      pageSize: q.pageSize,
    });
  });

  fastify.get("/api/v1/products/quant-research/indicators", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    if (!checkRateLimit(rateLimiter, "QUANT_RESEARCH", quantResearch.definition.rateLimitPerMin, req, reply, correlationId)) {
      return;
    }
    return quantResearch.getIndicatorCatalog();
  });

  fastify.post("/api/v1/products/quant-research/backtest", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    if (!checkRateLimit(rateLimiter, "QUANT_RESEARCH", quantResearch.definition.rateLimitPerMin, req, reply, correlationId)) {
      return;
    }
    const body = asPlainObject(req.body);
    const symbol = typeof body.symbol === "string" && body.symbol.trim() ? body.symbol.trim() : "BTC/USDT";
    const timeframe = parseTimeframe(body.timeframe, "1h");
    const strategyId =
      typeof body.strategyId === "string" && VALID_STRATEGIES.includes(body.strategyId as StrategyId)
        ? (body.strategyId as StrategyId)
        : "EMA_CROSSOVER";
    const mode = parseMode(body.mode);
    const limit = parseLimit(body.limit, 220);

    opsLogger.log({
      level: "INFO",
      category: "RESEARCH",
      engineId: "OMNI_BACKTEST",
      correlationId,
      event: "RESEARCH_BACKTEST",
      message: `Executed read-only backtest (${strategyId} on ${symbol} ${timeframe}, mode=${mode}).`,
    });

    const outcome = await quantResearch.runBacktestReport({
      symbol,
      timeframe,
      strategyId,
      mode,
      limit,
      params: parseParamsMap(body.params),
      initialCapital: clamp(body.initialCapital, 500, 10_000_000, 100_000),
      positionSizePct: clamp(body.positionSizePct, 5, 100, 50),
      feeBps: clamp(body.feeBps, 0, 100, 6),
      slippageBps: clamp(body.slippageBps, 0, 100, 3),
      spreadBps: clamp(body.spreadBps, 0, 100, 4),
      outOfSamplePct: clamp(body.outOfSamplePct, 0, 50, 25),
      executionTiming: parseExecutionTiming(body.executionTiming),
      stopLossPct: parseOptionalBoundedNumber(body.stopLossPct, 0.25, 50),
      takeProfitPct: parseOptionalBoundedNumber(body.takeProfitPct, 0.25, 200),
    });

    if (!outcome.ok) {
      return sendProductError(reply, 422, "QUANT_RESEARCH", "INSUFFICIENT_DATA", outcome.error, correlationId);
    }
    return outcome;
  });

  fastify.post("/api/v1/products/quant-research/compare", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    if (!checkRateLimit(rateLimiter, "QUANT_RESEARCH", quantResearch.definition.rateLimitPerMin, req, reply, correlationId)) {
      return;
    }
    const body = asPlainObject(req.body);
    const symbol = typeof body.symbol === "string" && body.symbol.trim() ? body.symbol.trim() : "BTC/USDT";
    const timeframe = parseTimeframe(body.timeframe, "1h");
    const mode = parseMode(body.mode);
    const limit = parseLimit(body.limit, 240);
    const strategyIds = Array.isArray(body.strategyIds)
      ? body.strategyIds.filter(
          (id): id is StrategyId => typeof id === "string" && VALID_STRATEGIES.includes(id as StrategyId),
        )
      : undefined;

    const outcome = await quantResearch.runSplitComparison({
      symbol,
      timeframe,
      mode,
      limit,
      strategyIds,
      initialCapital: clamp(body.initialCapital, 500, 10_000_000, 100_000),
      positionSizePct: clamp(body.positionSizePct, 5, 100, 50),
      feeBps: clamp(body.feeBps, 0, 100, 6),
      slippageBps: clamp(body.slippageBps, 0, 100, 3),
      spreadBps: clamp(body.spreadBps, 0, 100, 4),
      executionTiming: parseExecutionTiming(body.executionTiming),
      stopLossPct: parseOptionalBoundedNumber(body.stopLossPct, 0.25, 50),
      takeProfitPct: parseOptionalBoundedNumber(body.takeProfitPct, 0.25, 200),
      trainPct: clamp(body.trainPct, 40, 75, 60),
      validationPct: clamp(body.validationPct, 10, 30, 20),
    });

    if (!outcome.ok) {
      return sendProductError(reply, 422, "QUANT_RESEARCH", "INSUFFICIENT_DATA", outcome.error, correlationId);
    }
    return outcome;
  });

  fastify.post("/api/v1/products/quant-research/walk-forward", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    if (!checkRateLimit(rateLimiter, "QUANT_RESEARCH", quantResearch.definition.rateLimitPerMin, req, reply, correlationId)) {
      return;
    }
    const body = asPlainObject(req.body);
    const symbol = typeof body.symbol === "string" && body.symbol.trim() ? body.symbol.trim() : "BTC/USDT";
    const timeframe = parseTimeframe(body.timeframe, "1h");
    const strategyId =
      typeof body.strategyId === "string" && VALID_STRATEGIES.includes(body.strategyId as StrategyId)
        ? (body.strategyId as StrategyId)
        : "EMA_CROSSOVER";

    const outcome = await quantResearch.runWalkForward({
      symbol,
      timeframe,
      mode: parseMode(body.mode),
      limit: parseLimit(body.limit, 240),
      strategyId,
      params: parseParamsMap(body.params),
      foldCount: clamp(body.foldCount, 2, 6, 3),
      executionTiming: parseExecutionTiming(body.executionTiming),
    });

    if (!outcome.ok) {
      return sendProductError(reply, 422, "QUANT_RESEARCH", "INSUFFICIENT_DATA", outcome.error, correlationId);
    }
    return outcome;
  });

  fastify.post("/api/v1/products/quant-research/robustness", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    if (!checkRateLimit(rateLimiter, "QUANT_RESEARCH", quantResearch.definition.rateLimitPerMin, req, reply, correlationId)) {
      return;
    }
    const body = asPlainObject(req.body);
    const symbol = typeof body.symbol === "string" && body.symbol.trim() ? body.symbol.trim() : "BTC/USDT";
    const timeframe = parseTimeframe(body.timeframe, "1h");
    const strategyId =
      typeof body.strategyId === "string" && VALID_STRATEGIES.includes(body.strategyId as StrategyId)
        ? (body.strategyId as StrategyId)
        : "EMA_CROSSOVER";

    const outcome = await quantResearch.runRobustness({
      symbol,
      timeframe,
      mode: parseMode(body.mode),
      limit: parseLimit(body.limit, 240),
      strategyId,
      params: parseParamsMap(body.params),
      executionTiming: parseExecutionTiming(body.executionTiming),
    });

    if (!outcome.ok) {
      return sendProductError(reply, 422, "QUANT_RESEARCH", "INSUFFICIENT_DATA", outcome.error, correlationId);
    }
    return outcome;
  });

  fastify.post("/api/v1/products/quant-research/export", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    if (!checkRateLimit(rateLimiter, "QUANT_RESEARCH", quantResearch.definition.rateLimitPerMin, req, reply, correlationId)) {
      return;
    }
    const body = asPlainObject(req.body);
    const format = body.format === "csv" ? "csv" : "json";
    const symbol = typeof body.symbol === "string" && body.symbol.trim() ? body.symbol.trim() : "BTC/USDT";
    const timeframe = parseTimeframe(body.timeframe, "1h");
    const outcome = await quantResearch.runSplitComparison({
      symbol,
      timeframe,
      mode: parseMode(body.mode),
      limit: parseLimit(body.limit, 240),
      initialCapital: clamp(body.initialCapital, 500, 10_000_000, 100_000),
      positionSizePct: clamp(body.positionSizePct, 5, 100, 50),
      feeBps: clamp(body.feeBps, 0, 100, 6),
      slippageBps: clamp(body.slippageBps, 0, 100, 3),
      spreadBps: clamp(body.spreadBps, 0, 100, 4),
      executionTiming: parseExecutionTiming(body.executionTiming),
      trainPct: clamp(body.trainPct, 40, 75, 60),
      validationPct: clamp(body.validationPct, 10, 30, 20),
    });
    if (!outcome.ok) {
      return sendProductError(reply, 422, "QUANT_RESEARCH", "INSUFFICIENT_DATA", outcome.error, correlationId);
    }
    if (format === "csv") {
      return reply
        .header("Content-Type", "text/csv; charset=utf-8")
        .header("Content-Disposition", 'attachment; filename="omniverse-research-comparison.csv"')
        .send(quantResearch.exportComparisonCsv(outcome));
    }
    return reply
      .header("Content-Type", "application/json; charset=utf-8")
      .header("Content-Disposition", 'attachment; filename="omniverse-research-comparison.json"')
      .send(JSON.stringify(outcome, null, 2));
  });

  // =========================================================================
  // P3: PORTFOLIO ANALYTICS PRODUCT (Protected — Account Scope Enforced)
  // =========================================================================
  fastify.get("/api/v1/products/portfolio-analytics/overview", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    const q = asPlainObject(req.query);
    const access = requireProductAccountAccess(adminAuth, req, reply, "PORTFOLIO_ANALYTICS", correlationId, q.accountId);
    if (!access) return;
    if (!checkRateLimit(rateLimiter, "PORTFOLIO_ANALYTICS", portfolioAnalytics.definition.rateLimitPerMin, req, reply, correlationId)) {
      return;
    }
    return portfolioAnalytics.getOverview();
  });

  fastify.get("/api/v1/products/portfolio-analytics/reconciliation", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    const q = asPlainObject(req.query);
    const access = requireProductAccountAccess(adminAuth, req, reply, "PORTFOLIO_ANALYTICS", correlationId, q.accountId);
    if (!access) return;
    if (!checkRateLimit(rateLimiter, "PORTFOLIO_ANALYTICS", portfolioAnalytics.definition.rateLimitPerMin, req, reply, correlationId)) {
      return;
    }
    return portfolioAnalytics.getReconciliation();
  });

  fastify.get("/api/v1/products/portfolio-analytics/trades", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    const q = asPlainObject(req.query);
    const access = requireProductAccountAccess(adminAuth, req, reply, "PORTFOLIO_ANALYTICS", correlationId, q.accountId);
    if (!access) return;
    if (!checkRateLimit(rateLimiter, "PORTFOLIO_ANALYTICS", portfolioAnalytics.definition.rateLimitPerMin, req, reply, correlationId)) {
      return;
    }
    return portfolioAnalytics.getTradesPage({
      page: q.page,
      pageSize: q.pageSize,
      symbol: typeof q.symbol === "string" ? q.symbol : undefined,
    });
  });

  fastify.get("/api/v1/products/portfolio-analytics/export", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    const q = asPlainObject(req.query);
    const access = requireProductAccountAccess(adminAuth, req, reply, "PORTFOLIO_ANALYTICS", correlationId, q.accountId);
    if (!access) return;
    if (!checkRateLimit(rateLimiter, "PORTFOLIO_ANALYTICS", portfolioAnalytics.definition.rateLimitPerMin, req, reply, correlationId)) {
      return;
    }
    const exported = portfolioAnalytics.exportReport(q.format === "csv" ? "csv" : "json");
    return reply
      .header("Content-Type", exported.contentType)
      .header("Content-Disposition", `attachment; filename="${exported.filename}"`)
      .send(exported.body);
  });

  // =========================================================================
  // STAGE H: OPERATIONAL HEALTH, DIAGNOSTICS, LOGS, CONFIG, BACKUP & RESTORE
  // =========================================================================
  fastify.get("/api/v1/ops/health", async () => {
    return healthMonitor.getPublicHealth(registry, adminAuth);
  });

  fastify.get("/api/v1/ops/diagnostics", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    const access = requireProductAccountAccess(adminAuth, req, reply, "OPS", correlationId);
    if (!access) return;
    return healthMonitor.getAdminDiagnostics(registry, adminAuth);
  });

  fastify.get("/api/v1/ops/config", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    const access = requireProductAccountAccess(adminAuth, req, reply, "OPS", correlationId);
    if (!access) return;
    return {
      ok: true,
      config: getAdminConfigSummary(loadAndValidateOpsConfig(), adminAuth.enabled),
      checkedAt: Date.now(),
    };
  });

  fastify.get("/api/v1/ops/logs", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    const access = requireProductAccountAccess(adminAuth, req, reply, "OPS", correlationId);
    if (!access) return;
    const q = asPlainObject(req.query);
    const level =
      typeof q.level === "string" && VALID_LOG_LEVELS.includes(q.level as StructuredLogLevel)
        ? (q.level as StructuredLogLevel)
        : undefined;
    const category =
      typeof q.category === "string" && VALID_LOG_CATEGORIES.includes(q.category as StructuredLogCategory)
        ? (q.category as StructuredLogCategory)
        : undefined;
    const limit = clamp(q.limit, 1, 200, 50);
    return {
      ok: true,
      stats: opsLogger.stats(),
      logs: opsLogger.query({ level, category, limit }),
    };
  });

  fastify.get("/api/v1/ops/backups", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    const access = requireProductAccountAccess(adminAuth, req, reply, "OPS", correlationId);
    if (!access) return;
    const cfg = loadAndValidateOpsConfig();
    const list = listStateBackups({
      backupDir: cfg.backupDir,
      advisoryRetentionCount: cfg.backupRetentionCount,
    });
    return { ok: true, ...list };
  });

  fastify.post("/api/v1/ops/backups", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    const access = requireProductAccountAccess(adminAuth, req, reply, "OPS", correlationId);
    if (!access) return;
    const body = asPlainObject(req.body);
    const cfg = loadAndValidateOpsConfig();
    const created = createStateBackup(getPersistedSnapshot(), {
      backupDir: cfg.backupDir,
      sourceLabel: typeof body.label === "string" && body.label.trim() ? body.label.trim() : "manual-admin-backup",
    });
    if (!created.ok) {
      opsLogger.log({
        level: "ERROR",
        category: "BACKUP",
        correlationId,
        event: "BACKUP_CREATE_FAILED",
        message: created.error,
      });
      return sendProductError(reply, 409, "OPS", "BACKUP_CREATE_FAILED", created.error, correlationId);
    }
    opsLogger.log({
      level: "INFO",
      category: "BACKUP",
      correlationId,
      event: "BACKUP_CREATED",
      message: `Created verified state backup ${created.metadata.backupId}.`,
      meta: { sha256: created.metadata.sha256, sizeBytes: created.metadata.sizeBytes },
    });
    return { ok: true, metadata: created.metadata };
  });

  fastify.post("/api/v1/ops/backups/:id/validate", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    const access = requireProductAccountAccess(adminAuth, req, reply, "OPS", correlationId);
    if (!access) return;
    const params = req.params as { id?: string };
    const cfg = loadAndValidateOpsConfig();
    const { validation } = validateStateBackup(String(params.id ?? ""), { backupDir: cfg.backupDir });
    if (!validation.valid) {
      return reply.status(400).send({ ok: false, validation });
    }
    return { ok: true, validation };
  });

  fastify.post("/api/v1/ops/backups/:id/restore", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    const access = requireProductAccountAccess(adminAuth, req, reply, "OPS", correlationId);
    if (!access) return;
    const params = req.params as { id?: string };
    const cfg = loadAndValidateOpsConfig();
    const backupId = String(params.id ?? "");

    const restored = restoreStateBackup(
      backupId,
      getPersistedSnapshot(),
      (state) => {
        registry.guard.hydrate(state.risk);
        registry.execute.hydrate(state.paper);
        if (state.indiaPortfolios) {
          registry.indiaPaper.hydrate(state.indiaPortfolios as Parameters<typeof registry.indiaPaper.hydrate>[0]);
        }
        if (Array.isArray(state.indiaWatchlist)) {
          registry.setIndiaWatchlist(state.indiaWatchlist);
        }
        if (state.boardroom) {
          registry.boardroom.hydrate(state.boardroom as Parameters<typeof registry.boardroom.hydrate>[0]);
        }
        if (state.autonomousPipeline) {
          registry.pipeline.hydrate(state.autonomousPipeline as Parameters<typeof registry.pipeline.hydrate>[0]);
        }
        if (state.marketScheduler) {
          registry.scheduler.hydrate(state.marketScheduler as Parameters<typeof registry.scheduler.hydrate>[0]);
        }
        if (state.copyStrategies) {
          registry.copyStrategy.hydrate(state.copyStrategies as Parameters<typeof registry.copyStrategy.hydrate>[0]);
        }
        if (state.financialDocuments) {
          registry.financialDocs.hydrate(state.financialDocuments as Parameters<typeof registry.financialDocs.hydrate>[0]);
        }
        if (state.researchNotes) registry.intelligence.hydrateNotes(state.researchNotes);
        if (state.journal) registry.performance.hydrateJournal(state.journal);
        if (state.backtestHistory) registry.backtest.hydrateHistory(state.backtestHistory);
        return registry.flushPersist();
      },
      { backupDir: cfg.backupDir },
    );

    if (!restored.ok) {
      registry.scheduler.emitAlert({
        severity: "CRITICAL",
        category: "BACKUP_FAILURE",
        title: `Backup restore failed (${backupId})`,
        message: restored.error ?? "Backup restore failed validation.",
      });
      opsLogger.log({
        level: "WARN",
        category: "BACKUP",
        correlationId,
        event: "BACKUP_RESTORE_REJECTED",
        message: restored.error ?? "Backup restore failed.",
        meta: { backupId },
      });
      return sendProductError(reply, 400, "OPS", "RESTORE_FAILED", restored.error ?? "Restore failed.", correlationId);
    }

    opsLogger.log({
      level: "WARN",
      category: "BACKUP",
      correlationId,
      event: "BACKUP_RESTORED",
      message: `Restored validated backup ${restored.backupId} (safety snapshot: ${restored.preRestoreSafetyBackupId}).`,
    });
    return restored;
  });

  // =========================================================================
  // GLOBAL FINTECH: DETERMINISTIC FINANCIAL DOCUMENT ANALYSIS
  // =========================================================================
  fastify.get("/api/v1/products/fintech/documents", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    const access = requireProductAccountAccess(adminAuth, req, reply, "PORTFOLIO_ANALYTICS", correlationId);
    if (!access) return;
    return {
      ok: true,
      reports: registry.financialDocs.listReports(30),
      generatedAt: Date.now(),
    };
  });

  fastify.post("/api/v1/products/fintech/documents/analyze", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    const access = requireProductAccountAccess(adminAuth, req, reply, "PORTFOLIO_ANALYTICS", correlationId);
    if (!access) return;
    const body = asPlainObject(req.body);
    const allowedTypes = ["EARNINGS_RELEASE", "ANNUAL_REPORT", "QUARTERLY_FILING", "RESEARCH_NOTE", "OTHER"] as const;
    const docType =
      typeof body.documentType === "string" && (allowedTypes as readonly string[]).includes(body.documentType)
        ? (body.documentType as (typeof allowedTypes)[number])
        : "OTHER";
    const result = registry.financialDocs.analyzeDocument({
      title: String(body.title ?? "Financial Filing Analysis"),
      ticker: typeof body.ticker === "string" ? body.ticker : null,
      documentType: docType,
      content: String(body.content ?? ""),
    });
    if (!result.ok) {
      return sendProductError(reply, 400, "PORTFOLIO_ANALYTICS", "INVALID_DOCUMENT", result.error || "Invalid document", correlationId);
    }
    return { ok: true, report: result.report };
  });

  // Live feature-by-feature honest readiness audit (PASS / FAIL / BLOCKED)
  fastify.get("/api/omniverse/system/audit", async (req, reply) => {
    const correlationId = getCorrelationId(req);
    const access = requireProductAccountAccess(adminAuth, req, reply, "OPS", correlationId);
    if (!access) return;
    return {
      ok: true,
      audit: buildLiveSystemAuditReport(registry, adminAuth),
    };
  });
}
