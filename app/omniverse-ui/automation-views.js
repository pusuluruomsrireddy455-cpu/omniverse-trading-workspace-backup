import { formatInr } from "./currency.js";

/**
 * OMNIVERSE TRADING — Watchlist, Automation Control (24/7 Scheduler + Alerts), and Reports Views
 * Connects directly to real backend routes:
 * - /api/omniverse/india/watchlist
 * - /api/omniverse/india/quote
 * - /api/omniverse/scheduler/{status,control,run-now,config,history}
 * - /api/omniverse/alerts, /alerts/:id/ack, /alerts/ack-all
 * - /api/omniverse/reports/summary?period=daily|weekly|monthly
 */

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtIst(ts) {
  if (!ts || !Number.isFinite(Number(ts))) return "—";
  try {
    return (
      new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }).format(new Date(Number(ts))) + " IST"
    );
  } catch {
    return new Date(Number(ts)).toISOString().slice(11, 19) + " UTC";
  }
}

function provBadge(prov) {
  const p = String(prov || "UNAVAILABLE").toUpperCase();
  if (p === "LIVE") return "emerald";
  if (p === "DELAYED" || p === "CACHED" || p === "HISTORICAL") return "cyan";
  if (p === "SIMULATED") return "amber";
  return "crimson";
}

function alertBadge(sev) {
  if (sev === "CRITICAL") return "crimson";
  if (sev === "WARN") return "amber";
  return "cyan";
}

function statusBadge(st) {
  if (st === "RUNNING" || st === "SUCCESS") return "emerald";
  if (st === "PAUSED" || st === "PARTIAL" || st === "SKIPPED") return "amber";
  return "crimson";
}

// ---------------------------------------------------------------------------
// DATA LOADERS
// ---------------------------------------------------------------------------

export async function loadWatchlistData(state, api) {
  const [wlRes, instrumentsRes, catalogRes, linksRes] = await Promise.all([
    api("/api/omniverse/india/watchlist").catch(() => ({ watchlist: [] })),
    api("/api/omniverse/instruments").catch(() => ({ instruments: state.instruments || [] })),
    api("/api/omniverse/providers/catalog").catch(() => ({ providers: [] })),
    api(
      `/api/omniverse/providers/research-links?symbol=${encodeURIComponent(state.researchLinkSymbol || "RELIANCE.NS")}`,
    ).catch(() => null),
  ]);
  state.indiaWatchlistRows = wlRes?.watchlist || [];
  if (Array.isArray(instrumentsRes?.instruments)) {
    state.instruments = instrumentsRes.instruments;
  }
  state.providerCatalog = catalogRes?.providers || [];
  state.externalResearchLinks = linksRes || null;
  const mode = state.dataMode === "simulated" ? "simulated" : "auto";
  const quoteMap = state.watchlistQuotes || {};
  const toFetch = state.indiaWatchlistRows.slice(0, 8).map((r) => r.symbol);
  await Promise.all(
    toFetch.map(async (sym) => {
      try {
        const res = await api(
          `/api/omniverse/india/quote?symbol=${encodeURIComponent(sym)}&mode=${encodeURIComponent(mode)}`,
        );
        quoteMap[sym] = res?.quote || null;
      } catch {
        quoteMap[sym] = { provenance: "UNAVAILABLE", price: null, error: "Quote fetch failed" };
      }
    }),
  );
  state.watchlistQuotes = quoteMap;
}

export async function loadAlertsData(state, api) {
  const sev = state.alertSeverityFilter && state.alertSeverityFilter !== "ALL" ? state.alertSeverityFilter : "";
  const cat = state.alertCategoryFilter && state.alertCategoryFilter !== "ALL" ? state.alertCategoryFilter : "";
  const params = new URLSearchParams({ limit: "80" });
  if (sev) params.set("severity", sev);
  if (cat) params.set("category", cat);
  const res = await api(`/api/omniverse/alerts?${params.toString()}`).catch(() => ({ alerts: [], unreadCount: 0 }));
  state.systemAlerts = res?.alerts || [];
  state.unreadAlertCount = res?.unreadCount ?? state.systemAlerts.filter((a) => !a.acknowledged).length;
}

export async function loadAutomationData(state, api) {
  const [schedRes, alertsRes] = await Promise.all([
    api("/api/omniverse/scheduler/status").catch(() => null),
    api("/api/omniverse/alerts?limit=40").catch(() => ({ alerts: [] })),
  ]);
  state.schedulerStatus = schedRes;
  state.systemAlerts = alertsRes?.alerts || [];
}

