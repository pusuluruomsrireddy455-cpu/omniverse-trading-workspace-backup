export type StructuredLogLevel = "INFO" | "WARN" | "ERROR" | "CRITICAL";

export type StructuredLogCategory =
  | "SECURITY"
  | "PERSISTENCE"
  | "RESEARCH"
  | "ORDER_LIFECYCLE"
  | "BACKUP"
  | "HEALTH"
  | "API"
  | "SYSTEM";

export interface StructuredLogEntry {
  timestamp: number;
  isoTime: string;
  level: StructuredLogLevel;
  category: StructuredLogCategory;
  engineId?: string;
  correlationId?: string;
  event: string;
  message: string;
  meta?: Record<string, unknown>;
}

const SENSITIVE_KEY_PATTERN = /pass(word)?|secret|token|auth(orization)?|api[-_]?key|cookie|credential|hash|email|ssn/i;
const INLINE_SECRET_PATTERNS: RegExp[] = [
  /Bearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /scrypt\$[0-9a-f]+\$[0-9a-f]+/gi,
  /\bsk-[A-Za-z0-9_-]{12,}/g,
  /\bAIza[0-9A-Za-z_-]{20,}/g,
  /\bghp_[0-9A-Za-z]{20,}/g,
];

export function redactString(input: string): string {
  let out = input;
  for (const pat of INLINE_SECRET_PATTERNS) {
    out = out.replace(pat, "[REDACTED]");
  }
  return out.length > 500 ? `${out.slice(0, 497)}...` : out;
}

export function redactValue(value: unknown, depth = 0): unknown {
  if (depth > 4) return "[TRUNCATED]";
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return redactString(value);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => redactValue(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>).slice(0, 30)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = redactValue(v, depth + 1);
      }
    }
    return out;
  }
  return String(value).slice(0, 120);
}

/**
 * Bounded, secret-redacting structured operational logger.
 */
export class StructuredOpsLogger {
  private buffer: StructuredLogEntry[] = [];
  private maxEntries: number;
  private totalLogged = 0;

  constructor(maxEntries = 500) {
    this.maxEntries = Math.min(5000, Math.max(50, maxEntries));
  }

  log(input: {
    level: StructuredLogLevel;
    category: StructuredLogCategory;
    event: string;
    message: string;
    engineId?: string;
    correlationId?: string;
    meta?: Record<string, unknown>;
  }): StructuredLogEntry {
    const now = Date.now();
    const entry: StructuredLogEntry = {
      timestamp: now,
      isoTime: new Date(now).toISOString(),
      level: input.level,
      category: input.category,
      engineId: input.engineId,
      correlationId: input.correlationId,
      event: redactString(input.event).slice(0, 80),
      message: redactString(input.message),
      meta: input.meta ? (redactValue(input.meta) as Record<string, unknown>) : undefined,
    };

    this.totalLogged += 1;
    this.buffer.unshift(entry);
    if (this.buffer.length > this.maxEntries) {
      this.buffer.length = this.maxEntries;
    }
    return entry;
  }

  query(options?: {
    level?: StructuredLogLevel;
    category?: StructuredLogCategory;
    limit?: number;
  }): StructuredLogEntry[] {
    const max = Math.min(200, Math.max(1, Math.round(options?.limit ?? 50)));
    return this.buffer
      .filter((entry) => {
        if (options?.level && entry.level !== options.level) return false;
        if (options?.category && entry.category !== options.category) return false;
        return true;
      })
      .slice(0, max);
  }

  stats() {
    return {
      stored: this.buffer.length,
      maxEntries: this.maxEntries,
      totalLogged: this.totalLogged,
    };
  }
}

let singletonOpsLogger: StructuredOpsLogger | null = null;

export function getOpsLogger(): StructuredOpsLogger {
  if (!singletonOpsLogger) {
    singletonOpsLogger = new StructuredOpsLogger(500);
  }
  return singletonOpsLogger;
}
