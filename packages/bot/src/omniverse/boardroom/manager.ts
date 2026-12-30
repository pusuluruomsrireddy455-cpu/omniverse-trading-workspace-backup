import crypto from "node:crypto";
import type { OmniverseRegistry } from "../registry.js";
import type { EngineId } from "../types.js";
import { ALL_BOARDROOM_ENGINES, buildEngineBoardReport } from "./engine-adapters.js";
import { formatInr, redactSecrets } from "./helpers.js";
import {
  listBoardroomAgentSpecs,
  orchestrateBoardroomAgents,
  runBoardroomAgent,
  type CustomAgentExecutionHook,
  type OrchestratorFetchFn,
} from "./orchestrator.js";
import type {
  BoardroomAgentTaskRun,
  BoardroomContextSnapshot,
  BoardroomEvidence,
  BoardroomMeeting,
  BoardroomMemberReport,
  BoardroomMessage,
  BoardroomRecommendation,
  BoardroomSchedule,
  BoardroomScheduleCadence,
  BoardroomTask,
  BoardroomTaskPriority,
  BoardroomTaskStatus,
  PersistedBoardroomState,
} from "./types.js";

const DEFAULT_AGENDA = [
  "Eight-engine operational health & telemetry check",
  "Indian market sessions, data freshness & broker connectivity",
  "INR paper portfolio accounting & reconciliation review",
  "OMNI GUARD risk limits, kill switch & security audit",
  "Launch blockers, next development priorities & task approvals",
];

const CADENCE_META: Record<
  BoardroomScheduleCadence,
  { label: string; cronHint: string; participants: EngineId[] }
> = {
  DAILY_SYSTEM_HEALTH: {
    label: "Daily System Health Review",
    cronHint: "08:30 IST (Mon–Fri)",
    participants: ["OMNI_DATA", "OMNI_GUARD", "OMNI_EXECUTE", "OMNI_PERFORMANCE"],
  },
  DAILY_MARKET_READINESS: {
    label: "Daily Market Readiness Review",
    cronHint: "08:55 IST (Mon–Fri)",
    participants: ["OMNI_DATA", "OMNI_INTELLIGENCE", "OMNI_QUANT", "OMNI_GUARD"],
  },
  WEEKLY_STRATEGY_REVIEW: {
    label: "Weekly Strategy & Backtest Review",
    cronHint: "Sat 10:00 IST",
    participants: ["OMNI_QUANT", "OMNI_PREDICT", "OMNI_BACKTEST", "OMNI_PERFORMANCE"],
  },
  WEEKLY_SECURITY_REVIEW: {
    label: "Weekly Security & Risk Audit",
    cronHint: "Sun 18:00 IST",
    participants: ["OMNI_GUARD", "OMNI_EXECUTE", "OMNI_PERFORMANCE"],
  },
  WEEKLY_DEV_PROGRESS: {
    label: "Weekly Development Progress Meeting",
    cronHint: "Fri 17:00 IST",
    participants: [...ALL_BOARDROOM_ENGINES],
  },
};

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
}

function buildRecommendations(
  reports: BoardroomMemberReport[],
  ctx: BoardroomContextSnapshot,
  registry: OmniverseRegistry,
): BoardroomRecommendation[] {
  const recs: BoardroomRecommendation[] = [];
  const brokersConnected = registry.brokers.listStatuses().some((b) => b.connectionState === "CONNECTED");
  if (!brokersConnected) {
    recs.push({
      id: makeId("rec"),
      title: "Configure read-only Indian broker API for LIVE NSE/BSE quotes",
      rationale:
        "Zerodha Kite, Upstox, and DhanHQ are currently NOT_CONFIGURED; Indian paper trading relies on delayed Yahoo Finance quotes.",
      sourceEngines: ["OMNI_DATA"],
      priority: "HIGH",
      requiresAdminApproval: true,
      autoExecutable: false,
      safetyNote: "Read-only market data only. Requires owner API credentials; never places live orders.",
    });
  }
  if (ctx.databaseStatus !== "HEALTHY") {
    recs.push({
      id: makeId("rec"),
      title: "Initialize SQLite database via Prisma migrations",
      rationale: `Database probe reports ${ctx.databaseStatus}. Run prisma migrate deploy with a persistent DATABASE_URL.`,
      sourceEngines: ["OMNI_PERFORMANCE"],
      priority: "CRITICAL",
      requiresAdminApproval: true,
      autoExecutable: false,
      safetyNote: "Infrastructure action; requires explicit administrator approval and backup.",
    });
  }
  if (!ctx.adminAuthEnabled) {
    recs.push({
      id: makeId("rec"),
      title: "Set strong ADMIN_PASSWORD (12+ chars) in server environment",
      rationale: "Administrator authentication is currently disabled (fail-closed).",
      sourceEngines: ["OMNI_GUARD"],
      priority: "CRITICAL",
      requiresAdminApproval: true,
      autoExecutable: false,
      safetyNote: "Never commit passwords or use legacy ADMIN_PASSWORD_HASH.",
    });
  }
  const recon = registry.indiaPaper.getSnapshot("india-paper")?.reconciliation;
  if (recon && !recon.reconciled) {
    recs.push({
      id: makeId("rec"),
      title: "Investigate INR paper portfolio reconciliation discrepancy",
      rationale: `Reconciliation mismatch detected: ${formatInr(recon.discrepancyInr)}.`,
      sourceEngines: ["OMNI_EXECUTE", "OMNI_GUARD"],
      priority: "CRITICAL",
      requiresAdminApproval: true,
      autoExecutable: false,
      safetyNote: "Informational alert; admin should inspect trade ledger before placing new paper orders.",
    });
  }
  const e6 = reports.find((r) => r.engineId === "OMNI_GUARD");
  if (e6 && ctx.singleTenantMode) {
    recs.push({
      id: makeId("rec"),
      title: "Complete multi-client RBAC isolation before onboarding multiple external clients",
      rationale:
        "Current release is hardened single-tenant (ADMIN_PASSWORD session). Multi-client release remains BLOCKED until DB/API tenant isolation is designed and verified.",
      sourceEngines: ["OMNI_GUARD", "OMNI_PERFORMANCE"],
      priority: "MEDIUM",
      requiresAdminApproval: true,
      autoExecutable: false,
      safetyNote: "Do not expose shared single-tenant instance to untrusted third-party users.",
    });
  }
  return recs;
}

