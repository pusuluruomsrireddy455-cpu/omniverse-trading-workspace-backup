import { logger } from "@opentrader/logger";
import { AutonomousPipelineController, type PersistedPipelineState } from "./autonomous-pipeline.js";
import { BoardroomManager } from "./boardroom/manager.js";
import type { PersistedBoardroomState } from "./boardroom/types.js";
import { BrokerConnectionManager } from "./brokers/manager.js";
import { IndiaPaperPortfolioManager, type IndiaPaperPortfolioState } from "./india-paper.js";
import { MarketSchedulerService, type PersistedSchedulerState } from "./market-scheduler.js";
import { TradingModeGateService } from "./trading-mode/trading-mode-gate.js";
import { BrokerApiVaultService } from "./vault/broker-api-vault.js";
import { ApiManagementCentre } from "./integrations/api-management-centre.js";
import { BoardroomLiveManager } from "./boardroom/live-room.js";
import { PaperAutomationController } from "./paper-automation.js";
import { getPersistenceStatus, loadOmniverseState, saveOmniverseState } from "./persistence.js";
import { OmniDataEngine } from "./omni-data.js";
import { OmniQuantEngine } from "./omni-quant.js";
import { OmniIntelligenceEngine } from "./omni-intelligence.js";
import { OmniPredictEngine } from "./omni-predict.js";
import { OmniBacktestEngine } from "./omni-backtest.js";
import { OmniGuardEngine } from "./omni-guard.js";
import { OmniExecuteEngine } from "./omni-execute.js";
import { OmniPerformanceEngine } from "./omni-performance.js";
import { CopyStrategyCentre, type PersistedCopyStrategyState } from "./copy-strategy.js";
import { FinancialDocumentAnalysisService, type PersistedFinancialDocumentsState } from "./products/financial-document-service.js";
import { getOpsLogger } from "./ops/structured-logger.js";
import type {
  EngineContract,
  EngineControlAction,
  EngineDetailsSnapshot,
  EngineDiagnosticCheck,
  EngineDiagnosticResult,
  EngineId,
  EngineLogEntry,
  EngineSnapshot,
} from "./types.js";

export const ENGINE_DEPENDENCY_MAP: Record<EngineId, EngineId[]> = {
  OMNI_DATA: [],
  OMNI_INTELLIGENCE: ["OMNI_DATA", "OMNI_QUANT"],
  OMNI_QUANT: ["OMNI_DATA"],
  OMNI_PREDICT: ["OMNI_DATA", "OMNI_QUANT"],
  OMNI_BACKTEST: ["OMNI_DATA", "OMNI_QUANT"],
  OMNI_GUARD: [],
  OMNI_EXECUTE: ["OMNI_DATA", "OMNI_GUARD"],
  OMNI_PERFORMANCE: ["OMNI_EXECUTE", "OMNI_BACKTEST"],
};

export function getEngineDependents(id: EngineId): EngineId[] {
  return (Object.keys(ENGINE_DEPENDENCY_MAP) as EngineId[]).filter((candidate) =>
    ENGINE_DEPENDENCY_MAP[candidate].includes(id),
  );
}

export class OmniverseRegistry {
  readonly data: OmniDataEngine;
  readonly quant: OmniQuantEngine;
  readonly intelligence: OmniIntelligenceEngine;
  readonly predict: OmniPredictEngine;
  readonly backtest: OmniBacktestEngine;
  readonly guard: OmniGuardEngine;
  readonly execute: OmniExecuteEngine;
  readonly performance: OmniPerformanceEngine;
  readonly brokers: BrokerConnectionManager;
  readonly indiaPaper: IndiaPaperPortfolioManager;
  readonly automation: PaperAutomationController;
  readonly boardroom: BoardroomManager;
  readonly pipeline: AutonomousPipelineController;
  readonly scheduler: MarketSchedulerService;
  readonly tradingMode: TradingModeGateService;
  readonly apiVault: BrokerApiVaultService;
  readonly integrations: ApiManagementCentre;
  readonly boardroomLive: BoardroomLiveManager;
  readonly copyStrategy: CopyStrategyCentre;
  readonly financialDocs: FinancialDocumentAnalysisService;

