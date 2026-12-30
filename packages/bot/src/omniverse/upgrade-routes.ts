import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { AdminAuthenticator } from "../auth.js";
import type { BrokerId } from "./brokers/types.js";
import { evaluateIndianBrokerCompliance, inspectBrokerAccountReadOnly } from "./brokers/compliance.js";
import { convertToInr, formatInr } from "./currency.js";
import {
  estimateIndianEquityCharges,
  getIndianMarketSession,
  getUpcomingIndianHolidays,
  INDIA_TIMEZONE,
} from "./india-market.js";
import { DEFAULT_INDIA_INITIAL_CASH_INR } from "./india-paper.js";
import { getOmniverseRegistry } from "./registry.js";
import type { OrderSide, OrderType, StrategyId, Timeframe } from "./types.js";

const VALID_BROKERS: BrokerId[] = ["ZERODHA_KITE", "UPSTOX", "DHAN"];
const VALID_TIMEFRAMES: Timeframe[] = ["5m", "15m", "1h", "4h", "1d"];
const VALID_STRATEGIES: StrategyId[] = [
  "EMA_CROSSOVER",
  "RSI_MEAN_REVERSION",
  "BOLLINGER_BREAKOUT",
  "MACD_MOMENTUM",
  "DUAL_FACTOR_VOL",
  "VOL_CONFIRMED_EMA_ATR",
];

function asObj(val: unknown): Record<string, unknown> {
  return val && typeof val === "object" && !Array.isArray(val) ? (val as Record<string, unknown>) : {};
}

