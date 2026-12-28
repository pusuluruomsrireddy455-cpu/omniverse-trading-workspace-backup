import fs from "node:fs";
import path from "node:path";
import type { AdminAuthenticator } from "../../auth.js";
import { getPersistenceStatus } from "../persistence.js";
import type { OmniverseRegistry } from "../registry.js";
import type { OperationalHealthStatus } from "../products/product-registry.js";
import { getAdminConfigSummary, loadAndValidateOpsConfig } from "./config.js";
import { getOpsLogger } from "./structured-logger.js";

const MAX_LATENCY_SAMPLES = 1000;

export class OperationalHealthMonitor {
  private readonly startedAt = Date.now();
  private totalRequests = 0;
  private error4xxCount = 0;
  private error5xxCount = 0;
  private latenciesMs: number[] = [];

  recordHttpRequest(statusCode: number, durationMs: number) {
    this.totalRequests += 1;
    if (statusCode >= 500) this.error5xxCount += 1;
    else if (statusCode >= 400) this.error4xxCount += 1;

    if (Number.isFinite(durationMs) && durationMs >= 0) {
      this.latenciesMs.push(durationMs);
      if (this.latenciesMs.length > MAX_LATENCY_SAMPLES) {
        this.latenciesMs.shift();
      }
    }
  }

  getApiMetrics() {
    const sorted = [...this.latenciesMs].sort((a, b) => a - b);
    const avg = sorted.length > 0 ? sorted.reduce((s, v) => s + v, 0) / sorted.length : 0;
    const p50 = sorted.length > 0 ? sorted[Math.floor(sorted.length * 0.5)] : 0;
    const p95 = sorted.length > 0 ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : 0;
    const totalErrors = this.error4xxCount + this.error5xxCount;
    const errorRatePct = this.totalRequests > 0 ? Number(((this.error5xxCount / this.totalRequests) * 100).toFixed(2)) : 0;

    return {
      totalRequests: this.totalRequests,
      error4xxCount: this.error4xxCount,
      error5xxCount: this.error5xxCount,
      totalErrorCount: totalErrors,
      serverErrorRatePct: errorRatePct,
      latencyMs: {
        samples: sorted.length,
        avg: Number(avg.toFixed(2)),
        p50: Number(p50.toFixed(2)),
        p95: Number(p95.toFixed(2)),
      },
    };
  }

  private probeDatabaseFile(): { status: OperationalHealthStatus; reachable: boolean; sizeBytes: number | null } {
    const candidates: string[] = [];
    const dbUrl = process.env.DATABASE_URL?.trim();
    if (dbUrl && dbUrl.startsWith("file:")) {
      const rawPath = dbUrl.slice("file:".length).split("?")[0];
      if (rawPath) {
        candidates.push(path.isAbsolute(rawPath) ? rawPath : path.resolve(process.cwd(), rawPath));
      }
    }
    candidates.push(path.resolve(process.cwd(), "dev.db"));
    candidates.push(path.resolve(process.cwd(), "..", "dev.db"));

    for (const dbFile of candidates) {
      try {
        if (!fs.existsSync(dbFile)) continue;
        const stat = fs.statSync(dbFile);
        if (stat.isFile()) {
          return { status: "HEALTHY", reachable: true, sizeBytes: stat.size };
        }
      } catch {
        return { status: "FAILED", reachable: false, sizeBytes: null };
      }
    }
    return { status: "UNAVAILABLE", reachable: false, sizeBytes: null };
  }

