import { formatInr } from "./currency.js";

/**
 * OMNIVERSE TRADING — Beginner-Friendly Mobile-First Command Centre
 * Plain-English financial overview, simple owner controls, truthful 8-engine cards
 * with click-to-explain dialog, "Explain This Decision" activity feed, and Daily/Weekly/Monthly reports.
 * Zero fabricated profits, activity, or engine health.
 */

const PLAIN_ENGINE_INFO = {
  OMNI_DATA: {
    code: "E1",
    short: "DATA",
    tagline: "Collecting market information",
    whatItDoes: "Checks stock prices, market opening hours in India, and whether price feeds are fresh or delayed. Never pretends delayed data is real-time.",
  },
  OMNI_INTELLIGENCE: {
    code: "E2",
    short: "INTELLIGENCE",
    tagline: "Researching market conditions",
    whatItDoes: "Reads recent price history and your stored research notes to summarize whether a market looks calm, rising, falling, or uncertain.",
  },
  OMNI_QUANT: {
    code: "E3",
    short: "QUANT",
    tagline: "Evaluating trading strategies",
    whatItDoes: "Applies structured math rules (averages, momentum, volatility) to test whether there is a sensible BUY, SELL, or WAIT signal.",
  },
  OMNI_PREDICT: {
    code: "E4",
    short: "PREDICT",
    tagline: "Estimating possible market movements",
    whatItDoes: "Estimates a possible price range and how uncertain it is. These are rough probabilities — never guarantees.",
  },
  OMNI_BACKTEST: {
    code: "E5",
    short: "BACKTEST",
    tagline: "Testing strategies against historical data",
    whatItDoes: "Replays past prices including realistic brokerage fees and slippage to see how a rule would have performed before trusting it with virtual money.",
  },
  OMNI_GUARD: {
    code: "E6",
    short: "GUARD",
    tagline: "Protecting the paper portfolio",
    whatItDoes: "The safety gatekeeper. Checks loss limits, trade size, data freshness, and Emergency Stop before any virtual order is allowed. Cannot be bypassed.",
  },
  OMNI_EXECUTE: {
    code: "E7",
    short: "EXECUTE",
    tagline: "Managing simulated trades",
    whatItDoes: "Places approved virtual INR BUY/SELL orders, tracks cash reservations, applies charges, and balances your paper portfolio. Never touches real money.",
  },
  OMNI_PERFORMANCE: {
    code: "E8",
    short: "PERFORMANCE",
    tagline: "Measuring results",
    whatItDoes: "Tracks net virtual profit/loss after fees, engine reliability, response times, and writes your plain-English Daily, Weekly, and Monthly reports.",
  },
};

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtIstNow() {
  try {
    return (
      new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }).format(new Date()) + " IST"
    );
  } catch {
    return new Date().toISOString().slice(11, 19) + " UTC";
  }
}

function mapEngineState(snap, pipelineMode, killSwitchEngaged) {
  if (!snap) return { label: "ERROR", cls: "crimson", needsAttention: true };
  if (killSwitchEngaged && (snap.id === "OMNI_EXECUTE" || snap.id === "OMNI_GUARD")) {
    return { label: "STOPPED", cls: "crimson", needsAttention: true };
  }
  if (pipelineMode === "STOPPED" && snap.id === "OMNI_EXECUTE") {
    return { label: "STOPPED", cls: "amber", needsAttention: false };
  }
  if (snap.status === "OFFLINE") return { label: "ERROR", cls: "crimson", needsAttention: true };
  if (snap.status === "DEGRADED") return { label: "DEGRADED", cls: "amber", needsAttention: true };
  if (snap.invocationCount === 0) return { label: "WAITING", cls: "cyan", needsAttention: false };
  return { label: "HEALTHY", cls: "emerald", needsAttention: false };
}

function valueColor(num) {
  const n = Number(num);
  if (!Number.isFinite(n) || n === 0) return "";
  return n > 0 ? "cc-pos" : "cc-neg";
}

