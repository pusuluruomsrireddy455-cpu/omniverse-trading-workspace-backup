import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { AdminAuthenticator } from "../../auth.js";
import { getIndianMarketSession } from "../india-market.js";
import { getHealthMonitor } from "../ops/health-monitor.js";
import { getOpsLogger } from "../ops/structured-logger.js";
import { getOmniverseRegistry } from "../registry.js";
import type { EngineId } from "../types.js";
import { ALL_BOARDROOM_ENGINES, buildEngineBoardReport } from "./engine-adapters.js";
import type {
  BoardroomContextSnapshot,
  BoardroomScheduleCadence,
  BoardroomTaskPriority,
  BoardroomTaskStatus,
} from "./types.js";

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
      error: "Invalid or missing administrator authorization for Boardroom access.",
    });
    return false;
  }
  return true;
}

const VALID_CADENCES: BoardroomScheduleCadence[] = [
  "DAILY_SYSTEM_HEALTH",
  "DAILY_MARKET_READINESS",
  "WEEKLY_STRATEGY_REVIEW",
  "WEEKLY_SECURITY_REVIEW",
  "WEEKLY_DEV_PROGRESS",
];

async function buildLiveContext(adminAuth: AdminAuthenticator): Promise<BoardroomContextSnapshot> {
  const registry = getOmniverseRegistry();
  const healthMonitor = getHealthMonitor();
  const health = healthMonitor.getPublicHealth(registry, adminAuth);
  const apiMetrics = healthMonitor.getApiMetrics();
  const nse = getIndianMarketSession("NSE");
  const bse = getIndianMarketSession("BSE");
  const recentLogs = getOpsLogger().query({ limit: 12 });

  let fxUsdInr: BoardroomContextSnapshot["fxUsdInr"] = {
    available: false,
    rate: null,
    provider: null,
    provenance: "UNAVAILABLE",
    timestamp: null,
  };
  try {
    const fxQuote = await registry.data.getVerifiedQuote("USD/INR", { mode: "auto" });
    if (fxQuote.provenance !== "UNAVAILABLE" && Number.isFinite(fxQuote.price) && fxQuote.price > 0) {
      fxUsdInr = {
        available: true,
        rate: fxQuote.price,
        provider: fxQuote.provider,
        provenance: fxQuote.provenance,
        timestamp: fxQuote.timestamp,
      };
    }
  } catch {
    // Keep FX unavailable honestly
  }

  return {
    generatedAt: Date.now(),
    paperTradingOnly: true,
    adminAuthEnabled: adminAuth.enabled,
    singleTenantMode: true,
    istClock: `${nse.dateIst} ${nse.timeIst} IST`,
    nseSession: nse.session,
    bseSession: bse.session,
    opsStatus: health.status,
    databaseStatus: health.databaseStatus,
    persistenceStatus: health.persistenceStatus,
    auditChainValid: health.auditChainValid,
    providers: health.providers,
    fxUsdInr,
    apiMetrics: {
      totalRequests: apiMetrics.totalRequests,
      error4xxCount: apiMetrics.error4xxCount,
      error5xxCount: apiMetrics.error5xxCount,
      serverErrorRatePct: apiMetrics.serverErrorRatePct,
      avgLatencyMs: apiMetrics.latencyMs.avg,
      p95LatencyMs: apiMetrics.latencyMs.p95,
    },
    recentLogs: recentLogs.map((l) => ({
      isoTime: l.isoTime,
      level: l.level,
      category: l.category,
      event: l.event,
      message: l.message,
    })),
  };
}

