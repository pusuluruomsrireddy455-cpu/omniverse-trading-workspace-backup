import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { AdminAuthenticator } from "../../auth.js";
import { getOmniverseRegistry } from "../registry.js";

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

export function registerTradingModeRoutes(fastify: FastifyInstance, adminAuth: AdminAuthenticator) {
  const registry = getOmniverseRegistry();

  fastify.get("/api/omniverse/trading-mode/status", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    return {
      ok: true,
      ...(await registry.tradingMode.getStatus(registry)),
    };
  });

  fastify.get("/api/omniverse/trading-mode/live-gates", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    return {
      ok: true,
      ...(await registry.tradingMode.evaluateLiveGates(registry, false)),
    };
  });

  fastify.post("/api/omniverse/trading-mode/new-orders-toggle", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asObj(req.body);
    const paused = Boolean(body.paused);
    return registry.tradingMode.setNewOrdersPaused(paused, "Owner");
  });

  fastify.post("/api/omniverse/trading-mode/activate-live", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asObj(req.body);
    const ownerConfirmed = body.ownerConfirmed === true;
    const res = await registry.tradingMode.attemptActivateLiveMode(registry, ownerConfirmed, "Owner");
    if (!res.ok) return reply.status(409).send(res);
    return res;
  });

  fastify.post("/api/omniverse/trading-mode/emergency-stop", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asObj(req.body);
    const reason = typeof body.reason === "string" && body.reason.trim() ? body.reason.trim().slice(0, 180) : "Owner emergency stop";
    return registry.tradingMode.emergencyStop(registry, reason, "Owner");
  });
}
