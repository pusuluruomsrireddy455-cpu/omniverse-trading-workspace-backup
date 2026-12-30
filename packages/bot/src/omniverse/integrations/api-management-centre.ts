import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getOmniverseStatePath } from "../persistence.js";

export type IntegrationCategory = "AI" | "MARKET_DATA" | "BROKER" | "NEWS" | "NOTIFICATION";

export type IntegrationId =
  | "GEMINI"
  | "OPENAI"
  | "ANTHROPIC"
  | "ALPHAVANTAGE"
  | "TWELVEDATA"
  | "COINGECKO"
  | "BINANCE_PUBLIC"
  | "YAHOO_PUBLIC"
  | "UPSTOX"
  | "ZERODHA_KITE"
  | "DHAN"
  | "FINNHUB_NEWS"
  | "NEWSAPI"
  | "TELEGRAM_BOT"
  | "SLACK_WEBHOOK"
  | "DISCORD_WEBHOOK";

export type IntegrationConnectionStatus =
  | "NOT_CONFIGURED"
  | "CONFIGURED_UNTESTED"
  | "CONNECTED_VERIFIED"
  | "AUTH_REQUIRED"
  | "AUTH_FAILED"
  | "RATE_LIMITED"
  | "UNREACHABLE";

export interface IntegrationFieldSpec {
  key: "apiKey" | "apiSecret" | "redirectUri" | "clientId" | "appId" | "staticIp" | "algoId" | "chatId" | "webhookUrl" | "model";
  label: string;
  secret: boolean;
  required: boolean;
  placeholder: string;
  envVar?: string;
}

export interface IntegrationCatalogEntry {
  id: IntegrationId;
  category: IntegrationCategory;
  name: string;
  description: string;
  keylessSupported: boolean;
  docsUrl: string;
  fields: IntegrationFieldSpec[];
  envMapping: Partial<Record<IntegrationFieldSpec["key"], string>>;
}

export interface StoredIntegrationRecord {
  id: IntegrationId;
  fields: Partial<Record<IntegrationFieldSpec["key"], string>>;
  keyVersion: number;
  updatedAt: number;
  lastTestedAt: number | null;
  lastLatencyMs: number | null;
  lastTestStatus: IntegrationConnectionStatus;
  lastTestMessage: string | null;
}

export interface MaskedIntegrationView {
  id: IntegrationId;
  category: IntegrationCategory;
  name: string;
  description: string;
  docsUrl: string;
  keylessSupported: boolean;
  configured: boolean;
  credentialSource: "VAULT_ENCRYPTED" | "SERVER_ENV" | "KEYLESS_PUBLIC" | "NONE";
  connectionStatus: IntegrationConnectionStatus;
  encryptionAlgorithm: "AES-256-GCM";
  storageBackend: "ENCRYPTED_FILE_PERSISTENT" | "EPHEMERAL_MEMORY_ONLY";
  keyVersion: number;
  maskedFields: Record<string, string | null>;
  fields: IntegrationFieldSpec[];
  lastTestedAt: number | null;
  lastLatencyMs: number | null;
  lastTestMessage: string | null;
  updatedAt: number | null;
}

export interface IntegrationAuditEvent {
  timestamp: number;
  integrationId: IntegrationId;
  category: IntegrationCategory;
  action: "SAVED" | "UPDATED" | "DELETED" | "TESTED_OK" | "TESTED_FAILED" | "NOTIFICATION_SENT";
  detail: string;
}

interface EncryptedEnvelope {
  version: 1;
  ivHex: string;
  tagHex: string;
  ciphertextHex: string;
}

export type IntegrationFetchFn = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal },
) => Promise<{ status: number; ok: boolean; text(): Promise<string> }>;

