# OMNIVERSE TRADING — Stage G & Stage H Technical Guide

> **Safety Lock**: `PAPER_TRADING_ONLY=true` is permanently enforced in the server runtime. No real-money execution, live broker routing, or automatic strategy deployment is permitted.

This document covers the **Stage G Financial Technology Products** (`P1`–`P3`) and **Stage H Operational Excellence** subsystems integrated on top of the existing eight-engine OpenTrader/Omniverse architecture (Apache-2.0 preserved).

---

## 1. Stage G — Product Architecture

| Code | Product ID | Version | Base Path | Auth | Dependencies | Can Execute Orders |
|---|---|---|---|---|---|---|
| `P1` | `MARKET_INTELLIGENCE` | `1.0.0` | `/api/v1/products/market-intelligence` | Public (read-only) | `OMNI_DATA` (E1), `OMNI_INTELLIGENCE` (E2), `OMNI_QUANT` (E3) | **No** |
| `P2` | `QUANT_RESEARCH` | `1.0.0` | `/api/v1/products/quant-research` | Public (read-only) | `OMNI_DATA` (E1), `OMNI_QUANT` (E3), `OMNI_PREDICT` (E4), `OMNI_BACKTEST` (E5) | **No** (structurally decoupled from E7) |
| `P3` | `PORTFOLIO_ANALYTICS` | `1.0.0` | `/api/v1/products/portfolio-analytics` | **Admin Auth + Account Scope** | `OMNI_GUARD` (E6), `OMNI_EXECUTE` (E7), `OMNI_PERFORMANCE` (E8) | **No** (read-only view) |

### Product Responsibilities
- **P1 Market Intelligence**: Normalized symbol discovery (paginated), validated OHLCV series with explicit provenance (`LIVE`, `DELAYED`, `CACHED`, `SIMULATED`, `UNAVAILABLE`), freshness/staleness metadata, momentum/volatility/regime summaries, multi-timeframe alignment, and provider health.
- **P2 Quantitative Research**: Strategy catalog with causal rules/versions/assumptions, 8-indicator catalog, non-mutating backtest reports (`NEXT_OPEN` / `SIGNAL_CLOSE`), chronological `TRAIN / VALIDATION / TEST` splits, walk-forward validation, fee/slippage/parameter robustness sweeps, and JSON/CSV export. Enforces `NO_AUTO_SELECTION`.
- **P3 Portfolio Analytics**: Simulated paper-account equity, cash, invested exposure, realized/unrealized P&L, fees/slippage, drawdown, allocation weights, risk observations, trade pagination, accounting reconciliation (`expectedEquity = initialCash + realizedPnl + unrealizedPnl - cumulativeBuyFees`), and JSON/CSV export.

### Data Provenance Guarantees
- Simulated candles are always tagged `provenance: "SIMULATED"` and `isSimulated: true`.
- Delayed equity/FX feeds are tagged `DELAYED`; cached responses are tagged `CACHED`; failed fetches return `UNAVAILABLE` without fabricating live prices.

---

## 2. Versioned API Reference

### Stage G — Products (`/api/v1/products`)
| Method | Endpoint | Auth | Notes |
|---|---|---|---|
| `GET` | `/api/v1/products` | Public | Product catalog, versions, dependencies, limitations |
| `GET` | `/api/v1/products/health` | Public | Rollup health (`HEALTHY` / `DEGRADED` / `FAILED`) |
| `GET` | `/api/v1/products/market-intelligence/markets` | Public | Query: `marketClass`, `search`, `page`, `pageSize` |
| `GET` | `/api/v1/products/market-intelligence/candles` | Public | Query: `symbol`, `timeframe`, `limit` (30–500), `mode` |
| `GET` | `/api/v1/products/market-intelligence/analysis` | Public | Query: `symbol`, `timeframe`, `mode`, `multiTimeframe` |
| `GET` | `/api/v1/products/market-intelligence/providers` | Public | Provider status, cache & rate-limit stats |
| `GET` | `/api/v1/products/quant-research/strategies` | Public | Query: `category`, `page`, `pageSize` |
| `GET` | `/api/v1/products/quant-research/indicators` | Public | All 8 causal indicators with descriptions & caveats |
| `POST` | `/api/v1/products/quant-research/backtest` | Public | Non-mutating backtest report + uncertainty warnings |
| `POST` | `/api/v1/products/quant-research/compare` | Public | 3-way split strategy comparison (`NO_AUTO_SELECTION`) |
| `POST` | `/api/v1/products/quant-research/walk-forward` | Public | Expanding-window OOS walk-forward report |
| `POST` | `/api/v1/products/quant-research/robustness` | Public | Cost/parameter/regime sensitivity report |
| `POST` | `/api/v1/products/quant-research/export` | Public | Body `format: "json" \| "csv"` (formula-safe CSV) |
| `GET` | `/api/v1/products/portfolio-analytics/overview` | **Admin** | Optional `accountId=primary-paper` (foreign IDs return `403`) |
| `GET` | `/api/v1/products/portfolio-analytics/reconciliation` | **Admin** | Cash/P&L/fee reconciliation check |
| `GET` | `/api/v1/products/portfolio-analytics/trades` | **Admin** | Paginated simulated trades (`symbol`, `page`, `pageSize`) |
| `GET` | `/api/v1/products/portfolio-analytics/export` | **Admin** | Query: `format=json\|csv` |

