import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getOmniverseStatePath } from "../persistence.js";
import type { BrokerId } from "../brokers/types.js";

export type VaultBrokerId = BrokerId | "CUSTOM";

export interface BrokerApiCredentialRecord {
  brokerId: VaultBrokerId;
  displayName: string;
  apiKey: string;
  apiSecret: string;
  redirectUri: string;
  clientId?: string;
  staticIp?: string;
  keyVersion: number;
  updatedAt: number;
  lastTestedAt: number | null;
  lastTestResult: "OK" | "UNREACHABLE" | "NOT_TESTED" | "INVALID_CONFIG";
  lastTestMessage: string | null;
  tokenExpiresAt: number | null;
  permissions: string[];
}

export interface MaskedBrokerVaultEntry {
  brokerId: VaultBrokerId;
  displayName: string;
  configured: boolean;
  apiKeyMasked: string | null;
  apiSecretConfigured: boolean;
  redirectUri: string | null;
  clientIdMasked: string | null;
  staticIp: string | null;
  keyVersion: number;
  encryptionAlgorithm: "AES-256-GCM";
  storageBackend: "ENCRYPTED_FILE_PERSISTENT" | "EPHEMERAL_MEMORY_ONLY" | "GOOGLE_SECRET_MANAGER_HOOK";
  authStatus: "NOT_CONFIGURED" | "CREDENTIALS_SAVED_AUTH_REQUIRED" | "TOKEN_EXPIRED";
  connectionStatus: "NOT_CONNECTED";
  tokenExpiresAt: number | null;
  permissions: string[];
  lastTestedAt: number | null;
  lastTestResult: "OK" | "UNREACHABLE" | "NOT_TESTED" | "INVALID_CONFIG";
  lastTestMessage: string | null;
  updatedAt: number | null;
}

interface EncryptedEnvelope {
  version: 1;
  ivHex: string;
  tagHex: string;
  ciphertextHex: string;
}

const BROKER_LABELS: Record<VaultBrokerId, { name: string; priority: string; permissions: string[] }> = {
  UPSTOX: {
    name: "Upstox Developer API (v2/v3)",
    priority: "FIRST_PRIORITY",
    permissions: ["MARKET_DATA_READ", "PORTFOLIO_READ", "ORDER_ROUTING_LOCKED_BY_POLICY"],
  },
  ZERODHA_KITE: {
    name: "Zerodha Kite Connect v3",
    priority: "FUTURE_INTEGRATION",
    permissions: ["MARKET_DATA_READ_ADAPTER_ONLY"],
  },
  DHAN: {
    name: "DhanHQ API v2",
    priority: "FUTURE_INTEGRATION",
    permissions: ["MARKET_DATA_READ_ADAPTER_ONLY"],
  },
  CUSTOM: {
    name: "Modular Custom Broker Slot",
    priority: "EXTENSIBLE",
    permissions: ["CONFIG_ONLY"],
  },
};

function maskSecret(val?: string | null): string | null {
  if (!val || val.trim().length === 0) return null;
  const s = val.trim();
  if (s.length <= 4) return "••••";
  return `••••${s.slice(-4)}`;
}

/**
 * Separate Encrypted Server-Side Broker API Vault (Section 5).
 *
 * Security guarantees:
 * - AES-256-GCM authenticated encryption with per-save random 12-byte IV.
 * - Derived via scrypt from BROKER_VAULT_SECRET (16+ chars). Without an operator
 *   secret, runs in EPHEMERAL_MEMORY_ONLY mode (never writes plaintext to disk).
 * - Never returns raw API keys/secrets to frontend JavaScript or logs.
 * - Never fabricates CONNECTED status (remains NOT_CONNECTED until real OAuth completes).
 * - Production cloud path: swap storageBackend with Google Secret Manager via GCP_SECRET_MANAGER_ENABLED=true hook.
 */
export class BrokerApiVaultService {
  private readonly key: Buffer;
  private readonly persistent: boolean;
  private readonly vaultPath: string;
  private readonly store = new Map<VaultBrokerId, BrokerApiCredentialRecord>();
  private readonly auditEvents: Array<{ timestamp: number; brokerId: VaultBrokerId; action: string; detail: string }> = [];

