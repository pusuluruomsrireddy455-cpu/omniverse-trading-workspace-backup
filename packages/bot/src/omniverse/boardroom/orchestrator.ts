import crypto from "node:crypto";
import type { OmniverseRegistry } from "../registry.js";
import type { EngineId } from "../types.js";
import { buildEngineBoardReport } from "./engine-adapters.js";
import { redactSecrets } from "./helpers.js";
import type {
  BoardroomAgentSpec,
  BoardroomAgentTaskRun,
  BoardroomAgentToolResult,
  BoardroomAiSynthesisMeta,
  BoardroomContextSnapshot,
  BoardroomMemberReport,
  BoardroomOrchestrationSummary,
} from "./types.js";

export type OrchestratorFetchFn = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal },
) => Promise<{ status: number; ok: boolean; text(): Promise<string> }>;

const GLOBAL_DENIED_TOOLS = [
  "live_order_execution",
  "broker_secret_export",
  "bypass_omni_guard",
  "modify_risk_limits_unapproved",
  "deploy_code",
];

export const BOARDROOM_AGENT_SPECS: Record<EngineId, BoardroomAgentSpec> = {
  OMNI_DATA: {
    agentId: "agent_e1_data",
    engineId: "OMNI_DATA",
    code: "E1",
    name: "OMNI DATA",
    roleTitle: "Market Data & Instrument Registry Director",
    description: "Inspects real multi-provider feed telemetry, broker connectivity, staleness, and NSE/BSE/global coverage.",
    allowedTools: ["inspect_provider_telemetry", "inspect_broker_statuses", "inspect_india_watchlist", "build_engine_report"],
    deniedTools: [...GLOBAL_DENIED_TOOLS],
    defaultTimeoutMs: 4000,
    readOnly: true,
  },
  OMNI_INTELLIGENCE: {
    agentId: "agent_e2_intelligence",
    engineId: "OMNI_INTELLIGENCE",
    code: "E2",
    name: "OMNI INTELLIGENCE",
    roleTitle: "Market Intelligence & Research Lead",
    description: "Audits research notes, news feed readiness, and qualitative/quantitative thesis coverage.",
    allowedTools: ["inspect_research_notes", "inspect_news_integrations", "build_engine_report"],
    deniedTools: [...GLOBAL_DENIED_TOOLS],
    defaultTimeoutMs: 4000,
    readOnly: true,
  },
  OMNI_QUANT: {
    agentId: "agent_e3_quant",
    engineId: "OMNI_QUANT",
    code: "E3",
    name: "OMNI QUANT",
    roleTitle: "Quantitative Research & Signal Director",
    description: "Evaluates active strategy definitions, technical indicator engines, and paper automation rules.",
    allowedTools: ["inspect_quant_strategies", "inspect_automation_rules", "build_engine_report"],
    deniedTools: [...GLOBAL_DENIED_TOOLS],
    defaultTimeoutMs: 4000,
    readOnly: true,
  },
  OMNI_PREDICT: {
    agentId: "agent_e4_predict",
    engineId: "OMNI_PREDICT",
    code: "E4",
    name: "OMNI PREDICT",
    roleTitle: "Probabilistic Forecasting Officer",
    description: "Monitors probabilistic forecast model telemetry, confidence intervals, and uncertainty disclosures.",
    allowedTools: ["inspect_predict_telemetry", "build_engine_report"],
    deniedTools: [...GLOBAL_DENIED_TOOLS],
    defaultTimeoutMs: 4000,
    readOnly: true,
  },
  OMNI_BACKTEST: {
    agentId: "agent_e5_backtest",
    engineId: "OMNI_BACKTEST",
    code: "E5",
    name: "OMNI BACKTEST",
    roleTitle: "Historical Validation & Research Auditor",
    description: "Audits persisted backtest history, drawdown metrics, slippage/cost modeling, and out-of-sample validity.",
    allowedTools: ["inspect_backtest_history", "build_engine_report"],
    deniedTools: [...GLOBAL_DENIED_TOOLS],
    defaultTimeoutMs: 4000,
    readOnly: true,
  },
  OMNI_GUARD: {
    agentId: "agent_e6_guard",
    engineId: "OMNI_GUARD",
    code: "E6",
    name: "OMNI GUARD",
    roleTitle: "Chief Risk & Security Officer",
    description: "Verifies kill switch posture, exposure/loss limits, SHA-256 audit chain integrity, and PAPER_TRADING_ONLY lock.",
    allowedTools: ["inspect_risk_limits", "verify_audit_chain", "inspect_trading_mode_gate", "build_engine_report"],
    deniedTools: [...GLOBAL_DENIED_TOOLS],
    defaultTimeoutMs: 4000,
    readOnly: true,
  },
  OMNI_EXECUTE: {
    agentId: "agent_e7_execute",
    engineId: "OMNI_EXECUTE",
    code: "E7",
    name: "OMNI EXECUTE",
    roleTitle: "Paper Execution & Settlement Officer",
    description: "Reconciles virtual INR/USD paper portfolios, cash balances, fills, and simulated statutory charges.",
    allowedTools: ["inspect_india_paper_reconciliation", "inspect_global_paper_account", "build_engine_report"],
    deniedTools: [...GLOBAL_DENIED_TOOLS],
    defaultTimeoutMs: 4000,
    readOnly: true,
  },
  OMNI_PERFORMANCE: {
    agentId: "agent_e8_performance",
    engineId: "OMNI_PERFORMANCE",
    code: "E8",
    name: "OMNI PERFORMANCE",
    roleTitle: "Performance, Telemetry & Reliability Director",
    description: "Monitors engine latencies, HTTP 5xx rates, scheduler health, persistence status, and journal entries.",
    allowedTools: ["inspect_engine_telemetry", "inspect_scheduler_health", "inspect_journal_entries", "build_engine_report"],
    deniedTools: [...GLOBAL_DENIED_TOOLS],
    defaultTimeoutMs: 4000,
    readOnly: true,
  },
};

