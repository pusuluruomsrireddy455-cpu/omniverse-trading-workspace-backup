# OMNIVERSE TRADING — Firebase + Google Cloud Architecture & INR Cost Estimate

> **Status: NOT DEPLOYED.** Zero billable resources have been created.
> **Honesty Warning:** ₹0 free-tier hosting **cannot** provide guaranteed 24/7 always-on execution, reserved static outbound IP for Upstox, durable PostgreSQL, and scalable WebRTC TURN/SFU video relay. **GCP budget alerts are notifications only — they do NOT automatically stop spending.**

---

## 1. Recommended Target Architecture (`asia-south1` Mumbai)

```
iPhone / Desktop Browser (HTTPS)
          │
          ▼
  Firebase Hosting (SPA + security headers + /api/** rewrite)
          │
          ▼
  Google Cloud Run API & Worker (minScale=1, cpu-throttling=false)
    ├── Fastify / tRPC API + Auth (scrypt + HttpOnly Secure SameSite=Strict)
    ├── 8 Engines (E1–E8) + Persistent Scheduler + Dead-Letter Queue
    ├── Encrypted Broker API Vault  ──► Google Secret Manager
    ├── Durable Database            ──► Cloud SQL PostgreSQL (recommended prod)
    ├── Outbound Broker Egress      ──► Serverless VPC Access + Cloud NAT (Static IP)
    └── Observability               ──► Cloud Logging & Cloud Monitoring
          │
          └──► Boardroom Live WebRTC (Optional separate VM): LiveKit SFU + coturn TURN
```

---

## 2. Service-by-Service Free vs Billable Breakdown (Indicative INR / Month)

*Estimates assume `1 USD ≈ ₹85–₹88`, `asia-south1` (Mumbai) pricing, single-owner private usage. Verify exact live pricing in the Google Cloud Pricing Calculator before enabling billing.*

| Service | Role | Free Tier? | Est. Monthly Cost (INR) | Required for 24/7 Live? |
| --- | --- | --- | --- | --- |
| **Firebase Hosting** | Frontend SPA + HTTPS + custom domain | Yes (10 GB storage, ~360 MB/day transfer Spark) | **₹0** (low traffic) | Yes |
| **Firebase Auth** (optional) | Optional federated owner sign-in | Yes (generous MAU free tier) | **₹0** | Optional |
| **Cloud Run (minScale=1, CPU always allocated, 1 vCPU / 1 GiB)** | API + continuous autonomous worker | Free quota covers small *scale-to-zero* bursts only; `minScale=1` is **billable** | **₹2,500 – ₹5,500** | Yes (or use GCE VM below) |
| **Alternative: Compute Engine `e2-small` VM + Docker** | Single always-on host running API + worker + Caddy TLS | `e2-micro` free only in select US regions (not Mumbai) | **₹1,100 – ₹1,800** | Yes (cheapest 24/7 option) |
| **Cloud SQL PostgreSQL (`db-f1-micro` / small SSD)** | Durable managed DB + automated daily backups | **No** (always billable) | **₹900 – ₹2,000** | Strongly recommended for prod |
| **Google Secret Manager** | Encrypted broker API keys & `ADMIN_PASSWORD` | Yes (up to 6 active secret versions & 10k accesses/mo) | **₹0 – ₹50** | Yes |
| **Cloud NAT + Reserved Static Outbound IP + VPC Connector** | Fixed outbound IP required for Upstox algo/API registration | **No** (fixed hourly charges for IP + NAT + connector) | **₹1,200 – ₹2,800** | Yes (if broker mandates static IP) |
| **Cloud Logging & Monitoring** | Logs, uptime checks, error/heartbeat alerts | Yes (first 50 GiB logs/mo free) | **₹0 – ₹200** | Yes |
| **WebRTC SFU + TURN (`LiveKit` + `coturn` on small VM)** | Multi-participant Boardroom Live & NAT relay | **No** (uses VM + egress bandwidth) | **₹1,000 – ₹2,500+** | Only for scalable multi-user video |
| **Domain Name (optional)** | Custom HTTPS domain | No | **₹700 – ₹1,200 / yr** | Optional (Firebase gives `*.web.app`) |

**Realistic Total Ranges:**
- **₹0 / month:** Local VS Code paper trading (`npm run start:local`), Firebase Hosting static frontend only — **NOT 24/7 always-on**.
- **~₹1,200 – ₹2,000 / month:** Budget single-VM Docker Compose (`e2-small`, SQLite on persistent SSD + Caddy HTTPS + local paper trading 24/7).
- **~₹5,500 – ₹12,000+ / month:** Full Google Cloud Run + Cloud SQL PostgreSQL + Secret Manager + Static IP (Cloud NAT) + separate LiveKit/coturn video server.

---

## 3. Upstox Static Outbound IP Verification
Standard Cloud Run egress uses rotating shared IPs. Before registering an IP with Upstox:
1. Create a VPC network, subnet, Serverless VPC Access connector, and Cloud Router + Cloud NAT with a **reserved static regional IP** (`asia-south1`).
2. Attach the connector to Cloud Run (`run.googleapis.com/vpc-access-egress: all-traffic`).
3. Verify the real outbound IP inside the running service before entering it in the **Broker API Vault** and Upstox developer console.

---

## 4. Exact Owner Deployment Checklist (Only After Explicit Approval)
1. Enable GCP billing & set **Budget Alerts** (remember: alerts notify only, they do **not** auto-cap bills).
2. Copy `.firebaserc.example` to `.firebaserc` with your real project ID (never commit `.firebaserc` if private).
3. Create secrets in **Google Secret Manager**: `omniverse-admin-password`, `omniverse-broker-vault-secret`.
4. Build & push container image to Artifact Registry (`asia-south1`).
5. Deploy Cloud Run using `deploy/gcp-cloudrun-service.yaml` (keeping `PAPER_TRADING_ONLY=true` until broker/regulatory approval).
6. Deploy frontend: `firebase deploy --only hosting`.
7. Verify `/api/omniverse/health` and confirm persistent scheduler heartbeat.