export class BoardroomManager {
  private meetings: BoardroomMeeting[] = [];
  private tasks: BoardroomTask[] = [];
  private schedules: BoardroomSchedule[] = [];
  private agentRuns: BoardroomAgentTaskRun[] = [];

  constructor(private onStateChange?: () => void) {}

  exportState(): PersistedBoardroomState {
    return {
      meetings: this.meetings.slice(0, 50),
      tasks: this.tasks.slice(0, 150),
      schedules: this.schedules.slice(0, 30),
      agentRuns: this.agentRuns.slice(0, 200),
    };
  }

  hydrate(saved?: Partial<PersistedBoardroomState>) {
    if (!saved || typeof saved !== "object") return;
    if (Array.isArray(saved.meetings)) this.meetings = saved.meetings.slice(0, 50);
    if (Array.isArray(saved.tasks)) this.tasks = saved.tasks.slice(0, 150);
    if (Array.isArray(saved.schedules)) this.schedules = saved.schedules.slice(0, 30);
    if (Array.isArray(saved.agentRuns)) this.agentRuns = saved.agentRuns.slice(0, 200);
  }

  private persist() {
    this.onStateChange?.();
  }

  private recordAgentRuns(runs: BoardroomAgentTaskRun[]) {
    for (let i = runs.length - 1; i >= 0; i -= 1) {
      this.agentRuns.unshift(runs[i]);
    }
    if (this.agentRuns.length > 200) this.agentRuns.length = 200;
  }

  listAgents() {
    return listBoardroomAgentSpecs().map((spec) => {
      const runs = this.agentRuns.filter((r) => r.engineId === spec.engineId);
      const completed = runs.filter((r) => r.status === "COMPLETED").length;
      const timedOut = runs.filter((r) => r.status === "TIMED_OUT").length;
      const failed = runs.filter((r) => r.status === "FAILED").length;
      const avgDurationMs =
        runs.length > 0 ? Math.round(runs.reduce((acc, r) => acc + r.durationMs, 0) / runs.length) : null;
      const latest = runs[0] ?? null;
      return {
        ...spec,
        stats: {
          totalRuns: runs.length,
          completedRuns: completed,
          timedOutRuns: timedOut,
          failedRuns: failed,
          avgDurationMs,
          lastRunAt: latest?.completedAt ?? null,
          lastStatus: latest?.status ?? "IDLE",
          lastError: latest?.error ?? null,
        },
      };
    });
  }

  getAgentHistory(engineId?: EngineId, limit = 40): BoardroomAgentTaskRun[] {
    const safeLimit = Math.min(Math.max(limit, 1), 200);
    const list = engineId ? this.agentRuns.filter((r) => r.engineId === engineId) : this.agentRuns;
    return list.slice(0, safeLimit);
  }

  async invokeAgent(
    engineId: EngineId,
    registry: OmniverseRegistry,
    ctx: BoardroomContextSnapshot,
    options?: {
      prompt?: string;
      meetingId?: string | null;
      timeoutMs?: number;
      customExecutor?: CustomAgentExecutionHook;
    },
  ): Promise<BoardroomAgentTaskRun> {
    const run = await runBoardroomAgent({
      engineId,
      registry,
      ctx,
      prompt: options?.prompt || "Independent agent diagnostic and operational check.",
      meetingId: options?.meetingId ?? null,
      timeoutMs: options?.timeoutMs,
      customExecutor: options?.customExecutor,
    });
    this.recordAgentRuns([run]);
    this.persist();
    return run;
  }

  listMeetings(search?: string): BoardroomMeeting[] {
    const q = search?.trim().toLowerCase();
    if (!q) return [...this.meetings];
    return this.meetings.filter(
      (m) =>
        m.id.toLowerCase().includes(q) ||
        m.title.toLowerCase().includes(q) ||
        m.briefingSummary.toLowerCase().includes(q) ||
        (m.finalMinutes ?? "").toLowerCase().includes(q) ||
        m.discussion.some((d) => d.content.toLowerCase().includes(q)),
    );
  }

  getMeeting(id: string): BoardroomMeeting | undefined {
    return this.meetings.find((m) => m.id === id);
  }

  listTasks(): BoardroomTask[] {
    return [...this.tasks];
  }

  listSchedules(): BoardroomSchedule[] {
    return [...this.schedules];
  }

