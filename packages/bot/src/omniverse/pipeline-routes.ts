import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { AdminAuthenticator } from "../auth.js";
import { getOmniverseRegistry } from "./registry.js";
import type { StrategyId, Timeframe } from "./types.js";

function asObj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function requireAdmin(auth: AdminAuthenticator, req: FastifyRequest, reply: FastifyReply): boolean {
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
      error: "Administrator authorization required.",
    });
    return false;
  }
  return true;
}

export function registerPipelineAndReportRoutes(fastify: FastifyInstance, adminAuth: AdminAuthenticator) {
  const registry = getOmniverseRegistry();

  fastify.get("/api/omniverse/pipeline/status", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    return { ok: true, ...registry.pipeline.getStatus() };
  });

  fastify.post("/api/omniverse/pipeline/control", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asObj(req.body);
    const action = String(body.action || "").toLowerCase();
    if (!["start", "pause", "resume", "stop"].includes(action)) {
      return reply.status(400).send({ ok: false, error: "action must be one of: start, pause, resume, stop" });
    }
    const res = registry.pipeline.setMode(action as "start" | "pause" | "resume" | "stop", registry);
    if (!res.ok) return reply.status(409).send(res);
    return res;
  });

  fastify.post("/api/omniverse/pipeline/run", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asObj(req.body);
    const dataMode = body.dataMode === "simulated" ? "simulated" : "auto";
    const record = await registry.pipeline.runCycle(registry, {
      symbol: typeof body.symbol === "string" && body.symbol.trim() ? body.symbol.trim() : undefined,
      strategyId: typeof body.strategyId === "string" ? (body.strategyId as StrategyId) : undefined,
      timeframe: typeof body.timeframe === "string" ? (body.timeframe as Timeframe) : undefined,
      dataMode,
      quantity: typeof body.quantity === "number" ? body.quantity : undefined,
      executeIfApproved: typeof body.executeIfApproved === "boolean" ? body.executeIfApproved : undefined,
      requirePositiveBacktest: typeof body.requirePositiveBacktest === "boolean" ? body.requirePositiveBacktest : undefined,
    });
    return { ok: true, decision: record, status: registry.pipeline.getStatus() };
  });

  fastify.get("/api/omniverse/pipeline/decisions", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const q = asObj(req.query);
    const limit = Number(q.limit) || 30;
    return { ok: true, decisions: registry.pipeline.listDecisions(limit) };
  });

  fastify.get("/api/omniverse/reports/summary", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const q = asObj(req.query);
    const period = q.period === "weekly" ? "weekly" : q.period === "monthly" ? "monthly" : "daily";
    return { ok: true, report: registry.pipeline.buildPeriodReport(period, registry) };
  });
}
