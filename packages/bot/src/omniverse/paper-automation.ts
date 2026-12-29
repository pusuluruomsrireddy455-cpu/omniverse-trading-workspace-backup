import crypto from "node:crypto";
import type { OmniverseRegistry } from "./registry.js";
import type { StrategyId, Timeframe } from "./types.js";

export interface PaperAutomationRule {
  id: string;
  enabled: boolean; // ALWAYS defaults to false; requires explicit operator enablement
  portfolioId: string; // "india-paper" | "primary-paper"
  symbol: string;
  timeframe: Timeframe;
  strategyId: StrategyId;
  orderQuantity: number;
  maxPositionQty: number;
  dataMode: "auto" | "simulated";
  lastEvaluatedAt: number | null;
  lastSignal: "BUY" | "SELL" | "HOLD" | null;
  lastDecision: string | null;
  createdAt: number;
}

export interface AutomationAuditEntry {
  id: string;
  ruleId: string;
  timestamp: number;
  symbol: string;
  strategyId: StrategyId;
  signal: "BUY" | "SELL" | "HOLD";
  action: "EXECUTED_PAPER" | "SKIPPED" | "BLOCKED_GUARD" | "HALTED_KILL_SWITCH" | "ERROR";
  reason: string;
}

/**
 * Paper-Only Strategy Automation Controller.
 * - Permanently PAPER_TRADING_ONLY (zero live execution paths).
 * - Disabled by default; every rule requires explicit admin enablement.
 * - Every signal passes OMNI_GUARD (fail-closed) and emergency kill switch.
 * - Full immutable audit trail recorded for every evaluation.
 */
export class PaperAutomationController {
  private globalEnabled = false;
  private rules = new Map<string, PaperAutomationRule>();
  private audit: AutomationAuditEntry[] = [];

  getState() {
    return {
      paperTradingOnly: true as const,
      globalEnabled: this.globalEnabled,
      rules: Array.from(this.rules.values()),
      audit: this.audit.slice(0, 50),
      disclaimer:
        "Paper-only automation for research validation. Backtested or simulated profits do NOT guarantee future performance.",
    };
  }

  private pushAudit(entry: Omit<AutomationAuditEntry, "id" | "timestamp">) {
    this.audit.unshift({
      id: `auto_${crypto.randomUUID().slice(0, 8)}`,
      timestamp: Date.now(),
      ...entry,
    });
    if (this.audit.length > 200) this.audit.length = 200;
  }

  setGlobalEnabled(enabled: boolean, registry: OmniverseRegistry): { ok: boolean; globalEnabled: boolean; error?: string } {
    if (enabled && registry.guard.getKillSwitch().engaged) {
      return {
        ok: false,
        globalEnabled: false,
        error: "Cannot enable paper automation while OMNI GUARD kill switch is engaged.",
      };
    }
    this.globalEnabled = enabled;
    return { ok: true, globalEnabled: this.globalEnabled };
  }

  emergencyStop(): { ok: true; globalEnabled: false } {
    this.globalEnabled = false;
    for (const r of this.rules.values()) {
      r.enabled = false;
    }
    this.pushAudit({
      ruleId: "ALL",
      symbol: "ALL",
      strategyId: "EMA_CROSSOVER",
      signal: "HOLD",
      action: "HALTED_KILL_SWITCH",
      reason: "Emergency stop invoked: all paper-only automation rules disabled.",
    });
    return { ok: true, globalEnabled: false };
  }

