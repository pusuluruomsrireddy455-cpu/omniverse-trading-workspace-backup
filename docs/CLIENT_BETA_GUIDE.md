# OMNIVERSE TRADING — Client Beta Guide (Single-Tenant INR Paper Trading)

> **Important Disclosure:** OMNIVERSE TRADING is permanently locked in **`PAPER_TRADING_ONLY=true`** mode.
> All balances (default **₹10,00,000.00**) are **VIRTUAL MONEY**, not deposited funds. Zero real-money orders are placed, modified, or routed to any broker or exchange. No regulatory authorization, exchange membership, or investment-advisory status is claimed. Backtested or simulated profits do **not** guarantee future performance.

## 1. Deployment Model & Security Scope
- **Single-Tenant Beta Only:** This release uses a single server-configured `ADMIN_PASSWORD` (`scrypt` hashing + `timingSafeEqual` + `HttpOnly; SameSite=Strict` session cookies + brute-force rate limiting). Public client registration and multi-tenant isolation are **not** implemented. Do **not** share one running instance across untrusted third-party users.
- **No Secrets in Browser or Images:** Passwords and broker tokens are never stored in `localStorage`, `sessionStorage`, URLs, logs, or Docker build arguments.
- **Mandatory Safety Lock:** `PAPER_TRADING_ONLY=true` is enforced at runtime across `OMNI_EXECUTE`, `IndiaPaperPortfolioManager`, and Docker entrypoints. No real-money order placement routes exist.

## 2. Architecture Summary
- **Two Business Divisions:** Proprietary Quantitative Trading & Global Financial Technology Products.
- **Eight Intelligence Engines (`E1`–`E8`):** `OMNI DATA`, `OMNI INTELLIGENCE`, `OMNI QUANT`, `OMNI PREDICT`, `OMNI BACKTEST`, `OMNI GUARD`, `OMNI EXECUTE`, `OMNI PERFORMANCE`.
- **16 Terminal Sections:** `Command`, `India`, `Global`, `Crypto`, `Brokers`, `Paper`, `Portfolio`, `Strategy`, `Backtest`, `Research`, `Risk`, `Engines`, `Perf`, `Ops`, `Boardroom`, `Settings`.

## 3. Startup Experience
1. **Screen 1 — Official Brand Introduction (25 seconds):** Displays the official OMNIVERSE TRADING logo and live countdown automatically before transitioning to authorization. Cannot be skipped or bypassed via direct URLs or hashes.
2. **Screen 2 — Administrator Authorization:** Enter the server-configured `ADMIN_PASSWORD` and click **UNLOCK OMNIVERSE TERMINAL**.
3. **Screen 3 — Trading Terminal:** Opens all 16 sections. Clicking **Lock** immediately revokes the server session cookie and locks back to Screen 2.

## 4. Exact Setup (Local / VPS)
```bash
# 1. Install dependencies
npm ci

# 2. Generate Prisma client & apply SQLite migrations
export DATABASE_URL="file:/absolute/path/to/omniverse.db"
export PAPER_TRADING_ONLY=true
export ADMIN_PASSWORD="Replace-With-Strong-12plus-Char-Secret"
export OMNIVERSE_STATE_PATH="/absolute/path/to/omniverse-state.json"
export OMNIVERSE_BACKUP_DIR="/absolute/path/to/backups"

npx prisma generate --schema=packages/prisma/src/schema.prisma
npx prisma migrate deploy --schema=packages/prisma/src/schema.prisma
node packages/prisma/seed.mjs

# 3. Build & start standalone server
npm run build --workspace=opentrader
node app/dist/standalone.mjs
```

### Docker Compose Deployment
```bash
export ADMIN_PASSWORD="Replace-With-Strong-12plus-Char-Secret"
export FORCE_SECURE_COOKIE=true   # set true when terminated behind HTTPS reverse proxy
docker compose up -d --build dev
```
Persistent data resides inside `./opentrader_data` mounted to `/app/data` (`dev.db`, `omniverse-state.json`, `backups/`).

