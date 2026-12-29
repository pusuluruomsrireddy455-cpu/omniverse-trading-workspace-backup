# OMNIVERSE TRADING — Production Release Checklist

## 1. Environment Configuration (Required)
- [ ] `PAPER_TRADING_ONLY=true` explicitly set (permanently locked; never set to `false`).
- [ ] `ADMIN_PASSWORD` set to a unique strong secret (12+ chars, non-default). Do **not** set legacy `ADMIN_PASSWORD_HASH`.
- [ ] `DATABASE_URL=file:/app/data/dev.db` (or absolute persistent path) configured.
- [ ] `OMNIVERSE_STATE_PATH=/app/data/omniverse-state.json` on persistent storage.
- [ ] `OMNIVERSE_BACKUP_DIR=/app/data/backups` on persistent storage.
- [ ] `FORCE_SECURE_COOKIE=true` set when running behind HTTPS TLS termination.
- [ ] `ALLOWED_ORIGINS` kept empty (same-origin only) unless a specific origin requires CORS.
- [ ] Optional read-only broker data: `BROKER_VAULT_SECRET` (32+ random bytes) + official `ZERODHA_KITE_*`, `UPSTOX_*`, or `DHAN_*` env vars.

## 2. Database, Backup & Recovery Verification
- [ ] `npx prisma generate --schema=packages/prisma/src/schema.prisma` completes cleanly.
- [ ] `npx prisma migrate deploy --schema=packages/prisma/src/schema.prisma` applies all migrations.
- [ ] `node packages/prisma/seed.mjs` completes idempotently (no password stored in DB).
- [ ] Atomic state backup created in **Ops → State Backups** and checksum validated.
- [ ] Recovery drill tested: stop container/server -> restart -> confirm INR portfolio, watchlist, Boardroom meetings, tasks, and `SHA-256` audit chain persist intact.

## 3. Automated Quality & Security Gates
- [ ] `npm run typecheck` exits `0`.
- [ ] `npm run lint` exits `0` (`0` errors).
- [ ] `PAPER_TRADING_ONLY=true npm run build --workspace=opentrader` exits `0`.
- [ ] Full Vitest suite passes (`DATABASE_URL="file:$TMPDB" PAPER_TRADING_ONLY=true npx vitest run --exclude '**/processing/executors/**'`).
- [ ] `npm audit --omit=dev` reviewed (note: `@fastify/static` upgraded to v11 fixing 3 advisories; remaining `zod` v3 `GHSA-mrhx-c7xc-m3w5` tracked for planned Zod v4 major migration — mitigated at ingress via Fastify `256 KiB` `bodyLimit`).
- [ ] Secret scan confirms zero hardcoded passwords/tokens in code, `.dockerignore`, Docker layers, logs, or exported Boardroom minutes.
- [ ] Verify unauthenticated requests return `401` on `/api/omniverse/portfolio`, `/risk`, `/events`, `/performance`, `/india/portfolios`, `/india/watchlist`, `/brokers/status`, `/boardroom/*`, and `/api/v1/ops/backups`.
- [ ] Verify HTTPS proxy header (`x-forwarded-proto: https`) or `FORCE_SECURE_COOKIE=true` sets `Secure; HttpOnly; SameSite=Strict` on `omniverse_session`.

## 4. Docker Runtime Verification
- [ ] `docker compose config --quiet` succeeds.
- [ ] `docker build -t omniverse-trading:release .` builds cleanly on `node:22-alpine` with zero secrets in build args or layers.
- [ ] Container health check (`GET /api/omniverse/health`) transitions to `healthy` with `paperTradingOnly: true`.
- [ ] Official logo PNG (`/assets/aistudio/8A34F132-3E14-4944-B782-A08332D2AA70_b13f83e8.png`) returns `200` inside container.
- [ ] Missing `ADMIN_PASSWORD` fails closed (`adminAuthEnabled: false`, protected routes `401`).
- [ ] Graceful `docker stop` (`SIGTERM`) flushes state and restarts cleanly with zero data loss.

## 5. UX & Functional Acceptance
- [ ] Screen 1 displays official logo for exact 25s, auto-transitions to Screen 2, no Skip button, no hash bypass.
- [ ] Screen 2 accepts only `ADMIN_PASSWORD`, rejects invalid passwords (`401`), enforces rate limit (`429`), keeps `localStorage`/`sessionStorage` empty.
- [ ] All 16 navigation tabs visible (`0px` overflow at `1280x800`, `0px` doc overflow at `390x844`).
- [ ] Paper trading BUY/SELL, LIMIT reserve/cancel, partial fills, charges, stale-quote rejection, and `₹0.00` reconciliation verified.
- [ ] Boardroom convenes all 8 engines, answers grounded Q&A, redacts secrets, enforces task approval/rejection, and never executes trades/code or bypasses OMNI GUARD.

## 6. Explicitly Blocked / Out of Scope
- Multi-client / multi-tenant public onboarding (**single-tenant beta only**).
- Any real-money or live broker order placement (requires a separate project with legal/regulatory review, broker approval, and independent security audit).
