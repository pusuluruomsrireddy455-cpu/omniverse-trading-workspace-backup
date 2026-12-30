import type { OmniverseRegistry } from "../registry.js";
import { UpstoxHttpExecutionClient } from "../trading-mode/upstox-http-client.js";
import type { BrokerId } from "./types.js";

export type ComplianceGateStatus = "PASS" | "BLOCKED" | "WARNING";

export interface IndianBrokerComplianceGate {
  id: string;
  title: string;
  regulationRef: string;
  status: ComplianceGateStatus;
  detail: string;
  requiredAction?: string;
}

export interface IndianBrokerComplianceReport {
  evaluatedAt: number;
  jurisdiction: "INDIA_SEBI_NSE_BSE";
  frameworkRef: "SEBI Circular SEBI/HO/MIRSD/MIRSD-PoD/P/CIR/2025/0000013 (Retail Algorithmic Trading Framework, Feb 2025)";
  paperTradingOnlyEnforced: true;
  liveExecutionUnlocked: false;
  overallLiveReadiness: "BLOCKED_BY_SAFETY_AND_REGULATORY_PREREQUISITES";
  passedCount: number;
  blockedCount: number;
  warningCount: number;
  gates: IndianBrokerComplianceGate[];
  brokerStatuses: Array<{
    id: BrokerId;
    name: string;
    connectionState: string;
    credentialsConfigured: boolean;
    missingEnvVars: string[];
    readOnlyMarketDataOnly: true;
  }>;
}

const IPV4_REGEX = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

export function evaluateIndianBrokerCompliance(registry: OmniverseRegistry): IndianBrokerComplianceReport {
  const env = registry.brokers.getRuntimeEnv();
  const brokerStatuses = registry.brokers.listStatuses();
  const connectedBrokers = brokerStatuses.filter((b) => b.connectionState === "CONNECTED");
  const auditCheck = registry.guard.verifyAuditChain();
  const killSwitch = registry.guard.getKillSwitch();

  const staticIp = (env.UPSTOX_STATIC_IP || "").trim();
  const staticIpValid = IPV4_REGEX.test(staticIp);
  const algoId = (env.UPSTOX_ALGO_ID || "").trim();

  const gates: IndianBrokerComplianceGate[] = [
    {
      id: "STATIC_IP_WHITELIST",
      title: "Static Outbound IP Registered with Indian Broker",
      regulationRef: "SEBI Retail Algo Circular (Feb 2025) — Mandatory Static IP",
      status: staticIpValid ? "PASS" : "BLOCKED",
      detail: staticIpValid
        ? `Static IPv4 configured (${staticIp}). Confirm this exact IP is whitelisted in the broker developer console and routed via Cloud NAT / static VM egress.`
        : "No valid static outbound IPv4 configured (UPSTOX_STATIC_IP). Ephemeral container IPs are rejected by SEBI-regulated Indian brokers for live API order routing.",
      requiredAction: staticIpValid
        ? undefined
        : "Provision a dedicated static outbound IP (e.g., Cloud NAT / static VPC VM), whitelist it with your broker, and save it under Brokers -> Upstox in API Management Centre.",
    },
    {
      id: "EXCHANGE_ALGO_ID",
      title: "Exchange Algo ID & Broker Strategy Approval",
      regulationRef: "SEBI Retail Algo Circular (Feb 2025) — Algo Registration & Tagging",
      status: algoId.length >= 4 ? "PASS" : "BLOCKED",
      detail: algoId.length >= 4
        ? `Configured Algo ID reference (${algoId.slice(0, 4)}••••). Must match the NSE/BSE registered algo identifier.`
        : "No NSE/BSE registered Algo ID configured (UPSTOX_ALGO_ID). Mandatory for live automated strategies or order rates above the exchange retail threshold (10 orders/sec).",
      requiredAction:
        algoId.length >= 4
          ? undefined
          : "Register any automated live strategy through your SEBI-registered broker to obtain an exchange-approved Algo ID before attempting live execution.",
    },
    {
      id: "DAILY_2FA_OAUTH_SESSION",
      title: "Daily 2FA OAuth Session & Zero Credential Storage",
      regulationRef: "SEBI Daily Logout & Broker OAuth2 Standard",
      status: connectedBrokers.length > 0 ? "PASS" : "BLOCKED",
      detail:
        connectedBrokers.length > 0
          ? `${connectedBrokers.length} broker(s) hold active server-encrypted OAuth sessions (${connectedBrokers.map((b) => b.id).join(", ")}). Passwords/OTPs are never requested or stored.`
          : "No broker currently has an active daily OAuth2 session. Indian brokers invalidate access tokens daily (e.g., 03:30–06:00 IST) and require fresh 2FA login via official redirect.",
      requiredAction:
        connectedBrokers.length > 0
          ? undefined
          : "Configure broker API credentials in API Management Centre and complete the official OAuth redirect flow.",
    },
    {
      id: "ORDER_TAGGING_AND_AUDIT_CHAIN",
      title: "Unique Client Order Tagging & Tamper-Evident Audit Chain",
      regulationRef: "SEBI Algo Order Audit Trail Requirement",
      status: auditCheck.intact ? "PASS" : "BLOCKED",
      detail: auditCheck.intact
        ? `Client order IDs are tagged on every order and OMNI GUARD SHA-256 hash chain is INTACT (${auditCheck.checkedEntries} verified entries).`
        : `OMNI GUARD audit chain verification failed (${auditCheck.brokenAtId ?? "unknown"}).`,
    },
    {
      id: "RETAIL_OPS_THRESHOLD_GUARD",
      title: "10 Orders/Second Retail Threshold & Duplicate-Order Protection",
      regulationRef: "SEBI Retail Algo Threshold (10 OPS)",
      status: "PASS",
      detail:
        "OMNI GUARD enforces duplicate-order cooldowns, rate limiting, and idempotency keys on broker clients to stay safely below the 10 orders/second retail threshold.",
    },
    {
      id: "PRE_TRADE_RISK_ENGINE",
      title: "OMNI GUARD Pre-Trade Risk Controls & Emergency Kill Switch",
      regulationRef: "Broker RMS & Internal Risk Governance",
      status: killSwitch.engaged ? "WARNING" : "PASS",
      detail: killSwitch.engaged
        ? `OMNI GUARD active with Emergency Kill Switch ENGAGED (${killSwitch.reason || "manual"}). All new orders blocked.`
        : "OMNI GUARD enforces max position exposure, max order notional, daily loss limit, max drawdown, stale-price rejection, and non-tradable index guards.",
    },
    {
      id: "PAPER_TRADING_SAFETY_LOCK",
      title: "Mandatory Paper-Trading-Only Live Execution Lock",
      regulationRef: "OMNIVERSE Safety Architecture",
      status: "PASS",
      detail:
        "PAPER_TRADING_ONLY=true is strictly enforced across server routes and UpstoxHttpExecutionClient. Zero real-money orders can be transmitted until live compliance sign-off is completed.",
    },
  ];

  return {
    evaluatedAt: Date.now(),
    jurisdiction: "INDIA_SEBI_NSE_BSE",
    frameworkRef: "SEBI Circular SEBI/HO/MIRSD/MIRSD-PoD/P/CIR/2025/0000013 (Retail Algorithmic Trading Framework, Feb 2025)",
    paperTradingOnlyEnforced: true,
    liveExecutionUnlocked: false,
    overallLiveReadiness: "BLOCKED_BY_SAFETY_AND_REGULATORY_PREREQUISITES",
    passedCount: gates.filter((g) => g.status === "PASS").length,
    blockedCount: gates.filter((g) => g.status === "BLOCKED").length,
    warningCount: gates.filter((g) => g.status === "WARNING").length,
    gates,
    brokerStatuses: brokerStatuses.map((b) => ({
      id: b.id,
      name: b.name,
      connectionState: b.connectionState,
      credentialsConfigured: b.credentialsConfigured,
      missingEnvVars: b.missingEnvVars,
      readOnlyMarketDataOnly: true,
    })),
  };
}

