import { getIndianMarketSession } from "../../india-market.js";
import type { Candle, Instrument, Timeframe, VerifiedQuote } from "../../types.js";
import type { BrokerAdapter, BrokerMetadata, BrokerTokenRecord, MarketDataPermissionState } from "../types.js";

const DHAN_AUTH_BASE = "https://auth.dhan.co";
const DHAN_API_BASE = "https://api.dhan.co/v2";

/**
 * DhanHQ API v2 — READ-ONLY MARKET DATA ADAPTER.
 * Contains NO order placement, modification, or cancellation methods.
 * Official consent-based browser OAuth only; never accepts passwords or OTPs.
 */
export class DhanAdapter implements BrokerAdapter {
  readonly id = "DHAN" as const;

  readonly metadata: BrokerMetadata = {
    id: "DHAN",
    name: "DhanHQ API v2",
    shortName: "DhanHQ",
    region: "INDIA",
    supportedExchanges: ["NSE", "BSE"],
    officialDocsUrl: "https://docs.dhanhq.co/api/v2",
    authFlow: "CONSENT_OAUTH2",
    requiredEnvVars: ["DHAN_CLIENT_ID", "DHAN_APP_ID", "DHAN_APP_SECRET", "DHAN_REDIRECT_URI"],
    redirectUriEnvVar: "DHAN_REDIRECT_URI",
    supportsWebSocket: true,
    websocketNotes: "Live Market Feed WebSocket (ticker, quote, full packets; 20/200 level depth on supported tiers).",
    marketDataPricing: "Trading APIs are free. Data APIs (live quote/historical/WebSocket) cost ₹499 + taxes per 30 days.",
    sandboxAvailable: true,
    sandboxNotes: "DhanHQ provides an official Sandbox environment. Omniverse routes all simulated trades to its own paper ledger.",
    regulatoryNotes: "Static IP whitelisting is mandatory for order APIs (v2.4+, Sep 2025). API key/secret validity: 12 months; access token: 24 hours.",
    tokenExpiryPolicy: "Access token valid for 24 hours; renew via official Dhan browser consent flow.",
    readOnlyScope: "MARKET_DATA_ONLY (Live order placement permanently disabled in Omniverse)",
  };

  isConfigured(env: NodeJS.ProcessEnv = process.env) {
    const missingEnvVars = this.metadata.requiredEnvVars.filter((k) => !env[k]?.trim());
    return { configured: missingEnvVars.length === 0, missingEnvVars };
  }

  buildAuthorizationUrl(env: NodeJS.ProcessEnv, state: string) {
    const cfg = this.isConfigured(env);
    if (!cfg.configured) {
      return {
        ok: false,
        error: `DhanHQ credentials missing in server env: ${cfg.missingEnvVars.join(", ")}.`,
      };
    }
    const url = new URL(`${DHAN_AUTH_BASE}/login/consentApp-login`);
    url.searchParams.set("app_id", env.DHAN_APP_ID!.trim());
    url.searchParams.set("redirect_uri", env.DHAN_REDIRECT_URI!.trim());
    url.searchParams.set("state", state);
    return { ok: true, url: url.toString() };
  }

