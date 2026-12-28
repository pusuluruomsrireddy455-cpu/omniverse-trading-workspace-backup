import { logger } from "@opentrader/logger";
import { getPersistenceStatus, loadOmniverseState, saveOmniverseState } from "./persistence.js";
import { OmniDataEngine } from "./omni-data.js";
import { OmniQuantEngine } from "./omni-quant.js";
import { OmniIntelligenceEngine } from "./omni-intelligence.js";
import { OmniPredictEngine } from "./omni-predict.js";
import { OmniBacktestEngine } from "./omni-backtest.js";
import { OmniGuardEngine } from "./omni-guard.js";
import { OmniExecuteEngine } from "./omni-execute.js";
import { OmniPerformanceEngine } from "./omni-performance.js";
import type { EngineContract, EngineId, EngineSnapshot } from "./types.js";

export class OmniverseRegistry {
  readonly data: OmniDataEngine;
  readonly quant: OmniQuantEngine;
  readonly intelligence: OmniIntelligenceEngine;
  readonly predict: OmniPredictEngine;
  readonly backtest: OmniBacktestEngine;
  readonly guard: OmniGuardEngine;
  readonly execute: OmniExecuteEngine;
  readonly performance: OmniPerformanceEngine;

  private engines: EngineContract[];
  private persistEnabled: boolean;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(options?: { persist?: boolean }) {
    this.persistEnabled = options?.persist ?? true;
    const scheduleSave = () => this.schedulePersist();
    const persistImmediate = () => {
      if (this.saveTimer) {
        clearTimeout(this.saveTimer);
        this.saveTimer = null;
      }
      this.persistNow();
    };

    this.data = new OmniDataEngine();
    this.quant = new OmniQuantEngine();
    this.intelligence = new OmniIntelligenceEngine(this.quant, scheduleSave);
    this.predict = new OmniPredictEngine();
    this.backtest = new OmniBacktestEngine(this.quant, scheduleSave);
    this.guard = new OmniGuardEngine(persistImmediate);
    this.execute = new OmniExecuteEngine(this.data, this.guard, persistImmediate);
    this.performance = new OmniPerformanceEngine(this.execute, this.backtest, scheduleSave);

    this.engines = [
      this.data,
      this.intelligence,
      this.quant,
      this.predict,
      this.backtest,
      this.guard,
      this.execute,
      this.performance,
    ];

    if (this.persistEnabled) {
      this.hydrate();
    }
  }

  private hydrate() {
    const saved = loadOmniverseState();
    const pStatus = getPersistenceStatus();
    if (pStatus.lastLoadError) {
      logger.warn(`[OMNIVERSE] Failed to hydrate persisted state (${pStatus.lastLoadError}).`);
      if (pStatus.corruptBackupPath) {
        logger.warn(`[OMNIVERSE] Backed up unreadable state file to ${pStatus.corruptBackupPath}.`);
      }
      return;
    }
    if (!saved) return;
    this.guard.hydrate(saved.risk);
    this.execute.hydrate(saved.paper);
    if (saved.researchNotes) this.intelligence.hydrateNotes(saved.researchNotes);
    if (saved.journal) this.performance.hydrateJournal(saved.journal);
    if (saved.backtestHistory) this.backtest.hydrateHistory(saved.backtestHistory);
    logger.info("[OMNIVERSE] Hydrated persisted paper-trading & risk state.");
  }

  persistNow(): boolean {
    if (!this.persistEnabled) return true;
    const ok = saveOmniverseState({
      version: 1,
      paper: this.execute.exportState(),
      risk: {
        limits: this.guard.getLimits(),
        killSwitch: this.guard.getKillSwitch(),
        auditLog: this.guard.getAuditLog(200),
      },
      researchNotes: this.intelligence.getNotes(),
      journal: this.performance.getJournal(),
      backtestHistory: this.backtest.getHistory(),
    });
    if (!ok) {
      logger.warn(`[OMNIVERSE] Persistence write failed: ${getPersistenceStatus().lastSaveError ?? "unknown error"}`);
    }
    return ok;
  }

  flushPersist(): boolean {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    return this.persistNow();
  }

  dispose() {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
  }

  private schedulePersist() {
    if (!this.persistEnabled) return;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.persistNow();
    }, 150);
  }

  getEngine(id: EngineId): EngineContract | undefined {
    return this.engines.find((e) => e.id === id);
  }

  getAllSnapshots(): EngineSnapshot[] {
    return this.engines.map((e) => e.health());
  }

  getHealthOverview() {
    const snapshots = this.getAllSnapshots();
    const healthyCount = snapshots.filter((s) => s.status === "HEALTHY" || s.status === "SIMULATED").length;
    const degradedCount = snapshots.filter((s) => s.status === "DEGRADED").length;
    const offlineCount = snapshots.filter((s) => s.status === "OFFLINE").length;
    return {
      status: offlineCount > 0 ? "degraded" : "ok",
      paperTradingOnly: true,
      killSwitchEngaged: this.guard.getKillSwitch().engaged,
      divisions: ["PROPRIETARY_TRADING", "FINANCIAL_TECHNOLOGY"],
      engineCount: snapshots.length,
      healthyCount,
      degradedCount,
      offlineCount,
      persistence: getPersistenceStatus(),
      timestamp: Date.now(),
      engines: snapshots,
    };
  }
}

let singletonRegistry: OmniverseRegistry | null = null;

export function getOmniverseRegistry(): OmniverseRegistry {
  if (!singletonRegistry) {
    singletonRegistry = new OmniverseRegistry({ persist: true });
  }
  return singletonRegistry;
}