  upsertRule(input: {
    id?: string;
    enabled?: boolean;
    portfolioId?: string;
    symbol: string;
    timeframe: Timeframe;
    strategyId: StrategyId;
    orderQuantity: number;
    maxPositionQty: number;
    dataMode?: "auto" | "simulated";
  }): { ok: boolean; rule?: PaperAutomationRule; error?: string } {
    const qty = Number(input.orderQuantity);
    const maxQty = Number(input.maxPositionQty);
    if (!Number.isFinite(qty) || qty <= 0) return { ok: false, error: "orderQuantity must be positive." };
    if (!Number.isFinite(maxQty) || maxQty < qty) return { ok: false, error: "maxPositionQty must be >= orderQuantity." };

    const id = input.id?.trim() || `rule_${crypto.randomUUID().slice(0, 8)}`;
    const existing = this.rules.get(id);
    const rule: PaperAutomationRule = {
      id,
      enabled: Boolean(input.enabled ?? false),
      portfolioId: input.portfolioId === "primary-paper" ? "primary-paper" : "india-paper",
      symbol: input.symbol.trim().toUpperCase(),
      timeframe: input.timeframe,
      strategyId: input.strategyId,
      orderQuantity: qty,
      maxPositionQty: maxQty,
      dataMode: input.dataMode === "simulated" ? "simulated" : "auto",
      lastEvaluatedAt: existing?.lastEvaluatedAt ?? null,
      lastSignal: existing?.lastSignal ?? null,
      lastDecision: existing?.lastDecision ?? null,
      createdAt: existing?.createdAt ?? Date.now(),
    };
    this.rules.set(id, rule);
    return { ok: true, rule };
  }

  deleteRule(id: string): boolean {
    return this.rules.delete(id);
  }