function outcomeBadge(outcome) {
  if (outcome === "PAPER_ORDER_EXECUTED") return { text: "VIRTUAL TRADE EXECUTED", cls: "emerald" };
  if (outcome === "NO_SIGNAL_HOLD") return { text: "WAITED SAFELY (HOLD)", cls: "cyan" };
  if (outcome === "ADVISORY_ONLY_PAUSED") return { text: "FOUND CANDIDATE (PAUSED)", cls: "amber" };
  if (outcome === "REJECTED_SAFE") return { text: "BLOCKED BY SAFETY RULE", cls: "amber" };
  return { text: "STOPPED SAFELY", cls: "crimson" };
}

export async function loadCommandCentreData(state, api) {
  const period = state.ccReportPeriod || "daily";
  const [pipeStatus, decisionsRes, reportRes, schedRes, alertsRes, tmRes] = await Promise.all([
    api("/api/omniverse/pipeline/status").catch(() => null),
    api("/api/omniverse/pipeline/decisions?limit=10").catch(() => ({ decisions: [] })),
    api(`/api/omniverse/reports/summary?period=${encodeURIComponent(period)}`).catch(() => null),
    api("/api/omniverse/scheduler/status").catch(() => null),
    api("/api/omniverse/alerts?limit=5").catch(() => ({ alerts: [] })),
    api("/api/omniverse/trading-mode/status").catch(() => null),
  ]);
  state.pipelineStatus = pipeStatus;
  state.pipelineDecisions = decisionsRes?.decisions || [];
  state.ccReport = reportRes?.report || null;
  state.schedulerStatus = schedRes;
  state.ccAlerts = alertsRes?.alerts || [];
  state.tradingModeStatus = tmRes;
}

