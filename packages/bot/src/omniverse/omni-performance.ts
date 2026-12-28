import crypto from "node:crypto";
import { BaseOmniverseEngine } from "./engine-base.js";
import type { OmniBacktestEngine } from "./omni-backtest.js";
import type { OmniExecuteEngine } from "./omni-execute.js";
import type { JournalEntry } from "./types.js";

function csvEscape(value: string | number | null | undefined): string {
  const raw = value == null ? "" : String(value);
  const s = typeof value === "string" && /^[\s]*[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export class OmniPerformanceEngine extends BaseOmniverseEngine {
  readonly id = "OMNI_PERFORMANCE" as const;
  readonly code = "E8";
  readonly name = "OMNI PERFORMANCE";
  readonly division = "FINANCIAL_TECHNOLOGY" as const;
  readonly responsibility =
    "Portfolio analytics, execution quality (fees/slippage drag), strategy & symbol attribution, trade journal, and CSV/JSON reporting.";
  protected readonly inputs = ["OMNI EXECUTE ledger", "OMNI BACKTEST history", "Trade journal entries"];
  protected readonly outputs = ["Performance analytics report", "Attribution breakdowns", "CSV/JSON export"];

  private journal: JournalEntry[] = [];
  private reportsGenerated = 0;

  constructor(
    private executeEngine: OmniExecuteEngine,
    private backtestEngine: OmniBacktestEngine,
    private onStateChange?: () => void,
  ) {
    super();
  }

  hydrateJournal(entries: JournalEntry[]) {
    this.journal = Array.isArray(entries)
      ? entries
          .filter(
            (e): e is JournalEntry =>
              Boolean(e) && typeof e === "object" && typeof e.id === "string" && typeof e.title === "string",
          )
          .slice(0, 200)
      : [];
  }

  getJournal(): JournalEntry[] {
    return this.journal;
  }

  addJournalEntry(input: {
    symbol: string;
    strategyId: string;
    title: string;
    rationale: string;
    outcome: string;
  }): JournalEntry {
    const entry: JournalEntry = {
      id: `jrn_${crypto.randomUUID().slice(0, 8)}`,
      symbol: input.symbol.trim().toUpperCase().slice(0, 24),
      strategyId: input.strategyId.trim().slice(0, 40),
      title: input.title.trim().slice(0, 120),
      rationale: input.rationale.trim().slice(0, 1200),
      outcome: input.outcome.trim().slice(0, 600),
      createdAt: Date.now(),
    };
    this.journal.unshift(entry);
    if (this.journal.length > 200) this.journal.length = 200;
    this.onStateChange?.();
    return entry;
  }

  getReport() {
    const started = performance.now();
    const snap = this.executeEngine.getSnapshot();
    const closingTrades = snap.trades.filter((t) => t.side === "SELL");
    const wins = closingTrades.filter((t) => t.realizedPnlUsd > 0);
    const losses = closingTrades.filter((t) => t.realizedPnlUsd <= 0);
    const grossProfit = wins.reduce((s, t) => s + t.realizedPnlUsd, 0);
    const grossLoss = Math.abs(losses.reduce((s, t) => s + t.realizedPnlUsd, 0));
    const totalFees = snap.trades.reduce((s, t) => s + t.feeUsd, 0);
    const totalSlippage = snap.trades.reduce((s, t) => s + t.slippageUsd, 0);

    const byStrategy = new Map<string, { strategyId: string; trades: number; realizedPnlUsd: number; feesUsd: number }>();
    const bySymbol = new Map<string, { symbol: string; trades: number; realizedPnlUsd: number; volumeUsd: number }>();
    for (const t of snap.trades) {
      const strat = byStrategy.get(t.strategyId) ?? {
        strategyId: t.strategyId,
        trades: 0,
        realizedPnlUsd: 0,
        feesUsd: 0,
      };
      strat.trades += 1;
      strat.realizedPnlUsd += t.realizedPnlUsd;
      strat.feesUsd += t.feeUsd;
      byStrategy.set(t.strategyId, strat);

      const sym = bySymbol.get(t.symbol) ?? { symbol: t.symbol, trades: 0, realizedPnlUsd: 0, volumeUsd: 0 };
      sym.trades += 1;
      sym.realizedPnlUsd += t.realizedPnlUsd;
      sym.volumeUsd += t.price * t.quantity;
      bySymbol.set(t.symbol, sym);
    }

    const backtests = this.backtestEngine.getHistory().map((b) => ({
      id: b.id,
      symbol: b.symbol,
      timeframe: b.timeframe,
      strategyId: b.strategyId,
      strategyName: b.strategyName,
      provenance: b.provenance,
      netPnl: b.metrics.netPnl,
      totalReturnPct: b.metrics.totalReturnPct,
      winRatePct: b.metrics.winRatePct,
      profitFactor: b.metrics.profitFactor,
      maxDrawdownPct: b.metrics.maxDrawdownPct,
      sharpeRatio: b.metrics.sharpeRatio,
      sortinoRatio: b.metrics.sortinoRatio,
      tradeCount: b.metrics.tradeCount,
      executedAt: b.executedAt,
    }));

    // Compute peak-to-trough drawdown series from actual equity history
    let peakEq = snap.initialCashUsd;
    const drawdownHistory = snap.equityHistory.map((pt) => {
      if (pt.equity > peakEq) peakEq = pt.equity;
      const ddPct = peakEq > 0 ? ((peakEq - pt.equity) / peakEq) * 100 : 0;
      return {
        timestamp: pt.timestamp,
        equity: pt.equity,
        drawdownPct: Number(ddPct.toFixed(2)),
      };
    });

    // Group daily realized P&L & return % by UTC day from actual executions
    const dailyMap = new Map<string, { date: string; realizedPnlUsd: number; trades: number; feesUsd: number }>();
    for (const t of snap.trades) {
      const date = new Date(t.executedAt).toISOString().slice(0, 10);
      const row = dailyMap.get(date) ?? { date, realizedPnlUsd: 0, trades: 0, feesUsd: 0 };
      row.realizedPnlUsd += t.realizedPnlUsd;
      row.feesUsd += t.feeUsd;
      row.trades += 1;
      dailyMap.set(date, row);
    }
    const dailyReturns = Array.from(dailyMap.values())
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .map((d) => ({
        ...d,
        realizedPnlUsd: Number(d.realizedPnlUsd.toFixed(2)),
        feesUsd: Number(d.feesUsd.toFixed(2)),
        returnPct:
          snap.initialCashUsd > 0 ? Number(((d.realizedPnlUsd / snap.initialCashUsd) * 100).toFixed(2)) : 0,
      }));

    const winLossDistribution = {
      wins: wins.length,
      losses: losses.length,
      avgWinUsd: wins.length > 0 ? Number((grossProfit / wins.length).toFixed(2)) : 0,
      avgLossUsd: losses.length > 0 ? Number((losses.reduce((s, t) => s + t.realizedPnlUsd, 0) / losses.length).toFixed(2)) : 0,
      largestWinUsd: wins.length > 0 ? Number(Math.max(...wins.map((t) => t.realizedPnlUsd)).toFixed(2)) : 0,
      largestLossUsd: losses.length > 0 ? Number(Math.min(...losses.map((t) => t.realizedPnlUsd)).toFixed(2)) : 0,
      grossProfitUsd: Number(grossProfit.toFixed(2)),
      grossLossUsd: Number(grossLoss.toFixed(2)),
    };

    this.reportsGenerated += 1;
    this.recordSuccess(performance.now() - started);

    const cumulative = this.executeEngine.getCumulativeCosts();
    const resolvedTotalFees = Math.max(cumulative.totalFeesUsd, totalFees);
    const resolvedTotalSlippage = Math.max(cumulative.totalSlippageUsd, totalSlippage);
    const avgWinUsd = wins.length > 0 ? grossProfit / wins.length : 0;
    const avgLossUsd = losses.length > 0 ? losses.reduce((s, t) => s + t.realizedPnlUsd, 0) / losses.length : 0;
    const winRateFrac = closingTrades.length > 0 ? wins.length / closingTrades.length : 0;
    const expectancyUsd = closingTrades.length > 0 ? winRateFrac * avgWinUsd + (1 - winRateFrac) * avgLossUsd : 0;

    return {
      generatedAt: Date.now(),
      executionMode: "PAPER_ONLY" as const,
      summary: {
        initialCashUsd: snap.initialCashUsd,
        equityUsd: snap.equityUsd,
        totalReturnPct:
          snap.initialCashUsd > 0
            ? Number((((snap.equityUsd - snap.initialCashUsd) / snap.initialCashUsd) * 100).toFixed(2))
            : 0,
        realizedPnlUsd: snap.realizedPnlUsd,
        unrealizedPnlUsd: snap.unrealizedPnlUsd,
        maxDrawdownPct: snap.drawdownPct,
        totalExecutions: snap.trades.length,
        closedRoundTrips: closingTrades.length,
        winRatePct: closingTrades.length > 0 ? Number((winRateFrac * 100).toFixed(1)) : 0,
        expectancyUsd: Number(expectancyUsd.toFixed(2)),
        profitFactor: grossLoss > 0 ? Number((grossProfit / grossLoss).toFixed(2)) : grossProfit > 0 ? null : 0,
        totalFeesUsd: Number(resolvedTotalFees.toFixed(2)),
        totalSlippageUsd: Number(resolvedTotalSlippage.toFixed(2)),
        totalCostDragUsd: Number((resolvedTotalFees + resolvedTotalSlippage).toFixed(2)),
      },
      attributionByStrategy: Array.from(byStrategy.values()).map((s) => ({
        ...s,
        realizedPnlUsd: Number(s.realizedPnlUsd.toFixed(2)),
        feesUsd: Number(s.feesUsd.toFixed(2)),
      })),
      attributionBySymbol: Array.from(bySymbol.values()).map((s) => ({
        ...s,
        realizedPnlUsd: Number(s.realizedPnlUsd.toFixed(2)),
        volumeUsd: Number(s.volumeUsd.toFixed(2)),
      })),
      strategyComparison: backtests,
      equityHistory: snap.equityHistory,
      drawdownHistory,
      dailyReturns,
      winLossDistribution,
      reconciliation: (() => {
        const buyFees = cumulative.buyFeesUsd;
        const expectedEquity = snap.initialCashUsd + snap.realizedPnlUsd + snap.unrealizedPnlUsd - buyFees;
        const discrepancyUsd = Number((snap.equityUsd - expectedEquity).toFixed(2));
        return {
          expectedEquityUsd: Number(expectedEquity.toFixed(2)),
          actualEquityUsd: snap.equityUsd,
          discrepancyUsd,
          reconciled: Math.abs(discrepancyUsd) <= 1.0,
        };
      })(),
      journal: this.journal,
    };
  }

  exportTradesCsv(): string {
    const snap = this.executeEngine.getSnapshot();
    const header = [
      "TradeID",
      "OrderID",
      "ExecutedAtISO",
      "Symbol",
      "Side",
      "Quantity",
      "FillPrice",
      "FeeUSD",
      "SlippageUSD",
      "RealizedPnlUSD",
      "StrategyID",
      "Mode",
    ].join(",");
    const rows = snap.trades.map((t) =>
      [
        t.id,
        t.orderId,
        new Date(t.executedAt).toISOString(),
        t.symbol,
        t.side,
        t.quantity,
        t.price,
        t.feeUsd,
        t.slippageUsd,
        t.realizedPnlUsd,
        t.strategyId,
        t.executionMode,
      ]
        .map(csvEscape)
        .join(","),
    );
    return [header, ...rows].join("\n");
  }

  protected getMetrics() {
    return {
      reportsGenerated: this.reportsGenerated,
      journalEntries: this.journal.length,
    };
  }
}
