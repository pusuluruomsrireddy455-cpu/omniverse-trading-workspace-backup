import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { PersistedOmniverseState } from "../types.js";
import { getOmniverseBackupDir } from "./config.js";

const BACKUP_ID_PATTERN = /^[a-zA-Z0-9._-]{4,80}$/;
const BACKUP_FORMAT_VERSION = 1;
const SUPPORTED_STATE_SCHEMA_VERSION = 1;

export interface BackupMetadata {
  backupId: string;
  filename: string;
  createdAt: number;
  isoTime: string;
  backupFormatVersion: number;
  stateSchemaVersion: number;
  sha256: string;
  sizeBytes: number;
  sourceLabel: string;
  paperTradingOnly: true;
}

interface BackupEnvelope {
  metadata: BackupMetadata;
  state: PersistedOmniverseState;
}

export interface BackupValidationResult {
  valid: boolean;
  backupId: string;
  reason: string;
  metadata?: BackupMetadata;
  computedSha256?: string;
}

export interface RestoreResult {
  ok: boolean;
  backupId: string;
  preRestoreSafetyBackupId?: string;
  restoredMetadata?: BackupMetadata;
  error?: string;
}

function sha256Hex(content: string): string {
  return crypto.createHash("sha256").update(content, "utf8").digest("hex");
}

function ensureBackupDir(backupDir: string) {
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 });
  }
}

function resolveBackupFile(backupDir: string, backupId: string): string | null {
  if (!BACKUP_ID_PATTERN.test(backupId)) return null;
  const base = path.resolve(backupDir);
  const filename = backupId.endsWith(".json") ? backupId : `${backupId}.json`;
  const resolved = path.resolve(base, filename);
  if (!resolved.startsWith(base + path.sep)) return null;
  if (fs.existsSync(resolved)) {
    try {
      const lstat = fs.lstatSync(resolved);
      if (lstat.isSymbolicLink() || !lstat.isFile()) return null;
      const realBase = fs.realpathSync(base);
      const realTarget = fs.realpathSync(resolved);
      if (!realTarget.startsWith(realBase + path.sep)) return null;
    } catch {
      return null;
    }
  }
  return resolved;
}

function isValidPersistedStateShape(state: unknown): state is PersistedOmniverseState {
  if (!state || typeof state !== "object" || Array.isArray(state)) return false;
  const obj = state as Record<string, unknown>;
  if (obj.version !== SUPPORTED_STATE_SCHEMA_VERSION) return false;
  if (!obj.paper || typeof obj.paper !== "object" || Array.isArray(obj.paper)) return false;
  if (!obj.risk || typeof obj.risk !== "object" || Array.isArray(obj.risk)) return false;
  const paper = obj.paper as Record<string, unknown>;
  if (!Number.isFinite(paper.initialCashUsd) || Number(paper.initialCashUsd) <= 0) return false;
  if (!Number.isFinite(paper.cashUsd) || Number(paper.cashUsd) < 0) return false;
  if (!Array.isArray(paper.orders) || !Array.isArray(paper.trades)) return false;
  return true;
}

/**
 * Creates a timestamped, SHA-256-checksummed backup without ever silently overwriting an existing file.
 */
export function createStateBackup(
  state: PersistedOmniverseState,
  options?: { backupDir?: string; sourceLabel?: string; backupId?: string },
): { ok: true; metadata: BackupMetadata } | { ok: false; error: string } {
  const backupDir = path.resolve(options?.backupDir ?? getOmniverseBackupDir());
  try {
    ensureBackupDir(backupDir);
  } catch (err) {
    return { ok: false, error: `Failed to prepare backup directory: ${err instanceof Error ? err.message : "unknown"}` };
  }

  const now = Date.now();
  const stamp = new Date(now).toISOString().replace(/[:.]/g, "-");
  const rawId = options?.backupId?.trim() || `omniverse-backup-${stamp}-${crypto.randomUUID().slice(0, 6)}`;
  if (!BACKUP_ID_PATTERN.test(rawId)) {
    return { ok: false, error: "Invalid backup identifier format." };
  }

  const targetPath = resolveBackupFile(backupDir, rawId);
  if (!targetPath) {
    return { ok: false, error: "Backup path escaped allowed backup directory." };
  }

  // Never silently overwrite an existing backup file
  if (fs.existsSync(targetPath)) {
    return { ok: false, error: `Backup '${rawId}' already exists; refusing to overwrite.` };
  }

  const stateJson = JSON.stringify(state);
  const checksum = sha256Hex(stateJson);
  const filename = path.basename(targetPath);
  const metadata: BackupMetadata = {
    backupId: rawId.replace(/\.json$/i, ""),
    filename,
    createdAt: now,
    isoTime: new Date(now).toISOString(),
    backupFormatVersion: BACKUP_FORMAT_VERSION,
    stateSchemaVersion: state.version,
    sha256: checksum,
    sizeBytes: 0,
    sourceLabel: (options?.sourceLabel ?? "manual-admin-backup").slice(0, 64),
    paperTradingOnly: true,
  };

  const envelope: BackupEnvelope = { metadata, state };
  const draftPayload = JSON.stringify(envelope, null, 2);
  metadata.sizeBytes = Buffer.byteLength(draftPayload, "utf8");
  const finalPayload = JSON.stringify(envelope, null, 2);

  const tmpPath = `${targetPath}.${process.pid}.${crypto.randomUUID().slice(0, 8)}.tmp`;
  try {
    // Exclusive write temp file, then atomically link (never overwrites existing target)
    fs.writeFileSync(tmpPath, finalPayload, { encoding: "utf8", mode: 0o600, flag: "wx" });
    fs.linkSync(tmpPath, targetPath);
    fs.rmSync(tmpPath, { force: true });
    try {
      fs.chmodSync(targetPath, 0o600);
    } catch {
      // Ignore chmod issues on restricted filesystems
    }
    return { ok: true, metadata };
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.rmSync(tmpPath, { force: true });
    } catch {
      // Best-effort cleanup
    }
    return { ok: false, error: `Failed to write backup: ${err instanceof Error ? err.message : "unknown"}` };
  }
}

