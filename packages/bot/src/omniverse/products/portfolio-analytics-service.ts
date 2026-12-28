import { getPersistenceStatus } from "../persistence.js";
import type { OmniverseRegistry } from "../registry.js";
import {
  deriveProductStatus,
  getProductDefinition,
  paginateSlice,
  PRIMARY_PAPER_ACCOUNT_ID,
  type ProductHealthReport,
} from "./product-registry.js";

/**
 * Paper Portfolio Analytics Product (P3).
 * Read-only view over simulated paper-trading account state from E6/E7/E8.
 */
export class PortfolioAnalyticsProductService {
  readonly definition = getProductDefinition("PORTFOLIO_ANALYTICS");

  constructor(private readonly registry: OmniverseRegistry) {}

  getOverview() {
    const snap = this.registry.execute.getSnapshot();
    const perf = this.registry.performance.getReport();
    const limits = this.registry.guard.getLimits();
    const killSwitch = this.registry.guard.getKillSwitch();
    const auditChain = this.registry.guard.verifyAuditChain();

    const allocation = snap.positions.map((pos) => {
      const weightPct = snap.equityUsd > 0 ? Number(((pos.marketValueUsd / snap.equityUsd) * 100).toFixed(2)) : 0;
      return {
        symbol: pos.symbol,
        marketClass: pos.marketClass,
        quantity: pos.quantity,
        avgEntryPrice: pos.avgEntryPrice,
        lastPrice: pos.lastPrice,
        marketValueUsd: pos.marketValueUsd,
        weightPct,
        unrealizedPnlUsd: pos.unrealizedPnlUsd,
        unrealizedPnlPct: pos.unrealizedPnlPct,
        realizedPnlUsd: pos.realizedPnlUsd,
      };
    });

    const cashWeightPct = snap.equityUsd > 0 ? Number(((snap.cashUsd / snap.equityUsd) * 100).toFixed(2)) : 100;
    const riskObservations: string[] = [];
    if (killSwitch.engaged) {
      riskObservations.push("Kill switch is ENGAGED; new paper order entries are blocked.");
    }
    if (snap.drawdownPct >= limits.maxDrawdownPct * 0.8 && limits.maxDrawdownPct > 0) {
      riskObservations.push(
        `Paper drawdown (${snap.drawdownPct}%) is within 20% of configured cap (${limits.maxDrawdownPct}%).`,
      );
    }
    if (snap.exposurePct >= limits.maxPortfolioExposurePct * 0.85 && limits.maxPortfolioExposurePct > 0) {
      riskObservations.push(
        `Gross exposure (${snap.exposurePct}%) is approaching portfolio cap (${limits.maxPortfolioExposurePct}%).`,
      );
    }
    const maxPos = allocation.reduce((m, a) => (a.weightPct > m.weightPct ? a : m), { symbol: "", weightPct: 0 });
    if (maxPos.symbol && maxPos.weightPct > limits.maxPositionExposurePct) {
      riskObservations.push(
        `Position ${maxPos.symbol} weight (${maxPos.weightPct}%) exceeds per-position limit (${limits.maxPositionExposurePct}%) due to mark-to-market drift.`,
      );
    }
    if (!perf.reconciliation.reconciled) {
      riskObservations.push(
        `Accounting discrepancy detected (${perf.reconciliation.discrepancyUsd} USD); inspect reconciliation ledger.`,
      );
    }
    if (!auditChain.intact) {
      riskObservations.push("OMNI GUARD audit-chain integrity check failed.");
    }
    if (riskObservations.length === 0) {
      riskObservations.push("No active risk threshold breaches observed on the simulated paper account.");
    }

    return {
      product: { id: this.definition.id, code: this.definition.code, version: this.definition.version },
      accountId: PRIMARY_PAPER_ACCOUNT_ID,
      accountMode: "SIMULATED_PAPER_TRADING" as const,
      paperTradingOnly: true,
      singleTenantFoundation: true,
      summary: {
        initialCashUsd: snap.initialCashUsd,
        equityUsd: snap.equityUsd,
        cashUsd: snap.cashUsd,
        cashWeightPct,
        investedUsd: snap.investedUsd,
        exposurePct: snap.exposurePct,
        realizedPnlUsd: snap.realizedPnlUsd,
        unrealizedPnlUsd: snap.unrealizedPnlUsd,
        dailyRealizedPnlUsd: snap.dailyRealizedPnlUsd,
        drawdownPct: snap.drawdownPct,
        totalReturnPct: perf.summary.totalReturnPct,
        totalFeesUsd: perf.summary.totalFeesUsd,
        totalSlippageUsd: perf.summary.totalSlippageUsd,
        totalCostDragUsd: perf.summary.totalCostDragUsd,
        winRatePct: perf.summary.winRatePct,
        expectancyUsd: perf.summary.expectancyUsd,
        profitFactor: perf.summary.profitFactor,
        closedRoundTrips: perf.summary.closedRoundTrips,
      },
      allocation,
      riskObservations,
      reconciliation: perf.reconciliation,
      auditChainValid: auditChain.intact,
      killSwitchEngaged: killSwitch.engaged,
      equityHistory: perf.equityHistory,
      drawdownHistory: perf.drawdownHistory,
      dailyReturns: perf.dailyReturns,
      disclaimer:
        "All balances, exposures, P&L, and execution metrics are SIMULATED paper-trading data only — not real-money brokerage assets.",
      generatedAt: Date.now(),
    };
  }

