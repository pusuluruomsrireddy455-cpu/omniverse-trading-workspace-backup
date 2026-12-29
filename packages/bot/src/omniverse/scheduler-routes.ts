import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { AdminAuthenticator } from "../auth.js";
import { getOmniverseRegistry } from "./registry.js";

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

export function registerSchedulerAndAlertRoutes(fastify: FastifyInstance, adminAuth: AdminAuthenticator) {
  const registry = getOmniverseRegistry();

  fastify.get("/api/omniverse/scheduler/status", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    return {
      ok: true,
      ...registry.scheduler.getStatus(),
      history: registry.scheduler.getHistory(20),
    };
  });

  fastify.post("/api/omniverse/scheduler/control", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asObj(req.body);
    const action = String(body.action || "").toLowerCase();
    if (!["start", "pause", "resume", "stop"].includes(action)) {
      return reply.status(400).send({ ok: false, error: "action must be start, pause, resume, or stop" });
    }
    const res = registry.scheduler.control(action as "start" | "pause" | "resume" | "stop", registry);
    if (!res.ok) return reply.status(409).send(res);
    return { ...res, scheduler: registry.scheduler.getStatus() };
  });

  fastify.post("/api/omniverse/scheduler/run-now", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asObj(req.body);
    const dataMode = body.dataMode === "simulated" ? "simulated" : body.dataMode === "auto" ? "auto" : undefined;
    const res = await registry.scheduler.runScan(registry, "MANUAL", {
      forceAllMarkets: true,
      dataMode,
    });
    return {
      ...res,
      scheduler: registry.scheduler.getStatus(),
      history: registry.scheduler.getHistory(20),
    };
  });

  fastify.patch("/api/omniverse/scheduler/config", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asObj(req.body);
    const updated = registry.scheduler.updateConfig(body);
    return { ok: true, config: updated, scheduler: registry.scheduler.getStatus() };
  });

  fastify.get("/api/omniverse/scheduler/history", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const q = asObj(req.query);
    return { ok: true, history: registry.scheduler.getHistory(Number(q.limit) || 30) };
  });

  // Event-based alerts
  fastify.get("/api/omniverse/alerts", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const q = asObj(req.query);
    return { ok: true, alerts: registry.scheduler.listAlerts(Number(q.limit) || 40) };
  });

  fastify.post("/api/omniverse/alerts/:id/ack", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const id = String((req.params as { id?: string }).id ?? "");
    const ok = registry.scheduler.acknowledgeAlert(id);
    if (!ok) return reply.status(404).send({ ok: false, error: "Alert not found." });
    return { ok: true };
  });

  fastify.post("/api/omniverse/alerts/ack-all", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    return { ok: true, acknowledgedCount: registry.scheduler.acknowledgeAllAlerts() };
  });
}