  startMeeting(
    registry: OmniverseRegistry,
    ctx: BoardroomContextSnapshot,
    options?: {
      title?: string;
      agenda?: string[];
      participants?: EngineId[];
      initiatedBy?: string;
    },
  ): BoardroomMeeting {
    const participants =
      Array.isArray(options?.participants) && options!.participants.length > 0
        ? options!.participants.filter((p) => ALL_BOARDROOM_ENGINES.includes(p))
        : [...ALL_BOARDROOM_ENGINES];
    const invited = participants.length > 0 ? participants : [...ALL_BOARDROOM_ENGINES];
    const memberReports = invited.map((id) => buildEngineBoardReport(id, registry, ctx));
    const recommendations = buildRecommendations(memberReports, ctx, registry);
    const riskAlerts: string[] = [];
    const unavailableItems: string[] = [];

    for (const r of memberReports) {
      for (const b of r.blockersOrLimitations) {
        if (b.startsWith("CRITICAL:") || b.startsWith("KILL SWITCH")) riskAlerts.push(`[${r.code}] ${b}`);
      }
      for (const u of r.unavailableData) {
        unavailableItems.push(`[${r.code}] ${u}`);
      }
    }

    const healthy = memberReports.filter((r) => r.status === "HEALTHY" || r.status === "SIMULATED").length;
    const degraded = memberReports.filter((r) => r.status === "DEGRADED").length;
    const offline = memberReports.filter((r) => r.status === "OFFLINE").length;
    const inPf = registry.indiaPaper.getSnapshot("india-paper");
    const reconText = inPf?.reconciliation
      ? `${inPf.reconciliation.reconciled ? "RECONCILED" : "MISMATCH"} (diff ${formatInr(inPf.reconciliation.discrepancyInr)})`
      : "UNAVAILABLE";

    const briefingSummary = [
      `Boardroom convened at ${ctx.istClock} with ${invited.length}/8 engine report adapters (${healthy} nominal, ${degraded} degraded, ${offline} offline).`,
      `Market sessions: NSE=${ctx.nseSession}, BSE=${ctx.bseSession}. Ops=${ctx.opsStatus}, DB=${ctx.databaseStatus}, Audit chain=${ctx.auditChainValid ? "INTACT" : "BROKEN"}.`,
      `INR paper equity: ${inPf ? formatInr(inPf.equityInr) : "UNAVAILABLE"} (${reconText}). PAPER_TRADING_ONLY=true enforced.`,
      riskAlerts.length > 0
        ? `Active critical alerts (${riskAlerts.length}): ${riskAlerts.join(" | ")}`
        : "Zero active critical risk/kill-switch alerts.",
      "Note: All engine statements are deterministic reports generated from live backend APIs and metrics (no fabricated LLM reasoning).",
    ].join(" ");

    const meetingId = `MTG-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${crypto
      .randomBytes(3)
      .toString("hex")
      .toUpperCase()}`;

    const discussion: BoardroomMessage[] = [
      {
        id: makeId("msg"),
        timestamp: Date.now(),
        senderType: "SYSTEM",
        senderId: "BOARDROOM",
        senderLabel: "OMNIVERSE BOARDROOM BRIEFING",
        content: briefingSummary,
        evidence: [
          { source: "OPS", key: "ops_status", value: ctx.opsStatus, timestamp: Date.now(), provenance: "VERIFIED" },
          { source: "E6", key: "audit_chain", value: ctx.auditChainValid ? "INTACT" : "BROKEN", timestamp: Date.now(), provenance: "VERIFIED" },
          { source: "E7", key: "paper_lock", value: "PAPER_TRADING_ONLY=true", timestamp: Date.now(), provenance: "VERIFIED" },
        ],
        unavailableDisclosures: unavailableItems.slice(0, 6),
      },
    ];

    const meeting: BoardroomMeeting = {
      id: meetingId,
      title: redactSecrets(options?.title?.trim() || "On-Demand Operational & Readiness Boardroom"),
      agenda:
        Array.isArray(options?.agenda) && options!.agenda.length > 0
          ? options!.agenda.map((a) => redactSecrets(String(a).trim())).filter(Boolean).slice(0, 10)
          : [...DEFAULT_AGENDA],
      status: "ACTIVE",
      initiatedBy: redactSecrets(options?.initiatedBy?.trim() || "Administrator"),
      startedAt: Date.now(),
      endedAt: null,
      paperTradingOnly: true,
      liveExecutionAllowed: false,
      participants: invited,
      memberReports,
      briefingSummary,
      discussion,
      recommendations,
      decisions: [],
      finalMinutes: null,
      riskAlerts,
      unavailableItems,
    };

    this.meetings.unshift(meeting);
    if (this.meetings.length > 50) this.meetings.length = 50;
    this.persist();
    return meeting;
  }

  private selectRelevantEngines(question: string, explicitTargets?: EngineId[]): EngineId[] {
    if (Array.isArray(explicitTargets) && explicitTargets.length > 0) {
      const valid = explicitTargets.filter((e) => ALL_BOARDROOM_ENGINES.includes(e));
      if (valid.length > 0) return valid;
    }
    const q = question.toLowerCase();
    if (/every engine|all engine|currently doing|progress report|status report|development progress/.test(q)) {
      return [...ALL_BOARDROOM_ENGINES];
    }
    const hits = new Set<EngineId>();
    if (/indian|india|nse|bse|delay|quote|feed|broker|zerodha|upstox|dhan|market data|fx|usd\/inr|watchlist/.test(q)) {
      hits.add("OMNI_DATA");
    }
    if (/news|research note|intelligence|summary/.test(q)) hits.add("OMNI_INTELLIGENCE");
    if (/strategy|indicator|automation|quant|rsi|ema|macd|sma|bollinger|atr/.test(q)) hits.add("OMNI_QUANT");
    if (/predict|forecast|model|confidence|cone/.test(q)) hits.add("OMNI_PREDICT");
    if (/backtest|walk-forward|out-of-sample|drawdown|historical/.test(q)) hits.add("OMNI_BACKTEST");
    if (/security|vulnerab|risk|guard|kill switch|audit|launch|prevent|block|auth|multi-client/.test(q)) {
      hits.add("OMNI_GUARD");
    }
    if (/paper|order|buy|sell|reconcil|portfolio|balance|cash|holding|charge|fill|inr/.test(q)) {
      hits.add("OMNI_EXECUTE");
    }
    if (/complete|today|next task|latency|error|ops|database|backup|health|reliab|launch|prevent/.test(q)) {
      hits.add("OMNI_PERFORMANCE");
    }
    if (hits.size === 0) return [...ALL_BOARDROOM_ENGINES];
    return Array.from(hits);
  }

