import path from "node:path";
import { getOmniverseStatePath } from "../persistence.js";

export interface ValidatedOpsConfig {
  paperTradingOnly: true;
  host: string;
  port: number;
  adminAuthConfigured: boolean;
  adminAuthSource: "HASH" | "PASSWORD" | "NONE";
  allowedOriginsCount: number;
  allowedOriginsValid: boolean;
  statePath: string;
  backupDir: string;
  databaseUrlConfigured: boolean;
  logBufferMaxEntries: number;
  apiRateLimitPerMin: number;
  backupRetentionCount: number;
  warnings: string[];
}

function parseBoundedInt(raw: string | undefined, fallback: number, min: number, max: number, label: string, warnings: string[]): number {
  if (!raw || !raw.trim()) return fallback;
  const n = Number(raw.trim());
  if (!Number.isInteger(n) || n < min || n > max) {
    warnings.push(`${label} value is invalid or out of range (${min}..${max}); using safe default ${fallback}.`);
    return fallback;
  }
  return n;
}

export function getOmniverseBackupDir(env: NodeJS.ProcessEnv = process.env): string {
  const custom = env.OMNIVERSE_BACKUP_DIR?.trim();
  if (custom) {
    return path.resolve(custom);
  }
  return path.join(path.dirname(getOmniverseStatePath()), "backups");
}

/**
 * Validates runtime operational configuration without exposing or logging secret values.
 * PAPER_TRADING_ONLY is permanently locked to true regardless of environment input.
 */
export function loadAndValidateOpsConfig(env: NodeJS.ProcessEnv = process.env): ValidatedOpsConfig {
  const warnings: string[] = [];

  if (env.PAPER_TRADING_ONLY && env.PAPER_TRADING_ONLY.trim().toLowerCase() !== "true") {
    warnings.push("PAPER_TRADING_ONLY cannot be disabled; safety lock remains permanently enforced to true.");
  }

  const host = env.HOST?.trim() || "0.0.0.0";
  const port = parseBoundedInt(env.PORT, 3000, 1, 65535, "PORT", warnings);

  const hasHash = Boolean(env.ADMIN_PASSWORD_HASH?.trim());
  const hasPassword = Boolean(env.ADMIN_PASSWORD?.trim());
  const adminAuthSource: ValidatedOpsConfig["adminAuthSource"] = hasHash ? "HASH" : hasPassword ? "PASSWORD" : "NONE";
  if (adminAuthSource === "NONE") {
    warnings.push("Neither ADMIN_PASSWORD_HASH nor ADMIN_PASSWORD is set; admin mutations and private account APIs fail closed.");
  }

  const rawOrigins = env.ALLOWED_ORIGINS?.trim() ?? "";
  const origins = rawOrigins
    ? rawOrigins
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  let allowedOriginsValid = true;
  for (const origin of origins) {
    try {
      const parsed = new URL(origin);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        allowedOriginsValid = false;
        warnings.push("ALLOWED_ORIGINS contains a non-HTTP(S) origin.");
      }
    } catch {
      allowedOriginsValid = false;
      warnings.push("ALLOWED_ORIGINS contains an unparseable URL.");
    }
  }

  const statePath = getOmniverseStatePath();
  const backupDir = getOmniverseBackupDir(env);
  const databaseUrlConfigured = Boolean(env.DATABASE_URL?.trim());
  if (!databaseUrlConfigured) {
    warnings.push("DATABASE_URL is not explicitly set; Prisma falls back to its default configuration.");
  }

  const logBufferMaxEntries = parseBoundedInt(
    env.LOG_BUFFER_MAX_ENTRIES,
    500,
    100,
    5000,
    "LOG_BUFFER_MAX_ENTRIES",
    warnings,
  );
  const apiRateLimitPerMin = parseBoundedInt(
    env.API_RATE_LIMIT_PER_MIN,
    120,
    10,
    1000,
    "API_RATE_LIMIT_PER_MIN",
    warnings,
  );
  const backupRetentionCount = parseBoundedInt(
    env.BACKUP_RETENTION_COUNT,
    20,
    1,
    500,
    "BACKUP_RETENTION_COUNT",
    warnings,
  );

  return {
    paperTradingOnly: true,
    host,
    port,
    adminAuthConfigured: adminAuthSource !== "NONE",
    adminAuthSource,
    allowedOriginsCount: origins.length,
    allowedOriginsValid,
    statePath,
    backupDir,
    databaseUrlConfigured,
    logBufferMaxEntries,
    apiRateLimitPerMin,
    backupRetentionCount,
    warnings,
  };
}

/**
 * Safe public configuration summary (no paths, no secrets, no credentials).
 */
export function getPublicConfigSummary(cfg: ValidatedOpsConfig, runtimeAuthEnabled?: boolean) {
  return {
    paperTradingOnly: true,
    liveTradingAllowed: false,
    adminAuthConfigured: runtimeAuthEnabled ?? cfg.adminAuthConfigured,
    corsMode: cfg.allowedOriginsCount > 0 ? "ALLOWLIST" : "SAME_ORIGIN_ONLY",
    apiRateLimitPerMin: cfg.apiRateLimitPerMin,
    backupAutoDeleteEnabled: false,
  };
}

/**
 * Admin-only configuration summary (still strictly omits all secret values).
 */
export function getAdminConfigSummary(cfg: ValidatedOpsConfig, runtimeAuthEnabled?: boolean) {
  const effectiveAuthConfigured = runtimeAuthEnabled ?? cfg.adminAuthConfigured;
  const effectiveAuthSource =
    cfg.adminAuthSource !== "NONE"
      ? cfg.adminAuthSource
      : effectiveAuthConfigured
      ? "IN_MEMORY_HASH"
      : "NONE";
  const effectiveWarnings = effectiveAuthConfigured
    ? cfg.warnings.filter((w) => !w.includes("Neither ADMIN_PASSWORD_HASH nor ADMIN_PASSWORD"))
    : cfg.warnings;

  return {
    paperTradingOnly: true,
    liveTradingAllowed: false,
    host: cfg.host,
    port: cfg.port,
    adminAuthConfigured: effectiveAuthConfigured,
    adminAuthSource: effectiveAuthSource,
    allowedOriginsCount: cfg.allowedOriginsCount,
    allowedOriginsValid: cfg.allowedOriginsValid,
    databaseUrlConfigured: cfg.databaseUrlConfigured,
    logBufferMaxEntries: cfg.logBufferMaxEntries,
    apiRateLimitPerMin: cfg.apiRateLimitPerMin,
    backupRetentionPolicy: {
      advisoryMaxCount: cfg.backupRetentionCount,
      autoDeleteEnabled: false,
    },
    warnings: effectiveWarnings,
  };
}
