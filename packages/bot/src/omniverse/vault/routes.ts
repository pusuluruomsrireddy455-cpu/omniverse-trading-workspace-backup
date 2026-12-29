import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { AdminAuthenticator } from "../../auth.js";
import { getOmniverseRegistry } from "../registry.js";
import type { VaultBrokerId } from "./broker-api-vault.js";

const VALID_VAULT_BROKERS: VaultBrokerId[] = ["UPSTOX", "ZERODHA_KITE", "DHAN", "CUSTOM"];

function asObj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function parseBrokerId(raw: string): VaultBrokerId | null {
  const up = raw.trim().toUpperCase();
  return VALID_VAULT_BROKERS.includes(up as VaultBrokerId) ? (up as VaultBrokerId) : null;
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
      error: "Administrator authorization required for Broker API Vault.",
    });
    return false;
  }
  return true;
}

function checkSameOrigin(req: FastifyRequest, reply: FastifyReply): boolean {
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        reply.status(403).send({ ok: false, code: "CSRF_ORIGIN_MISMATCH", error: "Cross-origin vault mutation rejected." });
        return false;
      }
    } catch {
      reply.status(403).send({ ok: false, code: "CSRF_INVALID_ORIGIN", error: "Invalid Origin header." });
      return false;
    }
  }
  return true;
}

export function registerBrokerVaultRoutes(fastify: FastifyInstance, adminAuth: AdminAuthenticator) {
  const registry = getOmniverseRegistry();

  fastify.get("/api/omniverse/vault/brokers", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    return {
      ok: true,
      storageBackend: registry.apiVault.getStorageBackend(),
      securityNote:
        "Credentials are encrypted server-side with AES-256-GCM. Raw API keys and secrets are NEVER returned to frontend JavaScript or logged. Production deployments should set BROKER_VAULT_SECRET or enable Google Secret Manager.",
      brokers: registry.apiVault.listAllMasked(),
      audit: registry.apiVault.listAuditEvents(20),
    };
  });

  fastify.put("/api/omniverse/vault/brokers/:id", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    if (!checkSameOrigin(req, reply)) return;
    const brokerId = parseBrokerId(String((req.params as { id?: string }).id ?? ""));
    if (!brokerId) return reply.status(400).send({ ok: false, error: "Unsupported broker ID." });
    const body = asObj(req.body);
    const res = registry.apiVault.saveCredentials(brokerId, {
      apiKey: String(body.apiKey ?? ""),
      apiSecret: String(body.apiSecret ?? ""),
      redirectUri: String(body.redirectUri ?? ""),
      clientId: typeof body.clientId === "string" ? body.clientId : undefined,
      staticIp: typeof body.staticIp === "string" ? body.staticIp : undefined,
    });
    if (!res.ok) return reply.status(400).send(res);
    return { ok: true, entry: res.entry };
  });

  fastify.post("/api/omniverse/vault/brokers/:id/test", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    if (!checkSameOrigin(req, reply)) return;
    const brokerId = parseBrokerId(String((req.params as { id?: string }).id ?? ""));
    if (!brokerId) return reply.status(400).send({ ok: false, error: "Unsupported broker ID." });
    return registry.apiVault.testConnectivity(brokerId);
  });

  fastify.post("/api/omniverse/vault/brokers/:id/disconnect", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    if (!checkSameOrigin(req, reply)) return;
    const brokerId = parseBrokerId(String((req.params as { id?: string }).id ?? ""));
    if (!brokerId) return reply.status(400).send({ ok: false, error: "Unsupported broker ID." });
    return registry.apiVault.disconnectOrRevoke(brokerId, false);
  });

  fastify.delete("/api/omniverse/vault/brokers/:id", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    if (!checkSameOrigin(req, reply)) return;
    const brokerId = parseBrokerId(String((req.params as { id?: string }).id ?? ""));
    if (!brokerId) return reply.status(400).send({ ok: false, error: "Unsupported broker ID." });
    return registry.apiVault.disconnectOrRevoke(brokerId, true);
  });
}