function requireAdmin(auth: AdminAuthenticator, req: FastifyRequest, reply: FastifyReply): boolean {
  if (!auth.enabled) {
    reply.status(401).send({
      ok: false,
      code: "ADMIN_AUTH_DISABLED",
      error: auth.reason || "Administrator access is disabled (fail-closed). Configure ADMIN_PASSWORD (12+ chars).",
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

/**
 * Registers Phase 2–7 REST APIs:
 * - Indian Market (NSE/BSE) calendar, instruments, watchlist, verified quotes & statutory charges
 * - Verified USD/INR FX conversion endpoint (never fabricates rates)
 * - Multi-portfolio INR paper trading (server-verified prices, tick/qty rules, partial fills)
 * - Secure read-only Broker Connection Centre (OAuth redirect, encrypted vault, disconnect/revoke)
 * - Paper-only Strategy Automation (disabled by default, OMNI_GUARD enforced, emergency stop)
 *
 * PAPER_TRADING_ONLY=true remains permanently enforced across every endpoint.
 */
export function registerOmniverseUpgradeRoutes(fastify: FastifyInstance, adminAuth: AdminAuthenticator) {
  const registry = getOmniverseRegistry();

  // =========================================================================
  // CENTRAL FX CONVERSION (Verified USD/INR Quote — Never Fabricates Rates)
  // =========================================================================
  fastify.get("/api/omniverse/fx/usd-inr", async (req, reply) => {
    const q = asObj(req.query);
    const mode = q.mode === "simulated" ? "simulated" : "auto";
    const fxQuote = await registry.data.getVerifiedQuote("USD/INR", { mode });
    if (fxQuote.provenance === "UNAVAILABLE") {
      return reply.status(503).send({
        ok: false,
        available: false,
        pair: "USD/INR",
        quote: fxQuote,
        note: "Verified USD/INR FX rate is unavailable. Global/crypto values will show original currency only (no fabricated FX rate).",
      });
    }
    return {
      ok: true,
      available: true,
      pair: "USD/INR",
      rate: fxQuote.price,
      provider: fxQuote.provider,
      provenance: fxQuote.provenance,
      timestamp: fxQuote.timestamp,
      dataAgeMs: fxQuote.dataAgeMs,
      isStale: fxQuote.isStale,
      sampleConversion: convertToInr(100, "USD", fxQuote),
    };
  });

  // =========================================================================
  // INDIAN WATCHLIST (Admin-Protected, Persisted Server-Side)
  // =========================================================================
  fastify.get("/api/omniverse/india/watchlist", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const symbols = registry.getIndiaWatchlist();
    return {
      ok: true,
      watchlist: symbols.map((sym) => ({
        symbol: sym,
        instrument: registry.data.getInstrument(sym) ?? null,
      })),
    };
  });

  fastify.post("/api/omniverse/india/watchlist", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asObj(req.body);
    const symbol = typeof body.symbol === "string" ? body.symbol.trim() : "";
    const res = registry.addToIndiaWatchlist(symbol);
    if (!res.ok) return reply.status(400).send(res);
    return res;
  });

  fastify.delete("/api/omniverse/india/watchlist/:symbol", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const symbol = decodeURIComponent(String((req.params as { symbol?: string }).symbol || ""));
    return registry.removeFromIndiaWatchlist(symbol);
  });

  // =========================================================================
  // PHASE 2 & 3: INDIAN MARKETS (Public Read-Only Market & Calendar Data)
  // =========================================================================
  fastify.get("/api/omniverse/india/overview", async () => {
    const now = Date.now();
    const nseSession = getIndianMarketSession("NSE", now);
    const bseSession = getIndianMarketSession("BSE", now);
    const instruments = registry.data.listInstruments("NSE_BSE");
    return {
      ok: true,
      paperTradingOnly: true,
      timezone: INDIA_TIMEZONE,
      currency: "INR",
      defaultVirtualCashInr: DEFAULT_INDIA_INITIAL_CASH_INR,
      defaultVirtualCashInrFormatted: formatInr(DEFAULT_INDIA_INITIAL_CASH_INR),
      sessions: {
        NSE: nseSession,
        BSE: bseSession,
      },
      upcomingHolidays: getUpcomingIndianHolidays(now, 10),
      connectedBrokers: registry.brokers.getConnectedBrokerCount(),
      instrumentCounts: {
        total: instruments.length,
        indices: instruments.filter((i) => i.segment === "INDEX").length,
        nseEquities: instruments.filter((i) => i.exchange === "NSE" && i.segment === "EQUITY").length,
        bseEquities: instruments.filter((i) => i.exchange === "BSE" && i.segment === "EQUITY").length,
        etfs: instruments.filter((i) => i.segment === "ETF").length,
      },
      instruments,
      dataSourceNote:
        registry.brokers.getConnectedBrokerCount() > 0
          ? "Authenticated read-only Indian broker connected for live market quotes."
          : "No broker connected. Public Yahoo Finance feeds are DELAYED (not real-time); explicit SIM mode is synthetic.",
      timestamp: now,
    };
  });

  fastify.get("/api/omniverse/india/quote", async (req, reply) => {
    const q = asObj(req.query);
    const symbol = typeof q.symbol === "string" && q.symbol.trim() ? q.symbol.trim() : "RELIANCE.NS";
    const mode = q.mode === "simulated" ? "simulated" : q.mode === "live" ? "live" : "auto";
    const quote = await registry.data.getVerifiedQuote(symbol, { mode });
    if (quote.provenance === "UNAVAILABLE") {
      return reply.status(503).send({ ok: false, quote });
    }
    if (quote.symbol && quote.price > 0 && quote.provenance !== "SIMULATED") {
      registry.indiaPaper.markToMarket(quote.symbol, quote.price, {
        provider: quote.provider,
        provenance: quote.provenance,
        timestamp: quote.timestamp,
      });
    }
    return { ok: true, quote: { ...quote, priceInrFormatted: formatInr(quote.price) } };
  });

  fastify.get("/api/omniverse/india/charges", async (req, reply) => {
    const q = asObj(req.query);
    const exchange = q.exchange === "BSE" ? "BSE" : "NSE";
    const side: OrderSide = q.side === "SELL" ? "SELL" : "BUY";
    const productType = q.productType === "MIS" ? "MIS" : "CNC";
    const qty = Number(q.quantity ?? q.qty ?? 1);
    const price = Number(q.price ?? 0);
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price) || price <= 0) {
      return reply.status(400).send({ ok: false, error: "Positive finite quantity and price are required." });
    }
    const estimate = estimateIndianEquityCharges({ exchange, side, turnoverInr: qty * price, productType });
    return {
      ok: true,
      estimate: {
        ...estimate,
        totalChargesInrFormatted: formatInr(estimate.totalChargesInr),
        turnoverInrFormatted: formatInr(estimate.turnoverInr),
      },
    };
  });

  // =========================================================================
  // PHASE 4: SECURE BROKER CONNECTION CENTRE (Zero tokens exposed)
  // =========================================================================
  fastify.get("/api/omniverse/brokers/catalog", async () => {
    return {
      ok: true,
      paperTradingOnly: true,
      readOnlyMarketDataOnly: true,
      brokers: registry.brokers.listSupportedMetadata(),
      vault: registry.brokers.getVaultInfo(),
      securityNotice:
        "Omniverse NEVER asks for broker passwords or OTPs. OAuth flows redirect to the broker's official login page, and tokens stay encrypted server-side.",
    };
  });

  fastify.get("/api/omniverse/brokers/status", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    return {
      ok: true,
      paperTradingOnly: true,
      connectedCount: registry.brokers.getConnectedBrokerCount(),
      vault: registry.brokers.getVaultInfo(),
      brokers: registry.brokers.listStatuses(),
    };
  });

  fastify.post("/api/omniverse/brokers/:id/connect", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const brokerId = String((req.params as { id?: string }).id || "").toUpperCase() as BrokerId;
    if (!VALID_BROKERS.includes(brokerId)) {
      return reply.status(400).send({ ok: false, code: "UNKNOWN_BROKER", error: `Unsupported broker: ${brokerId}` });
    }
    const res = registry.brokers.initiateOAuth(brokerId);
    if (!res.ok) {
      return reply.status(400).send(res);
    }
    return res;
  });

  fastify.post("/api/omniverse/brokers/:id/callback", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const brokerId = String((req.params as { id?: string }).id || "").toUpperCase() as BrokerId;
    if (!VALID_BROKERS.includes(brokerId)) {
      return reply.status(400).send({ ok: false, code: "UNKNOWN_BROKER", error: `Unsupported broker: ${brokerId}` });
    }
    const body = asObj(req.body);
    const state = typeof body.state === "string" ? body.state.trim() : "";
    const code = typeof body.code === "string" ? body.code.trim() : undefined;
    const requestToken = typeof body.requestToken === "string" ? body.requestToken.trim() : undefined;
    if (!state) {
      return reply.status(400).send({ ok: false, code: "MISSING_STATE", error: "OAuth state token is required." });
    }
    const res = await registry.brokers.completeOAuthCallback({ brokerId, state, code, requestToken });
    if (!res.ok) {
      return reply.status(400).send(res);
    }
    return res;
  });

  fastify.post("/api/omniverse/brokers/:id/disconnect", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const brokerId = String((req.params as { id?: string }).id || "").toUpperCase() as BrokerId;
    if (!VALID_BROKERS.includes(brokerId)) {
      return reply.status(400).send({ ok: false, code: "UNKNOWN_BROKER", error: `Unsupported broker: ${brokerId}` });
    }
    return registry.brokers.disconnect(brokerId);
  });

  fastify.post("/api/omniverse/brokers/:id/revoke", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const brokerId = String((req.params as { id?: string }).id || "").toUpperCase() as BrokerId;
    if (!VALID_BROKERS.includes(brokerId)) {
      return reply.status(400).send({ ok: false, code: "UNKNOWN_BROKER", error: `Unsupported broker: ${brokerId}` });
    }
    return registry.brokers.revoke(brokerId);
  });

  // Indian SEBI Retail Algo Trading (Feb 2025 Circular) compliance gate report
  fastify.get("/api/omniverse/brokers/compliance", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    return {
      ok: true,
      compliance: evaluateIndianBrokerCompliance(registry),
    };
  });

  // Honest read-only broker account/order/position reconciliation (returns 409 when disconnected — never fabricates)
  fastify.get("/api/omniverse/brokers/:id/account", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const brokerId = String((req.params as { id?: string }).id || "").toUpperCase() as BrokerId;
    if (!VALID_BROKERS.includes(brokerId)) {
      return reply.status(400).send({ ok: false, code: "UNKNOWN_BROKER", error: `Unsupported broker: ${brokerId}` });
    }
    const result = await inspectBrokerAccountReadOnly(registry, brokerId);
    return reply.status(result.statusCode).send(result);
  });

  // =========================================================================
  // PHASE 5: INR INDIAN-MARKET PAPER PORTFOLIOS (Admin Protected)
  // =========================================================================
  fastify.get("/api/omniverse/india/portfolios", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    return {
      ok: true,
      paperTradingOnly: true,
      currency: "INR",
      portfolios: registry.indiaPaper.listPortfolios(),
    };
  });

  fastify.post("/api/omniverse/india/portfolios", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asObj(req.body);
    const portfolioId = typeof body.portfolioId === "string" ? body.portfolioId.trim() : "";
    const name = typeof body.name === "string" ? body.name.trim() : portfolioId;
    const initialCashInr =
      body.initialCashInr !== undefined ? Number(body.initialCashInr) : DEFAULT_INDIA_INITIAL_CASH_INR;
    if (!portfolioId || !/^[a-zA-Z0-9_-]{3,40}$/.test(portfolioId)) {
      return reply.status(400).send({
        ok: false,
        error: "portfolioId must be 3–40 alphanumeric, hyphen, or underscore characters.",
      });
    }
    registry.indiaPaper.ensurePortfolio(portfolioId, name, initialCashInr);
    return { ok: true, portfolio: registry.indiaPaper.getSnapshot(portfolioId.toLowerCase()) };
  });

  fastify.post("/api/omniverse/india/orders", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asObj(req.body);
    const side = typeof body.side === "string" ? body.side.toUpperCase() : "";
    const type = typeof body.type === "string" ? body.type.toUpperCase() : "";
    if (side !== "BUY" && side !== "SELL") {
      return reply.status(400).send({ ok: false, code: "INVALID_SIDE", error: "Order side must be BUY or SELL." });
    }
    if (type !== "MARKET" && type !== "LIMIT") {
      return reply.status(400).send({ ok: false, code: "INVALID_TYPE", error: "Order type must be MARKET or LIMIT." });
    }
    const mode = typeof body.mode === "string" ? body.mode : "PAPER_ONLY";
    if (mode.toUpperCase() !== "PAPER" && mode.toUpperCase() !== "PAPER_ONLY") {
      return reply.status(400).send({
        ok: false,
        code: "PAPER_TRADING_ONLY",
        error: "Live execution is permanently disabled. Only PAPER execution is allowed.",
      });
    }
    const dataMode = body.dataMode === "simulated" ? "simulated" : body.dataMode === "live" ? "live" : "auto";
    const outcome = await registry.indiaPaper.submitOrder({
      portfolioId: typeof body.portfolioId === "string" ? body.portfolioId : "india-paper",
      symbol: typeof body.symbol === "string" ? body.symbol : "",
      side: side as OrderSide,
      type: type as OrderType,
      quantity: Number(body.quantity),
      productType: body.productType === "MIS" ? "MIS" : "CNC",
      limitPrice: body.limitPrice !== undefined && body.limitPrice !== "" ? Number(body.limitPrice) : undefined,
      fillFraction:
        body.fillFraction !== undefined && Number.isFinite(Number(body.fillFraction))
          ? Number(body.fillFraction)
          : undefined,
      strategyId: typeof body.strategyId === "string" ? body.strategyId : "MANUAL_INDIA_PAPER",
      clientOrderId: typeof body.clientOrderId === "string" ? body.clientOrderId : undefined,
      mode,
      dataMode,
      allowSimulatedForTesting: dataMode === "simulated" && body.allowSimulatedForTesting === true,
      allowStaleForTesting: body.allowStaleForTesting === true && process.env.ALLOW_STALE_TEST_QUOTES === "true",
    });

    if (!outcome.ok) {
      const status = outcome.code === "MARKET_PRICE_UNAVAILABLE" ? 503 : 400;
      return reply.status(status).send(outcome);
    }
    return outcome;
  });

  fastify.post("/api/omniverse/india/orders/:id/cancel", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const orderId = String((req.params as { id?: string }).id || "");
    const body = asObj(req.body);
    const portfolioId = typeof body.portfolioId === "string" ? body.portfolioId : "india-paper";
    const res = registry.indiaPaper.cancelOrder(orderId, portfolioId);
    if (!res.ok) return reply.status(400).send(res);
    return res;
  });

  fastify.post("/api/omniverse/india/portfolios/:id/reset", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const portfolioId = String((req.params as { id?: string }).id || "india-paper");
    const body = asObj(req.body);
    const startingCashInr =
      body.startingCashInr !== undefined ? Number(body.startingCashInr) : DEFAULT_INDIA_INITIAL_CASH_INR;
    return { ok: true, portfolio: registry.indiaPaper.resetPortfolio(portfolioId, startingCashInr) };
  });

  // =========================================================================
  // PHASE 7: PAPER-ONLY STRATEGY AUTOMATION (Admin Protected, Off By Default)
  // =========================================================================
  fastify.get("/api/omniverse/automation", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    return { ok: true, ...registry.automation.getState() };
  });

  fastify.post("/api/omniverse/automation/toggle", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asObj(req.body);
    const res = registry.automation.setGlobalEnabled(Boolean(body.enabled), registry);
    if (!res.ok) return reply.status(400).send(res);
    return res;
  });

  fastify.post("/api/omniverse/automation/emergency-stop", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    return registry.automation.emergencyStop();
  });

  fastify.post("/api/omniverse/automation/rules", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asObj(req.body);
    const timeframe = VALID_TIMEFRAMES.includes(body.timeframe as Timeframe) ? (body.timeframe as Timeframe) : "1h";
    const strategyId = VALID_STRATEGIES.includes(body.strategyId as StrategyId)
      ? (body.strategyId as StrategyId)
      : "EMA_CROSSOVER";
    const symbol = typeof body.symbol === "string" ? body.symbol.trim() : "";
    if (!symbol || !registry.data.getInstrument(symbol)) {
      return reply.status(400).send({ ok: false, error: `Unsupported symbol: ${symbol}` });
    }
    const res = registry.automation.upsertRule({
      id: typeof body.id === "string" ? body.id : undefined,
      enabled: Boolean(body.enabled),
      portfolioId: typeof body.portfolioId === "string" ? body.portfolioId : "india-paper",
      symbol,
      timeframe,
      strategyId,
      orderQuantity: Number(body.orderQuantity),
      maxPositionQty: Number(body.maxPositionQty),
      dataMode: body.dataMode === "simulated" ? "simulated" : "auto",
    });
    if (!res.ok) return reply.status(400).send(res);
    return res;
  });

  fastify.post("/api/omniverse/automation/rules/:id/evaluate", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const id = String((req.params as { id?: string }).id || "");
    const res = await registry.automation.evaluateRuleOnce(id, registry);
    return res;
  });

  fastify.delete("/api/omniverse/automation/rules/:id", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const id = String((req.params as { id?: string }).id || "");
    const deleted = registry.automation.deleteRule(id);
    if (!deleted) return reply.status(404).send({ ok: false, error: "Rule not found." });
    return { ok: true, deleted: true };
  });
}
