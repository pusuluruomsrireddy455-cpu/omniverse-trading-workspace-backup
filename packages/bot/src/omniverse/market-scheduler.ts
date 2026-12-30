import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { detectGlobalMarketSession } from "./global/normalizer.js";
import { getIndianMarketSession } from "./india-market.js";
import type { OmniverseRegistry } from "./registry.js";
import type { DataProvenance } from "./types.js";

export type SchedulerState = "RUNNING" | "PAUSED" | "STOPPED";
export type MarketGroup = "INDIA" | "GLOBAL" | "CRYPTO";

export type AlertSeverity = "INFO" | "WARN" | "CRITICAL";
export type AlertCategory =
  | "MARKET_MOVE"
  | "SCANNER_FAILURE"
  | "PROVIDER_OUTAGE"
  | "STALE_DATA"
  | "RISK_WARNING"
  | "KILL_SWITCH"
  | "ENGINE_FAILURE"
  | "PAPER_DECISION"
  | "ORDER_REJECTION"
  | "DAILY_DRAWDOWN_WARNING"
  | "BACKUP_FAILURE"
  | "REPORT_READY"
  | "SCHEDULER_RECOVERY";

export interface SystemAlert {
  id: string;
  timestamp: number;
  isoTime: string;
  severity: AlertSeverity;
  category: AlertCategory;
  title: string;
  message: string;
  symbol?: string;
  acknowledged: boolean;
}

export interface MarketScanTargetResult {
  market: MarketGroup;
  symbol: string;
  marketStatus: string;
  provider: string;
  provenance: DataProvenance;
  price: number | null;
  decisionId: string | null;
  outcome: string;
  durationMs: number;
  error?: string;
}

export interface ScanRunRecord {
  scanId: string;
  trigger: "SCHEDULED" | "MANUAL" | "RECOVERY";
  startedAt: number;
  completedAt: number;
  durationMs: number;
  status: "SUCCESS" | "PARTIAL" | "FAILED" | "SKIPPED";
  summary: string;
  targets: MarketScanTargetResult[];
  errorCount: number;
  dataMode: "auto" | "simulated";
}

export interface SchedulerConfig {
  indiaIntervalSec: number;
  globalIntervalSec: number;
  cryptoIntervalSec: number;
  dataMode: "auto" | "simulated";
  maxRetries: number;
  providerTimeoutMs: number;
  globalSymbols: string[];
  cryptoSymbols: string[];
}

export interface DeadLetterJob {
  id: string;
  failedAt: number;
  scanId: string;
  symbol: string;
  market: MarketGroup;
  error: string;
  attempts: number;
  resolved: boolean;
}

export interface PersistedSchedulerState {
  status: SchedulerState;
  config: SchedulerConfig;
  lastSuccessfulScanAt: number | null;
  lastFailedScanAt: number | null;
  lastScanAt: number | null;
  nextScheduledScanAt: number | null;
  totalScans: number;
  successfulScans: number;
  failedScans: number;
  missedRunsRecovered: number;
  consecutiveFailures: number;
  backoffUntil: number | null;
  lastHeartbeatAt?: number | null;
  lastReconciliationAt?: number | null;
  deadLetters?: DeadLetterJob[];
  scanHistory: ScanRunRecord[];
  alerts: SystemAlert[];
}

const DEFAULT_CONFIG: SchedulerConfig = {
  indiaIntervalSec: 300, // 5 min
  globalIntervalSec: 900, // 15 min
  cryptoIntervalSec: 180, // 3 min (24/7)
  dataMode: "auto",
  maxRetries: 2,
  providerTimeoutMs: 12_000,
  globalSymbols: ["AAPL", "MSFT"],
  cryptoSymbols: ["BTC/USDT", "ETH/USDT"],
};

