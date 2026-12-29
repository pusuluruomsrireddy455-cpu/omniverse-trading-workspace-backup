# OMNIVERSE TRADING — Honest 24/7 Hosting & Deployment Guide

> **Important Honesty Note:**
> - **GitHub is source control only** — pushing code to GitHub does **not** run the market scanner 24/7.
> - **Local development VMs / laptops sleep or turn off** — closing your browser or locking your iPhone does *not* stop the backend scheduler *while the server process stays powered on*, but turning off the host computer stops scanning until it restarts.
> - **Strict Paper-Only Safety:** Keep `PAPER_TRADING_ONLY=true` everywhere. Real-money order placement is not implemented and remains permanently disabled.

---

## 1. Runtime & System Requirements

- **Node.js:** `>= 20.x` (tested on Node `v22.x`)
- **Database:** SQLite via Prisma (single-tenant private beta; requires a **persistent disk/volume**!)
- **State & Backups:** JSON snapshots stored at `OMNIVERSE_STATE_PATH` and `OMNIVERSE_BACKUP_DIR` (also require persistent storage!)
- **Lock File:** `scheduler-lock.json` is stored alongside `OMNIVERSE_STATE_PATH` to prevent duplicate/overlapping scans.
- **Process Model:** Single Node.js container/process (`node app/dist/standalone.mjs`). Do **not** scale to multiple horizontal replicas with SQLite.

---

## 2. Required Environment Variables

| Variable | Required? | Default / Example | Notes |
| --- | --- | --- | --- |
| `PAPER_TRADING_ONLY` | Yes | `true` | Permanently enforced; live execution is disabled |
| `ADMIN_PASSWORD` | Yes | Strong 12+ char secret | Fail-closed auth (`scrypt` + `timingSafeEqual` + `HttpOnly; SameSite=Strict` cookie) |
| `DATABASE_URL` | Yes | `file:/data/dev.db` | Must point to persistent storage |
| `OMNIVERSE_STATE_PATH` | Yes | `/data/omniverse-state.json` | Holds paper portfolios, watchlist, Boardroom, pipeline, scheduler & alerts |
| `OMNIVERSE_BACKUP_DIR` | Yes | `/data/backups` | Holds verified backup archives |
| `HOST` | Yes | `0.0.0.0` (container) / `127.0.0.1` (local) | Bind address |
| `PORT` | Yes | `3000` | HTTP port |
| `NODE_ENV` | Prod | `production` | Enables secure cookie defaults behind HTTPS reverse proxy |
| `BROKER_VAULT_SECRET` | Optional | 16+ random chars | Required only for encrypted persistence of read-only Zerodha Kite / Upstox / DhanHQ OAuth tokens |

Never commit `.env`, `dev.db`, `omniverse-state.json`, or `scheduler-lock.json` to GitHub.

---

## 3. Running Locally (Single Command)

```bash
export ADMIN_PASSWORD="your-strong-unique-password"
npm run start:local
```

This checks Node >= 20, applies SQLite migrations, checks for port conflicts, starts the backend and frontend on `http://127.0.0.1:3000`, polls `/api/omniverse/health`, and attempts to open your default browser automatically.

> **iPhone note:** `http://127.0.0.1:3000` only works on the **same computer** running the server. To open OMNIVERSE from your iPhone from anywhere, host it on an always-on HTTPS server (below).

---

## 4. Always-On 24/7 Hosting Options (Free vs Paid Trade-Offs)

| Option | Always-On? | Persistent Disk? | Trade-Offs |
| --- | --- | --- | --- |
| **Small VPS** (Docker Compose + Caddy/Nginx TLS) | Yes (24/7) | Yes (local SSD volume) | Most reliable for SQLite + persistent scheduler; small monthly cost; you manage OS updates |
| **Managed PaaS with Persistent Volume** (e.g., Railway / Fly.io / Render paid tier) | Yes (24/7) | Yes (attached volume) | Automatic HTTPS & easy restarts; requires paid volume tier for reliable SQLite + no sleep |
| **Free-tier PaaS (sleep-on-idle)** | **No** | Often ephemeral | Sleeps when idle, resets SQLite/state on restart — **not recommended** for 24/7 scanning |

### Docker Quick Start (Always-On VPS)

```bash
docker compose up -d --build
```

Verify:
1. `GET https://your-domain/api/omniverse/health` returns `200`.
2. Mount a persistent volume at `/data` for `DATABASE_URL=file:/data/dev.db`, `OMNIVERSE_STATE_PATH=/data/omniverse-state.json`, and `OMNIVERSE_BACKUP_DIR=/data/backups`.
3. Terminate TLS (HTTPS) via Caddy, Nginx, or Cloudflare Tunnel so `HttpOnly; Secure; SameSite=Strict` session cookies protect your login on iPhone.

---

## 5. Scheduler Recovery & Safety

- The 24/7 Market Scanner defaults to **`PAUSED`** after fresh install. Explicitly click **START** inside **Automation** (or Command Centre) once configured.
- If the server restarts while the scanner was `RUNNING`, `MarketSchedulerService` automatically detects overdue `nextScheduledScanAt`, increments `missedRunsRecovered`, emits a `SCHEDULER_RECOVERY` alert, and schedules a safe catch-up scan.
- On provider errors, bounded retries and exponential backoff prevent flooding free public APIs.
- Public Yahoo Finance Indian equity quotes are **DELAYED** (never real-time ticks). Binance public crypto REST may be blocked from certain cloud IPs.

---

## 6. Monitoring, Backups & Operations

- **Health probe:** `GET /api/omniverse/health` (public) and `GET /api/v1/ops/health` (admin-protected diagnostics).
- **Backups:** Create and restore verified backups inside **Ops** (`POST /api/v1/ops/backups`). Copy backups off-host periodically.
- **Shutdown:** Send `SIGTERM`/`SIGINT` for clean lock release (`scheduler-lock.json`) and safe state persistence.