/**
 * Lists backup metadata only (never exposes raw backup file contents).
 */
export function listStateBackups(options?: { backupDir?: string; advisoryRetentionCount?: number }) {
  const backupDir = path.resolve(options?.backupDir ?? getOmniverseBackupDir());
  const advisoryLimit = options?.advisoryRetentionCount ?? 20;
  if (!fs.existsSync(backupDir)) {
    return {
      backups: [] as BackupMetadata[],
      corruptFilesCount: 0,
      retentionPolicy: {
        advisoryMaxCount: advisoryLimit,
        currentCount: 0,
        withinPolicy: true,
        autoDeleteEnabled: false,
      },
    };
  }

  const backups: BackupMetadata[] = [];
  let corruptFilesCount = 0;

  for (const name of fs.readdirSync(backupDir)) {
    if (!name.endsWith(".json") || name.includes(".tmp")) continue;
    const resolved = path.resolve(backupDir, name);
    if (!resolved.startsWith(backupDir + path.sep)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(resolved, "utf8")) as Partial<BackupEnvelope>;
      if (parsed && parsed.metadata && typeof parsed.metadata.backupId === "string" && typeof parsed.metadata.sha256 === "string") {
        backups.push(parsed.metadata);
      } else {
        corruptFilesCount += 1;
      }
    } catch {
      corruptFilesCount += 1;
    }
  }

  backups.sort((a, b) => b.createdAt - a.createdAt);
  return {
    backups,
    corruptFilesCount,
    retentionPolicy: {
      advisoryMaxCount: advisoryLimit,
      currentCount: backups.length,
      withinPolicy: backups.length <= advisoryLimit,
      autoDeleteEnabled: false,
    },
  };
}

/**
 * Verifies backup confinement, JSON envelope, schema compatibility, and SHA-256 integrity.
 */
export function validateStateBackup(
  backupId: string,
  options?: { backupDir?: string },
): { validation: BackupValidationResult; state?: PersistedOmniverseState } {
  const backupDir = path.resolve(options?.backupDir ?? getOmniverseBackupDir());
  const targetPath = resolveBackupFile(backupDir, backupId);
  if (!targetPath) {
    return {
      validation: { valid: false, backupId, reason: "Invalid backup identifier or path." },
    };
  }
  if (!fs.existsSync(targetPath)) {
    return {
      validation: { valid: false, backupId, reason: "Backup file not found." },
    };
  }

  try {
    const raw = fs.readFileSync(targetPath, "utf8");
    const parsed = JSON.parse(raw) as Partial<BackupEnvelope>;
    if (!parsed || typeof parsed !== "object" || !parsed.metadata || !parsed.state) {
      return {
        validation: { valid: false, backupId, reason: "Malformed backup envelope." },
      };
    }
    const { metadata, state } = parsed;
    if (metadata.backupFormatVersion !== BACKUP_FORMAT_VERSION) {
      return {
        validation: {
          valid: false,
          backupId,
          reason: `Unsupported backup format version: ${String(metadata.backupFormatVersion)}.`,
          metadata,
        },
      };
    }
    if (!isValidPersistedStateShape(state)) {
      return {
        validation: {
          valid: false,
          backupId,
          reason: "Backup state payload failed schema compatibility check.",
          metadata,
        },
      };
    }
    const computed = sha256Hex(JSON.stringify(state));
    if (computed !== metadata.sha256) {
      return {
        validation: {
          valid: false,
          backupId,
          reason: "SHA-256 checksum mismatch; backup file may be corrupted or tampered.",
          metadata,
          computedSha256: computed,
        },
      };
    }

    return {
      validation: {
        valid: true,
        backupId: metadata.backupId,
        reason: "Backup envelope, schema version, and SHA-256 checksum verified.",
        metadata,
        computedSha256: computed,
      },
      state,
    };
  } catch (err) {
    return {
      validation: {
        valid: false,
        backupId,
        reason: `Failed to parse backup file: ${err instanceof Error ? err.message.slice(0, 120) : "unknown"}`,
      },
    };
  }
}

/**
 * Performs a validated restore: refuses invalid/corrupted backups, writes a pre-restore safety snapshot first,
 * and invokes the caller-provided atomic apply handler.
 */
export function restoreStateBackup(
  backupId: string,
  currentState: PersistedOmniverseState,
  applyRestoredState: (state: PersistedOmniverseState) => boolean,
  options?: { backupDir?: string },
): RestoreResult {
  const { validation, state } = validateStateBackup(backupId, options);
  if (!validation.valid || !state) {
    return {
      ok: false,
      backupId,
      error: validation.reason,
    };
  }

  const safety = createStateBackup(currentState, {
    backupDir: options?.backupDir,
    sourceLabel: "pre-restore-safety-snapshot",
  });
  if (!safety.ok) {
    return {
      ok: false,
      backupId,
      error: `Refusing restore because pre-restore safety snapshot failed: ${safety.error}`,
    };
  }

  const applied = applyRestoredState(state);
  if (!applied) {
    return {
      ok: false,
      backupId,
      preRestoreSafetyBackupId: safety.metadata.backupId,
      error: "Failed to persist restored state; pre-restore safety snapshot was preserved.",
    };
  }

  return {
    ok: true,
    backupId: validation.backupId,
    preRestoreSafetyBackupId: safety.metadata.backupId,
    restoredMetadata: validation.metadata,
  };
}