  askQuestion(
    meetingId: string,
    question: string,
    registry: OmniverseRegistry,
    ctx: BoardroomContextSnapshot,
    targetEngines?: EngineId[],
  ): { ok: boolean; meeting?: BoardroomMeeting; error?: string } {
    const meeting = this.getMeeting(meetingId);
    if (!meeting) return { ok: false, error: `Meeting not found: ${meetingId}` };
    if (meeting.status !== "ACTIVE") {
      return { ok: false, error: "This meeting has already ended. Start a new meeting to ask questions." };
    }
    const cleanQ = redactSecrets(question.trim());
    if (!cleanQ) return { ok: false, error: "Question cannot be empty." };

    const adminMsg: BoardroomMessage = {
      id: makeId("msg"),
      timestamp: Date.now(),
      senderType: "ADMIN",
      senderId: "ADMIN",
      senderLabel: meeting.initiatedBy,
      content: cleanQ,
    };
    meeting.discussion.push(adminMsg);

    const targets = this.selectRelevantEngines(cleanQ, targetEngines).filter((t) =>
      meeting.participants.includes(t),
    );
    const activeTargets = targets.length > 0 ? targets : meeting.participants;

    // Refresh member reports from real live state for accurate answers
    const freshReports = activeTargets.map((id) => buildEngineBoardReport(id, registry, ctx));
    for (const fr of freshReports) {
      const idx = meeting.memberReports.findIndex((m) => m.engineId === fr.engineId);
      if (idx >= 0) meeting.memberReports[idx] = fr;
    }

    const qLower = cleanQ.toLowerCase();
    const synthesisEvidence: BoardroomEvidence[] = [];
    const synthesisUnavailable: string[] = [];

    for (const r of freshReports) {
      let body = `${r.summary} Currently: ${r.doingNow}`;
      if (/delay|indian market data/.test(qLower) && r.engineId === "OMNI_DATA") {
        body = `${r.summary} Reason Indian market data is delayed: no authorized broker API (Zerodha Kite / Upstox / DhanHQ) is connected, so E1 uses the read-only Yahoo Finance Public Chart Feed (delayed, not exchange real-time). Never labeled LIVE.`;
      } else if (/reconcil/.test(qLower) && r.engineId === "OMNI_EXECUTE") {
        const pf = registry.indiaPaper.getSnapshot("india-paper");
        body = pf?.reconciliation
          ? `Indian paper reconciliation (${pf.portfolioId}): Initial ${formatInr(pf.reconciliation.initialCashInr)}, Realized P&L ${formatInr(pf.reconciliation.realizedPnlInr)}, Unrealized ${formatInr(pf.reconciliation.unrealizedPnlInr)}, Buy charges ${formatInr(pf.reconciliation.cumulativeBuyChargesInr)}, Expected Equity ${formatInr(pf.reconciliation.expectedEquityInr)}, Actual Equity ${formatInr(pf.reconciliation.actualEquityInr)}, Discrepancy ${formatInr(pf.reconciliation.discrepancyInr)} (${pf.reconciliation.reconciled ? "RECONCILED" : "MISMATCH"}).`
          : "Indian paper portfolio reconciliation snapshot is UNAVAILABLE.";
      } else if (/vulnerab|security|risk-control|prevent.*launch/.test(qLower) && r.engineId === "OMNI_GUARD") {
        body = `${r.summary} Remaining security/launch items: (1) Single-tenant ADMIN_PASSWORD model (multi-client RBAC isolation not implemented — multi-client release BLOCKED); (2) Broker OAuth tokens require BROKER_VAULT_SECRET + live HTTPS termination in production; (3) No real-money order routing exists (PAPER_TRADING_ONLY=true enforced).`;
      } else if (/complete|today|progress/.test(qLower)) {
        body = r.completedFacts.length > 0
          ? r.completedFacts.join(" ")
          : `${r.summary} No additional persisted completion events recorded in this session.`;
      } else if (r.blockersOrLimitations.length > 0 && /fail|issue|block|wrong|problem|next/.test(qLower)) {
        body = `${r.summary} Issues/Limitations: ${r.blockersOrLimitations.join(" ")}`;
      }

      if (r.unavailableData.length > 0) synthesisUnavailable.push(...r.unavailableData.map((u) => `[${r.code}] ${u}`));
      synthesisEvidence.push(...r.evidence.slice(0, 3));

      meeting.discussion.push({
        id: makeId("msg"),
        timestamp: Date.now(),
        senderType: "ENGINE",
        senderId: r.engineId,
        senderLabel: `${r.code} · ${r.name}`,
        reportMode: "DETERMINISTIC_BACKEND_ADAPTER",
        content: body,
        evidence: r.evidence,
        unavailableDisclosures: r.unavailableData.length > 0 ? r.unavailableData : undefined,
      });
    }

    // Cross-engine synthesis
    const openTasks = this.tasks.filter((t) => t.status === "PENDING" || t.status === "IN_PROGRESS" || t.status === "BLOCKED");
    const recs = buildRecommendations(meeting.memberReports, ctx, registry);
    meeting.recommendations = recs;

    let synthText = `Cross-engine synthesis (${freshReports.length} participant report(s)): `;
    if (/next|launch|prevent|progress/.test(qLower)) {
      synthText += `Top recommendations (${recs.length}): ${recs.map((r) => r.title).join("; ") || "None"}. Tracked open tasks: ${openTasks.length}. `;
    } else if (/paper trading.*working|reconcil/.test(qLower)) {
      const pf = registry.indiaPaper.getSnapshot("india-paper");
      synthText += `PAPER_TRADING_ONLY=true enforced; Indian ledger reconciled=${pf?.reconciliation?.reconciled ?? "UNAVAILABLE"}; audit chain=${ctx.auditChainValid ? "INTACT" : "BROKEN"}. `;
    } else {
      synthText += `Ops=${ctx.opsStatus}, DB=${ctx.databaseStatus}, NSE=${ctx.nseSession}, BSE=${ctx.bseSession}. `;
    }
    synthText +=
      "All responses are grounded in real backend APIs/metrics. Recommendations are informational and require explicit administrator approval before action; none can bypass OMNI GUARD or enable live trading.";

    meeting.discussion.push({
      id: makeId("msg"),
      timestamp: Date.now(),
      senderType: "SYNTHESIS",
      senderId: "BOARDROOM_SYNTHESIS",
      senderLabel: "CROSS-ENGINE SYNTHESIS",
      reportMode: "DETERMINISTIC_BACKEND_ADAPTER",
      content: synthText,
      evidence: synthesisEvidence.slice(0, 8),
      unavailableDisclosures: synthesisUnavailable.length > 0 ? Array.from(new Set(synthesisUnavailable)).slice(0, 6) : undefined,
    });

    if (meeting.discussion.length > 160) {
      meeting.discussion = [meeting.discussion[0], ...meeting.discussion.slice(-159)];
    }

    this.persist();
    return { ok: true, meeting };
  }

