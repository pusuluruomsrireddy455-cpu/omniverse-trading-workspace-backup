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
      error: "Administrator authorization required for API Management Centre.",
    });
    return false;
  }
  return true;
}

export function registerIntegrationCentreRoutes(fastify: FastifyInstance, adminAuth: AdminAuthenticator) {
  const registry = getOmniverseRegistry();

  // List all integrations separated into AI, MARKET_DATA, BROKER, NEWS, NOTIFICATION
  fastify.get("/api/omniverse/integrations", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    return {
      ok: true,
      storageBackend: registry.integrations.getStorageBackend(),
      encryptionAlgorithm: "AES-256-GCM",
      securityNotice:
        "Credentials are encrypted server-side with AES-256-GCM and NEVER returned in plaintext to frontend bundles, logs, or API responses. Set INTEGRATIONS_VAULT_SECRET (or BROKER_VAULT_SECRET) with 16+ characters for persistent encrypted disk storage.",
      categories: registry.integrations.listByCategory(),
      integrations: registry.integrations.listAllMasked(),
      audit: registry.integrations.listAuditEvents(30),
    };
  });

  // Save or update encrypted credentials for a specific integration
  fastify.put("/api/omniverse/integrations/:id", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const id = registry.integrations.isValidId(String((req.params as { id?: string }).id ?? ""));
    if (!id) return reply.status(400).send({ ok: false, error: "Unsupported integration ID." });
    const res = registry.integrations.saveCredentials(id, asObj(req.body));
    if (!res.ok) return reply.status(400).send(res);
    return { ok: true, integration: res.integration };
  });

  // Permanently delete credentials for a specific integration
  fastify.delete("/api/omniverse/integrations/:id", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const id = registry.integrations.isValidId(String((req.params as { id?: string }).id ?? ""));
    if (!id) return reply.status(400).send({ ok: false, error: "Unsupported integration ID." });
    return registry.integrations.deleteCredentials(id);
  });

  // Live outbound verification test against the official provider API
  fastify.post("/api/omniverse/integrations/:id/test", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const id = registry.integrations.isValidId(String((req.params as { id?: string }).id ?? ""));
    if (!id) return reply.status(400).send({ ok: false, error: "Unsupported integration ID." });
    return registry.integrations.testConnection(id);
  });
}