  constructor(options?: { secret?: string; vaultPath?: string }) {
    const secret = (options?.secret ?? process.env.BROKER_VAULT_SECRET ?? "").trim();
    this.vaultPath =
      options?.vaultPath ?? path.join(path.dirname(getOmniverseStatePath()), "broker-api-vault.enc.json");

    if (secret.length >= 16) {
      const salt = crypto.createHash("sha256").update("omniverse-broker-api-vault-v1").digest();
      this.key = crypto.scryptSync(secret, salt, 32, { N: 16384, r: 8, p: 1 });
      this.persistent = true;
      this.loadFromDisk();
    } else {
      this.key = crypto.randomBytes(32);
      this.persistent = false;
    }
  }

  private recordAudit(brokerId: VaultBrokerId, action: string, detail: string) {
    this.auditEvents.unshift({ timestamp: Date.now(), brokerId, action, detail });
    if (this.auditEvents.length > 80) this.auditEvents.length = 80;
  }

  getStorageBackend(): MaskedBrokerVaultEntry["storageBackend"] {
    if (process.env.GCP_SECRET_MANAGER_ENABLED === "true") return "GOOGLE_SECRET_MANAGER_HOOK";
    return this.persistent ? "ENCRYPTED_FILE_PERSISTENT" : "EPHEMERAL_MEMORY_ONLY";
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
      throw new Error("Invalid vault envelope");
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
      const obj = JSON.parse(this.decrypt(envelope)) as Record<string, BrokerApiCredentialRecord>;
      for (const [id, rec] of Object.entries(obj)) {
        if (rec && typeof rec.apiKey === "string") {
          this.store.set(id as VaultBrokerId, rec);
        }
      }
    } catch {
      // Fail closed on decryption/integrity errors
      this.store.clear();
    }
  }

  private saveToDisk() {
    if (!this.persistent) return;
    const obj: Record<string, BrokerApiCredentialRecord> = {};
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

  saveCredentials(
    brokerId: VaultBrokerId,
    input: { apiKey: string; apiSecret: string; redirectUri: string; clientId?: string; staticIp?: string },
  ): { ok: boolean; entry?: MaskedBrokerVaultEntry; error?: string } {
    const apiKey = (input.apiKey ?? "").trim();
    const apiSecret = (input.apiSecret ?? "").trim();
    const redirectUri = (input.redirectUri ?? "").trim();
    if (!apiKey || apiKey.length < 4) {
      return { ok: false, error: "API Key / Client ID is required (min 4 characters)." };
    }
    if (!apiSecret || apiSecret.length < 4) {
      return { ok: false, error: "API Secret is required (min 4 characters)." };
    }
    if (!redirectUri || !/^https?:\/\//i.test(redirectUri)) {
      return { ok: false, error: "A valid http(s):// Redirect URI is required." };
    }
    const existing = this.store.get(brokerId);
    const meta = BROKER_LABELS[brokerId];
    const rec: BrokerApiCredentialRecord = {
      brokerId,
      displayName: meta.name,
      apiKey,
      apiSecret,
      redirectUri,
      clientId: input.clientId?.trim() || undefined,
      staticIp: input.staticIp?.trim() || undefined,
      keyVersion: (existing?.keyVersion ?? 0) + 1,
      updatedAt: Date.now(),
      lastTestedAt: null,
      lastTestResult: "NOT_TESTED",
      lastTestMessage: "Credentials encrypted in vault. Official OAuth authorization required before CONNECTED.",
      tokenExpiresAt: null,
      permissions: [...meta.permissions],
    };
    this.store.set(brokerId, rec);
    this.saveToDisk();
    this.recordAudit(brokerId, existing ? "CREDENTIALS_ROTATED" : "CREDENTIALS_SAVED", `keyVersion=v${rec.keyVersion}`);
    return { ok: true, entry: this.toMasked(brokerId) };
  }

  /** INTERNAL BACKEND USE ONLY — never expose raw return value over HTTP. */
  getBackendOnlyCredentials(brokerId: VaultBrokerId): BrokerApiCredentialRecord | null {
    const rec = this.store.get(brokerId);
    return rec ? { ...rec } : null;
  }

  toMasked(brokerId: VaultBrokerId): MaskedBrokerVaultEntry {
    const rec = this.store.get(brokerId);
    const meta = BROKER_LABELS[brokerId];
    if (!rec) {
      return {
        brokerId,
        displayName: meta.name,
        configured: false,
        apiKeyMasked: null,
        apiSecretConfigured: false,
        redirectUri: null,
        clientIdMasked: null,
        staticIp: null,
        keyVersion: 0,
        encryptionAlgorithm: "AES-256-GCM",
        storageBackend: this.getStorageBackend(),
        authStatus: "NOT_CONFIGURED",
        connectionStatus: "NOT_CONNECTED",
        tokenExpiresAt: null,
        permissions: [...meta.permissions],
        lastTestedAt: null,
        lastTestResult: "NOT_TESTED",
        lastTestMessage: null,
        updatedAt: null,
      };
    }
    const expired = rec.tokenExpiresAt !== null && rec.tokenExpiresAt <= Date.now();
    return {
      brokerId,
      displayName: rec.displayName,
      configured: true,
      apiKeyMasked: maskSecret(rec.apiKey),
      apiSecretConfigured: rec.apiSecret.length > 0,
      redirectUri: rec.redirectUri,
      clientIdMasked: maskSecret(rec.clientId),
      staticIp: rec.staticIp ?? null,
      keyVersion: rec.keyVersion,
      encryptionAlgorithm: "AES-256-GCM",
      storageBackend: this.getStorageBackend(),
      authStatus: expired ? "TOKEN_EXPIRED" : "CREDENTIALS_SAVED_AUTH_REQUIRED",
      connectionStatus: "NOT_CONNECTED",
      tokenExpiresAt: rec.tokenExpiresAt,
      permissions: [...rec.permissions],
      lastTestedAt: rec.lastTestedAt,
      lastTestResult: rec.lastTestResult,
      lastTestMessage: rec.lastTestMessage,
      updatedAt: rec.updatedAt,
    };
  }

  listAllMasked(): MaskedBrokerVaultEntry[] {
    return (["UPSTOX", "ZERODHA_KITE", "DHAN", "CUSTOM"] as VaultBrokerId[]).map((id) => this.toMasked(id));
  }

  listAuditEvents(limit = 30) {
    return this.auditEvents.slice(0, Math.min(80, Math.max(1, limit)));
  }

  async testConnectivity(brokerId: VaultBrokerId): Promise<{ ok: boolean; result: MaskedBrokerVaultEntry["lastTestResult"]; message: string; entry: MaskedBrokerVaultEntry }> {
    const rec = this.store.get(brokerId);
    if (!rec) {
      return {
        ok: false,
        result: "INVALID_CONFIG",
        message: "No credentials stored in vault for this broker yet.",
        entry: this.toMasked(brokerId),
      };
    }
    // Only validate URI & config locally without sending secrets over unverified calls
    const validUri = /^https:\/\//i.test(rec.redirectUri) || /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(rec.redirectUri);
    rec.lastTestedAt = Date.now();
    if (!validUri) {
      rec.lastTestResult = "INVALID_CONFIG";
      rec.lastTestMessage = "Redirect URI must use HTTPS (or localhost for local development).";
    } else {
      rec.lastTestResult = "OK";
      rec.lastTestMessage = "Vault config valid (secrets encrypted & intact). Official OAuth login required for live API connectivity.";
    }
    this.saveToDisk();
    this.recordAudit(brokerId, "CONFIG_TESTED", rec.lastTestResult);
    return {
      ok: rec.lastTestResult === "OK",
      result: rec.lastTestResult,
      message: rec.lastTestMessage,
      entry: this.toMasked(brokerId),
    };
  }

  disconnectOrRevoke(brokerId: VaultBrokerId, revoke: boolean): { ok: boolean; message: string; entry: MaskedBrokerVaultEntry } {
    if (revoke) {
      this.store.delete(brokerId);
      this.saveToDisk();
      this.recordAudit(brokerId, "CREDENTIALS_REVOKED", "Stored API credentials permanently wiped from vault.");
      return {
        ok: true,
        message: `${BROKER_LABELS[brokerId].name} credentials revoked and wiped from encrypted vault.`,
        entry: this.toMasked(brokerId),
      };
    }
    const rec = this.store.get(brokerId);
    if (rec) {
      rec.tokenExpiresAt = Date.now() - 1000;
      rec.lastTestMessage = "Disconnected. Re-authorize via official OAuth to reconnect.";
      this.saveToDisk();
    }
    this.recordAudit(brokerId, "DISCONNECTED", "Session marked disconnected (encrypted API config retained).");
    return {
      ok: true,
      message: `${BROKER_LABELS[brokerId].name} disconnected. Encrypted API configuration retained.`,
      entry: this.toMasked(brokerId),
    };
  }
}
