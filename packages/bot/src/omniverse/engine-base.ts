import { logger } from "@opentrader/logger";
import type {
  BusinessDivision,
  EngineContract,
  EngineErrorRecord,
  EngineId,
  EngineSnapshot,
  EngineHealthStatus,
} from "./types.js";

const MAX_RECENT_ERRORS = 15;

export abstract class BaseOmniverseEngine implements EngineContract {
  abstract readonly id: EngineId;
  abstract readonly code: string;
  abstract readonly name: string;
  abstract readonly division: BusinessDivision;
  abstract readonly responsibility: string;
  protected abstract readonly inputs: string[];
  protected abstract readonly outputs: string[];

  protected status: EngineHealthStatus = "HEALTHY";
  protected lastUpdated: number = Date.now();
  protected invocationCount = 0;
  protected errorCount = 0;
  protected lastLatencyMs: number | null = null;
  protected totalLatencyMs = 0;
  protected recentErrors: EngineErrorRecord[] = [];

  protected recordSuccess(latencyMs: number, status?: EngineHealthStatus) {
    const clean = Math.max(0, latencyMs);
    this.invocationCount += 1;
    this.totalLatencyMs += clean;
    this.lastLatencyMs = Math.round(clean * 100) / 100;
    this.lastUpdated = Date.now();
    if (status) {
      this.status = status;
    } else if (this.status === "OFFLINE") {
      this.status = "HEALTHY";
    }
  }

  protected recordError(code: string, err: unknown, degraded = true) {
    const message = err instanceof Error ? err.message : String(err);
    this.errorCount += 1;
    this.lastUpdated = Date.now();
    if (degraded) {
      this.status = "DEGRADED";
    }
    this.recentErrors.unshift({
      timestamp: Date.now(),
      code,
      message: message.slice(0, 240),
    });
    if (this.recentErrors.length > MAX_RECENT_ERRORS) {
      this.recentErrors.length = MAX_RECENT_ERRORS;
    }
    logger.warn(`[${this.id}] ${code}: ${message}`);
  }

  protected abstract getMetrics(): Record<string, number | string | boolean | null>;

  health(): EngineSnapshot {
    const avgLatencyMs =
      this.invocationCount > 0
        ? Math.round((this.totalLatencyMs / this.invocationCount) * 100) / 100
        : null;
    return {
      id: this.id,
      code: this.code,
      name: this.name,
      division: this.division,
      responsibility: this.responsibility,
      status: this.status,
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
}
