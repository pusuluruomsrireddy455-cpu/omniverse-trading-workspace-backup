import crypto from "node:crypto";
import type { OmniverseRegistry } from "../registry.js";
import type {
  LiveBrokerExecutionAdapter,
  LiveGateCheck,
  OperationalState,
  OperationalStateInput,
  TradingMode,
  TradingModeAuditEntry,
} from "./types.js";
import { UpstoxExecutionAdapter } from "./upstox-execution-adapter.js";

/**
 * Classifies the exact current operational state required by the autonomous trading spec.
 */
export function classifyOperationalState(input: OperationalStateInput): OperationalState {
  if (input.latestOrderStatus === "REJECTED") return "ORDER_REJECTED";
  if (input.latestOrderStatus === "PENDING" || input.latestOrderStatus === "OPEN") return "ORDER_PENDING";
  if (input.riskLimitReached) return "RISK_LIMIT_REACHED";
  if (!input.marketDataAvailable) return "MARKET_DATA_UNAVAILABLE";
  if (input.sessionState === "CLOSED") return "MARKET_CLOSED";
  if (!input.schedulerRunning) return "SCHEDULER_PAUSED";
  if (!input.strategyActive) return "STRATEGY_INACTIVE";
  if (input.latestOrderStatus === "COMPLETED" || input.latestOrderStatus === "FILLED") return "ORDER_COMPLETED";
  if (!input.brokerConnected) return "BROKER_DISCONNECTED";
  return "OPERATIONAL_PAPER_READY";
}

/**
 * Trading-Mode Gate Service separating operational PAPER MODE from gated future LIVE MODE.
 *
 * Enforces ALL 8 explicit activation gates before LIVE MODE could ever be activated:
 *  1. Genuine supported broker connection (UPSTOX)
 *  2. Successful authentication & non-expired token
 *  3. Verified account identity
 *  4. Successful broker capability checks
 *  5. Verified order & position reconciliation
 *  6. Configured OMNI_GUARD risk limits
 *  7. PAPER_TRADING_ONLY safety lock explicitly unlocked (permanently false in this build)
 *  8. Explicit owner activation confirmation
 *
 * Also provides:
 * - Immediate Emergency Stop (engages OMNI_GUARD kill switch + pauses scheduler + blocks new orders)
 * - "Disable New Orders (Continue Position Monitoring)" toggle (newOrdersPaused)
 * - Immutable audit trail for every mode & activation decision
 */
export class TradingModeGateService {
  private mode: TradingMode = "PAPER";
  private newOrdersPaused = false;
  private readonly auditLog: TradingModeAuditEntry[] = [];
  private executionAdapter: LiveBrokerExecutionAdapter;

  constructor(options?: { executionAdapter?: LiveBrokerExecutionAdapter }) {
    this.executionAdapter = options?.executionAdapter ?? new UpstoxExecutionAdapter();
  }

  private recordAudit(action: string, allowed: boolean, reason: string, actor = "Owner") {
    this.auditLog.unshift({
      id: `tma_${crypto.randomUUID().slice(0, 8)}`,
      timestamp: Date.now(),
      action,
      mode: this.mode,
      actor,
      allowed,
      reason,
    });
    if (this.auditLog.length > 100) this.auditLog.length = 100;
  }

  getExecutionAdapter(): LiveBrokerExecutionAdapter {
    return this.executionAdapter;
  }

  isNewOrdersPaused(): boolean {
    return this.newOrdersPaused;
  }

