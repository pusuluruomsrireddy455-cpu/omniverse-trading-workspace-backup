import { getIndianMarketSession } from "../../india-market.js";
import type { Candle, Instrument, Timeframe, VerifiedQuote } from "../../types.js";
import type { BrokerAdapter, BrokerMetadata, BrokerTokenRecord, MarketDataPermissionState } from "../types.js";

const UPSTOX_AUTH_URL = "https://api.upstox.com/v2/login/authorization/dialog";
const UPSTOX_TOKEN_URL = "https://api.upstox.com/v2/login/authorization/token";
const UPSTOX_API_BASE = "https://api.upstox.com/v2";

/**
 * Upstox API v2/v3 — READ-ONLY MARKET DATA ADAPTER.
 * Contains NO order placement, modification, or cancellation methods.
 * Official OAuth 2.0 redirect flow only; never accepts passwords or OTPs.
 */
export class UpstoxAdapter implements BrokerAdapter {
  readonly id = "UPSTOX" as const;

  readonly metadata: BrokerMetadata = {
    id: "UPSTOX",
    name: "Upstox Developer API (v2/v3)",
    shortName: "Upstox",
    region: "INDIA",
    supportedExchanges: ["NSE", "BSE"],
    officialDocsUrl: "https://upstox.com/developer/api-documentation/api-overview/",
    authFlow: "OAUTH2_REDIRECT",
    requiredEnvVars: ["UPSTOX_CLIENT_ID", "UPSTOX_CLIENT_SECRET", "UPSTOX_REDIRECT_URI"],
    redirectUriEnvVar: "UPSTOX_REDIRECT_URI",
    supportsWebSocket: true,
    websocketNotes: "Market Data Feed V3 WebSocket (V2 WebSocket was discontinued Aug 2025). Analytics Token available for read-only data.",
    marketDataPricing: "Developer API access is free for Upstox account holders (standard brokerage applies only to real orders; disabled here).",
    sandboxAvailable: true,
    sandboxNotes: "Upstox provides an official sandbox environment for simulated API testing. Omniverse uses its own isolated paper ledger.",
    regulatoryNotes: "Daily token expiry (Analytics Token option is long-lived read-only). Static IP is mandatory for account/trading APIs.",
    tokenExpiryPolicy: "Standard OAuth access token expires daily; Analytics Token offers long-lived read-only market data access.",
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
        error: `Upstox credentials missing in server env: ${cfg.missingEnvVars.join(", ")}.`,
      };
    }
    const url = new URL(UPSTOX_AUTH_URL);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("client_id", env.UPSTOX_CLIENT_ID!.trim());
    url.searchParams.set("redirect_uri", env.UPSTOX_REDIRECT_URI!.trim());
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
    const code = (params.code ?? "").trim();
    if (!code) {
      return { ok: false, error: "Missing authorization code from Upstox OAuth redirect callback." };
    }

    const body = new URLSearchParams({
      code,
      client_id: env.UPSTOX_CLIENT_ID!.trim(),
      client_secret: env.UPSTOX_CLIENT_SECRET!.trim(),
      redirect_uri: env.UPSTOX_REDIRECT_URI!.trim(),
      grant_type: "authorization_code",
    });

    const res = await fetch(UPSTOX_TOKEN_URL, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
      signal: AbortSignal.timeout(8000),
    });

    const payload = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      user_name?: string;
      errors?: Array<{ message?: string }>;
    };

    if (!res.ok || !payload.access_token) {
      return {
        ok: false,
        error: payload.errors?.[0]?.message || `Upstox token exchange failed (HTTP ${res.status}).`,
      };
    }

    const now = Date.now();
    const token: BrokerTokenRecord = {
      brokerId: this.id,
      accessToken: payload.access_token,
      obtainedAt: now,
      expiresAt: now + 18 * 60 * 60 * 1000,
      accountLabel: payload.user_name || "Upstox User",
    };

    let marketDataPermission: MarketDataPermissionState = "UNKNOWN";
    try {
      const probe = await fetch(
        `${UPSTOX_API_BASE}/market-quote/ltp?instrument_key=${encodeURIComponent("NSE_INDEX|Nifty 50")}`,
        {
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token.accessToken}`,
          },
          signal: AbortSignal.timeout(5000),
        },
      );
      if (probe.ok) marketDataPermission = "GRANTED";
      else if (probe.status === 403) marketDataPermission = "DENIED";
    } catch {
      marketDataPermission = "UNKNOWN";
    }

    return { ok: true, token, marketDataPermission };
  }

  async fetchQuote(_env: NodeJS.ProcessEnv, token: BrokerTokenRecord, instrument: Instrument): Promise<VerifiedQuote> {
    const fetchedAt = Date.now();
    const exchange = instrument.exchange === "BSE" ? "BSE" : "NSE";
    const key = instrument.brokerSymbols?.upstox;
    const session = getIndianMarketSession(exchange, fetchedAt);

    if (!key) {
      throw new Error(`No Upstox instrument_key mapping defined for ${instrument.symbol}.`);
    }

    const res = await fetch(
      `${UPSTOX_API_BASE}/market-quote/quotes?instrument_key=${encodeURIComponent(key)}`,
      {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token.accessToken}`,
        },
        signal: AbortSignal.timeout(5000),
      },
    );

    if (!res.ok) {
      throw new Error(`Upstox quote API returned HTTP ${res.status}.`);
    }

    const payload = (await res.json()) as {
      data?: Record<
        string,
        {
          last_price?: number;
          timestamp?: string;
          volume?: number;
          ohlc?: { open?: number; high?: number; low?: number; close?: number };
        }
      >;
    };
    const row = payload.data ? Object.values(payload.data)[0] : undefined;
    if (!row || !Number.isFinite(row.last_price) || (row.last_price ?? 0) <= 0) {
      throw new Error(`Upstox returned no valid quote for ${key}.`);
    }

    const parsedTs = row.timestamp ? Date.parse(row.timestamp) : null;
    const validTs = parsedTs !== null && Number.isFinite(parsedTs) ? parsedTs : fetchedAt;
    const dataAgeMs = Math.max(0, fetchedAt - validTs);

    return {
      provider: "upstox-v2",
      symbol: instrument.symbol,
      exchange,
      currency: "INR",
      price: Number(row.last_price),
      open: row.ohlc?.open ?? null,
      high: row.ohlc?.high ?? null,
      low: row.ohlc?.low ?? null,
      previousClose: row.ohlc?.close ?? null,
      volume: row.volume ?? null,
      timestamp: validTs,
      dataAgeMs,
      isStale: dataAgeMs > 120_000,
      provenance: session.isRegularTradingOpen ? "LIVE" : "HISTORICAL",
      marketStatus: session.session,
      fetchedAt,
      disclaimer: "Read-only quote from Upstox API v2. PAPER_TRADING_ONLY enforced; no live order routing.",
    };
  }

  async fetchHistoricalCandles(
    _env: NodeJS.ProcessEnv,
    token: BrokerTokenRecord,
    instrument: Instrument,
    timeframe: Timeframe,
    limit: number,
  ): Promise<{ candles: Candle[]; provenance: "HISTORICAL"; source: string }> {
    const key = instrument.brokerSymbols?.upstox;
    if (!key) {
      throw new Error(`No Upstox instrument_key mapping defined for ${instrument.symbol}.`);
    }
    const intervalMap: Record<Timeframe, string> = {
      "5m": "1minute",
      "15m": "30minute",
      "1h": "30minute",
      "4h": "day",
      "1d": "day",
    };
    const toDate = new Date().toISOString().slice(0, 10);
    const fromDate = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const url = `${UPSTOX_API_BASE}/historical-candle/${encodeURIComponent(key)}/${intervalMap[timeframe]}/${toDate}/${fromDate}`;
    const res = await fetch(url, {
      headers: { Accept: "application/json", Authorization: `Bearer ${token.accessToken}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      throw new Error(`Upstox historical candle API returned HTTP ${res.status}.`);
    }
    const payload = (await res.json()) as { data?: { candles?: Array<[string, number, number, number, number, number]> } };
    const raw = payload.data?.candles ?? [];
    const candles: Candle[] = raw
      .map((r) => ({
        timestamp: Date.parse(r[0]),
        open: Number(r[1]),
        high: Number(r[2]),
        low: Number(r[3]),
        close: Number(r[4]),
        volume: Number(r[5]),
      }))
      .filter((c) => Number.isFinite(c.timestamp) && Number.isFinite(c.close) && c.close > 0)
      .sort((a, b) => a.timestamp - b.timestamp)
      .slice(-Math.min(Math.max(limit, 30), 500));

    return { candles, provenance: "HISTORICAL", source: "Upstox Historical Candle API v2 (read-only)" };
  }

  async revokeToken(_env: NodeJS.ProcessEnv, token: BrokerTokenRecord) {
    try {
      const res = await fetch(`${UPSTOX_API_BASE}/logout`, {
        method: "DELETE",
        headers: { Accept: "application/json", Authorization: `Bearer ${token.accessToken}` },
        signal: AbortSignal.timeout(5000),
      });
      return {
        ok: true,
        message: res.ok
          ? "Upstox access token revoked upstream and deleted from vault."
          : `Token deleted locally (upstream returned HTTP ${res.status}).`,
      };
    } catch {
      return { ok: true, message: "Token deleted locally (upstream revocation unreachable)." };
    }
  }
}
