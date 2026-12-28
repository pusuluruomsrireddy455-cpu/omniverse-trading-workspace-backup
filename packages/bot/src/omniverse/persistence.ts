import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { PersistedOmniverseState } from "./types.js";

function resolveDefaultRootDir(): string {
  const cwd = process.cwd();
  if (path.basename(cwd) === "app" && fs.existsSync(path.resolve(cwd, "..", "package.json"))) {
    return path.resolve(cwd, "..");
  }
  return cwd;
}

const DEFAULT_STATE_DIR = path.resolve(resolveDefaultRootDir(), "opentrader_data");
const DEFAULT_STATE_FILE = path.join(DEFAULT_STATE_DIR, "omniverse-state.json");

export interface PersistenceStatus {
  lastLoadError: string | null;
  lastSaveError: string | null;
  lastSaveAt: number | null;
  corruptBackupPath: string | null;
}

const status: PersistenceStatus = {
  lastLoadError: null,
  lastSaveError: null,
  lastSaveAt: null,
  corruptBackupPath: null,
};

export function getPersistenceStatus(): PersistenceStatus {
  return { ...status };
}

export function getOmniverseStatePath(): string {
  const custom = process.env.OMNIVERSE_STATE_PATH;
  if (custom && custom.trim()) {
    return path.resolve(custom.trim());
  }
  return DEFAULT_STATE_FILE;
}

function backupCorruptFile(filePath: string): string | null {
  try {
    const backupPath = `${filePath}.corrupt.${Date.now()}`;
    fs.copyFileSync(filePath, backupPath);
    try {
      fs.chmodSync(backupPath, 0o600);
    } catch {
      // Ignore chmod issues on restricted filesystems
    }
    return backupPath;
  } catch {
    return null;
  }
}

export function loadOmniverseState(): Partial<PersistedOmniverseState> | null {
  const filePath = getOmniverseStatePath();
  status.lastLoadError = null;
  status.corruptBackupPath = null;
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      status.lastLoadError = "Persisted state root is not a JSON object.";
      status.corruptBackupPath = backupCorruptFile(filePath);
      return null;
    }
    const obj = parsed as Record<string, unknown>;
    if (obj.version !== 1) {
      status.lastLoadError = `Unsupported persisted state version: ${String(obj.version)}`;
      status.corruptBackupPath = backupCorruptFile(filePath);
      return null;
    }
    return obj as Partial<PersistedOmniverseState>;
  } catch (err) {
    status.lastLoadError = err instanceof Error ? err.message.slice(0, 200) : String(err).slice(0, 200);
    if (fs.existsSync(filePath)) {
      status.corruptBackupPath = backupCorruptFile(filePath);
    }
    return null;
  }
}

export function saveOmniverseState(state: PersistedOmniverseState): boolean {
  const filePath = getOmniverseStatePath();
  const uniqueSuffix = `${process.pid}.${crypto.randomUUID().slice(0, 8)}`;
  const tmpPath = `${filePath}.${uniqueSuffix}.tmp`;
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    }
    const serialized = JSON.stringify(state, null, 2);
    fs.writeFileSync(tmpPath, serialized, { encoding: "utf8", mode: 0o600 });
    fs.renameSync(tmpPath, filePath);
    try {
      fs.chmodSync(filePath, 0o600);
    } catch {
      // Ignore chmod issues on restricted filesystems
    }
    status.lastSaveError = null;
    status.lastSaveAt = Date.now();
    return true;
  } catch (err) {
    status.lastSaveError = err instanceof Error ? err.message.slice(0, 200) : String(err).slice(0, 200);
    try {
      if (fs.existsSync(tmpPath)) fs.rmSync(tmpPath, { force: true });
    } catch {
      // Best-effort temp cleanup
    }
    return false;
  }
}