## 5. Indian INR Paper-Trading Workflow
1. Open **India** to view `Asia/Kolkata (IST)` market sessions (`PRE_OPEN`, `OPEN`, `POST_CLOSE`, `CLOSED`), official 2026 & 2027 holiday calendars, instrument rules (tick size, lot/quantity rules, non-tradable indices), and your persistent watchlist.
2. Always check quote provenance badges before placing virtual trades:
   - `LIVE`: Authorized connected broker feed (requires owner credentials).
   - `DELAYED`: Public Yahoo Finance chart feed (not exchange tick-by-tick real-time).
   - `CACHED`: Short-term cached quote (check age; stale quotes are rejected for `LIVE` execution).
   - `HISTORICAL`: Stored historical candles.
   - `SIMULATED`: Deterministic offline synthetic feed (only when mode selector is explicitly `SIM`).
   - `UNAVAILABLE`: No valid quote; new paper orders are refused.
3. Open **Portfolio** (default `₹10,00,000.00` **VIRTUAL MONEY**):
   - Place virtual `BUY`/`SELL` `MARKET` or `LIMIT` orders (`CNC` delivery / `MIS` intraday).
   - Open `LIMIT` BUY orders reserve cash including estimated Indian statutory charges (`brokerage`, `STT`, `exchange txn`, `SEBI`, `stamp duty`, `GST`).
   - Cancel pending orders to immediately release reserved cash.
   - Verify **Discrepancy: ₹0.00 (RECONCILED)** after trades.
4. For **Global** and **Crypto** tabs, original instrument currencies (`USD`/`USDT`) are preserved internally and converted to INR display values **only** using a verified `USD/INR` FX quote (otherwise labeled `"INR FX unavailable"`).

## 6. OMNIVERSE BOARDROOM Usage
- Open **Boardroom** and click **START MEETING** to convene all eight engines via deterministic backend report adapters (zero fabricated LLM reasoning).
- Use quick-question chips or enter custom questions on engine status, delayed data causes, reconciliation, security posture, or launch blockers.
- Propose governance tasks, click **Approve** or **Reject** (rejected tasks cannot move to `IN_PROGRESS`), track status (`PENDING`/`IN_PROGRESS`/`COMPLETED`/`BLOCKED`), and export secret-redacted minutes (`.md` or `.json`).
- Recommendations and optional review schedules **never** auto-execute code, trades, broker operations, or deployments and cannot bypass **OMNI GUARD**.

## 7. Backup & Recovery
- **Create Backup:** Open **Ops → State Backups → Create Backup** (or `POST /api/v1/ops/backups`) to create a SHA-256 checksummed atomic backup inside `OMNIVERSE_BACKUP_DIR`.
- **SQLite Backup:** Back up `DATABASE_URL` file safely using `sqlite3 /app/data/dev.db ".backup '/app/data/backups/dev-backup.db'"` or while the container is stopped.
- **Recovery:** Stop the server, restore `dev.db` and `omniverse-state.json` from verified backups, verify SHA-256 checksums, restart (`prisma migrate deploy` runs automatically in Docker), and confirm **Ops → Database: HEALTHY**, **Audit Chain: INTACT**, and **Portfolio → RECONCILED**.

## 8. Optional Read-Only Broker Market-Data Setup
Supported adapters (read-only market data **only**; live order placement is permanently disabled):
- **Zerodha Kite Connect v3** (`ZERODHA_KITE_API_KEY`, `ZERODHA_KITE_API_SECRET`, `ZERODHA_KITE_REDIRECT_URI`) — paid Connect plan ₹500/mo for data; no official sandbox.
- **Upstox API v2/v3** (`UPSTOX_CLIENT_ID`, `UPSTOX_CLIENT_SECRET`, `UPSTOX_REDIRECT_URI`) — free for account holders; V3 WebSocket; sandbox available.
- **DhanHQ API v2** (`DHAN_CLIENT_ID`, `DHAN_APP_ID`, `DHAN_APP_SECRET`, `DHAN_REDIRECT_URI`) — Data API ₹499 + taxes/30 days; sandbox available.
Set `BROKER_VAULT_SECRET` (32+ random bytes) to persist encrypted tokens via AES-256-GCM. Never enter broker passwords or OTPs inside OMNIVERSE.