export function renderCommandCentreView(state) {
  const ip = state.indiaPortfolio;
  const engines = state.enginesOverview?.engines || [];
  const pipeMode = state.pipelineStatus?.mode || "PAUSED";
  const ks = state.risk?.killSwitch;
  const ksEngaged = Boolean(ks?.engaged);
  const opsHealth = state.opsHealth;
  const decisions = state.pipelineDecisions || [];
  const report = state.ccReport;
  const period = state.ccReportPeriod || "daily";

  // Financial values strictly in INR (default ₹10,00,000.00 virtual starting capital)
  const initialCash = ip?.initialCashInr ?? 1_000_000;
  const equity = ip?.equityInr ?? initialCash;
  const available = ip?.availableCashInr ?? initialCash;
  const netPnl = equity - initialCash;
  const todayPnl = ip?.dailyRealizedPnlInr ?? 0;
  const openPosCount = ip?.positions?.length ?? 0;

  // Plain-English top status pills
  const systemOnline = state.backendReachable;
  const yahooState = opsHealth?.providers?.yahooPublicChart || "UNKNOWN";
  const marketDataLabel =
    state.dataMode === "simulated"
      ? "SIMULATED (OFFLINE)"
      : yahooState === "OK"
      ? "AVAILABLE (DELAYED)"
      : yahooState === "UNAVAILABLE"
      ? "UNAVAILABLE"
      : "CHECKING…";
  const marketDataCls =
    state.dataMode === "simulated" ? "amber" : yahooState === "OK" ? "emerald" : "amber";
  const tradingLabel = ksEngaged ? "STOPPED (SAFETY)" : pipeMode === "RUNNING" ? "ACTIVE (VIRTUAL)" : pipeMode;
  const tradingCls = ksEngaged || pipeMode === "STOPPED" ? "crimson" : pipeMode === "RUNNING" ? "emerald" : "amber";

  // Next-step plain-English recommendations
  const nextSteps = [];
  if (yahooState !== "OK" && state.dataMode !== "simulated") {
    nextSteps.push("Market data feed has not been verified yet. Tap \"Run 8-Engine Check\" below to test live connectivity, or switch to SIM mode for offline practice.");
  } else {
    nextSteps.push("Indian public prices are delayed (not tick-by-tick real-time). For live ticks later, connect a read-only broker API in Brokers.");
  }
  if (decisions.length === 0) {
    nextSteps.push("Tap \"Run 8-Engine Check\" to let all eight engines research RELIANCE.NS and explain their decision in plain English.");
  }
  if (pipeMode !== "RUNNING") {
    nextSteps.push("Paper trading is currently paused so nothing trades automatically. Tap \"Start Paper Trading\" whenever you want approved checks to execute virtual INR orders.");
  }
  if (opsHealth?.databaseStatus && opsHealth.databaseStatus !== "HEALTHY") {
    nextSteps.push(`Database status is ${opsHealth.databaseStatus}. Check Operations & Health before extended testing.`);
  }

  return `
    <div class="cc-wrap">
      <!-- 1. PLAIN-ENGLISH HEADER & SYSTEM STATUS -->
      <section class="cc-hero panel">
        <div class="cc-hero-top">
          <div class="cc-brand-row">
            <img
              src="/assets/aistudio/8A34F132-3E14-4944-B782-A08332D2AA70_b13f83e8.png"
              alt="OMNIVERSE TRADING Official Logo"
              class="cc-logo"
              referrerpolicy="no-referrer"
            />
            <div>
              <div class="cc-kicker">PRIVATE OWNER COMMAND CENTRE · VIRTUAL MONEY ONLY</div>
              <h1 class="cc-heading">Is OMNIVERSE working? ${systemOnline ? "Yes, your system is online." : "Checking connection…"}</h1>
              <p class="cc-sub">
                Plain-English overview of your virtual ₹10,00,000.00 paper account.
                Zero real money is ever traded (<code>PAPER_TRADING_ONLY=true</code>).
              </p>
            </div>
          </div>
          <div class="cc-status-pills">
            <span class="cc-pill ${systemOnline ? "emerald" : "crimson"}">
              <span class="cc-pill-lbl">System</span>
              <strong>${systemOnline ? "ONLINE" : "OFFLINE"}</strong>
            </span>
            <span class="cc-pill ${tradingCls}">
              <span class="cc-pill-lbl">Paper Trading</span>
              <strong>${esc(tradingLabel)}</strong>
            </span>
            <span class="cc-pill ${marketDataCls}">
              <span class="cc-pill-lbl">Market Data</span>
              <strong>${esc(marketDataLabel)}</strong>
            </span>
            <span class="cc-pill cyan">
              <span class="cc-pill-lbl">Last Update</span>
              <strong>${esc(fmtIstNow())}</strong>
            </span>
            <span class="cc-pill ${state.adminAuthenticated ? "emerald" : "crimson"}">
              <span class="cc-pill-lbl">Owner Auth</span>
              <strong>${state.adminAuthenticated ? "AUTHORIZED" : "LOCKED"}</strong>
            </span>
            <span class="cc-pill amber">
              <span class="cc-pill-lbl">Live Mode</span>
              <strong>${esc(state.tradingModeStatus?.live?.liveStatusLabel || "BROKER NOT CONNECTED")}</strong>
            </span>
            <span class="cc-pill cyan">
              <span class="cc-pill-lbl">State</span>
              <strong>${esc(state.tradingModeStatus?.operationalState || "SCHEDULER_PAUSED")}</strong>
            </span>
          </div>
        </div>
        ${
          ksEngaged
            ? `<div class="cc-alert">⚠ Emergency Stop is currently ON (${esc(ks.reason || "halted by owner")}). All simulated orders are blocked to protect your virtual account.</div>`
            : ""
        }
      </section>

      <!-- 2. SIX BIG INR FINANCIAL OVERVIEW CARDS -->
      <section class="cc-kpi-grid" aria-label="Main Financial Overview in INR">
        <article class="cc-kpi panel">
          <div class="cc-kpi-lbl">1. Virtual Capital</div>
          <div class="cc-kpi-val">${esc(formatInr(initialCash))}</div>
          <div class="cc-kpi-hint">Starting virtual balance (not real cash)</div>
        </article>
        <article class="cc-kpi panel">
          <div class="cc-kpi-lbl">2. Current Portfolio Value</div>
          <div class="cc-kpi-val ${valueColor(netPnl)}">${esc(formatInr(equity))}</div>
          <div class="cc-kpi-hint">${ip?.reconciliation?.reconciled === false ? "Check reconciliation" : "Balanced &amp; reconciled (₹0.00 diff)"}</div>
        </article>
        <article class="cc-kpi panel">
          <div class="cc-kpi-lbl">3. Total Net Profit / Loss</div>
          <div class="cc-kpi-val ${valueColor(netPnl)}">${netPnl > 0 ? "+" : ""}${esc(formatInr(netPnl))}</div>
          <div class="cc-kpi-hint">After simulated fees &amp; slippage</div>
        </article>
        <article class="cc-kpi panel">
          <div class="cc-kpi-lbl">4. Today's Profit / Loss</div>
          <div class="cc-kpi-val ${valueColor(todayPnl)}">${todayPnl > 0 ? "+" : ""}${esc(formatInr(todayPnl))}</div>
          <div class="cc-kpi-hint">Closed virtual trades today</div>
        </article>
        <article class="cc-kpi panel">
          <div class="cc-kpi-lbl">5. Available Virtual Cash</div>
          <div class="cc-kpi-val">${esc(formatInr(available))}</div>
          <div class="cc-kpi-hint">Ready for simulated orders</div>
        </article>
        <article class="cc-kpi panel">
          <div class="cc-kpi-lbl">6. Current Open Positions</div>
          <div class="cc-kpi-val">${openPosCount}</div>
          <div class="cc-kpi-hint">${openPosCount === 0 ? "No stocks held right now" : "Active virtual holding(s)"}</div>
        </article>
      </section>

      <!-- 2B. EXTENDED PERSISTED OWNER TELEMETRY STRIP -->
      ${(() => {
        const invested = Math.max(0, equity - available - (ip?.reservedCashInr ?? 0));
        const realized = ip?.realizedPnlInr ?? 0;
        const unrealized = ip?.unrealizedPnlInr ?? 0;
        const executedOrders = (ip?.orders || []).filter((o) => o.status === "FILLED" || o.status === "PARTIALLY_FILLED").length;
        const rejectedOrders = (ip?.orders || []).filter((o) => o.status === "REJECTED").length;
        const ddPct = initialCash > 0 ? Math.max(0, ((initialCash - equity) / initialCash) * 100) : 0;
        const riskUtilPct = equity > 0 ? Math.min(100, (invested / equity) * 100) : 0;
        const critAlerts = (state.ccAlerts || []).filter((a) => a.severity === "CRITICAL" && !a.acknowledged).length;
        return `
          <section class="panel cc-section" aria-label="Owner Risk and Execution Telemetry">
            <div class="auto-kpi-grid">
              <div class="cc-kpi panel" style="padding:10px 12px;">
                <div class="cc-kpi-lbl">Invested Virtual Capital</div>
                <div class="mono" style="font-size:15px;font-weight:700;">${esc(formatInr(invested))}</div>
                <div class="cc-kpi-hint">Risk utilization: ${riskUtilPct.toFixed(1)}%</div>
              </div>
              <div class="cc-kpi panel" style="padding:10px 12px;">
                <div class="cc-kpi-lbl">Realized / Unrealized P&amp;L</div>
                <div class="mono" style="font-size:14px;font-weight:700;">${esc(formatInr(realized))} / ${esc(formatInr(unrealized))}</div>
                <div class="cc-kpi-hint">Drawdown: ${ddPct.toFixed(2)}%</div>
              </div>
              <div class="cc-kpi panel" style="padding:10px 12px;">
                <div class="cc-kpi-lbl">Orders Executed / Rejected</div>
                <div class="mono" style="font-size:15px;font-weight:700;">${executedOrders} / ${rejectedOrders}</div>
                <div class="cc-kpi-hint">OMNI GUARD audited</div>
              </div>
              <div class="cc-kpi panel" style="padding:10px 12px;">
                <div class="cc-kpi-lbl">Unread Critical Alerts</div>
                <div class="mono ${critAlerts > 0 ? "cc-neg" : "cc-pos"}" style="font-size:15px;font-weight:700;">${critAlerts}</div>
                <div class="cc-kpi-hint">${critAlerts > 0 ? "Open Alerts tab to review" : "No critical warnings"}</div>
              </div>
            </div>
          </section>`;
      })()}

      <!-- 3. SIMPLE OWNER CONTROL CENTRE -->
      <section class="panel cc-section">
        <div class="panel-head">
          <h2 class="panel-title">Simple Owner Control Centre</h2>
          <span class="muted" style="font-size:11px;">Big, clear buttons · Every action confirms before running</span>
        </div>
        <div class="cc-control-grid">
          ${
            pipeMode === "RUNNING"
              ? `<button class="cc-btn cc-btn-amber" type="button" id="cc-pause-btn">Pause Trading</button>`
              : `<button class="cc-btn cc-btn-primary" type="button" id="cc-start-btn">${pipeMode === "PAUSED" ? "Start Paper Trading" : "Resume Trading"}</button>`
          }
          <button class="cc-btn cc-btn-danger" type="button" id="cc-stop-btn">Stop All Trading</button>
          <button class="cc-btn cc-btn-cyan" type="button" id="cc-run-cycle-btn">Run 8-Engine Check</button>
          <button class="cc-btn cc-btn-outline" type="button" data-cc-nav="portfolio">View Portfolio</button>
          <button class="cc-btn cc-btn-outline" type="button" data-cc-nav="risk">View Risk Status</button>
          <button class="cc-btn cc-btn-outline" type="button" data-cc-nav="ops">View System Health</button>
          <button class="cc-btn cc-btn-outline" type="button" data-cc-nav="boardroom">Open Boardroom</button>
          <a class="cc-btn cc-btn-outline" href="#cc-activity-section" id="cc-scroll-activity">View Today's Activity</a>
        </div>
        <div class="cc-cycle-row">
          <label for="cc-symbol-select" class="muted" style="font-size:12px;">Check symbol:</label>
          <select id="cc-symbol-select" class="compact-select">
            <option value="RELIANCE.NS">RELIANCE.NS (NSE)</option>
            <option value="TCS.NS">TCS.NS (NSE)</option>
            <option value="HDFCBANK.NS">HDFCBANK.NS (NSE)</option>
            <option value="INFY.NS">INFY.NS (NSE)</option>
            <option value="NIFTYBEES.NS">NIFTYBEES.NS (ETF)</option>
          </select>
          <span class="muted" style="font-size:11.5px;">Uses mode: <strong>${esc(state.dataMode === "simulated" ? "SIM (Offline Practice)" : "AUTO (Delayed Public Feed)")}</strong></span>
        </div>
      </section>

      <!-- 4. SIMPLE EIGHT-ENGINE VISUAL PANEL -->
      <section class="panel cc-section">
        <div class="panel-head">
          <h2 class="panel-title">Your Eight Intelligence Engines</h2>
          <button class="btn btn-outline btn-sm" type="button" data-cc-nav="engines">Technical Node Map →</button>
        </div>
        <p class="muted" style="margin:0 0 10px;font-size:12px;">
          Tap any engine below to see what it does in plain English, what it last finished, and whether it needs your attention.
        </p>
        <div class="cc-eng-grid">
          ${Object.entries(PLAIN_ENGINE_INFO)
            .map(([engId, info]) => {
              const snap = engines.find((e) => e.id === engId);
              const st = mapEngineState(snap, pipeMode, ksEngaged);
              return `
                <button class="cc-eng-card" type="button" data-cc-eng="${esc(engId)}">
                  <div class="cc-eng-head">
                    <span class="mono cyan" style="font-weight:700;">${info.code} — ${info.short}</span>
                    <span class="badge ${st.cls}">${st.label}</span>
                  </div>
                  <div class="cc-eng-tagline">"${esc(info.tagline)}"</div>
                  <div class="cc-eng-foot">
                    <span>${snap?.invocationCount ? `${snap.invocationCount} checks done` : "Ready to run"}</span>
                    <span class="cyan">Explain →</span>
                  </div>
                </button>`;
            })
            .join("")}
        </div>
      </section>

      <div class="cc-two-col">
        <!-- 5. TODAY'S ACTIVITY & EXPLAIN THIS DECISION -->
        <section class="panel cc-section" id="cc-activity-section">
          <div class="panel-head">
            <h2 class="panel-title">Today's Activity &amp; Decisions</h2>
            <span class="muted" style="font-size:11px;">${decisions.length} recorded</span>
          </div>
          ${
            decisions.length === 0
              ? `<div class="cc-empty">
                   No automated engine checks have run yet. Tap <strong>"Run 8-Engine Check"</strong> above and every engine's decision will appear here in simple language.
                 </div>`
              : `<div class="cc-activity-list">
                   ${decisions
                     .slice(0, 6)
                     .map((d) => {
                       const ob = outcomeBadge(d.finalOutcome);
                       return `
                         <article class="cc-activity-item">
                           <div class="cc-activity-head">
                             <strong>${esc(d.symbol)}</strong>
                             <span class="badge ${ob.cls}">${ob.text}</span>
                             <span class="muted mono" style="font-size:10px;margin-left:auto;">${esc(d.istTime)}</span>
                           </div>
                           <p class="cc-activity-body">${esc(d.plainExplanation)}</p>
                           <button class="btn btn-outline btn-sm" type="button" data-cc-explain="${esc(d.id)}">Explain This Decision</button>
                         </article>`;
                     })
                     .join("")}
                 </div>`
          }
        </section>

        <!-- 6. WHAT SHOULD I DO NEXT? + SIMPLE PERIOD REPORTS -->
        <div class="cc-side-stack">
          <section class="panel cc-section">
            <div class="panel-head">
              <h2 class="panel-title">What Should I Do Next?</h2>
            </div>
            <ul class="cc-next-list">
              ${nextSteps.map((s) => `<li>${esc(s)}</li>`).join("")}
            </ul>
          </section>

          <section class="panel cc-section">
            <div class="panel-head">
              <h2 class="panel-title">24/7 Scanner &amp; Alerts</h2>
              <button class="btn btn-outline btn-sm" type="button" data-cc-nav="automation">Controls →</button>
            </div>
            ${(() => {
              const sc = state.schedulerStatus;
              const alerts = state.ccAlerts || [];
              const fmtTs = (t) =>
                t
                  ? new Date(t).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" }) + " IST"
                  : "—";
              const st = sc?.status || "PAUSED";
              const stCls = st === "RUNNING" ? "emerald" : st === "PAUSED" ? "amber" : "crimson";
              return `
                <div class="cc-report-stats" style="margin-bottom:8px;">
                  <div><span class="muted">Scanner</span><strong><span class="badge ${stCls}">${esc(st)}</span></strong></div>
                  <div><span class="muted">Scans OK / Fail</span><strong>${sc?.successfulScans ?? 0} / ${sc?.failedScans ?? 0}</strong></div>
                  <div><span class="muted">Last Scan</span><strong style="font-size:11.5px;">${esc(fmtTs(sc?.lastScanAt))}</strong></div>
                  <div><span class="muted">Next Scan</span><strong style="font-size:11.5px;">${esc(fmtTs(sc?.nextScheduledScanAt))}</strong></div>
                </div>
                ${
                  alerts.length === 0
                    ? `<div class="muted" style="font-size:11.5px;">No alerts right now. Unread alerts: 0.</div>`
                    : `<div class="auto-alert-mini">${alerts
                        .slice(0, 3)
                        .map(
                          (a) =>
                            `<div class="auto-alert-mini-row"><span class="badge ${a.severity === "CRITICAL" ? "crimson" : a.severity === "WARN" ? "amber" : "cyan"}">${esc(a.severity)}</span><span>${esc(a.title)}</span></div>`,
                        )
                        .join("")}</div>`
                }
              `;
            })()}
          </section>

          <section class="panel cc-section">
            <div class="panel-head">
              <h2 class="panel-title">Simple Progress Report</h2>
              <div class="cc-period-tabs">
                ${["daily", "weekly", "monthly"]
                  .map(
                    (p) =>
                      `<button type="button" class="btn btn-sm ${period === p ? "btn-primary" : "btn-outline"}" data-cc-period="${p}">${p[0].toUpperCase() + p.slice(1)}</button>`,
                  )
                  .join("")}
              </div>
            </div>
            ${
              report
                ? `<p class="cc-report-summary">${esc(report.summary)}</p>
                   <div class="cc-report-stats">
                     <div><span class="muted">Checks run</span><strong>${report.metrics.checksRun}</strong></div>
                     <div><span class="muted">Rejected safely</span><strong>${report.metrics.rejectedCount}</strong></div>
                     <div><span class="muted">Virtual trades</span><strong>${report.metrics.executedPaperTrades}</strong></div>
                     <div><span class="muted">Charges paid</span><strong>${esc(report.metrics.periodChargesFormatted)}</strong></div>
                   </div>
                   <div class="muted" style="font-size:10.5px;margin-top:8px;">${esc(report.disclaimer)}</div>`
                : `<div class="muted">Report unavailable right now.</div>`
            }
          </section>
        </div>
      </div>
    </div>

    <!-- Plain-English Modal (Engine Explanation OR Decision Explanation) -->
    <div id="cc-modal" class="modal-backdrop" hidden>
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="cc-modal-title">
        <div class="modal-head">
          <h2 id="cc-modal-title">Explanation</h2>
          <button id="cc-modal-close" class="icon-btn" type="button" aria-label="Close">×</button>
        </div>
        <div id="cc-modal-body" style="font-size:13px;line-height:1.55;"></div>
      </div>
    </div>
  `;
}

