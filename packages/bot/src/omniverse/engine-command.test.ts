import { afterAll, beforeAll, describe, expect, it } from "vitest";
import Fastify from "fastify";
import { createAdminAuthenticator } from "../auth.js";
import { registerOmniverseRoutes } from "./routes.js";
import { registerEngineCommandRoutes } from "./engine-command-routes.js";
import { getOmniverseRegistry } from "./registry.js";

const TEST_PASSWORD = "OmniverseTestPassword!2026";

describe("Eight-Engine Command Centre Backend & Safety Controls", () => {
  const fastify = Fastify({ logger: false });
  const adminAuth = createAdminAuthenticator({ ADMIN_PASSWORD: TEST_PASSWORD });
  const authHeaders = {
    Authorization: `Bearer ${TEST_PASSWORD}`,
    "Content-Type": "application/json",
  };

  beforeAll(async () => {
    registerOmniverseRoutes(fastify, adminAuth);
    registerEngineCommandRoutes(fastify, adminAuth);
    await fastify.ready();
    // Ensure clean starting state across all 8 engines
    getOmniverseRegistry().startAllSupported("test-setup");
  });

  afterAll(async () => {
    getOmniverseRegistry().startAllSupported("test-teardown");
    await fastify.close();
  });

  it("exposes real 8-engine operational status and PAPER_TRADING_ONLY lock via command-centre endpoint", async () => {
    const res = await fastify.inject({
      method: "GET",
      url: "/api/omniverse/engines/command-centre",
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.engineCount).toBe(8);
    expect(body.engines).toHaveLength(8);
    expect(body.PAPER_TRADING_ONLY).toBe(true);
    expect(body.LIVE_TRADING_ENABLED).toBe(false);
    expect(body.tradingMode.paperTradingOnly).toBe(true);
    expect(body.tradingMode.liveTradingEnabled).toBe(false);
    expect(body.networkHealthPct).toBe(100);
    const guard = body.engines.find((e: { id: string }) => e.id === "OMNI_GUARD");
    expect(guard).toBeDefined();
    expect(guard.criticalProtected).toBe(true);
  });

  it("enforces fail-closed 401 authentication on all protected engine command routes", async () => {
    const endpoints: Array<{ method: "GET" | "POST"; url: string; payload?: Record<string, unknown> }> = [
      { method: "GET", url: "/api/omniverse/engines/OMNI_DATA/details" },
      { method: "GET", url: "/api/omniverse/engines/logs" },
      { method: "POST", url: "/api/omniverse/engines/health-check", payload: {} },
      { method: "POST", url: "/api/omniverse/engines/start-all", payload: {} },
      { method: "POST", url: "/api/omniverse/engines/stop-all", payload: {} },
      { method: "POST", url: "/api/omniverse/engines/OMNI_DATA/control", payload: { action: "HEALTH_CHECK" } },
    ];
    for (const ep of endpoints) {
      const res = await fastify.inject({
        method: ep.method,
        url: ep.url,
        payload: ep.payload,
      });
      expect(res.statusCode).toBe(401);
    }
  });

  it("runs real live health checks across all 8 engines and records diagnostics & history", async () => {
    const hcRes = await fastify.inject({
      method: "POST",
      url: "/api/omniverse/engines/health-check",
      headers: authHeaders,
      payload: {},
    });
    expect(hcRes.statusCode).toBe(200);
    const hcBody = hcRes.json();
    expect(hcBody.ok).toBe(true);
    expect(hcBody.results).toHaveLength(8);
    expect(hcBody.passedCount).toBe(8);
    expect(hcBody.overview.networkHealthPct).toBe(100);

    const detailRes = await fastify.inject({
      method: "GET",
      url: "/api/omniverse/engines/OMNI_DATA/details",
      headers: authHeaders,
    });
    expect(detailRes.statusCode).toBe(200);
    const detailBody = detailRes.json();
    expect(detailBody.ok).toBe(true);
    expect(detailBody.engine.id).toBe("OMNI_DATA");
    expect(detailBody.engine.lastDiagnostic).toBeTruthy();
    expect(detailBody.engine.executionHistory.length).toBeGreaterThan(0);
    expect(detailBody.engine.recentLogs.length).toBeGreaterThan(0);
  });

  it("blocks stopping mandatory safety engine OMNI GUARD with HTTP 409", async () => {
    const res = await fastify.inject({
      method: "POST",
      url: "/api/omniverse/engines/OMNI_GUARD/control",
      headers: authHeaders,
      payload: { action: "STOP", reason: "attempt to disable safety" },
    });
    expect(res.statusCode).toBe(409);
    const body = res.json();
    expect(body.ok).toBe(false);
    expect(body.blocked).toBe(true);
    expect(body.code).toBe("CRITICAL_ENGINE_PROTECTED");
    expect(body.engine.operationalState).toBe("RUNNING");
    expect(body.engine.criticalProtected).toBe(true);
  });

  it("genuinely stops OMNI EXECUTE and rejects paper orders until restarted", async () => {
    const stopRes = await fastify.inject({
      method: "POST",
      url: "/api/omniverse/engines/OMNI_EXECUTE/control",
      headers: authHeaders,
      payload: { action: "STOP", reason: "maintenance" },
    });
    expect(stopRes.statusCode).toBe(200);
    const stopBody = stopRes.json();
    expect(stopBody.ok).toBe(true);
    expect(stopBody.engine.operationalState).toBe("STOPPED");
    expect(stopBody.engine.status).toBe("OFFLINE");
    expect(stopBody.overview.networkHealthPct).toBe(88);

    // Submitting a paper order while E7 is stopped must truthfully fail with ENGINE_STOPPED
    const orderRes = await fastify.inject({
      method: "POST",
      url: "/api/omniverse/orders",
      headers: authHeaders,
      payload: {
        symbol: "BTC/USDT",
        side: "BUY",
        type: "MARKET",
        quantity: 0.01,
      },
    });
    expect(orderRes.statusCode).toBe(400);
    expect(orderRes.json().code).toBe("ENGINE_STOPPED");

    // Restart E7
    const startRes = await fastify.inject({
      method: "POST",
      url: "/api/omniverse/engines/OMNI_EXECUTE/control",
      headers: authHeaders,
      payload: { action: "START" },
    });
    expect(startRes.statusCode).toBe(200);
    expect(startRes.json().engine.operationalState).toBe("RUNNING");
    expect(startRes.json().overview.networkHealthPct).toBe(100);
  });

  it("STOP ALL halts 7 stoppable engines while keeping OMNI GUARD active, and START ALL restores 8/8", async () => {
    const stopAllRes = await fastify.inject({
      method: "POST",
      url: "/api/omniverse/engines/stop-all",
      headers: authHeaders,
      payload: { reason: "test safe shutdown" },
    });
    expect(stopAllRes.statusCode).toBe(200);
    const stopAll = stopAllRes.json();
    expect(stopAll.ok).toBe(true);
    expect(stopAll.stoppedEngines).toHaveLength(7);
    expect(stopAll.protectedEngines).toEqual(["OMNI_GUARD"]);
    expect(stopAll.overview.healthyCount).toBe(1);
    expect(stopAll.overview.stoppedCount).toBe(7);
    expect(stopAll.overview.networkHealthPct).toBe(13);

    const startAllRes = await fastify.inject({
      method: "POST",
      url: "/api/omniverse/engines/start-all",
      headers: authHeaders,
      payload: {},
    });
    expect(startAllRes.statusCode).toBe(200);
    const startAll = startAllRes.json();
    expect(startAll.ok).toBe(true);
    expect(startAll.startedCount).toBe(7);
    expect(startAll.overview.healthyCount).toBe(8);
    expect(startAll.overview.stoppedCount).toBe(0);
    expect(startAll.overview.networkHealthPct).toBe(100);

    const logsRes = await fastify.inject({
      method: "GET",
      url: "/api/omniverse/engines/logs?limit=40",
      headers: authHeaders,
    });
    expect(logsRes.statusCode).toBe(200);
    const logsBody = logsRes.json();
    expect(logsBody.ok).toBe(true);
    expect(logsBody.engineLogs.length).toBeGreaterThan(0);
  });
});
