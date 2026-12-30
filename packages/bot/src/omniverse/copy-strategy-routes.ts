import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { AdminAuthenticator } from "../auth.js";
import type { CopySubscriptionStatus } from "./copy-strategy.js";
import { getOmniverseRegistry } from "./registry.js";
import type { OrderSide, StrategyId, Timeframe } from "./types.js";

const VALID_TIMEFRAMES: Timeframe[] = ["5m", "15m", "1h", "4h", "1d"];
const VALID_STATUSES: CopySubscriptionStatus[] = ["ACTIVE", "PAUSED", "STOPPED"];

function asObject(val: unknown): Record<string, unknown> {
  return val && typeof val === "object" && !Array.isArray(val) ? (val as Record<string, unknown>) : {};
}

function requireAdminAuth(auth: AdminAuthenticator, req: FastifyRequest, reply: FastifyReply): boolean {
  if (!auth.enabled) {
    reply.status(401).send({
      ok: false,
      code: "ADMIN_AUTH_DISABLED",
      error: auth.reason || "Administrator authentication is disabled (fail-closed).",
    });
    return false;
  }
  const clientKey = req.ip || req.socket?.remoteAddress || "unknown";
  if (!auth.verifyRequest(req.headers, clientKey).authenticated) {
    reply.status(401).send({
      ok: false,
      code: "UNAUTHORIZED",
      error: "Administrator authorization required for Copy Strategy Centre.",
    });
    return false;
  }
  return true;
}