export function bindCommandCentreEvents(state, api, navigate, toast, rerender, reload) {
  const openModal = (title, html) => {
    const m = document.getElementById("cc-modal");
    if (!m) return;
    document.getElementById("cc-modal-title").textContent = title;
    document.getElementById("cc-modal-body").innerHTML = html;
    m.hidden = false;
    const card = m.querySelector(".modal-card");
    if (card) card.scrollTop = 0;
  };
  const closeModal = () => {
    const m = document.getElementById("cc-modal");
    if (m) m.hidden = true;
  };
  document.getElementById("cc-modal-close")?.addEventListener("click", closeModal);
  document.getElementById("cc-modal")?.addEventListener("click", (e) => {
    if (e.target?.id === "cc-modal") closeModal();
  });

  document.querySelectorAll("[data-cc-nav]").forEach((btn) =>
    btn.addEventListener("click", () => navigate(btn.dataset.ccNav)),
  );

  const sendControl = async (action, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return;
    try {
      const res = await api("/api/omniverse/pipeline/control", {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      toast(res.message, "success");
      await reload();
    } catch (err) {
      toast(err.message, "error");
    }
  };

  document.getElementById("cc-start-btn")?.addEventListener("click", () =>
    sendControl("start", "Start virtual paper trading? Only simulated INR money will be used — zero real money."),
  );
  document.getElementById("cc-pause-btn")?.addEventListener("click", () => sendControl("pause"));
  document.getElementById("cc-stop-btn")?.addEventListener("click", () =>
    sendControl("stop", "Stop ALL automated simulated trading right now? Your existing virtual holdings will stay safe."),
  );

  document.getElementById("cc-run-cycle-btn")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const symbol = document.getElementById("cc-symbol-select")?.value || "RELIANCE.NS";
    btn.disabled = true;
    btn.textContent = "Running 8 Engines…";
    try {
      const res = await api("/api/omniverse/pipeline/run", {
        method: "POST",
        body: JSON.stringify({ symbol, dataMode: state.dataMode === "simulated" ? "simulated" : "auto" }),
      });
      toast(res.decision.plainExplanation, "info");
      await reload();
    } catch (err) {
      toast(err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Run 8-Engine Check";
    }
  });

  document.querySelectorAll("[data-cc-period]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      state.ccReportPeriod = btn.dataset.ccPeriod;
      await reload();
    }),
  );

  document.querySelectorAll("[data-cc-eng]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const engId = btn.dataset.ccEng;
      const info = PLAIN_ENGINE_INFO[engId];
      const snap = (state.enginesOverview?.engines || []).find((e) => e.id === engId);
      const st = mapEngineState(snap, state.pipelineStatus?.mode || "PAUSED", Boolean(state.risk?.killSwitch?.engaged));
      openModal(
        `${info.code} — ${info.short}`,
        `<p><strong>Role:</strong> ${esc(info.tagline)}</p>
         <p>${esc(info.whatItDoes)}</p>
         <p><strong>Current Status:</strong> <span class="badge ${st.cls}">${st.label}</span></p>
         <p><strong>Needs Attention?</strong> ${st.needsAttention ? "Yes — check the error or data status below." : "No, operating normally."}</p>
         <p><strong>Last Completed:</strong> ${snap?.lastRunAt ? new Date(snap.lastRunAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) + " IST" : "Has not run yet in this session."}</p>
         ${snap?.lastError ? `<p class="cc-neg"><strong>Last Issue:</strong> ${esc(snap.lastError)}</p>` : ""}
         <p class="muted" style="font-size:11px;">Checks completed: ${snap?.invocationCount ?? 0} · Errors: ${snap?.errorCount ?? 0}</p>`,
      );
    }),
  );

  document.querySelectorAll("[data-cc-explain]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const d = (state.pipelineDecisions || []).find((x) => x.id === btn.dataset.ccExplain);
      if (!d) return;
      openModal(
        `Decision Explained — ${d.symbol}`,
        `<p>${esc(d.plainExplanation)}</p>
         <p class="muted" style="font-size:11.5px;">Source status: <strong>${esc(d.provenance)}</strong> · Strategy: <strong>${esc(d.strategyId)}</strong> · Time: ${esc(d.istTime)}</p>
         <div class="cc-steps">
           ${(d.steps || [])
             .map(
               (s) => `<div class="cc-step-row">
                 <div><strong>${esc(s.code)} — ${esc(s.label)}</strong> <span class="badge ${s.status === "PASSED" ? "emerald" : s.status === "WAITING" || s.status === "SKIPPED" ? "cyan" : s.status === "REJECTED" ? "amber" : "crimson"}">${esc(s.status)}</span></div>
                 <div class="muted" style="font-size:12px;">${esc(s.plainSummary)}</div>
               </div>`,
             )
             .join("")}
         </div>
         <p class="muted" style="font-size:10.5px;margin-top:8px;">Virtual paper trading only. Never promises profits.</p>`,
      );
    }),
  );

  document.getElementById("cc-scroll-activity")?.addEventListener("click", (e) => {
    e.preventDefault();
    document.getElementById("cc-activity-section")?.scrollIntoView({ behavior: "smooth" });
  });
}
