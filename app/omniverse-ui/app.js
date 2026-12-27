import {
  renderCandlestickChart,
  renderEquityCurveChart,
  renderForecastConeChart,
} from "./charts.js";

const VIEW_LABELS = {
  overview: "Dashboard",
  terminal: "Market Terminal",
  strategies: "Strategy Lab",
  backtest: "Backtest Center",
  paper: "Paper Trading",
  risk: "Risk Center",
  engines: "Engine Control",
  performance: "Performance",
};

const state = {
  view: "overview",
  dataMode: "auto", // "auto" | "simulated"
  symbol: "BTC/USDT",
  timeframe: "1h",
  marketFilter: "ALL",
  marketSearch: "",
  showEma: true,
  showBollinger: false,
  selectedStrategyId: "EMA_CROSSOVER",
  strategyParams: {},
  backtestResult: null,
  backtestForm: {
    initialCapital: 100000,
    positionSizePct: 50,
    feeBps: 6,
    slippageBps: 3,
    spreadBps: 4,
    outOfSamplePct: 25,
    limit: 220,
  },
  // Auth token kept strictly in JS memory for this tab only (never localStorage/sessionStorage)
  adminToken: null,
  adminEnabled: false,
  adminAuthenticated: false,
  adminReason: null,
  // Cached snapshots from real API
  instruments: [],
  enginesOverview: null,
  portfolio: null,
  risk: null,
  strategies: [],
  marketData: null,
  intelligence: null,
  notes: [],
  forecast: null,
  performance: null,
  busy: false,
};

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtUsd(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "—";
  const sign = n < 0 ? "-" : "";
  return `${sign}$${Math.abs(n).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtPrice(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "—";
  if (Math.abs(n) >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (Math.abs(n) >= 1) return n.toFixed(2);
  return n.toFixed(4);
}

function fmtPct(v, showPlus = false) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "—";
  const prefix = showPlus && n > 0 ? "+" : "";
  return `${prefix}${n.toFixed(2)}%`;
}

function fmtTime(ts) {
  if (!ts) return "—";
  return new Date(ts).toISOString().replace("T", " ").slice(0, 19);
}

function provenanceClass(prov) {
  if (prov === "LIVE") return "emerald";
  if (prov === "DELAYED" || prov === "CACHED" || prov === "SIMULATED") return "amber";
  return "crimson";
}

function engineStatusClass(status) {
  if (status === "HEALTHY") return "emerald";
  if (status === "SIMULATED" || status === "DEGRADED") return "amber";
  return "crimson";
}

function toast(message, kind = "info") {
  const root = document.getElementById("toast-root");
  if (!root) return;
  const el = document.createElement("div");
  el.className = `toast ${kind}`;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  if (state.adminToken) {
    headers.Authorization = `Bearer ${state.adminToken}`;
  }
  const res = await fetch(path, { ...options, headers });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!res.ok) {
    const err = new Error(json?.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.data = json;
    throw err;
  }
  return json;
}

function updateGlobalChrome() {
  document.getElementById("crumb-active").textContent = VIEW_LABELS[state.view] || "Dashboard";
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === state.view);
  });
  const authBtn = document.getElementById("auth-btn");
  if (state.adminAuthenticated) {
    authBtn.textContent = "Admin Active";
    authBtn.classList.add("btn-primary");
    authBtn.classList.remove("btn-outline");
  } else {
    authBtn.textContent = state.adminEnabled ? "Admin Sign In" : "Auth Disabled";
    authBtn.classList.remove("btn-primary");
    authBtn.classList.add("btn-outline");
  }
  const banner = document.getElementById("kill-switch-banner");
  const ks = state.risk?.killSwitch;
  if (ks?.engaged) {
    banner.hidden = false;
    document.getElementById("kill-switch-banner-reason").textContent =
      ks.reason || "All new paper orders are halted by OMNI GUARD.";
  } else {
    banner.hidden = true;
  }
}

async function syncAuthStatus() {
  try {
    const s = await api("/api/omniverse/auth/status");
    state.adminEnabled = Boolean(s.enabled);
    state.adminAuthenticated = Boolean(s.authenticated);
    state.adminReason = s.reason || null;
  } catch {
    state.adminEnabled = false;
    state.adminAuthenticated = false;
  }
  updateGlobalChrome();
}

async function loadCoreData() {
  const [engines, portfolio, risk, instrumentsRes, stratRes] = await Promise.all([
    api("/api/omniverse/engines"),
    api("/api/omniverse/portfolio"),
    api("/api/omniverse/risk"),
    api("/api/omniverse/instruments"),
    api("/api/omniverse/strategies"),
  ]);
  state.enginesOverview = engines;
  state.portfolio = portfolio;
  state.risk = risk;
  state.instruments = instrumentsRes.instruments || [];
  state.strategies = stratRes.strategies || [];
  if (state.strategies.length && !Object.keys(state.strategyParams).length) {
    applyDefaultStrategyParams(state.selectedStrategyId);
  }
  updateGlobalChrome();
}

function applyDefaultStrategyParams(strategyId) {
  const def = state.strategies.find((s) => s.id === strategyId);
  if (!def) return;
  const next = {};
  for (const p of def.params) next[p.key] = p.defaultValue;
  state.strategyParams = next;
}

async function loadViewData(view) {
  await loadCoreData();
  if (view === "terminal") {
    const [md, intel] = await Promise.all([
      api(
        `/api/omniverse/market-data?symbol=${encodeURIComponent(state.symbol)}&timeframe=${encodeURIComponent(
          state.timeframe,
        )}&mode=${encodeURIComponent(state.dataMode)}&limit=120`,
      ),
      api(
        `/api/omniverse/intelligence?symbol=${encodeURIComponent(state.symbol)}&timeframe=${encodeURIComponent(
          state.timeframe,
        )}&mode=${encodeURIComponent(state.dataMode)}`,
      ),
    ]);
    state.marketData = md;
    state.intelligence = intel.report;
    state.notes = intel.allNotes || [];
  } else if (view === "strategies") {
    const md = await api(
      `/api/omniverse/market-data?symbol=${encodeURIComponent(state.symbol)}&timeframe=${encodeURIComponent(
        state.timeframe,
      )}&mode=${encodeURIComponent(state.dataMode)}&limit=140`,
    );
    state.marketData = md;
    if (md.candles?.length >= 30) {
      const fc = await api(
        `/api/omniverse/predict?symbol=${encodeURIComponent(state.symbol)}&timeframe=${encodeURIComponent(
          state.timeframe,
        )}&mode=${encodeURIComponent(state.dataMode)}&horizon=12`,
      );
      state.forecast = fc.forecast;
    } else {
      state.forecast = null;
    }
  } else if (view === "backtest") {
    const hist = await api("/api/omniverse/backtests");
    if (!state.backtestResult && hist.history?.length) {
      state.backtestResult = hist.history[0];
    }
  } else if (view === "paper") {
    const md = await api(
      `/api/omniverse/market-data?symbol=${encodeURIComponent(state.symbol)}&timeframe=${encodeURIComponent(
        state.timeframe,
      )}&mode=${encodeURIComponent(state.dataMode)}&limit=40`,
    );
    state.marketData = md;
  } else if (view === "performance") {
    state.performance = await api("/api/omniverse/performance");
  }
}

function renderOverviewView() {
  const p = state.portfolio;
  const r = state.risk;
  const eng = state.enginesOverview;
  const totalRetPct = p && p.initialCashUsd > 0 ? ((p.equityUsd - p.initialCashUsd) / p.initialCashUsd) * 100 : 0;
  const pnlColor = (v) => (v > 0 ? "emerald" : v < 0 ? "crimson" : "");

  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">Command Overview</h1>
        <p class="page-desc">Omniverse Proprietary Trading &amp; Financial Technology — Day 1 Paper-Only Architecture.</p>
      </div>
      <div class="controls-bar" style="margin:0;">
        <button class="btn btn-outline" data-goto="terminal" type="button">Market Terminal</button>
        <button class="btn btn-primary" data-goto="paper" type="button">Paper Execution</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-box">
        <div class="kpi-label">Paper Equity</div>
        <div class="kpi-value">${fmtUsd(p?.equityUsd)}</div>
        <div class="kpi-sub ${pnlColor(totalRetPct)}">${fmtPct(totalRetPct, true)} vs ${fmtUsd(p?.initialCashUsd)}</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Realized / Unrealized P&amp;L</div>
        <div class="kpi-value ${pnlColor((p?.realizedPnlUsd || 0) + (p?.unrealizedPnlUsd || 0))}">${fmtUsd(
    (p?.realizedPnlUsd || 0) + (p?.unrealizedPnlUsd || 0),
  )}</div>
        <div class="kpi-sub">Realized ${fmtUsd(p?.realizedPnlUsd)} · Open ${fmtUsd(p?.unrealizedPnlUsd)}</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Intelligence Engines</div>
        <div class="kpi-value">${eng?.healthyCount ?? 0} / ${eng?.engineCount ?? 8}</div>
        <div class="kpi-sub">${eng?.degradedCount ? `${eng.degradedCount} degraded` : "All engines reporting"}</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">OMNI GUARD Risk State</div>
        <div class="kpi-value ${r?.killSwitch?.engaged ? "crimson" : "emerald"}">${
    r?.killSwitch?.engaged ? "HALTED" : "ENFORCED"
  }</div>
        <div class="kpi-sub">Exposure ${fmtPct(r?.utilization?.exposurePct)} · DD ${fmtPct(r?.utilization?.drawdownPct)}</div>
      </div>
    </div>

    <div class="grid-2">
      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">Paper Equity Curve</h2>
          <span class="panel-meta">EXECUTION MODE: PAPER_ONLY</span>
        </div>
        <div class="chart-container">${renderEquityCurveChart(p?.equityHistory || [])}</div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">Eight-Engine Health Summary</h2>
          <button class="btn btn-outline btn-sm" data-goto="engines" type="button">Control Center</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Code</th><th>Engine</th><th>Division</th><th class="right">Status</th></tr>
            </thead>
            <tbody>
              ${(eng?.engines || [])
                .map(
                  (e) => `<tr>
                    <td class="mono emerald">${esc(e.code)}</td>
                    <td>${esc(e.name)}</td>
                    <td class="muted">${e.division === "PROPRIETARY_TRADING" ? "Prop Trading" : "FinTech"}</td>
                    <td class="num-right"><span class="status-text ${engineStatusClass(e.status)}">${esc(e.status)}</span></td>
                  </tr>`,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <div class="grid-equal">
      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">Multi-Market Watchlist</h2>
          <span class="panel-meta">${state.instruments.length} adapters configured</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Symbol</th><th>Instrument</th><th>Market</th><th>Venue</th></tr>
            </thead>
            <tbody>
              ${state.instruments
                .slice(0, 8)
                .map(
                  (inst) => `<tr class="clickable-row" data-pick-symbol="${esc(inst.symbol)}">
                    <td class="mono emerald">${esc(inst.symbol)}</td>
                    <td>${esc(inst.displayName)}</td>
                    <td class="muted">${esc(inst.marketClass.replace("_", "/"))}</td>
                    <td class="muted">${esc(inst.venue)}</td>
                  </tr>`,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">Recent Simulated Executions</h2>
          <button class="btn btn-outline btn-sm" data-goto="paper" type="button">Order Ticket</button>
        </div>
        ${
          p?.trades?.length
            ? `<div class="table-wrap">
                <table class="data-table">
                  <thead><tr><th>Symbol</th><th>Side</th><th class="right">Qty</th><th class="right">Fill</th><th class="right">P&amp;L</th></tr></thead>
                  <tbody>
                    ${p.trades
                      .slice(0, 6)
                      .map(
                        (t) => `<tr>
                          <td class="mono">${esc(t.symbol)}</td>
                          <td><span class="status-text ${t.side === "BUY" ? "emerald" : "crimson"}">${esc(t.side)}</span></td>
                          <td class="num-right">${esc(t.quantity)}</td>
                          <td class="num-right">${fmtPrice(t.price)}</td>
                          <td class="num-right ${t.realizedPnlUsd > 0 ? "emerald" : t.realizedPnlUsd < 0 ? "crimson" : "muted"}">${fmtUsd(t.realizedPnlUsd)}</td>
                        </tr>`,
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<div class="empty-state">No simulated trades yet. Open Paper Trading to place a risk-checked order.</div>`
        }
      </section>
    </div>

    <section class="panel">
      <div class="panel-head">
        <h2 class="panel-title">Registered Quantitative Strategies (OMNI QUANT)</h2>
        <button class="btn btn-outline btn-sm" data-goto="strategies" type="button">Open Strategy Lab</button>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Strategy</th><th>Category</th><th>Division</th><th>Risk Notes</th></tr></thead>
          <tbody>
            ${state.strategies
              .map(
                (s) => `<tr>
                  <td><strong>${esc(s.name)}</strong></td>
                  <td class="mono muted">${esc(s.category)}</td>
                  <td class="muted">${s.division === "PROPRIETARY_TRADING" ? "Prop Trading" : "FinTech"}</td>
                  <td class="muted">${esc(s.riskNotes)}</td>
                </tr>`,
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function renderTerminalView() {
  const md = state.marketData;
  const intel = state.intelligence;
  const q = md?.quality;
  const filteredInst = state.instruments.filter((i) => {
    if (state.marketFilter !== "ALL" && i.marketClass !== state.marketFilter) return false;
    if (state.marketSearch) {
      const s = state.marketSearch.toLowerCase();
      return i.symbol.toLowerCase().includes(s) || i.displayName.toLowerCase().includes(s);
    }
    return true;
  });

  const lastIdx = md?.indicators ? md.candles.length - 1 : -1;
  const lastRsi = lastIdx >= 0 ? md.indicators.rsi14[lastIdx] : null;
  const lastMacd = lastIdx >= 0 ? md.indicators.macd.histogram[lastIdx] : null;
  const lastZ = lastIdx >= 0 ? md.indicators.zScore20[lastIdx] : null;
  const lastAtr = lastIdx >= 0 ? md.indicators.atr14[lastIdx] : null;

  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">Market Terminal — ${esc(state.symbol)}</h1>
        <p class="page-desc">
          Source: ${esc(md?.source || "—")} · Provenance:
          <span class="status-text ${provenanceClass(md?.provenance)}">${esc(md?.provenance || "UNAVAILABLE")}</span>
        </p>
      </div>
      <div class="controls-bar" style="margin:0;">
        <div class="seg-group">
          ${["5m", "15m", "1h", "4h", "1d"]
            .map(
              (tf) =>
                `<button class="seg-btn ${state.timeframe === tf ? "active" : ""}" data-tf="${tf}" type="button">${tf}</button>`,
            )
            .join("")}
        </div>
        <button class="btn btn-outline btn-sm ${state.showEma ? "emerald" : ""}" id="toggle-ema" type="button">EMA 12/26</button>
        <button class="btn btn-outline btn-sm ${state.showBollinger ? "emerald" : ""}" id="toggle-bb" type="button">Bollinger</button>
        <button class="btn btn-primary btn-sm" id="refresh-md" type="button">Refresh</button>
      </div>
    </div>

    ${
      md?.provenance === "UNAVAILABLE"
        ? `<div class="notice-box warning">
            Public live/delayed feed is unreachable in this runtime. Switch top-bar selector to <strong>Feed: Simulated (Offline)</strong> to inspect charts, indicators, intelligence, and backtests with explicitly labeled SIMULATED data.
            <button class="btn btn-outline btn-sm" id="switch-to-sim-btn" type="button" style="margin-left:8px;">Switch to Simulated</button>
          </div>`
        : md?.provenance === "SIMULATED"
        ? `<div class="notice-box warning">${esc(md.disclaimer)}</div>`
        : ""
    }

    <div class="grid-2">
      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">${esc(state.symbol)} · ${esc(state.timeframe)} OHLCV</h2>
          <span class="panel-meta">Quality ${q ? `${q.qualityScore}/100` : "—"} · ${q?.validCount ?? 0} bars</span>
        </div>
        <div class="chart-container">
          ${renderCandlestickChart(md?.candles || [], md?.indicators, {
            showEma: state.showEma,
            showBollinger: state.showBollinger,
          })}
        </div>
        <div class="kpi-grid" style="margin-top:12px;margin-bottom:0;">
          <div class="kpi-box">
            <div class="kpi-label">Last Close</div>
            <div class="kpi-value" style="font-size:15px;">${fmtPrice(md?.stats?.lastClose)}</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-label">RSI (14)</div>
            <div class="kpi-value" style="font-size:15px;">${lastRsi != null ? lastRsi.toFixed(1) : "—"}</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-label">MACD Hist</div>
            <div class="kpi-value" style="font-size:15px;">${lastMacd != null ? lastMacd.toFixed(3) : "—"}</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-label">Z-Score / ATR</div>
            <div class="kpi-value" style="font-size:15px;">${lastZ != null ? lastZ.toFixed(2) : "—"} / ${lastAtr != null ? fmtPrice(lastAtr) : "—"}</div>
          </div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">Instrument Finder</h2>
          <span class="panel-meta">${filteredInst.length} shown</span>
        </div>
        <div class="controls-bar">
          <input id="inst-search" type="text" placeholder="Search symbol or venue…" value="${esc(state.marketSearch)}"
            style="flex:1;min-width:140px;background:#060a09;color:#ecf2f0;border:1px solid #27403a;border-radius:6px;padding:6px 10px;font-size:12px;" />
          <select id="inst-market-filter" class="compact-select">
            <option value="ALL" ${state.marketFilter === "ALL" ? "selected" : ""}>All Markets</option>
            <option value="CRYPTO" ${state.marketFilter === "CRYPTO" ? "selected" : ""}>Crypto</option>
            <option value="NSE_BSE" ${state.marketFilter === "NSE_BSE" ? "selected" : ""}>NSE / BSE</option>
            <option value="INTL_EQUITIES" ${state.marketFilter === "INTL_EQUITIES" ? "selected" : ""}>Intl Equities</option>
            <option value="FOREX" ${state.marketFilter === "FOREX" ? "selected" : ""}>Forex</option>
          </select>
        </div>
        <div class="table-wrap" style="max-height:310px;overflow-y:auto;">
          <table class="data-table">
            <thead><tr><th>Symbol</th><th>Market</th><th>Venue</th></tr></thead>
            <tbody>
              ${filteredInst
                .map(
                  (i) => `<tr class="clickable-row" data-select-symbol="${esc(i.symbol)}">
                    <td class="mono ${i.symbol === state.symbol ? "emerald" : ""}">${esc(i.symbol)}</td>
                    <td class="muted">${esc(i.marketClass.replace("_", "/"))}</td>
                    <td class="muted">${esc(i.venue)}</td>
                  </tr>`,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <div class="grid-equal">
      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">OMNI INTELLIGENCE — Regime &amp; Structure</h2>
          <span class="status-text emerald">${esc(intel?.regime || "UNAVAILABLE")}</span>
        </div>
        <div class="kpi-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));">
          <div class="kpi-box">
            <div class="kpi-label">Trend Strength</div>
            <div class="kpi-value" style="font-size:16px;">${intel ? `${Math.round(intel.trendStrength * 100)}%` : "—"}</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-label">Ann. Volatility</div>
            <div class="kpi-value" style="font-size:16px;">${intel ? fmtPct(intel.volatilityAnnualizedPct) : "—"}</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-label">Period Return</div>
            <div class="kpi-value" style="font-size:16px;">${intel?.stats ? fmtPct(intel.stats.totalReturnPct, true) : "—"}</div>
          </div>
        </div>
        <div class="grid-equal" style="margin-bottom:10px;">
          <div>
            <div class="kpi-label" style="margin-bottom:4px;">Pivot Support</div>
            <div class="mono emerald">${intel?.supportLevels?.length ? intel.supportLevels.map(fmtPrice).join(" · ") : "—"}</div>
          </div>
          <div>
            <div class="kpi-label" style="margin-bottom:4px;">Pivot Resistance</div>
            <div class="mono crimson">${intel?.resistanceLevels?.length ? intel.resistanceLevels.map(fmtPrice).join(" · ") : "—"}</div>
          </div>
        </div>
        <ul class="list-clean">
          ${(intel?.keyObservations || ["No observations available without validated candles."])
            .map((o) => `<li>${esc(o)}</li>`)
            .join("")}
        </ul>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">Research Notes</h2>
          <span class="panel-meta">${state.notes.length} stored</span>
        </div>
        <form id="note-form" class="stack-form" style="margin-bottom:14px;">
          <div class="form-grid">
            <label class="field"><span>Title</span><input name="title" required placeholder="Key observation…" /></label>
            <label class="field"><span>Sentiment</span>
              <select name="sentiment">
                <option value="NEUTRAL">Neutral</option>
                <option value="BULLISH">Bullish</option>
                <option value="BEARISH">Bearish</option>
              </select>
            </label>
          </div>
          <label class="field"><span>Summary</span><textarea name="summary" required placeholder="Document hypothesis or market event…"></textarea></label>
          <div>
            <button class="btn btn-primary btn-sm" type="submit">Save Note (Admin)</button>
          </div>
        </form>
        ${
          state.notes.length
            ? `<div style="display:flex;flex-direction:column;gap:8px;max-height:190px;overflow-y:auto;">
                ${state.notes
                  .slice(0, 8)
                  .map(
                    (n) => `<div style="border-top:1px solid #1b2b27;padding-top:8px;">
                      <div style="display:flex;justify-content:space-between;font-size:12px;">
                        <strong>${esc(n.title)}</strong>
                        <span class="status-text ${n.sentiment === "BULLISH" ? "emerald" : n.sentiment === "BEARISH" ? "crimson" : "muted"}">${esc(n.symbol)} · ${esc(n.sentiment)}</span>
                      </div>
                      <div class="muted" style="font-size:12px;margin-top:2px;">${esc(n.summary)}</div>
                    </div>`,
                  )
                  .join("")}
              </div>`
            : `<div class="empty-state">No analyst research notes saved yet.</div>`
        }
      </section>
    </div>
  `;
}

function renderStrategiesView() {
  const def = state.strategies.find((s) => s.id === state.selectedStrategyId) || state.strategies[0];
  const fc = state.forecast;
  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">Strategy Lab &amp; OMNI PREDICT</h1>
        <p class="page-desc">Deterministic quantitative strategy configs paired with statistical EWMA volatility-cone forecasting.</p>
      </div>
      <div class="controls-bar" style="margin:0;">
        <button class="btn btn-primary" id="send-to-backtest" type="button">Send to Backtest Center →</button>
      </div>
    </div>

    <div class="grid-2">
      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">Strategy Library (OMNI QUANT)</h2>
          <span class="panel-meta">${state.strategies.length} strategies</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Strategy</th><th>Category</th><th>Division</th><th class="right">Action</th></tr></thead>
            <tbody>
              ${state.strategies
                .map(
                  (s) => `<tr class="${s.id === def?.id ? "clickable-row" : ""}" style="${
                    s.id === def?.id ? "background:rgba(16,185,129,0.08);" : ""
                  }">
                    <td>
                      <strong>${esc(s.name)}</strong>
                      <div class="muted" style="font-size:11px;margin-top:2px;">${esc(s.description)}</div>
                    </td>
                    <td class="mono muted">${esc(s.category)}</td>
                    <td class="muted">${s.division === "PROPRIETARY_TRADING" ? "Prop Trading" : "FinTech"}</td>
                    <td class="num-right">
                      <button class="btn btn-outline btn-sm" data-select-strategy="${esc(s.id)}" type="button">${
                    s.id === def?.id ? "Selected" : "Configure"
                  }</button>
                    </td>
                  </tr>`,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">Parameters — ${esc(def?.name || "Strategy")}</h2>
          <span class="panel-meta">${esc(def?.id || "")}</span>
        </div>
        ${
          def
            ? `<div class="stack-form" id="strategy-param-box">
                ${def.params
                  .map(
                    (p) => `<label class="field">
                      <span>${esc(p.label)} (${p.min}–${p.max})</span>
                      <input type="number" data-param-key="${esc(p.key)}" min="${p.min}" max="${p.max}" step="${p.step}"
                        value="${esc(state.strategyParams[p.key] ?? p.defaultValue)}" />
                    </label>`,
                  )
                  .join("")}
                <div class="notice-box" style="margin-bottom:0;">
                  <strong>Risk Note:</strong> ${esc(def.riskNotes)}
                </div>
              </div>`
            : `<div class="empty-state">No strategies registered.</div>`
        }
      </section>
    </div>

    <section class="panel">
      <div class="panel-head">
        <h2 class="panel-title">OMNI PREDICT — Statistical Forecast (${esc(state.symbol)} · ${esc(state.timeframe)})</h2>
        <span class="status-text ${provenanceClass(fc?.provenance)}">${esc(fc?.provenance || "UNAVAILABLE")}</span>
      </div>
      ${
        fc
          ? `<div class="chart-container">${renderForecastConeChart(state.marketData?.candles || [], fc)}</div>
             <div class="kpi-grid" style="margin-top:12px;margin-bottom:8px;">
               <div class="kpi-box"><div class="kpi-label">Drift / Bar</div><div class="kpi-value" style="font-size:15px;">${fmtPct(fc.slopePerBarPct, true)}</div></div>
               <div class="kpi-box"><div class="kpi-label">EWMA Vol / Bar</div><div class="kpi-value" style="font-size:15px;">${fmtPct(fc.ewmaVolPerBarPct)}</div></div>
               <div class="kpi-box"><div class="kpi-label">Rolling Dir. Accuracy</div><div class="kpi-value" style="font-size:15px;">${fc.evaluation.directionalAccuracyPct != null ? fmtPct(fc.evaluation.directionalAccuracyPct) : "—"}</div></div>
               <div class="kpi-box"><div class="kpi-label">68% Band Coverage</div><div class="kpi-value" style="font-size:15px;">${fc.evaluation.band68CoveragePct != null ? fmtPct(fc.evaluation.band68CoveragePct) : "—"}</div></div>
             </div>
             <div class="muted" style="font-size:11px;">${esc(fc.model)} · MAE: ${fc.evaluation.mae ?? "—"} · RMSE: ${fc.evaluation.rmse ?? "—"} · ${esc(fc.disclaimer)}</div>`
          : `<div class="empty-state">Forecast requires at least 30 validated candles. Switch top-bar feed to <strong>Simulated (Offline)</strong> if live feeds are unreachable.</div>`
      }
    </section>
  `;
}

function renderBacktestView() {
  const bt = state.backtestResult;
  const def = state.strategies.find((s) => s.id === state.selectedStrategyId) || state.strategies[0];

  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">Backtest Center (OMNI BACKTEST)</h1>
        <p class="page-desc">Event-driven historical simulation with commission, spread, slippage, and in-sample / out-of-sample split.</p>
      </div>
    </div>

    <section class="panel">
      <div class="panel-head">
        <h2 class="panel-title">Simulation Configuration</h2>
        <span class="panel-meta">Feed Mode: ${esc(state.dataMode.toUpperCase())}</span>
      </div>
      <form id="backtest-form" class="stack-form">
        <div class="form-grid-3">
          <label class="field"><span>Instrument</span>
            <select name="symbol">
              ${state.instruments
                .map(
                  (i) =>
                    `<option value="${esc(i.symbol)}" ${i.symbol === state.symbol ? "selected" : ""}>${esc(i.symbol)} (${esc(
                      i.marketClass,
                    )})</option>`,
                )
                .join("")}
            </select>
          </label>
          <label class="field"><span>Timeframe</span>
            <select name="timeframe">
              ${["5m", "15m", "1h", "4h", "1d"]
                .map((tf) => `<option value="${tf}" ${tf === state.timeframe ? "selected" : ""}>${tf}</option>`)
                .join("")}
            </select>
          </label>
          <label class="field"><span>Strategy</span>
            <select name="strategyId" id="bt-strategy-select">
              ${state.strategies
                .map(
                  (s) =>
                    `<option value="${esc(s.id)}" ${s.id === state.selectedStrategyId ? "selected" : ""}>${esc(s.name)}</option>`,
                )
                .join("")}
            </select>
          </label>
          <label class="field"><span>Initial Capital (USD)</span><input type="number" name="initialCapital" min="500" step="500" value="${state.backtestForm.initialCapital}" /></label>
          <label class="field"><span>Position Size (%)</span><input type="number" name="positionSizePct" min="5" max="100" step="5" value="${state.backtestForm.positionSizePct}" /></label>
          <label class="field"><span>Out-of-Sample Split (%)</span><input type="number" name="outOfSamplePct" min="0" max="50" step="5" value="${state.backtestForm.outOfSamplePct}" /></label>
          <label class="field"><span>Commission (bps/side)</span><input type="number" name="feeBps" min="0" max="100" step="1" value="${state.backtestForm.feeBps}" /></label>
          <label class="field"><span>Slippage (bps/side)</span><input type="number" name="slippageBps" min="0" max="100" step="1" value="${state.backtestForm.slippageBps}" /></label>
          <label class="field"><span>Spread (bps total)</span><input type="number" name="spreadBps" min="0" max="100" step="1" value="${state.backtestForm.spreadBps}" /></label>
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <button class="btn btn-primary" type="submit">Run Historical Simulation</button>
          <span class="muted" style="font-size:12px;">Active params: ${esc(def?.name || "")} (${esc(JSON.stringify(state.strategyParams))})</span>
        </div>
      </form>
    </section>

    ${
      bt
        ? `
        <div class="kpi-grid">
          <div class="kpi-box">
            <div class="kpi-label">Net P&amp;L</div>
            <div class="kpi-value ${bt.metrics.netPnl >= 0 ? "emerald" : "crimson"}">${fmtUsd(bt.metrics.netPnl)}</div>
            <div class="kpi-sub">${fmtPct(bt.metrics.totalReturnPct, true)} · Final ${fmtUsd(bt.metrics.finalEquity)}</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-label">Sharpe / Sortino</div>
            <div class="kpi-value">${bt.metrics.sharpeRatio ?? "—"} / ${bt.metrics.sortinoRatio ?? "—"}</div>
            <div class="kpi-sub">Win Rate ${fmtPct(bt.metrics.winRatePct)} · PF ${bt.metrics.profitFactor ?? "—"}</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-label">Max Drawdown</div>
            <div class="kpi-value crimson">-${fmtPct(bt.metrics.maxDrawdownPct)}</div>
            <div class="kpi-sub">-${fmtUsd(bt.metrics.maxDrawdownAbs)} peak-to-trough</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-label">Cost Drag &amp; Exposure</div>
            <div class="kpi-value">${fmtUsd(bt.metrics.totalFees + bt.metrics.totalSlippageCost)}</div>
            <div class="kpi-sub">${bt.metrics.tradeCount} trades · ${fmtPct(bt.metrics.exposurePct)} exposure</div>
          </div>
        </div>

        <section class="panel">
          <div class="panel-head">
            <h2 class="panel-title">Equity Curve — ${esc(bt.symbol)} · ${esc(bt.strategyName)}</h2>
            <span class="status-text ${provenanceClass(bt.provenance)}">${esc(bt.provenance)} · ${bt.barCount} bars</span>
          </div>
          <div class="chart-container">${renderEquityCurveChart(bt.equityCurve, { splitIndex: bt.splitIndex })}</div>
        </section>

        <div class="grid-equal">
          <section class="panel">
            <div class="panel-head"><h2 class="panel-title">In-Sample vs Out-of-Sample</h2></div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Metric</th><th class="right">In-Sample</th><th class="right">Out-of-Sample</th></tr></thead>
                <tbody>
                  <tr><td>Net P&amp;L</td><td class="num-right">${fmtUsd(bt.inSampleMetrics.netPnl)}</td><td class="num-right">${fmtUsd(bt.outOfSampleMetrics.netPnl)}</td></tr>
                  <tr><td>Return %</td><td class="num-right">${fmtPct(bt.inSampleMetrics.totalReturnPct, true)}</td><td class="num-right">${fmtPct(bt.outOfSampleMetrics.totalReturnPct, true)}</td></tr>
                  <tr><td>Max Drawdown</td><td class="num-right">-${fmtPct(bt.inSampleMetrics.maxDrawdownPct)}</td><td class="num-right">-${fmtPct(bt.outOfSampleMetrics.maxDrawdownPct)}</td></tr>
                  <tr><td>Trades</td><td class="num-right">${bt.inSampleMetrics.tradeCount}</td><td class="num-right">${bt.outOfSampleMetrics.tradeCount}</td></tr>
                  <tr><td>Win Rate</td><td class="num-right">${fmtPct(bt.inSampleMetrics.winRatePct)}</td><td class="num-right">${fmtPct(bt.outOfSampleMetrics.winRatePct)}</td></tr>
                  <tr><td>Sharpe</td><td class="num-right">${bt.inSampleMetrics.sharpeRatio ?? "—"}</td><td class="num-right">${bt.outOfSampleMetrics.sharpeRatio ?? "—"}</td></tr>
                </tbody>
              </table>
            </div>
          </section>

          <section class="panel">
            <div class="panel-head"><h2 class="panel-title">Assumptions &amp; Limitations</h2></div>
            <ul class="list-clean">
              ${bt.assumptions.map((a) => `<li>${esc(a)}</li>`).join("")}
              ${bt.limitations.map((l) => `<li class="amber">${esc(l)}</li>`).join("")}
            </ul>
          </section>
        </div>

        <section class="panel">
          <div class="panel-head">
            <h2 class="panel-title">Simulated Backtest Trades</h2>
            <span class="panel-meta">${bt.trades.length} round trips</span>
          </div>
          ${
            bt.trades.length
              ? `<div class="table-wrap">
                  <table class="data-table">
                    <thead><tr><th>Segment</th><th class="right">Entry</th><th class="right">Exit</th><th class="right">Qty</th><th class="right">Fees</th><th class="right">Net P&amp;L</th><th class="right">Return</th></tr></thead>
                    <tbody>
                      ${bt.trades
                        .slice(0, 40)
                        .map(
                          (t) => `<tr>
                            <td class="mono muted">${t.segment === "IN_SAMPLE" ? "IS" : "OOS"}</td>
                            <td class="num-right">${fmtPrice(t.entryPrice)}</td>
                            <td class="num-right">${fmtPrice(t.exitPrice)}</td>
                            <td class="num-right">${t.quantity}</td>
                            <td class="num-right muted">${fmtUsd(t.fees)}</td>
                            <td class="num-right ${t.netPnl >= 0 ? "emerald" : "crimson"}">${fmtUsd(t.netPnl)}</td>
                            <td class="num-right ${t.returnPct >= 0 ? "emerald" : "crimson"}">${fmtPct(t.returnPct, true)}</td>
                          </tr>`,
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>`
              : `<div class="empty-state">No trades triggered over this window with current parameters.</div>`
          }
        </section>`
        : `<div class="panel"><div class="empty-state">Configure parameters above and click <strong>Run Historical Simulation</strong>.</div></div>`
    }
  `;
}

function renderPaperView() {
  const p = state.portfolio;
  const latestClose = state.marketData?.stats?.lastClose || "";

  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">Paper Trading (OMNI EXECUTE)</h1>
        <p class="page-desc">Strictly locked in <strong>PAPER_TRADING_ONLY</strong> mode. Every order passes through OMNI GUARD before simulated fill.</p>
      </div>
      <div class="controls-bar" style="margin:0;">
        <button class="btn btn-outline btn-sm" id="reset-paper-btn" type="button">Reset Paper Account</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-box"><div class="kpi-label">Available Cash</div><div class="kpi-value">${fmtUsd(p?.cashUsd)}</div></div>
      <div class="kpi-box"><div class="kpi-label">Invested Notional</div><div class="kpi-value">${fmtUsd(p?.investedUsd)}</div></div>
      <div class="kpi-box"><div class="kpi-label">Total Equity</div><div class="kpi-value">${fmtUsd(p?.equityUsd)}</div></div>
      <div class="kpi-box"><div class="kpi-label">Daily Realized P&amp;L</div><div class="kpi-value ${(p?.dailyRealizedPnlUsd || 0) >= 0 ? "emerald" : "crimson"}">${fmtUsd(p?.dailyRealizedPnlUsd)}</div></div>
    </div>

    <div class="grid-2">
      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">Paper Order Ticket</h2>
          <span class="status-text emerald">GATED BY OMNI GUARD</span>
        </div>
        ${
          !state.adminAuthenticated
            ? `<div class="notice-box warning">Submitting paper orders requires Admin Sign In (top right). ${
                state.adminEnabled ? "" : "Configure ADMIN_PASSWORD (12+ chars) in server environment first."
              }</div>`
            : ""
        }
        <form id="paper-order-form" class="stack-form">
          <div class="form-grid">
            <label class="field"><span>Instrument</span>
              <select name="symbol" id="order-symbol-select">
                ${state.instruments
                  .map(
                    (i) =>
                      `<option value="${esc(i.symbol)}" ${i.symbol === state.symbol ? "selected" : ""}>${esc(i.symbol)} — ${esc(
                        i.venue,
                      )}</option>`,
                  )
                  .join("")}
              </select>
            </label>
            <label class="field"><span>Side</span>
              <select name="side">
                <option value="BUY">BUY (Simulated Long)</option>
                <option value="SELL">SELL (Close / Reduce)</option>
              </select>
            </label>
            <label class="field"><span>Order Type</span>
              <select name="type" id="order-type-select">
                <option value="MARKET">MARKET (w/ 3 bps slippage)</option>
                <option value="LIMIT">LIMIT</option>
              </select>
            </label>
            <label class="field"><span>Quantity</span>
              <input type="number" name="quantity" step="any" min="0.0001" required placeholder="e.g. 0.1" />
            </label>
            <label class="field"><span>Reference / Limit Price (USD)</span>
              <input type="number" name="price" step="any" min="0.0001" placeholder="${latestClose ? fmtPrice(latestClose) : "Uses feed / seed price"}" />
            </label>
            <label class="field"><span>Strategy Tag</span>
              <select name="strategyId">
                <option value="MANUAL_PAPER">MANUAL_PAPER</option>
                ${state.strategies.map((s) => `<option value="${esc(s.id)}">${esc(s.id)}</option>`).join("")}
              </select>
            </label>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <button class="btn btn-primary" type="submit">Submit Paper Order</button>
            <span class="muted" style="font-size:11px;">Simulated fee: 6 bps · No real funds or exchanges touched.</span>
          </div>
        </form>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">Open Positions</h2>
          <span class="panel-meta">${p?.positions?.length ?? 0} active</span>
        </div>
        ${
          p?.positions?.length
            ? `<div class="table-wrap">
                <table class="data-table">
                  <thead><tr><th>Symbol</th><th class="right">Qty</th><th class="right">Avg Entry</th><th class="right">Last</th><th class="right">Unrealized</th></tr></thead>
                  <tbody>
                    ${p.positions
                      .map(
                        (pos) => `<tr>
                          <td class="mono emerald">${esc(pos.symbol)}</td>
                          <td class="num-right">${pos.quantity}</td>
                          <td class="num-right">${fmtPrice(pos.avgEntryPrice)}</td>
                          <td class="num-right">${fmtPrice(pos.lastPrice)}</td>
                          <td class="num-right ${pos.unrealizedPnlUsd >= 0 ? "emerald" : "crimson"}">${fmtUsd(pos.unrealizedPnlUsd)}</td>
                        </tr>`,
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<div class="empty-state">No open paper positions.</div>`
        }
      </section>
    </div>

    <div class="grid-equal">
      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Open Limit Orders</h2></div>
        ${
          p?.openOrders?.length
            ? `<div class="table-wrap">
                <table class="data-table">
                  <thead><tr><th>Symbol</th><th>Side</th><th class="right">Qty</th><th class="right">Limit</th><th class="right">Action</th></tr></thead>
                  <tbody>
                    ${p.openOrders
                      .map(
                        (o) => `<tr>
                          <td class="mono">${esc(o.symbol)}</td>
                          <td class="status-text ${o.side === "BUY" ? "emerald" : "crimson"}">${esc(o.side)}</td>
                          <td class="num-right">${o.quantity}</td>
                          <td class="num-right">${fmtPrice(o.limitPrice)}</td>
                          <td class="num-right"><button class="btn btn-danger btn-sm" data-cancel-order="${esc(o.id)}" type="button">Cancel</button></td>
                        </tr>`,
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<div class="empty-state">No resting limit orders.</div>`
        }
      </section>

      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Order Ledger (incl. Risk Rejections)</h2></div>
        ${
          p?.orders?.length
            ? `<div class="table-wrap" style="max-height:260px;overflow-y:auto;">
                <table class="data-table">
                  <thead><tr><th>Symbol</th><th>Side</th><th>Status</th><th class="right">Qty</th><th class="right">Fill / Reason</th></tr></thead>
                  <tbody>
                    ${p.orders
                      .slice(0, 20)
                      .map(
                        (o) => `<tr>
                          <td class="mono">${esc(o.symbol)}</td>
                          <td class="status-text ${o.side === "BUY" ? "emerald" : "crimson"}">${esc(o.side)}</td>
                          <td class="status-text ${o.status === "FILLED" ? "emerald" : o.status === "REJECTED" ? "crimson" : "amber"}">${esc(o.status)}</td>
                          <td class="num-right">${o.quantity}</td>
                          <td class="num-right muted">${o.status === "FILLED" ? fmtPrice(o.filledPrice) : esc(o.rejectionReason || "Open")}</td>
                        </tr>`,
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<div class="empty-state">No orders submitted yet.</div>`
        }
      </section>
    </div>
  `;
}

function renderRiskView() {
  const r = state.risk;
  const lim = r?.limits;
  const util = r?.utilization;
  const expRatio = lim?.maxPortfolioExposurePct ? Math.min(100, ((util?.exposurePct || 0) / lim.maxPortfolioExposurePct) * 100) : 0;
  const ddRatio = lim?.maxDrawdownPct ? Math.min(100, ((util?.drawdownPct || 0) / lim.maxDrawdownPct) * 100) : 0;
  const dailyLoss = Math.max(0, -(util?.dailyRealizedPnlUsd || 0));
  const dlRatio = lim?.dailyLossLimitUsd ? Math.min(100, (dailyLoss / lim.dailyLossLimitUsd) * 100) : 0;

  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">Risk Center (OMNI GUARD)</h1>
        <p class="page-desc">Independent fail-closed risk validation gate protecting paper execution. Every decision is audit-logged.</p>
      </div>
      <div class="controls-bar" style="margin:0;">
        <span class="status-text ${r?.killSwitch?.engaged ? "crimson" : "emerald"}">
          ${r?.killSwitch?.engaged ? "KILL SWITCH ACTIVE" : "GUARD ACTIVE"}
        </span>
      </div>
    </div>

    <div class="grid-equal">
      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Live Utilization vs Caps</h2></div>
        <div class="meter-row">
          <div class="meter-head"><span>Portfolio Exposure</span><span class="mono">${fmtPct(util?.exposurePct)} / ${lim?.maxPortfolioExposurePct}%</span></div>
          <div class="meter-track"><div class="meter-fill ${expRatio > 85 ? "danger" : expRatio > 65 ? "warn" : ""}" style="width:${expRatio}%"></div></div>
        </div>
        <div class="meter-row">
          <div class="meter-head"><span>Peak-to-Trough Drawdown</span><span class="mono">${fmtPct(util?.drawdownPct)} / ${lim?.maxDrawdownPct}%</span></div>
          <div class="meter-track"><div class="meter-fill ${ddRatio > 80 ? "danger" : ddRatio > 50 ? "warn" : ""}" style="width:${ddRatio}%"></div></div>
        </div>
        <div class="meter-row">
          <div class="meter-head"><span>Daily Realized Loss</span><span class="mono">${fmtUsd(dailyLoss)} / ${fmtUsd(lim?.dailyLossLimitUsd)}</span></div>
          <div class="meter-track"><div class="meter-fill ${dlRatio > 80 ? "danger" : dlRatio > 50 ? "warn" : ""}" style="width:${dlRatio}%"></div></div>
        </div>

        <div style="margin-top:18px;padding-top:14px;border-top:1px solid #1b2b27;">
          <h3 class="panel-title" style="margin-bottom:8px;">Emergency Kill Switch</h3>
          <form id="kill-switch-form" class="stack-form">
            <label class="field"><span>Reason / Note</span><input name="reason" placeholder="Reason for emergency halt…" value="${esc(r?.killSwitch?.reason || "")}" /></label>
            <div style="display:flex;gap:8px;">
              <button class="btn ${r?.killSwitch?.engaged ? "btn-primary" : "btn-danger"}" type="submit">
                ${r?.killSwitch?.engaged ? "Release Kill Switch (Admin)" : "Engage Emergency Kill Switch (Admin)"}
              </button>
            </div>
          </form>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Risk Limits Policy</h2></div>
        <form id="risk-limits-form" class="stack-form">
          <div class="form-grid">
            <label class="field"><span>Max Position Exposure (%)</span><input type="number" name="maxPositionExposurePct" min="1" max="100" value="${lim?.maxPositionExposurePct ?? 35}" /></label>
            <label class="field"><span>Max Portfolio Exposure (%)</span><input type="number" name="maxPortfolioExposurePct" min="1" max="100" value="${lim?.maxPortfolioExposurePct ?? 80}" /></label>
            <label class="field"><span>Max Order Notional (USD)</span><input type="number" name="maxOrderNotionalUsd" min="10" value="${lim?.maxOrderNotionalUsd ?? 25000}" /></label>
            <label class="field"><span>Daily Loss Limit (USD)</span><input type="number" name="dailyLossLimitUsd" min="10" value="${lim?.dailyLossLimitUsd ?? 5000}" /></label>
            <label class="field"><span>Max Drawdown (%)</span><input type="number" name="maxDrawdownPct" min="1" max="80" value="${lim?.maxDrawdownPct ?? 15}" /></label>
            <label class="field"><span>Duplicate Window (ms)</span><input type="number" name="duplicateWindowMs" min="500" max="60000" value="${lim?.duplicateWindowMs ?? 5000}" /></label>
          </div>
          <div>
            <button class="btn btn-primary btn-sm" type="submit">Update Risk Limits (Admin)</button>
          </div>
        </form>
      </section>
    </div>

    <section class="panel">
      <div class="panel-head">
        <h2 class="panel-title">Immutable Risk Audit Log</h2>
        <span class="panel-meta">${r?.auditLog?.length ?? 0} entries</span>
      </div>
      ${
        r?.auditLog?.length
          ? `<div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Timestamp (UTC)</th><th>Decision</th><th>Code</th><th>Symbol</th><th class="right">Notional</th><th>Reason</th></tr></thead>
                <tbody>
                  ${r.auditLog
                    .map(
                      (a) => `<tr>
                        <td class="mono muted">${fmtTime(a.timestamp)}</td>
                        <td class="status-text ${a.decision === "ALLOWED" ? "emerald" : a.decision === "REJECTED" || a.decision === "KILL_SWITCH" ? "crimson" : "amber"}">${esc(a.decision)}</td>
                        <td class="mono">${esc(a.code)}</td>
                        <td class="mono">${esc(a.symbol || "—")}</td>
                        <td class="num-right">${a.notionalUsd != null ? fmtUsd(a.notionalUsd) : "—"}</td>
                        <td class="muted">${esc(a.reason)}</td>
                      </tr>`,
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
          : `<div class="empty-state">No risk validation decisions recorded yet.</div>`
      }
    </section>
  `;
}

function renderEnginesView() {
  const eng = state.enginesOverview;
  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">Engine Control Center</h1>
        <p class="page-desc">Live operational state, latency, metrics, and interface contracts for all eight core Omniverse intelligence engines.</p>
      </div>
      <div class="controls-bar" style="margin:0;">
        <button class="btn btn-outline btn-sm" id="refresh-engines-btn" type="button">Refresh Health</button>
      </div>
    </div>

    <div class="grid-equal">
      ${(eng?.engines || [])
        .map(
          (e) => `<article class="engine-card">
            <div class="engine-top">
              <div>
                <span class="engine-code">${esc(e.code)}</span>
                <span class="engine-name" style="margin-left:6px;">${esc(e.name)}</span>
              </div>
              <span class="status-text ${engineStatusClass(e.status)}">${esc(e.status)}</span>
            </div>
            <p class="engine-desc">${esc(e.responsibility)}</p>
            <div class="muted" style="font-size:11px;">
              Division: <strong>${e.division === "PROPRIETARY_TRADING" ? "Omniverse Proprietary Trading" : "Omniverse Financial Technology"}</strong>
              · Invocations: <span class="mono">${e.invocationCount}</span>
              · Errors: <span class="mono ${e.errorCount ? "amber" : ""}">${e.errorCount}</span>
              · Last: <span class="mono">${e.lastLatencyMs != null ? `${e.lastLatencyMs}ms` : "—"}</span>
            </div>
            <div class="engine-metrics">
              ${Object.entries(e.metrics || {})
                .map(([k, v]) => `<div class="engine-kv"><span>${esc(k)}</span><span>${esc(String(v ?? "—"))}</span></div>`)
                .join("")}
            </div>
            <div class="muted" style="font-size:11px;border-top:1px solid #1b2b27;padding-top:6px;">
              <strong>In:</strong> ${esc(e.interfaces.inputs.join("; "))}<br/>
              <strong>Out:</strong> ${esc(e.interfaces.outputs.join("; "))}
            </div>
          </article>`,
        )
        .join("")}
    </div>
  `;
}

function renderPerformanceView() {
  const perf = state.performance;
  const s = perf?.summary;

  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">Performance Center (OMNI PERFORMANCE)</h1>
        <p class="page-desc">Portfolio analytics, execution cost drag, strategy comparisons, trade journal, and exportable reports.</p>
      </div>
      <div class="controls-bar" style="margin:0;">
        <a class="btn btn-outline btn-sm" href="/api/omniverse/export?format=csv">Export CSV</a>
        <a class="btn btn-primary btn-sm" href="/api/omniverse/export?format=json">Export JSON</a>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-box"><div class="kpi-label">Total Return</div><div class="kpi-value ${(s?.totalReturnPct || 0) >= 0 ? "emerald" : "crimson"}">${fmtPct(s?.totalReturnPct, true)}</div><div class="kpi-sub">Equity ${fmtUsd(s?.equityUsd)}</div></div>
      <div class="kpi-box"><div class="kpi-label">Win Rate / Profit Factor</div><div class="kpi-value">${fmtPct(s?.winRatePct)} / ${s?.profitFactor ?? "—"}</div><div class="kpi-sub">${s?.closedRoundTrips ?? 0} closing fills</div></div>
      <div class="kpi-box"><div class="kpi-label">Execution Cost Drag</div><div class="kpi-value">${fmtUsd(s?.totalCostDragUsd)}</div><div class="kpi-sub">Fees ${fmtUsd(s?.totalFeesUsd)} · Slip ${fmtUsd(s?.totalSlippageUsd)}</div></div>
      <div class="kpi-box"><div class="kpi-label">Max Drawdown</div><div class="kpi-value crimson">-${fmtPct(s?.maxDrawdownPct)}</div><div class="kpi-sub">${s?.totalExecutions ?? 0} total executions</div></div>
    </div>

    <div class="grid-equal">
      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Attribution by Strategy</h2></div>
        ${
          perf?.attributionByStrategy?.length
            ? `<div class="table-wrap">
                <table class="data-table">
                  <thead><tr><th>Strategy</th><th class="right">Fills</th><th class="right">Fees</th><th class="right">Realized P&amp;L</th></tr></thead>
                  <tbody>
                    ${perf.attributionByStrategy
                      .map(
                        (a) => `<tr>
                          <td class="mono">${esc(a.strategyId)}</td>
                          <td class="num-right">${a.trades}</td>
                          <td class="num-right muted">${fmtUsd(a.feesUsd)}</td>
                          <td class="num-right ${a.realizedPnlUsd >= 0 ? "emerald" : "crimson"}">${fmtUsd(a.realizedPnlUsd)}</td>
                        </tr>`,
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<div class="empty-state">Execute paper trades to compute strategy attribution.</div>`
        }
      </section>

      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Attribution by Symbol</h2></div>
        ${
          perf?.attributionBySymbol?.length
            ? `<div class="table-wrap">
                <table class="data-table">
                  <thead><tr><th>Symbol</th><th class="right">Fills</th><th class="right">Volume</th><th class="right">Realized P&amp;L</th></tr></thead>
                  <tbody>
                    ${perf.attributionBySymbol
                      .map(
                        (a) => `<tr>
                          <td class="mono">${esc(a.symbol)}</td>
                          <td class="num-right">${a.trades}</td>
                          <td class="num-right muted">${fmtUsd(a.volumeUsd)}</td>
                          <td class="num-right ${a.realizedPnlUsd >= 0 ? "emerald" : "crimson"}">${fmtUsd(a.realizedPnlUsd)}</td>
                        </tr>`,
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<div class="empty-state">Execute paper trades to compute symbol attribution.</div>`
        }
      </section>
    </div>

    <section class="panel">
      <div class="panel-head"><h2 class="panel-title">Backtest Strategy Comparison</h2></div>
      ${
        perf?.strategyComparison?.length
          ? `<div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Symbol</th><th>Strategy</th><th>Feed</th><th class="right">Return</th><th class="right">Max DD</th><th class="right">Sharpe</th><th class="right">Trades</th></tr></thead>
                <tbody>
                  ${perf.strategyComparison
                    .map(
                      (b) => `<tr>
                        <td class="mono">${esc(b.symbol)}</td>
                        <td>${esc(b.strategyName)}</td>
                        <td class="status-text ${provenanceClass(b.provenance)}">${esc(b.provenance)}</td>
                        <td class="num-right ${b.totalReturnPct >= 0 ? "emerald" : "crimson"}">${fmtPct(b.totalReturnPct, true)}</td>
                        <td class="num-right crimson">-${fmtPct(b.maxDrawdownPct)}</td>
                        <td class="num-right">${b.sharpeRatio ?? "—"}</td>
                        <td class="num-right">${b.tradeCount}</td>
                      </tr>`,
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
          : `<div class="empty-state">Run simulations in Backtest Center to compare strategies here.</div>`
      }
    </section>

    <section class="panel">
      <div class="panel-head"><h2 class="panel-title">Trade Journal</h2></div>
      <form id="journal-form" class="stack-form" style="margin-bottom:14px;">
        <div class="form-grid-3">
          <label class="field"><span>Title</span><input name="title" required placeholder="Trade review title…" /></label>
          <label class="field"><span>Symbol</span><input name="symbol" value="${esc(state.symbol)}" required /></label>
          <label class="field"><span>Outcome</span><input name="outcome" placeholder="e.g. Followed stop rule" /></label>
        </div>
        <label class="field"><span>Rationale &amp; Lessons</span><textarea name="rationale" required placeholder="Why entered, what worked, what to refine…"></textarea></label>
        <div><button class="btn btn-primary btn-sm" type="submit">Add Journal Entry (Admin)</button></div>
      </form>
      ${
        perf?.journal?.length
          ? `<div style="display:flex;flex-direction:column;gap:8px;">
              ${perf.journal
                .slice(0, 12)
                .map(
                  (j) => `<div style="border-top:1px solid #1b2b27;padding-top:8px;">
                    <div style="display:flex;justify-content:space-between;font-size:12px;">
                      <strong>${esc(j.title)}</strong>
                      <span class="mono muted">${esc(j.symbol)} · ${esc(j.outcome)}</span>
                    </div>
                    <div class="muted" style="font-size:12px;margin-top:2px;">${esc(j.rationale)}</div>
                  </div>`,
                )
                .join("")}
            </div>`
          : `<div class="empty-state">No trade journal entries yet.</div>`
      }
    </section>
  `;
}

function renderCurrentView() {
  const root = document.getElementById("view-root");
  if (state.view === "overview") root.innerHTML = renderOverviewView();
  else if (state.view === "terminal") root.innerHTML = renderTerminalView();
  else if (state.view === "strategies") root.innerHTML = renderStrategiesView();
  else if (state.view === "backtest") root.innerHTML = renderBacktestView();
  else if (state.view === "paper") root.innerHTML = renderPaperView();
  else if (state.view === "risk") root.innerHTML = renderRiskView();
  else if (state.view === "engines") root.innerHTML = renderEnginesView();
  else if (state.view === "performance") root.innerHTML = renderPerformanceView();
  bindViewEvents();
}

function closeMobileNav() {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("mobile-backdrop").hidden = true;
}

async function navigate(view) {
  if (!VIEW_LABELS[view]) return;
  state.view = view;
  closeMobileNav();
  updateGlobalChrome();
  const root = document.getElementById("view-root");
  root.innerHTML = `<div class="loading-shell">Loading ${esc(VIEW_LABELS[view])}…</div>`;
  try {
    await loadViewData(view);
    renderCurrentView();
  } catch (err) {
    root.innerHTML = `<div class="panel"><div class="form-error">Failed to load view: ${esc(err.message)}</div></div>`;
  }
}

function openAuthModal() {
  const modal = document.getElementById("auth-modal");
  const notice = document.getElementById("auth-server-notice");
  const signOutBtn = document.getElementById("auth-signout-btn");
  document.getElementById("auth-error").hidden = true;
  document.getElementById("auth-password-input").value = "";
  if (!state.adminEnabled) {
    notice.hidden = false;
    notice.textContent = `Server admin auth is disabled (fail-closed): ${state.adminReason || "ADMIN_PASSWORD is not configured in environment."}`;
  } else {
    notice.hidden = true;
  }
  signOutBtn.hidden = !state.adminAuthenticated;
  modal.hidden = false;
}

function closeAuthModal() {
  document.getElementById("auth-modal").hidden = true;
}

function bindViewEvents() {
  document.querySelectorAll("[data-goto]").forEach((el) => {
    el.addEventListener("click", () => navigate(el.dataset.goto));
  });
  document.querySelectorAll("[data-pick-symbol]").forEach((el) => {
    el.addEventListener("click", () => {
      state.symbol = el.dataset.pickSymbol;
      navigate("terminal");
    });
  });
  document.querySelectorAll("[data-select-symbol]").forEach((el) => {
    el.addEventListener("click", () => {
      state.symbol = el.dataset.selectSymbol;
      navigate("terminal");
    });
  });
  document.querySelectorAll("[data-tf]").forEach((el) => {
    el.addEventListener("click", () => {
      state.timeframe = el.dataset.tf;
      navigate("terminal");
    });
  });

  document.getElementById("toggle-ema")?.addEventListener("click", () => {
    state.showEma = !state.showEma;
    renderCurrentView();
  });
  document.getElementById("toggle-bb")?.addEventListener("click", () => {
    state.showBollinger = !state.showBollinger;
    renderCurrentView();
  });
  document.getElementById("refresh-md")?.addEventListener("click", () => navigate("terminal"));
  document.getElementById("switch-to-sim-btn")?.addEventListener("click", () => {
    state.dataMode = "simulated";
    document.getElementById("global-data-mode").value = "simulated";
    navigate(state.view);
  });

  document.getElementById("inst-search")?.addEventListener("input", (e) => {
    state.marketSearch = e.target.value;
    renderCurrentView();
    const input = document.getElementById("inst-search");
    if (input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  });
  document.getElementById("inst-market-filter")?.addEventListener("change", (e) => {
    state.marketFilter = e.target.value;
    renderCurrentView();
  });

  document.getElementById("note-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api("/api/omniverse/notes", {
        method: "POST",
        body: JSON.stringify({
          symbol: state.symbol,
          title: fd.get("title"),
          summary: fd.get("summary"),
          sentiment: fd.get("sentiment"),
          division: "PROPRIETARY_TRADING",
        }),
      });
      toast("Research note saved.", "success");
      navigate("terminal");
    } catch (err) {
      toast(err.message, "error");
      if (err.status === 401) openAuthModal();
    }
  });

  document.querySelectorAll("[data-select-strategy]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedStrategyId = btn.dataset.selectStrategy;
      applyDefaultStrategyParams(state.selectedStrategyId);
      renderCurrentView();
    });
  });

  document.querySelectorAll("[data-param-key]").forEach((input) => {
    input.addEventListener("change", () => {
      state.strategyParams[input.dataset.paramKey] = Number(input.value);
    });
  });

  document.getElementById("send-to-backtest")?.addEventListener("click", () => navigate("backtest"));

  document.getElementById("bt-strategy-select")?.addEventListener("change", (e) => {
    state.selectedStrategyId = e.target.value;
    applyDefaultStrategyParams(state.selectedStrategyId);
    renderCurrentView();
  });

  document.getElementById("backtest-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    state.symbol = String(fd.get("symbol"));
    state.timeframe = String(fd.get("timeframe"));
    state.selectedStrategyId = String(fd.get("strategyId"));
    const payload = {
      symbol: state.symbol,
      timeframe: state.timeframe,
      strategyId: state.selectedStrategyId,
      params: state.strategyParams,
      mode: state.dataMode,
      initialCapital: Number(fd.get("initialCapital")),
      positionSizePct: Number(fd.get("positionSizePct")),
      outOfSamplePct: Number(fd.get("outOfSamplePct")),
      feeBps: Number(fd.get("feeBps")),
      slippageBps: Number(fd.get("slippageBps")),
      spreadBps: Number(fd.get("spreadBps")),
      limit: state.backtestForm.limit,
    };
    state.backtestForm = { ...state.backtestForm, ...payload };
    try {
      const res = await api("/api/omniverse/backtest", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      state.backtestResult = res.result;
      toast("Backtest completed.", "success");
      renderCurrentView();
    } catch (err) {
      toast(err.message, "error");
    }
  });

  document.getElementById("paper-order-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const type = String(fd.get("type"));
    const priceRaw = String(fd.get("price") || "").trim();
    const priceVal = priceRaw ? Number(priceRaw) : undefined;
    try {
      const res = await api("/api/omniverse/orders", {
        method: "POST",
        body: JSON.stringify({
          symbol: String(fd.get("symbol")),
          side: String(fd.get("side")),
          type,
          quantity: Number(fd.get("quantity")),
          limitPrice: type === "LIMIT" ? priceVal : undefined,
          referencePrice: priceVal,
          strategyId: String(fd.get("strategyId")),
          mode: "PAPER_ONLY",
        }),
      });
      toast(`Paper order ${res.order?.status || "submitted"} (${res.order?.symbol}).`, "success");
      navigate("paper");
    } catch (err) {
      toast(err.message, "error");
      if (err.status === 401) openAuthModal();
      else navigate("paper");
    }
  });

  document.querySelectorAll("[data-cancel-order]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await api(`/api/omniverse/orders/${encodeURIComponent(btn.dataset.cancelOrder)}/cancel`, {
          method: "POST",
        });
        toast("Order cancelled.", "success");
        navigate("paper");
      } catch (err) {
        toast(err.message, "error");
        if (err.status === 401) openAuthModal();
      }
    });
  });

  document.getElementById("reset-paper-btn")?.addEventListener("click", async () => {
    try {
      await api("/api/omniverse/portfolio/reset", {
        method: "POST",
        body: JSON.stringify({ startingCashUsd: 100000 }),
      });
      toast("Paper account reset to $100,000.00.", "success");
      navigate("paper");
    } catch (err) {
      toast(err.message, "error");
      if (err.status === 401) openAuthModal();
    }
  });

  document.getElementById("risk-limits-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api("/api/omniverse/risk/limits", {
        method: "POST",
        body: JSON.stringify({
          maxPositionExposurePct: Number(fd.get("maxPositionExposurePct")),
          maxPortfolioExposurePct: Number(fd.get("maxPortfolioExposurePct")),
          maxOrderNotionalUsd: Number(fd.get("maxOrderNotionalUsd")),
          dailyLossLimitUsd: Number(fd.get("dailyLossLimitUsd")),
          maxDrawdownPct: Number(fd.get("maxDrawdownPct")),
          duplicateWindowMs: Number(fd.get("duplicateWindowMs")),
        }),
      });
      toast("OMNI GUARD limits updated.", "success");
      navigate("risk");
    } catch (err) {
      toast(err.message, "error");
      if (err.status === 401) openAuthModal();
    }
  });

  document.getElementById("kill-switch-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const nextEngaged = !state.risk?.killSwitch?.engaged;
    try {
      await api("/api/omniverse/risk/kill-switch", {
        method: "POST",
        body: JSON.stringify({
          engaged: nextEngaged,
          reason: String(fd.get("reason") || ""),
        }),
      });
      toast(nextEngaged ? "Kill switch ENGAGED." : "Kill switch RELEASED.", nextEngaged ? "error" : "success");
      navigate("risk");
    } catch (err) {
      toast(err.message, "error");
      if (err.status === 401) openAuthModal();
    }
  });

  document.getElementById("refresh-engines-btn")?.addEventListener("click", () => navigate("engines"));

  document.getElementById("journal-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api("/api/omniverse/journal", {
        method: "POST",
        body: JSON.stringify({
          title: fd.get("title"),
          symbol: fd.get("symbol"),
          outcome: fd.get("outcome"),
          rationale: fd.get("rationale"),
          strategyId: state.selectedStrategyId,
        }),
      });
      toast("Journal entry added.", "success");
      navigate("performance");
    } catch (err) {
      toast(err.message, "error");
      if (err.status === 401) openAuthModal();
    }
  });
}

