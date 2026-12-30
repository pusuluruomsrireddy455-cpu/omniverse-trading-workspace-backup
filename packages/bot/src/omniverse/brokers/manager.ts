import crypto from "node:crypto";
import type { Instrument, VerifiedQuote } from "../types.js";
import { DhanAdapter } from "./adapters/dhan.js";
import { UpstoxAdapter } from "./adapters/upstox.js";
import { ZerodhaKiteAdapter } from "./adapters/zerodha-kite.js";
import { BrokerTokenVault } from "./token-vault.js";
import type {
  BrokerAdapter,
  BrokerConnectionState,
  BrokerConnectionStatus,
  BrokerDiagnosticEvent,
  BrokerId,
  BrokerMetadata,
  MarketDataPermissionState,
} from "./types.js";

const MAX_DIAGNOSTICS = 25;
const STATE_TTL_MS = 10 * 60 * 1000;

interface RuntimeBrokerState {
  permission: MarketDataPermissionState;
  lastSuccessfulSync: number | null;
  lastError: string | null;
  diagnostics: BrokerDiagnosticEvent[];
}

export class BrokerConnectionManager {
  private readonly adapters = new Map<BrokerId, BrokerAdapter>();
  private readonly vault: BrokerTokenVault;
  private readonly envGetter: () => NodeJS.ProcessEnv;
  private readonly states = new Map<BrokerId, RuntimeBrokerState>();
  private readonly pendingOAuthStates = new Map<string, { brokerId: BrokerId; expiresAt: number }>();

  constructor(options?: {
    env?: NodeJS.ProcessEnv;
    envGetter?: () => NodeJS.ProcessEnv;
    vault?: BrokerTokenVault;
    adapters?: BrokerAdapter[];
  }) {
    const fallbackEnv = options?.env ?? process.env;
    this.envGetter = options?.envGetter ?? (() => fallbackEnv);
    this.vault = options?.vault ?? new BrokerTokenVault();
    const list = options?.adapters ?? [new ZerodhaKiteAdapter(), new UpstoxAdapter(), new DhanAdapter()];
    for (const adapter of list) {
      this.adapters.set(adapter.id, adapter);
      this.states.set(adapter.id, {
        permission: "UNKNOWN",
        lastSuccessfulSync: null,
        lastError: null,
        diagnostics: [],
      });
    }
  }

  getRuntimeEnv(): NodeJS.ProcessEnv {
    return this.envGetter();
  }

  getActiveToken(brokerId: BrokerId) {
    return this.vault.get(brokerId);
  }

  private pushDiag(brokerId: BrokerId, level: BrokerDiagnosticEvent["level"], code: string, message: string) {
    const st = this.states.get(brokerId);
    if (!st) return;
    st.diagnostics.unshift({ timestamp: Date.now(), level, code, message: message.slice(0, 240) });
    if (st.diagnostics.length > MAX_DIAGNOSTICS) st.diagnostics.length = MAX_DIAGNOSTICS;
  }

  listSupportedMetadata(): BrokerMetadata[] {
    return Array.from(this.adapters.values()).map((a) => a.metadata);
  }

  getVaultInfo() {
    return {
      encryptedAlgorithm: "AES-256-GCM (scrypt KDF)",
      persistentEncryptedStorage: this.vault.isPersistent(),
      note: this.vault.isPersistent()
        ? "Encrypted vault persisted on server disk with 0o600 permissions."
        : "BROKER_VAULT_SECRET not set (16+ chars required); tokens held encrypted in memory only and cleared on restart.",
    };
  }

