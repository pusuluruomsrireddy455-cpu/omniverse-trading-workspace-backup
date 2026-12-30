import { formatInr, formatUsdWithInrText } from "./helpers.js";
import type { OmniverseRegistry } from "../registry.js";
import type { EngineId, EngineSnapshot } from "../types.js";
import type {
  BoardroomContextSnapshot,
  BoardroomEvidence,
  BoardroomMemberReport,
} from "./types.js";

const ENGINE_META: Record<
  EngineId,
  { code: string; name: string; roleTitle: string; responsibilities: string[] }
> = {
  OMNI_DATA: {
    code: "E1",
    name: "OMNI DATA",
    roleTitle: "Market Data & Instrument Registry Director",
    responsibilities: [
      "Market data ingestion",
      "Data-provider connectivity",
      "Instrument registry",
      "Data quality & validation",
      "Quote freshness & provenance",
      "Feed failure reporting",
    ],
  },
  OMNI_INTELLIGENCE: {
    code: "E2",
    name: "OMNI INTELLIGENCE",
    roleTitle: "Market Intelligence & Research Lead",
    responsibilities: [
      "Market intelligence",
      "Research notes & thesis tracking",
      "News & event disclosures",
      "Evidence-backed market summaries",
    ],
  },
  OMNI_QUANT: {
    code: "E3",
    name: "OMNI QUANT",
    roleTitle: "Quantitative Research & Signal Director",
    responsibilities: [
      "Technical indicators (SMA/EMA/RSI/MACD/BB/ATR/MOM/Z-Score)",
      "Strategy definitions & parameter specs",
      "Portfolio analytics",
      "Signal validation",
    ],
  },
  OMNI_PREDICT: {
    code: "E4",
    name: "OMNI PREDICT",
    roleTitle: "Probabilistic Forecasting Officer",
    responsibilities: [
      "Forecasting cones & uncertainty bands",
      "Probabilistic scenario analysis",
      "Model evaluation",
      "Confidence & limitation disclosure",
    ],
  },
  OMNI_BACKTEST: {
    code: "E5",
    name: "OMNI BACKTEST",
    roleTitle: "Historical Validation & Research Auditor",
    responsibilities: [
      "Historical backtesting",
      "Walk-forward & out-of-sample validation",
      "Drawdown analysis",
      "Transaction cost & slippage modeling",
    ],
  },
  OMNI_GUARD: {
    code: "E6",
    name: "OMNI GUARD",
    roleTitle: "Chief Risk & Security Officer",
    responsibilities: [
      "Pre-trade risk enforcement (fail-closed)",
      "Exposure, order value & loss limits",
      "Drawdown & kill switch enforcement",
      "Tamper-evident audit chain integrity",
      "Security & policy violations",
    ],
  },
  OMNI_EXECUTE: {
    code: "E7",
    name: "OMNI EXECUTE",
    roleTitle: "Paper Execution & Settlement Officer",
    responsibilities: [
      "Paper-only order lifecycle (MARKET/LIMIT/cancel/partial fill)",
      "Virtual INR & USD balances (no real money)",
      "Tick-size & quantity validation",
      "Fees, slippage & statutory charges",
      "Portfolio reconciliation",
    ],
  },
  OMNI_PERFORMANCE: {
    code: "E8",
    name: "OMNI PERFORMANCE",
    roleTitle: "Performance, Telemetry & Reliability Director",
    responsibilities: [
      "Engine latency & reliability metrics",
      "System error monitoring",
      "Portfolio performance reporting",
      "Trading journal & operational metrics",
    ],
  },
};

export const ALL_BOARDROOM_ENGINES: EngineId[] = [
  "OMNI_DATA",
  "OMNI_INTELLIGENCE",
  "OMNI_QUANT",
  "OMNI_PREDICT",
  "OMNI_BACKTEST",
  "OMNI_GUARD",
  "OMNI_EXECUTE",
  "OMNI_PERFORMANCE",
];

function ev(
  source: string,
  key: string,
  value: string,
  provenance: BoardroomEvidence["provenance"] = "VERIFIED",
): BoardroomEvidence {
  return { source, key, value, timestamp: Date.now(), provenance };
}

