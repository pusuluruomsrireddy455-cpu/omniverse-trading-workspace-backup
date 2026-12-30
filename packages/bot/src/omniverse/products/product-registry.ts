import crypto from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { AdminAuthenticator } from "../../auth.js";
import type { BusinessDivision, EngineId, EngineSnapshot } from "../types.js";

export type ProductId = "MARKET_INTELLIGENCE" | "QUANT_RESEARCH" | "PORTFOLIO_ANALYTICS";

export type OperationalHealthStatus = "HEALTHY" | "DEGRADED" | "UNAVAILABLE" | "FAILED";

export interface ProductDefinition {
  id: ProductId;
  code: string;
  name: string;
  version: string;
  division: BusinessDivision;
  description: string;
  readOnly: boolean;
  requiresAuthForPrivateState: boolean;
  canExecuteOrders: false;
  dependencies: EngineId[];
  basePath: string;
  rateLimitPerMin: number;
  dataClassification: string;
  limitations: string[];
}

export interface ProductHealthReport {
  productId: ProductId;
  code: string;
  name: string;
  version: string;
  status: OperationalHealthStatus;
  readOnly: boolean;
  dependencies: Array<{ id: EngineId; status: EngineSnapshot["status"] }>;
  reasons: string[];
  checkedAt: number;
}

export const PRODUCT_CATALOG: ProductDefinition[] = [
  {
    id: "MARKET_INTELLIGENCE",
    code: "P1",
    name: "Market Intelligence Service",
    version: "1.0.0",
    division: "FINANCIAL_TECHNOLOGY",
    description:
      "Multi-market symbol discovery, validated OHLCV series, momentum and volatility observations, multi-timeframe regime alignment, and provider freshness reporting.",
    readOnly: true,
    requiresAuthForPrivateState: false,
    canExecuteOrders: false,
    dependencies: ["OMNI_DATA", "OMNI_INTELLIGENCE", "OMNI_QUANT"],
    basePath: "/api/v1/products/market-intelligence",
    rateLimitPerMin: 120,
    dataClassification: "PUBLIC_MARKET_AND_SIMULATED_DATA",
    limitations: [
      "Excludes order-book depth, news feeds, and fundamental filings.",
      "Public crypto feeds are read-only; equity/FX adapters (including NSE/BSE via Yahoo Finance) are DELAYED; SIMULATED data is strictly synthetic.",
      "Indian benchmark and sector indices (e.g. NIFTY 50, NIFTY BANK, SENSEX) are read-only reference series and are not directly tradable.",
      "Technical observations are descriptive analytics and do not predict future prices.",
    ],
  },
  {
    id: "QUANT_RESEARCH",
    code: "P2",
    name: "Quantitative Research Service",
    version: "1.0.0",
    division: "FINANCIAL_TECHNOLOGY",
    description:
      "Strategy catalog with causal rule specs, indicator descriptions, historical backtests, chronological train/validation/test splits, walk-forward validation, and robustness sensitivity analysis.",
    readOnly: true,
    requiresAuthForPrivateState: false,
    canExecuteOrders: false,
    dependencies: ["OMNI_DATA", "OMNI_QUANT", "OMNI_PREDICT", "OMNI_BACKTEST"],
    basePath: "/api/v1/products/quant-research",
    rateLimitPerMin: 60,
    dataClassification: "SIMULATED_RESEARCH_ANALYTICS",
    limitations: [
      "NO_AUTO_SELECTION enforced: no strategy is automatically deployed or ranked as profitable.",
      "Historical and simulated backtests do not guarantee future performance.",
      "Research endpoints are structurally decoupled from order execution.",
    ],
  },
  {
    id: "PORTFOLIO_ANALYTICS",
    code: "P3",
    name: "Paper Portfolio Analytics Service",
    version: "1.0.0",
    division: "FINANCIAL_TECHNOLOGY",
    description:
      "Simulated paper-trading portfolio equity, cash, exposure, realized/unrealized P&L, fees/slippage, drawdown, asset allocation, risk observations, and accounting reconciliation.",
    readOnly: true,
    requiresAuthForPrivateState: true,
    canExecuteOrders: false,
    dependencies: ["OMNI_GUARD", "OMNI_EXECUTE", "OMNI_PERFORMANCE"],
    basePath: "/api/v1/products/portfolio-analytics",
    rateLimitPerMin: 90,
    dataClassification: "PRIVATE_SIMULATED_PAPER_ACCOUNT",
    limitations: [
      "All balances, positions, and trades represent simulated paper-trading activity only.",
      "Single-tenant admin account foundation (primary-paper); full multi-user tenant accounts are not yet implemented.",
      "Read-only analytics cannot place, cancel, or modify orders.",
    ],
  },
];

export const PRIMARY_PAPER_ACCOUNT_ID = "primary-paper";

export function getProductDefinition(id: ProductId): ProductDefinition {
  const found = PRODUCT_CATALOG.find((p) => p.id === id);
  if (!found) throw new Error(`Unknown product id: ${id}`);
  return found;
}

