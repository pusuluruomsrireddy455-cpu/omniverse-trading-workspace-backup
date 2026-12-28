# OMNIVERSE TRADING

Institutional quantitative research and paper-trading platform built on the OpenTrader monorepo (`Apache-2.0` license preserved; see `README.opentrader.md` and `LICENSE`).

> **Safety Notice**: `PAPER_TRADING_ONLY=true` is permanently enforced across the runtime. Live-money execution and real broker routing are disabled, and every paper order must pass fail-closed `OMNI GUARD` validation. Historical simulations and research metrics do not indicate future profitability or live-trading readiness.

> **Stage G & H Guide** (Financial Technology Products `P1`–`P3`, `/api/v1/*`, Monitoring, Backup/Restore, Incident Response & Paper Soak Testing): [`docs/STAGE_GH_OPERATIONS_AND_PRODUCTS.md`](docs/STAGE_GH_OPERATIONS_AND_PRODUCTS.md)

---

## Architecture — Eight Intelligence Engines

| Code | Engine ID | Division | Responsibility |
| --- | --- | --- | --- |
| E1 | `OMNI_DATA` | Financial Technology | Multi-market OHLCV ingestion, validation, deduplication, gap/staleness checks, TTL/LRU caching, in-flight request coalescing, rate limiting, and explicit provenance tagging (`LIVE`, `DELAYED`, `CACHED`, `SIMULATED`, `UNAVAILABLE`). |
| E2 | `OMNI_INTELLIGENCE` | Proprietary Trading | Market regime classification, pivot support/resistance mapping, multi-timeframe alignment, and persistent research notes. |
| E3 | `OMNI_QUANT` | Proprietary Trading | Eight strictly causal indicators (`SMA`, `EMA`, `RSI`, `MACD`, `Bollinger`, `ATR`, `Momentum`, `Z-Score`), statistical moments, and six versioned causal strategy definitions with explainable signal events. |
| E4 | `OMNI_PREDICT` | Proprietary Trading | Damped log-linear trend with EWMA volatility cone (`lambda=0.94`), 68%/95% intervals, and rolling 1-step-ahead out-of-sample evaluation. |
| E5 | `OMNI_BACKTEST` | Proprietary Trading | Event-driven long-only spot simulator with commission, spread, slippage, configurable execution timing (`SIGNAL_CLOSE` or `NEXT_OPEN`), optional stop-loss/take-profit (stop-loss checked first on dual-touch bars), strict non-negative cash invariant, deterministic `configHash`, and in-sample/out-of-sample split reporting. |
| E6 | `OMNI_GUARD` | Proprietary Trading | Independent fail-closed pre-trade risk gate enforcing kill switch, allowed market classes, notional/position/portfolio caps (`maxPositionExposurePct <= maxPortfolioExposurePct`), daily loss & drawdown limits, duplicate-order fingerprinting, and SHA-256 tamper-evident audit chain. |
| E7 | `OMNI_EXECUTE` | Proprietary Trading | Paper-only order lifecycle (`MARKET` and resting/auto-filling `LIMIT`), optional `clientOrderId` idempotency, multiplicative buy-side cost checks, cumulative fee/slippage tracking, and atomic state persistence. |
| E8 | `OMNI_PERFORMANCE` | Financial Technology | Portfolio analytics, expectancy, daily returns, drawdown series, cumulative-cost reconciliation (exact even beyond the 500-trade ring buffer), trade journal, and formula-safe CSV/JSON exports. |

---

## Stage F — Quantitative Research Framework

All strategies are registered with stable IDs, semantic versions (`1.0.0`), explicit entry/exit rules, indicator dependencies, safe bounded parameters, and strictly causal signal logic (verified by future-shock no-look-ahead tests).

| Strategy ID | Category | Indicators | Key Notes |
| --- | --- | --- | --- |
| `EMA_CROSSOVER` | Trend | `EMA(fast)`, `EMA(slow)` | Long-only crossover; prone to whipsaws in ranging regimes. |
| `RSI_MEAN_REVERSION` | Mean Reversion | `RSI(period)` | Flat price series returns neutral `50`. |
| `BOLLINGER_BREAKOUT` | Breakout | `SMA`, `Bollinger Bands` | Upper-band breakout entry; middle-SMA exit. |
| `MACD_MOMENTUM` | Momentum | `EMA(fast/slow)`, `Signal` | Enforces `slowPeriod >= fastPeriod + 2`. |
| `DUAL_FACTOR_VOL` | Hybrid | `EMA`, `RSI` | Trend filter combined with RSI pullback entry. |
| `VOL_CONFIRMED_EMA_ATR` | Hybrid | `EMA`, `ATR`, `SMA(volume)` | Requires above-average volume confirmation (degrades gracefully if feed reports uniformly zero volume) and applies a causal ATR trailing exit. |

### Research Validation Methodology (`packages/bot/src/omniverse/omni-research.ts`)