  /**
   * Real asynchronous Boardroom meeting orchestration: independently invokes every invited agent
   * with explicit tool permissions, per-agent timeouts, failure capture, persistent run history,
   * and optional live LLM synthesis when an AI key is configured in API Management Centre.
   */
  async startMeetingOrchestrated(
    registry: OmniverseRegistry,
    ctx: BoardroomContextSnapshot,
    options?: {
      title?: string;
      agenda?: string[];
      participants?: EngineId[];
      initiatedBy?: string;
      timeoutMs?: number;
      customExecutor?: CustomAgentExecutionHook;
      aiFetchFn?: OrchestratorFetchFn;
    },
  ): Promise<BoardroomMeeting> {
    const participants =
      Array.isArray(options?.participants) && options!.participants.length > 0
        ? options!.participants.filter((p) => ALL_BOARDROOM_ENGINES.includes(p))
        : [...ALL_BOARDROOM_ENGINES];
    const invited = participants.length > 0 ? participants : [...ALL_BOARDROOM_ENGINES];
    const meetingId = `MTG-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${crypto
      .randomBytes(3)
      .toString("hex")
      .toUpperCase()}`;
    const title = redactSecrets(options?.title?.trim() || "On-Demand Operational & Readiness Boardroom");

    const { summary: orchestration, aiSynthesisText } = await orchestrateBoardroomAgents({
      participants: invited,
      registry,
      ctx,
      prompt: title,
      meetingId,
      timeoutMs: options?.timeoutMs,
      customExecutor: options?.customExecutor,
      aiFetchFn: options?.aiFetchFn,
    });

    this.recordAgentRuns(orchestration.agentRuns);

    // Only agents that genuinely COMPLETED contribute reports — never fabricate attendance for failed/timed-out agents
    const memberReports: BoardroomMemberReport[] = orchestration.agentRuns
      .filter((r): r is BoardroomAgentTaskRun & { report: BoardroomMemberReport } => r.status === "COMPLETED" && Boolean(r.report))
      .map((r) => r.report);

    const recommendations = buildRecommendations(memberReports, ctx, registry);
    const riskAlerts: string[] = [];
    const unavailableItems: string[] = [];

    for (const run of orchestration.agentRuns) {
      if (run.status !== "COMPLETED") {
        const reason = `${run.code} ${run.name} ${run.status}: ${run.error || "Did not respond within timeout."}`;
        riskAlerts.push(`[ORCHESTRATOR] ${reason}`);
        unavailableItems.push(reason);
      }
    }

    for (const r of memberReports) {
      for (const b of r.blockersOrLimitations) {
        if (b.startsWith("CRITICAL:") || b.startsWith("KILL SWITCH")) riskAlerts.push(`[${r.code}] ${b}`);
      }
      for (const u of r.unavailableData) {
        unavailableItems.push(`[${r.code}] ${u}`);
      }
    }

    const inPf = registry.indiaPaper.getSnapshot("india-paper");
    const reconText = inPf?.reconciliation
      ? `${inPf.reconciliation.reconciled ? "RECONCILED" : "MISMATCH"} (diff ${formatInr(inPf.reconciliation.discrepancyInr)})`
      : "UNAVAILABLE";

    const briefingSummary = [
      `Boardroom orchestrated at ${ctx.istClock}: ${orchestration.completedCount}/${orchestration.totalInvited} agents COMPLETED`,
      `(${orchestration.timedOutCount} timed out, ${orchestration.failedCount} failed, ${orchestration.totalDurationMs} ms total).`,
      `Market sessions: NSE=${ctx.nseSession}, BSE=${ctx.bseSession}. Ops=${ctx.opsStatus}, DB=${ctx.databaseStatus}, Audit chain=${ctx.auditChainValid ? "INTACT" : "BROKEN"}.`,
      `INR paper equity: ${inPf ? formatInr(inPf.equityInr) : "UNAVAILABLE"} (${reconText}). PAPER_TRADING_ONLY=true enforced.`,
      `Synthesis mode: ${orchestration.aiSynthesis.mode}${orchestration.aiSynthesis.provider ? ` (${orchestration.aiSynthesis.provider})` : ""}.`,
    ].join(" ");

    const discussion: BoardroomMessage[] = [
      {
        id: makeId("msg"),
        timestamp: Date.now(),
        senderType: "SYSTEM",
        senderId: "BOARDROOM_ORCHESTRATOR",
        senderLabel: "OMNIVERSE BOARDROOM ORCHESTRATOR",
        content: briefingSummary,
        evidence: [
          {
            source: "ORCHESTRATOR",
            key: "attendance_verified",
            value: `${orchestration.completedCount}/${orchestration.totalInvited} completed`,
            timestamp: Date.now(),
            provenance: "VERIFIED",
          },
          { source: "OPS", key: "ops_status", value: ctx.opsStatus, timestamp: Date.now(), provenance: "VERIFIED" },
          { source: "E7", key: "paper_lock", value: "PAPER_TRADING_ONLY=true", timestamp: Date.now(), provenance: "VERIFIED" },
        ],
        unavailableDisclosures: unavailableItems.slice(0, 8),
      },
    ];

    if (aiSynthesisText) {
      discussion.push({
        id: makeId("msg"),
        timestamp: Date.now(),
        senderType: "SYNTHESIS",
        senderId: `AI_${orchestration.aiSynthesis.provider}`,
        senderLabel: `AI EXECUTIVE SYNTHESIS (${orchestration.aiSynthesis.provider})`,
        content: aiSynthesisText,
      });
    }

    const meeting: BoardroomMeeting = {
      id: meetingId,
      title,
      agenda:
        Array.isArray(options?.agenda) && options!.agenda.length > 0
          ? options!.agenda.map((a) => redactSecrets(String(a).trim())).filter(Boolean).slice(0, 10)
          : [...DEFAULT_AGENDA],
      status: "ACTIVE",
      initiatedBy: redactSecrets(options?.initiatedBy?.trim() || "Administrator"),
      startedAt: orchestration.startedAt,
      endedAt: null,
      paperTradingOnly: true,
      liveExecutionAllowed: false,
      participants: invited,
      memberReports,
      briefingSummary,
      discussion,
      recommendations,
      decisions: [],
      finalMinutes: null,
      riskAlerts,
      unavailableItems,
      orchestration,
    };

    this.meetings.unshift(meeting);
    if (this.meetings.length > 50) this.meetings.length = 50;
    meeting.minutesMarkdown = this.buildMinutesMarkdown(meeting);
    this.persist();
    return meeting;
  }