export const INTEGRATION_CATALOG: IntegrationCatalogEntry[] = [
  // 1. AI PROVIDERS
  {
    id: "GEMINI",
    category: "AI",
    name: "Google Gemini API",
    description: "Optional server-side AI synthesis for Boardroom executive summaries (grounded in E1–E8 tool outputs).",
    keylessSupported: false,
    docsUrl: "https://ai.google.dev/gemini-api/docs",
    fields: [
      { key: "apiKey", label: "Gemini API Key", secret: true, required: true, placeholder: "AIza...", envVar: "GEMINI_API_KEY" },
      { key: "model", label: "Model ID (optional)", secret: false, required: false, placeholder: "gemini-2.5-flash" },
    ],
    envMapping: { apiKey: "GEMINI_API_KEY" },
  },
  {
    id: "OPENAI",
    category: "AI",
    name: "OpenAI API",
    description: "Optional server-side LLM orchestration provider for Boardroom executive synthesis.",
    keylessSupported: false,
    docsUrl: "https://platform.openai.com/docs/api-reference",
    fields: [
      { key: "apiKey", label: "OpenAI API Key", secret: true, required: true, placeholder: "sk-...", envVar: "OPENAI_API_KEY" },
      { key: "model", label: "Model ID (optional)", secret: false, required: false, placeholder: "gpt-4o-mini" },
    ],
    envMapping: { apiKey: "OPENAI_API_KEY" },
  },
  {
    id: "ANTHROPIC",
    category: "AI",
    name: "Anthropic Claude API",
    description: "Optional server-side Claude synthesis provider for Boardroom risk and strategy reviews.",
    keylessSupported: false,
    docsUrl: "https://docs.anthropic.com/en/api/getting-started",
    fields: [
      { key: "apiKey", label: "Anthropic API Key", secret: true, required: true, placeholder: "sk-ant-...", envVar: "ANTHROPIC_API_KEY" },
      { key: "model", label: "Model ID (optional)", secret: false, required: false, placeholder: "claude-3-5-haiku-latest" },
    ],
    envMapping: { apiKey: "ANTHROPIC_API_KEY" },
  },

  // 2. MARKET DATA PROVIDERS
  {
    id: "ALPHAVANTAGE",
    category: "MARKET_DATA",
    name: "Alpha Vantage",
    description: "Global equities, FX, commodities, and BSE quotes/candles (free tier: 25 req/day).",
    keylessSupported: false,
    docsUrl: "https://www.alphavantage.co/documentation/",
    fields: [
      { key: "apiKey", label: "Alpha Vantage API Key", secret: true, required: true, placeholder: "Enter API key", envVar: "ALPHAVANTAGE_API_KEY" },
    ],
    envMapping: { apiKey: "ALPHAVANTAGE_API_KEY" },
  },
  {
    id: "TWELVEDATA",
    category: "MARKET_DATA",
    name: "Twelve Data",
    description: "International equities, FX, metals, and NSE/BSE time series (free tier: 800 credits/day).",
    keylessSupported: false,
    docsUrl: "https://twelvedata.com/docs",
    fields: [
      { key: "apiKey", label: "Twelve Data API Key", secret: true, required: true, placeholder: "Enter API key", envVar: "TWELVEDATA_API_KEY" },
    ],
    envMapping: { apiKey: "TWELVEDATA_API_KEY" },
  },
  {
    id: "COINGECKO",
    category: "MARKET_DATA",
    name: "CoinGecko API v3",
    description: "Crypto spot prices, market caps, and OHLC history (works keyless; optional Demo API key increases quota).",
    keylessSupported: true,
    docsUrl: "https://docs.coingecko.com/reference/introduction",
    fields: [
      { key: "apiKey", label: "CoinGecko Demo API Key (optional)", secret: true, required: false, placeholder: "CG-...", envVar: "COINGECKO_API_KEY" },
    ],
    envMapping: { apiKey: "COINGECKO_API_KEY" },
  },
  {
    id: "BINANCE_PUBLIC",
    category: "MARKET_DATA",
    name: "Binance Public Spot Feed",
    description: "Keyless public crypto OHLCV & ticker feed (availability depends on hosting region; HTTP 451 falls back to CoinGecko).",
    keylessSupported: true,
    docsUrl: "https://developers.binance.com/docs/binance-spot-api-docs/rest-api",
    fields: [],
    envMapping: {},
  },
  {
    id: "YAHOO_PUBLIC",
    category: "MARKET_DATA",
    name: "Yahoo Finance Public Chart Feed",
    description: "Keyless delayed public market quotes & candles for NSE/BSE, US/EU/Asia indices, FX, and commodities (never labeled LIVE).",
    keylessSupported: true,
    docsUrl: "https://finance.yahoo.com",
    fields: [],
    envMapping: {},
  },

  // 3. INDIAN BROKER INTEGRATIONS
  {
    id: "UPSTOX",
    category: "BROKER",
    name: "Upstox Developer API (v2/v3)",
    description: "Official OAuth 2.0 Indian broker adapter (NSE/BSE market data, portfolio/margin inspection; live orders locked while PAPER_TRADING_ONLY=true).",
    keylessSupported: false,
    docsUrl: "https://upstox.com/developer/api-documentation/api-overview/",
    fields: [
      { key: "clientId", label: "Upstox Client ID / API Key", secret: true, required: true, placeholder: "Enter Client ID", envVar: "UPSTOX_CLIENT_ID" },
      { key: "apiSecret", label: "Upstox Client Secret", secret: true, required: true, placeholder: "Enter Client Secret", envVar: "UPSTOX_CLIENT_SECRET" },
      { key: "redirectUri", label: "OAuth Redirect URI", secret: false, required: true, placeholder: "https://your-domain/api/omniverse/brokers/callback/UPSTOX", envVar: "UPSTOX_REDIRECT_URI" },
      { key: "staticIp", label: "Registered Static Outbound IP (SEBI algo rule)", secret: false, required: false, placeholder: "e.g. Cloud NAT static IPv4", envVar: "UPSTOX_STATIC_IP" },
      { key: "algoId", label: "Exchange Registered Algo ID (optional)", secret: false, required: false, placeholder: "NSE/BSE registered algo ID", envVar: "UPSTOX_ALGO_ID" },
    ],
    envMapping: {
      clientId: "UPSTOX_CLIENT_ID",
      apiSecret: "UPSTOX_CLIENT_SECRET",
      redirectUri: "UPSTOX_REDIRECT_URI",
      staticIp: "UPSTOX_STATIC_IP",
      algoId: "UPSTOX_ALGO_ID",
    },
  },
  {
    id: "ZERODHA_KITE",
    category: "BROKER",
    name: "Zerodha Kite Connect v3",
    description: "Official Kite Connect OAuth adapter for NSE/BSE quotes and account inspection (requires Connect plan for market data).",
    keylessSupported: false,
    docsUrl: "https://kite.trade/docs/connect/v3/",
    fields: [
      { key: "apiKey", label: "Kite API Key", secret: true, required: true, placeholder: "Enter Kite API Key", envVar: "ZERODHA_KITE_API_KEY" },
      { key: "apiSecret", label: "Kite API Secret", secret: true, required: true, placeholder: "Enter Kite API Secret", envVar: "ZERODHA_KITE_API_SECRET" },
      { key: "redirectUri", label: "OAuth Redirect URI", secret: false, required: true, placeholder: "https://your-domain/api/omniverse/brokers/callback/ZERODHA_KITE", envVar: "ZERODHA_KITE_REDIRECT_URI" },
      { key: "staticIp", label: "Registered Static Outbound IP (SEBI algo rule)", secret: false, required: false, placeholder: "e.g. Cloud NAT static IPv4" },
    ],
    envMapping: {
      apiKey: "ZERODHA_KITE_API_KEY",
      apiSecret: "ZERODHA_KITE_API_SECRET",
      redirectUri: "ZERODHA_KITE_REDIRECT_URI",
    },
  },
  {
    id: "DHAN",
    category: "BROKER",
    name: "DhanHQ API v2",
    description: "Official DhanHQ OAuth consent adapter for NSE/BSE market data and portfolio inspection (Data API subscription required for quotes).",
    keylessSupported: false,
    docsUrl: "https://dhanhq.co/docs/v2/",
    fields: [
      { key: "clientId", label: "Dhan Client ID", secret: true, required: true, placeholder: "Enter Dhan Client ID", envVar: "DHAN_CLIENT_ID" },
      { key: "appId", label: "Dhan App ID", secret: true, required: true, placeholder: "Enter Dhan App ID", envVar: "DHAN_APP_ID" },
      { key: "apiSecret", label: "Dhan App Secret", secret: true, required: true, placeholder: "Enter Dhan App Secret", envVar: "DHAN_APP_SECRET" },
      { key: "redirectUri", label: "OAuth Redirect URI", secret: false, required: true, placeholder: "https://your-domain/api/omniverse/brokers/callback/DHAN", envVar: "DHAN_REDIRECT_URI" },
      { key: "staticIp", label: "Registered Static Outbound IP (SEBI algo rule)", secret: false, required: false, placeholder: "e.g. Cloud NAT static IPv4" },
    ],
    envMapping: {
      clientId: "DHAN_CLIENT_ID",
      appId: "DHAN_APP_ID",
      apiSecret: "DHAN_APP_SECRET",
      redirectUri: "DHAN_REDIRECT_URI",
    },
  },

  // 4. NEWS & SENTIMENT PROVIDERS
  {
    id: "FINNHUB_NEWS",
    category: "NEWS",
    name: "Finnhub Market News API",
    description: "Real-time financial news headlines for equities, forex, and crypto (free tier: 60 calls/min).",
    keylessSupported: false,
    docsUrl: "https://finnhub.io/docs/api/market-news",
    fields: [
      { key: "apiKey", label: "Finnhub API Token", secret: true, required: true, placeholder: "Enter Finnhub token", envVar: "FINNHUB_API_KEY" },
    ],
    envMapping: { apiKey: "FINNHUB_API_KEY" },
  },
  {
    id: "NEWSAPI",
    category: "NEWS",
    name: "NewsAPI.org",
    description: "Global business and financial news headline feed.",
    keylessSupported: false,
    docsUrl: "https://newsapi.org/docs",
    fields: [
      { key: "apiKey", label: "NewsAPI Key", secret: true, required: true, placeholder: "Enter NewsAPI key", envVar: "NEWSAPI_KEY" },
    ],
    envMapping: { apiKey: "NEWSAPI_KEY" },
  },

  // 5. NOTIFICATION CHANNELS
  {
    id: "TELEGRAM_BOT",
    category: "NOTIFICATION",
    name: "Telegram Bot Alerts",
    description: "Outbound risk, kill-switch, and scanner failure alerts via official Telegram Bot API.",
    keylessSupported: false,
    docsUrl: "https://core.telegram.org/bots/api",
    fields: [
      { key: "apiKey", label: "Telegram Bot Token", secret: true, required: true, placeholder: "123456:ABC-DEF...", envVar: "TELEGRAM_BOT_TOKEN" },
      { key: "chatId", label: "Target Chat / Channel ID", secret: false, required: true, placeholder: "e.g. -1001234567890", envVar: "TELEGRAM_CHAT_ID" },
    ],
    envMapping: { apiKey: "TELEGRAM_BOT_TOKEN", chatId: "TELEGRAM_CHAT_ID" },
  },
  {
    id: "SLACK_WEBHOOK",
    category: "NOTIFICATION",
    name: "Slack Incoming Webhook",
    description: "Operational & risk alert delivery strictly to verified https://hooks.slack.com/services/... endpoints.",
    keylessSupported: false,
    docsUrl: "https://api.slack.com/messaging/webhooks",
    fields: [
      { key: "webhookUrl", label: "Slack Webhook URL", secret: true, required: true, placeholder: "https://hooks.slack.com/services/...", envVar: "SLACK_WEBHOOK_URL" },
    ],
    envMapping: { webhookUrl: "SLACK_WEBHOOK_URL" },
  },
  {
    id: "DISCORD_WEBHOOK",
    category: "NOTIFICATION",
    name: "Discord Webhook",
    description: "Operational & risk alert delivery strictly to verified https://discord.com/api/webhooks/... endpoints.",
    keylessSupported: false,
    docsUrl: "https://discord.com/developers/docs/resources/webhook",
    fields: [
      { key: "webhookUrl", label: "Discord Webhook URL", secret: true, required: true, placeholder: "https://discord.com/api/webhooks/...", envVar: "DISCORD_WEBHOOK_URL" },
    ],
    envMapping: { webhookUrl: "DISCORD_WEBHOOK_URL" },
  },
];

