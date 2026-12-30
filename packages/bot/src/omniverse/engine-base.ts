import crypto from "node:crypto";
import { logger } from "@opentrader/logger";
import type {
  BusinessDivision,
  EngineContract,
  EngineControlAction,
  EngineDetailsSnapshot,
  EngineDiagnosticCheck,
  EngineDiagnosticResult,
  EngineErrorRecord,
  EngineExecutionRecord,
  EngineHealthStatus,
  EngineId,
  EngineLogEntry,
  EngineOperationalState,
  EngineSnapshot,
} from "./types.js";

const MAX_RECENT_ERRORS = 15;
const MAX_EXECUTION_HISTORY = 30;
const MAX_ENGINE_LOGS = 40;

export abstract class BaseOmniverseEngine implements EngineContract {
  abstract readonly id: EngineId;
  abstract readonly code: string;
  abstract readonly name: string;
  abstract readonly division: BusinessDivision;
  abstract readonly responsibility: string;
  readonly criticalProtected: boolean = false;
  protected abstract readonly inputs: string[];
  protected abstract readonly outputs: string[];

  protected status: EngineHealthStatus = "HEALTHY";
  protected operationalState: EngineOperationalState = "RUNNING";
  protected startedAt: number = Date.now();
  protected lastUpdated: number = Date.now();
  protected lastHeartbeatAt: number = Date.now();
  protected lastDiagnosticAt: number | null = null;
  protected lastDiagnosticSummary: string | null = null;
  protected lastDiagnostic: EngineDiagnosticResult | null = null;
  protected invocationCount = 0;
  protected errorCount = 0;
  protected lastLatencyMs: number | null = null;
  protected totalLatencyMs = 0;
  protected recentErrors: EngineErrorRecord[] = [];
  protected executionHistory: EngineExecutionRecord[] = [];
  protected engineLogs: EngineLogEntry[] = [];

  protected pushLog(level: "INFO" | "WARN" | "ERROR", code: string, message: string) {
    this.engineLogs.unshift({
      id: `log_${this.code.toLowerCase()}_${crypto.randomBytes(4).toString("hex")}`,
      timestamp: Date.now(),
      level,
      code,
      message: message.slice(0, 260),
    });
    if (this.engineLogs.length > MAX_ENGINE_LOGS) {
      this.engineLogs.length = MAX_ENGINE_LOGS;
    }
  }

  protected pushExecution(
    action: string,
    status: "OK" | "WARN" | "ERROR",
    latencyMs: number | null,
    detail: string,
  ) {
    this.executionHistory.unshift({
      id: `exec_${this.code.toLowerCase()}_${crypto.randomBytes(4).toString("hex")}`,
      timestamp: Date.now(),
      action,
      status,
      latencyMs,
      detail: detail.slice(0, 240),
    });
    if (this.executionHistory.length > MAX_EXECUTION_HISTORY) {
      this.executionHistory.length = MAX_EXECUTION_HISTORY;
    }
  }

  isStopped(): boolean {
    return this.operationalState === "STOPPED";
  }

  protected recordSuccess(latencyMs: number, status?: EngineHealthStatus) {
    const clean = Math.max(0, latencyMs);
    const rounded = Math.round(clean * 100) / 100;
    const now = Date.now();
    this.invocationCount += 1;
    this.totalLatencyMs += clean;
    this.lastLatencyMs = rounded;
    this.lastUpdated = now;
    this.lastHeartbeatAt = now;
    if (this.operationalState !== "STOPPED") {
      if (status) {
        this.status = status;
        this.operationalState = status === "DEGRADED" ? "DEGRADED" : status === "OFFLINE" ? "OFFLINE" : "RUNNING";
      } else if (this.status === "OFFLINE" || this.status === "DEGRADED") {
        this.status = "HEALTHY";
        this.operationalState = "RUNNING";
      }
    }
    this.pushExecution(
      "TASK_RUN",
      status === "DEGRADED" ? "WARN" : "OK",
      rounded,
      `Invocation #${this.invocationCount} completed (${rounded}ms).`,
    );
  }

  protected recordError(code: string, err: unknown, degraded = true) {
    const message = err instanceof Error ? err.message : String(err);
    const now = Date.now();
    this.errorCount += 1;
    this.lastUpdated = now;
    this.lastHeartbeatAt = now;
    if (degraded && this.operationalState !== "STOPPED") {
      this.status = "DEGRADED";
      this.operationalState = "DEGRADED";
    }
    this.recentErrors.unshift({
      timestamp: now,
      code,
      message: message.slice(0, 240),
    });
    if (this.recentErrors.length > MAX_RECENT_ERRORS) {
      this.recentErrors.length = MAX_RECENT_ERRORS;
    }
    this.pushLog("ERROR", code, message);
    this.pushExecution("TASK_ERROR", "ERROR", this.lastLatencyMs, `${code}: ${message}`);
    logger.warn(`[${this.id}] ${code}: ${message}`);
  }