export function getBoardroomAgentSpec(engineId: EngineId): BoardroomAgentSpec {
  return BOARDROOM_AGENT_SPECS[engineId];
}

export function listBoardroomAgentSpecs(): BoardroomAgentSpec[] {
  return Object.values(BOARDROOM_AGENT_SPECS);
}

/**
 * Enforces explicit per-agent tool permissions before invoking any backend inspection tool.
 */
export async function executePermittedAgentTool(
  spec: BoardroomAgentSpec,
  toolName: string,
  registry: OmniverseRegistry,
  ctx: BoardroomContextSnapshot,
): Promise<BoardroomAgentToolResult> {
  const started = performance.now();
  if (!spec.allowedTools.includes(toolName)) {
    return {
      tool: toolName,
      ok: false,
      durationMs: Number((performance.now() - started).toFixed(2)),
      summary: `Permission denied: ${spec.code} (${spec.agentId}) is not authorized to invoke tool "${toolName}".`,
      error: "TOOL_PERMISSION_DENIED",
    };
  }

  try {
    let summary = "";
    let data: Record<string, unknown> = {};

    switch (toolName) {
      case "inspect_provider_telemetry": {
        const telemetry = registry.data.globalRouter.getAllTelemetry();
        const configured = telemetry.filter((t) => t.configured).map((t) => t.providerId);
        const degraded = telemetry.filter((t) => t.circuitState !== "CLOSED").map((t) => `${t.providerId}:${t.circuitState}`);
        summary = `Providers configured=${configured.length}/${telemetry.length} (${configured.join(", ") || "none"}). Circuit anomalies=${degraded.length}.`;
        data = { totalProviders: telemetry.length, configuredProviders: configured, degradedCircuits: degraded };
        break;
      }
      case "inspect_broker_statuses": {
        const brokers = registry.brokers.listStatuses();
        const connected = brokers.filter((b) => b.connectionState === "CONNECTED").map((b) => b.id);
        summary = `Indian brokers connected=${connected.length}/${brokers.length} (${connected.join(", ") || "none"}).`;
        data = {
          brokers: brokers.map((b) => ({ id: b.id, state: b.connectionState, configured: b.credentialsConfigured })),
        };
        break;
      }
      case "inspect_india_watchlist": {
        const watchlist = registry.getIndiaWatchlist();
        summary = `Indian watchlist tracks ${watchlist.length} NSE/BSE symbols (${watchlist.slice(0, 6).join(", ")}).`;
        data = { count: watchlist.length, sample: watchlist.slice(0, 8) };
        break;
      }
      case "inspect_research_notes": {
        const notes = registry.intelligence.getNotes();
        summary = `${notes.length} persisted research note(s) indexed in OMNI INTELLIGENCE.`;
        data = { noteCount: notes.length };
        break;
      }
      case "inspect_news_integrations": {
        const all = registry.integrations.listAllMasked().filter((i) => i.category === "NEWS");
        const configured = all.filter((i) => i.configured).map((i) => i.id);
        summary = `News providers configured=${configured.length}/${all.length} (${configured.join(", ") || "none"}).`;
        data = { configured, total: all.length };
        break;
      }
      case "inspect_quant_strategies": {
        const strategies = registry.quant.listStrategies();
        summary = `${strategies.length} quantitative strategies registered (${strategies.map((s) => s.id).join(", ")}).`;
        data = { strategyCount: strategies.length, strategyIds: strategies.map((s) => s.id) };
        break;
      }
      case "inspect_automation_rules": {
        const autoState = registry.automation.getState();
        const rules = autoState.rules;
        const active = rules.filter((r) => r.enabled).length;
        summary = `${rules.length} paper automation rule(s) total, ${active} enabled (globalEnabled=${autoState.globalEnabled}, PAPER_TRADING_ONLY).`;
        data = { totalRules: rules.length, enabledRules: active, globalEnabled: autoState.globalEnabled };
        break;
      }
      case "inspect_predict_telemetry": {
        const snap = registry.predict.health();
        summary = `OMNI PREDICT status=${snap.status}, invocations=${snap.invocationCount}, errors=${snap.errorCount}.`;
        data = { status: snap.status, invocations: snap.invocationCount, errors: snap.errorCount };
        break;
      }
      case "inspect_backtest_history": {
        const history = registry.backtest.getHistory();
        const latest = history[0];
        summary = latest
          ? `${history.length} backtest run(s); latest=${latest.strategyId} on ${latest.symbol} (${latest.metrics.tradeCount} trades, return ${latest.metrics.totalReturnPct.toFixed(2)}%, maxDD ${latest.metrics.maxDrawdownPct.toFixed(2)}%).`
          : "0 persisted historical backtest runs recorded yet.";
        data = {
          runCount: history.length,
          latest: latest
            ? {
                symbol: latest.symbol,
                strategyId: latest.strategyId,
                trades: latest.metrics.tradeCount,
                returnPct: latest.metrics.totalReturnPct,
                maxDrawdownPct: latest.metrics.maxDrawdownPct,
              }
            : null,
        };
        break;
      }
      case "inspect_risk_limits": {
        const limits = registry.guard.getLimits();
        const ks = registry.guard.getKillSwitch();
        summary = `KillSwitch=${ks.engaged ? "ENGAGED" : "DISARMED"}, maxOrderNotional=$${limits.maxOrderNotionalUsd}, dailyLossLimit=$${limits.dailyLossLimitUsd}, maxDrawdown=${limits.maxDrawdownPct}%.`;
        data = { killSwitchEngaged: ks.engaged, limits };
        break;
      }
      case "verify_audit_chain": {
        const check = registry.guard.verifyAuditChain();
        summary = `Audit hash chain intact=${check.intact} (${check.checkedEntries} entries verified).`;
        data = { intact: check.intact, checkedEntries: check.checkedEntries, brokenAtId: check.brokenAtId };
        break;
      }
      case "inspect_trading_mode_gate": {
        const gate = await registry.tradingMode.getStatus(registry);
        summary = `ActiveMode=${gate.mode}, liveAllowed=${!gate.paperTradingOnly}, paperLock=PAPER_TRADING_ONLY.`;
        data = { activeMode: gate.mode, liveExecutionAllowed: !gate.paperTradingOnly, paperTradingOnly: gate.paperTradingOnly };
        break;
      }
      case "inspect_india_paper_reconciliation": {
        const snap = registry.indiaPaper.getSnapshot("india-paper");
        const rec = snap?.reconciliation;
        summary = snap
          ? `INR portfolio equity=₹${snap.equityInr.toFixed(2)}, cash=₹${snap.cashInr.toFixed(2)}, reconciled=${rec?.reconciled ?? "N/A"}, discrepancy=₹${(rec?.discrepancyInr ?? 0).toFixed(2)}.`
          : "INR paper portfolio snapshot unavailable.";
        data = snap
          ? {
              equityInr: snap.equityInr,
              cashInr: snap.cashInr,
              reconciled: rec?.reconciled ?? null,
              discrepancyInr: rec?.discrepancyInr ?? null,
              openPositions: snap.positions.length,
            }
          : { available: false };
        break;
      }
      case "inspect_global_paper_account": {
        const acct = registry.execute.getSnapshot();
        summary = `Global USD paper account cash=$${acct.cashUsd.toFixed(2)}, orders=${acct.orders.length}, fills=${acct.trades.length}.`;
        data = { cashUsd: acct.cashUsd, orders: acct.orders.length, fills: acct.trades.length };
        break;
      }
      case "inspect_engine_telemetry": {
        const snaps = registry.getAllSnapshots();
        const degraded = snaps.filter((s) => s.status === "DEGRADED" || s.status === "OFFLINE").map((s) => `${s.code}:${s.status}`);
        summary = `${snaps.length}/8 engines reporting; degraded/offline=${degraded.length} (${degraded.join(", ") || "none"}); API 5xx=${ctx.apiMetrics?.error5xxCount ?? 0}.`;
        data = { engineCount: snaps.length, degraded, error5xx: ctx.apiMetrics?.error5xxCount ?? 0 };
        break;
      }
      case "inspect_scheduler_health": {
        const st = registry.scheduler.getStatus();
        summary = `Scheduler state=${st.status}, scans=${st.totalScans}, failed=${st.failedScans}, unreadAlerts=${st.unreadAlertCount}.`;
        data = {
          status: st.status,
          totalScans: st.totalScans,
          successfulScans: st.successfulScans,
          failedScans: st.failedScans,
          unreadAlertCount: st.unreadAlertCount,
        };
        break;
      }
      case "inspect_journal_entries": {
        const journal = registry.performance.getJournal();
        summary = `${journal.length} performance journal record(s) persisted.`;
        data = { journalCount: journal.length };
        break;
      }
      case "build_engine_report": {
        const report = buildEngineBoardReport(spec.engineId, registry, ctx);
        summary = report.summary;
        data = {
          status: report.status,
          invocationCount: report.invocationCount,
          errorCount: report.errorCount,
          blockerCount: report.blockersOrLimitations.length,
        };
        break;
      }
      default:
        return {
          tool: toolName,
          ok: false,
          durationMs: Number((performance.now() - started).toFixed(2)),
          summary: `Unknown tool: ${toolName}`,
          error: "UNKNOWN_TOOL",
        };
    }

    return {
      tool: toolName,
      ok: true,
      durationMs: Number((performance.now() - started).toFixed(2)),
      summary: redactSecrets(summary),
      data,
    };
  } catch (err) {
    return {
      tool: toolName,
      ok: false,
      durationMs: Number((performance.now() - started).toFixed(2)),
      summary: `Tool "${toolName}" failed during execution.`,
      error: redactSecrets(err instanceof Error ? err.message : String(err)).slice(0, 220),
    };
  }
}

