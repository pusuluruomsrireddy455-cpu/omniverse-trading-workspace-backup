import type { EngineHealthStatus, EngineId } from "../types.js";

export type BoardroomMeetingStatus = "ACTIVE" | "ENDED";

export type BoardroomTaskStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED" | "BLOCKED" | "REJECTED";
export type BoardroomTaskApproval = "PROPOSED" | "APPROVED" | "REJECTED";
export type BoardroomTaskPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type BoardroomScheduleCadence =
  | "DAILY_SYSTEM_HEALTH"
  | "DAILY_MARKET_READINESS"
  | "WEEKLY_STRATEGY_REVIEW"
  | "WEEKLY_SECURITY_REVIEW"
  | "WEEKLY_DEV_PROGRESS";

export interface BoardroomEvidence {
  source: string;
  key: string;
  value: string;
  timestamp: number;
  provenance?: "VERIFIED" | "DELAYED" | "CACHED" | "SIMULATED" | "UNAVAILABLE";
}

export interface BoardroomMemberReport {
  engineId: EngineId;
  code: string; // E1..E8
  name: string;
  roleTitle: string;
  responsibilities: string[];
  reportMode: "DETERMINISTIC_BACKEND_ADAPTER";
  status: EngineHealthStatus;
  latencyAvgMs: number;
  invocationCount: number;
  errorCount: number;
  lastRunAt: number | null;
  lastError: string | null;
  summary: string;
  doingNow: string;
  completedFacts: string[];
  blockersOrLimitations: string[];
  unavailableData: string[];
  evidence: BoardroomEvidence[];
  generatedAt: number;
}

export interface BoardroomMessage {
  id: string;
  timestamp: number;
  senderType: "ADMIN" | "ENGINE" | "SYNTHESIS" | "SYSTEM";
  senderId: string;
  senderLabel: string;
  reportMode?: "DETERMINISTIC_BACKEND_ADAPTER";
  content: string;
  evidence?: BoardroomEvidence[];
  unavailableDisclosures?: string[];
}

export interface BoardroomRecommendation {
  id: string;
  title: string;
  rationale: string;
  sourceEngines: EngineId[];
  priority: BoardroomTaskPriority;
  requiresAdminApproval: true;
  autoExecutable: false;
  safetyNote: string;
}

export interface BoardroomTaskHistoryEntry {
  timestamp: number;
  actor: string;
  action: string;
  note?: string;
}

export interface BoardroomTask {
  id: string;
  meetingId: string | null;
  title: string;
  description: string;
  sourceEngines: EngineId[];
  priority: BoardroomTaskPriority;
  approvalState: BoardroomTaskApproval;
  status: BoardroomTaskStatus;
  notes: string[];
  evidence: BoardroomEvidence[];
  autoExecutable: false;
  createdAt: number;
  updatedAt: number;
  history: BoardroomTaskHistoryEntry[];
}

export type BoardroomAgentExecutionStatus = "QUEUED" | "RUNNING" | "COMPLETED" | "TIMED_OUT" | "FAILED";

export interface BoardroomAgentSpec {
  agentId: string;
  engineId: EngineId;
  code: string;
  name: string;
  roleTitle: string;
  description: string;
  allowedTools: string[];
  deniedTools: string[];
  defaultTimeoutMs: number;
  readOnly: true;
}

export interface BoardroomAgentToolResult {
  tool: string;
  ok: boolean;
  durationMs: number;
  summary: string;
  data?: Record<string, unknown>;
  error?: string;
}

export interface BoardroomAgentTaskRun {
  runId: string;
  meetingId: string | null;
  agentId: string;
  engineId: EngineId;
  code: string;
  name: string;
  roleTitle: string;
  prompt: string;
  status: BoardroomAgentExecutionStatus;
  startedAt: number;
  completedAt: number;
  durationMs: number;
  timeoutMs: number;
  allowedTools: string[];
  toolsInvoked: BoardroomAgentToolResult[];
  outputSummary: string | null;
  report?: BoardroomMemberReport;
  error: string | null;
}

export interface BoardroomAiSynthesisMeta {
  mode: "REAL_LLM_SYNTHESIS" | "DETERMINISTIC_ONLY" | "LLM_FAILED_FALLBACK";
  provider: "GEMINI" | "OPENAI" | "ANTHROPIC" | null;
  model: string | null;
  latencyMs: number | null;
  reason: string;
}

export interface BoardroomOrchestrationSummary {
  batchId: string;
  startedAt: number;
  completedAt: number;
  totalDurationMs: number;
  totalInvited: number;
  completedCount: number;
  timedOutCount: number;
  failedCount: number;
  agentRuns: BoardroomAgentTaskRun[];
  aiSynthesis: BoardroomAiSynthesisMeta;
}

