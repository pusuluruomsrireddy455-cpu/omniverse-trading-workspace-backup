import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { AdminAuthenticator } from "../auth.js";
import { getHealthMonitor } from "./ops/health-monitor.js";
import { getOpsLogger } from "./ops/structured-logger.js";
import { getOmniverseRegistry } from "./registry.js";
import type { EngineControlAction, EngineId } from "./types.js";

const VALID_ENGINE_IDS: EngineId[] = [
  "OMNI_DATA",
  "OMNI_INTELLIGENCE",
  "OMNI_QUANT",
  "OMNI_PREDICT",
  "OMNI_BACKTEST",
  "OMNI_GUARD",
  "OMNI_EXECUTE",
  "OMNI_PERFORMANCE",
];

const VALID_CONTROL_ACTIONS: EngineControlAction[] = [
  "HEALTH_CHECK",
  "START",
  "STOP",
  "RESET_TELEMETRY",
];

function asPlainObject(val: unknown): Record<string, unknown> {
  return val && typeof val === "object" && !Array.isArray(val) ? (val as Record<string, unknown>) : {};
}

function parseEngineId(raw: unknown): EngineId | null {
  if (typeof raw !== "string") return null;
  const upper = raw.trim().toUpperCase();
  return VALID_ENGINE_IDS.includes(upper as EngineId) ? (upper as EngineId) : null;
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

export function registerEngineCommandRoutes(fastify: FastifyInstance, adminAuth: AdminAuthenticator) {
  const registry = getOmniverseRegistry();
  const healthMonitor = getHealthMonitor();
  const opsLogger = getOpsLogger();

  // Read-only Eight-Engine Command Centre overview (live telemetry, heartbeats, dependencies, system status)
  fastify.get("/api/omniverse/engines/command-centre", async () => {
    const publicOps = healthMonitor.getPublicHealth(registry, adminAuth);
    return registry.getCommandCentreOverview({
      backendStatus: publicOps.status,
      databaseOk: Boolean(publicOps.persistence?.ok),
      uptimeSec: publicOps.uptimeSec,
    });
  });

  // Protected: Full details for a single engine (E1–E8) including logs, execution history, diagnostics, and controls
  fastify.get("/api/omniverse/engines/:id/details", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const params = req.params as { id?: string };
    const engineId = parseEngineId(params.id);
    if (!engineId) {
      return reply.status(404).send({
        ok: false,
        code: "ENGINE_NOT_FOUND",
        error: `Unknown engine identifier: ${String(params.id || "")}`,
      });
    }
    const details = registry.getEngineDetails(engineId);
    if (!details) {
      return reply.status(404).send({
        ok: false,
        code: "ENGINE_NOT_FOUND",
        error: `Engine ${engineId} is not registered.`,
      });
    }
    return {
      ok: true,
      engine: details,
      paperTradingOnly: true,
      LIVE_TRADING_ENABLED: false,
      timestamp: Date.now(),
    };
  });

  // Protected: Aggregated chronological logs across all 8 engines + operations logger
  fastify.get("/api/omniverse/engines/logs", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const q = asPlainObject(req.query);
    const engineId = q.engineId ? parseEngineId(q.engineId) : null;
    const limitRaw = Number(q.limit);
    const limit = Number.isFinite(limitRaw) ? Math.min(200, Math.max(10, Math.round(limitRaw))) : 80;
    const engineLogs = registry.getAggregatedEngineLogs(limit, engineId ?? undefined);
    const systemLogs = engineId ? [] : opsLogger.query({ limit: Math.min(40, limit) });
    return {
      ok: true,
      engineId: engineId ?? "ALL",
      engineLogs,
      systemLogs,
      timestamp: Date.now(),
    };
  });

  // Protected: Run live diagnostic health checks across all 8 engines
  fastify.post("/api/omniverse/engines/health-check", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const actor = process.env.ADMIN_DISPLAY_NAME || "Admin";
    const report = registry.healthCheckAll(actor);
    return {
      ok: true,
      ...report,
      paperTradingOnly: true,
      LIVE_TRADING_ENABLED: false,
    };
  });

  // Protected: Start / resume all supported engines cleanly
  fastify.post("/api/omniverse/engines/start-all", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const actor = process.env.ADMIN_DISPLAY_NAME || "Admin";
    const outcome = registry.startAllSupported(actor);
    return {
      ...outcome,
      paperTradingOnly: true,
      LIVE_TRADING_ENABLED: false,
      timestamp: Date.now(),
    };
  });

  // Protected: Stop non-critical engines while keeping mandatory safety engine OMNI GUARD active
  fastify.post("/api/omniverse/engines/stop-all", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asPlainObject(req.body);
    const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 140) : undefined;
    const actor = process.env.ADMIN_DISPLAY_NAME || "Admin";
    const outcome = registry.stopAllSafe(actor, reason);
    return {
      ...outcome,
      paperTradingOnly: true,
      LIVE_TRADING_ENABLED: false,
      timestamp: Date.now(),
    };
  });

  // Protected: Control an individual engine (HEALTH_CHECK | START | STOP | RESET_TELEMETRY)
  fastify.post("/api/omniverse/engines/:id/control", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const params = req.params as { id?: string };
    const engineId = parseEngineId(params.id);
    if (!engineId) {
      return reply.status(404).send({
        ok: false,
        code: "ENGINE_NOT_FOUND",
        error: `Unknown engine identifier: ${String(params.id || "")}`,
      });
    }
    const body = asPlainObject(req.body);
    const rawAction = typeof body.action === "string" ? body.action.trim().toUpperCase() : "";
    if (!VALID_CONTROL_ACTIONS.includes(rawAction as EngineControlAction)) {
      return reply.status(400).send({
        ok: false,
        code: "INVALID_ACTION",
        error: `Unsupported engine action "${rawAction}". Allowed: ${VALID_CONTROL_ACTIONS.join(", ")}.`,
      });
    }
    const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 140) : undefined;
    const actor = process.env.ADMIN_DISPLAY_NAME || "Admin";
    const result = registry.controlEngine(engineId, rawAction as EngineControlAction, actor, reason);
    if (!result.ok) {
      const status = result.code === "CRITICAL_ENGINE_PROTECTED" ? 409 : 400;
      return reply.status(status).send({
        ...result,
        paperTradingOnly: true,
        LIVE_TRADING_ENABLED: false,
        timestamp: Date.now(),
      });
    }
    return {
      ...result,
      paperTradingOnly: true,
      LIVE_TRADING_ENABLED: false,
      timestamp: Date.now(),
    };
  });
}