export type CustomAgentExecutionHook = (
  spec: BoardroomAgentSpec,
  prompt: string,
) => Promise<{ outputSummary: string; report?: BoardroomMemberReport; toolsInvoked?: BoardroomAgentToolResult[] }>;

function raceTimeout<T>(promise: Promise<T>, timeoutMs: number, agentLabel: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`AGENT_TIMEOUT: ${agentLabel} exceeded ${timeoutMs}ms execution budget.`));
    }, Math.max(10, timeoutMs));
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

/**
 * Independently invokes a single Boardroom agent asynchronously with strict timeout,
 * tool-permission enforcement, and real failure recording. Never fabricates completion.
 */
export async function runBoardroomAgent(params: {
  engineId: EngineId;
  registry: OmniverseRegistry;
  ctx: BoardroomContextSnapshot;
  prompt: string;
  meetingId?: string | null;
  timeoutMs?: number;
  customExecutor?: CustomAgentExecutionHook;
}): Promise<BoardroomAgentTaskRun> {
  const spec = getBoardroomAgentSpec(params.engineId);
  const runId = `run_${spec.code.toLowerCase()}_${crypto.randomUUID().slice(0, 8)}`;
  const timeoutMs = Math.min(Math.max(params.timeoutMs ?? spec.defaultTimeoutMs, 25), 20_000);
  const startedAt = Date.now();
  const cleanPrompt = redactSecrets(params.prompt.trim() || "Operational status and risk briefing.");

  const executeWork = async (): Promise<{
    outputSummary: string;
    report?: BoardroomMemberReport;
    toolsInvoked: BoardroomAgentToolResult[];
  }> => {
    if (params.customExecutor) {
      const custom = await params.customExecutor(spec, cleanPrompt);
      return {
        outputSummary: redactSecrets(custom.outputSummary),
        report: custom.report,
        toolsInvoked: custom.toolsInvoked ?? [],
      };
    }

    // Run each permitted read-only tool independently
    const toolsInvoked: BoardroomAgentToolResult[] = [];
    for (const toolName of spec.allowedTools) {
      if (toolName === "build_engine_report") continue;
      const res = await executePermittedAgentTool(spec, toolName, params.registry, params.ctx);
      toolsInvoked.push(res);
    }

    const reportStarted = performance.now();
    const report = buildEngineBoardReport(spec.engineId, params.registry, params.ctx);
    toolsInvoked.push({
      tool: "build_engine_report",
      ok: true,
      durationMs: Number((performance.now() - reportStarted).toFixed(2)),
      summary: report.summary,
      data: { status: report.status, blockers: report.blockersOrLimitations.length },
    });

    const toolLine = toolsInvoked
      .filter((t) => t.tool !== "build_engine_report" && t.ok)
      .map((t) => t.summary)
      .join(" ");
    const outputSummary = redactSecrets(
      toolLine ? `${report.summary} [Tools] ${toolLine}` : report.summary,
    );
    return { outputSummary, report, toolsInvoked };
  };

  try {
    const result = await raceTimeout(executeWork(), timeoutMs, `${spec.code} ${spec.name}`);
    const completedAt = Date.now();
    return {
      runId,
      meetingId: params.meetingId ?? null,
      agentId: spec.agentId,
      engineId: spec.engineId,
      code: spec.code,
      name: spec.name,
      roleTitle: spec.roleTitle,
      prompt: cleanPrompt,
      status: "COMPLETED",
      startedAt,
      completedAt,
      durationMs: Math.max(0, completedAt - startedAt),
      timeoutMs,
      allowedTools: [...spec.allowedTools],
      toolsInvoked: result.toolsInvoked,
      outputSummary: result.outputSummary,
      report: result.report,
      error: null,
    };
  } catch (err) {
    const completedAt = Date.now();
    const msg = redactSecrets(err instanceof Error ? err.message : String(err)).slice(0, 260);
    const isTimeout = msg.startsWith("AGENT_TIMEOUT:");
    return {
      runId,
      meetingId: params.meetingId ?? null,
      agentId: spec.agentId,
      engineId: spec.engineId,
      code: spec.code,
      name: spec.name,
      roleTitle: spec.roleTitle,
      prompt: cleanPrompt,
      status: isTimeout ? "TIMED_OUT" : "FAILED",
      startedAt,
      completedAt,
      durationMs: Math.max(0, completedAt - startedAt),
      timeoutMs,
      allowedTools: [...spec.allowedTools],
      toolsInvoked: [],
      outputSummary: null,
      error: msg,
    };
  }
}

