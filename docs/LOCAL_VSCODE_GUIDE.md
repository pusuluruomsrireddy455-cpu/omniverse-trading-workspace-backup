# OMNIVERSE TRADING — Local VS Code Startup & Development Guide

Run the full **OMNIVERSE TRADING** platform locally on your own computer in VS Code — **zero paid hosting, zero cloud deployment, and strictly `PAPER_TRADING_ONLY=true`**.

---

## 1. Prerequisites

- **Node.js:** `>= 20.x` (recommended: Node `22 LTS`) — verify with `node -v`
- **npm:** bundled with Node.js — verify with `npm -v`
- **Git:** to clone or update the repository
- **VS Code** (with the terminal opened via `Terminal → New Terminal`)

---

## 2. Clone & Install Dependencies

```bash
git clone https://github.com/pusuluruomsrireddy455-cpu/omniverse-trading-workspace-backup.git
cd omniverse-trading-workspace-backup
git checkout feat/indian-market-broker-upgrade
npm install
```

---

## 3. Environment Configuration (No Secrets Committed)

Copy the placeholder template if you want a local `.env` file (never commit `.env`!):

```bash
cp .env.example .env
```

Key settings:
- `PAPER_TRADING_ONLY=true` (required — keeps virtual paper trading strictly locked)
- `ADMIN_PASSWORD` (**required** — strong unique password, 12+ characters; set via terminal env var or local `.env`)
- `DATABASE_URL` (defaults automatically to `./opentrader_data/dev.db` with `npm run start:local`)
- `OMNIVERSE_STATE_PATH` (defaults automatically to `./opentrader_data/omniverse-state.json`)
- `OMNIVERSE_BACKUP_DIR` (defaults automatically to `./opentrader_data/backups`)
- Optional read-only broker env vars (`UPSTOX_CLIENT_ID`, `UPSTOX_CLIENT_SECRET`, `UPSTOX_REDIRECT_URI`, `BROKER_VAULT_SECRET`) — leave blank to use paper trading immediately without a broker!

---

## 4. Database Setup & Migrations

`npm run start:local` runs Prisma client generation and migrations automatically. To run them manually:

```bash
npm run db:generate
DATABASE_URL="file:./opentrader_data/dev.db" npx prisma migrate deploy --schema=packages/prisma/src/schema.prisma
```

---

## 5. One-Command Local Startup (Recommended)

### macOS / Linux (VS Code bash/zsh terminal)
```bash
export ADMIN_PASSWORD="your-strong-12plus-char-password"
npm run start:local
```

### Windows (VS Code PowerShell terminal)
```powershell
$env:ADMIN_PASSWORD="your-strong-12plus-char-password"
npm run start:local
```

What `npm run start:local` does automatically:
1. Checks Node.js >= 20 and creates `./opentrader_data/backups`.
2. Forces `PAPER_TRADING_ONLY=true`.
3. Checks port `3000` to prevent duplicate server processes.
4. Generates Prisma client (if missing) and applies SQLite migrations safely.
5. Builds `app/dist/standalone.mjs` (if missing).
6. Polls `/api/omniverse/health` and `/` until ready.
7. Prints **`http://127.0.0.1:3000`** and opens your default browser automatically.

---

## 6. Development, Build & Test Commands

```bash
# TypeScript check
npm run typecheck

# Linter
npm run lint

# Full automated test suite (isolated temp SQLite DB recommended)
npx vitest run --exclude '**/processing/executors/**'

# Production build (Prisma generate + tsup bundle)
npm run build

# Start prebuilt server directly
npm run start
```

---

## 7. Browser Preview & First Steps

1. Open **`http://127.0.0.1:3000`** in Chrome / Safari / Edge on the same computer.
2. Wait **25 seconds** for the official **OMNIVERSE TRADING** brand intro to auto-transition.
3. Enter your `ADMIN_PASSWORD` and click **UNLOCK OMNIVERSE TERMINAL**.
4. You land on **Command Centre** with **₹10,00,000.00** virtual starting capital (`PAPER MODE`).
5. Click **Auto** to `START` or `RUN NOW` with the market scanner, **Watch** to inspect live delayed NSE quotes + Google Finance / NSE / BSE research links, **Brokers** to inspect the 8-gate Live Mode readiness checklist (`BROKER NOT CONNECTED`), **Reports** to copy or export CSV, and **Alerts** to review notifications.

---

## 8. Shutting Down Cleanly

Press **`Ctrl + C`** in the VS Code terminal running `npm run start:local`. This sends `SIGINT` so the server releases `scheduler-lock.json` and flushes state safely.

---

## 9. Troubleshooting

- **`Administrator authentication is disabled (fail-closed)`:** Set `ADMIN_PASSWORD` (12+ chars) in the same terminal before running `npm run start:local`.
- **`Port 3000 is already in use`:** Stop the previous terminal with `Ctrl + C`, or pass another port: `PORT=3010 npm run start:local`.
- **Stale build after pulling new code:** Run `npm run build` before `npm run start:local`.
- **Crypto feed returns HTTP 451:** Upstream public Binance REST may geo-block some IPs; switch the mode selector to `SIM` for offline practice or inspect **Alerts**.
- **Accessing from an iPhone:** `http://127.0.0.1:3000` works **only** on the computer running VS Code. For remote iPhone access over HTTPS, see `docs/HOSTING_24_7_GUIDE.md`.