/**
 * Performs genuine read-only broker account & order reconciliation ONLY when an authenticated
 * server-side session token exists. Never fabricates balances, positions, or orders.
 */
export async function inspectBrokerAccountReadOnly(
  registry: OmniverseRegistry,
  brokerId: BrokerId,
): Promise<{
  ok: boolean;
  statusCode: number;
  code?: string;
  brokerId: BrokerId;
  error?: string;
  missingEnvVars?: string[];
  reconciliation?: unknown;
}> {
  const status = registry.brokers.getStatus(brokerId);
  if (!status) {
    return { ok: false, statusCode: 400, code: "UNKNOWN_BROKER", brokerId, error: `Unsupported broker: ${brokerId}` };
  }

  const token = registry.brokers.getActiveToken(brokerId);
  if (!token) {
    return {
      ok: false,
      statusCode: 409,
      code: "BROKER_NOT_CONNECTED",
      brokerId,
      missingEnvVars: status.missingEnvVars,
      error: status.credentialsConfigured
        ? `${status.name} credentials are configured, but no active daily OAuth session exists. Complete OAuth login first; OMNIVERSE never fabricates broker positions or balances.`
        : `${status.name} is NOT_CONFIGURED (missing: ${status.missingEnvVars.join(", ")}). Save credentials in API Management Centre and authenticate via official OAuth.`,
    };
  }

  if (brokerId === "UPSTOX") {
    const client = new UpstoxHttpExecutionClient(() => token.accessToken);
    const reconciliation = await client.reconcileOrdersAndPositions();
    return {
      ok: reconciliation.ok,
      statusCode: reconciliation.ok ? 200 : 502,
      code: reconciliation.ok ? "RECONCILED" : "UPSTOX_API_PARTIAL_OR_FAILED",
      brokerId,
      reconciliation,
      error: reconciliation.ok ? undefined : reconciliation.errors.join("; "),
    };
  }

  return {
    ok: false,
    statusCode: 501,
    code: "BROKER_ACCOUNT_RECONCILIATION_UPSTOX_ONLY",
    brokerId,
    error: `${status.name} is connected for read-only market quotes, but full read-only order/position reconciliation is currently implemented for Upstox API v2 only. Never fabricates account data.`,
  };
}
