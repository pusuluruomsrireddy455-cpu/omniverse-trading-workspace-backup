import crypto from "node:crypto";
import { getIndianMarketSession } from "../../india-market.js";
import type { Candle, Instrument, Timeframe, VerifiedQuote } from "../../types.js";
import type { BrokerAdapter, BrokerMetadata, BrokerTokenRecord, MarketDataPermissionState } from "../types.js";

const KITE_API_BASE = "https://api.kite.trade";
const KITE_LOGIN_URL = "https://kite.zerodha.com/connect/login";

const KITE_INTERVAL: Record<Timeframe, string> = {
  "5m": "5minute",
  "15m": "15minute",
  "1h": "60minute",
  "4h": "60minute",
  "1d": "day",
};

/**
 * Zerodha Kite Connect v3 — READ-ONLY MARKET DATA ADAPTER.
 * Contains NO order placement, modification, or cancellation methods.
 * Official OAuth/login flow only; never accepts passwords or OTPs.
 */
export class ZerodhaKiteAdapter implements BrokerAdapter {
  readonly id = "ZERODHA_KITE" as const;

  readonly metadata: BrokerMetadata = {
    id: "ZERODHA_KITE",
    name: "Zerodha Kite Connect v3",
    shortName: "Zerodha Kite",
    region: "INDIA",
    supportedExchanges: ["NSE", "BSE"],
    officialDocsUrl: "https://kite.trade/docs/connect/v3/",
    authFlow: "OAUTH2_REDIRECT",
    requiredEnvVars: ["ZERODHA_KITE_API_KEY", "ZERODHA_KITE_API_SECRET", "ZERODHA_KITE_REDIRECT_URI"],
    redirectUriEnvVar: "ZERODHA_KITE_REDIRECT_URI",
    supportsWebSocket: true,
    websocketNotes: "Binary WebSocket feed at wss://ws.kite.trade (requires paid Connect plan + daily access_token).",
    marketDataPricing: "Personal plan is free (no market data/WebSocket). Paid Connect plan: ₹500/month per API key.",
    sandboxAvailable: false,
    sandboxNotes: "Zerodha officially does NOT offer an API sandbox environment; use Omniverse paper trading with market data.",
    regulatoryNotes: "Daily access_token expiry (typically ~06:00 IST next day). Never share api_secret or access_token.",
    tokenExpiryPolicy: "Expires daily (~06:00 IST); re-authorize via official Kite login redirect each trading day.",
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
        error: `Zerodha Kite credentials missing in server env: ${cfg.missingEnvVars.join(", ")}.`,
      };
    }
    const apiKey = env.ZERODHA_KITE_API_KEY!.trim();
    const redirectUri = env.ZERODHA_KITE_REDIRECT_URI!.trim();
    const url = new URL(KITE_LOGIN_URL);
    url.searchParams.set("v", "3");
    url.searchParams.set("api_key", apiKey);
    url.searchParams.set("redirect_params", `state=${encodeURIComponent(state)}&redirect_uri=${encodeURIComponent(redirectUri)}`);
    return { ok: true, url: url.toString() };
  }

  async exchangeAuthorizationCode(
    env: NodeJS.ProcessEnv,
    params: { code?: string; requestToken?: string },
  ): Promise<{ ok: boolean; token?: BrokerTokenRecord; marketDataPermission?: MarketDataPermissionState; error?: string }> {
    const cfg = this.isConfigured(env);
    if (!cfg.configured) {
      return { ok: false, error: `Missing server env: ${cfg.missingEnvVars.join(", ")}` };
    }
    const requestToken = (params.requestToken ?? params.code ?? "").trim();
    if (!requestToken) {
      return { ok: false, error: "Missing request_token from Kite OAuth redirect callback." };
    }

    const apiKey = env.ZERODHA_KITE_API_KEY!.trim();
    const apiSecret = env.ZERODHA_KITE_API_SECRET!.trim();
    const checksum = crypto
      .createHash("sha256")
      .update(`${apiKey}${requestToken}${apiSecret}`)
      .digest("hex");

    const body = new URLSearchParams({
      api_key: apiKey,
      request_token: requestToken,
      checksum,
    });

    const res = await fetch(`${KITE_API_BASE}/session/token`, {
      method: "POST",
      headers: {
        "X-Kite-Version": "3",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
      signal: AbortSignal.timeout(8000),
    });

    const payload = (await res.json().catch(() => ({}))) as {
      status?: string;
      message?: string;
      data?: { access_token?: string; user_shortname?: string };
    };

    if (!res.ok || !payload.data?.access_token) {
      return {
        ok: false,
        error: payload.message || `Kite session exchange failed (HTTP ${res.status}).`,
      };
    }

    // Kite access tokens expire at ~06:00 IST next day (approximate 18h upper bound)
    const now = Date.now();
    const token: BrokerTokenRecord = {
      brokerId: this.id,
      accessToken: payload.data.access_token,
      obtainedAt: now,
      expiresAt: now + 18 * 60 * 60 * 1000,
      accountLabel: payload.data.user_shortname || "Kite User",
    };

    // Probe read-only market data permission safely (no orders)
    let marketDataPermission: MarketDataPermissionState = "UNKNOWN";
    try {
      const probe = await fetch(`${KITE_API_BASE}/quote/ltp?i=NSE:NIFTY%2050`, {
        headers: {
          "X-Kite-Version": "3",
          Authorization: `token ${apiKey}:${token.accessToken}`,
        },
        signal: AbortSignal.timeout(5000),
      });
      if (probe.ok) marketDataPermission = "GRANTED";
      else if (probe.status === 403) marketDataPermission = "NOT_SUBSCRIBED";
      else marketDataPermission = "DENIED";
    } catch {
      marketDataPermission = "UNKNOWN";
    }

    return { ok: true, token, marketDataPermission };
  }

  async fetchQuote(env: NodeJS.ProcessEnv, token: BrokerTokenRecord, instrument: Instrument): Promise<VerifiedQuote> {
    const fetchedAt = Date.now();
    const exchange = instrument.exchange === "BSE" ? "BSE" : "NSE";
    const kiteSymbol = instrument.brokerSymbols?.kite;
    const session = getIndianMarketSession(exchange, fetchedAt);

    if (!kiteSymbol) {
      throw new Error(`No Zerodha Kite instrument mapping defined for ${instrument.symbol}.`);
    }
    const apiKey = env.ZERODHA_KITE_API_KEY?.trim();
    if (!apiKey) {
      throw new Error("ZERODHA_KITE_API_KEY is not configured.");
    }

    const res = await fetch(`${KITE_API_BASE}/quote?i=${encodeURIComponent(kiteSymbol)}`, {
      headers: {
        "X-Kite-Version": "3",
        Authorization: `token ${apiKey}:${token.accessToken}`,
      },
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      throw new Error(`Kite quote API returned HTTP ${res.status}.`);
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
    const row = payload.data?.[kiteSymbol];
    if (!row || !Number.isFinite(row.last_price) || (row.last_price ?? 0) <= 0) {
      throw new Error(`Kite returned no valid quote for ${kiteSymbol}.`);
    }

    const quoteTs = row.timestamp ? Date.parse(row.timestamp) : null;
    const validTs = quoteTs !== null && Number.isFinite(quoteTs) ? quoteTs : fetchedAt;
    const dataAgeMs = Math.max(0, fetchedAt - validTs);

    return {
      provider: "zerodha-kite-v3",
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
      disclaimer: "Read-only quote from Zerodha Kite Connect v3. PAPER_TRADING_ONLY enforced; no live order routing.",
    };
  }

  async fetchHistoricalCandles(
    _env: NodeJS.ProcessEnv,
    _token: BrokerTokenRecord,
    instrument: Instrument,
    timeframe: Timeframe,
    _limit: number,
  ): Promise<{ candles: Candle[]; provenance: "HISTORICAL"; source: string }> {
    const interval = KITE_INTERVAL[timeframe];
    throw new Error(
      `Kite Connect historical candles (${interval}) for ${instrument.symbol} require numeric instrument_token lookup from the daily Kite instruments CSV. Use Yahoo Finance historical/delayed feed or load instrument master first.`,
    );
  }

  async revokeToken(env: NodeJS.ProcessEnv, token: BrokerTokenRecord) {
    const apiKey = env.ZERODHA_KITE_API_KEY?.trim();
    if (!apiKey) {
      return { ok: true, message: "Cleared local token (API key absent for upstream revocation)." };
    }
    try {
      const url = `${KITE_API_BASE}/session/token?api_key=${encodeURIComponent(apiKey)}&access_token=${encodeURIComponent(token.accessToken)}`;
      const res = await fetch(url, {
        method: "DELETE",
        headers: { "X-Kite-Version": "3" },
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        return { ok: true, message: "Zerodha Kite access token revoked upstream and deleted from vault." };
      }
      return { ok: true, message: `Token deleted locally (upstream returned HTTP ${res.status}).` };
    } catch {
      return { ok: true, message: "Token deleted locally (upstream revocation unreachable)." };
    }
  }
}