  /**
   * Asynchronous question routing through the real Boardroom agent orchestrator.
   */
  async askQuestionOrchestrated(
    meetingId: string,
    question: string,
    registry: OmniverseRegistry,
    ctx: BoardroomContextSnapshot,
    options?: {
      targetEngines?: EngineId[];
      timeoutMs?: number;
      customExecutor?: CustomAgentExecutionHook;
      aiFetchFn?: OrchestratorFetchFn;
    },
  ): Promise<{ ok: boolean; meeting?: BoardroomMeeting; orchestration?: BoardroomMeeting["orchestration"]; error?: string }> {
    const meeting = this.getMeeting(meetingId);
    if (!meeting) return { ok: false, error: `Meeting not found: ${meetingId}` };
    if (meeting.status !== "ACTIVE") {
      return { ok: false, error: "This meeting has already ended. Start a new meeting to ask questions." };
    }
    const cleanQ = redactSecrets(question.trim());
    if (!cleanQ) return { ok: false, error: "Question cannot be empty." };

    meeting.discussion.push({
      id: makeId("msg"),
      timestamp: Date.now(),
      senderType: "ADMIN",
      senderId: "ADMIN",
      senderLabel: meeting.initiatedBy,
      content: cleanQ,
    });

    const targets = this.selectRelevantEngines(cleanQ, options?.targetEngines).filter((t) =>
      meeting.participants.includes(t),
    );
    const activeTargets = targets.length > 0 ? targets : meeting.participants;

    const { summary: orchestration, aiSynthesisText } = await orchestrateBoardroomAgents({
      participants: activeTargets,
      registry,
      ctx,
      prompt: cleanQ,
      meetingId,
      timeoutMs: options?.timeoutMs,
      customExecutor: options?.customExecutor,
      aiFetchFn: options?.aiFetchFn,
    });

    this.recordAgentRuns(orchestration.agentRuns);
    meeting.orchestration = orchestration;

    const synthesisEvidence: BoardroomEvidence[] = [];
    const synthesisUnavailable: string[] = [];

    for (const run of orchestration.agentRuns) {
      if (run.status === "COMPLETED" && run.report) {
        const idx = meeting.memberReports.findIndex((m) => m.engineId === run.engineId);
        if (idx >= 0) meeting.memberReports[idx] = run.report;
        else meeting.memberReports.push(run.report);

        synthesisEvidence.push(...run.report.evidence.slice(0, 3));
        if (run.report.unavailableData.length > 0) {
          synthesisUnavailable.push(...run.report.unavailableData.map((u) => `[${run.code}] ${u}`));
        }
        meeting.discussion.push({
          id: makeId("msg"),
          timestamp: Date.now(),
          senderType: "ENGINE",
          senderId: run.engineId,
          senderLabel: `${run.code} · ${run.name} (${run.durationMs}ms)`,
          reportMode: "DETERMINISTIC_BACKEND_ADAPTER",
          content: run.outputSummary || run.report.summary,
          evidence: run.report.evidence,
          unavailableDisclosures: run.report.unavailableData.length > 0 ? run.report.unavailableData : undefined,
        });
      } else {
        const failMsg = `${run.code} ${run.name} did NOT complete (${run.status}): ${run.error || "Execution error."}`;
        synthesisUnavailable.push(failMsg);
        meeting.discussion.push({
          id: makeId("msg"),
          timestamp: Date.now(),
          senderType: "SYSTEM",
          senderId: run.engineId,
          senderLabel: `${run.code} · ${run.name} [${run.status}]`,
          content: failMsg,
        });
      }
    }

    const recs = buildRecommendations(meeting.memberReports, ctx, registry);
    meeting.recommendations = recs;

    const deterministicSummary =
      `Orchestration completed: ${orchestration.completedCount}/${orchestration.totalInvited} agents responded ` +
      `(${orchestration.timedOutCount} timed out, ${orchestration.failedCount} failed in ${orchestration.totalDurationMs}ms). ` +
      `Ops=${ctx.opsStatus}, DB=${ctx.databaseStatus}, NSE=${ctx.nseSession}. ` +
      `${orchestration.aiSynthesis.reason}`;

    meeting.discussion.push({
      id: makeId("msg"),
      timestamp: Date.now(),
      senderType: "SYNTHESIS",
      senderId: aiSynthesisText ? `AI_${orchestration.aiSynthesis.provider}` : "BOARDROOM_SYNTHESIS",
      senderLabel: aiSynthesisText
        ? `CROSS-ENGINE SYNTHESIS (${orchestration.aiSynthesis.provider})`
        : "CROSS-ENGINE SYNTHESIS (DETERMINISTIC)",
      reportMode: "DETERMINISTIC_BACKEND_ADAPTER",
      content: aiSynthesisText ? `${aiSynthesisText}\n\n[${orchestration.aiSynthesis.reason}]` : deterministicSummary,
      evidence: synthesisEvidence.slice(0, 8),
      unavailableDisclosures:
        synthesisUnavailable.length > 0 ? Array.from(new Set(synthesisUnavailable)).slice(0, 8) : undefined,
    });

    if (meeting.discussion.length > 160) {
      meeting.discussion = [meeting.discussion[0], ...meeting.discussion.slice(-159)];
    }

    meeting.minutesMarkdown = this.buildMinutesMarkdown(meeting);
    this.persist();
    return { ok: true, meeting, orchestration };
  }

