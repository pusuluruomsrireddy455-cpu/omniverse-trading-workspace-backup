import crypto from "node:crypto";
import { BaseOmniverseEngine } from "./engine-base.js";
import type {
  MarketClass,
  RiskAuditEntry,
  RiskKillSwitchState,
  RiskLimits,
  RiskValidationRequest,
  RiskValidationResult,
} from "./types.js";

export const DEFAULT_RISK_LIMITS: RiskLimits = {
  maxPositionExposurePct: 35,
  maxPortfolioExposurePct: 80,
  maxOrderNotionalUsd: 25_000,
  dailyLossLimitUsd: 5_000,
  maxDrawdownPct: 15,
  duplicateWindowMs: 5_000,
  allowedMarketClasses: ["CRYPTO", "NSE_BSE", "INTL_EQUITIES", "FOREX", "COMMODITIES"],
};

const MAX_AUDIT_ENTRIES = 200;

export class OmniGuardEngine extends BaseOmniverseEngine {
  readonly id = "OMNI_GUARD" as const;
  readonly code = "E6";
  readonly name = "OMNI GUARD";
  readonly division = "PROPRIETARY_TRADING" as const;
  override readonly criticalProtected = true;
  readonly responsibility =
    "Independent fail-closed risk gate enforcing exposure caps, order size limits, daily loss & drawdown stops, duplicate protection, kill switch, and audit logs.";
  protected readonly inputs = ["RiskValidationRequest", "RiskLimits", "Kill switch commands"];
  protected readonly outputs = ["RiskValidationResult (allow/reject)", "Immutable RiskAuditEntry log"];

  private limits: RiskLimits = { ...DEFAULT_RISK_LIMITS };
  private killSwitch: RiskKillSwitchState = {
    engaged: false,
    reason: null,
    updatedAt: Date.now(),
    updatedBy: "system",
  };
  private auditLog: RiskAuditEntry[] = [];
  private recentOrderFingerprints = new Map<string, number>();
  private allowedCount = 0;
  private rejectedCount = 0;

  constructor(private onStateChange?: () => void) {
    super();
  }

  hydrate(data?: { limits?: Partial<RiskLimits>; killSwitch?: RiskKillSwitchState; auditLog?: RiskAuditEntry[] }) {
    if (!data) return;
    if (data.limits) {
      this.limits = this.sanitizeLimits(data.limits);
    }
    if (data.killSwitch && typeof data.killSwitch.engaged === "boolean") {
      this.killSwitch = {
        engaged: data.killSwitch.engaged,
        reason: data.killSwitch.reason ?? null,
        updatedAt: data.killSwitch.updatedAt || Date.now(),
        updatedBy: data.killSwitch.updatedBy || "system",
      };
      this.status = this.killSwitch.engaged ? "DEGRADED" : "HEALTHY";
    }
    if (Array.isArray(data.auditLog)) {
      this.auditLog = data.auditLog
        .filter(
          (e): e is RiskAuditEntry =>
            Boolean(e) &&
            typeof e === "object" &&
            typeof e.id === "string" &&
            Number.isFinite(e.timestamp) &&
            typeof e.decision === "string" &&
            typeof e.code === "string" &&
            typeof e.reason === "string",
        )
        .slice(0, MAX_AUDIT_ENTRIES);
    }
  }

  private sanitizeLimits(patch: Partial<RiskLimits>): RiskLimits {
    const clamp = (v: unknown, min: number, max: number, fallback: number) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
    };
    const allowedMarkets: MarketClass[] = Array.isArray(patch.allowedMarketClasses)
      ? patch.allowedMarketClasses.filter((m): m is MarketClass =>
          ["CRYPTO", "NSE_BSE", "INTL_EQUITIES", "FOREX", "COMMODITIES"].includes(m),
        )
      : this.limits.allowedMarketClasses;

