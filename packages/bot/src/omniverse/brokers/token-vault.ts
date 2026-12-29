import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getOmniverseStatePath } from "../persistence.js";
import type { BrokerId, BrokerTokenRecord } from "./types.js";

/**
 * Encrypted server-side vault for broker access tokens.
 * - Uses AES-256-GCM authenticated encryption with per-record random 12-byte IV.
 * - Key derived via scrypt from BROKER_VAULT_SECRET (32+ chars recommended).
 * - If BROKER_VAULT_SECRET is not set, uses an ephemeral CSPRNG key in memory ONLY
 *   (tokens are NEVER written unencrypted to disk and do not survive restart).
 * - Never logs, prints, or returns raw tokens to frontend JavaScript.
 */
interface EncryptedPayload {
  version: 1;
  ivHex: string;
  tagHex: string;
  ciphertextHex: string;
}

export class BrokerTokenVault {
  private readonly key: Buffer;
  private readonly persistent: boolean;
  private readonly vaultPath: string;
  private memoryStore = new Map<BrokerId, BrokerTokenRecord>();

  constructor(options?: { secret?: string; vaultPath?: string }) {
    const secret = (options?.secret ?? process.env.BROKER_VAULT_SECRET ?? "").trim();
    this.vaultPath =
      options?.vaultPath ?? path.join(path.dirname(getOmniverseStatePath()), "broker-token-vault.enc.json");

    if (secret.length >= 16) {
      const salt = crypto.createHash("sha256").update("omniverse-broker-vault-v1").digest();
      this.key = crypto.scryptSync(secret, salt, 32, { N: 16384, r: 8, p: 1 });
      this.persistent = true;
      this.loadFromDisk();
    } else {
      // Ephemeral memory-only key — refuse to write encrypted blobs without an operator secret
      this.key = crypto.randomBytes(32);
      this.persistent = false;
    }
  }

  isPersistent(): boolean {
    return this.persistent;
  }

  private encrypt(data: string): EncryptedPayload {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", this.key, iv);
    const encrypted = Buffer.concat([cipher.update(data, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return {
      version: 1,
      ivHex: iv.toString("hex"),
      tagHex: tag.toString("hex"),
      ciphertextHex: encrypted.toString("hex"),
    };
  }

  private decrypt(payload: EncryptedPayload): string {
    if (payload.version !== 1 || !payload.ivHex || !payload.tagHex || !payload.ciphertextHex) {
      throw new Error("Invalid encrypted vault payload");
    }
    const decipher = crypto.createDecipheriv("aes-256-gcm", this.key, Buffer.from(payload.ivHex, "hex"));
    decipher.setAuthTag(Buffer.from(payload.tagHex, "hex"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(payload.ciphertextHex, "hex")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  }

  private loadFromDisk(): void {
    if (!this.persistent || !fs.existsSync(this.vaultPath)) return;
    try {
      const raw = JSON.parse(fs.readFileSync(this.vaultPath, "utf8")) as EncryptedPayload;
      const plaintext = this.decrypt(raw);
      const parsed = JSON.parse(plaintext) as Record<string, BrokerTokenRecord>;
      for (const [id, rec] of Object.entries(parsed)) {
        if (rec && typeof rec.accessToken === "string" && rec.accessToken.length > 0) {
          this.memoryStore.set(id as BrokerId, rec);
        }
      }
    } catch {
      // Fail closed on decryption/integrity errors — never reuse corrupt token blobs
      this.memoryStore.clear();
    }
  }

  private saveToDisk(): void {
    if (!this.persistent) return;
    const obj: Record<string, BrokerTokenRecord> = {};
    for (const [id, rec] of this.memoryStore.entries()) {
      obj[id] = rec;
    }
    const dir = path.dirname(this.vaultPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    }
    const payload = JSON.stringify(this.encrypt(JSON.stringify(obj)));
    const tmpPath = `${this.vaultPath}.${process.pid}.${crypto.randomUUID().slice(0, 8)}.tmp`;
    try {
      fs.writeFileSync(tmpPath, payload, { encoding: "utf8", mode: 0o600 });
      fs.renameSync(tmpPath, this.vaultPath);
      try {
        fs.chmodSync(this.vaultPath, 0o600);
      } catch {
        // Ignore chmod restrictions on read-only FS
      }
    } finally {
      if (fs.existsSync(tmpPath)) {
        try {
          fs.rmSync(tmpPath, { force: true });
        } catch {
          // Best-effort cleanup
        }
      }
    }
  }

  set(record: BrokerTokenRecord): void {
    this.memoryStore.set(record.brokerId, { ...record });
    this.saveToDisk();
  }

  get(brokerId: BrokerId): BrokerTokenRecord | null {
    const rec = this.memoryStore.get(brokerId);
    if (!rec) return null;
    if (rec.expiresAt !== null && Date.now() >= rec.expiresAt) {
      return null;
    }
    return { ...rec };
  }

  getRawIncludingExpired(brokerId: BrokerId): BrokerTokenRecord | null {
    const rec = this.memoryStore.get(brokerId);
    return rec ? { ...rec } : null;
  }

  delete(brokerId: BrokerId): boolean {
    const existed = this.memoryStore.delete(brokerId);
    this.saveToDisk();
    return existed;
  }
}