  runHealthCheck(extraChecks: EngineDiagnosticCheck[] = []): EngineDiagnosticResult {
    const started = performance.now();
    const now = Date.now();
    const metrics = this.getMetrics();
    const checks: EngineDiagnosticCheck[] = [
      {
        name: "Operational State",
        ok: this.operationalState !== "STOPPED" && this.operationalState !== "OFFLINE",
        detail:
          this.operationalState === "STOPPED"
            ? "Engine is manually stopped by administrator."
            : `State: ${this.operationalState} (status ${this.status})`,
      },
      {
        name: "Telemetry & Metrics",
        ok: metrics !== null && typeof metrics === "object",
        detail: `${Object.keys(metrics).length} live metric keys · ${this.invocationCount} invocations · ${this.errorCount} errors`,
      },
      {
        name: "Recent Error Buffer",
        ok: this.status !== "DEGRADED" && this.status !== "OFFLINE",
        detail:
          this.recentErrors.length > 0
            ? `Latest error (${this.recentErrors[0]!.code}): ${this.recentErrors[0]!.message}`
            : "No active errors recorded.",
      },
      ...extraChecks,
    ];

    const failedCount = checks.filter((c) => !c.ok).length;
    const latencyMs = Math.max(0.1, Math.round((performance.now() - started) * 100) / 100);
    this.lastHeartbeatAt = now;
    this.lastDiagnosticAt = now;
    this.lastLatencyMs = this.lastLatencyMs ?? latencyMs;

    if (this.operationalState !== "STOPPED") {
      if (failedCount === 0 && this.status !== "SIMULATED") {
        this.status = "HEALTHY";
        this.operationalState = "RUNNING";
      } else if (failedCount > 0 && extraChecks.some((c) => !c.ok)) {
        this.status = "DEGRADED";
        this.operationalState = "DEGRADED";
      }
    }

    const summary =
      this.operationalState === "STOPPED"
        ? "STOPPED — awaiting administrator START command"
        : failedCount === 0
        ? `Nominal (${checks.length}/${checks.length} checks passed in ${latencyMs}ms)`
        : `${failedCount} check(s) degraded (${checks.length - failedCount}/${checks.length} passed)`;

    this.lastDiagnosticSummary = summary;
    const result: EngineDiagnosticResult = {
      engineId: this.id,
      code: this.code,
      name: this.name,
      status: this.status,
      operationalState: this.operationalState,
      ok: failedCount === 0 && this.operationalState !== "STOPPED",
      latencyMs,
      checkedAt: now,
      heartbeatAt: this.lastHeartbeatAt,
      criticalProtected: this.criticalProtected,
      summary,
      checks,
    };
    this.lastDiagnostic = result;
    this.pushLog(result.ok ? "INFO" : "WARN", "HEALTH_CHECK", summary);
    this.pushExecution("HEALTH_CHECK", result.ok ? "OK" : "WARN", latencyMs, summary);
    return result;
  }

  startEngine(actor: string): { ok: boolean; changed: boolean; message: string; snapshot: EngineSnapshot } {
    const now = Date.now();
    const wasStopped = this.operationalState === "STOPPED" || this.status === "OFFLINE";
    this.operationalState = "RUNNING";
    this.status = "HEALTHY";
    this.startedAt = now;
    this.lastUpdated = now;
    this.lastHeartbeatAt = now;
    const message = wasStopped
      ? `${this.name} started by ${actor}.`
      : `${this.name} already running (heartbeat refreshed by ${actor}).`;
    this.pushLog("INFO", "ENGINE_START", message);
    this.pushExecution("START", "OK", 0.2, message);
    return {
      ok: true,
      changed: wasStopped,
      message,
      snapshot: this.health(),
    };
  }