export function deriveProductStatus(
  def: ProductDefinition,
  snapshots: EngineSnapshot[],
  extraReasons: string[] = [],
  forceDegraded = false,
): ProductHealthReport {
  const deps: Array<{ id: EngineId; status: EngineSnapshot["status"] }> = [];
  const reasons: string[] = [...extraReasons];
  let hasFailed = false;
  let hasDegraded = forceDegraded;

  for (const depId of def.dependencies) {
    const snap = snapshots.find((s) => s.id === depId);
    if (!snap) {
      deps.push({ id: depId, status: "OFFLINE" });
      reasons.push(`Dependency ${depId} is missing from registry.`);
      hasFailed = true;
      continue;
    }
    deps.push({ id: depId, status: snap.status });
    if (snap.status === "OFFLINE") {
      hasFailed = true;
      reasons.push(`Dependency ${depId} is OFFLINE.`);
    } else if (snap.status === "DEGRADED") {
      hasDegraded = true;
      reasons.push(`Dependency ${depId} is DEGRADED.`);
    }
  }

  const status: OperationalHealthStatus = hasFailed ? "FAILED" : hasDegraded ? "DEGRADED" : "HEALTHY";
  return {
    productId: def.id,
    code: def.code,
    name: def.name,
    version: def.version,
    status,
    readOnly: def.readOnly,
    dependencies: deps,
    reasons,
    checkedAt: Date.now(),
  };
}

export function getCorrelationId(req: FastifyRequest): string {
  const header = req.headers["x-correlation-id"];
  const raw = Array.isArray(header) ? header[0] : header;
  if (typeof raw === "string" && /^[a-zA-Z0-9_-]{4,64}$/.test(raw.trim())) {
    return raw.trim();
  }
  return `req_${crypto.randomUUID().slice(0, 12)}`;
}

export function sendProductError(
  reply: FastifyReply,
  statusCode: number,
  productId: ProductId | "OPS" | "PLATFORM",
  code: string,
  error: string,
  correlationId: string,
) {
  return reply.status(statusCode).send({
    ok: false,
    productId,
    code,
    error,
    correlationId,
    timestamp: Date.now(),
  });
}

export function csvEscapeFormulaSafe(value: string | number | boolean | null | undefined): string {
  const raw = value == null ? "" : String(value);
  const safe = typeof value === "string" && /^[\s]*[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function paginateSlice<T>(items: T[], rawPage: unknown, rawPageSize: unknown, defaultSize = 25, maxSize = 100) {
  const p = Number(rawPage);
  const s = Number(rawPageSize);
  const pageSize = Number.isFinite(s) && s >= 1 ? Math.min(maxSize, Math.round(s)) : defaultSize;
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Number.isFinite(p) && p >= 1 ? Math.min(totalPages, Math.round(p)) : 1;
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    pagination: {
      page,
      pageSize,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
}

interface RateBucket {
  count: number;
  resetAt: number;
}

/**
 * Bounded per-key sliding-window rate limiter for product APIs.
 */
export class ProductRateLimiter {
  private buckets = new Map<string, RateBucket>();
  private readonly maxEntries = 10_000;

  constructor(private readonly windowMs = 60_000) {}

  private pruneExpired(now: number) {
    for (const [k, v] of this.buckets.entries()) {
      if (now >= v.resetAt) this.buckets.delete(k);
    }
  }

  check(key: string, maxRequests: number, now = Date.now()): { allowed: boolean; remaining: number; resetAt: number } {
    const existing = this.buckets.get(key);
    if (!existing || now >= existing.resetAt) {
      if (this.buckets.size >= this.maxEntries) this.pruneExpired(now);
      if (this.buckets.size >= this.maxEntries) {
        const oldest = this.buckets.keys().next().value;
        if (oldest !== undefined) this.buckets.delete(oldest);
      }
      const next: RateBucket = { count: 1, resetAt: now + this.windowMs };
      this.buckets.set(key, next);
      return { allowed: true, remaining: Math.max(0, maxRequests - 1), resetAt: next.resetAt };
    }
    if (existing.count >= maxRequests) {
      return { allowed: false, remaining: 0, resetAt: existing.resetAt };
    }
    existing.count += 1;
    return { allowed: true, remaining: Math.max(0, maxRequests - existing.count), resetAt: existing.resetAt };
  }

  size(): number {
    return this.buckets.size;
  }
}

export interface AccessContext {
  authenticated: boolean;
  principalId: string;
  role: "ADMIN";
  allowedAccountIds: string[];
  singleTenantMode: true;
}

/**
 * Enforces fail-closed admin authentication and account-scope isolation for private account products.
 * NOTE: Currently operates in documented single-tenant mode ("primary-paper") until multi-user RBAC is added.
 */
export function requireProductAccountAccess(
  adminAuth: AdminAuthenticator,
  req: FastifyRequest,
  reply: FastifyReply,
  productId: ProductId | "OPS",
  correlationId: string,
  requestedAccountId?: unknown,
): AccessContext | null {
  if (!adminAuth.enabled) {
    sendProductError(
      reply,
      401,
      productId,
      "ADMIN_AUTH_DISABLED",
      adminAuth.reason ||
        "Private product access is disabled (fail-closed). Set a strong ADMIN_PASSWORD (12+ chars) in the server environment.",
      correlationId,
    );
    return null;
  }
  const clientKey = req.ip || req.socket?.remoteAddress || "unknown";
  if (!adminAuth.verifyRequest(req.headers, clientKey).authenticated) {
    sendProductError(
      reply,
      401,
      productId,
      "UNAUTHORIZED",
      "Valid administrator authorization is required for this endpoint.",
      correlationId,
    );
    return null;
  }

  const ctx: AccessContext = {
    authenticated: true,
    principalId: "admin",
    role: "ADMIN",
    allowedAccountIds: [PRIMARY_PAPER_ACCOUNT_ID],
    singleTenantMode: true,
  };

  if (requestedAccountId !== undefined && requestedAccountId !== null && String(requestedAccountId).trim() !== "") {
    const requested = String(requestedAccountId).trim();
    if (!ctx.allowedAccountIds.includes(requested)) {
      sendProductError(
        reply,
        403,
        productId,
        "CROSS_ACCOUNT_ACCESS_DENIED",
        "Access to the requested account identifier is forbidden.",
        correlationId,
      );
      return null;
    }
  }

  return ctx;
}