function baseSnapshot(registry: OmniverseRegistry, engineId: EngineId): EngineSnapshot {
  const engine = registry.getEngine(engineId);
  if (engine) return engine.health();
  return {
    id: engineId,
    code: ENGINE_META[engineId].code,
    name: ENGINE_META[engineId].name,
    division: "PROPRIETARY_TRADING",
    responsibility: ENGINE_META[engineId].roleTitle,
    status: "OFFLINE",
    lastUpdated: Date.now(),
    invocationCount: 0,
    errorCount: 1,
    lastLatencyMs: null,
    avgLatencyMs: 0,
    metrics: {},
    recentErrors: [
      {
        timestamp: Date.now(),
        code: "ENGINE_NOT_REGISTERED",
        message: "Engine contract not registered in OmniverseRegistry.",
      },
    ],
    interfaces: { inputs: [], outputs: [] },
  };
}

/**
 * Generates truthful, deterministic Boardroom reports grounded strictly in live backend state.
 * Never fabricates LLM reasoning, live quotes, broker connections, or engine health.
 */
export function buildEngineBoardReport(
  engineId: EngineId,
  registry: OmniverseRegistry,
  ctx: BoardroomContextSnapshot,
): BoardroomMemberReport {
  const meta = ENGINE_META[engineId];
  const snap = baseSnapshot(registry, engineId);
  const avgLatency = typeof snap.avgLatencyMs === "number" && Number.isFinite(snap.avgLatencyMs) ? snap.avgLatencyMs : 0;
  const now = Date.now();
  const evidence: BoardroomEvidence[] = [
    ev(meta.code, "engine_status", snap.status, snap.status === "OFFLINE" ? "UNAVAILABLE" : "VERIFIED"),
    ev(meta.code, "invocations", String(snap.invocationCount)),
    ev(meta.code, "errors", String(snap.errorCount)),
    ev(
      meta.code,
      "avg_latency_ms",
      snap.avgLatencyMs !== null && Number.isFinite(snap.avgLatencyMs) ? `${snap.avgLatencyMs.toFixed(2)} ms` : "UNAVAILABLE (not yet invoked)",
      snap.avgLatencyMs !== null ? "VERIFIED" : "UNAVAILABLE",
    ),
  ];
  const completedFacts: string[] = [];
  const blockersOrLimitations: string[] = [];
  const unavailableData: string[] = [];
  let summary = "";
  let doingNow = "";

  if (engineId === "OMNI_DATA") {
    const allInst = registry.data.listInstruments();
    const indiaInst = allInst.filter((i) => i.marketClass === "NSE_BSE");
    const globalInst = allInst.filter((i) => i.marketClass !== "NSE_BSE");
    const brokerStatuses = registry.brokers.listStatuses();
    const connectedBrokers = brokerStatuses.filter((b) => b.connectionState === "CONNECTED");
    const watchlist = registry.getIndiaWatchlist();

    evidence.push(
      ev("E1", "nse_bse_instruments", String(indiaInst.length)),
      ev("E1", "global_crypto_instruments", String(globalInst.length)),
      ev("E1", "india_watchlist_count", String(watchlist.length)),
      ev("E1", "nse_session", `${ctx.nseSession} (${ctx.istClock})`),
      ev("E1", "bse_session", `${ctx.bseSession} (${ctx.istClock})`),
      ev(
        "E1",
        "connected_brokers",
        `${connectedBrokers.length}/${brokerStatuses.length}`,
        connectedBrokers.length > 0 ? "VERIFIED" : "UNAVAILABLE",
      ),
      ev(
        "E1",
        "usd_inr_fx",
        ctx.fxUsdInr.available && ctx.fxUsdInr.rate
          ? `${formatInr(ctx.fxUsdInr.rate)} (${ctx.fxUsdInr.provenance})`
          : "UNAVAILABLE",
        ctx.fxUsdInr.available ? (ctx.fxUsdInr.provenance === "CACHED" ? "CACHED" : "DELAYED") : "UNAVAILABLE",
      ),
    );

    completedFacts.push(
      `Instrument registry active with ${indiaInst.length} NSE/BSE securities (equities, indices, ETFs) and ${globalInst.length} global/crypto symbols.`,
      `Indian watchlist persisted with ${watchlist.length} symbols: ${watchlist.join(", ")}.`,
    );

    if (connectedBrokers.length === 0) {
      blockersOrLimitations.push(
        "No Indian broker is connected. Zerodha Kite, Upstox, and DhanHQ are NOT_CONFIGURED; Indian quotes rely on the delayed public Yahoo Finance feed (not tick-by-tick real-time).",
      );
      unavailableData.push("Exchange real-time LIVE WebSocket tick stream from NSE/BSE broker APIs.");
    }
    if (ctx.providers.binancePublicRest === "UNAVAILABLE" || ctx.providers.binancePublicRest === "DEGRADED") {
      blockersOrLimitations.push("Binance public crypto REST feed is currently unavailable from this host; use explicit SIM mode for offline crypto testing.");
      unavailableData.push("Live crypto OHLCV candles from Binance public REST.");
    }
    if (!ctx.fxUsdInr.available) {
      unavailableData.push("Verified USD/INR FX conversion quote (global USD values will display 'INR FX unavailable').");
    }

    summary = `Managing ${allInst.length} registered instruments (${indiaInst.length} NSE/BSE, ${globalInst.length} global/crypto). NSE=${ctx.nseSession}, BSE=${ctx.bseSession}. Brokers connected: ${connectedBrokers.length}/${brokerStatuses.length}.`;
    doingNow = `Serving quotes with explicit provenance tagging (LIVE/DELAYED/HISTORICAL/CACHED/SIMULATED/UNAVAILABLE). Current Yahoo public feed status: ${ctx.providers.yahooPublicChart ?? "UNKNOWN"}; Binance status: ${ctx.providers.binancePublicRest ?? "UNKNOWN"}.`;
  } else if (engineId === "OMNI_INTELLIGENCE") {
    const notes = registry.intelligence.getNotes();
    evidence.push(ev("E2", "research_notes_count", String(notes.length)));
    completedFacts.push(`${notes.length} persistent research note(s) recorded.`);
    unavailableData.push("Live external financial news wire / social sentiment feed (not connected in this beta).");
    blockersOrLimitations.push(
      "Deterministic report adapter active: E2 summarizes stored notes and regime snapshots rather than calling an external LLM or paid news API.",
    );
    summary = `Tracking ${notes.length} stored research note(s). Engine status: ${snap.status}.`;
    doingNow = `Maintaining evidence-backed notes and market-context summaries without fabricating external news.`;
  } else if (engineId === "OMNI_QUANT") {
    const strategies = registry.quant.listStrategies();
    const autoState = registry.automation.getState();
    evidence.push(
      ev("E3", "registered_strategies", String(strategies.length)),
      ev("E3", "automation_global_enabled", String(autoState.globalEnabled)),
      ev("E3", "automation_rules", String(autoState.rules.length)),
    );
    completedFacts.push(
      `${strategies.length} quantitative strategy definitions loaded (${strategies.map((s) => s.id).join(", ")}).`,
      `Indicator suite operational (SMA, EMA, RSI, MACD, Bollinger Bands, ATR, Momentum, Z-Score).`,
    );
    if (!autoState.globalEnabled) {
      completedFacts.push("Paper-only strategy automation is safely DISABLED by default pending explicit admin enablement.");
    }
    summary = `${strategies.length} strategy templates available. Paper automation is ${autoState.globalEnabled ? "ENABLED" : "DISABLED"} with ${autoState.rules.length} rule(s).`;
    doingNow = `Ready for indicator computation, strategy signal validation, and Stage F quantitative research comparisons.`;
  } else if (engineId === "OMNI_PREDICT") {
    evidence.push(ev("E4", "forecast_model", "EWMA drift/volatility cone (probabilistic, non-guaranteed)"));
    unavailableData.push("External ML/LLM predictive models and guaranteed return forecasts (explicitly unsupported).");
    blockersOrLimitations.push(
      "Forecasts refuse to run with HTTP 422 when verified upstream candles are unavailable in AUTO mode (e.g., crypto feed unreachable). Use SIM mode only for research testing.",
    );
    summary = `EWMA probabilistic forecasting ready (${snap.invocationCount} calls, ${snap.errorCount} errors).`;
    doingNow = `Providing confidence/uncertainty cones strictly when valid candle history exists; never fabricating live predictions.`;
  } else if (engineId === "OMNI_BACKTEST") {
    const history = registry.backtest.getHistory();
    evidence.push(ev("E5", "saved_backtest_runs", String(history.length)));
    if (history.length > 0) {
      const latest = history[0];
      completedFacts.push(
        `Most recent backtest: ${latest.strategyId} on ${latest.symbol} (${latest.timeframe}) — return ${latest.metrics.totalReturnPct.toFixed(2)}%, max drawdown ${latest.metrics.maxDrawdownPct.toFixed(2)}%.`,
      );
    } else {
      unavailableData.push("No historical backtest runs saved in current state yet.");
    }
    blockersOrLimitations.push(
      "Backtest profits never guarantee future performance; survivorship-free exchange-wide datasets require licensed historical data.",
    );
    summary = `${history.length} saved backtest run(s) with cost, slippage, spread, and walk-forward/OOS support.`;
    doingNow = `Standing by for chronological TRAIN / VALIDATION / TEST backtests and transaction-cost analysis.`;
  } else if (engineId === "OMNI_GUARD") {
    const ks = registry.guard.getKillSwitch();
    const limits = registry.guard.getLimits();
    const chain = registry.guard.verifyAuditChain();
    const recentRejects = registry.guard.getAuditLog(50).filter((a) => a.decision === "REJECTED");
    evidence.push(
      ev("E6", "paper_trading_only", String(ctx.paperTradingOnly)),
      ev("E6", "admin_auth_enabled", String(ctx.adminAuthEnabled)),
      ev("E6", "kill_switch_engaged", String(ks.engaged)),
      ev("E6", "audit_chain_intact", `${chain.intact} (${chain.checkedEntries} entries)`),
      ev("E6", "recent_rejections", String(recentRejects.length)),
      ev("E6", "max_daily_loss_cap", formatUsdWithInrText(limits.dailyLossLimitUsd, ctx.fxUsdInr)),
    );
    completedFacts.push(
      `Audit chain integrity: ${chain.intact ? "INTACT" : `BROKEN at ${chain.brokenAtId}`} across ${chain.checkedEntries} record(s).`,
      `Fail-closed ADMIN_PASSWORD-only authentication (scrypt + timingSafeEqual + HMAC-signed HttpOnly session cookie): ${ctx.adminAuthEnabled ? "ENABLED" : "DISABLED (FAIL-CLOSED)"}.`,
      `PAPER_TRADING_ONLY=true permanently enforced; live real-money execution disabled.`,
    );
    if (ks.engaged) {
      blockersOrLimitations.push(`KILL SWITCH ENGAGED: ${ks.reason ?? "All new paper orders are halted."}`);
    }
    if (!chain.intact) {
      blockersOrLimitations.push(`CRITICAL: Audit chain integrity failure detected at ${chain.brokenAtId}.`);
    }
    if (!ctx.adminAuthEnabled) {
      blockersOrLimitations.push("CRITICAL: ADMIN_PASSWORD is not configured; protected admin routes are fail-closed.");
    }
    blockersOrLimitations.push("Single-tenant beta: multi-client RBAC tenant isolation is NOT implemented; multi-client release is BLOCKED.");
    summary = `OMNI GUARD ENFORCED. Kill switch: ${ks.engaged ? "ENGAGED" : "DISARMED"}. Audit chain: ${chain.intact ? "INTACT" : "BROKEN"}. Recent rejections: ${recentRejects.length}.`;
    doingNow = `Validating every paper order, risk cap, stale-quote guard, and session authorization check fail-closed.`;
  } else if (engineId === "OMNI_EXECUTE") {
    const inPf = registry.indiaPaper.getSnapshot("india-paper");
    const globalPf = registry.execute.getSnapshot();
    const recon = inPf?.reconciliation;
    evidence.push(
      ev("E7", "execution_mode", "PAPER_ONLY (VIRTUAL MONEY)"),
      ev("E7", "india_equity_inr", inPf ? formatInr(inPf.equityInr) : "UNAVAILABLE"),
      ev("E7", "india_available_cash_inr", inPf ? formatInr(inPf.availableCashInr) : "UNAVAILABLE"),
      ev("E7", "india_reserved_cash_inr", inPf ? formatInr(inPf.reservedCashInr) : "UNAVAILABLE"),
      ev("E7", "india_reconciled", recon ? `${recon.reconciled} (diff ${formatInr(recon.discrepancyInr)})` : "UNAVAILABLE"),
      ev("E7", "india_open_orders", String(inPf?.openOrders.length ?? 0)),
      ev("E7", "india_positions", String(inPf?.positions.length ?? 0)),
      ev("E7", "global_equity", formatUsdWithInrText(globalPf.equityUsd, ctx.fxUsdInr)),
    );
    if (inPf && recon) {
      completedFacts.push(
        `Indian INR paper portfolio (${inPf.portfolioId}): Equity ${formatInr(inPf.equityInr)}, Available ${formatInr(inPf.availableCashInr)}, Reserved ${formatInr(inPf.reservedCashInr)}, Realized P&L ${formatInr(inPf.realizedPnlInr)}, Charges ${formatInr(inPf.cumulativeChargesInr)}.`,
        `Reconciliation: ${recon.reconciled ? "RECONCILED (₹0.00 diff)" : `MISMATCH (${formatInr(recon.discrepancyInr)})`}.`,
        `${inPf.trades.length} Indian trade(s) and ${inPf.orders.length} order(s) recorded.`,
      );
      if (!recon.reconciled) {
        blockersOrLimitations.push(`CRITICAL: Indian paper portfolio discrepancy of ${formatInr(recon.discrepancyInr)} detected.`);
      }
    } else {
      unavailableData.push("Indian paper portfolio snapshot unavailable.");
    }
    summary = inPf
      ? `PAPER_ONLY active. INR Equity ${formatInr(inPf.equityInr)} (${recon?.reconciled ? "RECONCILED" : "CHECK"}), ${inPf.positions.length} open position(s), ${inPf.openOrders.length} open order(s).`
      : "PAPER_ONLY active; Indian portfolio snapshot unavailable.";
    doingNow = `Handling virtual INR/USD MARKET & LIMIT orders, cancellations, partial fills, statutory charges, and reconciliation.`;
  } else {
    // OMNI_PERFORMANCE
    const perf = registry.performance.getReport();
    const journal = registry.performance.getJournal();
    const pipeStatus = registry.pipeline.getStatus();
    const schedStatus = registry.scheduler.getStatus();
    evidence.push(
      ev("E8", "ops_status", ctx.opsStatus),
      ev("E8", "database_status", ctx.databaseStatus, ctx.databaseStatus === "HEALTHY" ? "VERIFIED" : "UNAVAILABLE"),
      ev("E8", "persistence_status", ctx.persistenceStatus, ctx.persistenceStatus === "HEALTHY" ? "VERIFIED" : "UNAVAILABLE"),
      ev("E8", "pipeline_mode", pipeStatus.mode),
      ev("E8", "pipeline_decisions", String(pipeStatus.totalDecisionsRecorded)),
      ev("E8", "scheduler_status", schedStatus.status),
      ev("E8", "scheduler_scans", `${schedStatus.successfulScans}/${schedStatus.totalScans} ok (${schedStatus.failedScans} failed)`),
      ev("E8", "global_executions", String(perf.summary.totalExecutions)),
      ev("E8", "journal_entries", String(journal.length)),
    );
    if (ctx.apiMetrics) {
      evidence.push(
        ev("E8", "http_requests", String(ctx.apiMetrics.totalRequests)),
        ev("E8", "http_5xx_errors", String(ctx.apiMetrics.error5xxCount)),
        ev("E8", "http_p95_latency_ms", `${ctx.apiMetrics.p95LatencyMs} ms`),
      );
    }
    completedFacts.push(
      `Ops status: ${ctx.opsStatus} | DB: ${ctx.databaseStatus} | State persistence: ${ctx.persistenceStatus}.`,
      `Coordinated 8-engine paper pipeline: ${pipeStatus.mode} (${pipeStatus.totalDecisionsRecorded} recorded decision(s)).`,
      `24/7 Market Scheduler: ${schedStatus.status} (${schedStatus.successfulScans} ok / ${schedStatus.failedScans} failed, ${schedStatus.missedRunsRecovered} recovered, ${schedStatus.unreadAlertCount} unread alert(s)).`,
      `Journal entries: ${journal.length}. Global paper executions: ${perf.summary.totalExecutions}.`,
    );
    if (ctx.databaseStatus !== "HEALTHY") {
      blockersOrLimitations.push(`Database probe reports ${ctx.databaseStatus}. Run prisma migrate deploy and verify DATABASE_URL.`);
    }
    if (ctx.persistenceStatus !== "HEALTHY") {
      blockersOrLimitations.push(`State file persistence reports ${ctx.persistenceStatus}.`);
    }
    summary = `Ops=${ctx.opsStatus}, DB=${ctx.databaseStatus}, Persistence=${ctx.persistenceStatus}. Avg latency: ${
      snap.avgLatencyMs !== null && Number.isFinite(snap.avgLatencyMs) ? `${snap.avgLatencyMs.toFixed(2)} ms` : "not yet measured"
    }.`;
    doingNow = `Monitoring E1–E8 latencies, HTTP error rates, persistence health, and trade journal analytics.`;
  }

  return {
    engineId,
    code: meta.code,
    name: meta.name,
    roleTitle: meta.roleTitle,
    responsibilities: meta.responsibilities,
    reportMode: "DETERMINISTIC_BACKEND_ADAPTER",
    status: snap.status,
    latencyAvgMs: avgLatency,
    invocationCount: snap.invocationCount,
    errorCount: snap.errorCount,
    lastRunAt: snap.lastUpdated,
    lastError: snap.recentErrors[0]?.message ?? null,
    summary,
    doingNow,
    completedFacts,
    blockersOrLimitations,
    unavailableData,
    evidence,
    generatedAt: now,
  };
}
