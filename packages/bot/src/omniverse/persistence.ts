import fs from "node:fs";
import path from "node:path";
import type { PersistedOmniverseState } from "./types.js";

const DEFAULT_STATE_DIR = path.resolve(process.cwd(), "opentrader_data");
const DEFAULT_STATE_FILE = path.join(DEFAULT_STATE_DIR, "omniverse-state.json");

export function getOmniverseStatePath(): string {
  const custom = process.env.OMNIVERSE_STATE_PATH;
  if (custom && custom.trim()) {
    return path.resolve(custom.trim());
  }
  return DEFAULT_STATE_FILE;
}

export function loadOmniverseState(): Partial<PersistedOmniverseState> | null {
  try {
    const filePath = getOmniverseStatePath();
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || parsed.version !== 1) {
      return null;
    }
    return parsed as Partial<PersistedOmniverseState>;
  } catch {
    return null;
  }
}

export function saveOmniverseState(state: PersistedOmniverseState): boolean {
  try {
    const filePath = getOmniverseStatePath();
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    }
    const tmpPath = `${filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), { encoding: "utf8", mode: 0o600 });
    fs.renameSync(tmpPath, filePath);
    try {
      fs.chmodSync(filePath, 0o600);
    } catch {
      // Ignore chmod issues on restricted filesystems
    }
    return true;
  } catch {
    return false;
  }
}