  evaluate(registry: OmniverseRegistry, adminAuth: AdminAuthenticator) {
    const overview = registry.getHealthOverview();
    const persistence = getPersistenceStatus();
    const auditChain = registry.guard.verifyAuditChain();
    const perf = registry.performance.getReport();
    const api = this.getApiMetrics();
    const dbProbe = this.probeDatabaseFile();
    const dataEngine = overview.engines.find((e) => e.id === "OMNI_DATA");
    const binanceStatus = String(dataEngine?.metrics.binanceStatus ?? "UNKNOWN");
    const yahooStatus = String(dataEngine?.metrics.yahooStatus ?? "UNKNOWN");

    const reasons: string[] = [];
    let hasFailed = false;
    let hasDegraded = false;

    if (overview.offlineCount > 0) {
      hasFailed = true;
      reasons.push(`${overview.offlineCount} core engine(s) report OFFLINE.`);
    }
    if (!auditChain.intact) {
      hasFailed = true;
      reasons.push("OMNI GUARD tamper-evident audit chain verification FAILED.");
    }
    if (persistence.lastSaveError) {
      hasFailed = true;
      reasons.push("Persistence state write reported an error.");
    }
    if (dbProbe.status === "FAILED") {
      hasFailed = true;
      reasons.push("SQLite database file probe failed.");
    } else if (dbProbe.status === "UNAVAILABLE") {
      hasDegraded = true;
      reasons.push("Default SQLite database file was not found.");
    }

    if (overview.degradedCount > 0) {
      hasDegraded = true;
      reasons.push(`${overview.degradedCount} core engine(s) report DEGRADED.`);
    }
    if (binanceStatus === "UNAVAILABLE" || yahooStatus === "UNAVAILABLE") {
      hasDegraded = true;
      reasons.push("One or more external public market-data providers are UNAVAILABLE.");
    }
    if (!perf.reconciliation.reconciled) {
      hasDegraded = true;
      reasons.push(`Paper-account reconciliation discrepancy: ${perf.reconciliation.discrepancyUsd} USD.`);
    }
    if (overview.killSwitchEngaged) {
      hasDegraded = true;
      reasons.push("Safety kill switch is currently ENGAGED.");
    }
    if (persistence.lastLoadError) {
      hasDegraded = true;
      reasons.push("Most recent persistence hydration encountered a load error (corrupt backup may exist).");
    }
    if (api.totalRequests >= 10 && api.serverErrorRatePct > 10) {
      hasDegraded = true;
      reasons.push(`Elevated HTTP 5xx error rate (${api.serverErrorRatePct}%).`);
    }

    const status: OperationalHealthStatus = hasFailed ? "FAILED" : hasDegraded ? "DEGRADED" : "HEALTHY";
    const mem = process.memoryUsage();

    return {
      status,
      reasons,
      checkedAt: Date.now(),
      uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
      paperTradingOnly: true,
      killSwitchEngaged: overview.killSwitchEngaged,
      auth: {
        enabled: adminAuth.enabled,
        failClosed: true,
      },
      engines: {
        total: overview.engineCount,
        healthyOrSimulated: overview.healthyCount,
        degraded: overview.degradedCount,
        offline: overview.offlineCount,
        snapshots: overview.engines,
      },
      providers: {
        binancePublicRest: binanceStatus,
        yahooPublicChart: yahooStatus,
        offlineSimulator: "AVAILABLE",
      },
      persistence: {
        status: persistence.lastSaveError ? "FAILED" : persistence.lastLoadError ? "DEGRADED" : "HEALTHY",
        lastSaveAt: persistence.lastSaveAt,
        hasSaveError: Boolean(persistence.lastSaveError),
        hasLoadError: Boolean(persistence.lastLoadError),
        hasCorruptBackup: Boolean(persistence.corruptBackupPath),
      },
      database: {
        status: dbProbe.status,
        reachable: dbProbe.reachable,
        sizeBytes: dbProbe.sizeBytes,
      },
      auditChain: {
        valid: auditChain.intact,
        checkedCount: auditChain.checkedEntries,
        brokenAtId: auditChain.brokenAtId,
      },
      reconciliation: perf.reconciliation,
      api,
      memory: {
        rssMb: Number((mem.rss / (1024 * 1024)).toFixed(2)),
        heapUsedMb: Number((mem.heapUsed / (1024 * 1024)).toFixed(2)),
        heapTotalMb: Number((mem.heapTotal / (1024 * 1024)).toFixed(2)),
      },
      logs: getOpsLogger().stats(),
    };
  }

  getPublicHealth(registry: OmniverseRegistry, adminAuth: AdminAuthenticator) {
    const full = this.evaluate(registry, adminAuth);
    return {
      status: full.status,
      service: "OMNIVERSE TRADING",
      paperTradingOnly: true,
      killSwitchEngaged: full.killSwitchEngaged,
      authEnabled: full.auth.enabled,
      engineCount: full.engines.total,
      enginesDegraded: full.engines.degraded,
      enginesOffline: full.engines.offline,
      providers: full.providers,
      persistenceStatus: full.persistence.status,
      databaseStatus: full.database.status,
      auditChainValid: full.auditChain.valid,
      reconciled: full.reconciliation.reconciled,
      uptimeSeconds: full.uptimeSeconds,
      reasons: full.reasons,
      checkedAt: full.checkedAt,
    };
  }

  getAdminDiagnostics(registry: OmniverseRegistry, adminAuth: AdminAuthenticator) {
    const full = this.evaluate(registry, adminAuth);
    const config = getAdminConfigSummary(loadAndValidateOpsConfig(), adminAuth.enabled);
    return {
      ...full,
      config,
    };
  }
}

let singletonHealthMonitor: OperationalHealthMonitor | null = null;

export function getHealthMonitor(): OperationalHealthMonitor {
  if (!singletonHealthMonitor) {
    singletonHealthMonitor = new OperationalHealthMonitor();
  }
  return singletonHealthMonitor;
}