export function registerCopyStrategyRoutes(fastify: FastifyInstance, adminAuth: AdminAuthenticator) {
  const registry = getOmniverseRegistry();

  // Public read-only strategy discovery with real historical backtest summaries
  fastify.get("/api/omniverse/copy-strategies/catalog", async () => {
    return {
      ok: true,
      safety: registry.copyStrategy.getRuntimeSafetyFlags(),
      strategies: registry.copyStrategy.discoverStrategies(),
      generatedAt: Date.now(),
    };
  });

  // Public read-only side-by-side historical comparison
  fastify.post("/api/omniverse/copy-strategies/compare", async (req, reply) => {
    const body = asObject(req.body);
    const symbol = typeof body.symbol === "string" && body.symbol.trim() ? body.symbol.trim() : "RELIANCE.NS";
    const timeframe: Timeframe =
      typeof body.timeframe === "string" && VALID_TIMEFRAMES.includes(body.timeframe as Timeframe)
        ? (body.timeframe as Timeframe)
        : "1d";
    const mode = body.mode === "simulated" ? "simulated" : body.mode === "live" ? "live" : "auto";
    const strategyIds = Array.isArray(body.strategyIds)
      ? (body.strategyIds.filter((s) => typeof s === "string") as StrategyId[])
      : undefined;

    const result = await registry.copyStrategy.compareStrategies({
      symbol,
      timeframe,
      mode,
      strategyIds,
      limit: Number.isFinite(Number(body.limit)) ? Number(body.limit) : 180,
      initialCapital: Number.isFinite(Number(body.initialCapital)) ? Number(body.initialCapital) : 100_000,
    });
    if (!result.ok) {
      return reply.status(422).send(result);
    }
    return result;
  });

  // Protected: list active/paused/stopped copy subscriptions + signal history
  fastify.get("/api/omniverse/copy-strategies/subscriptions", async (req, reply) => {
    if (!requireAdminAuth(adminAuth, req, reply)) return;
    return {
      ok: true,
      safety: registry.copyStrategy.getRuntimeSafetyFlags(),
      subscriptions: registry.copyStrategy.listSubscriptions(),
      recentSignals: registry.copyStrategy.listSignalHistory(undefined, 50),
      accountEquityUsd: registry.execute.getSnapshot().equityUsd,
      generatedAt: Date.now(),
    };
  });

  // Protected: allocate virtual capital and start copying strategy signals (PAPER ONLY)
  fastify.post("/api/omniverse/copy-strategies/subscriptions", async (req, reply) => {
    if (!requireAdminAuth(adminAuth, req, reply)) return;
    const body = asObject(req.body);
    const strategyId = String(body.strategyId ?? "").trim() as StrategyId;
    const symbol = String(body.symbol ?? "").trim();
    const timeframe: Timeframe =
      typeof body.timeframe === "string" && VALID_TIMEFRAMES.includes(body.timeframe as Timeframe)
        ? (body.timeframe as Timeframe)
        : "1h";

    const res = registry.copyStrategy.startCopying({
      strategyId,
      symbol,
      timeframe,
      allocatedCapitalUsd: Number(body.allocatedCapitalUsd ?? 10_000),
      maxOrderNotionalUsd:
        body.maxOrderNotionalUsd !== undefined ? Number(body.maxOrderNotionalUsd) : undefined,
    });
    if (!res.ok) {
      return reply.status(400).send(res);
    }
    return { ok: true, safety: registry.copyStrategy.getRuntimeSafetyFlags(), subscription: res.subscription };
  });

  // Protected: pause, resume, or stop a copy subscription
  fastify.post("/api/omniverse/copy-strategies/subscriptions/:id/status", async (req, reply) => {
    if (!requireAdminAuth(adminAuth, req, reply)) return;
    const { id } = req.params as { id: string };
    const body = asObject(req.body);
    const nextStatus = String(body.status ?? "").toUpperCase() as CopySubscriptionStatus;
    if (!VALID_STATUSES.includes(nextStatus)) {
      return reply.status(400).send({ ok: false, error: "status must be ACTIVE, PAUSED, or STOPPED." });
    }
    const res = registry.copyStrategy.updateStatus(id, nextStatus);
    if (!res.ok) return reply.status(404).send(res);
    return res;
  });

  // Protected: evaluate signal -> OMNI GUARD check -> execute in paper account -> record history
  fastify.post("/api/omniverse/copy-strategies/subscriptions/:id/evaluate", async (req, reply) => {
    if (!requireAdminAuth(adminAuth, req, reply)) return;
    const { id } = req.params as { id: string };
    const body = asObject(req.body);
    const mode = body.mode === "simulated" ? "simulated" : body.mode === "live" ? "live" : "auto";

    let signalOverride: { action: OrderSide; reason: string; clientSignalId?: string } | undefined;
    if (body.signalAction === "BUY" || body.signalAction === "SELL") {
      signalOverride = {
        action: body.signalAction,
        reason: typeof body.signalReason === "string" && body.signalReason.trim()
          ? body.signalReason.trim().slice(0, 240)
          : "Manual signal copy dispatch",
        clientSignalId: typeof body.clientSignalId === "string" ? body.clientSignalId.trim().slice(0, 80) : undefined,
      };
    }

    const res = await registry.copyStrategy.evaluateAndCopySignal(id, { mode, signalOverride });
    if (!res.ok) {
      const status = res.code === "NOT_FOUND" ? 404 : res.code === "DUPLICATE_SIGNAL" ? 409 : 400;
      return reply.status(status).send(res);
    }
    return {
      ok: true,
      safety: registry.copyStrategy.getRuntimeSafetyFlags(),
      record: res.record,
      subscription: res.subscription,
    };
  });

  // Protected: inspect copied signal & paper order history
  fastify.get("/api/omniverse/copy-strategies/history", async (req, reply) => {
    if (!requireAdminAuth(adminAuth, req, reply)) return;
    const q = asObject(req.query);
    const subscriptionId = typeof q.subscriptionId === "string" && q.subscriptionId.trim() ? q.subscriptionId.trim() : undefined;
    const limit = Number.isFinite(Number(q.limit)) ? Number(q.limit) : 100;
    return {
      ok: true,
      safety: registry.copyStrategy.getRuntimeSafetyFlags(),
      records: registry.copyStrategy.listSignalHistory(subscriptionId, limit),
    };
  });
}