- **Chronological 3-Way Splits**: Splits data strictly in time order (`TRAIN` / `VALIDATION` / `TEST`) with zero shuffling and zero overlap.
- **Walk-Forward Validation**: Expanding-window train / non-overlapping test folds evaluated flat from cash with fixed parameters (marks short datasets honestly as `INSUFFICIENT_EVIDENCE`).
- **Overfitting & Robustness Diagnostics**: Transaction-cost sweep (`0x`, `1x`, `2x`, `3x`), parameter perturbation (`+/-20%` within safe bounds), market-regime breakdown, and explicit flags (`OOS_COLLAPSE`, `SHARPE_DECAY`, `PARAM_FRAGILITY`, `COST_SENSITIVE`, `INSUFFICIENT_OBSERVATIONS`).
- **Strategy Comparison**: Evaluates registered strategies on identical candles, cost assumptions, execution timing, and chronological splits. Selection policy is strictly `NO_AUTO_SELECTION` (never auto-selects highest return or triggers live deployment).
- **Traceable End-to-End Pipeline**: Links `E1 -> E2 -> E3 -> E4 -> E5 -> E6 (read-only preview) -> E8` with a shared `traceId` without altering live paper balances.

### Research API Endpoints (Read-Only Simulation)

- `POST /api/omniverse/backtest` — Supports `executionTiming` (`SIGNAL_CLOSE` | `NEXT_OPEN`), `stopLossPct`, `takeProfitPct`, and validated `startDate`/`endDate` ranges.
- `POST /api/omniverse/research/compare` — Side-by-side multi-strategy comparison on shared dataset and splits.
- `POST /api/omniverse/research/walk-forward` — Expanding-window walk-forward evaluation.
- `POST /api/omniverse/research/robustness` — Cost/parameter sensitivity, regime breakdown, and overfit flags.
- `POST /api/omniverse/research/pipeline` — Traceable `E1 -> E8` read-only research pipeline.

---

## Security & Reliability Controls

- **Fail-Closed Admin Auth**: Uses `ADMIN_PASSWORD` (12+ chars, non-default) hashed with `scrypt` into memory and removed from `process.env` on boot, verified via `timingSafeEqual` with bounded per-IP rate limiting (`AuthRateLimiter`, max 10,000 tracked entries with expiry pruning). Weak/default passwords and malformed optional `ADMIN_PASSWORD_HASH` values disable admin access cleanly.
- **HTTP Hardening**: Explicit `256 KiB` Fastify `bodyLimit`, double-URL-decoded traversal and sensitive-file blocking (`.env*`, `dev.db`, `opentrader-dev.zip`, source `.ts`/`.mjs`/`.map`, raw video assets), iframe-compatible headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-DNS-Prefetch-Control`, `Cache-Control: no-store` on `/api/*`), and non-leaking global error handler.
- **State Persistence & Recovery**: Atomic writes via PID+UUID temp files with cleanup on failure, `0o600` permissions, observable `persistence` status on `/api/omniverse/engines`, automatic `.corrupt.<ts>` backup on unreadable JSON, and defensive structural sanitization during hydration.
- **Audit Chain Integrity**: Strict SHA-256 hash and `prevHash` verification across chained `OMNI GUARD` audit entries, rejecting modified payloads, stripped `prevHash`, and interleaved unchained records.

---

## Configuration

See `.env.example` for supported environment variables:

- `PAPER_TRADING_ONLY=true` (enforced in runtime)
- `ADMIN_PASSWORD` (required, 12+ chars, non-default; hashed in memory on boot)
- `ADMIN_PASSWORD_HASH` (optional backward compatibility only: `scrypt$<saltHex>$<hashHex>`)
- `ALLOWED_ORIGINS` (comma-separated CORS allowlist; empty = same-origin only)
- `DATABASE_URL` (default `file:dev.db` in standalone runtime)
- `OMNIVERSE_STATE_PATH` (optional custom path for persisted paper/risk state)

---

## Running Tests

Run the full isolated test suite (does not modify `dev.db`):

```bash
npx vitest run --exclude '**/processing/executors/**'
```

Typecheck and lint:

```bash
npm run typecheck
npm run lint
```

### Known Pre-Existing Baseline Issues

- `packages/bot/src/processing/executors/trade/trade-executor.test.ts` (3 assertions in `npm run test:executors`): upstream OpenTrader legacy `TradeExecutor` tests expect `"Finished"` / `"Existing"` status transitions while `PaperExchange` holds simulated cancellations in `"Exiting"` under the permanent `PAPER_TRADING_ONLY` wrapper. Running `vitest` directly without `DATABASE_URL` also fails initialization for the two legacy executor test suites (`npm run test:executors` isolates them to a temporary SQLite database).
- Historical backtest and paper-trading metrics reflect simulation assumptions only; intraday order-book depth, liquidity constraints, survivorship bias, and live-market slippage are not modeled.