  proposeTask(input: {
    meetingId?: string | null;
    title: string;
    description?: string;
    sourceEngines?: EngineId[];
    priority?: BoardroomTaskPriority;
    actor?: string;
    evidence?: BoardroomEvidence[];
  }): BoardroomTask {
    const now = Date.now();
    const task: BoardroomTask = {
      id: makeId("tsk"),
      meetingId: input.meetingId ?? null,
      title: redactSecrets(input.title.trim()),
      description: redactSecrets((input.description ?? "").trim()),
      sourceEngines:
        Array.isArray(input.sourceEngines) && input.sourceEngines.length > 0
          ? input.sourceEngines.filter((e) => ALL_BOARDROOM_ENGINES.includes(e))
          : ["OMNI_PERFORMANCE"],
      priority: input.priority ?? "MEDIUM",
      approvalState: "PROPOSED",
      status: "PENDING",
      notes: [],
      evidence: input.evidence ?? [],
      autoExecutable: false,
      createdAt: now,
      updatedAt: now,
      history: [
        {
          timestamp: now,
          actor: redactSecrets(input.actor || "Administrator"),
          action: "PROPOSED",
          note: "Requires explicit administrator approval before implementation.",
        },
      ],
    };
    this.tasks.unshift(task);
    if (this.tasks.length > 150) this.tasks.length = 150;
    this.persist();
    return task;
  }

  decideTask(
    taskId: string,
    decision: "APPROVE" | "REJECT",
    actor = "Administrator",
    note?: string,
  ): { ok: boolean; task?: BoardroomTask; error?: string } {
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task) return { ok: false, error: `Task not found: ${taskId}` };
    const now = Date.now();
    const cleanNote = note ? redactSecrets(note.trim()) : undefined;
    if (decision === "APPROVE") {
      task.approvalState = "APPROVED";
      if (task.status === "REJECTED") task.status = "PENDING";
    } else {
      task.approvalState = "REJECTED";
      task.status = "REJECTED";
    }
    task.updatedAt = now;
    if (cleanNote) task.notes.push(cleanNote);
    task.history.push({
      timestamp: now,
      actor: redactSecrets(actor),
      action: decision === "APPROVE" ? "APPROVED_BY_ADMIN" : "REJECTED_BY_ADMIN",
      note:
        cleanNote ||
        (decision === "APPROVE"
          ? "Approved for tracked execution (no auto code/trade/deployment execution)."
          : "Rejected by administrator; will not be executed."),
    });