// Wire shell chrome listeners
document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => navigate(btn.dataset.view));
});

document.getElementById("menu-toggle").addEventListener("click", () => {
  document.getElementById("sidebar").classList.add("open");
  document.getElementById("mobile-backdrop").hidden = false;
});
document.getElementById("mobile-backdrop").addEventListener("click", closeMobileNav);

document.getElementById("global-data-mode").addEventListener("change", (e) => {
  state.dataMode = e.target.value;
  navigate(state.view);
});

document.getElementById("auth-btn").addEventListener("click", openAuthModal);
document.getElementById("auth-modal-close").addEventListener("click", closeAuthModal);

document.getElementById("auth-signout-btn").addEventListener("click", async () => {
  state.adminToken = null;
  state.adminAuthenticated = false;
  updateGlobalChrome();
  closeAuthModal();
  toast("Signed out of admin session.");
});

document.getElementById("auth-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const pw = document.getElementById("auth-password-input").value;
  const errBox = document.getElementById("auth-error");
  errBox.hidden = true;
  state.adminToken = pw;
  await syncAuthStatus();
  if (state.adminAuthenticated) {
    closeAuthModal();
    toast("Administrator session unlocked (in-memory only).", "success");
    renderCurrentView();
  } else {
    state.adminToken = null;
    errBox.hidden = false;
    errBox.textContent = state.adminEnabled
      ? "Invalid administrator password."
      : "Admin authentication is disabled on the server (set ADMIN_PASSWORD in environment).";
  }
});

// Boot terminal
(async () => {
  await syncAuthStatus();
  await navigate("overview");
})();