  getReconciliation() {
    const perf = this.registry.performance.getReport();
    const costs = this.registry.execute.getCumulativeCosts();
    return {
      product: { id: this.definition.id, code: this.definition.code, version: this.definition.version },
      accountId: PRIMARY_PAPER_ACCOUNT_ID,
      accountMode: "SIMULATED_PAPER_TRADING" as const,
      reconciliation: perf.reconciliation,
      cumulativeCosts: {
        buyFeesUsd: Number(costs.buyFeesUsd.toFixed(4)),
        totalFeesUsd: Number(costs.totalFeesUsd.toFixed(4)),
        totalSlippageUsd: Number(costs.totalSlippageUsd.toFixed(4)),
      },
      persistence: {
        lastSaveAt: getPersistenceStatus().lastSaveAt,
        hasSaveError: Boolean(getPersistenceStatus().lastSaveError),
      },
      accountingFormula: "expectedEquity = initialCash + realizedPnl + unrealizedPnl - cumulativeBuyFees",
      checkedAt: Date.now(),
    };
  }

  getTradesPage(options: { page?: unknown; pageSize?: unknown; symbol?: string }) {
    const snap = this.registry.execute.getSnapshot();
    let trades = snap.trades;
    if (options.symbol && options.symbol.trim()) {
      const sym = options.symbol.trim().toUpperCase();
      trades = trades.filter((t) => t.symbol.toUpperCase() === sym);
    }
    const paged = paginateSlice(trades, options.page, options.pageSize, 25, 100);
    return {
      product: { id: this.definition.id, code: this.definition.code, version: this.definition.version },
      accountId: PRIMARY_PAPER_ACCOUNT_ID,
      accountMode: "SIMULATED_PAPER_TRADING" as const,
      trades: paged.items,
      pagination: paged.pagination,
      disclaimer: "Simulated paper-trading execution records only.",
      generatedAt: Date.now(),
    };
  }

  exportReport(format: "json" | "csv") {
    if (format === "csv") {
      return {
        contentType: "text/csv; charset=utf-8",
        filename: "omniverse-paper-portfolio-trades.csv",
        body: this.registry.performance.exportTradesCsv(),
      };
    }
    return {
      contentType: "application/json; charset=utf-8",
      filename: "omniverse-paper-portfolio-analytics.json",
      body: JSON.stringify(this.getOverview(), null, 2),
    };
  }

  health(): ProductHealthReport {
    const snapshots = this.registry.getAllSnapshots();
    const perf = this.registry.performance.getReport();
    const audit = this.registry.guard.verifyAuditChain();
    const pStatus = getPersistenceStatus();
    const extraReasons: string[] = [];
    let degraded = false;

    if (!perf.reconciliation.reconciled) {
      degraded = true;
      extraReasons.push(`Accounting discrepancy of ${perf.reconciliation.discrepancyUsd} USD.`);
    }
    if (pStatus.lastSaveError) {
      degraded = true;
      extraReasons.push("Latest persistence write reported an error.");
    }
    if (!audit.intact) {
      extraReasons.push("Audit-chain verification failed.");
      const base = deriveProductStatus(this.definition, snapshots, extraReasons, true);
      return { ...base, status: "FAILED" };
    }
    return deriveProductStatus(this.definition, snapshots, extraReasons, degraded);
  }
}