    if (task.meetingId) {
      const mtg = this.getMeeting(task.meetingId);
      if (mtg) {
        mtg.decisions.push({
          id: makeId("dec"),
          timestamp: now,
          actor: redactSecrets(actor),
          decision: decision === "APPROVE" ? "APPROVED" : "REJECTED",
          taskId: task.id,
          summary: `${decision === "APPROVE" ? "Approved" : "Rejected"} task "${task.title}" (no auto-execution).`,
        });
      }
    }
    this.persist();
    return { ok: true, task };
  }

  updateTask(
    taskId: string,
    patch: { status?: BoardroomTaskStatus; priority?: BoardroomTaskPriority; note?: string },
    actor = "Administrator",
  ): { ok: boolean; task?: BoardroomTask; error?: string } {
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task) return { ok: false, error: `Task not found: ${taskId}` };
    const now = Date.now();
    const changes: string[] = [];
    if (patch.status && ["PENDING", "IN_PROGRESS", "COMPLETED", "BLOCKED", "REJECTED"].includes(patch.status)) {
      if (task.approvalState === "REJECTED" && patch.status === "IN_PROGRESS") {
        return { ok: false, error: "Rejected tasks cannot be moved to IN_PROGRESS without explicit approval." };
      }
      if (task.status !== patch.status) {
        changes.push(`status ${task.status} -> ${patch.status}`);
        task.status = patch.status;
      }
    }
    if (patch.priority && ["LOW", "MEDIUM", "HIGH", "CRITICAL"].includes(patch.priority)) {
      if (task.priority !== patch.priority) {
        changes.push(`priority ${task.priority} -> ${patch.priority}`);
        task.priority = patch.priority;
      }
    }
    const cleanNote = patch.note ? redactSecrets(patch.note.trim()) : undefined;
    if (cleanNote) {
      task.notes.push(cleanNote);
      changes.push("note added");
    }
    task.updatedAt = now;
    task.history.push({
      timestamp: now,
      actor: redactSecrets(actor),
      action: changes.length > 0 ? `UPDATED (${changes.join(", ")})` : "UPDATED",
      note: cleanNote,
    });
    this.persist();
    return { ok: true, task };
  }

  endMeeting(meetingId: string, closingNote?: string): { ok: boolean; meeting?: BoardroomMeeting; error?: string } {
    const meeting = this.getMeeting(meetingId);
    if (!meeting) return { ok: false, error: `Meeting not found: ${meetingId}` };
    if (meeting.status === "ENDED") return { ok: true, meeting };
    meeting.status = "ENDED";
    meeting.endedAt = Date.now();
    if (closingNote?.trim()) {
      meeting.discussion.push({
        id: makeId("msg"),
        timestamp: Date.now(),
        senderType: "ADMIN",
        senderId: "ADMIN",
        senderLabel: meeting.initiatedBy,
        content: `Closing note: ${redactSecrets(closingNote.trim())}`,
      });
    }
    meeting.finalMinutes = this.buildMinutesMarkdown(meeting);
    this.persist();
    return { ok: true, meeting };
  }

  buildMinutesMarkdown(meeting: BoardroomMeeting): string {
    const lines: string[] = [
      `# OMNIVERSE BOARDROOM MINUTES — ${meeting.id}`,
      "",
      `- **Title:** ${meeting.title}`,
      `- **Status:** ${meeting.status}`,
      `- **Initiated By:** ${meeting.initiatedBy}`,
      `- **Started:** ${new Date(meeting.startedAt).toISOString()}`,
      `- **Ended:** ${meeting.endedAt ? new Date(meeting.endedAt).toISOString() : "ACTIVE"}`,
      `- **Safety Lock:** PAPER_TRADING_ONLY=true | liveExecutionAllowed=false`,
      "",
      "## Briefing Summary",
      meeting.briefingSummary,
      "",
      "## Agenda",
      ...meeting.agenda.map((a, i) => `${i + 1}. ${a}`),
      "",
      "## Eight-Engine Participant Reports (Deterministic Backend Adapters)",
      ...meeting.memberReports.map(
        (r) =>
          `- **${r.code} ${r.name}** [${r.status}] (${r.invocationCount} calls, ${r.errorCount} errs, ${r.latencyAvgMs.toFixed(2)} ms): ${r.summary}`,
      ),
      "",
      "## Risk Alerts",
      ...(meeting.riskAlerts.length > 0 ? meeting.riskAlerts.map((a) => `- ${a}`) : ["- None active."]),
      "",
      "## Unavailable Data Disclosures",
      ...(meeting.unavailableItems.length > 0 ? meeting.unavailableItems.map((u) => `- ${u}`) : ["- None reported."]),
      "",
      "## Decisions Recorded",
      ...(meeting.decisions.length > 0
        ? meeting.decisions.map((d) => `- [${new Date(d.timestamp).toISOString()}] **${d.decision}**: ${d.summary}`)
        : ["- No formal task decisions recorded."]),
      "",
      "## Recommendations (Require Explicit Admin Approval; Never Auto-Executed)",
      ...(meeting.recommendations.length > 0
        ? meeting.recommendations.map((r) => `- **[${r.priority}] ${r.title}** — ${r.rationale} (${r.safetyNote})`)
        : ["- None."]),
      "",
      "## Discussion Transcript",
      ...meeting.discussion.map(
        (m) => `- **[${new Date(m.timestamp).toISOString()}] ${m.senderLabel}:** ${m.content}`,
      ),
      "",
      "---",
      "_Generated from live OMNIVERSE backend state. No secrets, passwords, or access tokens are stored in minutes._",
    ];
    return redactSecrets(lines.join("\n"));
  }

  exportMeeting(meetingId: string, format: "json" | "markdown" = "markdown") {
    const meeting = this.getMeeting(meetingId);
    if (!meeting) return null;
    if (format === "json") {
      return {
        filename: `${meeting.id}-minutes.json`,
        contentType: "application/json; charset=utf-8",
        body: redactSecrets(JSON.stringify(meeting, null, 2)),
      };
    }
    return {
      filename: `${meeting.id}-minutes.md`,
      contentType: "text/markdown; charset=utf-8",
      body: meeting.finalMinutes ?? this.buildMinutesMarkdown(meeting),
    };
  }

  createSchedule(input: { cadence: BoardroomScheduleCadence; name?: string; enabled?: boolean }): BoardroomSchedule {
    const meta = CADENCE_META[input.cadence] ?? CADENCE_META.DAILY_SYSTEM_HEALTH;
    const sched: BoardroomSchedule = {
      id: makeId("sch"),
      name: redactSecrets(input.name?.trim() || meta.label),
      cadence: input.cadence,
      cronHint: meta.cronHint,
      enabled: Boolean(input.enabled ?? false),
      participants: [...meta.participants],
      lastRunAt: null,
      lastStatus: "OPTIONAL_SCHEDULE_NOT_RUN",
      runtimeNote:
        "Optional schedule only. Runs only when the server is online and never triggers trades, broker calls, or code deployments.",
      autoExecuteTradesOrCode: false,
      createdAt: Date.now(),
    };
    this.schedules.unshift(sched);
    if (this.schedules.length > 30) this.schedules.length = 30;
    this.persist();
    return sched;
  }

  toggleSchedule(scheduleId: string, enabled: boolean): { ok: boolean; schedule?: BoardroomSchedule; error?: string } {
    const sched = this.schedules.find((s) => s.id === scheduleId);
    if (!sched) return { ok: false, error: `Schedule not found: ${scheduleId}` };
    sched.enabled = Boolean(enabled);
    sched.lastStatus = sched.enabled ? "ARMED_ADVISORY_ONLY" : "DISABLED";
    this.persist();
    return { ok: true, schedule: sched };
  }

  deleteSchedule(scheduleId: string): boolean {
    const before = this.schedules.length;
    this.schedules = this.schedules.filter((s) => s.id !== scheduleId);
    if (this.schedules.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }
}