const LEASE_TTL_MS = 120_000;
const BASE_BACKOFF_SEC = 30;
const MAX_BACKOFF_SEC = 3_600;
const MIN_INTERVAL_SEC = 30;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout after ${timeoutMs}ms (${label})`)), timeoutMs);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function getLockFilePath(): string {
  const statePath = process.env.OMNIVERSE_STATE_PATH?.trim();
  const dir = statePath ? path.dirname(path.resolve(statePath)) : process.cwd();
  return path.join(dir, "scheduler-lock.json");
}

/**
 * Persistent backend 24/7 market-tracking scheduler.
 * - Independent of frontend browsers / open tabs / iPhone screen state.
 * - Defaults strictly to PAUSED until owner explicitly starts it.
 * - Uses atomic lease-lock file (scheduler-lock.json) + in-process mutex to avoid duplicate/overlapping runs.
 * - Bounded retries, exponential backoff, provider timeouts, restart recovery, and graceful shutdown.
 * - Strictly PAPER_TRADING_ONLY=true (never executes real-money orders).
 */
export class MarketSchedulerService {
  private status: SchedulerState = "PAUSED";
  private config: SchedulerConfig = { ...DEFAULT_CONFIG };
  private lastSuccessfulScanAt: number | null = null;
  private lastFailedScanAt: number | null = null;
  private lastScanAt: number | null = null;
  private nextScheduledScanAt: number | null = null;
  private totalScans = 0;
  private successfulScans = 0;
  private failedScans = 0;
  private missedRunsRecovered = 0;
  private consecutiveFailures = 0;
  private backoffUntil: number | null = null;
  private lastHeartbeatAt: number | null = Date.now();
  private lastReconciliationAt: number | null = null;
  private deadLetters: DeadLetterJob[] = [];
  private scanHistory: ScanRunRecord[] = [];
  private alerts: SystemAlert[] = [];

  private activeRunId: string | null = null;
  private activeRunStartedAt: number | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private registryRef: OmniverseRegistry | null = null;
  private disposed = false;
  private lastMarketNext: Record<MarketGroup, number> = { INDIA: 0, GLOBAL: 0, CRYPTO: 0 };

  constructor(private onStateChange?: () => void) {}

  attachRegistry(registry: OmniverseRegistry) {
    this.registryRef = registry;
    this.lastHeartbeatAt = Date.now();
    this.lastReconciliationAt = Date.now();
    if (this.status === "RUNNING" && !this.disposed) {
      this.checkMissedRunAndArm();
    }
  }

  exportState(): PersistedSchedulerState {
    return {
      status: this.status,
      config: { ...this.config },
      lastSuccessfulScanAt: this.lastSuccessfulScanAt,
      lastFailedScanAt: this.lastFailedScanAt,
      lastScanAt: this.lastScanAt,
      nextScheduledScanAt: this.nextScheduledScanAt,
      totalScans: this.totalScans,
      successfulScans: this.successfulScans,
      failedScans: this.failedScans,
      missedRunsRecovered: this.missedRunsRecovered,
      consecutiveFailures: this.consecutiveFailures,
      backoffUntil: this.backoffUntil,
      lastHeartbeatAt: this.lastHeartbeatAt,
      lastReconciliationAt: this.lastReconciliationAt,
      deadLetters: this.deadLetters.slice(0, 50),
      scanHistory: this.scanHistory.slice(0, 60),
      alerts: this.alerts.slice(0, 100),
    };
  }

  hydrate(saved?: Partial<PersistedSchedulerState>) {
    if (!saved || typeof saved !== "object") return;
    if (saved.status === "RUNNING" || saved.status === "PAUSED" || saved.status === "STOPPED") {
      this.status = saved.status;
    }
    if (saved.config && typeof saved.config === "object") {
      this.config = this.sanitizeConfig(saved.config);
    }
    this.lastSuccessfulScanAt = typeof saved.lastSuccessfulScanAt === "number" ? saved.lastSuccessfulScanAt : null;
    this.lastFailedScanAt = typeof saved.lastFailedScanAt === "number" ? saved.lastFailedScanAt : null;
    this.lastScanAt = typeof saved.lastScanAt === "number" ? saved.lastScanAt : null;
    this.nextScheduledScanAt = typeof saved.nextScheduledScanAt === "number" ? saved.nextScheduledScanAt : null;
    this.totalScans = Number.isFinite(saved.totalScans) ? Number(saved.totalScans) : 0;
    this.successfulScans = Number.isFinite(saved.successfulScans) ? Number(saved.successfulScans) : 0;
    this.failedScans = Number.isFinite(saved.failedScans) ? Number(saved.failedScans) : 0;
    this.missedRunsRecovered = Number.isFinite(saved.missedRunsRecovered) ? Number(saved.missedRunsRecovered) : 0;
    this.consecutiveFailures = Number.isFinite(saved.consecutiveFailures) ? Number(saved.consecutiveFailures) : 0;
    this.backoffUntil = typeof saved.backoffUntil === "number" ? saved.backoffUntil : null;
    this.lastHeartbeatAt = typeof saved.lastHeartbeatAt === "number" ? saved.lastHeartbeatAt : Date.now();
    this.lastReconciliationAt = typeof saved.lastReconciliationAt === "number" ? saved.lastReconciliationAt : null;
    if (Array.isArray(saved.deadLetters)) this.deadLetters = saved.deadLetters.slice(0, 50);
    if (Array.isArray(saved.scanHistory)) this.scanHistory = saved.scanHistory.slice(0, 60);
    if (Array.isArray(saved.alerts)) this.alerts = saved.alerts.slice(0, 100);
  }

  private sanitizeConfig(patch: Partial<SchedulerConfig>): SchedulerConfig {
    const clamp = (v: unknown, fallback: number) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(MIN_INTERVAL_SEC, Math.min(86_400, Math.round(n))) : fallback;
    };
    return {
      indiaIntervalSec: clamp(patch.indiaIntervalSec, this.config.indiaIntervalSec),
      globalIntervalSec: clamp(patch.globalIntervalSec, this.config.globalIntervalSec),
      cryptoIntervalSec: clamp(patch.cryptoIntervalSec, this.config.cryptoIntervalSec),
      dataMode: patch.dataMode === "simulated" ? "simulated" : patch.dataMode === "auto" ? "auto" : this.config.dataMode,
      maxRetries: Math.max(0, Math.min(5, Math.round(Number(patch.maxRetries ?? this.config.maxRetries) || 0))),
      providerTimeoutMs: Math.max(
        2_000,
        Math.min(30_000, Math.round(Number(patch.providerTimeoutMs ?? this.config.providerTimeoutMs) || 12_000)),
      ),
      globalSymbols: Array.isArray(patch.globalSymbols)
        ? patch.globalSymbols.filter((s): s is string => typeof s === "string" && s.trim().length > 0).slice(0, 10)
        : this.config.globalSymbols,
      cryptoSymbols: Array.isArray(patch.cryptoSymbols)
        ? patch.cryptoSymbols.filter((s): s is string => typeof s === "string" && s.trim().length > 0).slice(0, 10)
        : this.config.cryptoSymbols,
    };
  }

  emitAlert(input: {
    severity: AlertSeverity;
    category: AlertCategory;
    title: string;
    message: string;
    symbol?: string;
  }): SystemAlert {
    const now = Date.now();
    const alert: SystemAlert = {
      id: `alt_${crypto.randomUUID().slice(0, 8)}`,
      timestamp: now,
      isoTime: new Date(now).toISOString(),
      severity: input.severity,
      category: input.category,
      title: input.title,
      message: input.message,
      symbol: input.symbol,
      acknowledged: false,
    };
    this.alerts.unshift(alert);
    if (this.alerts.length > 100) this.alerts.length = 100;
    this.onStateChange?.();
    if (input.severity === "CRITICAL" && this.registryRef?.integrations) {
      void this.registryRef.integrations
        .dispatchNotification({
          severity: "CRITICAL",
          title: input.title,
          message: input.message,
        })
        .catch(() => {
          // Best-effort outbound notification; alert remains persisted locally
        });
    }
    return alert;
  }

  listAlerts(
    limit = 40,
    filters?: { severity?: AlertSeverity; category?: AlertCategory },
  ): SystemAlert[] {
    let items = this.alerts;
    if (filters?.severity) items = items.filter((a) => a.severity === filters.severity);
    if (filters?.category) items = items.filter((a) => a.category === filters.category);
    return items.slice(0, Math.min(100, Math.max(1, limit)));
  }

  detectStalledRun(nowMs = Date.now()): boolean {
    if (this.activeRunId && this.activeRunStartedAt && nowMs - this.activeRunStartedAt > LEASE_TTL_MS) {
      const stalledId = this.activeRunId;
      this.activeRunId = null;
      this.activeRunStartedAt = null;
      this.releaseLock();
      this.emitAlert({
        severity: "CRITICAL",
        category: "SCANNER_FAILURE",
        title: `Stalled scan recovered (${stalledId})`,
        message: `Scan ${stalledId} exceeded lease TTL (${Math.round(LEASE_TTL_MS / 1000)}s) and was safely cleared.`,
      });
      return true;
    }
    return false;
  }

  acknowledgeAlert(id: string): boolean {
    const found = this.alerts.find((a) => a.id === id);
    if (!found) return false;
    found.acknowledged = true;
    this.onStateChange?.();
    return true;
  }

  acknowledgeAllAlerts(): number {
    let count = 0;
    for (const a of this.alerts) {
      if (!a.acknowledged) {
        a.acknowledged = true;
        count += 1;
      }
    }
    if (count > 0) this.onStateChange?.();
    return count;
  }

  listDeadLetters(): DeadLetterJob[] {
    return this.deadLetters.slice(0, 50);
  }

  resolveDeadLetter(id: string): boolean {
    const found = this.deadLetters.find((d) => d.id === id);
    if (!found) return false;
    found.resolved = true;
    this.onStateChange?.();
    return true;
  }

  detectHostingCapability() {
    const explicitAlwaysOn = (process.env.ALWAYS_ON_HOST || "").trim().toLowerCase() === "true";
    const isCloudRun = Boolean(process.env.K_SERVICE || process.env.CLOUD_RUN_JOB);
    const deploymentEnvironment = explicitAlwaysOn
      ? "DEDICATED_ALWAYS_ON_HOST"
      : isCloudRun
        ? "SERVERLESS_SCALE_TO_ZERO_CLOUD_RUN"
        : "SINGLE_PROCESS_CONTAINER_OR_LOCAL";

    return {
      alwaysOnGuaranteed: explicitAlwaysOn,
      deploymentEnvironment,
      isServerlessScaleToZero: isCloudRun && !explicitAlwaysOn,
      honestDisclosure: explicitAlwaysOn
        ? "ALWAYS_ON_HOST=true configured. Scheduler timers run continuously inside this backend process."
        : isCloudRun
          ? "NOT GUARANTEED 24/7: Running inside a scale-to-zero Cloud Run container. Background timers pause when the container scales down or restarts. Deploy to a dedicated always-on VM/worker with ALWAYS_ON_HOST=true (or an external Cloud Scheduler trigger) for continuous 24/7 scanning."
          : "NOT GUARANTEED 24/7: Scheduler runs only while this Node.js server process remains online. Set ALWAYS_ON_HOST=true only when deployed on an always-on VM/service.",
    };
  }

  getStatus() {
    const nse = getIndianMarketSession("NSE");
    const bse = getIndianMarketSession("BSE");
    const lockInfo = this.readLockInfo();
    const hostingCapability = this.detectHostingCapability();
    this.lastHeartbeatAt = Date.now();
    return {
      status: this.status,
      workerState: this.disposed ? "OFFLINE" : this.status,
      activeRunId: this.activeRunId,
      isRunningScanNow: this.activeRunId !== null,
      paperTradingOnly: true as const,
      requiresAlwaysOnHost: true as const,
      alwaysOnGuaranteed: hostingCapability.alwaysOnGuaranteed,
      hostingCapability,
      hostingNote: hostingCapability.honestDisclosure,
      config: { ...this.config },
      marketSessions: {
        NSE: nse.session,
        BSE: bse.session,
        CRYPTO: "CONTINUOUS_24_7",
        GLOBAL: "CHECK_EXCHANGE_HOURS",
      },
      lastHeartbeatAt: this.lastHeartbeatAt,
      lastReconciliationAt: this.lastReconciliationAt,
      deadLetterCount: this.deadLetters.filter((d) => !d.resolved).length,
      lastScanAt: this.lastScanAt,
      lastSuccessfulScanAt: this.lastSuccessfulScanAt,
      lastFailedScanAt: this.lastFailedScanAt,
      nextScheduledScanAt: this.nextScheduledScanAt,
      totalScans: this.totalScans,
      successfulScans: this.successfulScans,
      failedScans: this.failedScans,
      missedRunsRecovered: this.missedRunsRecovered,
      consecutiveFailures: this.consecutiveFailures,
      backoffUntil: this.backoffUntil,
      unreadAlertCount: this.alerts.filter((a) => !a.acknowledged).length,
      lock: lockInfo,
    };
  }

  getHistory(limit = 25): ScanRunRecord[] {
    return this.scanHistory.slice(0, Math.min(60, Math.max(1, limit)));
  }

  updateConfig(patch: Partial<SchedulerConfig>): SchedulerConfig {
    this.config = this.sanitizeConfig(patch);
    if (this.status === "RUNNING") {
      this.armNextTimer(this.computeNextDelayMs());
    }
    this.onStateChange?.();
    return { ...this.config };
  }

  private minIntervalSec(): number {
    return Math.min(this.config.indiaIntervalSec, this.config.globalIntervalSec, this.config.cryptoIntervalSec);
  }

  private computeNextDelayMs(): number {
    const now = Date.now();
    if (this.backoffUntil && this.backoffUntil > now) {
      return Math.max(5_000, this.backoffUntil - now);
    }
    return this.minIntervalSec() * 1000;
  }

  private clearTimer() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private armNextTimer(delayMs: number) {
    this.clearTimer();
    if (this.disposed || this.status !== "RUNNING") {
      this.nextScheduledScanAt = null;
      return;
    }
    const safeDelay = Math.max(1_000, Math.min(delayMs, 24 * 60 * 60 * 1000));
    this.nextScheduledScanAt = Date.now() + safeDelay;
    this.timer = setTimeout(() => {
      this.timer = null;
      if (this.disposed || this.status !== "RUNNING" || !this.registryRef) return;
      void this.runScan(this.registryRef, "SCHEDULED").finally(() => {
        if (!this.disposed && this.status === "RUNNING") {
          this.armNextTimer(this.computeNextDelayMs());
        }
      });
    }, safeDelay);
    // Do not prevent process exit in CLI/tests
    if (typeof this.timer.unref === "function") this.timer.unref();
  }

  private checkMissedRunAndArm() {
    const now = Date.now();
    if (this.nextScheduledScanAt && this.nextScheduledScanAt < now) {
      this.missedRunsRecovered += 1;
      this.emitAlert({
        severity: "INFO",
        category: "SCHEDULER_RECOVERY",
        title: "Recovered missed scheduled scan after restart",
        message: `Detected overdue scheduled scan (missedRunsRecovered=${this.missedRunsRecovered}). Scheduling safe catch-up run.`,
      });
      this.armNextTimer(15_000);
    } else {
      this.armNextTimer(this.computeNextDelayMs());
    }
  }

  control(
    action: "start" | "pause" | "resume" | "stop",
    registry: OmniverseRegistry,
  ): { ok: boolean; status: SchedulerState; message: string; error?: string } {
    this.registryRef = registry;
    if (action === "start" || action === "resume") {
      if (registry.guard.getKillSwitch().engaged) {
        this.emitAlert({
          severity: "CRITICAL",
          category: "KILL_SWITCH",
          title: "Scheduler start blocked by Kill Switch",
          message: "Cannot start automated market scanner while OMNI GUARD Emergency Stop is engaged.",
        });
        return {
          ok: false,
          status: this.status,
          error: "KILL_SWITCH_ENGAGED",
          message: "Cannot start scheduler while Emergency Stop (Kill Switch) is engaged.",
        };
      }
      this.status = "RUNNING";
      this.backoffUntil = null;
      this.armNextTimer(this.computeNextDelayMs());
      this.onStateChange?.();
      const hostCap = this.detectHostingCapability();
      return {
        ok: true,
        status: this.status,
        message: hostCap.alwaysOnGuaranteed
          ? `Scheduled market scanner ${action === "start" ? "STARTED" : "RESUMED"} (paper-only, ALWAYS_ON_HOST=true).`
          : `Scheduled market scanner ${action === "start" ? "STARTED" : "RESUMED"} (paper-only; runs while server process stays online — NOT guaranteed 24/7 on scale-to-zero containers).`,
      };
    }
    if (action === "pause") {
      this.status = "PAUSED";
      this.clearTimer();
      this.nextScheduledScanAt = null;
      this.onStateChange?.();
      return { ok: true, status: this.status, message: "Market scanner PAUSED safely." };
    }
    // stop
    this.status = "STOPPED";
    this.clearTimer();
    this.nextScheduledScanAt = null;
    this.releaseLock();
    this.onStateChange?.();
    return { ok: true, status: this.status, message: "Market scanner STOPPED safely." };
  }

  private readLockInfo(): { locked: boolean; scanId?: string; pid?: number; expiresAt?: number } {
    const lockPath = getLockFilePath();
    try {
      if (!fs.existsSync(lockPath)) return { locked: false };
      const parsed = JSON.parse(fs.readFileSync(lockPath, "utf8"));
      if (parsed && typeof parsed.expiresAt === "number" && parsed.expiresAt > Date.now()) {
        return { locked: true, scanId: parsed.scanId, pid: parsed.pid, expiresAt: parsed.expiresAt };
      }
      return { locked: false };
    } catch {
      return { locked: false };
    }
  }

  private acquireLock(scanId: string): boolean {
    const lockPath = getLockFilePath();
    try {
      fs.mkdirSync(path.dirname(lockPath), { recursive: true });
      if (fs.existsSync(lockPath)) {
        try {
          const existing = JSON.parse(fs.readFileSync(lockPath, "utf8"));
          if (existing && typeof existing.expiresAt === "number" && existing.expiresAt > Date.now()) {
            return false; // Active lease held by another scan/process
          }
        } catch {
          // Corrupt/stale lock — safe to replace
        }
        fs.unlinkSync(lockPath);
      }
      const fd = fs.openSync(lockPath, "wx", 0o600);
      fs.writeFileSync(
        fd,
        JSON.stringify({ scanId, pid: process.pid, acquiredAt: Date.now(), expiresAt: Date.now() + LEASE_TTL_MS }),
      );
      fs.closeSync(fd);
      return true;
    } catch {
      return false;
    }
  }

  private releaseLock() {
    const lockPath = getLockFilePath();
    try {
      if (fs.existsSync(lockPath)) {
        const existing = JSON.parse(fs.readFileSync(lockPath, "utf8"));
        if (!existing || existing.pid === process.pid || existing.expiresAt <= Date.now()) {
          fs.unlinkSync(lockPath);
        }
      }
    } catch {
      // Best-effort cleanup
    }
  }

  async runScan(
    registry: OmniverseRegistry,
    trigger: "SCHEDULED" | "MANUAL" | "RECOVERY" = "MANUAL",
    options?: { forceAllMarkets?: boolean; dataMode?: "auto" | "simulated" },
  ): Promise<{ ok: boolean; scan?: ScanRunRecord; skipped?: boolean; reason?: string }> {
    this.detectStalledRun();
    if (this.activeRunId) {
      return { ok: false, skipped: true, reason: `Overlapping scan prevented (active: ${this.activeRunId}).` };
    }
    const scanId = `SCAN-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    if (!this.acquireLock(scanId)) {
      return { ok: false, skipped: true, reason: "Duplicate scan prevented (lease lock held by another worker)." };
    }

    this.activeRunId = scanId;
    const startedAt = Date.now();
    this.activeRunStartedAt = startedAt;
    const dataMode = options?.dataMode ?? this.config.dataMode;
    const targets: MarketScanTargetResult[] = [];
    let errorCount = 0;

    try {
      // Check Kill Switch safety before scanning
      if (registry.guard.getKillSwitch().engaged) {
        const rec: ScanRunRecord = {
          scanId,
          trigger,
          startedAt,
          completedAt: Date.now(),
          durationMs: Date.now() - startedAt,
          status: "SKIPPED",
          summary: "Scan skipped safely because OMNI GUARD Emergency Stop (Kill Switch) is engaged.",
          targets: [],
          errorCount: 0,
          dataMode,
        };
        this.recordScan(rec);
        return { ok: true, scan: rec, skipped: true, reason: "KILL_SWITCH_ENGAGED" };
      }

      // Check Indian portfolio drawdown warning threshold (>= 5%)
      const inPf = registry.indiaPaper.getSnapshot();
      if (inPf && inPf.initialCashInr > 0) {
        const ddPct = ((inPf.initialCashInr - inPf.equityInr) / inPf.initialCashInr) * 100;
        if (ddPct >= 5) {
          this.emitAlert({
            severity: ddPct >= 10 ? "CRITICAL" : "WARN",
            category: "DAILY_DRAWDOWN_WARNING",
            title: `Paper portfolio drawdown warning (${ddPct.toFixed(2)}%)`,
            message: `Virtual equity dropped ${ddPct.toFixed(2)}% below starting capital (OMNI GUARD limits enforced).`,
          });
        }
      }

      const force = Boolean(options?.forceAllMarkets || trigger === "MANUAL");
      const now = Date.now();
      const nse = getIndianMarketSession("NSE", now);

      const jobs: Array<{ market: MarketGroup; symbol: string; marketStatus: string }> = [];
      if (force || now >= this.lastMarketNext.INDIA) {
        const indiaWl = registry.getIndiaWatchlist().filter((s) => {
          const inst = registry.data.getInstrument(s);
          return inst && inst.tradable !== false;
        });
        const picked = indiaWl.slice(0, 2);
        for (const sym of picked) {
          jobs.push({ market: "INDIA", symbol: sym, marketStatus: nse.session });
        }
        this.lastMarketNext.INDIA = now + this.config.indiaIntervalSec * 1000;
      }
      if (force || now >= this.lastMarketNext.CRYPTO) {
        for (const sym of this.config.cryptoSymbols.slice(0, 1)) {
          jobs.push({ market: "CRYPTO", symbol: sym, marketStatus: "CONTINUOUS_24_7" });
        }
        this.lastMarketNext.CRYPTO = now + this.config.cryptoIntervalSec * 1000;
      }
      if (force || now >= this.lastMarketNext.GLOBAL) {
        for (const sym of this.config.globalSymbols.slice(0, 2)) {
          const inst = registry.data.getInstrument(sym);
          if (inst) {
            const gSess = detectGlobalMarketSession(inst, now);
            jobs.push({ market: "GLOBAL", symbol: inst.symbol, marketStatus: gSess.session });
          }
        }
        this.lastMarketNext.GLOBAL = now + this.config.globalIntervalSec * 1000;
      }

      const isBackground = trigger === "SCHEDULED";
      for (const job of jobs) {
        const t0 = performance.now();
        let lastErr: string | undefined;
        let completed = false;
        for (let attempt = 0; attempt <= this.config.maxRetries; attempt += 1) {
          try {
            const quote = await withTimeout(
              registry.data.getVerifiedQuote(job.symbol, { mode: dataMode, backgroundScan: isBackground }),
              this.config.providerTimeoutMs,
              `${job.symbol} quote`,
            );
            let decisionId: string | null = null;
            let outcome = `DATA_${quote.provenance}`;

            // Compute movement, volatility, unusual volume & trend internally via E3 OMNI_QUANT (0 extra API credits!)
            if (quote.provenance !== "UNAVAILABLE" && quote.price > 0) {
              try {
                const inst = registry.data.getInstrument(job.symbol);
                const series = await registry.data.getMarketSeries({
                  symbol: job.symbol,
                  timeframe: "1d",
                  limit: 40,
                  mode: dataMode,
                  backgroundScan: isBackground,
                });
                if (inst && series.candles.length >= 20) {
                  const indicators = registry.quant.computeIndicators(series.candles);
                  const stats = registry.quant.computeStats(series.candles, "1d");
                  const n = series.candles.length;
                  const lastBar = series.candles[n - 1]!;
                  const prevBar = series.candles[n - 2] ?? lastBar;
                  const changePct =
                    prevBar.close > 0 ? Math.round(((lastBar.close - prevBar.close) / prevBar.close) * 10_000) / 100 : null;
                  const avgVol =
                    series.candles.slice(-20).reduce((acc, b) => acc + b.volume, 0) / 20;
                  const volumeRatio = avgVol > 0 ? Math.round((lastBar.volume / avgVol) * 100) / 100 : null;
                  const unusualVolume = volumeRatio !== null && volumeRatio >= 1.8;
                  const ema12 = indicators.ema12[n - 1];
                  const ema26 = indicators.ema26[n - 1];
                  const trend =
                    ema12 != null && ema26 != null
                      ? ema12 > ema26 * 1.002
                        ? "UPTREND"
                        : ema12 < ema26 * 0.998
                          ? "DOWNTREND"
                          : "SIDEWAYS"
                      : "UNKNOWN";
                  await registry.data.globalRouter.store.recordScanSignal({
                    scanId,
                    symbol: inst.symbol,
                    assetClass: inst.marketClass,
                    exchange: quote.exchange,
                    marketStatus: quote.marketStatus,
                    price: quote.price,
                    currency: quote.currency,
                    changePct,
                    volatilityPct: stats?.annualizedVolatilityPct ?? null,
                    volumeRatio,
                    trend,
                    unusualVolume,
                    provider: quote.provider,
                    classification: quote.provenance,
                    scannedAt: Date.now(),
                  });
                  if (changePct !== null && Math.abs(changePct) >= 3.5) {
                    this.emitAlert({
                      severity: "INFO",
                      category: "MARKET_MOVE",
                      title: `Notable move on ${inst.symbol} (${changePct > 0 ? "+" : ""}${changePct}%)`,
                      message: `${inst.displayName} moved ${changePct}% (${trend}${unusualVolume ? `, unusual volume ${volumeRatio}x` : ""}).`,
                      symbol: inst.symbol,
                    });
                  }
                }
              } catch {
                // Non-fatal analytics enrichment
              }
            }

            if (job.market === "INDIA" && quote.provenance !== "UNAVAILABLE") {
              // On scheduled runs, avoid running Indian equity strategies outside OPEN session
              if (trigger === "SCHEDULED" && nse.session !== "OPEN" && dataMode !== "simulated") {
                outcome = `MARKET_${nse.session}_SKIPPED`;
              } else {
                const dec = await withTimeout(
                  registry.pipeline.runCycle(registry, {
                    symbol: job.symbol,
                    dataMode,
                    timeframe: "1d",
                  }),
                  this.config.providerTimeoutMs,
                  `${job.symbol} 8-engine cycle`,
                );
                decisionId = dec.id;
                outcome = dec.finalOutcome;
                if (dec.finalOutcome === "PAPER_ORDER_EXECUTED") {
                  this.emitAlert({
                    severity: "INFO",
                    category: "PAPER_DECISION",
                    title: `Virtual trade executed on ${job.symbol}`,
                    message: dec.plainExplanation,
                    symbol: job.symbol,
                  });
                } else if (dec.finalOutcome === "REJECTED_SAFE") {
                  this.emitAlert({
                    severity: "WARN",
                    category: "ORDER_REJECTION",
                    title: `Paper order blocked on ${job.symbol}`,
                    message: dec.rejectionReason || dec.plainExplanation,
                    symbol: job.symbol,
                  });
                }
              }
            } else if (quote.provenance === "UNAVAILABLE") {
              this.emitAlert({
                severity: "WARN",
                category: "PROVIDER_OUTAGE",
                title: `${job.market} feed unavailable (${job.symbol})`,
                message: quote.error || "Upstream provider returned unavailable; no fabricated prices used.",
                symbol: job.symbol,
              });
            } else if (quote.isStale) {
              this.emitAlert({
                severity: "WARN",
                category: "STALE_DATA",
                title: `Stale market data detected (${job.symbol})`,
                message: `Quote age ${Math.round((quote.dataAgeMs ?? 0) / 1000)}s exceeded freshness limit.`,
                symbol: job.symbol,
              });
            }

            targets.push({
              market: job.market,
              symbol: job.symbol,
              marketStatus: job.marketStatus,
              provider: quote.provider,
              provenance: quote.provenance,
              price: quote.price > 0 ? quote.price : null,
              decisionId,
              outcome,
              durationMs: Number((performance.now() - t0).toFixed(2)),
            });
            completed = true;
            break;
          } catch (err) {
            lastErr = err instanceof Error ? err.message : "Provider error";
          }
        }
        if (!completed) {
          errorCount += 1;
          targets.push({
            market: job.market,
            symbol: job.symbol,
            marketStatus: job.marketStatus,
            provider: "UNAVAILABLE",
            provenance: "UNAVAILABLE",
            price: null,
            decisionId: null,
            outcome: "PROVIDER_ERROR",
            durationMs: Number((performance.now() - t0).toFixed(2)),
            error: lastErr,
          });
          this.deadLetters.unshift({
            id: `dlq_${crypto.randomUUID().slice(0, 8)}`,
            failedAt: Date.now(),
            scanId,
            symbol: job.symbol,
            market: job.market,
            error: lastErr || "Unknown scan error",
            attempts: this.config.maxRetries + 1,
            resolved: false,
          });
          if (this.deadLetters.length > 50) this.deadLetters.length = 50;
          this.emitAlert({
            severity: "WARN",
            category: "SCANNER_FAILURE",
            title: `Scan error on ${job.symbol}`,
            message: lastErr || "Unknown scan error",
            symbol: job.symbol,
          });
        }
      }

      const okCount = targets.filter((t) => !t.error && t.provenance !== "UNAVAILABLE").length;
      const status: ScanRunRecord["status"] =
        targets.length === 0 ? "SKIPPED" : okCount === targets.length ? "SUCCESS" : okCount > 0 ? "PARTIAL" : "FAILED";

      if (status === "FAILED") {
        this.consecutiveFailures += 1;
        const expSec = Math.min(MAX_BACKOFF_SEC, BASE_BACKOFF_SEC * 2 ** Math.min(6, this.consecutiveFailures - 1));
        this.backoffUntil = Date.now() + expSec * 1000;
        this.lastFailedScanAt = Date.now();
        this.failedScans += 1;
      } else if (status === "SUCCESS" || status === "PARTIAL") {
        this.consecutiveFailures = 0;
        this.backoffUntil = null;
        this.lastSuccessfulScanAt = Date.now();
        this.successfulScans += 1;
      }

      const rec: ScanRunRecord = {
        scanId,
        trigger,
        startedAt,
        completedAt: Date.now(),
        durationMs: Date.now() - startedAt,
        status,
        summary: `Scanned ${targets.length} target(s): ${okCount} reachable, ${errorCount} error(s) [mode=${dataMode.toUpperCase()}].`,
        targets,
        errorCount,
        dataMode,
      };
      this.recordScan(rec);
      return { ok: true, scan: rec };
    } finally {
      this.activeRunId = null;
      this.activeRunStartedAt = null;
      this.releaseLock();
    }
  }

  private recordScan(rec: ScanRunRecord) {
    this.totalScans += 1;
    this.lastScanAt = rec.completedAt;
    this.scanHistory.unshift(rec);
    if (this.scanHistory.length > 60) this.scanHistory.length = 60;
    this.onStateChange?.();
  }

  shutdown() {
    this.disposed = true;
    this.clearTimer();
    this.releaseLock();
  }
}