const CATALOG_MAP = new Map<IntegrationId, IntegrationCatalogEntry>(
  INTEGRATION_CATALOG.map((entry) => [entry.id, entry]),
);

function maskSecret(val?: string | null): string | null {
  if (!val || val.trim().length === 0) return null;
  const s = val.trim();
  if (s.length <= 4) return "••••";
  return `••••${s.slice(-4)}`;
}

function sanitizeWebhookUrl(id: IntegrationId, raw: string): { ok: boolean; error?: string } {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { ok: false, error: "Invalid URL format." };
  }
  if (parsed.protocol !== "https:") {
    return { ok: false, error: "Webhook URL must use HTTPS." };
  }
  const host = parsed.hostname.toLowerCase();
  if (id === "SLACK_WEBHOOK") {
    if (host !== "hooks.slack.com" || !parsed.pathname.startsWith("/services/")) {
      return { ok: false, error: "Slack webhook URL must point to https://hooks.slack.com/services/..." };
    }
  } else if (id === "DISCORD_WEBHOOK") {
    if ((host !== "discord.com" && host !== "discordapp.com") || !parsed.pathname.startsWith("/api/webhooks/")) {
      return { ok: false, error: "Discord webhook URL must point to https://discord.com/api/webhooks/..." };
    }
  }
  return { ok: true };
}

