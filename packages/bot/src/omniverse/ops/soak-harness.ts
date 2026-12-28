import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { OmniverseRegistry } from "../registry.js";
import {
  createStateBackup,
  restoreStateBackup,
  validateStateBackup,
} from "./backup-manager.js";

export interface PaperSoakReport {
  harnessMode: "ACCELERATED_SIMULATION";
  elapsedWallMs: number;
  sessionsCompleted: number;
  marketUpdatesExecuted: number;
  ordersSubmitted: number;
  ordersAccepted: number;
  ordersRejected: number;
  duplicateClientOrderRejections: number;
  completedTrades: number;
  reconciliationChecks: number;
  reconciliationFailures: number;
  maxDiscrepancyUsd: number;
  restartRecoveriesVerified: number;
  killSwitchPersistenceVerified: boolean;
  providerOutageFallbackVerified: boolean;
  backupAndRestoreVerified: boolean;
  corruptBackupDetected: boolean;
  auditChainValidAllSessions: boolean;
  cacheSizeEnd: number;
  heapDeltaMb: number;
  errors: string[];
  disclaimer: string;
}

/**
 * Deterministic accelerated multi-session paper-trading soak harness.
 * Always runs against an isolated temporary state directory (never touches dev.db or live state).
 */
export async function runPaperSoakTest(options?: {
  sessions?: number;
  ordersPerSession?: number;
}): Promise<PaperSoakReport> {
  const sessions = Math.min(20, Math.max(2, Math.round(options?.sessions ?? 5)));
  const ordersPerSession = Math.min(50, Math.max(4, Math.round(options?.ordersPerSession ?? 12)));
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "omniverse-soak-"));
  const statePath = path.join(tmpDir, "soak-state.json");
  const backupDir = path.join(tmpDir, "backups");
  const prevStatePath = process.env.OMNIVERSE_STATE_PATH;
  const startedAt = Date.now();
  const heapStart = process.memoryUsage().heapUsed;

  process.env.OMNIVERSE_STATE_PATH = statePath;

  const symbols = ["BTC/USDT", "ETH/USDT", "AAPL", "EUR/USD"];
  let marketUpdatesExecuted = 0;
  let ordersSubmitted = 0;
  let ordersAccepted = 0;
  let ordersRejected = 0;
  let duplicateClientOrderRejections = 0;
  let reconciliationChecks = 0;
  let reconciliationFailures = 0;
  let maxDiscrepancyUsd = 0;
  let restartRecoveriesVerified = 0;
  let killSwitchPersistenceVerified = false;
  let providerOutageFallbackVerified = false;
  let backupAndRestoreVerified = false;
  let corruptBackupDetected = false;
  let auditChainValidAllSessions = true;
  let cacheSizeEnd = 0;
  let completedTrades = 0;
  const errors: string[] = [];

  try {
    let registry = new OmniverseRegistry({ persist: true });
    // Expand per-symbol limit slightly so soak tests multi-position flows smoothly
    registry.guard.updateLimits({ maxPositionExposurePct: 40, maxPortfolioExposurePct: 90, maxOrderNotionalUsd: 50_000 });

    let savedBackupId: string | null = null;
    let lastEquityBeforeKillSwitch = 0;

    for (let s = 0; s < sessions; s += 1) {
      // 1. Repeated simulated market updates
      for (const sym of symbols) {
        const series = await registry.data.getMarketSeries({
          symbol: sym,
          timeframe: "1h",
          limit: 60,
          mode: "simulated",
        });
        marketUpdatesExecuted += 1;
        const lastClose = series.candles[series.candles.length - 1]?.close;
        if (lastClose) {
          registry.execute.markToMarket(sym, lastClose * (1 + (s % 2 === 0 ? 0.005 : -0.004)));
        }
      }

      // 2. Repeated paper orders across multiple symbols
      for (let i = 0; i < ordersPerSession; i += 1) {
        const sym = symbols[i % symbols.length];
        const refPrice = registry.data.getSimulatedReferencePrice(sym) * (1 + s * 0.001 + i * 0.0005);
        const targetNotional = 500;
        const qty = Number((targetNotional / refPrice).toFixed(6));
        const clientOrderId = `soak_s${s}_i${i}`;

        ordersSubmitted += 1;
        const res = registry.execute.submitOrder({
          symbol: sym,
          side: i % 3 === 2 ? "SELL" : "BUY",
          type: "MARKET",
          quantity: qty,
          referencePrice: refPrice,
          clientOrderId,
          strategyId: "SOAK_HARNESS",
          mode: "PAPER_ONLY",
        });
        if (res.ok) ordersAccepted += 1;
        else ordersRejected += 1;

        // Re-submit duplicate clientOrderId once per session to verify idempotency
        if (i === 0) {
          ordersSubmitted += 1;
          const dup = registry.execute.submitOrder({
            symbol: sym,
            side: "BUY",
            type: "MARKET",
            quantity: qty,
            referencePrice: refPrice,
            clientOrderId,
            strategyId: "SOAK_HARNESS",
            mode: "PAPER_ONLY",
          });
          if (!dup.ok && dup.code === "DUPLICATE_CLIENT_ORDER_ID") {
            duplicateClientOrderRejections += 1;
            ordersRejected += 1;
          } else {
            errors.push(`Session ${s}: duplicate clientOrderId was not rejected as expected.`);
          }
        }
      }

      // 3. Reconcile account after every session
      const perf = registry.performance.getReport();
      reconciliationChecks += 1;
      const absDisc = Math.abs(perf.reconciliation.discrepancyUsd);
      if (absDisc > maxDiscrepancyUsd) maxDiscrepancyUsd = absDisc;
      if (!perf.reconciliation.reconciled) {
        reconciliationFailures += 1;
        errors.push(`Session ${s}: reconciliation mismatch ${perf.reconciliation.discrepancyUsd} USD.`);
      }

      // 4. Verify audit chain
      if (!registry.guard.verifyAuditChain().intact) {
        auditChainValidAllSessions = false;
        errors.push(`Session ${s}: audit chain verification failed.`);
      }

      // 5. Mid-run backup creation
      if (s === 1) {
        const snap = {
          version: 1 as const,
          paper: registry.execute.exportState(),
          risk: {
            limits: registry.guard.getLimits(),
            killSwitch: registry.guard.getKillSwitch(),
            auditLog: registry.guard.getAuditLog(200),
          },
          researchNotes: registry.intelligence.getNotes(),
          journal: registry.performance.getJournal(),
          backtestHistory: registry.backtest.getHistory(),
        };
        const created = createStateBackup(snap, { backupDir, sourceLabel: "soak-mid-run" });
        if (created.ok) savedBackupId = created.metadata.backupId;
        else errors.push(`Backup creation failed: ${created.error}`);
      }

      // 6. Simulated server restart & persistence recovery
      const expectedCash = registry.execute.getSnapshot().cashUsd;
      registry.flushPersist();
      registry.dispose();
      registry = new OmniverseRegistry({ persist: true });
      const recoveredCash = registry.execute.getSnapshot().cashUsd;
      if (Math.abs(recoveredCash - expectedCash) < 0.05 && registry.guard.verifyAuditChain().intact) {
        restartRecoveriesVerified += 1;
      } else {
        errors.push(`Session ${s}: restart recovery mismatch (${expectedCash} vs ${recoveredCash}).`);
      }

      // Verify unknown/unavailable provider path returns explicit UNAVAILABLE
      if (s === 0) {
        const unknown = await registry.data.getMarketSeries({ symbol: "NONEXISTENT/SOAK", timeframe: "1h", mode: "auto" });
        providerOutageFallbackVerified = unknown.provenance === "UNAVAILABLE";
      }

      lastEquityBeforeKillSwitch = registry.execute.getSnapshot().equityUsd;
    }

    // 7. Kill-switch persistence across restart
    registry.guard.setKillSwitch(true, "Soak test kill-switch check", "SoakHarness");
    registry.flushPersist();
    registry.dispose();
    registry = new OmniverseRegistry({ persist: true });
    const blocked = registry.execute.submitOrder({
      symbol: "BTC/USDT",
      side: "BUY",
      type: "MARKET",
      quantity: 0.005,
      referencePrice: 80_000,
      strategyId: "SOAK_HARNESS",
      mode: "PAPER_ONLY",
    });
    killSwitchPersistenceVerified = registry.guard.getKillSwitch().engaged && !blocked.ok && blocked.code === "KILL_SWITCH_ACTIVE";
    registry.guard.setKillSwitch(false, "Soak test complete", "SoakHarness");

    // 8. Validate backup restore & corrupt backup detection
    if (savedBackupId) {
      const currentState = {
        version: 1 as const,
        paper: registry.execute.exportState(),
        risk: {
          limits: registry.guard.getLimits(),
          killSwitch: registry.guard.getKillSwitch(),
          auditLog: registry.guard.getAuditLog(200),
        },
        researchNotes: registry.intelligence.getNotes(),
        journal: registry.performance.getJournal(),
        backtestHistory: registry.backtest.getHistory(),
      };
      const restored = restoreStateBackup(
        savedBackupId,
        currentState,
        (st) => {
          registry.guard.hydrate(st.risk);
          registry.execute.hydrate(st.paper);
          return registry.flushPersist();
        },
        { backupDir },
      );
      backupAndRestoreVerified = restored.ok && Boolean(restored.preRestoreSafetyBackupId) && registry.guard.verifyAuditChain().intact;

      // Tamper a copy with valid JSON mutation to verify SHA-256 checksum mismatch detection
      const tamperPath = path.join(backupDir, `${savedBackupId}-tampered.json`);
      const parsedBackup = JSON.parse(fs.readFileSync(path.join(backupDir, `${savedBackupId}.json`), "utf8")) as {
        metadata: Record<string, unknown>;
        state: { paper: { cashUsd: number } };
      };
      parsedBackup.state.paper.cashUsd += 12345;
      fs.writeFileSync(tamperPath, JSON.stringify(parsedBackup, null, 2), "utf8");
      const check = validateStateBackup(`${savedBackupId}-tampered`, { backupDir });
      corruptBackupDetected = !check.validation.valid;
    }

    completedTrades = registry.execute.getSnapshot().trades.length;
    cacheSizeEnd = Number(registry.data.health().metrics.cacheEntries ?? 0);
    if (!Number.isFinite(lastEquityBeforeKillSwitch) || lastEquityBeforeKillSwitch <= 0) {
      errors.push("Invalid final equity observed during soak test.");
    }

    registry.dispose();
  } finally {
    if (prevStatePath === undefined) delete process.env.OMNIVERSE_STATE_PATH;
    else process.env.OMNIVERSE_STATE_PATH = prevStatePath;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const heapDeltaMb = Number(((process.memoryUsage().heapUsed - heapStart) / (1024 * 1024)).toFixed(2));
  return {
    harnessMode: "ACCELERATED_SIMULATION",
    elapsedWallMs: Date.now() - startedAt,
    sessionsCompleted: sessions,
    marketUpdatesExecuted,
    ordersSubmitted,
    ordersAccepted,
    ordersRejected,
    duplicateClientOrderRejections,
    completedTrades,
    reconciliationChecks,
    reconciliationFailures,
    maxDiscrepancyUsd: Number(maxDiscrepancyUsd.toFixed(4)),
    restartRecoveriesVerified,
    killSwitchPersistenceVerified,
    providerOutageFallbackVerified,
    backupAndRestoreVerified,
    corruptBackupDetected,
    auditChainValidAllSessions,
    cacheSizeEnd,
    heapDeltaMb,
    errors,
    disclaimer:
      "Accelerated deterministic simulation executed on isolated temp storage. Does not represent elapsed real-time production uptime or live exchange fills.",
  };
}