/**
 * Optional real LLM synthesis using whichever AI key is configured in ApiManagementCentre
 * (GEMINI, OPENAI, or ANTHROPIC). Never fabricates AI output when unconfigured or unreachable.
 */
export async function synthesizeWithConfiguredAiProvider(params: {
  registry: OmniverseRegistry;
  prompt: string;
  agentRuns: BoardroomAgentTaskRun[];
  fetchFn?: OrchestratorFetchFn;
}): Promise<{ text: string | null; meta: BoardroomAiSynthesisMeta }> {
  const aiCfg = params.registry.integrations.getConfiguredAiProvider();
  if (!aiCfg) {
    return {
      text: null,
      meta: {
        mode: "DETERMINISTIC_ONLY",
        provider: null,
        model: null,
        latencyMs: null,
        reason:
          "No AI provider key configured in API Management Centre (GEMINI, OPENAI, or ANTHROPIC). Using deterministic synthesis grounded in E1–E8 backend tool outputs.",
      },
    };
  }

  const doFetch: OrchestratorFetchFn =
    params.fetchFn ??
    (async (url, init) => {
      const res = await fetch(url, {
        method: init?.method ?? "POST",
        headers: init?.headers,
        body: init?.body,
        signal: init?.signal ?? AbortSignal.timeout(10_000),
      });
      return { status: res.status, ok: res.ok, text: () => res.text() };
    });

  const groundedContext = params.agentRuns
    .map((r) =>
      r.status === "COMPLETED"
        ? `- ${r.code} ${r.name} [COMPLETED in ${r.durationMs}ms]: ${r.outputSummary}`
        : `- ${r.code} ${r.name} [${r.status}]: ${r.error || "Did not complete"}`,
    )
    .join("\n");

  const systemPrompt =
    "You are the OMNIVERSE TRADING Boardroom Executive Synthesizer. Summarize ONLY the verified backend agent outputs provided below in 3-5 concise, factual sentences. Never invent prices, returns, broker connections, or completed tasks. Explicitly note any timed-out or failed agents and preserve PAPER_TRADING_ONLY=true.";
  const userMessage = `Topic/Question: ${params.prompt}\n\nVerified Agent Execution Results:\n${groundedContext}`;
  const started = performance.now();

  try {
    if (aiCfg.provider === "GEMINI") {
      const model = aiCfg.model || "gemini-2.5-flash";
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const res = await doFetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": aiCfg.apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: userMessage }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 350 },
        }),
        signal: AbortSignal.timeout(10_000),
      });
      const raw = await res.text();
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const parsed = JSON.parse(raw) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = parsed.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("").trim() || "";
      if (!text) throw new Error("Gemini returned empty synthesis text.");
      return {
        text: redactSecrets(text),
        meta: {
          mode: "REAL_LLM_SYNTHESIS",
          provider: "GEMINI",
          model,
          latencyMs: Math.round(performance.now() - started),
          reason: `Synthesized live via Google Gemini API (${model}) grounded in E1–E8 backend outputs.`,
        },
      };
    }

    if (aiCfg.provider === "OPENAI") {
      const model = aiCfg.model || "gpt-4o-mini";
      const res = await doFetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${aiCfg.apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: 350,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userMessage },
          ],
        }),
        signal: AbortSignal.timeout(10_000),
      });
      const raw = await res.text();
      if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
      const parsed = JSON.parse(raw) as { choices?: Array<{ message?: { content?: string } }> };
      const text = parsed.choices?.[0]?.message?.content?.trim() || "";
      if (!text) throw new Error("OpenAI returned empty synthesis text.");
      return {
        text: redactSecrets(text),
        meta: {
          mode: "REAL_LLM_SYNTHESIS",
          provider: "OPENAI",
          model,
          latencyMs: Math.round(performance.now() - started),
          reason: `Synthesized live via OpenAI API (${model}) grounded in E1–E8 backend outputs.`,
        },
      };
    }

    // ANTHROPIC
    const model = aiCfg.model || "claude-3-5-haiku-latest";
    const res = await doFetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": aiCfg.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 350,
        system: systemPrompt,
        messages: [{ role: "user", content: userMessage }],
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const raw = await res.text();
    if (!res.ok) throw new Error(`Anthropic HTTP ${res.status}`);
    const parsed = JSON.parse(raw) as { content?: Array<{ type?: string; text?: string }> };
    const text = parsed.content?.filter((c) => c.type === "text").map((c) => c.text || "").join("").trim() || "";
    if (!text) throw new Error("Anthropic returned empty synthesis text.");
    return {
      text: redactSecrets(text),
      meta: {
        mode: "REAL_LLM_SYNTHESIS",
        provider: "ANTHROPIC",
        model,
        latencyMs: Math.round(performance.now() - started),
        reason: `Synthesized live via Anthropic Messages API (${model}) grounded in E1–E8 backend outputs.`,
      },
    };
  } catch (err) {
    return {
      text: null,
      meta: {
        mode: "LLM_FAILED_FALLBACK",
        provider: aiCfg.provider,
        model: aiCfg.model,
        latencyMs: Math.round(performance.now() - started),
        reason: `Real ${aiCfg.provider} synthesis call failed (${redactSecrets(err instanceof Error ? err.message : String(err)).slice(0, 140)}). Fell back to deterministic backend synthesis.`,
      },
    };
  }
}

