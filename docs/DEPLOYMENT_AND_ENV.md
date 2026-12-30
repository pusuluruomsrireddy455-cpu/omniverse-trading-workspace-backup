# OMNIVERSE TRADING — Environment & Production Deployment Guide

## 1. Required & Optional Environment Variables

All credentials remain strictly **server-side** (never placed in frontend bundles, `localStorage`, or `sessionStorage`).

| Variable | Required | Category | Purpose |
|---|---|---|---|
| `ADMIN_PASSWORD` | **Yes** | Security | Sole administrator login credential (12+ chars, scrypt-verified in memory, scrubbed from `process.env` on boot). Legacy `ADMIN_PASSWORD_HASH` is completely removed. |
| `PAPER_TRADING_ONLY` | **Yes (`true`)** | Risk Safety | Enforces virtual paper execution only across routes and broker clients. Keep `true` until all SEBI/broker live prerequisites are verified. |
| `INTEGRATIONS_VAULT_SECRET` | Recommended (16+ chars) | API Centre | Enables AES-256-GCM persistent disk storage (`integrations-vault.enc.json`, mode `0600`) for API Management Centre keys. When unset, saved keys stay encrypted in memory only and clear on restart. |
| `BROKER_VAULT_SECRET` | Recommended (16+ chars) | Broker Vault | Persistent AES-256-GCM encryption for broker OAuth session tokens. |
| `ALPHAVANTAGE_API_KEY` | Optional | Market Data | Free-tier global equities/FX/commodities provider (25 req/day). |
| `TWELVEDATA_API_KEY` | Optional | Market Data | Free-tier global/NSE/BSE/FX/crypto provider (800 credits/day). |
| `COINGECKO_API_KEY` | Optional | Market Data | Optional CoinGecko Demo key (works keyless on public `/api/v3`). |
| `GEMINI_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` | Optional | AI Boardroom | Enables live LLM executive synthesis grounded in E1–E8 tool outputs. When unset, Boardroom runs deterministic backend tool agents without fabricating AI replies. |
| `UPSTOX_CLIENT_ID`, `UPSTOX_CLIENT_SECRET`, `UPSTOX_REDIRECT_URI` | Optional | India Broker | Official Upstox API v2/v3 OAuth2 integration. |
| `UPSTOX_STATIC_IP`, `UPSTOX_ALGO_ID` | Required for Live India | SEBI Compliance | Registered static outbound IPv4 and exchange-approved Algo ID under SEBI Feb 2025 retail algo rules. |
| `ZERODHA_KITE_API_KEY`, `ZERODHA_KITE_API_SECRET`, `ZERODHA_KITE_REDIRECT_URI` | Optional | India Broker | Official Kite Connect v3 read-only OAuth integration. |
| `DHAN_CLIENT_ID`, `DHAN_APP_ID`, `DHAN_APP_SECRET`, `DHAN_REDIRECT_URI` | Optional | India Broker | Official DhanHQ v2 read-only OAuth integration. |
| `FINNHUB_API_KEY` / `NEWSAPI_KEY` | Optional | News | External market news providers. |
| `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` / `SLACK_WEBHOOK_URL` / `DISCORD_WEBHOOK_URL` | Optional | Notifications | SSRF-allowlisted outbound alert channels for `CRITICAL` system/scheduler alerts. |
| `ALWAYS_ON_HOST` | `false` (default) | Automation | Set `true` **only** when deployed on an always-on VM/service. Never set `true` on scale-to-zero Cloud Run containers. |

## 2. Hosting & True 24/7 Automation Prerequisites

- **Scale-to-zero containers (e.g., AI Studio preview / default Cloud Run)** pause background timers whenever the container scales down. The platform honestly reports `NOT GUARANTEED 24/7` until deployed on an always-on host.
- For uninterrupted 24/7 market scanning and persistent encrypted vaults:
  1. Deploy the Node.js server to a dedicated always-on VM or min-instances=1 container with a persistent disk mounted at `OMNIVERSE_STATE_PATH` and `DATABASE_URL`.
  2. Configure `INTEGRATIONS_VAULT_SECRET` and `BROKER_VAULT_SECRET` (16+ random chars each).
  3. Set `ALWAYS_ON_HOST=true` only after verifying container uptime persistence.

## 3. Indian Retail Algorithmic Trading Regulatory Prerequisites (SEBI Feb 2025)

Before any live order routing is ever unlocked on Indian exchanges (NSE/BSE):
1. **Static Outbound IP**: Route backend egress through a fixed static IPv4 (e.g., GCP Cloud NAT / static VPC VM) and whitelist that exact IP with your broker.
2. **Exchange Algo ID**: Obtain broker/exchange approval and Algo ID for automated live strategies (mandatory above the 10 orders/second retail threshold and for registered algos).
3. **Daily 2FA OAuth Re-Login**: Indian brokers invalidate access tokens daily (typically 03:30–06:00 IST); re-authenticate via official broker redirect each trading day.
4. **Risk & Reconciliation Verification**: Verify `OMNI GUARD` limits, kill switch, SHA-256 audit chain, and live read-only order/position reconciliation (`GET /api/omniverse/brokers/UPSTOX/account`) before considering live mode.