  getStatus(brokerId: BrokerId): BrokerConnectionStatus | null {
    const adapter = this.adapters.get(brokerId);
    if (!adapter) return null;
    const st = this.states.get(brokerId)!;
    const cfg = adapter.isConfigured(this.envGetter());
    const activeToken = this.vault.get(brokerId);
    const anyToken = this.vault.getRawIncludingExpired(brokerId);

    let connectionState: BrokerConnectionState = "NOT_CONFIGURED";
    let authStatus: BrokerConnectionStatus["authStatus"] = "NOT_CONFIGURED";

    if (!cfg.configured) {
      connectionState = "NOT_CONFIGURED";
      authStatus = "NOT_CONFIGURED";
    } else if (activeToken) {
      connectionState = st.lastError && st.permission === "DENIED" ? "ERROR" : "CONNECTED";
      authStatus = "AUTHENTICATED";
    } else if (anyToken && anyToken.expiresAt !== null && Date.now() >= anyToken.expiresAt) {
      connectionState = "TOKEN_EXPIRED";
      authStatus = "EXPIRED";
    } else {
      connectionState = "AUTH_REQUIRED";
      authStatus = "UNAUTHENTICATED";
    }

    return {
      id: adapter.id,
      name: adapter.metadata.name,
      connectionState,
      credentialsConfigured: cfg.configured,
      missingEnvVars: cfg.missingEnvVars,
      authStatus,
      marketDataPermission: activeToken ? st.permission : "UNKNOWN",
      lastSuccessfulSync: st.lastSuccessfulSync,
      tokenExpiresAt: activeToken?.expiresAt ?? null,
      accountLabel: activeToken?.accountLabel ?? null,
      lastError: st.lastError,
      diagnostics: st.diagnostics.slice(0, 10),
      metadata: adapter.metadata,
    };
  }

  listStatuses(): BrokerConnectionStatus[] {
    return Array.from(this.adapters.keys())
      .map((id) => this.getStatus(id))
      .filter((s): s is BrokerConnectionStatus => Boolean(s));
  }

  initiateOAuth(brokerId: BrokerId): { ok: boolean; authorizationUrl?: string; state?: string; code?: string; error?: string } {
    const adapter = this.adapters.get(brokerId);
    if (!adapter) return { ok: false, code: "UNKNOWN_BROKER", error: `Unsupported broker: ${brokerId}` };

    // Prune expired OAuth state nonces
    const now = Date.now();
    for (const [k, v] of this.pendingOAuthStates.entries()) {
      if (now >= v.expiresAt) this.pendingOAuthStates.delete(k);
    }

    const state = crypto.randomBytes(24).toString("hex");
    const res = adapter.buildAuthorizationUrl(this.envGetter(), state);
    if (!res.ok || !res.url) {
      this.pushDiag(brokerId, "WARN", "OAUTH_INIT_BLOCKED", res.error || "Missing credentials.");
      return { ok: false, code: "BROKER_NOT_CONFIGURED", error: res.error };
    }

    this.pendingOAuthStates.set(state, { brokerId, expiresAt: now + STATE_TTL_MS });
    this.pushDiag(brokerId, "INFO", "OAUTH_INITIATED", "Generated official broker authorization redirect URL.");
    return { ok: true, authorizationUrl: res.url, state };
  }

  async completeOAuthCallback(params: {
    brokerId: BrokerId;
    state: string;
    code?: string;
    requestToken?: string;
  }): Promise<{ ok: boolean; status?: BrokerConnectionStatus | null; code?: string; error?: string }> {
    const adapter = this.adapters.get(params.brokerId);
    if (!adapter) return { ok: false, code: "UNKNOWN_BROKER", error: `Unsupported broker: ${params.brokerId}` };

    const pending = this.pendingOAuthStates.get(params.state);
    if (!pending || pending.brokerId !== params.brokerId || Date.now() >= pending.expiresAt) {
      this.pushDiag(params.brokerId, "WARN", "OAUTH_STATE_INVALID", "Rejected OAuth callback with missing/expired CSRF state.");
      return { ok: false, code: "INVALID_OAUTH_STATE", error: "OAuth state token is invalid or expired. Restart Connect Broker." };
    }
    this.pendingOAuthStates.delete(params.state);

    try {
      const result = await adapter.exchangeAuthorizationCode(this.envGetter(), {
        code: params.code,
        requestToken: params.requestToken,
      });
      const st = this.states.get(params.brokerId)!;
      if (!result.ok || !result.token) {
        st.lastError = result.error || "Authorization code exchange failed.";
        this.pushDiag(params.brokerId, "ERROR", "OAUTH_EXCHANGE_FAILED", st.lastError);
        return { ok: false, code: "OAUTH_EXCHANGE_FAILED", error: st.lastError };
      }

      this.vault.set(result.token);
      st.permission = result.marketDataPermission ?? "UNKNOWN";
      st.lastError = null;
      st.lastSuccessfulSync = Date.now();
      this.pushDiag(
        params.brokerId,
        "INFO",
        "BROKER_CONNECTED",
        `Authenticated read-only session stored encrypted (marketDataPermission=${st.permission}).`,
      );
      return { ok: true, status: this.getStatus(params.brokerId) };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const st = this.states.get(params.brokerId)!;
      st.lastError = msg.slice(0, 200);
      this.pushDiag(params.brokerId, "ERROR", "OAUTH_EXCEPTION", st.lastError);
      return { ok: false, code: "OAUTH_EXCEPTION", error: st.lastError };
    }
  }