/**
 * Orchestrates multiple Boardroom agents concurrently, collecting real outputs, timeouts,
 * and failures without ever fabricating missing attendance.
 */
export async function orchestrateBoardroomAgents(params: {
  participants: EngineId[];
  registry: OmniverseRegistry;
  ctx: BoardroomContextSnapshot;
  prompt: string;
  meetingId?: string | null;
  timeoutMs?: number;
  customExecutor?: CustomAgentExecutionHook;
  aiFetchFn?: OrchestratorFetchFn;
}): Promise<{ summary: BoardroomOrchestrationSummary; aiSynthesisText: string | null }> {
  const startedAt = Date.now();
  const batchId = `orch_${crypto.randomUUID().slice(0, 8)}`;

  const settled = await Promise.allSettled(
    params.participants.map((engineId) =>
      runBoardroomAgent({
        engineId,
        registry: params.registry,
        ctx: params.ctx,
        prompt: params.prompt,
        meetingId: params.meetingId,
        timeoutMs: params.timeoutMs,
        customExecutor: params.customExecutor,
      }),
    ),
  );

  const agentRuns: BoardroomAgentTaskRun[] = settled.map((entry, idx) => {
    if (entry.status === "fulfilled") return entry.value;
    const spec = getBoardroomAgentSpec(params.participants[idx]);
    const now = Date.now();
    return {
      runId: `run_${spec.code.toLowerCase()}_${crypto.randomUUID().slice(0, 8)}`,
      meetingId: params.meetingId ?? null,
      agentId: spec.agentId,
      engineId: spec.engineId,
      code: spec.code,
      name: spec.name,
      roleTitle: spec.roleTitle,
      prompt: redactSecrets(params.prompt),
      status: "FAILED",
      startedAt,
      completedAt: now,
      durationMs: Math.max(0, now - startedAt),
      timeoutMs: params.timeoutMs ?? spec.defaultTimeoutMs,
      allowedTools: [...spec.allowedTools],
      toolsInvoked: [],
      outputSummary: null,
      error: redactSecrets(entry.reason instanceof Error ? entry.reason.message : String(entry.reason)).slice(0, 220),
    };
  });

  const aiResult = await synthesizeWithConfiguredAiProvider({
    registry: params.registry,
    prompt: params.prompt,
    agentRuns,
    fetchFn: params.aiFetchFn,
  });

  const completedAt = Date.now();
  return {
    aiSynthesisText: aiResult.text,
    summary: {
      batchId,
      startedAt,
      completedAt,
      totalDurationMs: Math.max(0, completedAt - startedAt),
      totalInvited: params.participants.length,
      completedCount: agentRuns.filter((r) => r.status === "COMPLETED").length,
      timedOutCount: agentRuns.filter((r) => r.status === "TIMED_OUT").length,
      failedCount: agentRuns.filter((r) => r.status === "FAILED").length,
      agentRuns,
      aiSynthesis: aiResult.meta,
    },
  };
}