  stopEngine(
    actor: string,
    reason?: string,
  ): { ok: boolean; changed: boolean; blocked?: boolean; code?: string; message: string; snapshot: EngineSnapshot } {
    if (this.criticalProtected) {
      const message = `${this.name} (${this.code}) is a mandatory safety engine and cannot be stopped.`;
      this.pushLog("WARN", "STOP_BLOCKED", `${actor} attempted to stop protected engine: ${message}`);
      this.pushExecution("STOP_BLOCKED", "WARN", 0.1, message);
      return {
        ok: false,
        changed: false,
        blocked: true,
        code: "CRITICAL_ENGINE_PROTECTED",
        message,
        snapshot: this.health(),
      };
    }
    const wasRunning = this.operationalState !== "STOPPED";
    const now = Date.now();
    this.operationalState = "STOPPED";
    this.status = "OFFLINE";
    this.lastUpdated = now;
    this.lastHeartbeatAt = now;
    const cleanReason = reason?.trim() ? ` (${reason.trim().slice(0, 120)})` : "";
    const message = wasRunning
      ? `${this.name} stopped by ${actor}${cleanReason}.`
      : `${this.name} is already stopped.`;
    this.pushLog("WARN", "ENGINE_STOP", message);
    this.pushExecution("STOP", "WARN", 0.2, message);
    return {
      ok: true,
      changed: wasRunning,
      message,
      snapshot: this.health(),
    };
  }

  resetTelemetry(actor: string): { ok: boolean; message: string; snapshot: EngineSnapshot } {
    this.invocationCount = 0;
    this.errorCount = 0;
    this.totalLatencyMs = 0;
    this.lastLatencyMs = null;
    this.recentErrors = [];
    this.lastUpdated = Date.now();
    this.lastHeartbeatAt = Date.now();
    if (this.operationalState === "DEGRADED") {
      this.operationalState = "RUNNING";
      this.status = "HEALTHY";
    }
    const message = `${this.name} telemetry counters reset by ${actor}.`;
    this.pushLog("INFO", "TELEMETRY_RESET", message);
    this.pushExecution("RESET_TELEMETRY", "OK", 0.1, message);
    return { ok: true, message, snapshot: this.health() };
  }

  getRecentLogs(limit = 20): EngineLogEntry[] {
    return this.engineLogs.slice(0, Math.max(1, Math.min(40, limit)));
  }

  protected getSupportedControls(): EngineControlAction[] {
    return this.criticalProtected
      ? ["HEALTH_CHECK", "START", "RESET_TELEMETRY"]
      : ["HEALTH_CHECK", "START", "STOP", "RESET_TELEMETRY"];
  }

  protected abstract getMetrics(): Record<string, number | string | boolean | null>;

  health(): EngineSnapshot {
    const avgLatencyMs =
      this.invocationCount > 0
        ? Math.round((this.totalLatencyMs / this.invocationCount) * 100) / 100
        : null;
    const derivedOperationalState: EngineOperationalState =
      this.operationalState === "STOPPED"
        ? "STOPPED"
        : this.status === "OFFLINE"
        ? "OFFLINE"
        : this.status === "DEGRADED"
        ? "DEGRADED"
        : "RUNNING";
    return {
      id: this.id,
      code: this.code,
      name: this.name,
      division: this.division,
      responsibility: this.responsibility,
      status: this.status,
      operationalState: derivedOperationalState,
      criticalProtected: this.criticalProtected,
      startedAt: this.startedAt,
      lastHeartbeatAt: this.lastHeartbeatAt,
      lastDiagnosticAt: this.lastDiagnosticAt,
      lastDiagnosticSummary: this.lastDiagnosticSummary,
      executionHistoryCount: this.executionHistory.length,
      supportedControls: this.getSupportedControls(),
      lastUpdated: this.lastUpdated,
      invocationCount: this.invocationCount,
      errorCount: this.errorCount,
      lastLatencyMs: this.lastLatencyMs,
      avgLatencyMs,
      metrics: this.getMetrics(),
      recentErrors: this.recentErrors.slice(0, 5),
      interfaces: {
        inputs: this.inputs,
        outputs: this.outputs,
      },
    };
  }

  getDetails(dependencies: EngineId[], dependentEngines: EngineId[]): EngineDetailsSnapshot {
    const snap = this.health();
    return {
      ...snap,
      operationalState: snap.operationalState ?? "RUNNING",
      criticalProtected: this.criticalProtected,
      dependencies,
      dependentEngines,
      startedAt: this.startedAt,
      lastHeartbeatAt: this.lastHeartbeatAt,
      lastDiagnosticAt: this.lastDiagnosticAt,
      lastDiagnosticSummary: this.lastDiagnosticSummary,
      lastDiagnostic: this.lastDiagnostic,
      executionHistory: this.executionHistory.slice(0, 20),
      recentLogs: this.engineLogs.slice(0, 25),
      supportedControls: this.getSupportedControls(),
      safetyNotice: this.criticalProtected
        ? "Mandatory safety gate — cannot be stopped or bypassed while OMNIVERSE TRADING is running."
        : dependentEngines.length > 0
        ? `Stopping this engine impacts downstream engines: ${dependentEngines.join(", ")}.`
        : null,
    };
  }
}