export function registerBoardroomRoutes(fastify: FastifyInstance, adminAuth: AdminAuthenticator) {
  const registry = getOmniverseRegistry();

  // Live overview & current 8-engine board reports (protected)
  fastify.get("/api/omniverse/boardroom/overview", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const ctx = await buildLiveContext(adminAuth);
    const reports = ALL_BOARDROOM_ENGINES.map((id) => buildEngineBoardReport(id, registry, ctx));
    const meetings = registry.boardroom.listMeetings();
    return {
      ok: true,
      paperTradingOnly: true,
      liveExecutionAllowed: false,
      singleTenantMode: true,
      context: ctx,
      engineReports: reports,
      agents: registry.boardroom.listAgents(),
      aiProviderConfigured: Boolean(registry.integrations.getConfiguredAiProvider()),
      aiProviderName: registry.integrations.getConfiguredAiProvider()?.provider ?? null,
      activeMeeting: meetings.find((m) => m.status === "ACTIVE") ?? null,
      meetingCount: meetings.length,
      tasks: registry.boardroom.listTasks(),
      schedules: registry.boardroom.listSchedules(),
    };
  });

  // Real AI Boardroom agent registry (roles, tool permissions, real execution metrics)
  fastify.get("/api/omniverse/boardroom/agents", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const aiCfg = registry.integrations.getConfiguredAiProvider();
    return {
      ok: true,
      agents: registry.boardroom.listAgents(),
      aiSynthesis: {
        configured: Boolean(aiCfg),
        provider: aiCfg?.provider ?? null,
        model: aiCfg?.model ?? null,
        note: aiCfg
          ? `Real ${aiCfg.provider} synthesis enabled using server-side key from API Management Centre.`
          : "No AI key configured; Boardroom runs real asynchronous deterministic tool agents without fabricating LLM output.",
      },
      recentRuns: registry.boardroom.getAgentHistory(undefined, 25),
    };
  });

  // Persistent task execution history for a specific agent (E1..E8)
  fastify.get("/api/omniverse/boardroom/agents/:engineId/history", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const engineId = String((req.params as { engineId?: string }).engineId ?? "").toUpperCase() as EngineId;
    if (!ALL_BOARDROOM_ENGINES.includes(engineId)) {
      return reply.status(400).send({ ok: false, error: `Unsupported agent engineId: ${engineId}` });
    }
    const q = asObj(req.query);
    const limit = Number.isFinite(Number(q.limit)) ? Number(q.limit) : 40;
    return {
      ok: true,
      engineId,
      history: registry.boardroom.getAgentHistory(engineId, limit),
    };
  });

  // Independently invoke a single Boardroom agent with timeout and tool-permission enforcement
  fastify.post("/api/omniverse/boardroom/agents/:engineId/run", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const engineId = String((req.params as { engineId?: string }).engineId ?? "").toUpperCase() as EngineId;
    if (!ALL_BOARDROOM_ENGINES.includes(engineId)) {
      return reply.status(400).send({ ok: false, error: `Unsupported agent engineId: ${engineId}` });
    }
    const body = asObj(req.body);
    const ctx = await buildLiveContext(adminAuth);
    const run = await registry.boardroom.invokeAgent(engineId, registry, ctx, {
      prompt: typeof body.prompt === "string" ? body.prompt : undefined,
      timeoutMs: Number.isFinite(Number(body.timeoutMs)) ? Number(body.timeoutMs) : undefined,
    });
    return { ok: run.status === "COMPLETED", run };
  });

  // Searchable meeting history (protected)
  fastify.get("/api/omniverse/boardroom/meetings", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const q = asObj(req.query);
    const search = typeof q.search === "string" ? q.search : undefined;
    return {
      ok: true,
      meetings: registry.boardroom.listMeetings(search),
    };
  });

  fastify.get("/api/omniverse/boardroom/meetings/:id", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const id = String((req.params as { id?: string }).id ?? "");
    const meeting = registry.boardroom.getMeeting(id);
    if (!meeting) return reply.status(404).send({ ok: false, error: "Meeting not found." });
    return { ok: true, meeting };
  });

  // Start instant on-demand meeting with real async multi-agent orchestration
  fastify.post("/api/omniverse/boardroom/meetings/start", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asObj(req.body);
    const ctx = await buildLiveContext(adminAuth);
    const meeting = await registry.boardroom.startMeetingOrchestrated(registry, ctx, {
      title: typeof body.title === "string" ? body.title : undefined,
      agenda: Array.isArray(body.agenda) ? body.agenda.map(String) : undefined,
      participants: Array.isArray(body.participants)
        ? (body.participants.filter((p) => typeof p === "string") as EngineId[])
        : undefined,
      initiatedBy: typeof body.initiatedBy === "string" ? body.initiatedBy : "Administrator",
      timeoutMs: Number.isFinite(Number(body.timeoutMs)) ? Number(body.timeoutMs) : undefined,
    });
    return reply.status(201).send({ ok: true, meeting });
  });

  // Ask the boardroom a question grounded in real async agent execution
  fastify.post("/api/omniverse/boardroom/meetings/:id/ask", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const id = String((req.params as { id?: string }).id ?? "");
    const body = asObj(req.body);
    const question = typeof body.question === "string" ? body.question : "";
    const targetEngines = Array.isArray(body.targetEngines)
      ? (body.targetEngines.filter((e) => typeof e === "string") as EngineId[])
      : undefined;
    const ctx = await buildLiveContext(adminAuth);
    const result = await registry.boardroom.askQuestionOrchestrated(id, question, registry, ctx, {
      targetEngines,
      timeoutMs: Number.isFinite(Number(body.timeoutMs)) ? Number(body.timeoutMs) : undefined,
    });
    if (!result.ok) return reply.status(400).send(result);
    return result;
  });

  // End meeting and finalize minutes
  fastify.post("/api/omniverse/boardroom/meetings/:id/end", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const id = String((req.params as { id?: string }).id ?? "");
    const body = asObj(req.body);
    const closingNote = typeof body.closingNote === "string" ? body.closingNote : undefined;
    const result = registry.boardroom.endMeeting(id, closingNote);
    if (!result.ok) return reply.status(404).send(result);
    return result;
  });

  // Downloadable meeting minutes (Markdown or JSON, secrets redacted)
  fastify.get("/api/omniverse/boardroom/meetings/:id/export", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const id = String((req.params as { id?: string }).id ?? "");
    const q = asObj(req.query);
    const format = q.format === "json" ? "json" : "markdown";
    const exported = registry.boardroom.exportMeeting(id, format);
    if (!exported) return reply.status(404).send({ ok: false, error: "Meeting not found." });
    reply.header("Content-Type", exported.contentType);
    reply.header("Content-Disposition", `attachment; filename="${exported.filename}"`);
    return reply.send(exported.body);
  });

  // Tasks: propose / approve / reject / update
  fastify.get("/api/omniverse/boardroom/tasks", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    return { ok: true, tasks: registry.boardroom.listTasks() };
  });

  fastify.post("/api/omniverse/boardroom/tasks", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asObj(req.body);
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) return reply.status(400).send({ ok: false, error: "Task title is required." });
    const priority = ["LOW", "MEDIUM", "HIGH", "CRITICAL"].includes(String(body.priority))
      ? (String(body.priority) as BoardroomTaskPriority)
      : "MEDIUM";
    const task = registry.boardroom.proposeTask({
      meetingId: typeof body.meetingId === "string" ? body.meetingId : null,
      title,
      description: typeof body.description === "string" ? body.description : "",
      sourceEngines: Array.isArray(body.sourceEngines)
        ? (body.sourceEngines.filter((e) => typeof e === "string") as EngineId[])
        : undefined,
      priority,
      actor: "Administrator",
    });
    return reply.status(201).send({ ok: true, task });
  });

  fastify.post("/api/omniverse/boardroom/tasks/:id/approve", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const id = String((req.params as { id?: string }).id ?? "");
    const body = asObj(req.body);
    const res = registry.boardroom.decideTask(
      id,
      "APPROVE",
      "Administrator",
      typeof body.note === "string" ? body.note : undefined,
    );
    if (!res.ok) return reply.status(404).send(res);
    return res;
  });

  fastify.post("/api/omniverse/boardroom/tasks/:id/reject", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const id = String((req.params as { id?: string }).id ?? "");
    const body = asObj(req.body);
    const res = registry.boardroom.decideTask(
      id,
      "REJECT",
      "Administrator",
      typeof body.note === "string" ? body.note : undefined,
    );
    if (!res.ok) return reply.status(404).send(res);
    return res;
  });

  fastify.patch("/api/omniverse/boardroom/tasks/:id", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const id = String((req.params as { id?: string }).id ?? "");
    const body = asObj(req.body);
    const res = registry.boardroom.updateTask(
      id,
      {
        status: typeof body.status === "string" ? (body.status as BoardroomTaskStatus) : undefined,
        priority: typeof body.priority === "string" ? (body.priority as BoardroomTaskPriority) : undefined,
        note: typeof body.note === "string" ? body.note : undefined,
      },
      "Administrator",
    );
    if (!res.ok) return reply.status(400).send(res);
    return res;
  });

  // Optional recurring operational reviews (advisory only)
  fastify.get("/api/omniverse/boardroom/schedules", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    return { ok: true, schedules: registry.boardroom.listSchedules() };
  });

  fastify.post("/api/omniverse/boardroom/schedules", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asObj(req.body);
    const cadence = String(body.cadence || "DAILY_SYSTEM_HEALTH") as BoardroomScheduleCadence;
    if (!VALID_CADENCES.includes(cadence)) {
      return reply.status(400).send({ ok: false, error: `Unsupported cadence: ${cadence}` });
    }
    const schedule = registry.boardroom.createSchedule({
      cadence,
      name: typeof body.name === "string" ? body.name : undefined,
      enabled: Boolean(body.enabled),
    });
    return reply.status(201).send({ ok: true, schedule });
  });

  fastify.post("/api/omniverse/boardroom/schedules/:id/toggle", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const id = String((req.params as { id?: string }).id ?? "");
    const body = asObj(req.body);
    const res = registry.boardroom.toggleSchedule(id, Boolean(body.enabled));
    if (!res.ok) return reply.status(404).send(res);
    return res;
  });

  fastify.delete("/api/omniverse/boardroom/schedules/:id", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const id = String((req.params as { id?: string }).id ?? "");
    const removed = registry.boardroom.deleteSchedule(id);
    if (!removed) return reply.status(404).send({ ok: false, error: "Schedule not found." });
    return { ok: true };
  });
}