  private indiaWatchlist: string[] = ["NIFTY50", "BANKNIFTY", "RELIANCE.NS", "TCS.NS", "HDFCBANK.NS", "NIFTYBEES.NS"];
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

    this.integrations = new ApiManagementCentre();
    const mergedEnvGetter = () => this.integrations.getMergedRuntimeEnv();
    this.data = new OmniDataEngine({ envGetter: mergedEnvGetter });
    this.quant = new OmniQuantEngine();
    this.intelligence = new OmniIntelligenceEngine(this.quant, scheduleSave);
    this.predict = new OmniPredictEngine();
    this.backtest = new OmniBacktestEngine(this.quant, scheduleSave);
    this.guard = new OmniGuardEngine(persistImmediate);
    this.execute = new OmniExecuteEngine(this.data, this.guard, persistImmediate);
    this.performance = new OmniPerformanceEngine(this.execute, this.backtest, scheduleSave);
    this.brokers = new BrokerConnectionManager({ envGetter: mergedEnvGetter });
    this.data.setBrokerQuoteHook((instrument) => this.brokers.tryFetchIndianQuote(instrument));
    this.indiaPaper = new IndiaPaperPortfolioManager(this.data, this.guard, persistImmediate);
    this.automation = new PaperAutomationController();
    this.boardroom = new BoardroomManager(persistImmediate);
    this.pipeline = new AutonomousPipelineController(persistImmediate);
    this.scheduler = new MarketSchedulerService(persistImmediate);
    this.tradingMode = new TradingModeGateService();
    this.apiVault = new BrokerApiVaultService();
    this.boardroomLive = new BoardroomLiveManager(scheduleSave);
    this.copyStrategy = new CopyStrategyCentre(this.data, this.quant, this.backtest, this.execute, persistImmediate);
    this.financialDocs = new FinancialDocumentAnalysisService(persistImmediate);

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
    this.scheduler.attachRegistry(this);
  }

  getIndiaWatchlist(): string[] {
    return [...this.indiaWatchlist];
  }

  setIndiaWatchlist(symbols: string[]) {
    const cleaned = symbols
      .filter((s): s is string => typeof s === "string" && Boolean(this.data.getInstrument(s)))
      .slice(0, 30);
    if (cleaned.length > 0) this.indiaWatchlist = Array.from(new Set(cleaned));
  }

  addToIndiaWatchlist(symbol: string): { ok: boolean; watchlist: string[]; error?: string } {
    const inst = this.data.getInstrument(symbol);
    if (!inst || inst.marketClass !== "NSE_BSE") {
      return { ok: false, watchlist: this.getIndiaWatchlist(), error: `Unsupported Indian instrument: ${symbol}` };
    }
    const key = inst.symbol;
    if (!this.indiaWatchlist.includes(key)) {
      if (this.indiaWatchlist.length >= 30) {
        return { ok: false, watchlist: this.getIndiaWatchlist(), error: "Watchlist limit (30 symbols) reached." };
      }
      this.indiaWatchlist.push(key);
      this.schedulePersist();
    }
    return { ok: true, watchlist: this.getIndiaWatchlist() };
  }

  removeFromIndiaWatchlist(symbol: string): { ok: boolean; watchlist: string[] } {
    const upper = symbol.trim().toUpperCase();
    this.indiaWatchlist = this.indiaWatchlist.filter((s) => s.toUpperCase() !== upper);
    this.schedulePersist();
    return { ok: true, watchlist: this.getIndiaWatchlist() };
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
    if (saved.indiaPortfolios) {
      this.indiaPaper.hydrate(saved.indiaPortfolios as Record<string, IndiaPaperPortfolioState>);
    }
    if (Array.isArray(saved.indiaWatchlist)) {
      this.setIndiaWatchlist(saved.indiaWatchlist);
    }
    if (saved.boardroom) {
      this.boardroom.hydrate(saved.boardroom as Partial<PersistedBoardroomState>);
    }
    if (saved.boardroomLiveHistory) {
      this.boardroomLive.hydrate(saved.boardroomLiveHistory);
    }
    if (saved.autonomousPipeline) {
      this.pipeline.hydrate(saved.autonomousPipeline as Partial<PersistedPipelineState>);
    }
    if (saved.marketScheduler) {
      this.scheduler.hydrate(saved.marketScheduler as Partial<PersistedSchedulerState>);
    }
    if (saved.copyStrategies) {
      this.copyStrategy.hydrate(saved.copyStrategies as Partial<PersistedCopyStrategyState>);
    }
    if (saved.financialDocuments) {
      this.financialDocs.hydrate(saved.financialDocuments as Partial<PersistedFinancialDocumentsState>);
    }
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
      indiaPortfolios: this.indiaPaper?.exportState(),
      indiaWatchlist: this.indiaWatchlist,
      boardroom: this.boardroom?.exportState(),
      boardroomLiveHistory: this.boardroomLive?.exportState(),
      autonomousPipeline: this.pipeline?.exportState(),
      marketScheduler: this.scheduler?.exportState(),
      copyStrategies: this.copyStrategy?.exportState(),
      financialDocuments: this.financialDocs?.exportState(),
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
    this.scheduler.shutdown();
    void this.data.globalRouter.store.disconnect();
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
    return this.engines.map((e) => ({
      ...e.health(),
      dependencies: ENGINE_DEPENDENCY_MAP[e.id] ?? [],
    }));
  }

  getHealthOverview() {
    const snapshots = this.getAllSnapshots();
    const healthyCount = snapshots.filter((s) => s.status === "HEALTHY" || s.status === "SIMULATED").length;
    const degradedCount = snapshots.filter((s) => s.status === "DEGRADED").length;
    const offlineCount = snapshots.filter((s) => s.status === "OFFLINE").length;
    const stoppedCount = snapshots.filter((s) => s.operationalState === "STOPPED").length;
    const runningCount = snapshots.filter((s) => s.operationalState !== "STOPPED" && s.status !== "OFFLINE").length;
    const networkHealthPct = snapshots.length > 0 ? Math.round((healthyCount / snapshots.length) * 100) : 0;
    return {
      status: offlineCount > 0 || degradedCount > 0 ? "degraded" : "ok",
      paperTradingOnly: true,
      PAPER_TRADING_ONLY: true,
      LIVE_TRADING_ENABLED: false,
      BROKER_CONNECTED: this.brokers.listStatuses().some((b) => b.connectionState === "CONNECTED"),
      killSwitchEngaged: this.guard.getKillSwitch().engaged,
      divisions: ["PROPRIETARY_TRADING", "FINANCIAL_TECHNOLOGY"],
      engineCount: snapshots.length,
      healthyCount,
      degradedCount,
      offlineCount,
      runningCount,
      stoppedCount,
      networkHealthPct,
      persistence: getPersistenceStatus(),
      timestamp: Date.now(),
      engines: snapshots,
    };
  }

  getEngineDetails(id: EngineId): EngineDetailsSnapshot | null {
    const engine = this.getEngine(id);
    if (!engine) return null;
    const deps = ENGINE_DEPENDENCY_MAP[id] ?? [];
    const dependents = getEngineDependents(id);
    if (engine.getDetails) {
      return engine.getDetails(deps, dependents);
    }
    const snap = engine.health();
    return {
      ...snap,
      operationalState: snap.operationalState ?? "RUNNING",
      criticalProtected: Boolean(engine.criticalProtected),
      dependencies: deps,
      dependentEngines: dependents,
      startedAt: snap.startedAt ?? snap.lastUpdated,
      lastHeartbeatAt: snap.lastHeartbeatAt ?? snap.lastUpdated,
      lastDiagnosticAt: snap.lastDiagnosticAt ?? null,
      lastDiagnosticSummary: snap.lastDiagnosticSummary ?? null,
      lastDiagnostic: null,
      executionHistory: [],
      recentLogs: [],
      supportedControls: snap.supportedControls ?? ["HEALTH_CHECK"],
      safetyNotice: null,
    };
  }

  getAggregatedEngineLogs(
    limit = 80,
    filterEngineId?: EngineId,
  ): Array<EngineLogEntry & { engineId: EngineId; engineCode: string; engineName: string }> {
    const list: Array<EngineLogEntry & { engineId: EngineId; engineCode: string; engineName: string }> = [];
    for (const eng of this.engines) {
      if (filterEngineId && eng.id !== filterEngineId) continue;
      const entries = eng.getRecentLogs ? eng.getRecentLogs(30) : [];
      for (const entry of entries) {
        list.push({
          ...entry,
          engineId: eng.id,
          engineCode: eng.code,
          engineName: eng.name,
        });
      }
    }
    list.sort((a, b) => b.timestamp - a.timestamp);
    return list.slice(0, Math.max(1, Math.min(200, limit)));
  }

  private buildExtraChecksForEngine(id: EngineId): EngineDiagnosticCheck[] {
    if (id === "OMNI_DATA") {
      const instCount = this.data.listInstruments().length;
      return [
        {
          name: "Instrument Catalog",
          ok: instCount > 0,
          detail: `${instCount} registered instruments across India, Global, Crypto, Forex & Commodities`,
        },
      ];
    }
    if (id === "OMNI_GUARD") {
      const ks = this.guard.getKillSwitch();
      return [
        {
          name: "Safety Lock & Kill Switch",
          ok: !ks.engaged,
          detail: ks.engaged
            ? `Kill Switch ENGAGED: ${ks.reason || "manual halt"}`
            : "Kill switch released · Risk limits actively enforced",
        },
      ];
    }
    if (id === "OMNI_EXECUTE") {
      const pf = this.execute.getSnapshot();
      return [
        {
          name: "Paper Execution Lock",
          ok: true,
          detail: `PAPER_TRADING_ONLY=true · ${pf.orders.length} paper orders · ${pf.positions.length} open positions`,
        },
      ];
    }
    return [];
  }

  healthCheckAll(actor = "Admin") {
    const checkedAt = Date.now();
    const results: EngineDiagnosticResult[] = [];
    for (const eng of this.engines) {
      const extraChecks = this.buildExtraChecksForEngine(eng.id);
      if (eng.runHealthCheck) {
        results.push(eng.runHealthCheck(extraChecks));
      } else {
        const snap = eng.health();
        results.push({
          engineId: eng.id,
          code: eng.code,
          name: eng.name,
          status: snap.status,
          operationalState: snap.operationalState ?? "RUNNING",
          ok: snap.status === "HEALTHY" || snap.status === "SIMULATED",
          latencyMs: snap.lastLatencyMs ?? 0.1,
          checkedAt,
          heartbeatAt: snap.lastHeartbeatAt ?? checkedAt,
          criticalProtected: Boolean(eng.criticalProtected),
          summary: `Status: ${snap.status}`,
          checks: extraChecks,
        });
      }
    }
    const overview = this.getHealthOverview();
    const passedCount = results.filter((r) => r.ok).length;
    getOpsLogger().log({
      level: passedCount === results.length ? "INFO" : "WARN",
      category: "SYSTEM",
      event: "ENGINES_HEALTH_CHECK_ALL",
      message: `${actor} ran live health checks across all ${results.length} engines (${passedCount}/${results.length} passed, networkHealth=${overview.networkHealthPct}%).`,
    });
    return {
      checkedAt,
      passedCount,
      failedCount: results.length - passedCount,
      results,
      overview,
    };
  }

  startAllSupported(actor: string) {
    const actions: Array<{ engineId: EngineId; code: string; name: string; ok: boolean; changed: boolean; message: string }> = [];
    for (const eng of this.engines) {
      if (eng.startEngine) {
        const res = eng.startEngine(actor);
        actions.push({
          engineId: eng.id,
          code: eng.code,
          name: eng.name,
          ok: res.ok,
          changed: res.changed,
          message: res.message,
        });
      }
    }
    const startedCount = actions.filter((a) => a.changed).length;
    const overview = this.getHealthOverview();
    getOpsLogger().log({
      level: "INFO",
      category: "SYSTEM",
      event: "ENGINES_START_ALL",
      message: `${actor} executed START ALL (${startedCount} engine(s) transitioned to RUNNING, ${overview.healthyCount}/${overview.engineCount} nominal).`,
    });
    return {
      ok: true,
      startedCount,
      actions,
      message:
        startedCount > 0
          ? `Started ${startedCount} engine(s). ${overview.healthyCount}/${overview.engineCount} engines nominal.`
          : `All ${overview.engineCount} engines were already running; heartbeats refreshed.`,
      overview,
    };
  }

  stopAllSafe(actor: string, reason?: string) {
    const stoppedEngines: EngineId[] = [];
    const protectedEngines: EngineId[] = [];
    const actions: Array<{
      engineId: EngineId;
      code: string;
      name: string;
      ok: boolean;
      blocked?: boolean;
      changed: boolean;
      message: string;
    }> = [];

    for (const eng of this.engines) {
      if (eng.stopEngine) {
        const res = eng.stopEngine(actor, reason);
        if (res.blocked) {
          protectedEngines.push(eng.id);
        } else if (res.ok) {
          stoppedEngines.push(eng.id);
        }
        actions.push({
          engineId: eng.id,
          code: eng.code,
          name: eng.name,
          ok: res.ok,
          blocked: res.blocked,
          changed: res.changed,
          message: res.message,
        });
      }
    }

    // Safely pause automated market scanner if running while keeping state persisted
    let schedulerPaused = false;
    if (this.scheduler.getStatus().status === "RUNNING") {
      const pauseRes = this.scheduler.control("pause", this);
      schedulerPaused = pauseRes.ok;
    }

    const overview = this.getHealthOverview();
    const safetyNotice =
      "OMNI GUARD (E6) remains permanently active and protected to enforce paper-only and risk safeguards.";
    getOpsLogger().log({
      level: "WARN",
      category: "SYSTEM",
      event: "ENGINES_STOP_ALL_SAFE",
      message: `${actor} executed STOP ALL: stopped ${stoppedEngines.length} non-critical engines; protected [${protectedEngines.join(", ")}] remained active.${schedulerPaused ? " Market scheduler paused." : ""}`,
    });

    return {
      ok: true,
      stoppedEngines,
      protectedEngines,
      schedulerPaused,
      safetyNotice,
      actions,
      message: `Stopped ${stoppedEngines.length} stoppable engine(s). ${safetyNotice}`,
      overview,
    };
  }

  controlEngine(id: EngineId, action: EngineControlAction, actor: string, reason?: string) {
    const engine = this.getEngine(id);
    if (!engine) {
      return {
        ok: false,
        code: "ENGINE_NOT_FOUND",
        message: `Engine ${id} not found.`,
        engine: null,
        overview: this.getHealthOverview(),
      };
    }

    if (action === "HEALTH_CHECK") {
      const extraChecks = this.buildExtraChecksForEngine(id);
      const diagnostic = engine.runHealthCheck ? engine.runHealthCheck(extraChecks) : null;
      const details = this.getEngineDetails(id);
      getOpsLogger().log({
        level: diagnostic?.ok ? "INFO" : "WARN",
        category: "SYSTEM",
        event: "ENGINE_HEALTH_CHECK",
        message: `${actor} checked ${engine.code} ${engine.name}: ${diagnostic?.summary ?? "checked"}.`,
      });
      return {
        ok: true,
        action,
        diagnostic,
        message: diagnostic?.summary ?? `${engine.name} health check completed.`,
        engine: details,
        overview: this.getHealthOverview(),
      };
    }

    if (action === "START") {
      const res = engine.startEngine
        ? engine.startEngine(actor)
        : { ok: false, changed: false, message: "Engine does not support START." };
      getOpsLogger().log({
        level: "INFO",
        category: "SYSTEM",
        event: "ENGINE_START",
        message: res.message,
      });
      return {
        ok: res.ok,
        action,
        changed: res.changed,
        message: res.message,
        engine: this.getEngineDetails(id),
        overview: this.getHealthOverview(),
      };
    }

    if (action === "STOP") {
      const res = engine.stopEngine
        ? engine.stopEngine(actor, reason)
        : { ok: false, changed: false, blocked: true, code: "UNSUPPORTED", message: "Engine does not support STOP." };
      getOpsLogger().log({
        level: res.ok ? "WARN" : "ERROR",
        category: "SYSTEM",
        event: res.blocked ? "ENGINE_STOP_BLOCKED" : "ENGINE_STOP",
        message: res.message,
      });
      const dependents = getEngineDependents(id);
      return {
        ok: res.ok,
        action,
        blocked: res.blocked,
        code: res.code,
        changed: res.changed,
        affectedDependents: res.ok ? dependents : [],
        message: res.message,
        engine: this.getEngineDetails(id),
        overview: this.getHealthOverview(),
      };
    }

    // RESET_TELEMETRY
    const res = engine.resetTelemetry
      ? engine.resetTelemetry(actor)
      : { ok: false, message: "Engine does not support RESET_TELEMETRY." };
    getOpsLogger().log({
      level: "INFO",
      category: "SYSTEM",
      event: "ENGINE_TELEMETRY_RESET",
      message: res.message,
    });
    return {
      ok: res.ok,
      action,
      message: res.message,
      engine: this.getEngineDetails(id),
      overview: this.getHealthOverview(),
    };
  }

  getCommandCentreOverview(opsContext?: { backendStatus?: string; databaseOk?: boolean; uptimeSec?: number }) {
    const overview = this.getHealthOverview();
    const guardSnap = this.guard.health();
    const dataSnap = this.data.health();
    const schedulerStatus = this.scheduler.getStatus();
    const persistence = overview.persistence;
    const allHealthy =
      overview.healthyCount === overview.engineCount &&
      overview.degradedCount === 0 &&
      overview.offlineCount === 0 &&
      !overview.killSwitchEngaged;

    const operationalHeadline = overview.killSwitchEngaged
      ? "KILL SWITCH ENGAGED · ORDERS HALTED"
      : overview.stoppedCount > 0
      ? `${overview.runningCount}/${overview.engineCount} ENGINES ACTIVE · ${overview.stoppedCount} STOPPED`
      : overview.degradedCount > 0 || overview.offlineCount > 0
      ? `DEGRADED · ${overview.healthyCount}/${overview.engineCount} NOMINAL`
      : "EIGHT-ENGINE COMMAND CENTRE · ALL 8 ENGINES NOMINAL";

    return {
      ...overview,
      operationalHeadline,
      allHealthy,
      systemStatus: {
        backend: opsContext?.backendStatus === "DEGRADED" ? "DEGRADED" : "ONLINE",
        database: (opsContext?.databaseOk ?? persistence.ok) ? "CONNECTED" : "DEGRADED",
        dataFeeds:
          dataSnap.operationalState === "STOPPED"
            ? "STOPPED"
            : dataSnap.status === "DEGRADED"
            ? "DEGRADED"
            : "ACTIVE",
        riskEngine: guardSnap.status === "OFFLINE" ? "OFFLINE" : "ACTIVE",
        omniGuard: overview.killSwitchEngaged ? "KILL_SWITCH" : "ARMED",
        scheduler: schedulerStatus.status,
        uptimeSec: opsContext?.uptimeSec ?? Math.round(process.uptime()),
      },
      tradingMode: {
        paperTradingOnly: true,
        liveTradingEnabled: false,
        label: "PAPER TRADING ONLY",
        detail: "Real Money Trading Disabled",
      },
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