export async function loadReportsData(state, api) {
  const period = state.reportsPeriod || "daily";
  const [reportRes, alertsRes, schedRes] = await Promise.all([
    api(`/api/omniverse/reports/summary?period=${encodeURIComponent(period)}`).catch(() => null),
    api("/api/omniverse/alerts?limit=25").catch(() => ({ alerts: [] })),
    api("/api/omniverse/scheduler/status").catch(() => null),
  ]);
  state.activeReport = reportRes?.report || null;
  state.systemAlerts = alertsRes?.alerts || [];
  state.schedulerStatus = schedRes;
}

// ---------------------------------------------------------------------------
// 1. MARKET WATCHLIST VIEW
// ---------------------------------------------------------------------------

export function renderWatchlistView(state) {
  const wl = state.indiaWatchlistRows || [];
  const quotes = state.watchlistQuotes || {};
  const indiaOptions = (state.instruments || []).filter((i) => i.marketClass === "NSE_BSE");
  const globalSymbols = state.schedulerStatus?.config?.globalSymbols || ["AAPL", "MSFT"];
  const cryptoSymbols = state.schedulerStatus?.config?.cryptoSymbols || ["BTC/USDT", "ETH/USDT"];

  return `
    <div class="cc-wrap">
      <section class="panel cc-section">
        <div class="panel-head">
          <div>
            <div class="cc-kicker">UNIFIED MARKET WATCHLIST · NSE / BSE / GLOBAL / CRYPTO</div>
            <h1 class="panel-title" style="font-size:18px;margin-top:2px;">Tracked Markets &amp; Live Data Freshness</h1>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <button class="btn btn-outline btn-sm" type="button" id="wl-refresh-btn">Refresh Quotes</button>
            <button class="btn btn-outline btn-sm" type="button" data-auto-nav="automation">Scheduler →</button>
          </div>
        </div>
        <p class="muted" style="font-size:12px;margin:0 0 12px;">
          Delayed public feeds are explicitly labelled <strong>DELAYED</strong> (never falsely called LIVE).
          Simulated practice quotes are labelled <strong>SIMULATED</strong>.
        </p>

        <form id="wl-add-form" class="auto-inline-form">
          <select id="wl-add-select" class="compact-select" aria-label="Add Indian NSE/BSE instrument">
            ${indiaOptions
              .map(
                (i) =>
                  `<option value="${esc(i.symbol)}">${esc(i.symbol)} — ${esc(i.displayName)} (${esc(i.exchange || "NSE")})</option>`,
              )
              .join("")}
          </select>
          <button class="btn btn-primary btn-sm" type="submit">+ Add to Indian Watchlist</button>
        </form>

        <div class="table-wrap" style="margin-top:12px;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Name</th>
                <th>Exchange</th>
                <th>Last Price (INR)</th>
                <th>Status</th>
                <th>Provider</th>
                <th>Updated</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${
                wl.length === 0
                  ? `<tr><td colspan="8" class="muted">No Indian instruments in your watchlist yet. Add one above.</td></tr>`
                  : wl
                      .map((row) => {
                        const q = quotes[row.symbol];
                        const priceTxt =
                          q && Number.isFinite(q.price) && q.price > 0 ? formatInr(q.price) : "—";
                        const prov = q?.provenance || "UNAVAILABLE";
                        return `
                          <tr>
                            <td class="mono"><strong>${esc(row.symbol)}</strong></td>
                            <td>${esc(row.displayName || row.symbol)}</td>
                            <td><span class="badge cyan">${esc(row.exchange || "NSE")}</span></td>
                            <td class="mono">${esc(priceTxt)}</td>
                            <td><span class="badge ${provBadge(prov)}">${esc(prov)}</span></td>
                            <td class="muted">${esc(q?.provider || "—")}</td>
                            <td class="muted mono" style="font-size:11px;">${esc(fmtIst(q?.timestamp || q?.fetchedAt))}</td>
                            <td style="white-space:nowrap;">
                              <button class="btn btn-outline btn-sm" type="button" data-wl-remove="${esc(row.symbol)}">Remove</button>
                            </td>
                          </tr>`;
                      })
                      .join("")
              }
            </tbody>
          </table>
        </div>
      </section>

      <div class="cc-two-col">
        <section class="panel cc-section">
          <div class="panel-head">
            <h2 class="panel-title">Global Equity Targets (Scheduler)</h2>
            <button class="btn btn-outline btn-sm" type="button" data-auto-nav="terminal">Open Global →</button>
          </div>
          <div class="auto-chip-row">
            ${globalSymbols
              .map((s) => `<span class="badge cyan mono">${esc(s)} · EXCHANGE HOURS</span>`)
              .join("")}
          </div>
          <p class="muted" style="font-size:12px;margin:10px 0 0;">
            Values remain tracked in USD natively and convert to INR only when a verified USD/INR FX rate is available.
          </p>
        </section>

        <section class="panel cc-section">
          <div class="panel-head">
            <h2 class="panel-title">Crypto 24/7 Targets (Scheduler)</h2>
            <button class="btn btn-outline btn-sm" type="button" data-auto-nav="crypto">Open Crypto →</button>
          </div>
          <div class="auto-chip-row">
            ${cryptoSymbols
              .map((s) => `<span class="badge emerald mono">${esc(s)} · 24/7</span>`)
              .join("")}
          </div>
          <p class="muted" style="font-size:12px;margin:10px 0 0;">
            Monitored continuously when the backend host is running and upstream crypto REST APIs are reachable.
          </p>
        </section>
      </div>

      <!-- External Financial Research Websites (Never Scraped) -->
      <section class="panel cc-section">
        <div class="panel-head">
          <div>
            <div class="cc-kicker">EXTERNAL RESEARCH WEBSITES · NOT MACHINE-READABLE APIS</div>
            <h2 class="panel-title" style="margin-top:2px;">Google Finance, NSE India &amp; BSE India Links (${esc(state.externalResearchLinks?.symbol || "RELIANCE.NS")})</h2>
          </div>
          <select id="wl-link-symbol" class="compact-select" aria-label="Select symbol for external research links">
            ${indiaOptions
              .slice(0, 20)
              .map(
                (i) =>
                  `<option value="${esc(i.symbol)}" ${(state.externalResearchLinks?.symbol || "RELIANCE.NS") === i.symbol ? "selected" : ""}>${esc(i.symbol)}</option>`,
              )
              .join("")}
          </select>
        </div>
        <p class="muted" style="font-size:12px;margin:0 0 10px;">
          Human research navigation only. OMNIVERSE does <strong>not</strong> scrape Google Finance or redistribute exchange website data.
        </p>
        <div class="auto-chip-row">
          ${(state.externalResearchLinks?.links || [])
            .map(
              (l) =>
                `<a class="btn btn-outline btn-sm" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" title="${esc(l.warning)}">${esc(l.label)} ↗</a>`,
            )
            .join("")}
        </div>
      </section>

      <!-- Authorized Provider Evaluation Matrix -->
      <section class="panel cc-section">
        <div class="panel-head">
          <h2 class="panel-title">Market Data Provider Evaluation &amp; Licensing Matrix</h2>
          <span class="badge amber">ZERO PAID PLANS ACTIVATED</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Provider</th>
                <th>Category</th>
                <th>Delay</th>
                <th>Pricing / Plan</th>
                <th>Redistribution</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${(state.providerCatalog || [])
                .map(
                  (p) => `
                    <tr>
                      <td><strong>${esc(p.name)}</strong><div class="muted" style="font-size:10.5px;">${esc(p.notes)}</div></td>
                      <td class="mono" style="font-size:11px;">${esc(p.category)}</td>
                      <td><span class="badge ${provBadge(p.delayClass)}">${esc(p.delayClass)}</span></td>
                      <td style="font-size:11.5px;">${esc(p.indicativePricingNote)}</td>
                      <td class="mono" style="font-size:10.5px;">${esc(p.redistributionAllowed)}</td>
                      <td><span class="badge cyan">${esc(p.statusInOmniverse)}</span></td>
                    </tr>`,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// 2. AUTOMATION CONTROL (24/7 MARKET SCHEDULER + ALERTS)
// ---------------------------------------------------------------------------

export function renderAutomationView(state) {
  const s = state.schedulerStatus;
  const alerts = state.systemAlerts || [];
  const history = s?.history || [];
  const cfg = s?.config || {
    indiaIntervalSec: 300,
    globalIntervalSec: 900,
    cryptoIntervalSec: 180,
    dataMode: "auto",
  };
  const status = s?.status || "PAUSED";
  const unread = alerts.filter((a) => !a.acknowledged).length;

  return `
    <div class="cc-wrap">
      <section class="panel cc-section">
        <div class="panel-head">
          <div>
            <div class="cc-kicker">PERSISTENT BACKEND SCHEDULER · PAPER_TRADING_ONLY=TRUE · ${esc(s?.hostingCapability?.deploymentEnvironment || "CONTAINER")}</div>
            <h1 class="panel-title" style="font-size:18px;margin-top:2px;">Scheduled Market Scanner &amp; Failure Alerts</h1>
          </div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            <span class="badge ${s?.alwaysOnGuaranteed ? "emerald" : "amber"}">${s?.alwaysOnGuaranteed ? "ALWAYS-ON HOST" : "NOT GUARANTEED 24/7"}</span>
            <span class="badge ${statusBadge(status)}" style="font-size:12px;padding:4px 10px;">${esc(status)}</span>
          </div>
        </div>

        <div class="notice-box ${s?.alwaysOnGuaranteed ? "info" : "warning"}" style="margin-bottom:12px;">
          <strong>Hosting Capability Disclosure:</strong> ${esc(s?.hostingCapability?.honestDisclosure || s?.hostingNote || "Scheduler runs only while this Node.js server process stays online. Deploy to a dedicated always-on VM with ALWAYS_ON_HOST=true for uninterrupted 24/7 scanning.")}
        </div>

        <div class="cc-control-grid" style="margin-bottom:12px;">
          <button class="cc-btn cc-btn-primary" type="button" id="sched-start-btn" ${status === "RUNNING" ? "disabled" : ""}>START</button>
          <button class="cc-btn cc-btn-amber" type="button" id="sched-pause-btn" ${status !== "RUNNING" ? "disabled" : ""}>PAUSE</button>
          <button class="cc-btn cc-btn-cyan" type="button" id="sched-resume-btn" ${status === "RUNNING" ? "disabled" : ""}>RESUME</button>
          <button class="cc-btn cc-btn-danger" type="button" id="sched-stop-btn" ${status === "STOPPED" ? "disabled" : ""}>STOP</button>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
          <button class="btn btn-primary btn-sm" type="button" id="sched-run-now-btn">RUN NOW (All Markets)</button>
          <select id="sched-run-mode" class="compact-select" aria-label="Manual scan data mode">
            <option value="auto" ${cfg.dataMode === "auto" ? "selected" : ""}>AUTO (Real / Delayed Public Feed)</option>
            <option value="simulated" ${cfg.dataMode === "simulated" ? "selected" : ""}>SIMULATED (Offline Practice)</option>
          </select>
          <span class="muted" style="font-size:11.5px;">
            Lock: <strong>${s?.lock?.locked ? `LOCKED (${esc(s.lock.scanId)})` : "FREE"}</strong> ·
            Active Run: <strong>${s?.activeRunId ? esc(s.activeRunId) : "None"}</strong> ·
            Worker: <strong>${esc(s?.workerState || status)}</strong> ·
            Heartbeat: <strong>${esc(fmtIst(s?.lastHeartbeatAt))}</strong> ·
            Dead-Letter Queue: <strong>${s?.deadLetterCount ?? 0}</strong>
          </span>
        </div>

        <div class="auto-kpi-grid" style="margin-top:14px;">
          <div class="cc-kpi panel">
            <div class="cc-kpi-lbl">Last Completed Scan</div>
            <div class="mono" style="font-size:13px;font-weight:700;">${esc(fmtIst(s?.lastScanAt))}</div>
            <div class="cc-kpi-hint">Last OK: ${esc(fmtIst(s?.lastSuccessfulScanAt))}</div>
          </div>
          <div class="cc-kpi panel">
            <div class="cc-kpi-lbl">Next Scheduled Scan</div>
            <div class="mono" style="font-size:13px;font-weight:700;">${esc(fmtIst(s?.nextScheduledScanAt))}</div>
            <div class="cc-kpi-hint">${s?.backoffUntil ? `Backoff until ${esc(fmtIst(s.backoffUntil))}` : "Normal schedule"}</div>
          </div>
          <div class="cc-kpi panel">
            <div class="cc-kpi-lbl">Scan Totals</div>
            <div class="mono" style="font-size:18px;font-weight:700;">${s?.successfulScans ?? 0} OK / ${s?.failedScans ?? 0} FAIL</div>
            <div class="cc-kpi-hint">Total: ${s?.totalScans ?? 0} · Recovered: ${s?.missedRunsRecovered ?? 0}</div>
          </div>
          <div class="cc-kpi panel">
            <div class="cc-kpi-lbl">Market Sessions</div>
            <div class="mono" style="font-size:12px;line-height:1.45;">
              NSE: <strong>${esc(s?.marketSessions?.NSE || "—")}</strong><br />
              BSE: <strong>${esc(s?.marketSessions?.BSE || "—")}</strong><br />
              CRYPTO: <strong>24/7</strong>
            </div>
          </div>
        </div>
      </section>

      <div class="cc-two-col">
        <!-- Interval Configuration -->
        <section class="panel cc-section">
          <div class="panel-head">
            <h2 class="panel-title">Scan Interval Configuration</h2>
          </div>
          <form id="sched-config-form" class="stack-form">
            <div class="auto-form-grid">
              <label class="field">
                <span>India (NSE/BSE) seconds (min 30)</span>
                <input type="number" id="sched-cfg-india" min="30" max="86400" value="${esc(cfg.indiaIntervalSec)}" />
              </label>
              <label class="field">
                <span>Global Equities seconds (min 30)</span>
                <input type="number" id="sched-cfg-global" min="30" max="86400" value="${esc(cfg.globalIntervalSec)}" />
              </label>
              <label class="field">
                <span>Crypto 24/7 seconds (min 30)</span>
                <input type="number" id="sched-cfg-crypto" min="30" max="86400" value="${esc(cfg.cryptoIntervalSec)}" />
              </label>
              <label class="field">
                <span>Default Data Mode</span>
                <select id="sched-cfg-mode">
                  <option value="auto" ${cfg.dataMode === "auto" ? "selected" : ""}>AUTO (Real / Delayed)</option>
                  <option value="simulated" ${cfg.dataMode === "simulated" ? "selected" : ""}>SIMULATED (Offline)</option>
                </select>
              </label>
            </div>
            <button class="btn btn-primary btn-sm" type="submit">Save Scheduler Settings</button>
          </form>
        </section>

        <!-- Event-Based Alerts -->
        <section class="panel cc-section">
          <div class="panel-head">
            <h2 class="panel-title">System Alerts (${unread} unread)</h2>
            <button class="btn btn-outline btn-sm" type="button" id="alerts-ack-all-btn" ${unread === 0 ? "disabled" : ""}>Ack All</button>
          </div>
          ${
            alerts.length === 0
              ? `<div class="cc-empty">No alerts yet. Scanner failures, stale data, kill-switch blocks, recovery events, and paper decisions will appear here automatically.</div>`
              : `<div class="auto-alert-list">
                   ${alerts
                     .slice(0, 15)
                     .map(
                       (a) => `
                         <div class="auto-alert-item ${a.acknowledged ? "acked" : ""}">
                           <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                             <span class="badge ${alertBadge(a.severity)}">${esc(a.severity)}</span>
                             <span class="mono muted" style="font-size:10px;">${esc(a.category)}</span>
                             <span class="muted mono" style="font-size:10px;margin-left:auto;">${esc(fmtIst(a.timestamp))}</span>
                           </div>
                           <div style="font-weight:600;font-size:12.5px;margin-top:4px;">${esc(a.title)}</div>
                           <div class="muted" style="font-size:11.5px;margin-top:2px;">${esc(a.message)}</div>
                           ${
                             a.acknowledged
                               ? `<div class="muted" style="font-size:10px;margin-top:4px;">Acknowledged</div>`
                               : `<button class="btn btn-outline btn-sm" style="margin-top:6px;" type="button" data-alert-ack="${esc(a.id)}">Acknowledge</button>`
                           }
                         </div>`,
                     )
                     .join("")}
                 </div>`
          }
        </section>
      </div>

      <!-- Scan History -->
      <section class="panel cc-section">
        <div class="panel-head">
          <h2 class="panel-title">Persistent Scan History</h2>
          <span class="muted" style="font-size:11px;">${history.length} recent run(s)</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Scan ID</th>
                <th>Trigger</th>
                <th>Status</th>
                <th>Mode</th>
                <th>Duration</th>
                <th>Summary</th>
                <th>Time (IST)</th>
              </tr>
            </thead>
            <tbody>
              ${
                history.length === 0
                  ? `<tr><td colspan="7" class="muted">No scans recorded yet. Click <strong>RUN NOW</strong> or <strong>START</strong> above.</td></tr>`
                  : history
                      .map(
                        (h) => `
                          <tr>
                            <td class="mono" style="font-size:11px;">${esc(h.scanId)}</td>
                            <td><span class="badge cyan">${esc(h.trigger)}</span></td>
                            <td><span class="badge ${statusBadge(h.status)}">${esc(h.status)}</span></td>
                            <td class="mono">${esc(String(h.dataMode || "auto").toUpperCase())}</td>
                            <td class="mono">${esc(h.durationMs)}ms</td>
                            <td style="font-size:12px;">${esc(h.summary)}</td>
                            <td class="muted mono" style="font-size:11px;">${esc(fmtIst(h.completedAt))}</td>
                          </tr>`,
                      )
                      .join("")
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// 3. REPORTS VIEW (DAILY / WEEKLY / MONTHLY)
// ---------------------------------------------------------------------------

export function renderReportsView(state) {
  const period = state.reportsPeriod || "daily";
  const r = state.activeReport;
  const s = state.schedulerStatus;
  const alerts = state.systemAlerts || [];

  return `
    <div class="cc-wrap">
      <section class="panel cc-section">
        <div class="panel-head">
          <div>
            <div class="cc-kicker">PLAIN-ENGLISH REPORTING · VIRTUAL INR PERFORMANCE</div>
            <h1 class="panel-title" style="font-size:18px;margin-top:2px;">Daily, Weekly &amp; Monthly Intelligence Reports</h1>
          </div>
          <div class="cc-period-tabs" style="flex-wrap:wrap;">
            ${["daily", "weekly", "monthly"]
              .map(
                (p) =>
                  `<button type="button" class="btn btn-sm ${period === p ? "btn-primary" : "btn-outline"}" data-rep-period="${p}">${p[0].toUpperCase() + p.slice(1)}</button>`,
              )
              .join("")}
            <button type="button" class="btn btn-outline btn-sm" id="rep-copy-btn">Copy Report</button>
            <button type="button" class="btn btn-outline btn-sm" id="rep-csv-btn">Export CSV</button>
            <button type="button" class="btn btn-outline btn-sm" data-auto-nav="boardroom">Boardroom →</button>
          </div>
        </div>

        ${
          !r
            ? `<div class="cc-empty">Report data could not be loaded right now. Check backend connectivity in Ops.</div>`
            : `
              <p class="cc-report-summary" style="font-size:14px;">${esc(r.summary)}</p>
              <div class="auto-kpi-grid" style="margin-bottom:14px;">
                <div class="cc-kpi panel">
                  <div class="cc-kpi-lbl">8-Engine Checks</div>
                  <div class="cc-kpi-val">${r.metrics?.checksRun ?? 0}</div>
                  <div class="cc-kpi-hint">During ${esc(period)} window</div>
                </div>
                <div class="cc-kpi panel">
                  <div class="cc-kpi-lbl">Executed Paper Trades</div>
                  <div class="cc-kpi-val">${r.metrics?.executedPaperTrades ?? 0}</div>
                  <div class="cc-kpi-hint">Rejected safely: ${r.metrics?.rejectedCount ?? 0}</div>
                </div>
                <div class="cc-kpi panel">
                  <div class="cc-kpi-lbl">Virtual Portfolio Equity</div>
                  <div class="cc-kpi-val">${esc(r.metrics?.currentEquityFormatted || formatInr(1_000_000))}</div>
                  <div class="cc-kpi-hint">Charges: ${esc(r.metrics?.periodChargesFormatted || formatInr(0))}</div>
                </div>
                <div class="cc-kpi panel">
                  <div class="cc-kpi-lbl">Scanner Runs</div>
                  <div class="cc-kpi-val">${s?.successfulScans ?? 0} / ${s?.totalScans ?? 0}</div>
                  <div class="cc-kpi-hint">Failed: ${s?.failedScans ?? 0} · Alerts: ${alerts.length}</div>
                </div>
              </div>

              <div class="cc-two-col">
                <div class="panel cc-section">
                  <h2 class="panel-title" style="margin-bottom:8px;">Engine Health &amp; Issues</h2>
                  ${
                    (r.engineIssues || []).length === 0
                      ? `<p class="muted" style="font-size:12.5px;margin:0;">No critical engine errors reported in this window.</p>`
                      : `<ul class="cc-next-list">${r.engineIssues
                          .map((x) =>
                            typeof x === "string"
                              ? `<li>${esc(x)}</li>`
                              : `<li><strong>${esc(x.name || x.id)}</strong> (${esc(x.status)} · ${esc(x.errorCount ?? 0)} error(s)): ${esc(x.lastError || "Check Operations & Diagnostics")}</li>`,
                          )
                          .join("")}</ul>`
                  }
                </div>
                <div class="panel cc-section">
                  <h2 class="panel-title" style="margin-bottom:8px;">Why Opportunities Were Rejected</h2>
                  ${
                    (r.metrics?.rejectedReasons || []).length === 0
                      ? `<p class="muted" style="font-size:12.5px;margin:0;">No rejected opportunities recorded in this window.</p>`
                      : `<ul class="cc-next-list">${r.metrics.rejectedReasons
                          .map((x) =>
                            typeof x === "string"
                              ? `<li>${esc(x)}</li>`
                              : `<li><strong>${esc(x.symbol || "Candidate")}</strong>: ${esc(x.reason || "Blocked by safety rule")}</li>`,
                          )
                          .join("")}</ul>`
                  }
                </div>
              </div>

              <div class="muted" style="font-size:11px;margin-top:12px;">
                ${esc(r.disclaimer || "Virtual paper trading only. Past or simulated performance never guarantees future profit.")}
              </div>
            `
        }
      </section>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// 4. DEDICATED ALERTS VIEW (Filterable History & Acknowledgement)
// ---------------------------------------------------------------------------

export function renderAlertsView(state) {
  const alerts = state.systemAlerts || [];
  const sevFilter = state.alertSeverityFilter || "ALL";
  const catFilter = state.alertCategoryFilter || "ALL";
  const unread = state.unreadAlertCount ?? alerts.filter((a) => !a.acknowledged).length;
  const categories = [
    "ALL",
    "KILL_SWITCH",
    "RISK_WARNING",
    "DAILY_DRAWDOWN_WARNING",
    "ORDER_REJECTION",
    "PROVIDER_OUTAGE",
    "STALE_DATA",
    "SCANNER_FAILURE",
    "ENGINE_FAILURE",
    "BACKUP_FAILURE",
    "SCHEDULER_RECOVERY",
    "PAPER_DECISION",
  ];

  return `
    <div class="cc-wrap">
      <section class="panel cc-section">
        <div class="panel-head">
          <div>
            <div class="cc-kicker">SYSTEM &amp; RISK NOTIFICATIONS · PERSISTED HISTORY</div>
            <h1 class="panel-title" style="font-size:18px;margin-top:2px;">Alerts &amp; Audit Notifications (${unread} unread)</h1>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <button class="btn btn-outline btn-sm" type="button" id="alerts-ack-all-btn" ${unread === 0 ? "disabled" : ""}>Ack All</button>
            <button class="btn btn-outline btn-sm" type="button" data-auto-nav="automation">Automation →</button>
          </div>
        </div>

        <div class="auto-inline-form" style="margin-bottom:12px;">
          <div class="cc-period-tabs">
            ${["ALL", "CRITICAL", "WARN", "INFO"]
              .map(
                (sv) =>
                  `<button type="button" class="btn btn-sm ${sevFilter === sv ? "btn-primary" : "btn-outline"}" data-alert-sev="${sv}">${sv}</button>`,
              )
              .join("")}
          </div>
          <select id="alert-cat-filter" class="compact-select" aria-label="Filter alerts by category">
            ${categories
              .map((c) => `<option value="${c}" ${catFilter === c ? "selected" : ""}>${c}</option>`)
              .join("")}
          </select>
        </div>

        ${
          alerts.length === 0
            ? `<div class="cc-empty">No alerts match the current filter. Critical risk events, kill-switch blocks, provider outages, stale data, backup failures, and order rejections appear here automatically.</div>`
            : `<div class="auto-alert-list" style="max-height:560px;">
                 ${alerts
                   .map(
                     (a) => `
                       <div class="auto-alert-item ${a.acknowledged ? "acked" : ""}">
                         <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                           <span class="badge ${alertBadge(a.severity)}">${esc(a.severity)}</span>
                           <span class="mono muted" style="font-size:10px;">${esc(a.category)}</span>
                           ${a.symbol ? `<span class="badge cyan mono">${esc(a.symbol)}</span>` : ""}
                           <span class="muted mono" style="font-size:10px;margin-left:auto;">${esc(fmtIst(a.timestamp))}</span>
                         </div>
                         <div style="font-weight:600;font-size:13px;margin-top:5px;">${esc(a.title)}</div>
                         <div class="muted" style="font-size:12px;margin-top:2px;">${esc(a.message)}</div>
                         ${
                           a.acknowledged
                             ? `<div class="muted" style="font-size:10.5px;margin-top:5px;">Acknowledged</div>`
                             : `<button class="btn btn-outline btn-sm" style="margin-top:6px;" type="button" data-alert-ack="${esc(a.id)}">Acknowledge</button>`
                         }
                       </div>`,
                   )
                   .join("")}
               </div>`
        }
      </section>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// EVENT BINDINGS
// ---------------------------------------------------------------------------

export function bindAutomationViewEvents({ state, api, navigate, toast, reload }) {
  document.querySelectorAll("[data-auto-nav]").forEach((btn) =>
    btn.addEventListener("click", () => navigate(btn.dataset.autoNav)),
  );

  // Watchlist events
  document.getElementById("wl-refresh-btn")?.addEventListener("click", () => reload());
  document.getElementById("wl-link-symbol")?.addEventListener("change", async (e) => {
    state.researchLinkSymbol = e.target.value;
    await reload();
  });
  document.getElementById("wl-add-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const symbol = document.getElementById("wl-add-select")?.value;
    if (!symbol) return;
    try {
      await api("/api/omniverse/india/watchlist", {
        method: "POST",
        body: JSON.stringify({ symbol }),
      });
      toast(`Added ${symbol} to watchlist.`, "success");
      await reload();
    } catch (err) {
      toast(err.message, "error");
    }
  });
  document.querySelectorAll("[data-wl-remove]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      const symbol = btn.dataset.wlRemove;
      try {
        await api(`/api/omniverse/india/watchlist/${encodeURIComponent(symbol)}`, {
          method: "DELETE",
        });
        toast(`Removed ${symbol} from watchlist.`, "info");
        await reload();
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );

  // Scheduler controls
  const schedControl = async (action, confirmMsg) => {
    if (confirmMsg && !window.confirm(confirmMsg)) return;
    try {
      const res = await api("/api/omniverse/scheduler/control", {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      toast(res.message || `Scheduler ${action} completed.`, "success");
      await reload();
    } catch (err) {
      toast(err.message, "error");
    }
  };
  document.getElementById("sched-start-btn")?.addEventListener("click", () =>
    schedControl("start", "Start the backend 24/7 market scanner? Only paper/virtual checks run — zero real money."),
  );
  document.getElementById("sched-pause-btn")?.addEventListener("click", () => schedControl("pause"));
  document.getElementById("sched-resume-btn")?.addEventListener("click", () => schedControl("resume"));
  document.getElementById("sched-stop-btn")?.addEventListener("click", () =>
    schedControl("stop", "Stop the automated market scanner now?"),
  );

  document.getElementById("sched-run-now-btn")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const dataMode = document.getElementById("sched-run-mode")?.value || "auto";
    btn.disabled = true;
    btn.textContent = "Scanning Markets…";
    try {
      const res = await api("/api/omniverse/scheduler/run-now", {
        method: "POST",
        body: JSON.stringify({ dataMode }),
      });
      toast(res.scan?.summary || res.reason || "Scan complete.", res.ok ? "success" : "info");
      await reload();
    } catch (err) {
      toast(err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "RUN NOW (All Markets)";
    }
  });

  document.getElementById("sched-config-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await api("/api/omniverse/scheduler/config", {
        method: "PATCH",
        body: JSON.stringify({
          indiaIntervalSec: Number(document.getElementById("sched-cfg-india")?.value || 300),
          globalIntervalSec: Number(document.getElementById("sched-cfg-global")?.value || 900),
          cryptoIntervalSec: Number(document.getElementById("sched-cfg-crypto")?.value || 180),
          dataMode: document.getElementById("sched-cfg-mode")?.value || "auto",
        }),
      });
      toast("Scheduler settings saved.", "success");
      await reload();
    } catch (err) {
      toast(err.message, "error");
    }
  });

  document.querySelectorAll("[data-alert-ack]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      try {
        await api(`/api/omniverse/alerts/${encodeURIComponent(btn.dataset.alertAck)}/ack`, { method: "POST" });
        await reload();
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );

  document.getElementById("alerts-ack-all-btn")?.addEventListener("click", async () => {
    try {
      const res = await api("/api/omniverse/alerts/ack-all", { method: "POST" });
      toast(`Acknowledged ${res.acknowledgedCount || 0} alert(s).`, "success");
      await reload();
    } catch (err) {
      toast(err.message, "error");
    }
  });

  // Reports events
  document.querySelectorAll("[data-rep-period]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      state.reportsPeriod = btn.dataset.repPeriod;
      await reload();
    }),
  );

  document.querySelectorAll("[data-alert-sev]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      state.alertSeverityFilter = btn.dataset.alertSev;
      await reload();
    }),
  );

  document.getElementById("alert-cat-filter")?.addEventListener("change", async (e) => {
    state.alertCategoryFilter = e.target.value;
    await reload();
  });

  document.getElementById("rep-csv-btn")?.addEventListener("click", async () => {
    const period = state.reportsPeriod || "daily";
    try {
      const res = await fetch(`/api/omniverse/reports/export.csv?period=${encodeURIComponent(period)}`, {
        credentials: "same-origin",
      });
      if (!res.ok) throw new Error(`Export failed (HTTP ${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `omniverse-${period}-paper-report.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast(`Exported ${period} CSV report.`, "success");
    } catch (err) {
      toast(err.message, "error");
    }
  });

  document.getElementById("rep-copy-btn")?.addEventListener("click", async () => {
    const r = state.activeReport;
    if (!r) return;
    const text = [
      `OMNIVERSE TRADING — ${String(state.reportsPeriod || "daily").toUpperCase()} REPORT`,
      `Summary: ${r.summary}`,
      `Checks run: ${r.metrics?.checksRun ?? 0}`,
      `Paper trades: ${r.metrics?.executedPaperTrades ?? 0}`,
      `Rejected safely: ${r.metrics?.rejectedCount ?? 0}`,
      `Equity: ${r.metrics?.currentEquityFormatted || "₹10,00,000.00"}`,
      `Charges: ${r.metrics?.periodChargesFormatted || "₹0.00"}`,
      `Disclaimer: ${r.disclaimer}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      toast("Report copied to clipboard.", "success");
    } catch {
      toast("Clipboard unavailable in this browser context.", "info");
    }
  });
}