export type BoardroomAgentPresenceState =
  | "INVITED"
  | "CONNECTING"
  | "JOINED"
  | "LISTENING"
  | "ANALYSING"
  | "SPEAKING"
  | "COMPLETED"
  | "FAILED"
  | "DISCONNECTED";

export interface BoardroomParticipantState {
  agentId: string;
  engineId: EngineId;
  code: string;
  name: string;
  roleTitle: string;
  state: BoardroomAgentPresenceState;
  invitedAt: number;
  connectedAt: number | null;
  joinedAt: number | null;
  lastHeartbeatAt: number | null;
  completedAt: number | null;
  ackId: string | null;
  latencyMs: number | null;
  failureReason: string | null;
  retryCount: number;
  currentTask: string;
  speakingText: string | null;
  analysisSummary: string | null;
  riskLabel: "LOW" | "MODERATE" | "HIGH" | "UNKNOWN";
}

export interface BoardroomActivityEvent {
  id: string;
  timestamp: number;
  type:
    | "MEETING_CREATED"
    | "AGENT_INVITED"
    | "AGENT_CONNECTING"
    | "AGENT_JOINED"
    | "AGENT_ANALYSING"
    | "AGENT_SPEAKING"
    | "AGENT_COMPLETED"
    | "AGENT_FAILED"
    | "AGENT_DISCONNECTED"
    | "AGENT_HEARTBEAT"
    | "MEETING_ENDED";
  engineId?: EngineId;
  code?: string;
  state?: BoardroomAgentPresenceState;
  message: string;
}

export interface BoardroomBeginnerSummary {
  marketTrend: "Positive" | "Negative" | "Uncertain";
  marketTrendDetail: string;
  riskLevel: "Lower Risk" | "Moderate Risk" | "High Risk";
  riskScoreOutOf10: number;
  riskDetail: string;
  practiceSuggestion: string;
  practiceActionTag: "Practice BUY (Small Size)" | "Practice HOLD / Observe" | "Pause & Review Risk";
  whyItMatters: string;
  agentBullets: Array<{
    engineId: EngineId;
    code: string;
    name: string;
    state: BoardroomAgentPresenceState;
    plainEnglish: string;
  }>;
  disclaimer: string;
}

export interface BoardroomMeeting {
  id: string;
  title: string;
  agenda: string[];
  status: BoardroomMeetingStatus;
  initiatedBy: string;
  startedAt: number;
  endedAt: number | null;
  paperTradingOnly: true;
  liveExecutionAllowed: false;
  participants: EngineId[];
  participantStates?: Record<string, BoardroomParticipantState>;
  activityLog?: BoardroomActivityEvent[];
  beginnerSummary?: BoardroomBeginnerSummary;
  heartbeatActive?: boolean;
  lastHeartbeatAt?: number | null;
  joinedCount?: number;
  failedCount?: number;
  memberReports: BoardroomMemberReport[];
  briefingSummary: string;
  discussion: BoardroomMessage[];
  recommendations: BoardroomRecommendation[];
  decisions: Array<{
    id: string;
    timestamp: number;
    actor: string;
    decision: "APPROVED" | "REJECTED" | "NOTED";
    taskId?: string;
    summary: string;
  }>;
  finalMinutes: string | null;
  minutesMarkdown?: string;
  riskAlerts: string[];
  unavailableItems: string[];
  orchestration?: BoardroomOrchestrationSummary;
}

export interface BoardroomSchedule {
  id: string;
  name: string;
  cadence: BoardroomScheduleCadence;
  cronHint: string;
  enabled: boolean;
  participants: EngineId[];
  lastRunAt: number | null;
  lastStatus: string;
  runtimeNote: string;
  autoExecuteTradesOrCode: false;
  createdAt: number;
}

export interface PersistedBoardroomState {
  meetings: BoardroomMeeting[];
  tasks: BoardroomTask[];
  schedules: BoardroomSchedule[];
  agentRuns?: BoardroomAgentTaskRun[];
}

export interface BoardroomContextSnapshot {
  generatedAt: number;
  paperTradingOnly: true;
  adminAuthEnabled: boolean;
  singleTenantMode: true;
  istClock: string;
  nseSession: string;
  bseSession: string;
  opsStatus: string;
  databaseStatus: string;
  persistenceStatus: string;
  auditChainValid: boolean;
  providers: Record<string, string>;
  fxUsdInr: {
    available: boolean;
    rate: number | null;
    provider: string | null;
    provenance: string;
    timestamp: number | null;
  };
  apiMetrics?: {
    totalRequests: number;
    error4xxCount: number;
    error5xxCount: number;
    serverErrorRatePct: number;
    avgLatencyMs: number;
    p95LatencyMs: number;
  };
  recentLogs?: Array<{ isoTime: string; level: string; category: string; event: string; message: string }>;
  recentEvents?: Array<{ source: string; severity: string; code: string; message: string; timestamp: number }>;
}
