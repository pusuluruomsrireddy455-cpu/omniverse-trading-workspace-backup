import type { Candle } from "../types.js";
import {
  ProviderFetchError,
  type CircuitState,
  type GlobalProviderId,
  type ProviderErrorClass,
  type ProviderQuotaSpec,
  type ProviderRuntimeTelemetry,
} from "./types.js";

/**
 * Redacts query-string API keys, tokens, and authorization values from any error or log string.
 */
export function redactSecrets(raw: string): string {
  return String(raw || "")
    .replace(/([?&](?:apikey|api_key|token|access_token|secret|key)=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/(apikey\s+|Bearer\s+)[A-Za-z0-9._~+/-]{8,}/gi, "$1[REDACTED]");
}

/**
 * Documented free-tier API budgets (ZERO-COST NON-NEGOTIABLE POLICY).
 * Never exceeds documented free-tier limits; background scans soft-throttle at 85%.
 */
export const DEFAULT_PROVIDER_QUOTAS: Record<GlobalProviderId, ProviderQuotaSpec> = {
  alphavantage: {
    providerId: "alphavantage",
    displayName: "Alpha Vantage (Free Tier — Priority #1)",
    priority: 10,
    freePlanSummary: "25 requests/day, max 5 req/min burst (free API key, delayed/EOD US & global data)",
    minuteLimit: 5,
    dailyLimit: 25,
    monthlyLimit: 750,
    softThrottleRatio: 0.8, // Reserve last 5 daily calls for explicit user queries
    quoteTtlMs: 5 * 60_000,
    candleTtlMs: 15 * 60_000,
  },
  twelvedata: {
    providerId: "twelvedata",
    displayName: "Twelve Data (Basic Free Tier)",
    priority: 20,
    freePlanSummary: "800 API credits/day, 8 credits/min (free Basic plan)",
    minuteLimit: 8,
    dailyLimit: 800,
    monthlyLimit: 24_000,
    softThrottleRatio: 0.85,
    quoteTtlMs: 90_000,
    candleTtlMs: 5 * 60_000,
  },
  binance: {
    providerId: "binance",
    displayName: "Binance Public Market Data (Keyless)",
    priority: 10,
    freePlanSummary: "Public REST /api/v3 (no API key; subject to regional HTTP 451 availability)",
    minuteLimit: 60,
    dailyLimit: 25_000,
    monthlyLimit: null,
    softThrottleRatio: 0.85,
    quoteTtlMs: 20_000,
    candleTtlMs: 45_000,
  },
  coingecko: {
    providerId: "coingecko",
    displayName: "CoinGecko Public / Demo API v3",
    priority: 20,
    freePlanSummary: "10–30 calls/min, 10,000 calls/month (Demo free plan / keyless public fallback)",
    minuteLimit: 12,
    dailyLimit: 330,
    monthlyLimit: 10_000,
    softThrottleRatio: 0.85,
    quoteTtlMs: 60_000,
    candleTtlMs: 3 * 60_000,
  },
  yahoo: {
    providerId: "yahoo",
    displayName: "Yahoo Finance Public Chart Feed (Delayed)",
    priority: 30,
    freePlanSummary: "Public delayed chart feed (internal safety cap: 45 req/min, 2,000 req/day)",
    minuteLimit: 45,
    dailyLimit: 2_000,
    monthlyLimit: null,
    softThrottleRatio: 0.85,
    quoteTtlMs: 60_000,
    candleTtlMs: 2 * 60_000,
  },
  upstox: {
    providerId: "upstox",
    displayName: "Upstox Boundary Adapter (Optional, ENABLE_UPSTOX=false)",
    priority: 5,
    freePlanSummary: "Disabled by default (ENABLE_UPSTOX=false). Optional future Indian Demat market-data feed.",
    minuteLimit: 30,
    dailyLimit: 5_000,
    monthlyLimit: null,
    softThrottleRatio: 0.85,
    quoteTtlMs: 15_000,
    candleTtlMs: 60_000,
  },
};

interface ProviderMutableState {
  minuteTimestamps: number[];
  dailyKey: string;
  dailyUsed: number;
  monthlyKey: string;
  monthlyUsed: number;
  cachedHits: number;
  throttledCount: number;
  errorCount: number;
  circuitState: CircuitState;
  circuitCooldownUntil: number | null;
  consecutiveFailures: number;
  lastSuccessAt: number | null;
  lastErrorAt: number | null;
  lastErrorClass: ProviderErrorClass;
  lastErrorMessage: string | null;
  lastLatencyMs: number | null;
}

function utcDayKey(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

function utcMonthKey(now: number): string {
  return new Date(now).toISOString().slice(0, 7);
}

export class ZeroCostApiCoordinator {
  private readonly specs: Record<GlobalProviderId, ProviderQuotaSpec>;
  private readonly states = new Map<GlobalProviderId, ProviderMutableState>();
  private readonly quoteCache = new Map<string, { value: unknown; expiresAt: number; storedAt: number }>();
  private readonly candleCache = new Map<string, { candles: Candle[]; meta: unknown; expiresAt: number; storedAt: number }>();

  constructor(overrides?: Partial<Record<GlobalProviderId, Partial<ProviderQuotaSpec>>>) {
    const merged = {} as Record<GlobalProviderId, ProviderQuotaSpec>;
    for (const id of Object.keys(DEFAULT_PROVIDER_QUOTAS) as GlobalProviderId[]) {
      merged[id] = { ...DEFAULT_PROVIDER_QUOTAS[id], ...(overrides?.[id] || {}) };
    }
    this.specs = merged;
  }

  getSpec(id: GlobalProviderId): ProviderQuotaSpec {
    return this.specs[id];
  }

  private stateOf(id: GlobalProviderId, now = Date.now()): ProviderMutableState {
    const day = utcDayKey(now);
    const month = utcMonthKey(now);
    let st = this.states.get(id);
    if (!st) {
      st = {
        minuteTimestamps: [],
        dailyKey: day,
        dailyUsed: 0,
        monthlyKey: month,
        monthlyUsed: 0,
        cachedHits: 0,
        throttledCount: 0,
        errorCount: 0,
        circuitState: "CLOSED",
        circuitCooldownUntil: null,
        consecutiveFailures: 0,
        lastSuccessAt: null,
        lastErrorAt: null,
        lastErrorClass: "NONE",
        lastErrorMessage: null,
        lastLatencyMs: null,
      };
      this.states.set(id, st);
    }
    st.minuteTimestamps = st.minuteTimestamps.filter((t) => now - t < 60_000);
    if (st.dailyKey !== day) {
      st.dailyKey = day;
      st.dailyUsed = 0;
    }
    if (st.monthlyKey !== month) {
      st.monthlyKey = month;
      st.monthlyUsed = 0;
    }
    if (st.circuitState === "OPEN" && st.circuitCooldownUntil !== null && now >= st.circuitCooldownUntil) {
      st.circuitState = "HALF_OPEN";
    }
    return st;
  }

  /**
   * Checks whether a request is allowed under zero-cost free-tier limits & circuit breaker.
   * Background scheduled scans pass `{ backgroundScan: true }` to pause at 85% soft threshold.
   */
  canDispatch(
    id: GlobalProviderId,
    opts?: { backgroundScan?: boolean; cost?: number; now?: number },
  ): { allowed: boolean; reason?: string; errorClass?: ProviderErrorClass } {
    const now = opts?.now ?? Date.now();
    const cost = Math.max(1, opts?.cost ?? 1);
    const spec = this.specs[id];
    const st = this.stateOf(id, now);

    if (st.circuitState === "OPEN") {
      st.throttledCount += 1;
      return {
        allowed: false,
        reason: `Circuit breaker OPEN until ${new Date(st.circuitCooldownUntil ?? now).toISOString()}`,
        errorClass: st.lastErrorClass === "NONE" ? "UPSTREAM_5XX" : st.lastErrorClass,
      };
    }

    if (st.minuteTimestamps.length + cost > spec.minuteLimit) {
      st.throttledCount += 1;
      return { allowed: false, reason: `${spec.displayName} per-minute limit (${spec.minuteLimit}/min) reached.`, errorClass: "RATE_LIMITED" };
    }

    if (spec.dailyLimit !== null) {
      if (st.dailyUsed + cost > spec.dailyLimit) {
        st.throttledCount += 1;
        return { allowed: false, reason: `${spec.displayName} daily free quota (${spec.dailyLimit}/day) exhausted.`, errorClass: "QUOTA_EXHAUSTED" };
      }
      if (opts?.backgroundScan && st.dailyUsed + cost > Math.floor(spec.dailyLimit * spec.softThrottleRatio)) {
        st.throttledCount += 1;
        return {
          allowed: false,
          reason: `${spec.displayName} soft-throttled for background scanning at ${Math.round(spec.softThrottleRatio * 100)}% of daily free quota.`,
          errorClass: "QUOTA_EXHAUSTED",
        };
      }
    }

    if (spec.monthlyLimit !== null) {
      if (st.monthlyUsed + cost > spec.monthlyLimit) {
        st.throttledCount += 1;
        return { allowed: false, reason: `${spec.displayName} monthly free quota (${spec.monthlyLimit}/month) exhausted.`, errorClass: "QUOTA_EXHAUSTED" };
      }
      if (opts?.backgroundScan && st.monthlyUsed + cost > Math.floor(spec.monthlyLimit * spec.softThrottleRatio)) {
        st.throttledCount += 1;
        return {
          allowed: false,
          reason: `${spec.displayName} soft-throttled for background scanning at ${Math.round(spec.softThrottleRatio * 100)}% of monthly free quota.`,
          errorClass: "QUOTA_EXHAUSTED",
        };
      }
    }

    return { allowed: true };
  }

  recordDispatch(id: GlobalProviderId, cost = 1, now = Date.now()) {
    const st = this.stateOf(id, now);
    const n = Math.max(1, cost);
    for (let i = 0; i < n; i += 1) st.minuteTimestamps.push(now);
    st.dailyUsed += n;
    st.monthlyUsed += n;
  }

  recordSuccess(id: GlobalProviderId, latencyMs: number, now = Date.now()) {
    const st = this.stateOf(id, now);
    st.consecutiveFailures = 0;
    st.circuitState = "CLOSED";
    st.circuitCooldownUntil = null;
    st.lastSuccessAt = now;
    st.lastLatencyMs = Math.round(latencyMs * 100) / 100;
  }

  recordCacheHit(id: GlobalProviderId, now = Date.now()) {
    const st = this.stateOf(id, now);
    st.cachedHits += 1;
  }

  recordFailure(id: GlobalProviderId, errorClass: ProviderErrorClass, rawMessage: string, now = Date.now()) {
    const st = this.stateOf(id, now);
    st.errorCount += 1;
    st.consecutiveFailures += 1;
    st.lastErrorAt = now;
    st.lastErrorClass = errorClass;
    st.lastErrorMessage = redactSecrets(rawMessage).slice(0, 240);

    // Open circuit immediately on rate-limit, quota exhaustion, or regional 451 block;
    // otherwise open after 3 consecutive upstream/network failures.
    if (errorClass === "QUOTA_EXHAUSTED") {
      st.circuitState = "OPEN";
      st.circuitCooldownUntil = now + 15 * 60_000;
    } else if (errorClass === "RATE_LIMITED" || errorClass === "GEO_RESTRICTED") {
      st.circuitState = "OPEN";
      st.circuitCooldownUntil = now + 90_000;
    } else if (st.consecutiveFailures >= 3) {
      const backoffMs = Math.min(300_000, 30_000 * 2 ** Math.min(4, st.consecutiveFailures - 3));
      st.circuitState = "OPEN";
      st.circuitCooldownUntil = now + backoffMs;
    }
  }

  getCachedQuote<T>(cacheKey: string, allowStale = false, now = Date.now()): { hit: T; stale: boolean; storedAt: number } | null {
    const entry = this.quoteCache.get(cacheKey);
    if (!entry) return null;
    if (entry.expiresAt > now) return { hit: entry.value as T, stale: false, storedAt: entry.storedAt };
    if (allowStale) return { hit: entry.value as T, stale: true, storedAt: entry.storedAt };
    return null;
  }

  setCachedQuote(id: GlobalProviderId, cacheKey: string, value: unknown, now = Date.now()) {
    const ttl = this.specs[id].quoteTtlMs;
    if (this.quoteCache.size >= 400) {
      const oldest = this.quoteCache.keys().next().value;
      if (oldest !== undefined) this.quoteCache.delete(oldest);
    }
    this.quoteCache.set(cacheKey, { value, expiresAt: now + ttl, storedAt: now });
  }

  getCachedCandles<TMeta>(
    cacheKey: string,
    allowStale = false,
    now = Date.now(),
  ): { candles: Candle[]; meta: TMeta; stale: boolean; storedAt: number } | null {
    const entry = this.candleCache.get(cacheKey);
    if (!entry) return null;
    if (entry.expiresAt > now) return { candles: entry.candles, meta: entry.meta as TMeta, stale: false, storedAt: entry.storedAt };
    if (allowStale) return { candles: entry.candles, meta: entry.meta as TMeta, stale: true, storedAt: entry.storedAt };
    return null;
  }

  /**
   * Incremental historical candle merge: merges newly fetched recent bars onto previously cached
   * historical candles by timestamp so compact incremental calls do not discard older history.
   */
  mergeAndCacheCandles(id: GlobalProviderId, cacheKey: string, incoming: Candle[], meta: unknown, maxBars = 500, now = Date.now()): Candle[] {
    const existing = this.candleCache.get(cacheKey)?.candles ?? [];
    const byTs = new Map<number, Candle>();
    for (const c of existing) byTs.set(c.timestamp, c);
    for (const c of incoming) byTs.set(c.timestamp, c);
    const merged = Array.from(byTs.values())
      .sort((a, b) => a.timestamp - b.timestamp)
      .slice(-maxBars);
    if (this.candleCache.size >= 250 && !this.candleCache.has(cacheKey)) {
      const oldest = this.candleCache.keys().next().value;
      if (oldest !== undefined) this.candleCache.delete(oldest);
    }
    this.candleCache.set(cacheKey, {
      candles: merged,
      meta,
      expiresAt: now + this.specs[id].candleTtlMs,
      storedAt: now,
    });
    return merged;
  }

  getTelemetry(
    id: GlobalProviderId,
    flags: { configured: boolean; enabled: boolean },
    now = Date.now(),
  ): ProviderRuntimeTelemetry {
    const spec = this.specs[id];
    const st = this.stateOf(id, now);
    const dailyExhausted = spec.dailyLimit !== null && st.dailyUsed >= spec.dailyLimit;
    const monthlyExhausted = spec.monthlyLimit !== null && st.monthlyUsed >= spec.monthlyLimit;
    const dailySoft = spec.dailyLimit !== null && st.dailyUsed >= Math.floor(spec.dailyLimit * spec.softThrottleRatio);
    const monthlySoft = spec.monthlyLimit !== null && st.monthlyUsed >= Math.floor(spec.monthlyLimit * spec.softThrottleRatio);
    return {
      providerId: id,
      displayName: spec.displayName,
      configured: flags.configured,
      enabled: flags.enabled,
      priority: spec.priority,
      freePlanSummary: spec.freePlanSummary,
      circuitState: st.circuitState,
      circuitCooldownUntil: st.circuitCooldownUntil,
      consecutiveFailures: st.consecutiveFailures,
      lastSuccessAt: st.lastSuccessAt,
      lastErrorAt: st.lastErrorAt,
      lastErrorClass: st.lastErrorClass,
      lastErrorMessage: st.lastErrorMessage,
      lastLatencyMs: st.lastLatencyMs,
      usage: {
        minuteUsed: st.minuteTimestamps.length,
        minuteLimit: spec.minuteLimit,
        dailyKey: st.dailyKey,
        dailyUsed: st.dailyUsed,
        dailyLimit: spec.dailyLimit,
        monthlyKey: st.monthlyKey,
        monthlyUsed: st.monthlyUsed,
        monthlyLimit: spec.monthlyLimit,
        cachedHits: st.cachedHits,
        throttledCount: st.throttledCount,
        errorCount: st.errorCount,
        softThrottled: dailySoft || monthlySoft,
        quotaExhausted: dailyExhausted || monthlyExhausted,
      },
    };
  }
}

/**
 * Bounded retry with exponential backoff for transient network/5xx/timeout errors only.
 * Never retries 401/403/429/quota errors (conserves free API credits).
 */
export async function withProviderRetry<T>(
  fn: () => Promise<T>,
  opts?: { maxAttempts?: number; baseDelayMs?: number },
): Promise<T> {
  const maxAttempts = Math.max(1, Math.min(opts?.maxAttempts ?? 2, 3));
  const baseDelayMs = opts?.baseDelayMs ?? 150;
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const retryable = err instanceof ProviderFetchError ? err.retryable : true;
      if (!retryable || attempt >= maxAttempts) throw err;
      await new Promise((r) => setTimeout(r, baseDelayMs * 2 ** (attempt - 1)));
    }
  }
  throw lastErr;
}