  async exchangeAuthorizationCode(
    env: NodeJS.ProcessEnv,
    params: { code?: string },
  ): Promise<{ ok: boolean; token?: BrokerTokenRecord; marketDataPermission?: MarketDataPermissionState; error?: string }> {
    const cfg = this.isConfigured(env);
    if (!cfg.configured) {
      return { ok: false, error: `Missing server env: ${cfg.missingEnvVars.join(", ")}` };
    }
    const tokenId = (params.code ?? "").trim();
    if (!tokenId) {
      return { ok: false, error: "Missing tokenId from DhanHQ consent redirect callback." };
    }

    const res = await fetch(`${DHAN_AUTH_BASE}/app/consumeApp-consent?tokenId=${encodeURIComponent(tokenId)}`, {
      method: "POST",
      headers: {
        app_id: env.DHAN_APP_ID!.trim(),
        app_secret: env.DHAN_APP_SECRET!.trim(),
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(8000),
    });

    const payload = (await res.json().catch(() => ({}))) as {
      accessToken?: string;
      dhanClientName?: string;
      expiryTime?: string;
      errorMessage?: string;
    };

    if (!res.ok || !payload.accessToken) {
      return {
        ok: false,
        error: payload.errorMessage || `DhanHQ consent token consumption failed (HTTP ${res.status}).`,
      };
    }

    const now = Date.now();
    const parsedExp = payload.expiryTime ? Date.parse(payload.expiryTime) : NaN;
    const token: BrokerTokenRecord = {
      brokerId: this.id,
      accessToken: payload.accessToken,
      obtainedAt: now,
      expiresAt: Number.isFinite(parsedExp) ? parsedExp : now + 24 * 60 * 60 * 1000,
      accountLabel: payload.dhanClientName || "Dhan User",
    };

    let marketDataPermission: MarketDataPermissionState = "UNKNOWN";
    try {
      const probe = await fetch(`${DHAN_API_BASE}/marketfeed/ltp`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "access-token": token.accessToken,
          "client-id": env.DHAN_CLIENT_ID!.trim(),
        },
        body: JSON.stringify({ IDX_I: [13] }), // NIFTY 50 index
        signal: AbortSignal.timeout(5000),
      });
      if (probe.ok) marketDataPermission = "GRANTED";
      else if (probe.status === 401 || probe.status === 403) marketDataPermission = "NOT_SUBSCRIBED";
    } catch {
      marketDataPermission = "UNKNOWN";
    }

    return { ok: true, token, marketDataPermission };
  }

  async fetchQuote(env: NodeJS.ProcessEnv, token: BrokerTokenRecord, instrument: Instrument): Promise<VerifiedQuote> {
    const fetchedAt = Date.now();
    const exchange = instrument.exchange === "BSE" ? "BSE" : "NSE";
    const mapping = instrument.brokerSymbols?.dhan;
    const session = getIndianMarketSession(exchange, fetchedAt);

    if (!mapping) {
      throw new Error(`No DhanHQ securityId mapping defined for ${instrument.symbol}.`);
    }
    const clientId = env.DHAN_CLIENT_ID?.trim();
    if (!clientId) {
      throw new Error("DHAN_CLIENT_ID is not configured.");
    }

    const res = await fetch(`${DHAN_API_BASE}/marketfeed/ohlc`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "access-token": token.accessToken,
        "client-id": clientId,
      },
      body: JSON.stringify({ [mapping.exchangeSegment]: [Number(mapping.securityId)] }),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      throw new Error(`DhanHQ marketfeed API returned HTTP ${res.status}.`);
    }

    const payload = (await res.json()) as {
      data?: Record<
        string,
        Record<
          string,
          {
            last_price?: number;
            ohlc?: { open?: number; high?: number; low?: number; close?: number };
          }
        >
      >;
    };
    const row = payload.data?.[mapping.exchangeSegment]?.[mapping.securityId];
    if (!row || !Number.isFinite(row.last_price) || (row.last_price ?? 0) <= 0) {
      throw new Error(`DhanHQ returned no valid quote for ${instrument.symbol}.`);
    }

    return {
      provider: "dhanhq-v2",
      symbol: instrument.symbol,
      exchange,
      currency: "INR",
      price: Number(row.last_price),
      open: row.ohlc?.open ?? null,
      high: row.ohlc?.high ?? null,
      low: row.ohlc?.low ?? null,
      previousClose: row.ohlc?.close ?? null,
      volume: null,
      timestamp: fetchedAt,
      dataAgeMs: 0,
      isStale: false,
      provenance: session.isRegularTradingOpen ? "LIVE" : "HISTORICAL",
      marketStatus: session.session,
      fetchedAt,
      disclaimer: "Read-only quote from DhanHQ API v2. PAPER_TRADING_ONLY enforced; no live order routing.",
    };
  }

  async fetchHistoricalCandles(
    _env: NodeJS.ProcessEnv,
    _token: BrokerTokenRecord,
    instrument: Instrument,
    _timeframe: Timeframe,
    _limit: number,
  ): Promise<{ candles: Candle[]; provenance: "HISTORICAL"; source: string }> {
    throw new Error(
      `DhanHQ historical candles for ${instrument.symbol} require active Data API subscription (₹499/30 days). Use delayed/historical public feed when unsubscribed.`,
    );
  }
}