### Stage H — Operations (`/api/v1/ops`)
| Method | Endpoint | Auth | Notes |
|---|---|---|---|
| `GET` | `/api/v1/ops/health` | Public | Unified 4-state health (`HEALTHY` / `DEGRADED` / `UNAVAILABLE` / `FAILED`), no secrets/paths |
| `GET` | `/api/v1/ops/diagnostics` | **Admin** | Full telemetry: latency percentiles, error rate, memory, DB probe, audit chain, config summary |
| `GET` | `/api/v1/ops/config` | **Admin** | Runtime config summary (strictly omits secret values) |
| `GET` | `/api/v1/ops/logs` | **Admin** | Bounded redacted structured logs (`level`, `category`, `limit`) |
| `GET` | `/api/v1/ops/backups` | **Admin** | Metadata list + advisory retention policy (no raw contents) |
| `POST` | `/api/v1/ops/backups` | **Admin** | Create SHA-256 checksummed atomic backup (refuses overwrite) |
| `POST` | `/api/v1/ops/backups/:id/validate` | **Admin** | Verify confinement, schema version, and SHA-256 integrity |
| `POST` | `/api/v1/ops/backups/:id/restore` | **Admin** | Validate, write pre-restore safety snapshot, then apply atomically |

### Consistent Error Schema
```json
{
  "ok": false,
  "productId": "PORTFOLIO_ANALYTICS",
  "code": "CROSS_ACCOUNT_ACCESS_DENIED",
  "error": "Access to the requested account identifier is forbidden.",
  "correlationId": "req_a1b2c3d4e5f6",
  "timestamp": 1766912000000
}
```

### Example Requests
```bash
# Public market discovery
curl "http://localhost:3000/api/v1/products/market-intelligence/markets?marketClass=CRYPTO&page=1&pageSize=5"

# Public read-only strategy comparison (SIMULATED mode)
curl -X POST "http://localhost:3000/api/v1/products/quant-research/compare" \
  -H "Content-Type: application/json" \
  -d '{"symbol":"BTC/USDT","timeframe":"1h","mode":"simulated","limit":180}'

# Protected portfolio analytics (requires configured admin password)
curl "http://localhost:3000/api/v1/products/portfolio-analytics/overview?accountId=primary-paper" \
  -H "Authorization: Bearer <YOUR_ADMIN_PASSWORD>"
```

---

## 3. Configuration Guide (No Secrets Committed)

| Env Var | Default | Purpose |
|---|---|---|
| `PAPER_TRADING_ONLY` | `true` | Permanently locked to `true` even if set otherwise |
| `ADMIN_PASSWORD` | *(unset)* | **Primary required** 12+ char password; hashed via `scrypt` into memory and deleted from `process.env` on boot |
| `ADMIN_PASSWORD_HASH` | *(unset)* | Optional backward compatibility only (`scrypt$<saltHex>$<hashHex>`); leave unset when using `ADMIN_PASSWORD` |
| `ALLOWED_ORIGINS` | *(empty)* | Comma-separated CORS allowlist; empty = same-origin only |
| `DATABASE_URL` | `file:../../../dev.db` | Prisma SQLite database URL |
| `OMNIVERSE_STATE_PATH` | `opentrader_data/omniverse-state.json` | Paper-trading & risk persistence file |
| `OMNIVERSE_BACKUP_DIR` | `<stateDir>/backups` | Backup destination directory (`0o700`) |
| `LOG_BUFFER_MAX_ENTRIES` | `500` | Bounded in-memory structured log buffer (100–5,000) |
| `API_RATE_LIMIT_PER_MIN` | `120` | Default operational rate-limit reference (10–1,000) |
| `BACKUP_RETENTION_COUNT` | `20` | **Advisory** backup count warning threshold (auto-deletion disabled) |

---

## 4. Security Architecture & Known Limitations

- **Fail-closed admin auth**: If `ADMIN_PASSWORD` is not configured (or an optional `ADMIN_PASSWORD_HASH` is malformed), all protected `P3` and `/api/v1/ops/*` admin routes return `401 ADMIN_AUTH_DISABLED`.
- **Single-tenant account boundary**: `P3` enforces `accountId === "primary-paper"` and returns `403 CROSS_ACCOUNT_ACCESS_DENIED` for any other account identifier. Full multi-user RBAC / tenant databases are **not** yet implemented.
- **Rate limiting**: Bounded per-product/per-IP sliding-window limiters (`maxEntries = 10,000`) return `429 RATE_LIMIT_EXCEEDED`.
- **Secret redaction**: `StructuredOpsLogger` redacts credential/token/password/hash/email keys and masks inline `Bearer`, `scrypt$`, `sk-`, `AIza`, and `ghp_` patterns.
- **Path confinement & backup safety**: Backup IDs are restricted to `/^[a-zA-Z0-9._-]{4,80}$/`, resolved paths must remain inside `backupDir + path.sep`, writes use exclusive temp files (`wx`, `0o600`), and hard-link creation refuses silent overwrites.

