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
      PAPER_TRADING_ONLY: true,
      LIVE_TRADING_ENABLED: false,
      BROKER_CONNECTED: this.brokers.listStatuses().some((b) => b.connectionState === "CONNECTED"),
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