  disconnect(brokerId: BrokerId): { ok: boolean; status?: BrokerConnectionStatus | null; message?: string; error?: string } {
    if (!this.adapters.has(brokerId)) return { ok: false, error: `Unsupported broker: ${brokerId}` };
    const removed = this.vault.delete(brokerId);
    const st = this.states.get(brokerId)!;
    st.permission = "UNKNOWN";
    st.lastError = null;
    this.pushDiag(
      brokerId,
      "INFO",
      "BROKER_DISCONNECTED",
      removed ? "Removed encrypted session token from server vault." : "No active session token to remove.",
    );
    return {
      ok: true,
      message: removed ? "Broker disconnected and encrypted token deleted." : "Broker was not connected.",
      status: this.getStatus(brokerId),
    };
  }

  async revoke(brokerId: BrokerId): Promise<{ ok: boolean; status?: BrokerConnectionStatus | null; message?: string; error?: string }> {
    const adapter = this.adapters.get(brokerId);
    if (!adapter) return { ok: false, error: `Unsupported broker: ${brokerId}` };
    const existing = this.vault.getRawIncludingExpired(brokerId);
    let message = "No active token present; local state cleared.";
    if (existing && adapter.revokeToken) {
      const res = await adapter.revokeToken(this.envGetter(), existing);
      message = res.message;
    }
    this.vault.delete(brokerId);
    const st = this.states.get(brokerId)!;
    st.permission = "UNKNOWN";
    st.lastError = null;
    this.pushDiag(brokerId, "INFO", "BROKER_REVOKED", message);
    return { ok: true, message, status: this.getStatus(brokerId) };
  }

  /**
   * Attempts to fetch a verified quote from any CONNECTED broker that supports the instrument.
   * Returns null if no broker is connected or permitted (never fabricates quotes).
   */
  async tryFetchIndianQuote(instrument: Instrument): Promise<VerifiedQuote | null> {
    if (instrument.marketClass !== "NSE_BSE") return null;
    for (const [brokerId, adapter] of this.adapters.entries()) {
      const token = this.vault.get(brokerId);
      if (!token) continue;
      const st = this.states.get(brokerId)!;
      if (st.permission === "DENIED" || st.permission === "NOT_SUBSCRIBED") continue;
      try {
        const quote = await adapter.fetchQuote(this.envGetter(), token, instrument);
        st.permission = "GRANTED";
        st.lastSuccessfulSync = Date.now();
        st.lastError = null;
        return quote;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        st.lastError = msg.slice(0, 200);
        this.pushDiag(brokerId, "WARN", "QUOTE_FETCH_FAILED", `${instrument.symbol}: ${st.lastError}`);
      }
    }
    return null;
  }

  getConnectedBrokerCount(): number {
    let count = 0;
    for (const id of this.adapters.keys()) {
      if (this.vault.get(id)) count += 1;
    }
    return count;
  }
}
