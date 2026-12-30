import crypto from "node:crypto";
import type { OmniverseRegistry } from "../registry.js";
import type {
  AdminLiveUnlockCheck,
  AdminLiveUnlockRequest,
  LiveBrokerExecutionAdapter,
  LiveGateCheck,
  LiveUnlockTestResult,
  OperationalState,
  OperationalStateInput,
  TradingAccessState,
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
 * Trading-Mode Gate Service separating operational PAPER MODE from gated LIVE TRADING ACCESS.
 *
 * Defaults:
 *  - PAPER_TRADING_ONLY=true (default)
 *  - LIVE_TRADING_ENABLED=false (default)
 *  - OMNI_GUARD (E6) permanently required and non-disableable
 */
export class TradingModeGateService {
  private mode: TradingMode = "PAPER";
  private accessState: TradingAccessState = "PAPER_TRADING";
  private newOrdersPaused = false;
  private readonly auditLog: TradingModeAuditEntry[] = [];
  private executionAdapter: LiveBrokerExecutionAdapter;
  private lastBrokerTest: LiveUnlockTestResult | null = null;
  private lastRiskTest: LiveUnlockTestResult | null = null;
  private liveAuthorisedAt: number | null = null;
  private liveAuthorisedBy: string | null = null;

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

  getAccessState(): TradingAccessState {
    return this.accessState;
  }

  isLivePolicyPermitted(): boolean {
    if (this.executionAdapter.isMockAdapter) return true;
    return process.env.PAPER_TRADING_ONLY === "false" && process.env.LIVE_TRADING_ENABLED === "true";
  }

  async runBrokerConnectivityTest(
    registry: OmniverseRegistry,
    actor = "Administrator",
  ): Promise<LiveUnlockTestResult> {
    const started = performance.now();
    const auth = this.executionAdapter.checkAuthStatus();
    const health = await this.executionAdapter.healthCheck();
    const brokers = registry.brokers.listStatuses();
    const anyBrokerConnected = auth.connected || brokers.some((b) => b.connectionState === "CONNECTED");
    const passed = auth.connected && auth.authenticated && !auth.tokenExpired && health.healthy;
    const latencyMs = Math.max(0, Math.round(performance.now() - started));
    const result: LiveUnlockTestResult = {
      passed,
      checkedAt: Date.now(),
      latencyMs,
      message: passed
        ? `Broker connectivity test PASSED (${this.executionAdapter.brokerId}: ${health.message}, ${latencyMs}ms).`
        : `Broker connectivity test FAILED: ${auth.reason} (${health.message}).`,
      details: {
        brokerId: this.executionAdapter.brokerId,
        connected: auth.connected,
        authenticated: auth.authenticated,
        tokenExpired: auth.tokenExpired,
        healthy: health.healthy,
        anyVaultBrokerConnected: anyBrokerConnected,
      },
    };
    this.lastBrokerTest = result;
    this.recordAudit("LIVE_UNLOCK_BROKER_TEST", passed, result.message, actor);
    return result;
  }

  runRiskEngineTest(registry: OmniverseRegistry, actor = "Administrator"): LiveUnlockTestResult {
    const started = performance.now();
    const guardHealth = registry.guard.health();
    const ks = registry.guard.getKillSwitch();
    const limits = registry.guard.getLimits();
    const auditCheck = registry.guard.verifyAuditChain();
    const limitsValid =
      Number.isFinite(limits.maxOrderNotionalUsd) &&
      limits.maxOrderNotionalUsd > 0 &&
      Number.isFinite(limits.dailyLossLimitUsd) &&
      limits.dailyLossLimitUsd > 0 &&
      Number.isFinite(limits.maxPortfolioExposurePct) &&
      limits.maxPortfolioExposurePct > 0 &&
      limits.maxPortfolioExposurePct <= 100 &&
      Number.isFinite(limits.maxDrawdownPct) &&
      limits.maxDrawdownPct > 0;

    // Dry-run oversized order check through OMNI_GUARD without placing any order
    const dryRunBlocked = !registry.guard.validateOrder({
      symbol: "RELIANCE.NS",
      side: "BUY",
      notionalUsd: limits.maxOrderNotionalUsd * 10,
      portfolioEquityUsd: 100_000,
      currentExposureUsd: 0,
      dailyPnlUsd: 0,
      peakEquityUsd: 100_000,
    }).allowed;

    const guardRunning = guardHealth.operationalState === "RUNNING" && guardHealth.criticalProtected;
    const passed = guardRunning && !ks.engaged && limitsValid && auditCheck.intact && dryRunBlocked;
    const latencyMs = Math.max(0, Math.round(performance.now() - started));

    const failures: string[] = [];
    if (!guardRunning) failures.push("OMNI GUARD is not running in protected mode");
    if (ks.engaged) failures.push("Emergency Kill Switch is currently engaged");
    if (!limitsValid) failures.push("Risk limits are incomplete or invalid");
    if (!auditCheck.intact) failures.push("SHA-256 audit chain integrity check failed");
    if (!dryRunBlocked) failures.push("Oversized order dry-run was not blocked by OMNI GUARD");

    const result: LiveUnlockTestResult = {
      passed,
      checkedAt: Date.now(),
      latencyMs,
      message: passed
        ? `OMNI GUARD risk-engine test PASSED (protected=true, killSwitch=CLEAR, auditChain=INTACT, oversized dry-run blocked in ${latencyMs}ms).`
        : `OMNI GUARD risk-engine test FAILED: ${failures.join("; ")}.`,
      details: {
        guardOperationalState: guardHealth.operationalState,
        criticalProtected: guardHealth.criticalProtected,
        killSwitchEngaged: ks.engaged,
        limitsValid,
        auditChainIntact: auditCheck.intact,
        oversizedDryRunBlocked: dryRunBlocked,
        maxOrderNotionalUsd: limits.maxOrderNotionalUsd,
        dailyLossLimitUsd: limits.dailyLossLimitUsd,
        maxDrawdownPct: limits.maxDrawdownPct,
      },
    };
    this.lastRiskTest = result;
    this.recordAudit("LIVE_UNLOCK_RISK_TEST", passed, result.message, actor);
    return result;
  }

  async evaluateAdminLiveUnlockChecklist(
    registry: OmniverseRegistry,
    input?: Partial<AdminLiveUnlockRequest>,
    sessionAuthenticated = true,
  ): Promise<{
    accessState: TradingAccessState;
    allPassed: boolean;
    passedCount: number;
    totalCount: number;
    paperTradingOnly: boolean;
    liveTradingEnabled: boolean;
    riskWarning: string;
    checks: AdminLiveUnlockCheck[];
    lastBrokerTest: LiveUnlockTestResult | null;
    lastRiskTest: LiveUnlockTestResult | null;
  }> {
    const now = Date.now();
    const auth = this.executionAdapter.checkAuthStatus();
    const identity = await this.executionAdapter.verifyAccountIdentity();
    const caps = await this.executionAdapter.checkCapabilities();
    const limits = registry.guard.getLimits();
    const guardHealth = registry.guard.health();
    const ks = registry.guard.getKillSwitch();
    const auditCheck = registry.guard.verifyAuditChain();
    const policyPermitted = this.isLivePolicyPermitted();

    const riskConfigured =
      guardHealth.operationalState === "RUNNING" &&
      guardHealth.criticalProtected &&
      !ks.engaged &&
      Number.isFinite(limits.maxOrderNotionalUsd) &&
      limits.maxOrderNotionalUsd > 0 &&
      Number.isFinite(limits.dailyLossLimitUsd) &&
      limits.dailyLossLimitUsd > 0 &&
      Number.isFinite(limits.maxPortfolioExposurePct) &&
      limits.maxPortfolioExposurePct > 0 &&
      Number.isFinite(limits.maxDrawdownPct) &&
      limits.maxDrawdownPct > 0;

    const testFreshWindowMs = 30 * 60 * 1000;
    const brokerTestPassed = Boolean(
      this.lastBrokerTest?.passed && now - this.lastBrokerTest.checkedAt <= testFreshWindowMs && auth.connected,
    );
    const riskTestPassed = Boolean(
      this.lastRiskTest?.passed && now - this.lastRiskTest.checkedAt <= testFreshWindowMs && !ks.engaged,
    );

    const checks: AdminLiveUnlockCheck[] = [
      {
        id: "ADMIN_SESSION",
        step: 1,
        label: "1. Authenticated Administrator Session",
        passed: sessionAuthenticated,
        required: true,
        detail: sessionAuthenticated
          ? "Verified HttpOnly signed administrator session active."
          : "Administrator login required.",
        checkedAt: now,
      },
      {
        id: "STRONG_ADMIN_VERIFICATION",
        step: 2,
        label: "2. Strong Admin Password Re-Verification",
        passed: Boolean(input?.adminPasswordVerified),
        required: true,
        detail: input?.adminPasswordVerified
          ? "Administrator password re-verified via scrypt."
          : "Enter your administrator password in the unlock form to re-verify.",
        checkedAt: now,
      },
      {
        id: "EXPLICIT_REAL_MONEY_CONFIRMATION",
        step: 3,
        label: "3. Real-Money Financial Loss Warning Confirmed",
        passed: Boolean(input?.confirmRealMoneyLossRisk),
        required: true,
        detail: input?.confirmRealMoneyLossRisk
          ? "Administrator explicitly acknowledged real-money capital loss risk."
          : "Must explicitly confirm real-money trading carries financial loss risk.",
        checkedAt: now,
      },
      {
        id: "BROKER_API_CONNECTED",
        step: 4,
        label: "4. Verified Broker API Connection (Upstox)",
        passed: auth.connected,
        required: true,
        detail: auth.connected
          ? `${this.executionAdapter.brokerId} broker API adapter connected.`
          : "No live broker API connected. Configure & authorize Upstox in Brokers / API Vault.",
        checkedAt: now,
      },
      {
        id: "BROKER_ACCOUNT_AUTHORISED",
        step: 5,
        label: "5. Broker Account Authorisation & Non-Expired Token",
        passed: auth.authenticated && !auth.tokenExpired && caps.ok,
        required: true,
        detail:
          auth.authenticated && !auth.tokenExpired && caps.ok
            ? "Broker OAuth token valid and account permissions verified."
            : auth.reason || caps.issues.join("; ") || "Broker token missing or expired.",
        checkedAt: now,
      },
      {
        id: "ACCOUNT_OWNERSHIP_CONFIRMED",
        step: 6,
        label: "6. Broker Account Ownership & Permissions Verification",
        passed: identity.verified && Boolean(input?.confirmAccountOwnership),
        required: true,
        detail:
          identity.verified && input?.confirmAccountOwnership
            ? `Account ownership verified (${identity.accountLabel || "Authorized Owner"}).`
            : !identity.verified
            ? identity.error || "Broker account identity has not been verified."
            : "Confirm account ownership & exchange permissions checkbox.",
        checkedAt: now,
      },
      {
        id: "RISK_CONFIG_COMPLETE",
        step: 7,
        label: "7. OMNI GUARD Risk Configuration Active & Protected",
        passed: riskConfigured,
        required: true,
        detail: riskConfigured
          ? `OMNI GUARD RUNNING (protected): maxOrder=$${limits.maxOrderNotionalUsd}, dailyLoss=$${limits.dailyLossLimitUsd}, maxDD=${limits.maxDrawdownPct}%.`
          : "OMNI GUARD limits incomplete or Emergency Kill Switch is engaged.",
        checkedAt: now,
      },
      {
        id: "REGULATORY_RESTRICTIONS_VERIFIED",
        step: 8,
        label: "8. Server Policy & Regulatory Restrictions Verified",
        passed: policyPermitted && Boolean(input?.confirmRegulatoryCompliance),
        required: true,
        detail:
          policyPermitted && input?.confirmRegulatoryCompliance
            ? "Server policy permits live unlock and compliance checklist confirmed."
            : !policyPermitted
            ? "LOCKED by server policy: PAPER_TRADING_ONLY=true / LIVE_TRADING_ENABLED=false."
            : "Confirm regulatory & exchange compliance checkbox.",
        checkedAt: now,
      },
      {
        id: "BROKER_CONNECTIVITY_TEST",
        step: 9,
        label: "9. Successful Live Broker Connectivity Test",
        passed: brokerTestPassed,
        required: true,
        detail: brokerTestPassed
          ? this.lastBrokerTest!.message
          : this.lastBrokerTest
          ? this.lastBrokerTest.message
          : "Run the Live Broker Connectivity Test before unlocking.",
        checkedAt: now,
      },
      {
        id: "RISK_ENGINE_TEST",
        step: 10,
        label: "10. Successful OMNI GUARD Risk-Engine Test",
        passed: riskTestPassed,
        required: true,
        detail: riskTestPassed
          ? this.lastRiskTest!.message
          : this.lastRiskTest
          ? this.lastRiskTest.message
          : "Run the OMNI GUARD Risk-Engine Test before unlocking.",
        checkedAt: now,
      },
      {
        id: "AUDIT_RECORD_READY",
        step: 11,
        label: "11. Immutable Audit Trail & Hash Chain Intact",
        passed: auditCheck.intact,
        required: true,
        detail: auditCheck.intact
          ? `SHA-256 audit hash chain intact (${auditCheck.checkedEntries} entries). Unlock decisions are logged permanently.`
          : "Audit hash chain integrity error — live unlock blocked.",
        checkedAt: now,
      },
    ];

    const passedCount = checks.filter((c) => c.passed).length;
    const allPassed = passedCount === checks.length;
    const effectiveAccessState: TradingAccessState =
      this.mode === "LIVE"
        ? "LIVE_TRADING_AUTHORISED"
        : policyPermitted
        ? "LIVE_TRADING_LOCKED"
        : "PAPER_TRADING";

    return {
      accessState: effectiveAccessState,
      allPassed,
      passedCount,
      totalCount: checks.length,
      paperTradingOnly: this.mode !== "LIVE",
      liveTradingEnabled: this.mode === "LIVE",
      riskWarning:
        "WARNING: Live Money Trading uses real capital and can result in rapid financial loss. AI Boardroom agents NEVER place live trades automatically and OMNI GUARD can NEVER be disabled.",
      checks,
      lastBrokerTest: this.lastBrokerTest,
      lastRiskTest: this.lastRiskTest,
    };
  }

  async requestLiveTradingUnlock(
    registry: OmniverseRegistry,
    input: AdminLiveUnlockRequest,
    actor = "Administrator",
  ): Promise<{
    ok: boolean;
    mode: TradingMode;
    accessState: TradingAccessState;
    code: string;
    message: string;
    failedChecks: AdminLiveUnlockCheck[];
    checks: AdminLiveUnlockCheck[];
  }> {
    const evaluation = await this.evaluateAdminLiveUnlockChecklist(registry, input, true);
    const failedChecks = evaluation.checks.filter((c) => !c.passed);

    if (failedChecks.length > 0) {
      const failedIds = failedChecks.map((c) => c.id);
      const reason = `Live Trading Unlock DENIED (${failedChecks.length}/${evaluation.totalCount} requirement(s) unmet): ${failedIds.join(", ")}.`;
      this.mode = "PAPER";
      this.accessState = "LIVE_TRADING_LOCKED";
      this.recordAudit("LIVE_TRADING_UNLOCK_DENIED", false, reason, actor);
      return {
        ok: false,
        mode: this.mode,
        accessState: this.accessState,
        code: failedIds.includes("STRONG_ADMIN_VERIFICATION")
          ? "ADMIN_PASSWORD_REQUIRED"
          : failedIds.includes("BROKER_API_CONNECTED")
          ? "BROKER_NOT_CONNECTED"
          : "LIVE_UNLOCK_REQUIREMENTS_UNMET",
        message: reason,
        failedChecks,
        checks: evaluation.checks,
      };
    }

    if (!this.executionAdapter.isMockAdapter && !this.isLivePolicyPermitted()) {
      const reason = "Live Trading Unlock BLOCKED: PAPER_TRADING_ONLY=true / LIVE_TRADING_ENABLED=false.";
      this.mode = "PAPER";
      this.accessState = "LIVE_TRADING_LOCKED";
      this.recordAudit("LIVE_TRADING_UNLOCK_POLICY_LOCKED", false, reason, actor);
      return {
        ok: false,
        mode: this.mode,
        accessState: this.accessState,
        code: "LIVE_POLICY_LOCKED",
        message: reason,
        failedChecks: [],
        checks: evaluation.checks,
      };
    }

    // All 11 checks genuinely passed AND live policy permits unlock
    this.mode = "LIVE";
    this.accessState = "LIVE_TRADING_AUTHORISED";
    this.liveAuthorisedAt = Date.now();
    this.liveAuthorisedBy = actor;
    const msg = this.executionAdapter.isMockAdapter
      ? "LIVE_TRADING_AUTHORISED granted on isolated mock test adapter (OMNI GUARD remains permanently active)."
      : "LIVE_TRADING_AUTHORISED granted after all 11 verification checks passed. OMNI GUARD remains permanently active.";
    this.recordAudit("LIVE_TRADING_AUTHORISED", true, `${msg} ${input.reason || ""}`.trim(), actor);
    return {
      ok: true,
      mode: this.mode,
      accessState: this.accessState,
      code: "LIVE_TRADING_AUTHORISED",
      message: msg,
      failedChecks: [],
      checks: evaluation.checks,
    };
  }

  lockLiveTrading(actor = "Administrator", reason = "Administrator locked live trading and returned to Paper Trading mode") {
    this.mode = "PAPER";
    this.accessState = "PAPER_TRADING";
    this.liveAuthorisedAt = null;
    this.liveAuthorisedBy = null;
    this.recordAudit("LIVE_TRADING_LOCKED", true, reason, actor);
    return {
      ok: true,
      mode: this.mode,
      accessState: this.accessState,
      message: "Live Trading LOCKED. Platform returned to safe PAPER_TRADING mode.",
    };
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

    // PAPER_TRADING_ONLY=true permanently locks real live execution by default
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
    this.accessState = "LIVE_TRADING_AUTHORISED";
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
    this.accessState = "LIVE_TRADING_LOCKED";
    this.liveAuthorisedAt = null;
    this.liveAuthorisedBy = null;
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
      accessState: this.accessState,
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
      accessState: this.mode === "LIVE" ? ("LIVE_TRADING_AUTHORISED" as TradingAccessState) : this.accessState,
      paperTradingOnly: this.mode !== "LIVE",
      liveTradingEnabled: this.mode === "LIVE",
      liveAuthorisedAt: this.liveAuthorisedAt,
      liveAuthorisedBy: this.liveAuthorisedBy,
      newOrdersPaused: this.newOrdersPaused,
      monitoringActive: true,
      killSwitchEngaged: ks.engaged,
      operationalState: opState,
      live: gateEval,
      lastBrokerTest: this.lastBrokerTest,
      lastRiskTest: this.lastRiskTest,
      auditLog: this.auditLog.slice(0, 30),
    };
  }
}