  async evaluateRuleOnce(ruleId: string, registry: OmniverseRegistry) {
    const rule = this.rules.get(ruleId);
    if (!rule) return { ok: false, error: "Automation rule not found." };
    if (!this.globalEnabled || !rule.enabled) {
      this.pushAudit({
        ruleId: rule.id,
        symbol: rule.symbol,
        strategyId: rule.strategyId,
        signal: "HOLD",
        action: "SKIPPED",
        reason: "Rule or global paper automation is disabled.",
      });
      return { ok: true, action: "SKIPPED", signal: "HOLD" };
    }
    if (registry.guard.getKillSwitch().engaged) {
      this.emergencyStop();
      return { ok: false, action: "HALTED_KILL_SWITCH", error: "Kill switch engaged." };
    }

    const series = await registry.data.getMarketSeries({
      symbol: rule.symbol,
      timeframe: rule.timeframe,
      limit: 120,
      mode: rule.dataMode,
    });
    if (series.candles.length < 30 || series.provenance === "UNAVAILABLE") {
      rule.lastEvaluatedAt = Date.now();
      rule.lastDecision = "UNAVAILABLE_DATA";
      this.pushAudit({
        ruleId: rule.id,
        symbol: rule.symbol,
        strategyId: rule.strategyId,
        signal: "HOLD",
        action: "SKIPPED",
        reason: "Insufficient or unavailable market data.",
      });
      return { ok: true, action: "SKIPPED", signal: "HOLD", reason: "Insufficient market data." };
    }

    const { events } = registry.quant.generateSignalEvents(rule.strategyId, series.candles, {});
    const latestEvent = events[events.length - 1];
    const latestBarTime = series.candles[series.candles.length - 1].timestamp;
    const isFreshSignal = latestEvent && latestEvent.timestamp === latestBarTime;
    const signal: "BUY" | "SELL" | "HOLD" = isFreshSignal ? latestEvent.signal : "HOLD";
    rule.lastEvaluatedAt = Date.now();
    rule.lastSignal = signal;

    if (signal === "HOLD") {
      rule.lastDecision = "HOLD (no fresh causal signal on latest bar)";
      this.pushAudit({
        ruleId: rule.id,
        symbol: rule.symbol,
        strategyId: rule.strategyId,
        signal: "HOLD",
        action: "SKIPPED",
        reason: rule.lastDecision,
      });
      return { ok: true, action: "SKIPPED", signal: "HOLD" };
    }

    if (rule.portfolioId === "india-paper") {
      const snap = registry.indiaPaper.getSnapshot("india-paper");
      const heldQty = snap?.positions.find((p) => p.symbol.toUpperCase() === rule.symbol)?.quantity ?? 0;
      if (signal === "BUY" && heldQty + rule.orderQuantity > rule.maxPositionQty) {
        rule.lastDecision = `SKIPPED: maxPositionQty (${rule.maxPositionQty}) reached.`;
        this.pushAudit({
          ruleId: rule.id,
          symbol: rule.symbol,
          strategyId: rule.strategyId,
          signal,
          action: "SKIPPED",
          reason: rule.lastDecision,
        });
        return { ok: true, action: "SKIPPED", signal, reason: rule.lastDecision };
      }
      if (signal === "SELL" && heldQty < rule.orderQuantity) {
        rule.lastDecision = `SKIPPED: insufficient holdings (${heldQty}) to sell ${rule.orderQuantity}.`;
        this.pushAudit({
          ruleId: rule.id,
          symbol: rule.symbol,
          strategyId: rule.strategyId,
          signal,
          action: "SKIPPED",
          reason: rule.lastDecision,
        });
        return { ok: true, action: "SKIPPED", signal, reason: rule.lastDecision };
      }

      const res = await registry.indiaPaper.submitOrder({
        portfolioId: "india-paper",
        symbol: rule.symbol,
        side: signal,
        type: "MARKET",
        quantity: rule.orderQuantity,
        strategyId: `AUTO:${rule.strategyId}`,
        dataMode: rule.dataMode,
        allowSimulatedForTesting: rule.dataMode === "simulated",
      });
      rule.lastDecision = res.ok ? `EXECUTED_PAPER ${res.order?.id}` : `BLOCKED (${res.code})`;
      this.pushAudit({
        ruleId: rule.id,
        symbol: rule.symbol,
        strategyId: rule.strategyId,
        signal,
        action: res.ok ? "EXECUTED_PAPER" : "BLOCKED_GUARD",
        reason: res.ok ? `Paper order ${res.order?.id} executed via OMNI_GUARD.` : res.error || "Rejected.",
      });
      return { ok: res.ok, action: res.ok ? "EXECUTED_PAPER" : "BLOCKED_GUARD", signal, order: res.order, error: res.error };
    }

    // primary-paper (USD)
    const snap = registry.execute.getSnapshot();
    const heldQty = snap.positions.find((p) => p.symbol.toUpperCase() === rule.symbol)?.quantity ?? 0;
    if (signal === "BUY" && heldQty + rule.orderQuantity > rule.maxPositionQty) {
      rule.lastDecision = `SKIPPED: maxPositionQty (${rule.maxPositionQty}) reached.`;
      this.pushAudit({ ruleId: rule.id, symbol: rule.symbol, strategyId: rule.strategyId, signal, action: "SKIPPED", reason: rule.lastDecision });
      return { ok: true, action: "SKIPPED", signal, reason: rule.lastDecision };
    }
    const lastClose = series.candles[series.candles.length - 1].close;
    const res = registry.execute.submitOrder({
      symbol: rule.symbol,
      side: signal,
      type: "MARKET",
      quantity: rule.orderQuantity,
      referencePrice: lastClose,
      priceProvenance: series.provenance,
      priceSource: series.source,
      priceTimestamp: series.lastCandleTimestamp ?? latestBarTime,
      strategyId: `AUTO:${rule.strategyId}`,
      mode: "PAPER_ONLY",
    });
    rule.lastDecision = res.ok ? `EXECUTED_PAPER ${res.order?.id}` : `BLOCKED (${res.code})`;
    this.pushAudit({
      ruleId: rule.id,
      symbol: rule.symbol,
      strategyId: rule.strategyId,
      signal,
      action: res.ok ? "EXECUTED_PAPER" : "BLOCKED_GUARD",
      reason: res.ok ? `Paper order ${res.order?.id} executed via OMNI_GUARD.` : res.error || "Rejected.",
    });
    return { ok: res.ok, action: res.ok ? "EXECUTED_PAPER" : "BLOCKED_GUARD", signal, order: res.order, error: res.error };
  }
}