    const maxPortfolioExposurePct = clamp(
      patch.maxPortfolioExposurePct,
      1,
      100,
      this.limits.maxPortfolioExposurePct,
    );
    const maxPositionExposurePct = Math.min(
      maxPortfolioExposurePct,
      clamp(patch.maxPositionExposurePct, 1, 100, this.limits.maxPositionExposurePct),
    );

    const allowedSymbols = Array.isArray(patch.allowedSymbols)
      ? Array.from(new Set(patch.allowedSymbols.filter((s): s is string => typeof s === "string" && s.trim().length > 0).map((s) => s.trim().toUpperCase().slice(0, 24))))
      : this.limits.allowedSymbols;
    const maxQuoteAgeMs =
      patch.maxQuoteAgeMs !== undefined
        ? clamp(patch.maxQuoteAgeMs, 5_000, 3_600_000, this.limits.maxQuoteAgeMs ?? 180_000)
        : this.limits.maxQuoteAgeMs;

    return {
      maxPositionExposurePct,
      maxPortfolioExposurePct,
      maxOrderNotionalUsd: clamp(patch.maxOrderNotionalUsd, 10, 1_000_000, this.limits.maxOrderNotionalUsd),
      dailyLossLimitUsd: clamp(patch.dailyLossLimitUsd, 10, 500_000, this.limits.dailyLossLimitUsd),
      maxDrawdownPct: clamp(patch.maxDrawdownPct, 1, 80, this.limits.maxDrawdownPct),
      duplicateWindowMs: clamp(patch.duplicateWindowMs, 500, 60_000, this.limits.duplicateWindowMs),
      allowedMarketClasses: allowedMarkets.length > 0 ? allowedMarkets : [...DEFAULT_RISK_LIMITS.allowedMarketClasses],
      ...(allowedSymbols !== undefined ? { allowedSymbols } : {}),
      ...(maxQuoteAgeMs !== undefined ? { maxQuoteAgeMs } : {}),
    };
  }

  getLimits(): RiskLimits {
    return { ...this.limits, allowedMarketClasses: [...this.limits.allowedMarketClasses] };
  }

  updateLimits(patch: Partial<RiskLimits>, actor = "Admin"): RiskLimits {
    this.limits = this.sanitizeLimits(patch);
    this.appendAudit({
      decision: "LIMIT_UPDATE",
      code: "LIMITS_UPDATED",
      symbol: null,
      side: null,
      notionalUsd: null,
      reason: `Risk limits updated by ${actor} (maxPos=${this.limits.maxPositionExposurePct}%, maxPort=${this.limits.maxPortfolioExposurePct}%, maxOrder=$${this.limits.maxOrderNotionalUsd}, maxDD=${this.limits.maxDrawdownPct}%).`,
    });
    this.onStateChange?.();
    return this.getLimits();
  }

  getKillSwitch(): RiskKillSwitchState {
    return { ...this.killSwitch };
  }

  setKillSwitch(engaged: boolean, reason: string | null, actor = "Admin"): RiskKillSwitchState {
    this.killSwitch = {
      engaged,
      reason: engaged ? (reason?.trim().slice(0, 200) || "Manual emergency shutdown") : null,
      updatedAt: Date.now(),
      updatedBy: actor.slice(0, 48),
    };
    this.status = engaged ? "DEGRADED" : "HEALTHY";
    this.appendAudit({
      decision: "KILL_SWITCH",
      code: engaged ? "KILL_SWITCH_ENGAGED" : "KILL_SWITCH_RELEASED",
      symbol: null,
      side: null,
      notionalUsd: null,
      reason: engaged
        ? `Emergency kill switch ENGAGED by ${actor}: ${this.killSwitch.reason}`
        : `Emergency kill switch RELEASED by ${actor}.`,
    });
    this.onStateChange?.();
    return this.getKillSwitch();
  }

  getAuditLog(limit = 50): RiskAuditEntry[] {
    return this.auditLog.slice(0, Math.min(Math.max(limit, 1), MAX_AUDIT_ENTRIES));
  }

  private computeAuditHash(entry: Omit<RiskAuditEntry, "entryHash">): string {
    const payload = [
      entry.prevHash ?? "GENESIS",
      entry.id,
      entry.timestamp,
      entry.decision,
      entry.code,
      entry.symbol ?? "",
      entry.side ?? "",
      entry.notionalUsd ?? "",
      entry.reason,
    ].join("|");
    return crypto.createHash("sha256").update(payload).digest("hex");
  }

  verifyAuditChain(): { intact: boolean; checkedEntries: number; brokenAtId: string | null } {
    const chained = this.auditLog.filter((e) => typeof e.entryHash === "string");
    if (chained.length === 0) return { intact: true, checkedEntries: 0, brokenAtId: null };
    // Reject unchained entries inserted ahead of/between chained entries
    let seenChained = false;
    let seenUnchainedAfter = false;
    for (const e of this.auditLog) {
      const hasHash = typeof e.entryHash === "string";
      if (hasHash && seenUnchainedAfter) {
        return { intact: false, checkedEntries: 1, brokenAtId: e.id };
      }
      if (hasHash) seenChained = true;
      else if (seenChained) seenUnchainedAfter = true;
    }
    // auditLog is newest-first; validate every entry hash and strict prevHash linkage
    for (let i = 0; i < chained.length; i += 1) {
      const curr = chained[i];
      const expected = this.computeAuditHash({
        id: curr.id,
        timestamp: curr.timestamp,
        decision: curr.decision,
        code: curr.code,
        symbol: curr.symbol,
        side: curr.side,
        notionalUsd: curr.notionalUsd,
        reason: curr.reason,
        prevHash: curr.prevHash,
      });
      if (curr.entryHash !== expected) {
        return { intact: false, checkedEntries: i + 1, brokenAtId: curr.id };
      }
      if (i + 1 < chained.length && curr.prevHash !== chained[i + 1].entryHash) {
        return { intact: false, checkedEntries: i + 1, brokenAtId: curr.id };
      }
    }
    return { intact: true, checkedEntries: chained.length, brokenAtId: null };
  }

  private appendAudit(entry: Omit<RiskAuditEntry, "id" | "timestamp" | "prevHash" | "entryHash">): string {
    const id = `rsk_${crypto.randomUUID().slice(0, 8)}`;
    const prevHash = this.auditLog[0]?.entryHash ?? "GENESIS";
    const base: Omit<RiskAuditEntry, "entryHash"> = {
      id,
      timestamp: Date.now(),
      ...entry,
      prevHash,
    };
    const entryHash = this.computeAuditHash(base);
    this.auditLog.unshift({
      ...base,
      entryHash,
    });
    if (this.auditLog.length > MAX_AUDIT_ENTRIES) {
      this.auditLog.length = MAX_AUDIT_ENTRIES;
    }
    return id;
  }

  /**
   * Fail-closed risk validation called synchronously before EVERY paper order.
   */
  validateOrder(req: RiskValidationRequest): RiskValidationResult {
    const started = performance.now();

    const reject = (code: string, reason: string, notionalUsd: number | null = null): RiskValidationResult => {
      this.rejectedCount += 1;
      const auditId = this.appendAudit({
        decision: "REJECTED",
        code,
        symbol: req?.symbol ?? null,
        side: req?.side ?? null,
        notionalUsd,
        reason,
      });
      this.recordSuccess(performance.now() - started);
      this.onStateChange?.();
      return { allowed: false, code, reason, auditId };
    };

    try {
      // 1. Fail-closed sanity checks
      if (!req || !req.symbol || !Number.isFinite(req.quantity) || !Number.isFinite(req.price)) {
        return reject("INVALID_ORDER_PAYLOAD", "Order payload invalid or contains non-finite values.");
      }
      if (req.quantity <= 0 || req.price <= 0) {
        return reject("NON_POSITIVE_ORDER", "Quantity and price must be strictly positive.");
      }
      if (!Number.isFinite(req.portfolioEquity) || req.portfolioEquity <= 0) {
        return reject("INVALID_EQUITY_STATE", "Portfolio equity state invalid; failing closed.");
      }

      const notional = req.quantity * req.price;
      if (!Number.isFinite(notional) || notional <= 0) {
        return reject("INVALID_ORDER_NOTIONAL", "Computed order notional is invalid or overflows finite bounds.");
      }

      // 2. Kill switch always wins
      if (this.killSwitch.engaged) {
        return reject(
          "KILL_SWITCH_ACTIVE",
          `Emergency kill switch engaged: ${this.killSwitch.reason ?? "trading halted"}.`,
          notional,
        );
      }

      // 3. Allowed market class & optional instrument allowlist check
      if (!this.limits.allowedMarketClasses.includes(req.marketClass)) {
        return reject(
          "MARKET_CLASS_BLOCKED",
          `Market class ${req.marketClass} is disabled in current risk policy.`,
          notional,
        );
      }
      if (
        Array.isArray(this.limits.allowedSymbols) &&
        this.limits.allowedSymbols.length > 0 &&
        !this.limits.allowedSymbols.map((s) => s.toUpperCase()).includes(req.symbol.toUpperCase())
      ) {
        return reject(
          "INSTRUMENT_NOT_ALLOWED",
          `Instrument ${req.symbol} is not on the configured OMNI GUARD allowlist.`,
          notional,
        );
      }
      if (
        req.priceProvenance === "LIVE" &&
        !req.allowStaleForTesting &&
        typeof req.priceTimestamp === "number" &&
        Number.isFinite(req.priceTimestamp)
      ) {
        const maxAge = this.limits.maxQuoteAgeMs ?? 180_000;
        const ageMs = Date.now() - req.priceTimestamp;
        if (ageMs > maxAge) {
          return reject(
            "STALE_PRICE_REJECTED",
            `LIVE quote age ${Math.round(ageMs / 1000)}s exceeds max permitted ${Math.round(maxAge / 1000)}s.`,
            notional,
          );
        }
      }

      // 3b. Non-tradable index protection (cash/benchmark indices cannot be directly traded)
      if (req.isDirectlyTradable === false) {
        return reject(
          "INDEX_NOT_TRADABLE",
          `${req.symbol} is a benchmark/sector index and is not directly tradable in spot/cash equity mode (no F&O/derivatives enabled).`,
          notional,
        );
      }

      // 3c. Unavailable or explicitly stale quote guard
      if (req.priceProvenance === "UNAVAILABLE") {
        return reject(
          "MARKET_PRICE_UNAVAILABLE",
          `Market price for ${req.symbol} is UNAVAILABLE; order blocked by fail-closed data guard.`,
          notional,
        );
      }
      if (req.isStaleQuote === true) {
        return reject(
          "STALE_MARKET_DATA",
          `Market price for ${req.symbol} is marked stale; refresh market data before submitting order.`,
          notional,
        );
      }

      // 4. Max single-order notional
      if (notional > this.limits.maxOrderNotionalUsd) {
        return reject(
          "ORDER_NOTIONAL_LIMIT",
          `Order notional $${notional.toFixed(2)} exceeds max single-order limit $${this.limits.maxOrderNotionalUsd.toFixed(2)}.`,
          notional,
        );
      }

      // 5. Daily loss limit & max drawdown check (allow risk-reducing SELL orders to exit!)
      const drawdownPct =
        req.peakEquity > 0 ? Math.max(0, ((req.peakEquity - req.portfolioEquity) / req.peakEquity) * 100) : 0;

      if (req.side === "BUY") {
        if (req.dailyRealizedPnl <= -this.limits.dailyLossLimitUsd) {
          return reject(
            "DAILY_LOSS_LIMIT",
            `Daily realized loss $${Math.abs(req.dailyRealizedPnl).toFixed(2)} breached limit $${this.limits.dailyLossLimitUsd.toFixed(2)}.`,
            notional,
          );
        }
        if (drawdownPct >= this.limits.maxDrawdownPct) {
          return reject(
            "MAX_DRAWDOWN_LIMIT",
            `Portfolio drawdown ${drawdownPct.toFixed(2)}% reached limit ${this.limits.maxDrawdownPct}%.`,
            notional,
          );
        }

        // 6. Position & portfolio exposure caps
        const projectedPos = req.currentPositionNotional + notional;
        const posPct = (projectedPos / req.portfolioEquity) * 100;
        if (posPct > this.limits.maxPositionExposurePct) {
          return reject(
            "POSITION_EXPOSURE_LIMIT",
            `Projected position exposure ${posPct.toFixed(1)}% exceeds cap ${this.limits.maxPositionExposurePct}%.`,
            notional,
          );
        }

        const projectedPort = req.totalOpenNotional + notional;
        const portPct = (projectedPort / req.portfolioEquity) * 100;
        if (portPct > this.limits.maxPortfolioExposurePct) {
          return reject(
            "PORTFOLIO_EXPOSURE_LIMIT",
            `Projected portfolio exposure ${portPct.toFixed(1)}% exceeds cap ${this.limits.maxPortfolioExposurePct}%.`,
            notional,
          );
        }
      }

      // 7. Duplicate-order protection
      const now = Date.now();
      for (const [k, ts] of this.recentOrderFingerprints.entries()) {
        if (now - ts > this.limits.duplicateWindowMs) {
          this.recentOrderFingerprints.delete(k);
        }
      }
      if (this.recentOrderFingerprints.size > 1000) {
        const oldestKey = this.recentOrderFingerprints.keys().next().value;
        if (oldestKey) this.recentOrderFingerprints.delete(oldestKey);
      }
      const fp = `${req.symbol}|${req.side}|${req.type}|${req.quantity.toFixed(6)}|${req.price.toFixed(6)}`;
      const lastSeen = this.recentOrderFingerprints.get(fp);
      if (lastSeen && now - lastSeen <= this.limits.duplicateWindowMs) {
        return reject(
          "DUPLICATE_ORDER",
          `Duplicate order detected within ${this.limits.duplicateWindowMs}ms protection window.`,
          notional,
        );
      }
      this.recentOrderFingerprints.set(fp, now);

      this.allowedCount += 1;
      const auditId = this.appendAudit({
        decision: "ALLOWED",
        code: "RISK_CHECKS_PASSED",
        symbol: req.symbol,
        side: req.side,
        notionalUsd: Number(notional.toFixed(2)),
        reason: `Passed all OMNI GUARD checks (${req.side} ${req.quantity} ${req.symbol} @ $${req.price.toFixed(2)}).`,
      });
      this.recordSuccess(performance.now() - started);
      this.onStateChange?.();
      return { allowed: true, code: "RISK_CHECKS_PASSED", reason: "All risk checks passed.", auditId };
    } catch (err) {
      // Absolute fail-closed guarantee
      this.recordError("GUARD_INTERNAL_ERROR", err, true);
      return reject("GUARD_FAIL_CLOSED", "Risk engine encountered an internal error; order blocked.");
    }
  }

  protected getMetrics() {
    return {
      killSwitchEngaged: this.killSwitch.engaged,
      ordersAllowed: this.allowedCount,
      ordersRejected: this.rejectedCount,
      maxPositionExposurePct: this.limits.maxPositionExposurePct,
      maxPortfolioExposurePct: this.limits.maxPortfolioExposurePct,
      maxDrawdownPct: this.limits.maxDrawdownPct,
      auditEntries: this.auditLog.length,
    };
  }
}