  async evaluateLiveGates(registry: OmniverseRegistry, ownerConfirmed = false): Promise<{
    allPassed: boolean;
    liveModeAvailable: boolean;
    liveStatusLabel: string;
    gates: LiveGateCheck[];
  }> {
    const auth = this.executionAdapter.checkAuthStatus();
    const identity = await this.executionAdapter.verifyAccountIdentity();
    const caps = await this.executionAdapter.checkCapabilities();
    const recon = await this.executionAdapter.reconcileOrdersAndPositions();
    const limits = registry.guard.getLimits();
    const riskConfigured =
      Number.isFinite(limits.maxOrderNotionalUsd) &&
      limits.maxOrderNotionalUsd > 0 &&
      Number.isFinite(limits.maxDrawdownPct) &&
      limits.maxDrawdownPct > 0 &&
      !registry.guard.getKillSwitch().engaged;

    // PAPER_TRADING_ONLY=true permanently locks real live execution in this build
    const safetyUnlocked = this.executionAdapter.isMockAdapter
      ? true
      : process.env.PAPER_TRADING_ONLY === "false";

    const gates: LiveGateCheck[] = [
      {
        id: "BROKER_CONNECTED",
        label: "1. Supported broker connection (Upstox)",
        passed: auth.connected,
        detail: auth.connected ? "Upstox execution adapter connected." : "BROKER NOT CONNECTED",
      },
      {
        id: "AUTH_TOKEN_VALID",
        label: "2. Authentication & non-expired token",
        passed: auth.authenticated && !auth.tokenExpired,
        detail: auth.reason,
      },
      {
        id: "IDENTITY_VERIFIED",
        label: "3. Verified broker account identity",
        passed: identity.verified,
        detail: identity.verified ? `Verified: ${identity.accountLabel}` : identity.error || "Identity not verified.",
      },
      {
        id: "CAPABILITIES_VERIFIED",
        label: "4. Broker capability checks",
        passed: caps.ok && caps.canRouteOrdersWhenUnlocked,
        detail: caps.ok ? "Market data, positions, margins & order contract verified." : caps.issues.join("; "),
      },
      {
        id: "RECONCILIATION_VERIFIED",
        label: "5. Order & position reconciliation",
        passed: recon.ok && recon.reconciled,
        detail: recon.reconciled ? "Reconciled cleanly." : recon.discrepancies.join("; ") || "Reconciliation failed.",
      },
      {
        id: "RISK_LIMITS_CONFIGURED",
        label: "6. Configured OMNI_GUARD risk limits & kill switch clear",
        passed: riskConfigured,
        detail: riskConfigured
          ? `Max drawdown ${limits.maxDrawdownPct}%, max exposure ${limits.maxPortfolioExposurePct}%.`
          : "Kill switch engaged or invalid risk limits.",
      },
      {
        id: "SAFETY_POLICY_UNLOCKED",
        label: "7. Safety lock (PAPER_TRADING_ONLY policy)",
        passed: safetyUnlocked,
        detail: safetyUnlocked
          ? "Mock test adapter active (no real-money routing)."
          : "LOCKED: PAPER_TRADING_ONLY=true is enforced in this build.",
      },
      {
        id: "OWNER_EXPLICIT_ACTIVATION",
        label: "8. Explicit owner activation confirmation",
        passed: ownerConfirmed,
        detail: ownerConfirmed ? "Owner explicitly confirmed activation." : "Awaiting explicit owner confirmation.",
      },
    ];

    const allPassed = gates.every((g) => g.passed);
    const liveStatusLabel = auth.connected
      ? allPassed
        ? this.executionAdapter.isMockAdapter
          ? "MOCK_TEST_READY (No real orders)"
          : "READY_FOR_OWNER_ACTIVATION"
        : "GATES_INCOMPLETE — LIVE UNAVAILABLE"
      : "BROKER NOT CONNECTED";

    return {
      allPassed,
      liveModeAvailable: allPassed && !this.executionAdapter.isMockAdapter,
      liveStatusLabel,
      gates,
    };
  }

