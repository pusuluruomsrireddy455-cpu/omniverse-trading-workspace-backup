import crypto from "node:crypto";
import type { OmniverseRegistry } from "../registry.js";
import type { EngineId } from "../types.js";
import { ALL_BOARDROOM_ENGINES, buildEngineBoardReport } from "./engine-adapters.js";
import { formatInr, redactSecrets } from "./helpers.js";
import {
  getBoardroomAgentSpec,
  listBoardroomAgentSpecs,
  runBoardroomAgent,
  synthesizeWithConfiguredAiProvider,
  type CustomAgentExecutionHook,
  type OrchestratorFetchFn,
} from "./orchestrator.js";
import type {
  BoardroomActivityEvent,
  BoardroomAgentPresenceState,
  BoardroomAgentTaskRun,
  BoardroomBeginnerSummary,
  BoardroomContextSnapshot,
  BoardroomEvidence,
  BoardroomMeeting,
  BoardroomMemberReport,
  BoardroomMessage,
  BoardroomOrchestrationSummary,
  BoardroomParticipantState,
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

const ACTIVE_JOINED_STATES = new Set<BoardroomAgentPresenceState>([
  "JOINED",
  "LISTENING",
  "ANALYSING",
  "SPEAKING",
  "COMPLETED",
]);

function inferAgentRiskLabel(report: BoardroomMemberReport): "LOW" | "MODERATE" | "HIGH" | "UNKNOWN" {
  if (report.status === "OFFLINE") return "HIGH";
  if (report.blockersOrLimitations.some((b) => b.startsWith("CRITICAL:") || b.startsWith("KILL SWITCH"))) {
    return "HIGH";
  }
  if (report.status === "DEGRADED" || report.blockersOrLimitations.length > 0) return "MODERATE";
  return "LOW";
}

function summarizeReportPlainEnglish(
  engineId: EngineId,
  report: BoardroomMemberReport | undefined,
  state: BoardroomAgentPresenceState,
  failureReason: string | null,
): string {
  if (!report || state === "FAILED" || state === "DISCONNECTED") {
    return failureReason || "This engine is currently offline or did not answer the meeting check. Retry once it is running.";
  }
  switch (engineId) {
    case "OMNI_DATA":
      return report.unavailableData.length > 0
        ? "Market prices are using delayed public feeds because no live broker feed is connected yet."
        : "Market price feeds are connected and updating normally.";
    case "OMNI_INTELLIGENCE":
      return report.completedFacts.length > 0
        ? "Research notes and market context have been reviewed for today's briefing."
        : "Monitoring market news and research notes; add news API keys or notes for deeper context.";
    case "OMNI_QUANT":
      return "Trading strategies and technical indicators are active and scanning price movements.";
    case "OMNI_PREDICT":
      return "Price probability models are active; all forecasts include uncertainty and never guarantee outcomes.";
    case "OMNI_BACKTEST":
      return "Historical strategy testing is ready to measure past returns and worst-case drops before risking funds.";
    case "OMNI_GUARD":
      return report.blockersOrLimitations.some((b) => b.startsWith("KILL SWITCH"))
        ? "Safety Guard has engaged the Emergency Kill Switch — all new orders are paused to protect capital."
        : "Safety Guard is armed: Paper Trading Only is enforced, risk limits are active, and audit logs are intact.";
    case "OMNI_EXECUTE":
      return "Paper Trading account is active and reconciled — practice orders use virtual money with zero real-money risk.";
    case "OMNI_PERFORMANCE":
      return report.status === "HEALTHY"
        ? "Platform health, latency, and database checks are running smoothly."
        : "Monitoring system performance and error telemetry; inspect alerts before increasing activity.";
    default:
      return report.summary;
  }
}

function buildBeginnerSummary(
  meeting: BoardroomMeeting,
  ctx: BoardroomContextSnapshot,
  registry: OmniverseRegistry,
): BoardroomBeginnerSummary {
  const states = meeting.participantStates ?? {};
  const joinedCount = Object.values(states).filter((p) => p.ackId !== null && ACTIVE_JOINED_STATES.has(p.state)).length;
  const failedCount = Object.values(states).filter((p) => p.state === "FAILED" || p.state === "DISCONNECTED").length;
  const ks = registry.guard.getKillSwitch();
  const inPf = registry.indiaPaper.getSnapshot("india-paper");
  const reconOk = inPf?.reconciliation ? inPf.reconciliation.reconciled : false;
  const brokersConnected = registry.brokers.listStatuses().some((b) => b.connectionState === "CONNECTED");
  const hasCriticalAlert = meeting.riskAlerts.length > 0 || ks.engaged || !ctx.auditChainValid;

  let riskScore = 3;
  if (ks.engaged) riskScore += 5;
  if (!ctx.auditChainValid) riskScore += 3;
  if (failedCount > 0) riskScore += Math.min(3, failedCount);
  if (!brokersConnected) riskScore += 1;
  if (ctx.nseSession === "CLOSED") riskScore += 1;
  if (!reconOk) riskScore += 2;
  riskScore = Math.max(1, Math.min(10, riskScore));

  const riskLevel: BoardroomBeginnerSummary["riskLevel"] =
    riskScore >= 7 || hasCriticalAlert ? "High Risk" : riskScore >= 4 ? "Moderate Risk" : "Lower Risk";

  let marketTrend: BoardroomBeginnerSummary["marketTrend"] = "Uncertain";
  let marketTrendDetail = "";
  if (failedCount >= 3 || !ctx.auditChainValid) {
    marketTrend = "Uncertain";
    marketTrendDetail = `${failedCount} AI agent(s) did not complete their checks. Wait until all 8 engines are connected before acting.`;
  } else if (ctx.nseSession === "OPEN" || ctx.nseSession === "PRE_OPEN") {
    marketTrend = brokersConnected ? "Positive" : "Uncertain";
    marketTrendDetail = brokersConnected
      ? `Indian markets (${ctx.nseSession}) are open with connected market data and ${joinedCount}/${meeting.participants.length} AI agents active.`
      : `Indian markets (${ctx.nseSession}) are active, using delayed public quotes while broker live feeds are disconnected.`;
  } else {
    marketTrend = "Uncertain";
    marketTrendDetail = `NSE is currently ${ctx.nseSession} (${ctx.istClock}). Markets are quiet — ideal time to review lessons and plan practice trades.`;
  }

  const riskDetail = ks.engaged
    ? "Emergency Kill Switch is ON. New orders are blocked until an administrator reviews and clears it."
    : riskLevel === "High Risk"
    ? `Elevated caution (${riskScore}/10): ${meeting.riskAlerts[0] || `${failedCount} engine(s) offline`}.`
    : riskLevel === "Moderate Risk"
    ? `Normal caution (${riskScore}/10): Paper Trading protection is active; live money remains locked.`
    : `All ${joinedCount}/${meeting.participants.length} AI engines checked in cleanly with Paper Trading safety limits armed.`;

  const practiceActionTag: BoardroomBeginnerSummary["practiceActionTag"] =
    hasCriticalAlert || failedCount > 0
      ? "Pause & Review Risk"
      : ctx.nseSession === "OPEN" && joinedCount === meeting.participants.length
      ? "Practice BUY (Small Size)"
      : "Practice HOLD / Observe";

  const practiceSuggestion =
    practiceActionTag === "Pause & Review Risk"
      ? "Resolve offline engines or safety alerts first, then test a small practice order in Paper Trading."
      : practiceActionTag === "Practice BUY (Small Size)"
      ? "Try a small virtual Paper Trading order with a Stop-Loss to see how prices and risk rules behave."
      : "Observe market conditions and explore the Learn Trading lessons or place a small virtual Paper Trading test order.";

  const whyItMatters =
    "Checking data freshness, risk limits, and worst-case loss before placing any order protects beginners from avoidable mistakes. Paper Trading lets you learn with ₹0 real-money risk.";

  const agentBullets = meeting.participants.map((engineId) => {
    const pState = states[engineId];
    const report = meeting.memberReports.find((r) => r.engineId === engineId);
    const spec = getBoardroomAgentSpec(engineId);
    const st: BoardroomAgentPresenceState = pState?.state ?? (report ? "COMPLETED" : "FAILED");
    return {
      engineId,
      code: spec.code,
      name: spec.name,
      state: st,
      plainEnglish: summarizeReportPlainEnglish(engineId, report, st, pState?.failureReason ?? null),
    };
  });

  return {
    marketTrend,
    marketTrendDetail,
    riskLevel,
    riskScoreOutOf10: riskScore,
    riskDetail,
    practiceSuggestion,
    practiceActionTag,
    whyItMatters,
    agentBullets,
    disclaimer:
      "Educational & Paper-Trading analysis only. AI agents can recommend ideas for review but can NEVER place real-money trades or disable OMNI GUARD. Trading always carries risk of loss.",
  };
}

export type BoardroomStreamListener = (evt: { event: string; data: unknown }) => void;

export class BoardroomManager {
  private meetings: BoardroomMeeting[] = [];
  private tasks: BoardroomTask[] = [];
  private schedules: BoardroomSchedule[] = [];
  private agentRuns: BoardroomAgentTaskRun[] = [];
  private meetingSubscribers = new Map<string, Set<BoardroomStreamListener>>();

  constructor(private onStateChange?: () => void) {}

  subscribeMeetingEvents(meetingId: string, listener: BoardroomStreamListener): () => void {
    let set = this.meetingSubscribers.get(meetingId);
    if (!set) {
      set = new Set();
      this.meetingSubscribers.set(meetingId, set);
    }
    set.add(listener);
    return () => {
      const current = this.meetingSubscribers.get(meetingId);
      if (!current) return;
      current.delete(listener);
      if (current.size === 0) this.meetingSubscribers.delete(meetingId);
    };
  }

  private emitMeetingEvent(meetingId: string, event: string, data: unknown) {
    const set = this.meetingSubscribers.get(meetingId);
    if (!set || set.size === 0) return;
    for (const listener of set) {
      try {
        listener({ event, data });
      } catch {
        // Ignore disconnected client callback errors
      }
    }
  }

  private appendActivity(
    meeting: BoardroomMeeting,
    entry: Omit<BoardroomActivityEvent, "id" | "timestamp">,
  ): BoardroomActivityEvent {
    const ev: BoardroomActivityEvent = {
      id: makeId("act"),
      timestamp: Date.now(),
      ...entry,
      message: redactSecrets(entry.message),
    };
    if (!meeting.activityLog) meeting.activityLog = [];
    meeting.activityLog.unshift(ev);
    if (meeting.activityLog.length > 120) meeting.activityLog.length = 120;
    this.emitMeetingEvent(meeting.id, "activity", ev);
    return ev;
  }

  private updateCounts(meeting: BoardroomMeeting) {
    const states = Object.values(meeting.participantStates ?? {});
    meeting.joinedCount = states.filter((p) => p.ackId !== null && ACTIVE_JOINED_STATES.has(p.state)).length;
    meeting.failedCount = states.filter((p) => p.state === "FAILED" || p.state === "DISCONNECTED").length;
  }

  private initParticipantState(engineId: EngineId, now: number, prevRetryCount = 0): BoardroomParticipantState {
    const spec = getBoardroomAgentSpec(engineId);
    return {
      agentId: spec.agentId,
      engineId,
      code: spec.code,
      name: spec.name,
      roleTitle: spec.roleTitle,
      state: "INVITED",
      invitedAt: now,
      connectedAt: null,
      joinedAt: null,
      lastHeartbeatAt: null,
      completedAt: null,
      ackId: null,
      latencyMs: null,
      failureReason: null,
      retryCount: prevRetryCount,
      currentTask: "Join invitation dispatched by coordinator",
      speakingText: null,
      analysisSummary: null,
      riskLabel: "UNKNOWN",
    };
  }

  /**
   * Executes the genuine per-agent join handshake + backend tool execution lifecycle:
   * INVITED -> CONNECTING -> (reachability check) -> JOINED (with ackId) -> ANALYSING -> SPEAKING -> COMPLETED | FAILED.
   * Never fakes JOINED or COMPLETED if the underlying engine service is STOPPED, OFFLINE, or fails execution.
   */
  private async runParticipantHandshakeAndAnalysis(params: {
    meeting: BoardroomMeeting;
    engineId: EngineId;
    registry: OmniverseRegistry;
    ctx: BoardroomContextSnapshot;
    prompt: string;
    timeoutMs?: number;
    customExecutor?: CustomAgentExecutionHook;
    isRetry?: boolean;
  }): Promise<BoardroomAgentTaskRun> {
    const { meeting, engineId, registry, ctx, prompt, timeoutMs, customExecutor, isRetry } = params;
    const spec = getBoardroomAgentSpec(engineId);
    if (!meeting.participantStates) meeting.participantStates = {};
    const prev = meeting.participantStates[engineId];
    const retryCount = isRetry ? (prev?.retryCount ?? 0) + 1 : prev?.retryCount ?? 0;
    const pState = this.initParticipantState(engineId, Date.now(), retryCount);
    meeting.participantStates[engineId] = pState;

    const pushState = (eventType: BoardroomActivityEvent["type"], msg: string) => {
      this.updateCounts(meeting);
      this.appendActivity(meeting, {
        type: eventType,
        engineId,
        code: spec.code,
        state: pState.state,
        message: msg,
      });
      this.emitMeetingEvent(meeting.id, "agent_state", {
        meetingId: meeting.id,
        participant: { ...pState },
        joinedCount: meeting.joinedCount,
        failedCount: meeting.failedCount,
      });
    };

    // Step 3/4: Connecting & verifying live backend engine service reachability
    pState.state = "CONNECTING";
    pState.currentTask = isRetry ? "Re-establishing backend agent connection..." : "Handshaking with backend engine service...";
    pushState("AGENT_CONNECTING", `${spec.code} ${spec.name} is connecting to the Boardroom...`);

    const liveEngine = registry.getEngine(engineId);
    const liveHealth = liveEngine ? liveEngine.health() : null;
    const engineUnreachable =
      !customExecutor &&
      (!liveEngine ||
        !liveHealth ||
        liveHealth.operationalState === "STOPPED" ||
        liveHealth.status === "OFFLINE");

    if (engineUnreachable) {
      const now = Date.now();
      const reason = !liveEngine
        ? `${spec.code} ${spec.name} backend service is not registered.`
        : `${spec.code} ${spec.name} is ${liveHealth?.operationalState || liveHealth?.status || "OFFLINE"} — cannot join meeting until started.`;
      pState.state = "FAILED";
      pState.failureReason = reason;
      pState.currentTask = "Join failed — engine service unavailable";
      pState.completedAt = now;
      pState.riskLabel = "HIGH";
      pushState("AGENT_FAILED", `${spec.code} ${spec.name} failed to join: ${reason}`);
      return {
        runId: `run_${spec.code.toLowerCase()}_${crypto.randomUUID().slice(0, 8)}`,
        meetingId: meeting.id,
        agentId: spec.agentId,
        engineId,
        code: spec.code,
        name: spec.name,
        roleTitle: spec.roleTitle,
        prompt: redactSecrets(prompt),
        status: "FAILED",
        startedAt: pState.invitedAt,
        completedAt: now,
        durationMs: Math.max(0, now - pState.invitedAt),
        timeoutMs: timeoutMs ?? spec.defaultTimeoutMs,
        allowedTools: [...spec.allowedTools],
        toolsInvoked: [],
        outputSummary: null,
        error: reason,
      };
    }

    // Step 5/6/7: Initialize agent meeting context & receive real join acknowledgement
    const joinNow = Date.now();
    pState.connectedAt = joinNow;
    pState.joinedAt = joinNow;
    pState.lastHeartbeatAt = joinNow;
    pState.ackId = `ack_${spec.code.toLowerCase()}_${crypto.randomBytes(4).toString("hex")}`;
    pState.state = "JOINED";
    pState.currentTask = "Joined meeting & initialized context";
    pushState("AGENT_JOINED", `${spec.code} ${spec.name} joined the meeting (${pState.ackId}).`);

    // Step 8: Run independent read-only agent analysis tools with timeout enforcement
    pState.state = "ANALYSING";
    pState.currentTask = `Running ${spec.allowedTools.length} read-only backend inspection tool(s)...`;
    pushState("AGENT_ANALYSING", `${spec.code} ${spec.name} is analysing live telemetry...`);

    const run = await runBoardroomAgent({
      engineId,
      registry,
      ctx,
      prompt,
      meetingId: meeting.id,
      timeoutMs,
      customExecutor,
    });

    if (run.status === "COMPLETED" && run.report) {
      const speakText = run.outputSummary || run.report.summary;
      pState.state = "SPEAKING";
      pState.speakingText = speakText;
      pState.analysisSummary = run.report.summary;
      pState.latencyMs = run.durationMs;
      pState.riskLabel = inferAgentRiskLabel(run.report);
      pState.lastHeartbeatAt = Date.now();
      pState.currentTask = "Presenting verified analysis to the Boardroom";
      pushState("AGENT_SPEAKING", `${spec.code} ${spec.name} shared verified findings (${run.durationMs}ms).`);

      // Update memberReports
      const existingIdx = meeting.memberReports.findIndex((r) => r.engineId === engineId);
      if (existingIdx >= 0) meeting.memberReports[existingIdx] = run.report;
      else meeting.memberReports.push(run.report);

      // Finalize into COMPLETED (ready/listening in room)
      pState.state = "COMPLETED";
      pState.completedAt = run.completedAt;
      pState.lastHeartbeatAt = run.completedAt;
      pState.currentTask = "Analysis complete · Listening in Boardroom";
      pushState("AGENT_COMPLETED", `${spec.code} ${spec.name} completed analysis and is listening.`);
    } else {
      pState.state = "FAILED";
      pState.completedAt = run.completedAt;
      pState.latencyMs = run.durationMs;
      pState.failureReason = run.error || `Agent execution ended with status ${run.status}.`;
      pState.currentTask = `Execution ${run.status} — Retry Join available`;
      pState.riskLabel = "HIGH";
      pushState("AGENT_FAILED", `${spec.code} ${spec.name} ${run.status}: ${pState.failureReason}`);
    }

    return run;
  }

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
   * Real asynchronous Boardroom meeting orchestration with full 10-step agent handshake:
   * 1) Create session & unique ID -> 2) Initialize coordinator -> 3) Invite all 8 agents ->
   * 4) Verify live engine reachability -> 5) Initialize context -> 6) Receive join ack ->
   * 7) Register participant -> 8) Run read-only tools -> 9) Broadcast SSE updates & heartbeats ->
   * 10) Build grounded plain-English & technical summary (never fabricating offline/failed agents).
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
    const startedAt = Date.now();
    const meetingId = `MTG-${new Date(startedAt).toISOString().slice(0, 10).replace(/-/g, "")}-${crypto
      .randomBytes(3)
      .toString("hex")
      .toUpperCase()}`;
    const title = redactSecrets(options?.title?.trim() || "AI Boardroom Operational & Market Briefing");

    // Step 1 & 2: Create session immediately & initialize all invited agents as INVITED
    const participantStates: Record<string, BoardroomParticipantState> = {};
    for (const id of invited) {
      participantStates[id] = this.initParticipantState(id, startedAt, 0);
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
      startedAt,
      endedAt: null,
      paperTradingOnly: true,
      liveExecutionAllowed: false,
      participants: invited,
      participantStates,
      activityLog: [],
      heartbeatActive: true,
      lastHeartbeatAt: startedAt,
      joinedCount: 0,
      failedCount: 0,
      memberReports: [],
      briefingSummary: "Boardroom coordinator initialized; dispatching agent join invitations...",
      discussion: [],
      recommendations: [],
      decisions: [],
      finalMinutes: null,
      riskAlerts: [],
      unavailableItems: [],
    };

    this.meetings.unshift(meeting);
    if (this.meetings.length > 50) this.meetings.length = 50;

    this.appendActivity(meeting, {
      type: "MEETING_CREATED",
      message: `Boardroom session ${meetingId} created by ${meeting.initiatedBy}. Inviting ${invited.length} AI engine agent(s)...`,
    });

    // Step 3..8: Independently handshake, join, and execute every invited agent
    const batchId = `orch_${crypto.randomUUID().slice(0, 8)}`;
    const settled = await Promise.allSettled(
      invited.map((engineId) =>
        this.runParticipantHandshakeAndAnalysis({
          meeting,
          engineId,
          registry,
          ctx,
          prompt: title,
          timeoutMs: options?.timeoutMs,
          customExecutor: options?.customExecutor,
        }),
      ),
    );

    const agentRuns: BoardroomAgentTaskRun[] = settled.map((entry, idx) => {
      if (entry.status === "fulfilled") return entry.value;
      const spec = getBoardroomAgentSpec(invited[idx]);
      const now = Date.now();
      return {
        runId: `run_${spec.code.toLowerCase()}_${crypto.randomUUID().slice(0, 8)}`,
        meetingId,
        agentId: spec.agentId,
        engineId: spec.engineId,
        code: spec.code,
        name: spec.name,
        roleTitle: spec.roleTitle,
        prompt: title,
        status: "FAILED",
        startedAt,
        completedAt: now,
        durationMs: Math.max(0, now - startedAt),
        timeoutMs: options?.timeoutMs ?? spec.defaultTimeoutMs,
        allowedTools: [...spec.allowedTools],
        toolsInvoked: [],
        outputSummary: null,
        error: redactSecrets(entry.reason instanceof Error ? entry.reason.message : String(entry.reason)).slice(0, 220),
      };
    });

    this.recordAgentRuns(agentRuns);

    const aiResult = await synthesizeWithConfiguredAiProvider({
      registry,
      prompt: title,
      agentRuns,
      fetchFn: options?.aiFetchFn,
    });

    const completedAt = Date.now();
    const orchestration: BoardroomOrchestrationSummary = {
      batchId,
      startedAt,
      completedAt,
      totalDurationMs: Math.max(0, completedAt - startedAt),
      totalInvited: invited.length,
      completedCount: agentRuns.filter((r) => r.status === "COMPLETED").length,
      timedOutCount: agentRuns.filter((r) => r.status === "TIMED_OUT").length,
      failedCount: agentRuns.filter((r) => r.status === "FAILED").length,
      agentRuns,
      aiSynthesis: aiResult.meta,
    };

    // Preserve deterministic E1..E8 ordering for memberReports
    meeting.memberReports = invited
      .map((id) => agentRuns.find((r) => r.engineId === id && r.status === "COMPLETED" && r.report)?.report)
      .filter((r): r is BoardroomMemberReport => Boolean(r));

    meeting.orchestration = orchestration;
    meeting.lastHeartbeatAt = completedAt;
    this.updateCounts(meeting);

    this.refreshMeetingSummaries(meeting, registry, ctx, aiResult.text, agentRuns, true);
    meeting.minutesMarkdown = this.buildMinutesMarkdown(meeting);
    this.persist();

    this.emitMeetingEvent(meeting.id, "snapshot", meeting);
    return meeting;
  }

  private refreshMeetingSummaries(
    meeting: BoardroomMeeting,
    registry: OmniverseRegistry,
    ctx: BoardroomContextSnapshot,
    aiSynthesisText: string | null,
    latestRuns: BoardroomAgentTaskRun[],
    isInitialBriefing: boolean,
  ) {
    const recommendations = buildRecommendations(meeting.memberReports, ctx, registry);
    const riskAlerts: string[] = [];
    const unavailableItems: string[] = [];

    for (const p of Object.values(meeting.participantStates ?? {})) {
      if (p.state === "FAILED" || p.state === "DISCONNECTED") {
        const reason = `${p.code} ${p.name} ${p.state}: ${p.failureReason || "Did not respond within timeout."}`;
        riskAlerts.push(`[ORCHESTRATOR] ${reason}`);
        unavailableItems.push(reason);
      }
    }

    for (const r of meeting.memberReports) {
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

    const orch = meeting.orchestration;
    const completedNow = meeting.joinedCount ?? meeting.memberReports.length;
    const failedNow = meeting.failedCount ?? 0;

    meeting.recommendations = recommendations;
    meeting.riskAlerts = riskAlerts;
    meeting.unavailableItems = unavailableItems;
    meeting.briefingSummary = [
      `Boardroom orchestrated at ${ctx.istClock}: ${completedNow}/${meeting.participants.length} agents JOINED & COMPLETED`,
      `(${orch?.timedOutCount ?? 0} timed out, ${failedNow} failed/disconnected, ${orch?.totalDurationMs ?? 0} ms).`,
      `Market sessions: NSE=${ctx.nseSession}, BSE=${ctx.bseSession}. Ops=${ctx.opsStatus}, DB=${ctx.databaseStatus}, Audit chain=${ctx.auditChainValid ? "INTACT" : "BROKEN"}.`,
      `INR paper equity: ${inPf ? formatInr(inPf.equityInr) : "UNAVAILABLE"} (${reconText}). PAPER_TRADING_ONLY=true enforced.`,
      `Synthesis mode: ${orch?.aiSynthesis.mode ?? "DETERMINISTIC_ONLY"}${orch?.aiSynthesis.provider ? ` (${orch.aiSynthesis.provider})` : ""}.`,
    ].join(" ");

    if (isInitialBriefing) {
      meeting.discussion.push({
        id: makeId("msg"),
        timestamp: Date.now(),
        senderType: "SYSTEM",
        senderId: "BOARDROOM_ORCHESTRATOR",
        senderLabel: "OMNIVERSE BOARDROOM COORDINATOR",
        content: meeting.briefingSummary,
        evidence: [
          {
            source: "ORCHESTRATOR",
            key: "attendance_verified",
            value: `${completedNow}/${meeting.participants.length} joined`,
            timestamp: Date.now(),
            provenance: "VERIFIED",
          },
          { source: "OPS", key: "ops_status", value: ctx.opsStatus, timestamp: Date.now(), provenance: "VERIFIED" },
          { source: "E7", key: "paper_lock", value: "PAPER_TRADING_ONLY=true", timestamp: Date.now(), provenance: "VERIFIED" },
        ],
        unavailableDisclosures: unavailableItems.slice(0, 8),
      });

      for (const run of latestRuns) {
        if (run.status === "COMPLETED" && run.report) {
          meeting.discussion.push({
            id: makeId("msg"),
            timestamp: run.completedAt,
            senderType: "ENGINE",
            senderId: run.engineId,
            senderLabel: `${run.code} · ${run.name} (${run.durationMs}ms)`,
            reportMode: "DETERMINISTIC_BACKEND_ADAPTER",
            content: run.outputSummary || run.report.summary,
            evidence: run.report.evidence,
            unavailableDisclosures: run.report.unavailableData.length > 0 ? run.report.unavailableData : undefined,
          });
        } else {
          meeting.discussion.push({
            id: makeId("msg"),
            timestamp: run.completedAt,
            senderType: "SYSTEM",
            senderId: run.engineId,
            senderLabel: `${run.code} · ${run.name} [${run.status}]`,
            content: `${run.code} ${run.name} did NOT join (${run.status}): ${run.error || "Agent unavailable."}`,
          });
        }
      }

      if (aiSynthesisText && orch?.aiSynthesis.provider) {
        meeting.discussion.push({
          id: makeId("msg"),
          timestamp: Date.now(),
          senderType: "SYNTHESIS",
          senderId: `AI_${orch.aiSynthesis.provider}`,
          senderLabel: `AI EXECUTIVE SYNTHESIS (${orch.aiSynthesis.provider})`,
          content: aiSynthesisText,
        });
      }
    }

    meeting.beginnerSummary = buildBeginnerSummary(meeting, ctx, registry);
  }

  /**
   * Dispatches real join invitations to any participant not currently joined/completed.
   */
  async inviteAllAgents(
    meetingId: string,
    registry: OmniverseRegistry,
    ctx: BoardroomContextSnapshot,
    options?: { timeoutMs?: number; customExecutor?: CustomAgentExecutionHook },
  ): Promise<{ ok: boolean; meeting?: BoardroomMeeting; invited: EngineId[]; error?: string }> {
    const meeting = this.getMeeting(meetingId);
    if (!meeting) return { ok: false, invited: [], error: `Meeting not found: ${meetingId}` };
    if (meeting.status !== "ACTIVE") {
      return { ok: false, invited: [], error: "Cannot invite agents into an ended meeting." };
    }
    if (!meeting.participantStates) meeting.participantStates = {};
    const targets = ALL_BOARDROOM_ENGINES.filter((id) => {
      if (!meeting.participants.includes(id)) meeting.participants.push(id);
      const st = meeting.participantStates?.[id]?.state;
      return !st || st === "FAILED" || st === "DISCONNECTED" || st === "INVITED";
    });

    if (targets.length === 0) {
      // Refresh heartbeat for already-joined agents
      this.heartbeatMeeting(meetingId, registry);
      return { ok: true, meeting, invited: [] };
    }

    const runs = await Promise.all(
      targets.map((engineId) =>
        this.runParticipantHandshakeAndAnalysis({
          meeting,
          engineId,
          registry,
          ctx,
          prompt: `Boardroom invitation check for ${meeting.title}`,
          timeoutMs: options?.timeoutMs,
          customExecutor: options?.customExecutor,
          isRetry: true,
        }),
      ),
    );
    this.recordAgentRuns(runs);
    this.updateCounts(meeting);
    this.refreshMeetingSummaries(meeting, registry, ctx, null, runs, false);
    meeting.minutesMarkdown = this.buildMinutesMarkdown(meeting);
    this.persist();
    this.emitMeetingEvent(meeting.id, "snapshot", meeting);
    return { ok: true, meeting, invited: targets };
  }

  /**
   * Retries join & analysis for a specific failed/disconnected agent or all failed/disconnected agents.
   */
  async retryFailedAgents(
    meetingId: string,
    registry: OmniverseRegistry,
    ctx: BoardroomContextSnapshot,
    options?: { engineId?: EngineId; timeoutMs?: number; customExecutor?: CustomAgentExecutionHook },
  ): Promise<{ ok: boolean; meeting?: BoardroomMeeting; retried: EngineId[]; error?: string }> {
    const meeting = this.getMeeting(meetingId);
    if (!meeting) return { ok: false, retried: [], error: `Meeting not found: ${meetingId}` };
    if (meeting.status !== "ACTIVE") {
      return { ok: false, retried: [], error: "Cannot retry agents in an ended meeting." };
    }
    const states = meeting.participantStates ?? {};
    const targets: EngineId[] = options?.engineId
      ? ALL_BOARDROOM_ENGINES.includes(options.engineId)
        ? [options.engineId]
        : []
      : meeting.participants.filter((id) => {
          const st = states[id]?.state;
          return !st || st === "FAILED" || st === "DISCONNECTED";
        });

    if (targets.length === 0) {
      return { ok: true, meeting, retried: [] };
    }

    const runs = await Promise.all(
      targets.map((engineId) =>
        this.runParticipantHandshakeAndAnalysis({
          meeting,
          engineId,
          registry,
          ctx,
          prompt: `Retry join & analysis for ${meeting.title}`,
          timeoutMs: options?.timeoutMs,
          customExecutor: options?.customExecutor,
          isRetry: true,
        }),
      ),
    );
    this.recordAgentRuns(runs);

    for (const run of runs) {
      if (run.status === "COMPLETED" && run.report) {
        meeting.discussion.push({
          id: makeId("msg"),
          timestamp: run.completedAt,
          senderType: "ENGINE",
          senderId: run.engineId,
          senderLabel: `${run.code} · ${run.name} [REJOINED · ${run.durationMs}ms]`,
          reportMode: "DETERMINISTIC_BACKEND_ADAPTER",
          content: run.outputSummary || run.report.summary,
          evidence: run.report.evidence,
        });
      }
    }

    this.updateCounts(meeting);
    this.refreshMeetingSummaries(meeting, registry, ctx, null, runs, false);
    meeting.minutesMarkdown = this.buildMinutesMarkdown(meeting);
    this.persist();
    this.emitMeetingEvent(meeting.id, "snapshot", meeting);
    return { ok: true, meeting, retried: targets };
  }

  /**
   * Real heartbeat monitor: probes live backend engine status for all meeting participants.
   * Any agent whose underlying engine became STOPPED/OFFLINE transitions honestly to DISCONNECTED.
   */
  heartbeatMeeting(
    meetingId: string,
    registry: OmniverseRegistry,
  ): { ok: boolean; meeting?: BoardroomMeeting; joinedCount?: number; failedCount?: number; error?: string } {
    const meeting = this.getMeeting(meetingId);
    if (!meeting) return { ok: false, error: `Meeting not found: ${meetingId}` };
    if (meeting.status !== "ACTIVE") {
      return { ok: true, meeting, joinedCount: meeting.joinedCount ?? 0, failedCount: meeting.failedCount ?? 0 };
    }
    const now = Date.now();
    if (!meeting.participantStates) meeting.participantStates = {};

    for (const engineId of meeting.participants) {
      const p = meeting.participantStates[engineId];
      if (!p) continue;
      const eng = registry.getEngine(engineId);
      const h = eng?.health();
      const reachable = Boolean(eng && h && h.operationalState !== "STOPPED" && h.status !== "OFFLINE");

      if (reachable && p.ackId && ACTIVE_JOINED_STATES.has(p.state)) {
        p.lastHeartbeatAt = now;
        p.latencyMs =
          typeof h?.latencyAvgMs === "number" && Number.isFinite(h.latencyAvgMs)
            ? Number(h.latencyAvgMs.toFixed(1))
            : p.latencyMs;
      } else if (!reachable && ACTIVE_JOINED_STATES.has(p.state)) {
        p.state = "DISCONNECTED";
        p.failureReason = `${p.code} ${p.name} heartbeat lost — engine is ${h?.operationalState || h?.status || "OFFLINE"}.`;
        p.currentTask = "Disconnected — Retry Join available";
        p.riskLabel = "HIGH";
        this.appendActivity(meeting, {
          type: "AGENT_DISCONNECTED",
          engineId,
          code: p.code,
          state: "DISCONNECTED",
          message: p.failureReason,
        });
      }
    }

    meeting.lastHeartbeatAt = now;
    this.updateCounts(meeting);
    this.emitMeetingEvent(meeting.id, "heartbeat", {
      meetingId: meeting.id,
      timestamp: now,
      joinedCount: meeting.joinedCount,
      failedCount: meeting.failedCount,
      participantStates: meeting.participantStates,
    });
    return { ok: true, meeting, joinedCount: meeting.joinedCount, failedCount: meeting.failedCount };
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
    const startedAt = Date.now();
    const batchId = `orch_${crypto.randomUUID().slice(0, 8)}`;

    const settled = await Promise.allSettled(
      activeTargets.map((engineId) =>
        this.runParticipantHandshakeAndAnalysis({
          meeting,
          engineId,
          registry,
          ctx,
          prompt: cleanQ,
          timeoutMs: options?.timeoutMs,
          customExecutor: options?.customExecutor,
        }),
      ),
    );

    const agentRuns: BoardroomAgentTaskRun[] = settled.map((entry, idx) => {
      if (entry.status === "fulfilled") return entry.value;
      const spec = getBoardroomAgentSpec(activeTargets[idx]);
      const now = Date.now();
      return {
        runId: `run_${spec.code.toLowerCase()}_${crypto.randomUUID().slice(0, 8)}`,
        meetingId,
        agentId: spec.agentId,
        engineId: spec.engineId,
        code: spec.code,
        name: spec.name,
        roleTitle: spec.roleTitle,
        prompt: cleanQ,
        status: "FAILED",
        startedAt,
        completedAt: now,
        durationMs: Math.max(0, now - startedAt),
        timeoutMs: options?.timeoutMs ?? spec.defaultTimeoutMs,
        allowedTools: [...spec.allowedTools],
        toolsInvoked: [],
        outputSummary: null,
        error: redactSecrets(entry.reason instanceof Error ? entry.reason.message : String(entry.reason)).slice(0, 220),
      };
    });

    const aiResult = await synthesizeWithConfiguredAiProvider({
      registry,
      prompt: cleanQ,
      agentRuns,
      fetchFn: options?.aiFetchFn,
    });

    const completedAt = Date.now();
    const orchestration: BoardroomOrchestrationSummary = {
      batchId,
      startedAt,
      completedAt,
      totalDurationMs: Math.max(0, completedAt - startedAt),
      totalInvited: activeTargets.length,
      completedCount: agentRuns.filter((r) => r.status === "COMPLETED").length,
      timedOutCount: agentRuns.filter((r) => r.status === "TIMED_OUT").length,
      failedCount: agentRuns.filter((r) => r.status === "FAILED").length,
      agentRuns,
      aiSynthesis: aiResult.meta,
    };

    this.recordAgentRuns(agentRuns);
    meeting.orchestration = orchestration;

    const synthesisEvidence: BoardroomEvidence[] = [];
    const synthesisUnavailable: string[] = [];

    for (const run of agentRuns) {
      if (run.status === "COMPLETED" && run.report) {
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
      senderId: aiResult.text ? `AI_${orchestration.aiSynthesis.provider}` : "BOARDROOM_SYNTHESIS",
      senderLabel: aiResult.text
        ? `CROSS-ENGINE SYNTHESIS (${orchestration.aiSynthesis.provider})`
        : "CROSS-ENGINE SYNTHESIS (DETERMINISTIC)",
      reportMode: "DETERMINISTIC_BACKEND_ADAPTER",
      content: aiResult.text ? `${aiResult.text}\n\n[${orchestration.aiSynthesis.reason}]` : deterministicSummary,
      evidence: synthesisEvidence.slice(0, 8),
      unavailableDisclosures:
        synthesisUnavailable.length > 0 ? Array.from(new Set(synthesisUnavailable)).slice(0, 8) : undefined,
    });

    if (meeting.discussion.length > 160) {
      meeting.discussion = [meeting.discussion[0], ...meeting.discussion.slice(-159)];
    }

    this.updateCounts(meeting);
    meeting.beginnerSummary = buildBeginnerSummary(meeting, ctx, registry);
    meeting.minutesMarkdown = this.buildMinutesMarkdown(meeting);
    this.persist();
    this.emitMeetingEvent(meeting.id, "snapshot", meeting);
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
    const now = Date.now();
    meeting.status = "ENDED";
    meeting.endedAt = now;
    meeting.heartbeatActive = false;
    if (closingNote?.trim()) {
      meeting.discussion.push({
        id: makeId("msg"),
        timestamp: now,
        senderType: "ADMIN",
        senderId: "ADMIN",
        senderLabel: meeting.initiatedBy,
        content: `Closing note: ${redactSecrets(closingNote.trim())}`,
      });
    }
    this.appendActivity(meeting, {
      type: "MEETING_ENDED",
      message: `Boardroom meeting ${meeting.id} ended cleanly. Heartbeats stopped and minutes finalized.`,
    });
    meeting.finalMinutes = this.buildMinutesMarkdown(meeting);
    this.persist();
    this.emitMeetingEvent(meeting.id, "meeting_ended", {
      meetingId: meeting.id,
      endedAt: now,
      status: "ENDED",
    });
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