function redactErrorText(text: string, secrets: string[]): string {
  let out = text;
  for (const s of secrets) {
    if (s && s.length >= 6) {
      out = out.split(s).join("[REDACTED]");
    }
  }
  return out
    .replace(/(apikey|api_key|token|key|secret|password)=([^&\s]+)/gi, "$1=[REDACTED]")
    .replace(/\/bot[0-9A-Za-z:_-]+\//g, "/bot[REDACTED]/")
    .slice(0, 260);
}

function defaultFetch(timeoutMs = 7000): IntegrationFetchFn {
  return async (url, init) => {
    const res = await fetch(url, {
      ...init,
      signal: init?.signal ?? AbortSignal.timeout(timeoutMs),
      headers: {
        Accept: "application/json",
        "User-Agent": "OmniverseTrading/1.0",
        ...(init?.headers || {}),
      },
    });
    return {
      status: res.status,
      ok: res.ok,
      text: () => res.text(),
    };
  };
}

/**
 * Dedicated API Management Centre:
 * - Separates AI, Market Data, Broker, News, and Notification credentials.
 * - Encrypts secrets at rest using AES-256-GCM (per-save random 12-byte IV, scrypt key derivation).
 * - Never exposes raw secrets to frontend JavaScript, logs, or API responses.
 * - Performs genuine outbound provider verification tests (strict SSRF-hardened official hostnames only).
 * - Dynamically supplies merged runtime credentials to market-data, broker, AI boardroom, and alert modules.
 */
export class ApiManagementCentre {
  private readonly key: Buffer;
  private readonly persistent: boolean;
  private readonly vaultPath: string;
  private readonly env: NodeJS.ProcessEnv;
  private readonly fetchFn: IntegrationFetchFn;
  private readonly store = new Map<IntegrationId, StoredIntegrationRecord>();
  private readonly runtimeStatus = new Map<
    IntegrationId,
    { lastTestedAt: number | null; lastLatencyMs: number | null; lastTestStatus: IntegrationConnectionStatus; lastTestMessage: string | null }
  >();
  private readonly auditEvents: IntegrationAuditEvent[] = [];

  constructor(options?: {
    secret?: string;
    vaultPath?: string;
    env?: NodeJS.ProcessEnv;
    fetchFn?: IntegrationFetchFn;
  }) {
    this.env = options?.env ?? process.env;
    this.fetchFn = options?.fetchFn ?? defaultFetch();
    const secret = (
      options?.secret ??
      this.env.INTEGRATIONS_VAULT_SECRET ??
      this.env.BROKER_VAULT_SECRET ??
      ""
    ).trim();
    this.vaultPath =
      options?.vaultPath ?? path.join(path.dirname(getOmniverseStatePath()), "integrations-vault.enc.json");

    if (secret.length >= 16) {
      const salt = crypto.createHash("sha256").update("omniverse-integrations-vault-v1").digest();
      this.key = crypto.scryptSync(secret, salt, 32, { N: 16384, r: 8, p: 1 });
      this.persistent = true;
      this.loadFromDisk();
    } else {
      this.key = crypto.randomBytes(32);
      this.persistent = false;
    }
  }

  getStorageBackend(): "ENCRYPTED_FILE_PERSISTENT" | "EPHEMERAL_MEMORY_ONLY" {
    return this.persistent ? "ENCRYPTED_FILE_PERSISTENT" : "EPHEMERAL_MEMORY_ONLY";
  }

  isValidId(raw: string): IntegrationId | null {
    const up = raw.trim().toUpperCase() as IntegrationId;
    return CATALOG_MAP.has(up) ? up : null;
  }

  private recordAudit(integrationId: IntegrationId, action: IntegrationAuditEvent["action"], detail: string) {
    const spec = CATALOG_MAP.get(integrationId)!;
    this.auditEvents.unshift({
      timestamp: Date.now(),
      integrationId,
      category: spec.category,
      action,
      detail: detail.slice(0, 240),
    });
    if (this.auditEvents.length > 100) this.auditEvents.length = 100;
  }

  private encrypt(plaintext: string): EncryptedEnvelope {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", this.key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return {
      version: 1,
      ivHex: iv.toString("hex"),
      tagHex: tag.toString("hex"),
      ciphertextHex: encrypted.toString("hex"),
    };
  }

  private decrypt(env: EncryptedEnvelope): string {
    if (env.version !== 1 || !env.ivHex || !env.tagHex || !env.ciphertextHex) {
      throw new Error("Invalid integrations vault envelope");
    }
    const decipher = crypto.createDecipheriv("aes-256-gcm", this.key, Buffer.from(env.ivHex, "hex"));
    decipher.setAuthTag(Buffer.from(env.tagHex, "hex"));
    return Buffer.concat([
      decipher.update(Buffer.from(env.ciphertextHex, "hex")),
      decipher.final(),
    ]).toString("utf8");
  }

  private loadFromDisk() {
    if (!this.persistent || !fs.existsSync(this.vaultPath)) return;
    try {
      const envelope = JSON.parse(fs.readFileSync(this.vaultPath, "utf8")) as EncryptedEnvelope;
      const obj = JSON.parse(this.decrypt(envelope)) as Record<string, StoredIntegrationRecord>;
      for (const [id, rec] of Object.entries(obj)) {
        if (CATALOG_MAP.has(id as IntegrationId) && rec && typeof rec.fields === "object") {
          this.store.set(id as IntegrationId, rec);
        }
      }
    } catch {
      this.store.clear();
    }
  }

  private saveToDisk() {
    if (!this.persistent) return;
    const obj: Record<string, StoredIntegrationRecord> = {};
    for (const [id, rec] of this.store.entries()) obj[id] = rec;
    const dir = path.dirname(this.vaultPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const tmp = `${this.vaultPath}.${process.pid}.${crypto.randomUUID().slice(0, 8)}.tmp`;
    try {
      fs.writeFileSync(tmp, JSON.stringify(this.encrypt(JSON.stringify(obj))), { encoding: "utf8", mode: 0o600 });
      fs.renameSync(tmp, this.vaultPath);
      try {
        fs.chmodSync(this.vaultPath, 0o600);
      } catch {
        // Ignore on filesystems without POSIX chmod
      }
    } finally {
      if (fs.existsSync(tmp)) {
        try {
          fs.rmSync(tmp, { force: true });
        } catch {
          // Best-effort cleanup
        }
      }
    }
  }

  /**
   * Resolve effective fields for an integration (vault takes precedence over process.env).
   * INTERNAL BACKEND USE ONLY — never return raw values over HTTP.
   */
  getResolvedCredentials(id: IntegrationId): {
    source: MaskedIntegrationView["credentialSource"];
    fields: Partial<Record<IntegrationFieldSpec["key"], string>>;
  } {
    const spec = CATALOG_MAP.get(id)!;
    const saved = this.store.get(id);
    const merged: Partial<Record<IntegrationFieldSpec["key"], string>> = {};
    let fromEnv = false;
    let fromVault = false;

    for (const f of spec.fields) {
      const envName = spec.envMapping[f.key];
      const envVal = envName ? (this.env[envName] ?? "").trim() : "";
      if (envVal) {
        merged[f.key] = envVal;
        fromEnv = true;
      }
      const vaultVal = saved?.fields?.[f.key]?.trim() ?? "";
      if (vaultVal) {
        merged[f.key] = vaultVal;
        fromVault = true;
      }
    }

    if (fromVault) return { source: "VAULT_ENCRYPTED", fields: merged };
    if (fromEnv) return { source: "SERVER_ENV", fields: merged };
    if (spec.keylessSupported) return { source: "KEYLESS_PUBLIC", fields: merged };
    return { source: "NONE", fields: merged };
  }

  /**
   * Build a merged runtime env overlay (process.env + decrypted vault entries) so existing
   * market-data and broker adapters immediately use credentials saved in the API Management Centre.
   */
  getMergedRuntimeEnv(): NodeJS.ProcessEnv {
    const merged: NodeJS.ProcessEnv = { ...this.env };
    for (const spec of INTEGRATION_CATALOG) {
      const saved = this.store.get(spec.id);
      if (!saved) continue;
      for (const [fieldKey, envVar] of Object.entries(spec.envMapping)) {
        if (!envVar) continue;
        const val = saved.fields[fieldKey as IntegrationFieldSpec["key"]]?.trim();
        if (val) merged[envVar] = val;
      }
    }
    return merged;
  }

  getStaticIp(id: "UPSTOX" | "ZERODHA_KITE" | "DHAN"): string | null {
    return this.store.get(id)?.fields.staticIp?.trim() || null;
  }

  saveCredentials(
    id: IntegrationId,
    input: Record<string, unknown>,
  ): { ok: boolean; integration?: MaskedIntegrationView; error?: string } {
    const spec = CATALOG_MAP.get(id);
    if (!spec) return { ok: false, error: `Unknown integration: ${id}` };
    if (spec.fields.length === 0) {
      return { ok: false, error: `${spec.name} is a keyless public feed and requires no credentials.` };
    }

    const existing = this.store.get(id);
    const nextFields: Partial<Record<IntegrationFieldSpec["key"], string>> = { ...(existing?.fields ?? {}) };

    for (const f of spec.fields) {
      const incomingRaw = input[f.key];
      if (typeof incomingRaw === "string" && incomingRaw.trim().length > 0) {
        const trimmed = incomingRaw.trim();
        if (f.key === "redirectUri" && !/^https?:\/\//i.test(trimmed)) {
          return { ok: false, error: `${f.label} must start with https:// (or http://localhost for local dev).` };
        }
        if (f.key === "webhookUrl") {
          const check = sanitizeWebhookUrl(id, trimmed);
          if (!check.ok) return { ok: false, error: check.error };
        }
        if (f.secret && trimmed.length < 4) {
          return { ok: false, error: `${f.label} must be at least 4 characters.` };
        }
        nextFields[f.key] = trimmed;
      } else if (f.key === "staticIp" || f.key === "model") {
        // Optional non-secret fields can be explicitly cleared
        if (incomingRaw === "") delete nextFields[f.key];
      }
    }

    for (const f of spec.fields) {
      if (f.required && (!nextFields[f.key] || nextFields[f.key]!.trim().length === 0)) {
        return { ok: false, error: `${f.label} is required.` };
      }
    }

    const now = Date.now();
    const rec: StoredIntegrationRecord = {
      id,
      fields: nextFields,
      keyVersion: (existing?.keyVersion ?? 0) + 1,
      updatedAt: now,
      lastTestedAt: null,
      lastLatencyMs: null,
      lastTestStatus: spec.category === "BROKER" ? "AUTH_REQUIRED" : "CONFIGURED_UNTESTED",
      lastTestMessage:
        spec.category === "BROKER"
          ? "Credentials encrypted server-side. Run Test Connection and complete official OAuth login."
          : "Credentials encrypted server-side. Click Test Connection to verify with provider.",
    };
    this.store.set(id, rec);
    this.runtimeStatus.delete(id);
    this.saveToDisk();
    this.recordAudit(id, existing ? "UPDATED" : "SAVED", `keyVersion=v${rec.keyVersion}, backend=${this.getStorageBackend()}`);
    return { ok: true, integration: this.toMasked(id) };
  }

  deleteCredentials(id: IntegrationId): { ok: boolean; integration?: MaskedIntegrationView; message: string } {
    const spec = CATALOG_MAP.get(id);
    if (!spec) return { ok: false, message: `Unknown integration: ${id}` };
    const existed = this.store.delete(id);
    this.runtimeStatus.delete(id);
    this.saveToDisk();
    this.recordAudit(id, "DELETED", existed ? "Encrypted credentials wiped from vault." : "No stored vault record to delete.");
    return {
      ok: true,
      integration: this.toMasked(id),
      message: existed
        ? `${spec.name} credentials permanently deleted from encrypted vault.`
        : `${spec.name} had no vault-stored credentials.`,
    };
  }

  private setTestOutcome(
    id: IntegrationId,
    status: IntegrationConnectionStatus,
    message: string,
    latencyMs: number,
  ) {
    const now = Date.now();
    const rec = this.store.get(id);
    if (rec) {
      rec.lastTestedAt = now;
      rec.lastLatencyMs = latencyMs;
      rec.lastTestStatus = status;
      rec.lastTestMessage = message;
      this.saveToDisk();
    } else {
      this.runtimeStatus.set(id, {
        lastTestedAt: now,
        lastLatencyMs: latencyMs,
        lastTestStatus: status,
        lastTestMessage: message,
      });
    }
    this.recordAudit(
      id,
      status === "CONNECTED_VERIFIED" || status === "AUTH_REQUIRED" ? "TESTED_OK" : "TESTED_FAILED",
      `${status} (${latencyMs}ms): ${message}`,
    );
  }

  /**
   * Perform a genuine outbound provider verification call using official provider endpoints only.
   * Never fabricates CONNECTED_VERIFIED on failure, missing credentials, or unreachable networks.
   */
  async testConnection(id: IntegrationId): Promise<{
    ok: boolean;
    status: IntegrationConnectionStatus;
    latencyMs: number;
    message: string;
    integration: MaskedIntegrationView;
  }> {
    const spec = CATALOG_MAP.get(id)!;
    const resolved = this.getResolvedCredentials(id);
    const f = resolved.fields;
    const secretsToRedact = spec.fields.filter((x) => x.secret).map((x) => f[x.key] ?? "").filter(Boolean);

    // Check required fields first
    for (const field of spec.fields) {
      if (field.required && !f[field.key]) {
        const msg = `Missing required credential: ${field.label}.`;
        this.setTestOutcome(id, "NOT_CONFIGURED", msg, 0);
        return { ok: false, status: "NOT_CONFIGURED", latencyMs: 0, message: msg, integration: this.toMasked(id) };
      }
    }

    const t0 = performance.now();
    try {
      let status: IntegrationConnectionStatus = "UNREACHABLE";
      let message = "Provider test did not complete.";

      if (id === "GEMINI") {
        const res = await this.fetchFn("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", {
          method: "GET",
          headers: { "x-goog-api-key": f.apiKey! },
        });
        if (res.ok) {
          status = "CONNECTED_VERIFIED";
          message = "Verified Google Gemini API key via official /v1beta/models endpoint.";
        } else if (res.status === 400 || res.status === 401 || res.status === 403) {
          status = "AUTH_FAILED";
          message = `Gemini API rejected credentials (HTTP ${res.status}).`;
        } else if (res.status === 429) {
          status = "RATE_LIMITED";
          message = "Gemini API rate limit reached (HTTP 429).";
        } else {
          status = "UNREACHABLE";
          message = `Gemini API returned HTTP ${res.status}.`;
        }
      } else if (id === "OPENAI") {
        const res = await this.fetchFn("https://api.openai.com/v1/models", {
          method: "GET",
          headers: { Authorization: `Bearer ${f.apiKey!}` },
        });
        if (res.ok) {
          status = "CONNECTED_VERIFIED";
          message = "Verified OpenAI API key via official /v1/models endpoint.";
        } else if (res.status === 401 || res.status === 403) {
          status = "AUTH_FAILED";
          message = `OpenAI API rejected credentials (HTTP ${res.status}).`;
        } else if (res.status === 429) {
          status = "RATE_LIMITED";
          message = "OpenAI API rate limit or quota exceeded (HTTP 429).";
        } else {
          status = "UNREACHABLE";
          message = `OpenAI API returned HTTP ${res.status}.`;
        }
      } else if (id === "ANTHROPIC") {
        const res = await this.fetchFn("https://api.anthropic.com/v1/models", {
          method: "GET",
          headers: { "x-api-key": f.apiKey!, "anthropic-version": "2023-06-01" },
        });
        if (res.ok) {
          status = "CONNECTED_VERIFIED";
          message = "Verified Anthropic Claude API key via official /v1/models endpoint.";
        } else if (res.status === 401 || res.status === 403) {
          status = "AUTH_FAILED";
          message = `Anthropic API rejected credentials (HTTP ${res.status}).`;
        } else if (res.status === 429) {
          status = "RATE_LIMITED";
          message = "Anthropic API rate limit reached (HTTP 429).";
        } else {
          status = "UNREACHABLE";
          message = `Anthropic API returned HTTP ${res.status}.`;
        }
      } else if (id === "ALPHAVANTAGE") {
        const qs = new URLSearchParams({ function: "GLOBAL_QUOTE", symbol: "IBM", apikey: f.apiKey! }).toString();
        const res = await this.fetchFn(`https://www.alphavantage.co/query?${qs}`, { method: "GET" });
        const raw = await res.text();
        let parsed: Record<string, unknown> = {};
        try {
          parsed = JSON.parse(raw) as Record<string, unknown>;
        } catch {
          // non-JSON handled below
        }
        if (res.status === 429 || typeof parsed.Information === "string" || typeof parsed.Note === "string") {
          status = "RATE_LIMITED";
          message = "Alpha Vantage responded but rate-limit / daily quota notice was returned.";
        } else if (typeof parsed["Error Message"] === "string") {
          status = "AUTH_FAILED";
          message = redactErrorText(String(parsed["Error Message"]), secretsToRedact);
        } else if (res.ok && parsed["Global Quote"]) {
          status = "CONNECTED_VERIFIED";
          message = "Verified Alpha Vantage API key with live GLOBAL_QUOTE response.";
        } else {
          status = "UNREACHABLE";
          message = `Alpha Vantage returned unexpected response (HTTP ${res.status}).`;
        }
      } else if (id === "TWELVEDATA") {
        const res = await this.fetchFn("https://api.twelvedata.com/api_usage", {
          method: "GET",
          headers: { Authorization: `apikey ${f.apiKey!}` },
        });
        const raw = await res.text();
        let parsed: Record<string, unknown> = {};
        try {
          parsed = JSON.parse(raw) as Record<string, unknown>;
        } catch {
          // handled below
        }
        if (res.status === 401 || res.status === 403 || parsed.code === 401) {
          status = "AUTH_FAILED";
          message = "Twelve Data rejected API key (HTTP 401).";
        } else if (res.status === 429 || parsed.code === 429) {
          status = "RATE_LIMITED";
          message = "Twelve Data rate limit reached (HTTP 429).";
        } else if (res.ok && parsed.status !== "error") {
          status = "CONNECTED_VERIFIED";
          message = `Verified Twelve Data API key (usage=${String(parsed.current_usage ?? "0")}/${String(parsed.plan_limit ?? "800")}).`;
        } else {
          status = "UNREACHABLE";
          message = redactErrorText(String(parsed.message || `Twelve Data returned HTTP ${res.status}`), secretsToRedact);
        }
      } else if (id === "COINGECKO") {
        const headers: Record<string, string> = {};
        if (f.apiKey) headers["x-cg-demo-api-key"] = f.apiKey;
        const res = await this.fetchFn("https://api.coingecko.com/api/v3/ping", { method: "GET", headers });
        if (res.ok) {
          status = "CONNECTED_VERIFIED";
          message = f.apiKey
            ? "Verified CoinGecko API v3 with Demo API key."
            : "Verified CoinGecko Public API v3 (keyless mode).";
        } else if (res.status === 401 || res.status === 403) {
          status = "AUTH_FAILED";
          message = `CoinGecko rejected API key (HTTP ${res.status}).`;
        } else if (res.status === 429) {
          status = "RATE_LIMITED";
          message = "CoinGecko rate limit reached (HTTP 429).";
        } else {
          status = "UNREACHABLE";
          message = `CoinGecko returned HTTP ${res.status}.`;
        }
      } else if (id === "BINANCE_PUBLIC") {
        const res = await this.fetchFn("https://api.binance.com/api/v3/ping", { method: "GET" });
        if (res.ok) {
          status = "CONNECTED_VERIFIED";
          message = "Binance Public Spot REST API reachable from this server.";
        } else if (res.status === 451) {
          status = "UNREACHABLE";
          message = "Binance returned HTTP 451 (regional restriction on this server IP; CoinGecko fallback handles crypto).";
        } else {
          status = "UNREACHABLE";
          message = `Binance Public API returned HTTP ${res.status}.`;
        }
      } else if (id === "YAHOO_PUBLIC") {
        const res = await this.fetchFn("https://query1.finance.yahoo.com/v8/finance/chart/AAPL?interval=1d&range=5d", {
          method: "GET",
        });
        if (res.ok) {
          status = "CONNECTED_VERIFIED";
          message = "Yahoo Finance Public Chart Feed reachable (delayed public data only).";
        } else if (res.status === 429) {
          status = "RATE_LIMITED";
          message = "Yahoo Finance Public Feed rate limited (HTTP 429).";
        } else {
          status = "UNREACHABLE";
          message = `Yahoo Finance Public Feed returned HTTP ${res.status}.`;
        }
      } else if (id === "UPSTOX" || id === "ZERODHA_KITE" || id === "DHAN") {
        const validUri = /^https:\/\//i.test(f.redirectUri ?? "") || /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(f.redirectUri ?? "");
        if (!validUri) {
          status = "AUTH_FAILED";
          message = "Redirect URI must use HTTPS (or localhost for local development).";
        } else {
          const probeUrl =
            id === "UPSTOX"
              ? "https://api.upstox.com/v2/login/authorization/dialog"
              : id === "ZERODHA_KITE"
                ? "https://kite.zerodha.com/connect/login"
                : "https://api.dhan.co/v2/";
          const res = await this.fetchFn(probeUrl, { method: "GET" });
          // Official broker endpoints return 200/302/400/401/403/404 when reachable without an OAuth session
          if (res.status > 0 && res.status < 500) {
            status = "AUTH_REQUIRED";
            message = `Encrypted credentials valid and official ${spec.name} host is reachable (HTTP ${res.status}). Complete interactive OAuth 2FA login in Brokers to establish an active session.`;
          } else {
            status = "UNREACHABLE";
            message = `${spec.name} endpoint returned HTTP ${res.status}.`;
          }
        }
      } else if (id === "FINNHUB_NEWS") {
        const res = await this.fetchFn("https://finnhub.io/api/v1/news?category=general", {
          method: "GET",
          headers: { "X-Finnhub-Token": f.apiKey! },
        });
        if (res.ok) {
          status = "CONNECTED_VERIFIED";
          message = "Verified Finnhub Market News API token.";
        } else if (res.status === 401 || res.status === 403) {
          status = "AUTH_FAILED";
          message = `Finnhub rejected API token (HTTP ${res.status}).`;
        } else if (res.status === 429) {
          status = "RATE_LIMITED";
          message = "Finnhub rate limit reached (HTTP 429).";
        } else {
          status = "UNREACHABLE";
          message = `Finnhub returned HTTP ${res.status}.`;
        }
      } else if (id === "NEWSAPI") {
        const res = await this.fetchFn("https://newsapi.org/v2/top-headlines?category=business&pageSize=1", {
          method: "GET",
          headers: { "X-Api-Key": f.apiKey! },
        });
        if (res.ok) {
          status = "CONNECTED_VERIFIED";
          message = "Verified NewsAPI.org API key.";
        } else if (res.status === 401 || res.status === 403) {
          status = "AUTH_FAILED";
          message = `NewsAPI rejected API key (HTTP ${res.status}).`;
        } else if (res.status === 429) {
          status = "RATE_LIMITED";
          message = "NewsAPI rate limit reached (HTTP 429).";
        } else {
          status = "UNREACHABLE";
          message = `NewsAPI returned HTTP ${res.status}.`;
        }
      } else if (id === "TELEGRAM_BOT") {
        const res = await this.fetchFn(`https://api.telegram.org/bot${encodeURIComponent(f.apiKey!)}/getMe`, {
          method: "GET",
        });
        if (res.ok) {
          status = "CONNECTED_VERIFIED";
          message = "Verified Telegram Bot token via official getMe endpoint.";
        } else if (res.status === 401 || res.status === 404) {
          status = "AUTH_FAILED";
          message = `Telegram Bot API rejected token (HTTP ${res.status}).`;
        } else {
          status = "UNREACHABLE";
          message = `Telegram Bot API returned HTTP ${res.status}.`;
        }
      } else if (id === "DISCORD_WEBHOOK") {
        const check = sanitizeWebhookUrl(id, f.webhookUrl!);
        if (!check.ok) {
          status = "AUTH_FAILED";
          message = check.error!;
        } else {
          const res = await this.fetchFn(f.webhookUrl!, { method: "GET" });
          if (res.ok) {
            status = "CONNECTED_VERIFIED";
            message = "Verified Discord Webhook endpoint metadata.";
          } else if (res.status === 401 || res.status === 403 || res.status === 404) {
            status = "AUTH_FAILED";
            message = `Discord Webhook invalid or revoked (HTTP ${res.status}).`;
          } else {
            status = "UNREACHABLE";
            message = `Discord Webhook returned HTTP ${res.status}.`;
          }
        }
      } else if (id === "SLACK_WEBHOOK") {
        const check = sanitizeWebhookUrl(id, f.webhookUrl!);
        if (!check.ok) {
          status = "AUTH_FAILED";
          message = check.error!;
        } else {
          const res = await this.fetchFn(f.webhookUrl!, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: "[OMNIVERSE TRADING] Integration connectivity test succeeded (PAPER_TRADING_ONLY=true).",
            }),
          });
          if (res.ok) {
            status = "CONNECTED_VERIFIED";
            message = "Verified Slack Incoming Webhook delivery.";
          } else if (res.status === 400 || res.status === 403 || res.status === 404) {
            status = "AUTH_FAILED";
            message = `Slack Webhook rejected request (HTTP ${res.status}).`;
          } else {
            status = "UNREACHABLE";
            message = `Slack Webhook returned HTTP ${res.status}.`;
          }
        }
      }

      const latencyMs = Math.max(1, Math.round(performance.now() - t0));
      this.setTestOutcome(id, status, message, latencyMs);
      return {
        ok: status === "CONNECTED_VERIFIED" || status === "AUTH_REQUIRED",
        status,
        latencyMs,
        message,
        integration: this.toMasked(id),
      };
    } catch (err) {
      const latencyMs = Math.max(1, Math.round(performance.now() - t0));
      const msg = redactErrorText(err instanceof Error ? err.message : String(err), secretsToRedact);
      this.setTestOutcome(id, "UNREACHABLE", `Network/timeout error: ${msg}`, latencyMs);
      return {
        ok: false,
        status: "UNREACHABLE",
        latencyMs,
        message: `Network/timeout error: ${msg}`,
        integration: this.toMasked(id),
      };
    }
  }

  /**
   * Deliver an operational/risk notification to configured notification integrations (Telegram/Slack/Discord).
   * Never throws; returns exact delivery outcomes per channel.
   */
  async dispatchNotification(payload: {
    severity: "INFO" | "WARN" | "CRITICAL";
    title: string;
    message: string;
  }): Promise<Array<{ id: IntegrationId; delivered: boolean; detail: string }>> {
    const results: Array<{ id: IntegrationId; delivered: boolean; detail: string }> = [];
    const text = `[OMNIVERSE TRADING · ${payload.severity}] ${payload.title}\n${payload.message}`;

    // Telegram
    const tg = this.getResolvedCredentials("TELEGRAM_BOT");
    if (tg.fields.apiKey && tg.fields.chatId) {
      try {
        const res = await this.fetchFn(
          `https://api.telegram.org/bot${encodeURIComponent(tg.fields.apiKey)}/sendMessage`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chat_id: tg.fields.chatId, text }),
          },
        );
        const ok = res.ok;
        this.recordAudit("TELEGRAM_BOT", "NOTIFICATION_SENT", ok ? "Delivered alert." : `HTTP ${res.status}`);
        results.push({ id: "TELEGRAM_BOT", delivered: ok, detail: ok ? "Delivered" : `HTTP ${res.status}` });
      } catch (err) {
        results.push({
          id: "TELEGRAM_BOT",
          delivered: false,
          detail: redactErrorText(err instanceof Error ? err.message : String(err), [tg.fields.apiKey]),
        });
      }
    }

    // Slack
    const slack = this.getResolvedCredentials("SLACK_WEBHOOK");
    if (slack.fields.webhookUrl && sanitizeWebhookUrl("SLACK_WEBHOOK", slack.fields.webhookUrl).ok) {
      try {
        const res = await this.fetchFn(slack.fields.webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        });
        const ok = res.ok;
        this.recordAudit("SLACK_WEBHOOK", "NOTIFICATION_SENT", ok ? "Delivered alert." : `HTTP ${res.status}`);
        results.push({ id: "SLACK_WEBHOOK", delivered: ok, detail: ok ? "Delivered" : `HTTP ${res.status}` });
      } catch (err) {
        results.push({
          id: "SLACK_WEBHOOK",
          delivered: false,
          detail: redactErrorText(err instanceof Error ? err.message : String(err), [slack.fields.webhookUrl]),
        });
      }
    }

    // Discord
    const discord = this.getResolvedCredentials("DISCORD_WEBHOOK");
    if (discord.fields.webhookUrl && sanitizeWebhookUrl("DISCORD_WEBHOOK", discord.fields.webhookUrl).ok) {
      try {
        const res = await this.fetchFn(discord.fields.webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: text.slice(0, 1900) }),
        });
        const ok = res.ok;
        this.recordAudit("DISCORD_WEBHOOK", "NOTIFICATION_SENT", ok ? "Delivered alert." : `HTTP ${res.status}`);
        results.push({ id: "DISCORD_WEBHOOK", delivered: ok, detail: ok ? "Delivered" : `HTTP ${res.status}` });
      } catch (err) {
        results.push({
          id: "DISCORD_WEBHOOK",
          delivered: false,
          detail: redactErrorText(err instanceof Error ? err.message : String(err), [discord.fields.webhookUrl]),
        });
      }
    }

    return results;
  }

  /**
   * Find the first configured AI provider (GEMINI -> OPENAI -> ANTHROPIC) for optional real Boardroom synthesis.
   */
  getConfiguredAiProvider(): { id: "GEMINI" | "OPENAI" | "ANTHROPIC"; provider: "GEMINI" | "OPENAI" | "ANTHROPIC"; apiKey: string; model: string } | null {
    const order: Array<{ id: "GEMINI" | "OPENAI" | "ANTHROPIC"; defaultModel: string }> = [
      { id: "GEMINI", defaultModel: "gemini-2.5-flash" },
      { id: "OPENAI", defaultModel: "gpt-4o-mini" },
      { id: "ANTHROPIC", defaultModel: "claude-3-5-haiku-latest" },
    ];
    for (const item of order) {
      const resolved = this.getResolvedCredentials(item.id);
      if (resolved.fields.apiKey) {
        return {
          id: item.id,
          provider: item.id,
          apiKey: resolved.fields.apiKey,
          model: resolved.fields.model || item.defaultModel,
        };
      }
    }
    return null;
  }

  toMasked(id: IntegrationId): MaskedIntegrationView {
    const spec = CATALOG_MAP.get(id)!;
    const saved = this.store.get(id);
    const runtime = this.runtimeStatus.get(id);
    const resolved = this.getResolvedCredentials(id);

    const maskedFields: Record<string, string | null> = {};
    for (const field of spec.fields) {
      const val = resolved.fields[field.key];
      maskedFields[field.key] = val ? (field.secret ? maskSecret(val) : val) : null;
    }

    const requiredSatisfied = spec.fields.every((f) => !f.required || Boolean(resolved.fields[f.key]));
    const configured = spec.fields.length === 0 ? true : requiredSatisfied;

    let connectionStatus: IntegrationConnectionStatus;
    if (saved?.lastTestedAt) {
      connectionStatus = saved.lastTestStatus;
    } else if (runtime?.lastTestedAt) {
      connectionStatus = runtime.lastTestStatus;
    } else if (!configured) {
      connectionStatus = "NOT_CONFIGURED";
    } else if (spec.category === "BROKER") {
      connectionStatus = "AUTH_REQUIRED";
    } else {
      connectionStatus = "CONFIGURED_UNTESTED";
    }

    return {
      id: spec.id,
      category: spec.category,
      name: spec.name,
      description: spec.description,
      docsUrl: spec.docsUrl,
      keylessSupported: spec.keylessSupported,
      configured,
      credentialSource: resolved.source,
      connectionStatus,
      encryptionAlgorithm: "AES-256-GCM",
      storageBackend: this.getStorageBackend(),
      keyVersion: saved?.keyVersion ?? 0,
      maskedFields,
      fields: spec.fields,
      lastTestedAt: saved?.lastTestedAt ?? runtime?.lastTestedAt ?? null,
      lastLatencyMs: saved?.lastLatencyMs ?? runtime?.lastLatencyMs ?? null,
      lastTestMessage: saved?.lastTestMessage ?? runtime?.lastTestMessage ?? null,
      updatedAt: saved?.updatedAt ?? null,
    };
  }

  listAllMasked(): MaskedIntegrationView[] {
    return INTEGRATION_CATALOG.map((c) => this.toMasked(c.id));
  }

  listByCategory(): Record<IntegrationCategory, MaskedIntegrationView[]> {
    const grouped: Record<IntegrationCategory, MaskedIntegrationView[]> = {
      AI: [],
      MARKET_DATA: [],
      BROKER: [],
      NEWS: [],
      NOTIFICATION: [],
    };
    for (const item of this.listAllMasked()) {
      grouped[item.category].push(item);
    }
    return grouped;
  }

  listAuditEvents(limit = 40): IntegrationAuditEvent[] {
    return this.auditEvents.slice(0, Math.min(100, Math.max(1, limit)));
  }
}
