import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { AdminAuthenticator } from "../auth.js";
import type { AlertCategory, AlertSeverity } from "./market-scheduler.js";
import { AUTHORIZED_PROVIDER_CATALOG, buildExternalResearchLinks } from "./providers/market-data-provider.js";
import { getOmniverseRegistry } from "./registry.js";

function asObj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function csvCell(value: unknown): string {
  const raw = String(value ?? "");
  // Prevent CSV formula injection in Excel / Google Sheets
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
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

  // Public read-only provider evaluation catalog & honest research disclaimers
  fastify.get("/api/omniverse/providers/catalog", async () => {
    return {
      ok: true,
      paperTradingOnly: true,
      disclaimer:
        "External research websites (Google Finance, NSE India, BSE India) are human navigation links only — never scraped or redistributed as public APIs. No paid vendor subscription is activated.",
      providers: AUTHORIZED_PROVIDER_CATALOG,
    };
  });

  // Public read-only symbol-specific external research links (Google Finance / NSE / BSE / Yahoo)
  fastify.get("/api/omniverse/providers/research-links", async (req, reply) => {
    const q = asObj(req.query);
    const symbol = typeof q.symbol === "string" && q.symbol.trim() ? q.symbol.trim() : "RELIANCE.NS";
    const inst = registry.data.getInstrument(symbol);
    if (!inst) {
      return reply.status(404).send({ ok: false, error: `Instrument not found: ${symbol}` });
    }
    return {
      ok: true,
      symbol: inst.symbol,
      displayName: inst.displayName,
      exchange: inst.exchange || inst.venue,
      links: buildExternalResearchLinks(inst),
    };
  });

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

  // Admin-protected CSV export of paper-trading period report & decisions (formula-safe)
  fastify.get("/api/omniverse/reports/export.csv", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const q = asObj(req.query);
    const p = q.period === "weekly" ? "weekly" : q.period === "monthly" ? "monthly" : "daily";
    const report = registry.pipeline.buildPeriodReport(p, registry);
    const decisions = registry.pipeline.listDecisions(50);
    const lines: string[] = [
      ["SECTION", "TIMESTAMP_IST", "SYMBOL", "OUTCOME", "PROVENANCE", "SUMMARY_OR_VALUE"].map(csvCell).join(","),
      ["REPORT_SUMMARY", new Date(report.generatedAt).toISOString(), p.toUpperCase(), "PAPER_ONLY", "VIRTUAL_INR", report.summary]
        .map(csvCell)
        .join(","),
      ["PORTFOLIO_EQUITY", "", "INR", report.metrics.reconciled ? "RECONCILED" : "CHECK", "VIRTUAL_INR", report.metrics.currentEquityFormatted]
        .map(csvCell)
        .join(","),
      ["PERIOD_CHARGES", "", "INR", "", "VIRTUAL_INR", report.metrics.periodChargesFormatted].map(csvCell).join(","),
    ];
    for (const d of decisions) {
      lines.push(
        ["DECISION", d.istTime, d.symbol, d.finalOutcome, d.provenance, d.plainExplanation].map(csvCell).join(","),
      );
    }
    reply.header("Content-Type", "text/csv; charset=utf-8");
    reply.header("Content-Disposition", `attachment; filename="omniverse-${p}-paper-report.csv"`);
    return reply.send(lines.join("\n"));
  });

  // Event-based alerts (with optional severity & category filtering)
  fastify.get("/api/omniverse/alerts", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const q = asObj(req.query);
    const sev =
      q.severity === "INFO" || q.severity === "WARN" || q.severity === "CRITICAL"
        ? (q.severity as AlertSeverity)
        : undefined;
    const cat = typeof q.category === "string" && q.category.trim() ? (q.category.trim() as AlertCategory) : undefined;
    return {
      ok: true,
      unreadCount: registry.scheduler.getStatus().unreadAlertCount,
      alerts: registry.scheduler.listAlerts(Number(q.limit) || 40, { severity: sev, category: cat }),
    };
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

  fastify.get("/api/omniverse/scheduler/dead-letters", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    return { ok: true, deadLetters: registry.scheduler.listDeadLetters() };
  });

  fastify.post("/api/omniverse/scheduler/dead-letters/:id/resolve", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const id = String((req.params as { id?: string }).id ?? "");
    const ok = registry.scheduler.resolveDeadLetter(id);
    if (!ok) return reply.status(404).send({ ok: false, error: "Dead-letter job not found." });
    return { ok: true };
  });
}