  async attemptActivateLiveMode(
    registry: OmniverseRegistry,
    ownerConfirmed: boolean,
    actor = "Owner",
  ): Promise<{ ok: boolean; mode: TradingMode; code?: string; message: string; gates: LiveGateCheck[] }> {
    const evalRes = await this.evaluateLiveGates(registry, ownerConfirmed);
    if (!evalRes.allPassed) {
      const failed = evalRes.gates.filter((g) => !g.passed).map((g) => g.id);
      const reason = `LIVE activation blocked. Unmet gate(s): ${failed.join(", ")}.`;
      this.recordAudit("ACTIVATE_LIVE_DENIED", false, reason, actor);
      return {
        ok: false,
        mode: this.mode,
        code: failed.includes("BROKER_CONNECTED") ? "BROKER_NOT_CONNECTED" : "LIVE_GATES_UNMET",
        message: reason,
        gates: evalRes.gates,
      };
    }
    if (!this.executionAdapter.isMockAdapter) {
      // Final hard defense-in-depth invariant for this build
      const reason = "Production live execution remains disabled pending separate regulatory & broker approval.";
      this.recordAudit("ACTIVATE_LIVE_BLOCKED_POLICY", false, reason, actor);
      return {
        ok: false,
        mode: "PAPER",
        code: "LIVE_POLICY_LOCKED",
        message: reason,
        gates: evalRes.gates,
      };
    }
    // Only reachable with an explicitly injected MockUpstoxTransport inside automated tests
    this.mode = "LIVE";
    this.recordAudit("ACTIVATE_LIVE_MOCK_TEST", true, "Activated MOCK LIVE mode for isolated contract verification.", actor);
    return {
      ok: true,
      mode: this.mode,
      message: "MOCK LIVE mode activated (isolated test adapter only — zero real orders).",
      gates: evalRes.gates,
    };
  }

  setNewOrdersPaused(paused: boolean, actor = "Owner") {
    this.newOrdersPaused = paused;
    this.recordAudit(
      paused ? "NEW_ORDERS_PAUSED" : "NEW_ORDERS_RESUMED",
      true,
      paused
        ? "New order placement disabled; position monitoring remains active."
        : "New paper order placement resumed.",
      actor,
    );
    return { ok: true, newOrdersPaused: this.newOrdersPaused, monitoringActive: true };
  }

  emergencyStop(registry: OmniverseRegistry, reason = "Owner emergency stop", actor = "Owner") {
    this.mode = "PAPER";
    this.newOrdersPaused = true;
    registry.guard.setKillSwitch(true, reason, actor);
    registry.scheduler.control("pause", registry);
    registry.pipeline.setMode("stop", registry);
    registry.scheduler.emitAlert({
      severity: "CRITICAL",
      category: "KILL_SWITCH",
      title: "Global Emergency Stop Engaged",
      message: `${reason}. New orders halted, scheduler paused, pipeline stopped; position monitoring remains visible.`,
    });
    this.recordAudit("EMERGENCY_STOP", true, reason, actor);
    return {
      ok: true,
      mode: this.mode,
      newOrdersPaused: true,
      killSwitchEngaged: true,
      monitoringActive: true,
      message: "Emergency stop engaged. All new orders halted; position monitoring remains active.",
    };
  }

  async getStatus(registry: OmniverseRegistry) {
    const gateEval = await this.evaluateLiveGates(registry, false);
    const sched = registry.scheduler.getStatus();
    const pipe = registry.pipeline.getStatus();
    const ks = registry.guard.getKillSwitch();
    const latestDec = pipe.latestDecision;
    const opState = classifyOperationalState({
      sessionState: sched.marketSessions.NSE,
      marketDataAvailable: latestDec ? latestDec.provenance !== "UNAVAILABLE" : true,
      brokerConnected: gateEval.gates.find((g) => g.id === "BROKER_CONNECTED")?.passed ?? false,
      schedulerRunning: sched.status === "RUNNING",
      strategyActive: pipe.mode === "RUNNING",
      riskLimitReached: ks.engaged,
      latestOrderStatus:
        latestDec?.finalOutcome === "REJECTED_SAFE"
          ? "REJECTED"
          : latestDec?.finalOutcome === "PAPER_ORDER_EXECUTED"
          ? "COMPLETED"
          : null,
    });

    return {
      mode: this.mode,
      paperTradingOnly: true as const,
      newOrdersPaused: this.newOrdersPaused,
      monitoringActive: true,
      killSwitchEngaged: ks.engaged,
      operationalState: opState,
      live: gateEval,
      auditLog: this.auditLog.slice(0, 25),
    };
  }
}