---

## 5. Monitoring, Backup & Restore Guide

### Health States
- `HEALTHY`: Core engines healthy/simulated, audit chain intact, persistence writable, DB file reachable, reconciled.
- `DEGRADED`: Kill switch engaged, provider unavailable, reconciliation discrepancy > `$1.00`, persistence load error (backup created), or elevated 5xx rate (>10% over >=10 requests).
- `UNAVAILABLE`: Dependency not initialized or DB file missing.
- `FAILED`: Any engine `OFFLINE`, audit-chain failure, persistence write failure, or DB probe error.

### Backup & Restore Flow
1. Create backup via `POST /api/v1/ops/backups`. Record `backupId` and `sha256`.
2. Validate backup anytime via `POST /api/v1/ops/backups/:id/validate`.
3. Restore via `POST /api/v1/ops/backups/:id/restore`. The server **always**:
   - Re-validates path confinement, schema version (`1`), and SHA-256 checksum.
   - Refuses corrupted or tampered backups.
   - Writes a `pre-restore-safety-snapshot` before hydrating and atomically persisting the restored state.
4. No backups are automatically deleted; prune old snapshots only under a reviewed operator retention policy.

---

## 6. Incident-Response Runbook

| Scenario | Detection Signal | Operator Action |
|---|---|---|
| **1. Provider Outage** | `providers.* === "UNAVAILABLE"`, `status: DEGRADED` | Keep system running; `CACHED` / `UNAVAILABLE` provenance stays explicit. Use `mode=simulated` for offline research only. |
| **2. Database Failure** | `databaseStatus === "FAILED"` or `"UNAVAILABLE"` | Do not delete `dev.db`. Verify filesystem permissions and disk space; check recent backups before restoring into a separate path first. |
| **3. Persistence Corruption** | `persistence.hasLoadError === true`, `.corrupt.<ts>` file created | Inspect preserved `.corrupt.<ts>` file offline. Run `GET /api/v1/ops/backups` and restore the latest validated snapshot via `POST /api/v1/ops/backups/:id/restore`. |
| **4. Audit-Chain Failure** | `auditChainValid === false`, `status: FAILED` | Treat state as compromised/tampered. Engage kill switch immediately, preserve current state & logs for forensic review, and verify against last trusted SHA-256 backup. |
| **5. Authentication Failure** | Spike in `401` or `ADMIN_AUTH_DISABLED` | Verify `ADMIN_PASSWORD` (12+ chars, non-default) is set and remove any invalid optional `ADMIN_PASSWORD_HASH` variable. Never set a weak/default password. |
| **6. Excessive API Errors** | `serverErrorRatePct > 10%` in `/api/v1/ops/diagnostics` | Inspect redacted `GET /api/v1/ops/logs?level=ERROR` with `X-Correlation-Id`. Isolate offending endpoint without disabling validation. |
| **7. Engine Degradation** | `enginesDegraded > 0` or `enginesOffline > 0` | Check `GET /api/v1/ops/diagnostics` engine snapshots and recent error codes; restart cleanly if persistent. |
| **8. Kill-Switch Activation** | `killSwitchEngaged === true` | Expected fail-safe halt on risk breach or operator command. Diagnose root cause and reconcile account before authenticated release. |
| **9. Backup Restoration** | Recovery drill or state rollback | Validate target backup first; confirm `preRestoreSafetyBackupId` in response; verify `reconciled === true` and `auditChainValid === true` afterwards. |
| **10. Restart & Recovery** | Planned maintenance or crash | Graceful shutdown calls `flushPersist()` and `dispose()`. On boot, verify `/api/v1/ops/health` returns `auditChainValid: true` and `reconciled: true`. |

---

## 7. Paper-Soak Testing Instructions

Run the deterministic accelerated multi-session soak harness (uses isolated temp storage; never modifies `dev.db`):

```bash
npx vitest run packages/bot/src/omniverse/stage-gh.test.ts
```

Note: The soak harness reports `harnessMode: "ACCELERATED_SIMULATION"` and does **not** represent real-time wall-clock uptime or live exchange execution.

---

## 8. Operational Readiness Checklist
- [x] `PAPER_TRADING_ONLY=true` permanently locked in code.
- [x] Stage G `P1`–`P3` modular services and `/api/v1/products/*` routes implemented.
- [x] Stage H health, logging, secret redaction, config validation, backup/restore, and soak harness implemented.
- [ ] Configure `ADMIN_PASSWORD` (12+ chars, non-default) in deployment secrets before exposing any protected routes (leave `ADMIN_PASSWORD_HASH` unset).
- [ ] Run multi-day real-time paper soak test with outbound network access to validate live/delayed public feeds.
- [ ] Implement multi-user RBAC & per-user account stores before offering `P3` to external tenants.
