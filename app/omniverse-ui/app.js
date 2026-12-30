import {
  renderCandlestickChart,
  renderDrawdownChart,
  renderEquityCurveChart,
  renderForecastConeChart,
  renderMacdChart,
  renderPnlSplitBar,
  renderRsiChart,
} from "./charts.js";
import {
  ENGINE_DEPENDENCIES,
  mountConduitCanvas,
  renderCommandNetwork,
  renderSelectedEngineInspector,
  renderVerticalFlowSpine,
  unmountConduitCanvas,
} from "./network.js";
import {
  bindUpgradeViewEvents,
  loadUpgradeViewData,
  renderBrokersView,
  renderIndiaMarketsView,
  renderOpsView,
  renderPortfolioView,
  renderResearchView,
} from "./upgrade-views.js";
import {
  bindBoardroomEvents,
  disconnectBoardroomStream,
  loadBoardroomData,
  renderBoardroomView,
} from "./boardroom-view.js";
import {
  bindAdminControlEvents,
  bindBeginnerHomeEvents,
  bindBeginnerPaperEvents,
  bindLearnTradingEvents,
  loadAdminControlData,
  loadBeginnerHomeData,
  loadBeginnerPaperData,
  renderAdminControlView,
  renderBeginnerHomeSection,
  renderBeginnerPaperTicket,
  renderLearnTradingView,
} from "./beginner-views.js";
import {
  bindCommandCentreEvents,
  loadCommandCentreData,
  renderCommandCentreView,
} from "./command-centre.js";
import {
  bindAutomationViewEvents,
  loadAlertsData,
  loadAutomationData,
  loadReportsData,
  loadWatchlistData,
  renderAlertsView,
  renderAutomationView,
  renderReportsView,
  renderWatchlistView,
} from "./automation-views.js";
import {
  bindVaultAndLiveEvents,
  loadBoardroomLiveData,
  loadVaultData,
  renderBoardroomLiveView,
  renderBrokerVaultView,
} from "./vault-and-live-views.js";
import {
  bindIntegrationsEvents,
  loadIntegrationsData,
  renderIntegrationsView,
} from "./integrations-view.js";
import {
  bindCopyStrategyEvents,
  bindFintechEvents,
  loadCopyStrategyData,
  loadFintechData,
  renderCopyStrategyView,
  renderFintechView,
} from "./copy-and-fintech-views.js";
import { closeActiveBoardroomSession } from "./boardroom-meeting.js";
import {
  bindGlobalMarketsEvents,
  loadApiMonitorData,
  loadCommoditiesViewData,
  loadForexViewData,
  renderApiProviderMonitorView,
  renderCommoditiesView,
  renderForexView,
} from "./global-markets-views.js";
import { bindDashboardHome, loadDashboardHomeData, renderDashboardHome } from "./dashboard-home.js";
import {
  bindIntelligenceViewEvents,
  loadIntelligenceViewData,
  renderIntelligenceView,
} from "./intelligence-view.js";
import {
  bindEngineCommandEvents,
  loadEngineCommandData,
  renderEngineCommandView,
} from "./engine-command-view.js";
import { formatInr, formatUsdWithInr } from "./currency.js";

const VIEW_LABELS = {
  overview: "Command Centre",
  india: "Indian Markets",
  terminal: "International Markets",
  crypto: "Cryptocurrency",
  forex: "Forex Terminal",
  commodities: "Commodities Terminal",
  intelligence: "Market Intelligence",
  watchlist: "Market Watchlist",
  api_monitor: "API Provider Monitor",
  brokers: "Broker Connection Centre",
  integrations: "API Management Centre",
  vault: "Broker API Vault",
  copy_strategies: "Copy Strategy Centre",
  fintech: "Global Financial Technology",
  paper: "Paper Trading",
  portfolio: "INR Portfolio",
  strategies: "Strategy Lab",
  backtest: "Backtest Centre",
  research: "Quantitative Research",
  risk: "Risk Management",
  engines: "Eight-Engine Command",
  performance: "Performance Analytics",
  automation: "Automation Control",
  reports: "Reports",
  alerts: "Alerts",
  ops: "Operations & Diagnostics",
  boardroom: "AI Boardroom",
  boardroom_live: "Boardroom Live (WebRTC)",
  learn: "Learn Trading",
  admin_control: "Admin Control — Live Access",
  settings: "Settings",
};

const ENGINE_TO_VIEW = {
  OMNI_DATA: "terminal",
  OMNI_INTELLIGENCE: "intelligence",
  OMNI_QUANT: "strategies",
  OMNI_PREDICT: "intelligence",
  OMNI_BACKTEST: "backtest",
  OMNI_GUARD: "risk",
  OMNI_EXECUTE: "paper",
  OMNI_PERFORMANCE: "performance",
};

const state = {
  view: "overview",
  gatePhase: "intro", // "intro" | "auth" | "terminal"
  dataMode: "auto", // "auto" | "simulated"
  symbol: "BTC/USDT",
  timeframe: "1h",
  marketFilter: "ALL",
  marketSearch: "",
  showEma: true,
  showBollinger: false,
  showLevels: true,
  intelRailOpen: true,
  selectedEngineId: "OMNI_DATA",
  matrixOverlayOpen: false,
  selectedStrategyId: "EMA_CROSSOVER",
  strategyParams: {},
  backtestResult: null,
  backtestHistory: [],
  backtestForm: {
    initialCapital: 100000,
    positionSizePct: 50,
    feeBps: 6,
    slippageBps: 3,
    spreadBps: 4,
    outOfSamplePct: 25,
    startDate: "",
    endDate: "",
    limit: 220,
  },
  // Server-verified HttpOnly cookie session state (never stores credentials in JS/storage)
  adminEnabled: false,
  adminAuthenticated: false,
  adminReason: null,
  sessionExpiresAt: null,
  fxState: null,
  indiaPortfolio: null,
  boardroomOverview: null,
  boardroomMeetings: [],
  boardroomTasks: [],
  boardroomSchedules: [],
  boardroomSearch: "",
  activeBoardroomMeetingId: null,
  activeBoardroomMeeting: null,
  pipelineStatus: null,
  pipelineDecisions: [],
  ccReport: null,
  ccReportPeriod: "daily",
  // Real backend snapshots
  instruments: [],
  enginesOverview: null,
  events: [],
  backendReachable: false,
  portfolio: null,
  risk: null,
  strategies: [],
  marketData: null,
  intelligence: null,
  notes: [],
  signalsData: null,
  forecast: null,
  performance: null,
  settingsData: null,
  opsHealth: null,
  products: [],
  indiaOverview: null,
  orderSymbolSearch: "",
  orderMarketFilter: "ALL",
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
  return formatUsdWithInr(v, state.fxState);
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

function fmtInr(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "—";
  const sign = n < 0 ? "-" : "";
  return `${sign}₹${Math.abs(n).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtPriceForInstrument(v, inst) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "—";
  const isInr = inst && (inst.currency === "INR" || inst.marketClass === "NSE_BSE");
  return isInr ? fmtInr(n) : fmtPrice(n);
}

function fmtTime(ts) {
  if (!ts) return "—";
  return new Date(ts).toISOString().replace("T", " ").slice(0, 19);
}

function fmtIst(ts) {
  if (!ts) return "—";
  try {
    return `${new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(new Date(ts))} IST`;
  } catch {
    return `${fmtTime(ts)} UTC`;
  }
}

function fmtAgeShort(ts) {
  if (!ts || !Number.isFinite(ts)) return "";
  const diff = Math.max(0, Date.now() - ts);
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function provenanceClass(prov) {
  if (prov === "LIVE") return "emerald";
  if (prov === "DELAYED" || prov === "HISTORICAL" || prov === "CACHED" || prov === "SIMULATED") return "amber";
  return "crimson";
}

function sessionStatusClass(status) {
  if (status === "MARKET OPEN" || status === "SPECIAL SESSION" || status === "OPEN") return "emerald";
  if (status === "PRE-OPEN" || status === "PRE_OPEN" || status === "POST_CLOSE") return "amber";
  return "crimson";
}

function estimateIndiaChargesClient(exchange, side, qty, price) {
  const notional = Math.max(0, qty * price);
  const stt = notional * 0.001;
  const exchRate = exchange === "BSE" ? 0.0000375 : 0.0000297;
  const exchTxn = notional * exchRate;
  const sebi = notional * 0.000001;
  const stamp = side === "BUY" ? notional * 0.00015 : 0;
  const gst = (exchTxn + sebi) * 0.18;
  const total = stt + exchTxn + sebi + stamp + gst;
  return { stt, exchTxn, sebi, stamp, gst, total, notional };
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

function skeletonHtml() {
  return `
    <div class="skeleton-grid">
      <div class="skeleton-card"></div>
      <div class="skeleton-card"></div>
      <div class="skeleton-card"></div>
      <div class="skeleton-card"></div>
    </div>
    <div class="skeleton-panel" style="margin-bottom:14px;"></div>
    <div class="skeleton-panel" style="height:170px;"></div>
  `;
}

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(path, { ...options, headers, credentials: "same-origin" });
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
    if (
      res.status === 401 &&
      state.gatePhase === "terminal" &&
      !path.startsWith("/api/omniverse/auth/")
    ) {
      lockToAuthGate("Session expired or unauthorized. Please re-authorize.");
    }
    throw err;
  }
  return json;
}

function updateGlobalChrome() {
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === state.view);
  });

  const authBtn = document.getElementById("auth-btn");
  if (authBtn) {
    if (state.adminAuthenticated) {
      authBtn.textContent = "Lock";
      authBtn.title = "Lock Terminal & Sign Out";
      authBtn.classList.add("btn-primary");
      authBtn.classList.remove("btn-outline");
    } else {
      authBtn.textContent = state.adminEnabled ? "Auth" : "No Auth";
      authBtn.classList.remove("btn-primary");
      authBtn.classList.add("btn-outline");
    }
  }

  const connEl = document.getElementById("backend-conn-status");
  const connLabel = document.getElementById("backend-conn-label");
  if (connEl && connLabel) {
    connEl.classList.remove("online", "warn", "err");
    if (!state.backendReachable || !state.enginesOverview) {
      connEl.classList.add("err");
      connLabel.textContent = "OFFLINE";
    } else if (state.risk?.killSwitch?.engaged) {
      connEl.classList.add("err");
      connLabel.textContent = "HALTED";
    } else if (state.enginesOverview.degradedCount > 0) {
      connEl.classList.add("warn");
      connLabel.textContent = `${state.enginesOverview.healthyCount}/${state.enginesOverview.engineCount} DEG`;
    } else {
      connEl.classList.add("online");
      connLabel.textContent = `${state.enginesOverview.healthyCount}/${state.enginesOverview.engineCount} LIVE`;
    }
  }

  const sg = document.getElementById("sidebar-guard");
  if (sg) {
    const halted = Boolean(state.risk?.killSwitch?.engaged);
    sg.classList.toggle("halted", halted);
    const t = document.getElementById("sidebar-guard-text");
    if (t) t.textContent = halted ? "KILL SWITCH ENGAGED" : "Risk Protection Active";
  }
  const banner = document.getElementById("kill-switch-banner");
  const ks = state.risk?.killSwitch;
  if (banner) {
    if (ks?.engaged) {
      banner.hidden = false;
      const reasonEl = document.getElementById("kill-switch-banner-reason");
      if (reasonEl) reasonEl.textContent = ks.reason || "All new paper orders are halted by OMNI GUARD.";
    } else {
      banner.hidden = true;
    }
  }

  const opsPill = document.getElementById("ops-status-pill");
  const opsLabel = document.getElementById("ops-status-label");
  if (opsPill && opsLabel) {
    opsPill.classList.remove("online", "warn", "err");
    const oh = state.opsHealth;
    if (!oh) {
      opsLabel.textContent = "OPS —";
    } else if (oh.status === "HEALTHY") {
      opsPill.classList.add("online");
      opsLabel.textContent = "OPS OK";
    } else if (oh.status === "DEGRADED") {
      opsPill.classList.add("warn");
      opsLabel.textContent = "OPS DEG";
    } else {
      opsPill.classList.add("err");
      opsLabel.textContent = "OPS ERR";
    }
  }

  renderMidTicker();
  renderBottomDock();
}

function renderMidTicker() {
  const symEl = document.getElementById("ticker-symbol");
  const provEl = document.getElementById("ticker-prov");
  const guardEl = document.getElementById("ticker-guard");
  const chainEl = document.getElementById("ticker-chain");
  const prodEl = document.getElementById("ticker-products");
  const callsEl = document.getElementById("ticker-calls");
  if (symEl) symEl.textContent = `${state.symbol} · ${state.timeframe}`;
  if (provEl) {
    const prov = state.marketData?.provenance || "—";
    provEl.textContent = `FEED: ${prov}`;
    provEl.className = provenanceClass(prov);
  }
  if (guardEl) {
    const engaged = Boolean(state.risk?.killSwitch?.engaged);
    guardEl.textContent = engaged ? "OMNI GUARD: HALTED" : "OMNI GUARD: ENFORCED";
    guardEl.className = engaged ? "crimson" : "teal";
  }
  if (chainEl) {
    const oh = state.opsHealth;
    if (oh) {
      chainEl.textContent = `AUDIT: ${oh.auditChainValid ? "VALID" : "INVALID"} · RECON: ${oh.reconciled ? "OK" : "DRIFT"}`;
      chainEl.className = `hide-mobile ${oh.auditChainValid && oh.reconciled ? "emerald" : "amber"}`;
    } else {
      chainEl.textContent = "CHAIN: —";
    }
  }
  if (prodEl) {
    const pc = state.products?.length || 0;
    prodEl.textContent = pc ? `P1–P${pc}: ACTIVE` : "P1–P3: —";
    prodEl.className = `hide-mobile ${pc ? "cyan" : "muted"}`;
  }
  if (callsEl) {
    const totalCalls = (state.enginesOverview?.engines || []).reduce((acc, e) => acc + (e.invocationCount || 0), 0);
    callsEl.textContent = `${totalCalls.toLocaleString("en-US")} ENGINE CALLS`;
  }
}

function renderBottomDock() {
  // 1. LOG pane (real timestamped events from /api/omniverse/events)
  const logList = document.getElementById("dock-log-list");
  const logCount = document.getElementById("dock-log-count");
  const evs = state.events || [];
  if (logCount) logCount.textContent = `${evs.length} EVENTS`;
  if (logList) {
    if (evs.length) {
      logList.innerHTML = evs
        .slice(0, 8)
        .map((ev) => {
          const ts = new Date(ev.timestamp).toISOString().slice(11, 19);
          const lvl = ev.severity === "CRITICAL" ? "ERR" : ev.severity === "WARN" ? "WRN" : ev.severity === "SUCCESS" ? "OK" : "INF";
          const cls = ev.severity === "CRITICAL" ? "crimson" : ev.severity === "WARN" ? "amber" : ev.severity === "SUCCESS" ? "teal" : "purple";
          return `<div class="dock-log-row">
            <span class="muted">${esc(ts)}</span>
            <span class="${cls}">${lvl}</span>
            <span class="src muted">${esc(ev.source.replace("OMNI ", ""))}</span>
            <span class="msg">${esc(ev.code)} · ${esc(ev.message)}</span>
          </div>`;
        })
        .join("");
    } else if (state.opsHealth) {
      const oh = state.opsHealth;
      const ts = new Date(oh.checkedAt || Date.now()).toISOString().slice(11, 19);
      logList.innerHTML = `
        <div class="dock-log-row"><span class="muted">${esc(ts)}</span><span class="cyan">INF</span><span class="src muted">OPS</span><span class="msg">status=${esc(oh.status)} · engines=${oh.engineCount}/8 · uptime=${oh.uptimeSeconds}s</span></div>
        <div class="dock-log-row"><span class="muted">${esc(ts)}</span><span class="${oh.auditChainValid ? "teal" : "crimson"}">${oh.auditChainValid ? "OK" : "ERR"}</span><span class="src muted">AUDIT</span><span class="msg">chain=${oh.auditChainValid ? "VALID" : "INVALID"} · reconciled=${oh.reconciled ? "TRUE" : "FALSE"}</span></div>
        <div class="dock-log-row"><span class="muted">${esc(ts)}</span><span class="${oh.databaseStatus === "HEALTHY" || oh.databaseStatus === "OK" ? "teal" : "amber"}">${oh.databaseStatus === "HEALTHY" || oh.databaseStatus === "OK" ? "OK" : "WRN"}</span><span class="src muted">STORE</span><span class="msg">persistence=${esc(oh.persistenceStatus)} · db=${esc(oh.databaseStatus)}</span></div>
        <div class="dock-log-row"><span class="muted">${esc(ts)}</span><span class="purple">INF</span><span class="src muted">FEED</span><span class="msg">binance=${esc(oh.providers?.binancePublicRest || "UNKNOWN")} · sim=${esc(oh.providers?.offlineSimulator || "AVAILABLE")}</span></div>
      `;
    } else {
      logList.innerHTML = `<div class="muted">No events logged yet. Run a backtest or submit a paper order.</div>`;
    }
  }

  // 2. DISPATCHER · ENGINES horizontal bar chart
  const engBars = document.getElementById("dock-engine-bars");
  const engSum = document.getElementById("dock-eng-summary");
  const engines = state.enginesOverview?.engines || [];
  if (engSum && state.enginesOverview) {
    engSum.textContent = `${state.enginesOverview.healthyCount}/${state.enginesOverview.engineCount} NOMINAL`;
  }
  if (engBars) {
    if (engines.length) {
      const maxCalls = Math.max(1, ...engines.map((e) => e.invocationCount || 0));
      const barColors = {
        OMNI_DATA: "",
        OMNI_INTELLIGENCE: "purple",
        OMNI_QUANT: "emerald",
        OMNI_PREDICT: "purple",
        OMNI_BACKTEST: "emerald",
        OMNI_GUARD: "amber",
        OMNI_EXECUTE: "",
        OMNI_PERFORMANCE: "red",
      };
      engBars.innerHTML = engines
        .map((e) => {
          const pct = Math.max(4, Math.round(((e.invocationCount || 0) / maxCalls) * 100));
          const colClass = e.status === "OFFLINE" ? "red" : e.status === "DEGRADED" ? "amber" : barColors[e.id] || "";
          return `<div class="dock-bar-row">
            <span class="muted">${esc(e.code)} ${esc(e.name.replace("OMNI ", "").slice(0, 6).toLowerCase())}</span>
            <div class="dock-bar-track"><div class="dock-bar-fill ${colClass}" style="width:${pct}%"></div></div>
            <span class="num-right">${e.invocationCount}</span>
          </div>`;
        })
        .join("");
    } else {
      engBars.innerHTML = `<div class="muted">Engine health unavailable.</div>`;
    }
  }

  // 3. OUTPUT · PAPER EQUITY · INR (VIRTUAL) readout
  const eqEl = document.getElementById("dock-equity-val");
  const metaEl = document.getElementById("dock-output-meta");
  const ip = state.indiaPortfolio;
  const p = state.portfolio;
  const s = state.performance?.summary;
  if (eqEl) {
    if (ip) {
      eqEl.textContent = formatInr(ip.equityInr);
      const retInr = ip.initialCashInr > 0 ? ip.equityInr - ip.initialCashInr : 0;
      eqEl.className = `dock-big-num ${retInr < 0 ? "crimson" : "teal"}`;
    } else if (p) {
      eqEl.textContent = fmtUsd(p.equityUsd);
      const ret = p.initialCashUsd > 0 ? p.equityUsd - p.initialCashUsd : 0;
      eqEl.className = `dock-big-num ${ret < 0 ? "crimson" : "teal"}`;
    } else {
      eqEl.textContent = "—";
    }
  }
  if (metaEl && ip) {
    const retPct = ip.initialCashInr > 0 ? ((ip.equityInr - ip.initialCashInr) / ip.initialCashInr) * 100 : 0;
    metaEl.innerHTML = `
      <span>RET <strong class="${retPct >= 0 ? "teal" : "crimson"}">${fmtPct(retPct, true)}</strong></span>
      <span>FILLS <strong>${ip.trades?.length ?? 0}</strong></span>
      <span>OPEN <strong>${ip.positions?.length ?? 0}</strong></span>
      <span>DD <strong class="crimson">-${fmtPct(ip.drawdownPct)}</strong></span>
    `;
  } else if (metaEl && p) {
    const retPct = p.initialCashUsd > 0 ? ((p.equityUsd - p.initialCashUsd) / p.initialCashUsd) * 100 : 0;
    metaEl.innerHTML = `
      <span>RET <strong class="${retPct >= 0 ? "teal" : "crimson"}">${fmtPct(retPct, true)}</strong></span>
      <span>FILLS <strong>${s?.totalExecutions ?? 0}</strong></span>
      <span>OPEN <strong>${p.positions?.length ?? 0}</strong></span>
      <span>DD <strong class="crimson">-${fmtPct(p.drawdownPct)}</strong></span>
    `;
  }
}

async function syncAuthStatus() {
  try {
    const s = await api("/api/omniverse/auth/session");
    state.adminEnabled = Boolean(s.enabled);
    state.adminAuthenticated = Boolean(s.authenticated);
    state.adminReason = s.reason || null;
    state.sessionExpiresAt = s.expiresAt || null;
  } catch {
    state.adminEnabled = false;
    state.adminAuthenticated = false;
    state.sessionExpiresAt = null;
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

async function loadCoreData() {
  try {
    const [
      engines,
      eventsRes,
      portfolio,
      risk,
      instrumentsRes,
      stratRes,
      perf,
      btHist,
      opsHealth,
      productsRes,
      fxRes,
      indiaPfRes,
    ] = await Promise.all([
      api("/api/omniverse/engines"),
      api("/api/omniverse/events").catch(() => ({ events: [] })),
      api("/api/omniverse/portfolio").catch(() => null),
      api("/api/omniverse/risk").catch(() => null),
      api("/api/omniverse/instruments"),
      api("/api/omniverse/strategies"),
      api("/api/omniverse/performance").catch(() => null),
      api("/api/omniverse/backtests"),
      api("/api/v1/ops/health").catch(() => null),
      api("/api/v1/products").catch(() => ({ products: [] })),
      api("/api/omniverse/fx/usd-inr").catch(() => ({ available: false })),
      api("/api/omniverse/india/portfolios").catch(() => ({ portfolios: [] })),
    ]);
    state.backendReachable = true;
    state.enginesOverview = engines;
    state.events = eventsRes?.events || [];
    state.portfolio = portfolio;
    state.risk = risk;
    state.instruments = instrumentsRes.instruments || [];
    state.strategies = stratRes.strategies || [];
    state.performance = perf;
    state.backtestHistory = btHist.history || [];
    state.opsHealth = opsHealth;
    state.products = productsRes?.products || [];
    state.fxState = fxRes || { available: false };
    state.indiaPortfolio = indiaPfRes?.portfolios?.[0] || null;
    if (!state.backtestResult && state.backtestHistory.length) {
      state.backtestResult = state.backtestHistory[0];
    }
    if (state.strategies.length && !Object.keys(state.strategyParams).length) {
      applyDefaultStrategyParams(state.selectedStrategyId);
    }
  } catch (err) {
    state.backendReachable = false;
    updateGlobalChrome();
    throw err;
  }
  updateGlobalChrome();
}

async function loadViewData(view, options = {}) {
  const refreshParam = options.bypassCache ? "&refresh=true" : "";
  await loadCoreData();
  if (view === "overview") {
    await Promise.all([
      loadBeginnerHomeData(state, api),
      loadCommandCentreData(state, api),
      loadDashboardHomeData(state, api),
    ]);
    return;
  }
  if (view === "learn") {
    return;
  }
  if (view === "admin_control") {
    await loadAdminControlData(state, api);
    return;
  }
  if (view === "paper") {
    await loadBeginnerPaperData(state, api);
  }
  if (view === "watchlist") {
    await loadWatchlistData(state, api);
    return;
  }
  if (view === "automation") {
    await loadAutomationData(state, api);
    return;
  }
  if (view === "reports") {
    await loadReportsData(state, api);
    return;
  }
  if (view === "alerts") {
    await loadAlertsData(state, api);
    return;
  }
  if (view === "integrations") {
    await loadIntegrationsData(state, api);
    return;
  }
  if (view === "copy_strategies") {
    await loadCopyStrategyData(state, api);
    return;
  }
  if (view === "fintech") {
    await loadFintechData(state, api);
    return;
  }
  if (view === "vault") {
    await loadVaultData(state, api);
    return;
  }
  if (view === "boardroom_live") {
    await loadBoardroomLiveData(state, api);
    return;
  }
  if (view === "boardroom") {
    await loadBoardroomData(state, api);
    return;
  }
  if (view === "forex") {
    await loadForexViewData(state, api);
    updateGlobalChrome();
    return;
  }
  if (view === "commodities") {
    await loadCommoditiesViewData(state, api);
    updateGlobalChrome();
    return;
  }
  if (view === "api_monitor") {
    await loadApiMonitorData(state, api);
    updateGlobalChrome();
    return;
  }
  if (view === "intelligence") {
    await loadIntelligenceViewData(state, api);
    updateGlobalChrome();
    return;
  }
  if (view === "engines") {
    await loadEngineCommandData(state, api);
    updateGlobalChrome();
    return;
  }
  if (view === "crypto") {
    state.marketFilter = "CRYPTO";
    const cryptoInst = state.instruments.find((i) => i.marketClass === "CRYPTO");
    if (cryptoInst && (!state.symbol || state.instruments.find((i) => i.symbol === state.symbol)?.marketClass !== "CRYPTO")) {
      state.symbol = cryptoInst.symbol;
    }
  }
  if (view === "terminal" || view === "crypto") {
    const [md, intel, fcRes] = await Promise.all([
      api(
        `/api/omniverse/market-data?symbol=${encodeURIComponent(state.symbol)}&timeframe=${encodeURIComponent(
          state.timeframe,
        )}&mode=${encodeURIComponent(state.dataMode)}&limit=120${refreshParam}`,
      ),
      api(
        `/api/omniverse/intelligence?symbol=${encodeURIComponent(state.symbol)}&timeframe=${encodeURIComponent(
          state.timeframe,
        )}&mode=${encodeURIComponent(state.dataMode)}`,
      ),
      view === "overview"
        ? api(
            `/api/omniverse/predict?symbol=${encodeURIComponent(state.symbol)}&timeframe=${encodeURIComponent(
              state.timeframe,
            )}&mode=${encodeURIComponent(state.dataMode)}&horizon=12`,
          ).catch(() => null)
        : Promise.resolve(null),
    ]);
    state.marketData = md;
    state.intelligence = intel.report;
    state.notes = intel.allNotes || [];
    if (view === "overview") {
      state.forecast = fcRes?.forecast || null;
      // Refresh engine & ops stats so E1/E2/E4 invocation counters and provider health reflect this fetch
      const [refEng, refOps] = await Promise.all([
        api("/api/omniverse/engines").catch(() => state.enginesOverview),
        api("/api/v1/ops/health").catch(() => state.opsHealth),
      ]);
      state.enginesOverview = refEng;
      state.opsHealth = refOps;
    }
  } else if (view === "strategies") {
    const [md, sig] = await Promise.all([
      api(
        `/api/omniverse/market-data?symbol=${encodeURIComponent(state.symbol)}&timeframe=${encodeURIComponent(
          state.timeframe,
        )}&mode=${encodeURIComponent(state.dataMode)}&limit=140${refreshParam}`,
      ),
      api(
        `/api/omniverse/signals?symbol=${encodeURIComponent(state.symbol)}&timeframe=${encodeURIComponent(
          state.timeframe,
        )}&strategyId=${encodeURIComponent(state.selectedStrategyId)}&mode=${encodeURIComponent(state.dataMode)}`,
      ),
    ]);
    state.marketData = md;
    state.signalsData = sig;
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
  } else if (view === "paper") {
    const [md, indiaOv] = await Promise.all([
      api(
        `/api/omniverse/market-data?symbol=${encodeURIComponent(state.symbol)}&timeframe=${encodeURIComponent(
          state.timeframe,
        )}&mode=${encodeURIComponent(state.dataMode)}&limit=40${refreshParam}`,
      ),
      api(
        `/api/omniverse/india/overview?mode=${encodeURIComponent(state.dataMode)}${refreshParam}`,
      ).catch(() => null),
    ]);
    state.marketData = md;
    state.indiaOverview = indiaOv;
  } else if (view === "settings") {
    state.settingsData = await api("/api/omniverse/settings");
  } else {
    await loadUpgradeViewData(view, api, state);
  }
  updateGlobalChrome();
}

function segBlocks(fillPct, tone = "") {
  const filled = Math.max(0, Math.min(12, Math.round((fillPct / 100) * 12)));
  let html = "";
  for (let i = 0; i < 12; i += 1) {
    const cls = i < filled ? `seg-b on ${tone}` : "seg-b";
    html += `<span class="${cls}"></span>`;
  }
  return `<div class="seg-blocks">${html}</div>`;
}

function miniSpark(candles) {
  const bars = (candles || []).slice(-18);
  if (!bars.length) {
    return `<div class="mini-spark">${Array.from({ length: 14 }, () => `<span style="height:25%"></span>`).join("")}</div>`;
  }
  const closes = bars.map((c) => c.close);
  const lo = Math.min(...closes);
  const hi = Math.max(...closes);
  const span = Math.max(1e-6, hi - lo);
  return `<div class="mini-spark">${bars
    .map((b, idx) => {
      const h = Math.max(12, Math.round(((b.close - lo) / span) * 100));
      const up = b.close >= b.open;
      return `<span class="${!up ? "red" : idx === bars.length - 1 ? "hi" : ""}" style="height:${h}%"></span>`;
    })
    .join("")}</div>`;
}

function miniLineSpark(candles, color = "#C855E8") {
  const pts = (candles || []).slice(-28);
  if (pts.length < 2) {
    return `<svg viewBox="0 0 120 22" class="ref-spark-svg" aria-hidden="true"><line x1="0" y1="11" x2="120" y2="11" stroke="#1B333B" stroke-dasharray="2 3" /></svg>`;
  }
  const closes = pts.map((c) => c.close);
  const lo = Math.min(...closes);
  const hi = Math.max(...closes);
  const span = Math.max(1e-6, hi - lo);
  const path = closes
    .map((v, i) => {
      const x = (i / (closes.length - 1)) * 120;
      const y = 20 - ((v - lo) / span) * 17;
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return `<svg viewBox="0 0 120 22" preserveAspectRatio="none" class="ref-spark-svg" aria-hidden="true">
    <path d="${path} L120,22 L0,22 Z" fill="${color}" fill-opacity="0.12" />
    <path d="${path}" fill="none" stroke="${color}" stroke-width="1.2" />
  </svg>`;
}

function renderOverviewView() {
  const p = state.portfolio;
  const r = state.risk;
  const perf = state.performance;
  const eng = state.enginesOverview;
  const engines = eng?.engines || [];
  const byId = new Map(engines.map((e) => [e.id, e]));
  const lim = r?.limits;
  const util = r?.utilization;
  const md = state.marketData;
  const intel = state.intelligence;

  const expPct = lim?.maxPortfolioExposurePct ? Math.min(100, ((util?.exposurePct || 0) / lim.maxPortfolioExposurePct) * 100) : 0;
  const ddPct = lim?.maxDrawdownPct ? Math.min(100, ((util?.drawdownPct || 0) / lim.maxDrawdownPct) * 100) : 0;
  const dailyLoss = Math.max(0, -(util?.dailyRealizedPnlUsd || 0));
  const dlPct = lim?.dailyLossLimitUsd ? Math.min(100, (dailyLoss / lim.dailyLossLimitUsd) * 100) : 0;
  const retPct = p && p.initialCashUsd > 0 ? ((p.equityUsd - p.initialCashUsd) / p.initialCashUsd) * 100 : 0;
  const totalCalls = engines.reduce((acc, e) => acc + (e.invocationCount || 0), 0);
  const totalErrs = engines.reduce((acc, e) => acc + (e.errorCount || 0), 0);
  const rejectedCount = (r?.auditLog || []).filter((a) => a.decision === "REJECTED" || a.decision === "KILL_SWITCH").length;
  const killOn = Boolean(r?.killSwitch?.engaged);
  const lastClose = md?.stats?.lastClose;
  const firstClose = md?.candles?.[0]?.close;
  const chgPct = firstClose && lastClose ? ((lastClose - firstClose) / firstClose) * 100 : null;
  const maxCalls = Math.max(1, ...engines.map((e) => e.invocationCount || 0));

  const nodeCard = (id, label, accentClass, rows, footLeft, footRight, extraHtml = "") => {
    const e = byId.get(id);
    const isSel = state.selectedEngineId === id;
    const st = e?.status || "N/A";
    const stCls = st === "HEALTHY" || st === "SIMULATED" ? "emerald" : st === "DEGRADED" ? "amber" : "crimson";
    const loadPct = e ? Math.max(4, Math.round(((e.invocationCount || 0) / maxCalls) * 100)) : 0;
    return `<article class="ref-node-card ${accentClass} ${isSel ? "selected" : ""}" data-select-engine="${esc(id)}" role="button" tabindex="0">
      <div>
        <div class="ref-node-head">
          <span class="ref-node-name">${esc(label)}</span>
          <span class="ref-node-state ${stCls}">${esc(st)}</span>
        </div>
        ${rows.map(([k, v, cls]) => `<div class="ref-node-kv"><span>${esc(k)}</span><span class="${cls || ""}">${esc(v)}</span></div>`).join("")}
        ${extraHtml}
        <div class="ref-node-micro" title="Relative invocation share"><span style="width:${loadPct}%"></span></div>
      </div>
      <div class="ref-node-foot"><span>${esc(footLeft)} · ${esc(footRight)}</span><button class="seg-btn" style="padding:0;color:var(--cyan);font-size:8.5px;" data-goto-engine-view="${esc(id)}" type="button">OPEN →</button></div>
    </article>`;
  };

  // Real 32-cell dot-matrix heatmap reflecting actual E1-E8 health + real OMNI GUARD audits
  const matrixCells = Array.from({ length: 32 }, (_, idx) => {
    if (idx < engines.length * 3) {
      const e = engines[Math.floor(idx / 3)];
      if (!e) return `<span></span>`;
      if (e.status === "OFFLINE") return `<span class="red"></span>`;
      if (e.status === "DEGRADED") return `<span class="amber"></span>`;
      return `<span class="${e.invocationCount > 0 ? "hi" : "on"}"></span>`;
    }
    const auditIdx = idx - engines.length * 3;
    const ev = (r?.auditLog || [])[auditIdx];
    if (!ev) return `<span></span>`;
    if (ev.decision === "REJECTED" || ev.decision === "KILL_SWITCH") return `<span class="red"></span>`;
    if (ev.decision === "ALLOWED") return `<span class="hi"></span>`;
    return `<span class="amber"></span>`;
  }).join("");

  const e1 = byId.get("OMNI_DATA");
  const e2 = byId.get("OMNI_INTELLIGENCE");
  const e3 = byId.get("OMNI_QUANT");
  const e4 = byId.get("OMNI_PREDICT");
  const e5 = byId.get("OMNI_BACKTEST");
  const e6 = byId.get("OMNI_GUARD");
  const e7 = byId.get("OMNI_EXECUTE");
  const e8 = byId.get("OMNI_PERFORMANCE");
  const lastBt = state.backtestHistory[0];
  const sel = byId.get(state.selectedEngineId) || engines[0];
  const selDeps = sel ? ENGINE_DEPENDENCIES[sel.id] || [] : [];
  const selTone =
    sel?.id === "OMNI_GUARD" && killOn
      ? "tone-red"
      : sel?.id === "OMNI_GUARD"
        ? "tone-amber"
        : sel?.id === "OMNI_PREDICT" || sel?.id === "OMNI_INTELLIGENCE"
          ? "tone-purple"
          : sel?.status === "DEGRADED"
            ? "tone-amber"
            : sel?.status === "OFFLINE"
              ? "tone-red"
              : "";

  const chartAlerts = [
    ...(r?.auditLog || [])
      .filter((a) => a.decision === "REJECTED" || a.decision === "KILL_SWITCH")
      .slice(0, 3)
      .map((a) => ({
        timestamp: a.timestamp,
        label: a.decision === "KILL_SWITCH" ? "HALT" : "GUARD",
        severity: "CRITICAL",
        message: `${a.code}: ${a.reason || ""}`,
      })),
    ...(p?.trades || [])
      .filter((t) => t.symbol === state.symbol)
      .slice(0, 3)
      .map((t) => ({
        timestamp: t.executedAt,
        label: t.side === "BUY" ? "BUY" : "SELL",
        severity: "INFO",
        message: `Paper ${t.side} ${t.quantity} @ ${fmtPrice(t.price)}`,
      })),
  ];

  return `
    <div class="ref-canvas">
      <!-- ZONE 1 (~20.5%): LEFT COMPACT TELEMETRY RAIL (6 dense cards filling full height, zero black voids) -->
      <aside class="ref-left-stack" aria-label="Account and Risk Telemetry">
        <div class="ref-mini-card" data-goto="terminal" role="button" tabindex="0">
          <div class="ref-mini-head"><span class="ref-mini-title">market</span><span class="ref-mini-badge ${provenanceClass(md?.provenance)}">${esc(md?.provenance || "—")}</span></div>
          <div>
            <div class="ref-mini-val" style="font-size:12px;">${esc(state.symbol)} <span class="${chgPct >= 0 ? "emerald" : "crimson"}" style="font-size:9.5px;">${chgPct != null ? fmtPct(chgPct, true) : ""}</span></div>
            <div class="ref-mini-sub">px ${fmtPrice(lastClose)} · ${esc(state.timeframe)} · ${md?.quality?.validCount ?? 0}b</div>
          </div>
          <div>
            ${miniSpark(md?.candles)}
            <div class="ref-mini-meta-row" style="margin-top:3px;"><span>Q${md?.quality?.qualityScore ?? "—"}/100</span><span>${esc(state.opsHealth?.providers?.binancePublicRest || "AUTO")}</span></div>
          </div>
        </div>

        <div class="ref-mini-card" data-goto="paper" role="button" tabindex="0">
          <div class="ref-mini-head"><span class="ref-mini-title">equity</span><span class="ref-mini-badge">PAPER</span></div>
          <div>
            <div class="ref-mini-val">${fmtUsd(p?.equityUsd)}</div>
            <div class="ref-mini-sub ${retPct >= 0 ? "emerald" : "crimson"}">${fmtPct(retPct, true)} vs start</div>
          </div>
          <div>
            ${segBlocks(Math.max(12, Math.min(100, 60 + retPct * 4)), retPct < 0 ? "red" : "")}
            <div class="ref-mini-meta-row" style="margin-top:3px;"><span>init ${fmtUsd(p?.initialCashUsd)}</span><span>PAPER_ONLY</span></div>
          </div>
        </div>

        <div class="ref-mini-card" data-goto="paper" role="button" tabindex="0">
          <div class="ref-mini-head"><span class="ref-mini-title">positions</span><span class="ref-mini-badge">${p?.positions?.length ?? 0} OPEN</span></div>
          <div>
            <div class="ref-mini-val">${fmtUsd(p?.investedUsd)}</div>
            <div class="ref-mini-sub">cash ${fmtUsd(p?.cashUsd)}</div>
          </div>
          <div>
            ${segBlocks(expPct, expPct > 85 ? "red" : expPct > 65 ? "amber" : "")}
            <div class="ref-mini-meta-row" style="margin-top:3px;"><span>exp ${fmtPct(util?.exposurePct)}</span><span>rest ${p?.openOrders?.length ?? 0}</span></div>
          </div>
        </div>

        <div class="ref-mini-card" data-goto="strategies" role="button" tabindex="0">
          <div class="ref-mini-head"><span class="ref-mini-title">strategy</span><span class="ref-mini-badge">${state.strategies.length} MOD</span></div>
          <div>
            <div class="ref-mini-val" style="font-size:10.5px;">${esc(state.selectedStrategyId.slice(0, 16))}</div>
            <div class="ref-mini-sub">bt ${lastBt ? fmtPct(lastBt.metrics.totalReturnPct, true) : "—"} · sr ${lastBt?.metrics?.sharpeRatio ?? "—"}</div>
          </div>
          <div>
            ${segBlocks(lastBt ? Math.min(100, Math.max(10, 50 + lastBt.metrics.totalReturnPct * 2)) : 16, "purple")}
            <div class="ref-mini-meta-row" style="margin-top:3px;"><span>runs ${state.backtestHistory.length}</span><span>${state.instruments.length} mkts</span></div>
          </div>
        </div>

        <div class="ref-mini-card err" data-goto="risk" role="button" tabindex="0">
          <div class="ref-mini-head"><span class="ref-mini-title">risk_budget</span><span class="ref-mini-badge crimson">${killOn ? "HALT" : "GUARD"}</span></div>
          <div>
            <div class="ref-mini-val">-${fmtPct(p?.drawdownPct)} <span style="font-size:9px;color:var(--text-muted)">/ ${lim?.maxDrawdownPct ?? 15}%</span></div>
            <div class="ref-mini-sub">day ${fmtUsd(dailyLoss)} / ${fmtUsd(lim?.dailyLossLimitUsd)}</div>
          </div>
          <div>
            ${segBlocks(Math.max(ddPct, dlPct), killOn || ddPct > 80 ? "red" : "amber")}
            <div class="ref-mini-meta-row" style="margin-top:3px;"><span>audit ${r?.auditLog?.length ?? 0}</span><span class="${rejectedCount ? "crimson" : ""}">rej ${rejectedCount}</span></div>
          </div>
        </div>

        <div class="ref-mini-card" data-goto="performance" role="button" tabindex="0">
          <div class="ref-mini-head"><span class="ref-mini-title">ops_perf</span><span class="ref-mini-badge ${state.opsHealth?.status === "HEALTHY" ? "emerald" : "amber"}">${esc(state.opsHealth?.status || "INIT")}</span></div>
          <div>
            <div class="ref-mini-val ${((p?.realizedPnlUsd || 0) + (p?.unrealizedPnlUsd || 0)) >= 0 ? "emerald" : "crimson"}">${fmtUsd((p?.realizedPnlUsd || 0) + (p?.unrealizedPnlUsd || 0))}</div>
            <div class="ref-mini-sub">win ${fmtPct(perf?.summary?.winRatePct)} · fills ${perf?.summary?.totalExecutions ?? 0}</div>
          </div>
          <div>
            ${segBlocks(perf?.summary?.winRatePct || 0, state.opsHealth?.status === "DEGRADED" ? "amber" : "")}
            <div class="ref-mini-meta-row" style="margin-top:3px;"><span>db ${esc(state.opsHealth?.databaseStatus || "—")}</span><span>chain ${state.opsHealth?.auditChainValid ? "OK" : "—"}</span></div>
          </div>
        </div>
      </aside>

      <!-- ZONE 2 (~16%): CENTRAL LAYERED FIBRE-OPTIC CONDUIT -->
      <div class="ref-spine-col">
        ${renderVerticalFlowSpine(engines, state.selectedEngineId, { killSwitchEngaged: killOn })}
      </div>

      <!-- ZONE 3 (~64%): DENSE 3-TIER OPERATIONAL WORKSPACE -->
      <div class="ref-right-area">
        <!-- Tier 1: Compact Session / Book / Policy Strip -->
        <div class="ref-tier1-grid">
          <div class="ref-ctx-card accent-cyan" data-goto="terminal" role="button" tabindex="0">
            <div class="ref-ctx-head"><span>plan_feed</span><span class="cyan">${esc(md?.provenance || "—")}</span></div>
            <div class="ref-ctx-meta"><span>${esc(state.symbol)} · ${esc(state.timeframe)}</span><span>${md?.quality?.validCount ?? 0} bars · Q${md?.quality?.qualityScore ?? "—"}</span></div>
          </div>
          <div class="ref-ctx-card accent-emerald" data-goto="paper" role="button" tabindex="0">
            <div class="ref-ctx-head"><span>paper_book</span><span class="emerald">${p?.positions?.length ?? 0} open / ${p?.openOrders?.length ?? 0} rest</span></div>
            <div class="ref-ctx-meta"><span>exp ${fmtPct(util?.exposurePct)}</span><span>PAPER_ONLY</span></div>
          </div>
          <div class="ref-ctx-card accent-violet" data-goto="engines" role="button" tabindex="0">
            <div class="ref-ctx-head"><span>omni_session</span><span class="violet">${eng ? `${eng.healthyCount}/${eng.engineCount} UP` : "—"}</span></div>
            <div class="ref-ctx-meta"><span>${esc(intel?.regime || "—")}</span><span>vol ${intel ? fmtPct(intel.volatilityAnnualizedPct) : "—"}</span></div>
          </div>
        </div>

        <!-- Tier 2: Research Operational Engines (Scanner | Analyst Sparkline | Brain) -->
        <div class="ref-node-grid-top">
          ${nodeCard(
            "OMNI_DATA",
            "E1 · scanner",
            "",
            [
              ["feed", md?.provenance || "—", provenanceClass(md?.provenance)],
              ["bars", `${md?.quality?.validCount ?? 0}`],
              ["quality", md?.quality ? `${md.quality.qualityScore}/100` : "—"],
            ],
            `${e1?.invocationCount ?? 0} calls`,
            `${e1?.avgLatencyMs ?? "—"}ms`,
          )}
          ${nodeCard(
            "OMNI_INTELLIGENCE",
            "E2 · analyst",
            "accent-purple",
            [
              ["regime", intel?.regime ? intel.regime.slice(0, 12) : "—", "violet"],
              ["trend", intel ? `${Math.round(intel.trendStrength * 100)}%` : "—"],
              ["notes", `${state.notes.length}`],
            ],
            `${e2?.invocationCount ?? 0} calls`,
            `${e2?.avgLatencyMs ?? "—"}ms`,
            miniLineSpark(md?.candles, "#C855E8"),
          )}
          ${nodeCard(
            "OMNI_QUANT",
            "E3 · brain",
            "accent-emerald",
            [
              ["models", `${state.strategies.length} active`, "emerald"],
              ["active", state.selectedStrategyId.slice(0, 11)],
              ["symbols", `${state.instruments.length}`],
            ],
            `${e3?.invocationCount ?? 0} calls`,
            `${e3?.avgLatencyMs ?? "—"}ms`,
          )}
        </div>

        <!-- Tier 3: Left 2x2 (Verify/Guard | Predict | Execute | Deny/Perf) + Right Stack (Backtest + Matrix Total) -->
        <div class="ref-tier3-split">
          <div class="ref-tier3-left">
            ${nodeCard(
              "OMNI_GUARD",
              "E6 · verify_guard",
              "accent-red",
              [
                ["mode", killOn ? "KILL SWITCH" : "ENFORCED", killOn ? "crimson" : "amber"],
                ["exp", `${fmtPct(util?.exposurePct)} / ${lim?.maxPortfolioExposurePct ?? 80}%`],
                ["audit", `${r?.auditLog?.length ?? 0} (${rejectedCount} rej)`],
              ],
              `${e6?.invocationCount ?? 0} calls`,
              `${e6?.avgLatencyMs ?? "—"}ms`,
            )}
            ${nodeCard(
              "OMNI_PREDICT",
              "E4 · predict",
              "accent-purple",
              [
                ["model", "EWMA cone", "violet"],
                ["drift", state.forecast ? fmtPct(state.forecast.slopePerBarPct, true) : "—"],
                ["cov68", state.forecast?.evaluation?.band68CoveragePct != null ? fmtPct(state.forecast.evaluation.band68CoveragePct) : "—"],
              ],
              `${e4?.invocationCount ?? 0} calls`,
              `${e4?.avgLatencyMs ?? "—"}ms`,
            )}
            ${nodeCard(
              "OMNI_EXECUTE",
              "E7 · executor",
              "accent-teal-strong",
              [
                ["lock", "PAPER_ONLY", "cyan"],
                ["resting", `${p?.openOrders?.length ?? 0}`],
                ["cash", fmtUsd(p?.cashUsd)],
              ],
              `${e7?.invocationCount ?? 0} calls`,
              `${e7?.avgLatencyMs ?? "—"}ms`,
            )}
            ${nodeCard(
              "OMNI_PERFORMANCE",
              "E8 · deny_perf",
              "accent-red",
              [
                ["realized", fmtUsd(p?.realizedPnlUsd), (p?.realizedPnlUsd || 0) < 0 ? "crimson" : "emerald"],
                ["unreal.", fmtUsd(p?.unrealizedPnlUsd)],
                ["rej/cost", `${rejectedCount} · ${fmtUsd(perf?.summary?.totalCostDragUsd)}`],
              ],
              `${e8?.invocationCount ?? 0} calls`,
              `${e8?.avgLatencyMs ?? "—"}ms`,
            )}
          </div>

          <div class="ref-tier3-right">
            ${nodeCard(
              "OMNI_BACKTEST",
              "E5 · backtest",
              "accent-emerald",
              [
                ["runs", `${state.backtestHistory.length}`],
                ["ret", lastBt ? fmtPct(lastBt.metrics.totalReturnPct, true) : "—", lastBt ? (lastBt.metrics.totalReturnPct >= 0 ? "emerald" : "crimson") : ""],
                ["sharpe", lastBt?.metrics?.sharpeRatio ?? "—"],
              ],
              `${e5?.invocationCount ?? 0} calls`,
              `${e5?.avgLatencyMs ?? "—"}ms`,
            )}
            <div class="ref-total-card" id="open-matrix-overlay" role="button" tabindex="0" aria-label="Expand Engine Total Matrix">
              <div class="ref-node-head" style="margin-bottom:2px;">
                <span class="ref-node-name" style="color:var(--emerald);">engine_total</span>
                <span class="ref-node-state ${totalErrs > 0 ? "amber" : "emerald"}">${eng ? `${eng.healthyCount}/${eng.engineCount} UP` : "N/A"}</span>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:baseline;gap:6px;">
                <div class="ref-total-kpi" style="color:var(--emerald);">${totalCalls.toLocaleString("en-US")}</div>
                <span class="cyan" style="font-size:8.5px;letter-spacing:0.06em;">EXPAND ↗</span>
              </div>
              <div class="ref-pixel-matrix">${matrixCells}</div>
              <div class="ref-total-boxes">
                <div class="ref-total-box"><strong>${p?.positions?.length ?? 0}</strong><span>open</span></div>
                <div class="ref-total-box"><strong class="${totalErrs > 0 ? "amber" : ""}">${totalErrs}</strong><span>err</span></div>
                <div class="ref-total-box"><strong class="emerald">${perf?.summary?.totalExecutions ?? 0}</strong><span>fills</span></div>
              </div>
            </div>
          </div>
        </div>

        ${
          sel
            ? `<div class="ref-callout-strip ${selTone}" aria-live="polite">
                <div class="ref-callout-main">
                  <strong style="color:var(--text-primary);">${esc(sel.code)} · ${esc(sel.name)}</strong>
                  <span class="${engineStatusClass(sel.status)}">${esc(sel.status)}</span>
                  <span class="muted" style="font-family:var(--font-sans);font-size:10px;">${esc(sel.responsibility.slice(0, 84))}${sel.responsibility.length > 84 ? "…" : ""}</span>
                </div>
                <div class="ref-callout-metrics">
                  <span>calls <strong>${sel.invocationCount}</strong></span>
                  <span>err <strong class="${sel.errorCount ? "amber" : ""}">${sel.errorCount}</strong></span>
                  <span>avg <strong>${sel.avgLatencyMs ?? "—"}ms</strong></span>
                  <span class="hide-mobile">deps <strong>${selDeps.length ? selDeps.map((d) => esc(d.replace("OMNI_", "").toLowerCase())).join(",") : "feeds"}</strong></span>
                  <button class="btn btn-outline btn-sm" style="padding:1px 6px;font-size:8.5px;" data-goto-engine-view="${esc(sel.id)}" type="button">OPEN →</button>
                </div>
              </div>`
            : ""
        }

        <!-- Chart + In-Place Expandable KPI Matrix Stage -->
        <div class="ref-chart-stage">
          <section class="ref-chart-window">
            <div class="ref-chart-bar">
              <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
                <select id="ov-symbol-select" class="compact-select" aria-label="Chart Symbol">
                  ${state.instruments.map((i) => `<option value="${esc(i.symbol)}" ${i.symbol === state.symbol ? "selected" : ""}>${esc(i.symbol)}</option>`).join("")}
                </select>
                <strong style="font-size:11.5px;">${fmtPrice(lastClose)}</strong>
                <span class="${chgPct >= 0 ? "emerald" : "crimson"}">${chgPct != null ? fmtPct(chgPct, true) : ""}</span>
                <span class="status-text ${provenanceClass(md?.provenance)}">${esc(md?.provenance || "UNAVAILABLE")}</span>
              </div>
              <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
                <div class="seg-group">
                  ${["5m", "15m", "1h", "4h", "1d"]
                    .map((tf) => `<button class="seg-btn ${state.timeframe === tf ? "active" : ""}" data-ov-tf="${tf}" type="button">${tf}</button>`)
                    .join("")}
                </div>
                <button class="btn btn-outline btn-sm ${state.showEma ? "active-toggle" : ""}" id="ov-toggle-ema" type="button">EMA</button>
                <button class="btn btn-outline btn-sm ${state.showBollinger ? "active-toggle" : ""}" id="ov-toggle-bb" type="button">BB</button>
                <button class="btn btn-outline btn-sm ${state.showLevels ? "active-toggle" : ""}" id="ov-toggle-levels" type="button">S/R</button>
                <button class="btn btn-primary btn-sm" data-goto="paper" type="button">ORDER →</button>
              </div>
            </div>
            <div class="chart-container">
              ${
                md?.candles?.length
                  ? renderCandlestickChart(md.candles, md.indicators, {
                      showEma: state.showEma,
                      showBollinger: state.showBollinger,
                      showLevels: state.showLevels,
                      supports: intel?.supportLevels || [],
                      resistances: intel?.resistanceLevels || [],
                      alerts: chartAlerts,
                      compact: true,
                    })
                  : `<div class="empty-state">Upstream public feed unavailable. Switch header feed to <strong>SIM</strong> for deterministic offline candles.</div>`
              }
            </div>
          </section>

          ${
            state.matrixOverlayOpen
              ? `<div class="ref-matrix-overlay" id="matrix-overlay-backdrop" role="dialog" aria-modal="true" aria-labelledby="matrix-overlay-title">
                  <div class="ref-matrix-modal">
                    <div class="modal-head" style="margin-bottom:5px;border-bottom:1px solid var(--border);padding-bottom:4px;">
                      <div>
                        <span class="emerald" style="font-size:8.8px;letter-spacing:0.08em;">E1–E8 REAL TELEMETRY MATRIX</span>
                        <h2 id="matrix-overlay-title" style="font-size:12px;margin-top:1px;">engine_total · live snapshot</h2>
                      </div>
                      <button id="close-matrix-overlay" class="icon-btn" type="button" aria-label="Close">×</button>
                    </div>
                    <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:10px;flex-wrap:wrap;margin-top:4px;">
                      <div>
                        <div class="ref-matrix-big" id="matrix-animated-count" data-target="${totalCalls}">0</div>
                        <div class="muted" style="font-size:8.8px;margin-top:2px;">REAL CUMULATIVE ENGINE INVOCATIONS</div>
                      </div>
                      <div class="ref-total-boxes" style="min-width:210px;">
                        <div class="ref-total-box"><strong>${p?.positions?.length ?? 0}</strong><span>open</span></div>
                        <div class="ref-total-box"><strong class="${totalErrs ? "amber" : ""}">${totalErrs}</strong><span>err</span></div>
                        <div class="ref-total-box"><strong class="emerald">${perf?.summary?.totalExecutions ?? 0}</strong><span>fills</span></div>
                      </div>
                    </div>
                    <div class="ref-pixel-matrix expanded">
                      ${Array.from({ length: 64 }, (_, idx) => {
                        if (idx < engines.length * 4) {
                          const e = engines[Math.floor(idx / 4)];
                          if (!e) return `<span></span>`;
                          if (e.status === "OFFLINE") return `<span class="red" title="${esc(e.code)} OFFLINE"></span>`;
                          if (e.status === "DEGRADED") return `<span class="amber" title="${esc(e.code)} DEGRADED"></span>`;
                          return `<span class="${e.invocationCount > 0 ? "hi" : "on"}" title="${esc(e.code)} ${esc(e.status)} (${e.invocationCount} calls)"></span>`;
                        }
                        const aIdx = idx - engines.length * 4;
                        const ev = (r?.auditLog || [])[aIdx];
                        if (ev) {
                          const cls = ev.decision === "REJECTED" || ev.decision === "KILL_SWITCH" ? "red" : ev.decision === "ALLOWED" ? "hi" : "amber";
                          return `<span class="${cls}" title="${esc(ev.code)}"></span>`;
                        }
                        const tr = (p?.trades || [])[aIdx - (r?.auditLog || []).length];
                        if (tr) return `<span class="on" title="Paper ${esc(tr.side)} ${esc(tr.symbol)}"></span>`;
                        return `<span></span>`;
                      }).join("")}
                    </div>
                    <div class="ref-total-boxes cols-6">
                      <div class="ref-total-box"><strong class="emerald">${eng?.healthyCount ?? 0}</strong><span>healthy</span></div>
                      <div class="ref-total-box"><strong class="${eng?.degradedCount ? "amber" : ""}">${eng?.degradedCount ?? 0}</strong><span>degraded</span></div>
                      <div class="ref-total-box"><strong>${p?.openOrders?.length ?? 0}</strong><span>resting</span></div>
                      <div class="ref-total-box"><strong class="${killOn ? "crimson" : "cyan"}">${killOn ? "HALT" : "ON"}</strong><span>guard</span></div>
                      <div class="ref-total-box"><strong class="cyan">${fmtPct(util?.exposurePct)}</strong><span>exp</span></div>
                      <div class="ref-total-box"><strong class="${rejectedCount ? "crimson" : ""}">${rejectedCount}</strong><span>rejected</span></div>
                    </div>
                    <div class="ref-matrix-engine-grid">
                      ${engines
                        .map(
                          (e) => `<div class="ref-matrix-eng-row">
                            <strong class="${engineStatusClass(e.status)}">${esc(e.code)}</strong>
                            <span class="muted">${e.invocationCount} · ${e.avgLatencyMs ?? "—"}ms</span>
                            <button class="seg-btn" style="padding:0;color:var(--cyan);font-size:8.5px;" data-goto-engine-view="${esc(e.id)}" type="button">↗</button>
                          </div>`,
                        )
                        .join("")}
                    </div>
                  </div>
                </div>`
              : ""
          }
        </div>
      </div>
    </div>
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
  const firstClose = md?.candles?.[0]?.close;
  const lastClose = md?.stats?.lastClose;
  const chgPct = firstClose && lastClose ? ((lastClose - firstClose) / firstClose) * 100 : null;
  const lastRsi = lastIdx >= 0 ? md.indicators.rsi14[lastIdx] : null;
  const lastMacd = lastIdx >= 0 ? md.indicators.macd.histogram[lastIdx] : null;
  const lastZ = lastIdx >= 0 ? md.indicators.zScore20[lastIdx] : null;
  const lastAtr = lastIdx >= 0 ? md.indicators.atr14[lastIdx] : null;

  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">${esc(state.symbol)} — ${fmtPriceForInstrument(lastClose, state.instruments.find((i) => i.symbol === state.symbol))}
          <span class="mono ${chgPct >= 0 ? "emerald" : "crimson"}" style="font-size:14px;margin-left:8px;">${chgPct != null ? fmtPct(chgPct, true) : ""}</span>
        </h1>
        <p class="page-desc">
          ${esc(md?.source || "—")} · ${esc(md?.lastUpdatedIst || (md?.fetchedAt ? `${fmtIst(md.fetchedAt)}` : "—"))} ·
          <span class="status-text ${provenanceClass(md?.provenance)}">${esc(md?.provenance || "UNAVAILABLE")}</span>${md?.fromCache && md?.provenance !== "CACHED" ? ` <span class="muted">(cached)</span>` : ""}
          ${md?.dataAgeLabel ? ` · ${esc(md.dataAgeLabel)}` : q?.stalenessMs != null ? ` · Age ${Math.round(q.stalenessMs / 1000)}s` : ""}
        </p>
      </div>
      <div class="controls-bar" style="margin:0;">
        <div class="seg-group">
          ${["5m", "15m", "1h", "4h", "1d"]
            .map((tf) => `<button class="seg-btn ${state.timeframe === tf ? "active" : ""}" data-tf="${tf}" type="button">${tf}</button>`)
            .join("")}
        </div>
        <button class="btn btn-outline btn-sm ${state.showEma ? "active-toggle" : ""}" id="toggle-ema" type="button">EMA</button>
        <button class="btn btn-outline btn-sm ${state.showBollinger ? "active-toggle" : ""}" id="toggle-bb" type="button">BB</button>
        <button class="btn btn-outline btn-sm ${state.showLevels ? "active-toggle" : ""}" id="toggle-levels" type="button">S/R</button>
        <button class="btn btn-primary btn-sm" id="refresh-md" type="button">Refresh</button>
      </div>
    </div>

    ${
      md?.provenance === "UNAVAILABLE"
        ? `<div class="notice-box warning">Upstream public feed unavailable. Switch explicitly to <strong>Simulated (Offline)</strong> for deterministic testing. <button class="btn btn-outline btn-sm" id="switch-to-sim-btn" type="button" style="margin-left:6px;">Use Simulated</button></div>`
        : md?.provenance === "SIMULATED" || md?.provenance === "DELAYED" || md?.provenance === "HISTORICAL" || md?.provenance === "CACHED"
        ? `<div class="notice-box warning">${esc(md.disclaimer)}</div>`
        : ""
    }

    <div class="grid-2">
      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">Candlestick &amp; Volume (${esc(state.timeframe)})</h2>
          <span class="panel-meta">Quality ${q ? `${q.qualityScore}/100` : "—"} · ${q?.validCount ?? 0} bars</span>
        </div>
        <div class="chart-container">
          ${renderCandlestickChart(md?.candles || [], md?.indicators, {
            showEma: state.showEma,
            showBollinger: state.showBollinger,
            showLevels: state.showLevels,
            supports: intel?.supportLevels || [],
            resistances: intel?.resistanceLevels || [],
          })}
        </div>
        <div class="grid-equal" style="margin-top:12px;margin-bottom:0;">
          <div>
            <div class="kpi-label" style="margin-bottom:4px;">RSI (14) — ${lastRsi != null ? lastRsi.toFixed(1) : "—"}</div>
            ${renderRsiChart(md?.candles || [], md?.indicators?.rsi14 || [])}
          </div>
          <div>
            <div class="kpi-label" style="margin-bottom:4px;">MACD (12,26,9) — ${lastMacd != null ? lastMacd.toFixed(4) : "—"}</div>
            ${renderMacdChart(md?.candles || [], md?.indicators?.macd || null)}
          </div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">Instruments</h2>
          <span class="panel-meta">${filteredInst.length} listed</span>
        </div>
        <div class="controls-bar">
          <input id="inst-search" type="text" placeholder="Search symbol or venue…" value="${esc(state.marketSearch)}"
            style="flex:1;min-width:120px;background:#0b0e10;color:#e9eff1;border:1px solid var(--border-strong);border-radius:2px;padding:5px 8px;font-family:var(--font-mono);font-size:11px;" />
          <select id="inst-market-filter" class="compact-select">
            <option value="ALL" ${state.marketFilter === "ALL" ? "selected" : ""}>All Classes</option>
            <option value="CRYPTO" ${state.marketFilter === "CRYPTO" ? "selected" : ""}>Crypto</option>
            <option value="NSE_BSE" ${state.marketFilter === "NSE_BSE" ? "selected" : ""}>NSE / BSE</option>
            <option value="INTL_EQUITIES" ${state.marketFilter === "INTL_EQUITIES" ? "selected" : ""}>Intl Equities</option>
            <option value="FOREX" ${state.marketFilter === "FOREX" ? "selected" : ""}>Forex</option>
            <option value="COMMODITIES" ${state.marketFilter === "COMMODITIES" ? "selected" : ""}>Commodities</option>
          </select>
        </div>
        <div class="table-wrap" style="max-height:390px;overflow-y:auto;">
          <table class="data-table">
            <thead><tr><th>Symbol</th><th>Class</th><th>Venue</th></tr></thead>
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
          <h2 class="panel-title">OMNI INTELLIGENCE — Regime &amp; Statistics</h2>
          <span class="status-text emerald">${esc(intel?.regime || "UNAVAILABLE")}</span>
        </div>
        <div class="kpi-grid" style="margin-bottom:12px;">
          <div class="kpi-box"><div class="kpi-label">Trend</div><div class="kpi-value sm">${intel ? `${Math.round(intel.trendStrength * 100)}%` : "—"}</div></div>
          <div class="kpi-box"><div class="kpi-label">Ann. Vol</div><div class="kpi-value sm">${intel ? fmtPct(intel.volatilityAnnualizedPct) : "—"}</div></div>
          <div class="kpi-box"><div class="kpi-label">Z-Score</div><div class="kpi-value sm">${lastZ != null ? lastZ.toFixed(2) : "—"}</div></div>
          <div class="kpi-box"><div class="kpi-label">ATR (14)</div><div class="kpi-value sm">${lastAtr != null ? fmtPrice(lastAtr) : "—"}</div></div>
        </div>
        <div class="grid-equal" style="margin-bottom:10px;">
          <div>
            <div class="kpi-label" style="margin-bottom:3px;">Pivot Support</div>
            <div class="mono emerald">${intel?.supportLevels?.length ? intel.supportLevels.map(fmtPrice).join(" · ") : "—"}</div>
          </div>
          <div>
            <div class="kpi-label" style="margin-bottom:3px;">Pivot Resistance</div>
            <div class="mono crimson">${intel?.resistanceLevels?.length ? intel.resistanceLevels.map(fmtPrice).join(" · ") : "—"}</div>
          </div>
        </div>
        <ul class="list-clean">
          ${(intel?.keyObservations || ["No observations available without validated candles."]).map((o) => `<li>${esc(o)}</li>`).join("")}
        </ul>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">Analyst Research Notes</h2>
          <span class="panel-meta">${state.notes.length} stored</span>
        </div>
        <form id="note-form" class="stack-form" style="margin-bottom:12px;">
          <div class="form-grid">
            <label class="field"><span>Title</span><input name="title" required placeholder="Hypothesis or market event…" /></label>
            <label class="field"><span>Bias</span>
              <select name="sentiment">
                <option value="NEUTRAL">Neutral</option>
                <option value="BULLISH">Bullish</option>
                <option value="BEARISH">Bearish</option>
              </select>
            </label>
          </div>
          <label class="field"><span>Summary</span><textarea name="summary" required placeholder="Document technical or macro context…"></textarea></label>
          <div><button class="btn btn-primary btn-sm" type="submit">Save Note (Admin)</button></div>
        </form>
        ${
          state.notes.length
            ? `<div style="max-height:175px;overflow-y:auto;">
                ${state.notes
                  .slice(0, 8)
                  .map(
                    (n) => `<div style="border-top:1px solid var(--border);padding:8px 0;">
                      <div style="display:flex;justify-content:space-between;font-size:12px;">
                        <strong>${esc(n.title)}</strong>
                        <span class="status-text ${n.sentiment === "BULLISH" ? "emerald" : n.sentiment === "BEARISH" ? "crimson" : "muted"}">${esc(n.symbol)} · ${esc(n.sentiment)}</span>
                      </div>
                      <div class="muted" style="font-size:12px;margin-top:2px;">${esc(n.summary)}</div>
                    </div>`,
                  )
                  .join("")}
              </div>`
            : `<div class="empty-state">No research notes saved yet.</div>`
        }
      </section>
    </div>
  `;
}

function renderStrategiesView() {
  const def = state.strategies.find((s) => s.id === state.selectedStrategyId) || state.strategies[0];
  const fc = state.forecast;
  const sig = state.signalsData;

  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">Quantitative Strategy Lab</h1>
        <p class="page-desc">Configure indicators, inspect historical BUY/SELL signals, and evaluate statistical forecast uncertainty.</p>
      </div>
      <div class="controls-bar" style="margin:0;">
        <button class="btn btn-primary btn-sm" id="send-to-backtest" type="button">Send to Backtest →</button>
      </div>
    </div>

    <div class="grid-2">
      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Strategy Library (OMNI QUANT)</h2><span class="panel-meta">${state.strategies.length} active</span></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Strategy</th><th>Category</th><th>Division</th><th class="right">Select</th></tr></thead>
            <tbody>
              ${state.strategies
                .map(
                  (s) => `<tr style="${s.id === def?.id ? "background:rgba(16,185,129,0.08);" : ""}">
                    <td>
                      <strong>${esc(s.name)}</strong>
                      <div class="muted" style="font-size:11px;margin-top:2px;">${esc(s.description)}</div>
                    </td>
                    <td class="mono muted">${esc(s.category)}</td>
                    <td class="muted">${s.division === "PROPRIETARY_TRADING" ? "Prop Trading" : "FinTech"}</td>
                    <td class="num-right">
                      <button class="btn btn-outline btn-sm ${s.id === def?.id ? "active-toggle" : ""}" data-select-strategy="${esc(s.id)}" type="button">${s.id === def?.id ? "Active" : "Load"}</button>
                    </td>
                  </tr>`,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Parameters — ${esc(def?.name || "")}</h2><span class="panel-meta">${esc(def?.id || "")}</span></div>
        ${
          def
            ? `<div class="stack-form">
                ${def.params
                  .map(
                    (p) => `<label class="field">
                      <span>${esc(p.label)} (${p.min}–${p.max})</span>
                      <input type="number" data-param-key="${esc(p.key)}" min="${p.min}" max="${p.max}" step="${p.step}"
                        value="${esc(state.strategyParams[p.key] ?? p.defaultValue)}" />
                    </label>`,
                  )
                  .join("")}
                <div class="notice-box" style="margin-bottom:0;"><strong>Risk Note:</strong> ${esc(def.riskNotes)}</div>
              </div>`
            : `<div class="empty-state">No strategies registered.</div>`
        }
      </section>
    </div>

    <div class="grid-2">
      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">OMNI PREDICT — Uncertainty Cone (${esc(state.symbol)})</h2>
          <span class="status-text ${provenanceClass(fc?.provenance)}">${esc(fc?.provenance || "UNAVAILABLE")}</span>
        </div>
        ${
          fc
            ? `<div class="chart-container">${renderForecastConeChart(state.marketData?.candles || [], fc)}</div>
               <div class="kpi-grid" style="margin-top:10px;margin-bottom:6px;">
                 <div class="kpi-box"><div class="kpi-label">Drift / Bar</div><div class="kpi-value sm">${fmtPct(fc.slopePerBarPct, true)}</div></div>
                 <div class="kpi-box"><div class="kpi-label">EWMA Vol</div><div class="kpi-value sm">${fmtPct(fc.ewmaVolPerBarPct)}</div></div>
                 <div class="kpi-box"><div class="kpi-label">Dir. Accuracy</div><div class="kpi-value sm">${fc.evaluation.directionalAccuracyPct != null ? fmtPct(fc.evaluation.directionalAccuracyPct) : "—"}</div></div>
                 <div class="kpi-box"><div class="kpi-label">68% Coverage</div><div class="kpi-value sm">${fc.evaluation.band68CoveragePct != null ? fmtPct(fc.evaluation.band68CoveragePct) : "—"}</div></div>
               </div>
               <div class="muted" style="font-size:11px;">${esc(fc.model)} · MAE ${fc.evaluation.mae ?? "—"} · RMSE ${fc.evaluation.rmse ?? "—"} · ${esc(fc.disclaimer)}</div>`
            : `<div class="empty-state">Minimum 30 validated candles required. Switch feed to Simulated if live feeds are unreachable.</div>`
        }
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">Signal History</h2>
          <span class="panel-meta">${sig?.buyCount ?? 0} BUY · ${sig?.sellCount ?? 0} SELL</span>
        </div>
        ${
          sig?.signals?.length
            ? `<div class="table-wrap" style="max-height:285px;overflow-y:auto;">
                <table class="data-table">
                  <thead><tr><th>Timestamp (UTC)</th><th>Signal</th><th class="right">Price</th></tr></thead>
                  <tbody>
                    ${sig.signals
                      .slice(0, 20)
                      .map(
                        (e) => `<tr>
                          <td class="mono muted">${fmtTime(e.timestamp)}</td>
                          <td class="status-text ${e.signal === "BUY" ? "emerald" : "crimson"}">${esc(e.signal)}</td>
                          <td class="num-right">${fmtPrice(e.price)}</td>
                        </tr>`,
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<div class="empty-state">No crossover/entry signals detected over the loaded window.</div>`
        }
      </section>
    </div>
  `;
}

function renderBacktestView() {
  const bt = state.backtestResult;
  const def = state.strategies.find((s) => s.id === state.selectedStrategyId) || state.strategies[0];
  const inSamplePct = 100 - (state.backtestForm.outOfSamplePct ?? 25);

  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">Backtest Centre (OMNI BACKTEST)</h1>
        <p class="page-desc">Event-driven simulation with explicit commission, spread, slippage, optional UTC date range, and in-sample / out-of-sample split.</p>
      </div>
    </div>

    <section class="panel">
      <div class="panel-head">
        <h2 class="panel-title">Simulation Inputs</h2>
        <span class="panel-meta">Split: ${inSamplePct}% In-Sample / ${state.backtestForm.outOfSamplePct}% Out-of-Sample</span>
      </div>
      <form id="backtest-form" class="stack-form">
        <div class="form-grid-3">
          <label class="field"><span>Instrument</span>
            <select name="symbol">
              ${state.instruments.map((i) => `<option value="${esc(i.symbol)}" ${i.symbol === state.symbol ? "selected" : ""}>${esc(i.symbol)} (${esc(i.marketClass)})</option>`).join("")}
            </select>
          </label>
          <label class="field"><span>Timeframe</span>
            <select name="timeframe">
              ${["5m", "15m", "1h", "4h", "1d"].map((tf) => `<option value="${tf}" ${tf === state.timeframe ? "selected" : ""}>${tf}</option>`).join("")}
            </select>
          </label>
          <label class="field"><span>Strategy</span>
            <select name="strategyId" id="bt-strategy-select">
              ${state.strategies.map((s) => `<option value="${esc(s.id)}" ${s.id === state.selectedStrategyId ? "selected" : ""}>${esc(s.name)}</option>`).join("")}
            </select>
          </label>
          <label class="field"><span>Initial Capital (USD)</span><input type="number" name="initialCapital" min="500" step="500" value="${state.backtestForm.initialCapital}" /></label>
          <label class="field"><span>Position Size (%)</span><input type="number" name="positionSizePct" min="5" max="100" step="5" value="${state.backtestForm.positionSizePct}" /></label>
          <label class="field"><span>Out-of-Sample (%)</span><input type="number" name="outOfSamplePct" min="0" max="50" step="5" value="${state.backtestForm.outOfSamplePct}" /></label>
          <label class="field"><span>Commission (bps/side)</span><input type="number" name="feeBps" min="0" max="100" step="1" value="${state.backtestForm.feeBps}" /></label>
          <label class="field"><span>Slippage (bps/side)</span><input type="number" name="slippageBps" min="0" max="100" step="1" value="${state.backtestForm.slippageBps}" /></label>
          <label class="field"><span>Spread (bps total)</span><input type="number" name="spreadBps" min="0" max="100" step="1" value="${state.backtestForm.spreadBps}" /></label>
          <label class="field"><span>Start Date (UTC, optional)</span><input type="date" name="startDate" value="${esc(state.backtestForm.startDate || "")}" /></label>
          <label class="field"><span>End Date (UTC, optional)</span><input type="date" name="endDate" value="${esc(state.backtestForm.endDate || "")}" /></label>
          <label class="field"><span>Max Bars Loaded</span><input type="number" name="limit" min="60" max="500" step="20" value="${state.backtestForm.limit}" /></label>
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <button class="btn btn-primary" type="submit">Run Simulation</button>
          <span class="muted" style="font-size:12px;">Active: ${esc(def?.name || "")} · Params: ${esc(JSON.stringify(state.strategyParams))}</span>
        </div>
      </form>
    </section>

    ${
      bt
        ? `
        <div class="kpi-grid">
          <div class="kpi-box"><div class="kpi-label">Net P&amp;L</div><div class="kpi-value ${bt.metrics.netPnl >= 0 ? "emerald" : "crimson"}">${fmtUsd(bt.metrics.netPnl)}</div><div class="kpi-sub">${fmtPct(bt.metrics.totalReturnPct, true)} · Final ${fmtUsd(bt.metrics.finalEquity)}</div></div>
          <div class="kpi-box"><div class="kpi-label">Sharpe / Sortino</div><div class="kpi-value">${bt.metrics.sharpeRatio ?? "—"} / ${bt.metrics.sortinoRatio ?? "—"}</div><div class="kpi-sub">Win ${fmtPct(bt.metrics.winRatePct)} · PF ${bt.metrics.profitFactor ?? "—"}</div></div>
          <div class="kpi-box"><div class="kpi-label">Max Drawdown</div><div class="kpi-value crimson">-${fmtPct(bt.metrics.maxDrawdownPct)}</div><div class="kpi-sub">-${fmtUsd(bt.metrics.maxDrawdownAbs)}</div></div>
          <div class="kpi-box"><div class="kpi-label">Fees &amp; Slippage</div><div class="kpi-value">${fmtUsd(bt.metrics.totalFees + bt.metrics.totalSlippageCost)}</div><div class="kpi-sub">${bt.metrics.tradeCount} trades · ${fmtPct(bt.metrics.exposurePct)} exp.</div></div>
        </div>

        <section class="panel">
          <div class="panel-head">
            <h2 class="panel-title">Equity Curve &amp; Underwater Drawdown — ${esc(bt.symbol)} · ${esc(bt.strategyName)}</h2>
            <span class="status-text ${provenanceClass(bt.provenance)}">${esc(bt.provenance)} · ${bt.barCount} bars</span>
          </div>
          <div class="chart-container">${renderEquityCurveChart(bt.equityCurve, { splitIndex: bt.splitIndex, height: 220 })}</div>
          <div class="chart-container" style="margin-top:8px;">${renderDrawdownChart(bt.equityCurve)}</div>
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
          <div class="panel-head"><h2 class="panel-title">Trade History</h2><span class="panel-meta">${bt.trades.length} round trips</span></div>
          ${
            bt.trades.length
              ? `<div class="table-wrap">
                  <table class="data-table">
                    <thead><tr><th>Seg</th><th class="right">Entry</th><th class="right">Exit</th><th class="right">Qty</th><th class="right">Fees</th><th class="right">Net P&amp;L</th><th class="right">Return</th></tr></thead>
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
              : `<div class="empty-state">No round-trip trades triggered over this window.</div>`
          }
        </section>`
        : `<div class="panel"><div class="empty-state">Configure parameters above and run a simulation.</div></div>`
    }
  `;
}

function renderPaperView() {
  const p = state.portfolio;
  const md = state.marketData;
  const india = state.indiaOverview;
  const nseSess = india?.sessions?.NSE;
  const latestClose = md?.stats?.lastClose || "";
  const prov = md?.provenance || "UNAVAILABLE";
  const provTs = md?.lastCandleTimestamp || md?.candles?.[md.candles.length - 1]?.timestamp || null;
  const mktStatus = md?.marketStatus && md.marketStatus !== "UNKNOWN" ? ` · ${md.marketStatus}` : "";
  const activeInst = state.instruments.find((i) => i.symbol === state.symbol);
  const isIndex = Boolean(activeInst && (activeInst.tradable === false || activeInst.segment === "INDEX"));
  const isIndiaInst = Boolean(activeInst && (activeInst.marketClass === "NSE_BSE" || activeInst.quoteCurrency === "INR"));
  const minQty = activeInst?.minQty ?? 0.0001;
  const tickSize = activeInst?.tickSize ?? 0.01;
  const freeCash = p?.availableCashUsd ?? p?.cashUsd;
  const reservedCash = p?.reservedCashUsd ?? 0;
  const searchLower = (state.orderSymbolSearch || "").trim().toLowerCase();
  const filteredInstruments = state.instruments.filter((i) => {
    if (state.orderMarketFilter !== "ALL" && i.marketClass !== state.orderMarketFilter) return false;
    if (!searchLower) return true;
    return (
      i.symbol.toLowerCase().includes(searchLower) ||
      (i.displayName || "").toLowerCase().includes(searchLower) ||
      (i.venue || "").toLowerCase().includes(searchLower) ||
      (i.sector || "").toLowerCase().includes(searchLower)
    );
  });
  const selectList =
    activeInst && !filteredInstruments.some((i) => i.symbol === activeInst.symbol)
      ? [activeInst, ...filteredInstruments]
      : filteredInstruments;

  const indiaBenchHtml =
    india?.benchmarks?.length
      ? `<div class="india-bench-grid">
          ${india.benchmarks
            .map(
              (b) => `<div class="india-bench-card" data-paper-pick-symbol="${esc(b.symbol)}" role="button" tabindex="0">
                <div class="india-bench-head">
                  <span class="mono" style="font-weight:600;color:var(--text-primary);">${esc(b.symbol)} <span class="muted">(${esc(b.exchange)})</span></span>
                  <span class="india-index-badge">INDEX · NOT TRADABLE</span>
                </div>
                <div class="india-bench-val">
                  ${b.price != null ? fmtInr(b.price) : "UNAVAILABLE"}
                  ${b.changePct != null ? `<span class="${b.changePct >= 0 ? "emerald" : "crimson"}" style="font-size:11px;margin-left:6px;">${fmtPct(b.changePct, true)}</span>` : ""}
                </div>
                <div class="india-bench-meta">
                  <span class="status-text ${provenanceClass(b.provenance)}">${esc(b.provenance)}${b.fromCache && b.provenance !== "CACHED" ? " (cached)" : ""}</span>
                  <span>${esc(b.dataAgeLabel || b.lastUpdatedIst || "—")}</span>
                </div>
              </div>`,
            )
            .join("")}
        </div>`
      : "";

  const nseStatus = nseSess?.session || nseSess?.status || "CLOSED";
  const indiaBarHtml = nseSess
    ? `<div class="india-session-bar">
        <div class="india-session-left">
          <span class="india-session-tag status-text ${sessionStatusClass(nseStatus)}">NSE/BSE · ${esc(nseStatus)}</span>
          <span class="mono muted">${esc(nseSess.dateIst)} ${esc(nseSess.timeIst)} IST</span>
          <span class="muted">${esc(nseSess.regularHours || nseSess.regularHoursIst || "09:15–15:30 IST")}</span>
        </div>
        <div class="muted" style="font-size:10.5px;">
          ${nseSess.isHoliday ? `Holiday: <strong class="amber">${esc(nseSess.holidayName || "Exchange Holiday")}</strong> · ` : ""}Equity Cash Only (No F&amp;O)
        </div>
      </div>`
    : "";

  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">Paper Trading Terminal</h1>
        <p class="page-desc">Simulated execution locked to <strong>PAPER_TRADING_ONLY</strong> using verified market data &amp; virtual money only. Independently gated by OMNI GUARD.</p>
      </div>
      <div class="controls-bar" style="margin:0;">
        <button class="btn btn-outline btn-sm" id="paper-refresh-btn" type="button">Refresh Price</button>
        <button class="btn btn-outline btn-sm" id="reset-paper-btn" type="button">Reset Paper Account</button>
      </div>
    </div>

    ${indiaBarHtml}
    ${indiaBenchHtml}

    <div class="kpi-grid">
      <div class="kpi-box"><div class="kpi-label">Free Paper Cash</div><div class="kpi-value">${fmtUsd(freeCash)}</div><div class="kpi-sub">Reserved ${fmtUsd(reservedCash)}</div></div>
      <div class="kpi-box"><div class="kpi-label">Invested Notional</div><div class="kpi-value">${fmtUsd(p?.investedUsd)}</div><div class="kpi-sub">Unrealized <span class="${(p?.unrealizedPnlUsd || 0) >= 0 ? "emerald" : "crimson"}">${fmtUsd(p?.unrealizedPnlUsd)}</span></div></div>
      <div class="kpi-box"><div class="kpi-label">Total Equity (Sim)</div><div class="kpi-value">${fmtUsd(p?.equityUsd)}</div><div class="kpi-sub">Initial ${fmtUsd(p?.initialCashUsd)}</div></div>
      <div class="kpi-box"><div class="kpi-label">Realized P&amp;L (Total / Day)</div><div class="kpi-value ${(p?.realizedPnlUsd || 0) >= 0 ? "emerald" : "crimson"}">${fmtUsd(p?.realizedPnlUsd)}</div><div class="kpi-sub">Today ${fmtUsd(p?.dailyRealizedPnlUsd)}</div></div>
    </div>

    <div class="grid-2">
      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Order Ticket</h2><span class="lock-badge">PAPER ONLY</span></div>
        ${
          !state.adminAuthenticated
            ? `<div class="notice-box warning">Admin Sign In required to submit paper orders. ${state.adminEnabled ? "" : esc(state.adminReason || "Admin authentication is disabled on the server.")}</div>`
            : ""
        }
        <div class="order-preview" style="margin-bottom:10px;align-items:center;flex-wrap:wrap;gap:6px;">
          <div>
            <span class="mono" style="font-weight:600;">${esc(state.symbol)}</span>
            ${isIndex ? `<span class="india-index-badge" style="margin-left:6px;">INDEX · NOT TRADABLE</span>` : ""}
            <strong class="mono ${provenanceClass(prov)}" style="margin-left:8px;" id="paper-live-price" data-price="${latestClose ? Number(latestClose) : ""}" data-currency="${isIndiaInst ? "INR" : "USD"}" data-exchange="${esc(activeInst?.exchange || "")}" data-is-index="${isIndex ? "1" : "0"}">${latestClose ? fmtPriceForInstrument(latestClose, activeInst) : "UNAVAILABLE"}</strong>
            <span class="status-text ${provenanceClass(prov)}" style="margin-left:6px;font-size:10px;">${esc(prov)}${md?.fromCache && prov !== "CACHED" ? " (cached)" : ""}${esc(mktStatus)}</span>
          </div>
          <div class="muted" style="font-size:10px;text-align:right;">
            <div>${esc(md?.source || "No provider")}</div>
            <div>${md?.lastUpdatedIst ? esc(md.lastUpdatedIst) : provTs ? `${fmtIst(provTs)}` : "—"}${md?.dataAgeLabel ? ` · ${esc(md.dataAgeLabel)}` : ""}</div>
          </div>
        </div>
        ${
          isIndex
            ? `<div class="notice-box warning" style="margin-bottom:10px;"><strong>${esc(state.symbol)}</strong> is a read-only benchmark/sector index and is <strong>not directly tradable</strong> in cash equity mode (no F&amp;O/derivatives enabled). Select an equity like RELIANCE.NS or TCS.NS to simulate a paper order.</div>`
            : prov === "UNAVAILABLE"
            ? `<div class="notice-box warning" style="margin-bottom:10px;">Verified market price is unavailable. MARKET orders will be rejected by the server until upstream recovers or you switch feed mode to <strong>SIM</strong>.</div>`
            : prov === "DELAYED" || prov === "HISTORICAL" || prov === "CACHED"
            ? `<div class="notice-box warning" style="margin-bottom:10px;"><strong>${esc(prov)} DATA:</strong> Quote is not a real-time exchange L1 tick. Simulated paper fills using this feed will be tagged <strong>${esc(prov)}</strong>.</div>`
            : ""
        }
        <form id="paper-order-form" class="stack-form">
          <div class="order-filter-row">
            <input type="text" id="order-symbol-search" value="${esc(state.orderSymbolSearch)}" placeholder="Search symbol (e.g. RELIANCE, TCS, NIFTY, BTC)..." aria-label="Search instruments" />
            <select id="order-market-filter" aria-label="Filter by market class">
              <option value="ALL" ${state.orderMarketFilter === "ALL" ? "selected" : ""}>All Markets</option>
              <option value="NSE_BSE" ${state.orderMarketFilter === "NSE_BSE" ? "selected" : ""}>NSE / BSE (India)</option>
              <option value="CRYPTO" ${state.orderMarketFilter === "CRYPTO" ? "selected" : ""}>Crypto</option>
              <option value="INTL_EQUITIES" ${state.orderMarketFilter === "INTL_EQUITIES" ? "selected" : ""}>Intl Equities</option>
              <option value="FOREX" ${state.orderMarketFilter === "FOREX" ? "selected" : ""}>Forex</option>
            </select>
          </div>
          <div class="form-grid">
            <label class="field"><span>Instrument (${selectList.length} shown)</span>
              <select name="symbol" id="order-symbol-select">
                ${selectList
                  .map((i) => {
                    const idxTag = i.tradable === false || i.segment === "INDEX" ? " [INDEX · NOT TRADABLE]" : "";
                    return `<option value="${esc(i.symbol)}" ${i.symbol === state.symbol ? "selected" : ""}>${esc(i.symbol)} — ${esc(i.displayName || i.venue)}${idxTag}</option>`;
                  })
                  .join("")}
              </select>
            </label>
            <label class="field"><span>Side</span>
              <select name="side" id="order-side-select"><option value="BUY">BUY (Long)</option><option value="SELL">SELL (Reduce / Close)</option></select>
            </label>
            <label class="field"><span>Type</span>
              <select name="type" id="order-type-select"><option value="MARKET">MARKET (Server Price + 3 bps slip)</option><option value="LIMIT">LIMIT (Resting / Marketable)</option></select>
            </label>
            <label class="field"><span>Quantity (min ${esc(minQty)})</span>
              <input id="order-qty-input" type="number" name="quantity" step="any" min="${esc(minQty)}" required placeholder="${esc(Math.max(minQty, activeInst?.marketClass === "CRYPTO" ? 0.05 : minQty))}" />
            </label>
            <label class="field"><span id="order-price-label">Limit Price (${isIndiaInst ? `INR, tick ₹${tickSize}` : `USD, tick ${tickSize}`})</span>
              <input id="order-price-input" type="number" name="price" step="${esc(tickSize)}" min="${esc(tickSize)}" value="${latestClose ? Number(latestClose).toFixed(latestClose < 10 ? 4 : 2) : ""}" placeholder="Required for LIMIT orders" disabled />
            </label>
            <label class="field"><span>Strategy Tag</span>
              <select name="strategyId">
                <option value="MANUAL_PAPER">MANUAL_PAPER</option>
                ${state.strategies.map((s) => `<option value="${esc(s.id)}">${esc(s.id)}</option>`).join("")}
              </select>
            </label>
          </div>
          <div class="order-preview" style="flex-direction:column;align-items:stretch;gap:4px;">
            <div style="display:flex;justify-content:space-between;"><span class="muted">Est. Notional</span><strong class="mono" id="order-est-value">—</strong></div>
            <div style="display:flex;justify-content:space-between;font-size:11px;"><span class="muted">Est. Fee (6 bps) / Slip (3 bps mkt)</span><span class="mono muted" id="order-est-costs">—</span></div>
            ${
              isIndiaInst && !isIndex
                ? `<div style="display:flex;justify-content:space-between;font-size:10.5px;"><span class="muted">Est. NSE/BSE CNC Charges (Indicative)</span><span class="mono amber" id="order-india-charges">—</span></div>`
                : ""
            }
            <div style="display:flex;justify-content:space-between;border-top:1px solid var(--border);padding-top:4px;"><span class="muted" id="order-est-total-label">Est. Total Debit</span><strong class="mono emerald" id="order-est-total">—</strong></div>
          </div>
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
            <button class="btn btn-primary" id="paper-submit-btn" type="submit" ${isIndex ? "disabled" : ""}>${isIndex ? "Index Not Tradable" : "Submit Paper Order"}</button>
            <span class="muted" style="font-size:11px;">Virtual money only · Server-verified price · No live broker execution.</span>
          </div>
        </form>
      </section>

      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Open Positions</h2><span class="panel-meta">${p?.positions?.length ?? 0} active</span></div>
        ${
          p?.positions?.length
            ? `<div class="table-wrap">
                <table class="data-table">
                  <thead><tr><th>Symbol</th><th class="right">Qty</th><th class="right">Entry</th><th class="right">Last</th><th class="right">Value</th><th class="right">Unrealized</th><th>Feed / Age</th></tr></thead>
                  <tbody>
                    ${p.positions
                      .map((pos) => {
                        const posIsInr = pos.currency === "INR" || pos.marketClass === "NSE_BSE";
                        const ageLbl = fmtAgeShort(pos.priceTimestamp || pos.updatedAt);
                        return `<tr>
                          <td class="mono emerald">${esc(pos.symbol)}</td>
                          <td class="num-right">${pos.quantity}</td>
                          <td class="num-right">${posIsInr ? fmtInr(pos.avgEntryPrice) : fmtPrice(pos.avgEntryPrice)}</td>
                          <td class="num-right">${posIsInr ? fmtInr(pos.lastPrice) : fmtPrice(pos.lastPrice)}</td>
                          <td class="num-right">${fmtUsd(pos.marketValueUsd)}</td>
                          <td class="num-right ${pos.unrealizedPnlUsd >= 0 ? "emerald" : "crimson"}">${fmtUsd(pos.unrealizedPnlUsd)} (${fmtPct(pos.unrealizedPnlPct, true)})</td>
                          <td class="status-text ${provenanceClass(pos.priceProvenance || "SIMULATED")}" style="font-size:10px;">${esc(pos.priceProvenance || "—")}${ageLbl ? `<div class="muted">${esc(ageLbl)}</div>` : ""}</td>
                        </tr>`;
                      })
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
        <div class="panel-head"><h2 class="panel-title">Order Execution &amp; Rejections</h2></div>
        ${
          p?.orders?.length
            ? `<div class="table-wrap" style="max-height:260px;overflow-y:auto;">
                <table class="data-table">
                  <thead><tr><th>Symbol</th><th>Side</th><th>Status</th><th class="right">Qty</th><th class="right">Fill / Fee</th><th>Feed</th><th>Reason</th></tr></thead>
                  <tbody>
                    ${p.orders
                      .slice(0, 25)
                      .map(
                        (o) => `<tr>
                          <td class="mono">${esc(o.symbol)}</td>
                          <td class="status-text ${o.side === "BUY" ? "emerald" : "crimson"}">${esc(o.side)}</td>
                          <td class="status-text ${o.status === "FILLED" ? "emerald" : o.status === "REJECTED" ? "crimson" : "amber"}">${esc(o.status)}</td>
                          <td class="num-right">${o.quantity}</td>
                          <td class="num-right muted">${o.status === "FILLED" ? `${fmtPrice(o.filledPrice)} / ${fmtUsd(o.feeUsd)}` : "—"}</td>
                          <td class="status-text ${provenanceClass(o.priceProvenance || "SIMULATED")}" style="font-size:10px;">${esc(o.priceProvenance || "—")}</td>
                          <td class="muted">${esc(o.rejectionReason || (o.slippageUsd ? `Slip ${fmtUsd(o.slippageUsd)}` : "OK"))}</td>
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

    <section class="panel">
      <div class="panel-head"><h2 class="panel-title">Executed Trade History</h2><span class="panel-meta">${p?.trades?.length ?? 0} fills</span></div>
      ${
        p?.trades?.length
          ? `<div class="table-wrap" style="max-height:260px;overflow-y:auto;">
              <table class="data-table">
                <thead><tr><th>Time (UTC)</th><th>Symbol</th><th>Side</th><th class="right">Qty</th><th class="right">Fill Price</th><th class="right">Fee</th><th class="right">Slip</th><th class="right">Realized P&amp;L</th><th>Feed</th></tr></thead>
                <tbody>
                  ${p.trades
                    .slice(0, 30)
                    .map(
                      (t) => `<tr>
                        <td class="mono muted">${fmtTime(t.executedAt)}</td>
                        <td class="mono">${esc(t.symbol)}</td>
                        <td class="status-text ${t.side === "BUY" ? "emerald" : "crimson"}">${esc(t.side)}</td>
                        <td class="num-right">${t.quantity}</td>
                        <td class="num-right">${fmtPrice(t.price)}</td>
                        <td class="num-right muted">${fmtUsd(t.feeUsd)}</td>
                        <td class="num-right muted">${fmtUsd(t.slippageUsd)}</td>
                        <td class="num-right ${t.realizedPnlUsd > 0 ? "emerald" : t.realizedPnlUsd < 0 ? "crimson" : "muted"}">${t.side === "SELL" ? fmtUsd(t.realizedPnlUsd) : "—"}</td>
                        <td class="status-text ${provenanceClass(t.priceProvenance || "SIMULATED")}" style="font-size:10px;">${esc(t.priceProvenance || "—")}</td>
                      </tr>`,
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
          : `<div class="empty-state">No executed paper trades yet.</div>`
      }
    </section>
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
        <h1 class="page-title">OMNI GUARD — Risk Centre</h1>
        <p class="page-desc">Backend-enforced pre-trade risk gate. The frontend cannot bypass limits, drawdown stops, or the kill switch.</p>
      </div>
      <span class="status-text ${r?.killSwitch?.engaged ? "crimson" : "emerald"}">${r?.killSwitch?.engaged ? "KILL SWITCH ENGAGED" : "GUARD ENFORCED"}</span>
    </div>

    <div class="grid-equal">
      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Risk Utilization &amp; Emergency Shutdown</h2></div>
        <div class="meter-row">
          <div class="meter-head"><span>Portfolio Exposure</span><span class="mono">${fmtPct(util?.exposurePct)} / ${lim?.maxPortfolioExposurePct}%</span></div>
          <div class="meter-track"><div class="meter-fill ${expRatio > 85 ? "danger" : expRatio > 65 ? "warn" : ""}" style="width:${expRatio}%"></div></div>
        </div>
        <div class="meter-row">
          <div class="meter-head"><span>Peak-to-Trough Drawdown</span><span class="mono">${fmtPct(util?.drawdownPct)} / ${lim?.maxDrawdownPct}%</span></div>
          <div class="meter-track"><div class="meter-fill ${ddRatio > 80 ? "danger" : ddRatio > 50 ? "warn" : ""}" style="width:${ddRatio}%"></div></div>
        </div>
        <div class="meter-row">
          <div class="meter-head"><span>Daily Loss Limit Usage</span><span class="mono">${fmtUsd(dailyLoss)} / ${fmtUsd(lim?.dailyLossLimitUsd)}</span></div>
          <div class="meter-track"><div class="meter-fill ${dlRatio > 80 ? "danger" : dlRatio > 50 ? "warn" : ""}" style="width:${dlRatio}%"></div></div>
        </div>

        <div style="margin-top:16px;padding-top:12px;border-top:1px solid var(--border);">
          <form id="kill-switch-form" class="stack-form">
            <label class="field"><span>Emergency Kill Switch Reason</span><input name="reason" placeholder="Reason for halting all trading…" value="${esc(r?.killSwitch?.reason || "")}" /></label>
            <button class="btn ${r?.killSwitch?.engaged ? "btn-primary" : "btn-danger"}" type="submit">
              ${r?.killSwitch?.engaged ? "Release Kill Switch (Admin)" : "Engage Emergency Kill Switch (Admin)"}
            </button>
          </form>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Independent Policy Limits</h2></div>
        <form id="risk-limits-form" class="stack-form">
          <div class="form-grid">
            <label class="field"><span>Max Position Exposure (%)</span><input type="number" name="maxPositionExposurePct" min="1" max="100" value="${lim?.maxPositionExposurePct ?? 35}" /></label>
            <label class="field"><span>Max Portfolio Exposure (%)</span><input type="number" name="maxPortfolioExposurePct" min="1" max="100" value="${lim?.maxPortfolioExposurePct ?? 80}" /></label>
            <label class="field"><span>Max Order Value (USD)</span><input type="number" name="maxOrderNotionalUsd" min="10" value="${lim?.maxOrderNotionalUsd ?? 25000}" /></label>
            <label class="field"><span>Daily Loss Limit (USD)</span><input type="number" name="dailyLossLimitUsd" min="10" value="${lim?.dailyLossLimitUsd ?? 5000}" /></label>
            <label class="field"><span>Max Drawdown (%)</span><input type="number" name="maxDrawdownPct" min="1" max="80" value="${lim?.maxDrawdownPct ?? 15}" /></label>
            <label class="field"><span>Duplicate Window (ms)</span><input type="number" name="duplicateWindowMs" min="500" max="60000" value="${lim?.duplicateWindowMs ?? 5000}" /></label>
          </div>
          <div><button class="btn btn-primary btn-sm" type="submit">Save Risk Limits (Admin)</button></div>
        </form>
      </section>
    </div>

    <section class="panel">
      <div class="panel-head"><h2 class="panel-title">Immutable Audit Log &amp; Rejected Order History</h2><span class="panel-meta">${r?.auditLog?.length ?? 0} entries</span></div>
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
  const engines = eng?.engines || [];
  const selectedEngine = engines.find((e) => e.id === state.selectedEngineId) || engines[0] || null;
  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">Engine Control Centre</h1>
        <p class="page-desc">Interactive eight-engine topology, dependency graph, real invocation telemetry, error tracking, and documented I/O interfaces for E1–E8.</p>
      </div>
      <button class="btn btn-outline btn-sm" id="refresh-engines-btn" type="button">Refresh Health</button>
    </div>

    <section class="panel">
      <div class="panel-head">
        <h2 class="panel-title">Central Architecture Topology</h2>
        <span class="panel-meta">${eng ? `${eng.healthyCount}/${eng.engineCount} nominal · ${eng.degradedCount} degraded` : "UNAVAILABLE"}</span>
      </div>
      <div class="grid-network">
        ${renderCommandNetwork(engines, selectedEngine?.id || null, {
          killSwitchEngaged: Boolean(state.risk?.killSwitch?.engaged),
          paperTradingOnly: true,
        })}
        ${renderSelectedEngineInspector(selectedEngine)}
      </div>
    </section>

    <div class="grid-equal">
      ${engines
        .map((e) => {
          const deps = ENGINE_DEPENDENCIES[e.id] || [];
          const isSel = selectedEngine?.id === e.id;
          return `<article class="engine-card ${isSel ? "selected" : ""}" data-select-engine="${esc(e.id)}" role="button" tabindex="0" aria-label="Select ${esc(e.name)}">
            <div class="engine-top">
              <div><span class="engine-code">${esc(e.code)}</span> <span class="engine-name">${esc(e.name)}</span></div>
              <span class="status-text ${engineStatusClass(e.status)}">${esc(e.status)}</span>
            </div>
            <p class="engine-desc">${esc(e.responsibility)}</p>
            <div class="engine-metrics">
              <div class="engine-kv"><span>Invocations</span><span>${e.invocationCount}</span></div>
              <div class="engine-kv"><span>Errors</span><span class="${e.errorCount ? "amber" : ""}">${e.errorCount}</span></div>
              <div class="engine-kv"><span>Avg Latency</span><span>${e.avgLatencyMs != null ? `${e.avgLatencyMs}ms` : "—"}</span></div>
              <div class="engine-kv"><span>Last Latency</span><span>${e.lastLatencyMs != null ? `${e.lastLatencyMs}ms` : "—"}</span></div>
              <div class="engine-kv"><span>Division</span><span>${e.division === "PROPRIETARY_TRADING" ? "Prop Trading" : "FinTech"}</span></div>
              <div class="engine-kv"><span>Last Activity</span><span>${new Date(e.lastUpdated).toISOString().slice(11, 19)}</span></div>
            </div>
            <div class="muted" style="font-size:11px;border-top:1px solid var(--border);padding-top:6px;">
              <strong>Depends on:</strong> ${deps.length ? deps.map((d) => esc(d.replace("OMNI_", ""))).join(", ") : "External public read-only feeds"}<br/>
              <strong>In:</strong> ${esc(e.interfaces.inputs.join("; "))}<br/>
              <strong>Out:</strong> ${esc(e.interfaces.outputs.join("; "))}
            </div>
            ${
              e.recentErrors?.length
                ? `<div style="font-size:11px;color:#fca5a5;background:var(--crimson-dim);border:1px solid rgba(239,68,68,0.3);border-radius:3px;padding:6px 8px;">
                    <strong>Recent Error (${esc(e.recentErrors[0].code)}):</strong> ${esc(e.recentErrors[0].message)}
                  </div>`
                : ""
            }
          </article>`;
        })
        .join("")}
    </div>
  `;
}

function renderPerformanceView() {
  const perf = state.performance;
  const s = perf?.summary;
  const wl = perf?.winLossDistribution;

  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">Performance Analytics</h1>
        <p class="page-desc">Cumulative returns, drawdown, realized vs unrealized P&amp;L, attribution, win/loss distribution, and exports.</p>
      </div>
      <div class="controls-bar" style="margin:0;">
        <a class="btn btn-outline btn-sm" href="/api/omniverse/export?format=csv">Export CSV</a>
        <a class="btn btn-primary btn-sm" href="/api/omniverse/export?format=json">Export JSON</a>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-box"><div class="kpi-label">Cumulative Return</div><div class="kpi-value ${(s?.totalReturnPct || 0) >= 0 ? "emerald" : "crimson"}">${fmtPct(s?.totalReturnPct, true)}</div><div class="kpi-sub">Equity ${fmtUsd(s?.equityUsd)}</div></div>
      <div class="kpi-box"><div class="kpi-label">Win Rate / PF</div><div class="kpi-value">${fmtPct(s?.winRatePct)} / ${s?.profitFactor ?? "—"}</div><div class="kpi-sub">${s?.closedRoundTrips ?? 0} closed fills</div></div>
      <div class="kpi-box"><div class="kpi-label">Execution Costs</div><div class="kpi-value">${fmtUsd(s?.totalCostDragUsd)}</div><div class="kpi-sub">Fees ${fmtUsd(s?.totalFeesUsd)} · Slip ${fmtUsd(s?.totalSlippageUsd)}</div></div>
      <div class="kpi-box"><div class="kpi-label">Max Drawdown</div><div class="kpi-value crimson">-${fmtPct(s?.maxDrawdownPct)}</div><div class="kpi-sub">${s?.totalExecutions ?? 0} fills</div></div>
    </div>

    <section class="panel">
      <div class="panel-head"><h2 class="panel-title">Portfolio Equity &amp; Drawdown</h2><span class="panel-meta">PAPER_ONLY</span></div>
      <div class="chart-container">${renderEquityCurveChart(perf?.equityHistory || [], { height: 210 })}</div>
      <div class="chart-container" style="margin-top:8px;">${renderDrawdownChart(perf?.drawdownHistory || [])}</div>
    </section>

    <div class="grid-equal">
      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Realized vs Unrealized &amp; Win/Loss</h2></div>
        ${renderPnlSplitBar(s?.realizedPnlUsd || 0, s?.unrealizedPnlUsd || 0)}
        <div class="kpi-grid" style="margin-top:12px;margin-bottom:0;">
          <div class="kpi-box"><div class="kpi-label">Wins / Losses</div><div class="kpi-value sm">${wl?.wins ?? 0} / ${wl?.losses ?? 0}</div></div>
          <div class="kpi-box"><div class="kpi-label">Avg Win</div><div class="kpi-value sm emerald">${fmtUsd(wl?.avgWinUsd)}</div></div>
          <div class="kpi-box"><div class="kpi-label">Avg Loss</div><div class="kpi-value sm crimson">${fmtUsd(wl?.avgLossUsd)}</div></div>
          <div class="kpi-box"><div class="kpi-label">Best / Worst</div><div class="kpi-value sm">${fmtUsd(wl?.largestWinUsd)}</div></div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Daily Returns (UTC)</h2></div>
        ${
          perf?.dailyReturns?.length
            ? `<div class="table-wrap">
                <table class="data-table">
                  <thead><tr><th>Date</th><th class="right">Fills</th><th class="right">Fees</th><th class="right">Realized P&amp;L</th><th class="right">Return %</th></tr></thead>
                  <tbody>
                    ${perf.dailyReturns
                      .map(
                        (d) => `<tr>
                          <td class="mono">${esc(d.date)}</td>
                          <td class="num-right">${d.trades}</td>
                          <td class="num-right muted">${fmtUsd(d.feesUsd)}</td>
                          <td class="num-right ${d.realizedPnlUsd >= 0 ? "emerald" : "crimson"}">${fmtUsd(d.realizedPnlUsd)}</td>
                          <td class="num-right ${d.returnPct >= 0 ? "emerald" : "crimson"}">${fmtPct(d.returnPct, true)}</td>
                        </tr>`,
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<div class="empty-state">Execute paper trades to generate daily return history.</div>`
        }
      </section>
    </div>

    <div class="grid-equal">
      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Strategy Attribution</h2></div>
        ${
          perf?.attributionByStrategy?.length
            ? `<div class="table-wrap">
                <table class="data-table">
                  <thead><tr><th>Strategy</th><th class="right">Fills</th><th class="right">Fees</th><th class="right">Realized P&amp;L</th></tr></thead>
                  <tbody>${perf.attributionByStrategy.map((a) => `<tr><td class="mono">${esc(a.strategyId)}</td><td class="num-right">${a.trades}</td><td class="num-right muted">${fmtUsd(a.feesUsd)}</td><td class="num-right ${a.realizedPnlUsd >= 0 ? "emerald" : "crimson"}">${fmtUsd(a.realizedPnlUsd)}</td></tr>`).join("")}</tbody>
                </table>
              </div>`
            : `<div class="empty-state">No strategy attribution data yet.</div>`
        }
      </section>

      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Instrument Attribution</h2></div>
        ${
          perf?.attributionBySymbol?.length
            ? `<div class="table-wrap">
                <table class="data-table">
                  <thead><tr><th>Symbol</th><th class="right">Fills</th><th class="right">Volume</th><th class="right">Realized P&amp;L</th></tr></thead>
                  <tbody>${perf.attributionBySymbol.map((a) => `<tr><td class="mono">${esc(a.symbol)}</td><td class="num-right">${a.trades}</td><td class="num-right muted">${fmtUsd(a.volumeUsd)}</td><td class="num-right ${a.realizedPnlUsd >= 0 ? "emerald" : "crimson"}">${fmtUsd(a.realizedPnlUsd)}</td></tr>`).join("")}</tbody>
                </table>
              </div>`
            : `<div class="empty-state">No instrument attribution data yet.</div>`
        }
      </section>
    </div>

    <section class="panel">
      <div class="panel-head"><h2 class="panel-title">Backtest Comparison</h2></div>
      ${
        perf?.strategyComparison?.length
          ? `<div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Symbol</th><th>Strategy</th><th>Feed</th><th class="right">Return</th><th class="right">Max DD</th><th class="right">Sharpe</th><th class="right">Trades</th></tr></thead>
                <tbody>${perf.strategyComparison.map((b) => `<tr><td class="mono">${esc(b.symbol)}</td><td>${esc(b.strategyName)}</td><td class="status-text ${provenanceClass(b.provenance)}">${esc(b.provenance)}</td><td class="num-right ${b.totalReturnPct >= 0 ? "emerald" : "crimson"}">${fmtPct(b.totalReturnPct, true)}</td><td class="num-right crimson">-${fmtPct(b.maxDrawdownPct)}</td><td class="num-right">${b.sharpeRatio ?? "—"}</td><td class="num-right">${b.tradeCount}</td></tr>`).join("")}</tbody>
              </table>
            </div>`
          : `<div class="empty-state">Run simulations in Backtest Centre to populate comparisons.</div>`
      }
    </section>

    <section class="panel">
      <div class="panel-head"><h2 class="panel-title">Trade Journal</h2></div>
      <form id="journal-form" class="stack-form" style="margin-bottom:14px;">
        <div class="form-grid-3">
          <label class="field"><span>Title</span><input name="title" required placeholder="Review title…" /></label>
          <label class="field"><span>Symbol</span><input name="symbol" value="${esc(state.symbol)}" required /></label>
          <label class="field"><span>Outcome</span><input name="outcome" placeholder="e.g. Followed risk plan" /></label>
        </div>
        <label class="field"><span>Rationale &amp; Lessons</span><textarea name="rationale" required placeholder="Entry thesis, risk management, takeaways…"></textarea></label>
        <div><button class="btn btn-primary btn-sm" type="submit">Add Journal Entry (Admin)</button></div>
      </form>
      ${
        perf?.journal?.length
          ? perf.journal
              .slice(0, 12)
              .map(
                (j) => `<div style="border-top:1px solid var(--border);padding:8px 0;">
                  <div style="display:flex;justify-content:space-between;font-size:12px;"><strong>${esc(j.title)}</strong><span class="mono muted">${esc(j.symbol)} · ${esc(j.outcome)}</span></div>
                  <div class="muted" style="font-size:12px;margin-top:2px;">${esc(j.rationale)}</div>
                </div>`,
              )
              .join("")
          : `<div class="empty-state">No journal entries yet.</div>`
      }
    </section>
  `;
}

function renderSettingsView() {
  const s = state.settingsData;
  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">Settings &amp; Security Posture</h1>
        <p class="page-desc">Runtime configuration, data provider disclosures, operating divisions, and verified safety locks.</p>
      </div>
    </div>

    <div class="grid-equal">
      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Security &amp; Execution Locks</h2><span class="lock-badge">ENFORCED</span></div>
        <div class="rail-kv"><span>Execution Mode</span><span class="emerald">PAPER_TRADING_ONLY=true</span></div>
        <div class="rail-kv"><span>Live Trading Allowed</span><span class="crimson">FALSE (Hard Locked)</span></div>
        <div class="rail-kv"><span>Admin Auth Configured</span><span class="${s?.adminAuthEnabled ? "emerald" : "amber"}">${s?.adminAuthEnabled ? "YES" : "DISABLED (Fail-Closed)"}</span></div>
        <div class="rail-kv"><span>Auth Scheme</span><span>${esc(s?.securityPosture?.authScheme || "scrypt + timingSafeEqual")}</span></div>
        <div class="rail-kv"><span>Browser Storage</span><span>In-memory tab state only</span></div>
        <div class="rail-kv"><span>Risk Gate</span><span class="emerald">OMNI GUARD Mandatory</span></div>
        <div class="rail-kv"><span>License</span><span>${esc(s?.license || "Apache-2.0")}</span></div>
        <div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-primary btn-sm" id="settings-auth-btn" type="button">${state.adminAuthenticated ? "Manage Admin Session" : "Admin Sign In"}</button>
          <a class="btn btn-outline btn-sm" href="/legacy/">Open Legacy OpenTrader →</a>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Terminal Preferences</h2></div>
        <div class="stack-form">
          <label class="field"><span>Default Market Data Feed Mode</span>
            <select id="settings-data-mode">
              <option value="auto" ${state.dataMode === "auto" ? "selected" : ""}>Auto (Live Crypto / Delayed Equities &amp; FX)</option>
              <option value="simulated" ${state.dataMode === "simulated" ? "selected" : ""}>Simulated (Deterministic Offline Generator)</option>
            </select>
          </label>
          <label class="field"><span>Legacy Interface</span>
            <a class="btn btn-outline btn-sm" href="/legacy/" style="width:fit-content;">Open /legacy/ OpenTrader →</a>
          </label>
        </div>
      </section>
    </div>

    <div class="grid-equal">
      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Operating Divisions</h2></div>
        ${(s?.divisions || [])
          .map(
            (d) => `<div style="padding:9px 0;border-bottom:1px solid var(--border);">
              <strong class="emerald">${esc(d.name)}</strong>
              <div class="muted" style="font-size:12px;margin-top:2px;">${esc(d.scope)}</div>
            </div>`,
          )
          .join("")}
      </section>

      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Configured Market Data Providers</h2></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Provider</th><th>Asset Class</th><th>Provenance</th></tr></thead>
            <tbody>
              ${(s?.marketProviders || [])
                .map(
                  (mp) => `<tr>
                    <td class="mono">${esc(mp.id)}</td>
                    <td class="muted">${esc(mp.assetClass)}</td>
                    <td class="muted">${esc(mp.type)}</td>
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

function renderCurrentView() {
  document.body.dataset.view = state.view;
  unmountConduitCanvas();
  const root = document.getElementById("view-root");
  if (state.view === "overview") {
    root.innerHTML = `${renderBeginnerHomeSection(state)}<details class="bp-advanced-drawer"><summary>Show Advanced Quantitative Terminal &amp; Owner Command Centre ▾</summary>${renderDashboardHome(state)}<details class="dh-details"><summary>Owner controls, engine cards &amp; reports (Command Centre)</summary>${renderCommandCentreView(state)}</details></details>`;
  } else if (state.view === "india") root.innerHTML = renderIndiaMarketsView(state);
  else if (state.view === "terminal" || state.view === "crypto") root.innerHTML = renderTerminalView();
  else if (state.view === "forex") root.innerHTML = renderForexView(state);
  else if (state.view === "commodities") root.innerHTML = renderCommoditiesView(state);
  else if (state.view === "intelligence") root.innerHTML = renderIntelligenceView(state);
  else if (state.view === "api_monitor") root.innerHTML = renderApiProviderMonitorView(state);
  else if (state.view === "watchlist") root.innerHTML = renderWatchlistView(state);
  else if (state.view === "brokers") root.innerHTML = renderBrokersView(state);
  else if (state.view === "portfolio") root.innerHTML = renderPortfolioView(state);
  else if (state.view === "strategies") root.innerHTML = renderStrategiesView();
  else if (state.view === "backtest") root.innerHTML = renderBacktestView();
  else if (state.view === "research") root.innerHTML = renderResearchView(state);
  else if (state.view === "paper") {
    root.innerHTML = `${renderBeginnerPaperTicket(state)}<details class="bp-advanced-drawer" open><summary>Advanced Order Ticket, Positions &amp; Ledger ▾</summary>${renderPaperView()}</details>`;
  } else if (state.view === "risk") root.innerHTML = renderRiskView();
  else if (state.view === "engines") root.innerHTML = renderEngineCommandView(state);
  else if (state.view === "performance") root.innerHTML = renderPerformanceView();
  else if (state.view === "automation") root.innerHTML = renderAutomationView(state);
  else if (state.view === "reports") root.innerHTML = renderReportsView(state);
  else if (state.view === "alerts") root.innerHTML = renderAlertsView(state);
  else if (state.view === "integrations") root.innerHTML = renderIntegrationsView(state);
  else if (state.view === "copy_strategies") root.innerHTML = renderCopyStrategyView(state);
  else if (state.view === "fintech") root.innerHTML = renderFintechView(state);
  else if (state.view === "vault") root.innerHTML = renderBrokerVaultView(state);
  else if (state.view === "boardroom_live") root.innerHTML = renderBoardroomLiveView(state);
  else if (state.view === "ops") root.innerHTML = renderOpsView(state);
  else if (state.view === "boardroom") root.innerHTML = renderBoardroomView(state);
  else if (state.view === "learn") root.innerHTML = renderLearnTradingView(state);
  else if (state.view === "admin_control") root.innerHTML = renderAdminControlView(state);
  else if (state.view === "settings") root.innerHTML = renderSettingsView();
  bindViewEvents();
  bindUpgradeViewEvents({ api, state, navigate, renderCurrentView, toast });
  if (state.view === "engines") {
    bindEngineCommandEvents(state, {
      api,
      toast,
      render: renderCurrentView,
      navigate,
      openAuthModal,
    });
  }
  if (state.view === "intelligence") {
    bindIntelligenceViewEvents({
      state,
      api,
      toast,
      reload: async () => {
        await loadViewData("intelligence");
        renderCurrentView();
      },
    });
  }
  if (state.view === "forex" || state.view === "commodities" || state.view === "api_monitor") {
    bindGlobalMarketsEvents({
      state,
      api,
      toast,
      reload: async () => {
        await loadViewData(state.view);
        renderCurrentView();
      },
    });
  }
  if (state.view === "overview") {
    bindBeginnerHomeEvents(navigate);
    bindDashboardHome({
      state,
      reload: async () => {
        await loadDashboardHomeData(state, api);
        renderCurrentView();
      },
    });
    bindCommandCentreEvents(state, api, navigate, toast, renderCurrentView, async () => {
      await loadCoreData();
      await loadBeginnerHomeData(state, api);
      await loadCommandCentreData(state, api);
      renderCurrentView();
    });
  }
  if (state.view === "learn") {
    bindLearnTradingEvents(state, renderCurrentView, navigate);
  }
  if (state.view === "paper") {
    bindBeginnerPaperEvents(state, api, toast, renderCurrentView, async () => {
      await loadViewData("paper");
      renderCurrentView();
    });
  }
  if (state.view === "admin_control") {
    bindAdminControlEvents(state, api, toast, async () => {
      await loadAdminControlData(state, api);
      renderCurrentView();
    });
  }
  if (state.view === "watchlist" || state.view === "automation" || state.view === "reports" || state.view === "alerts") {
    bindAutomationViewEvents({
      state,
      api,
      navigate,
      toast,
      reload: async () => {
        await loadViewData(state.view);
        renderCurrentView();
      },
    });
  }
  if (state.view === "integrations") {
    bindIntegrationsEvents({
      state,
      api,
      toast,
      rerender: renderCurrentView,
      reload: async () => {
        await loadViewData("integrations");
        renderCurrentView();
      },
    });
  }
  if (state.view === "copy_strategies") {
    bindCopyStrategyEvents({
      state,
      api,
      toast,
      rerender: renderCurrentView,
      reload: async () => {
        await loadViewData("copy_strategies");
        renderCurrentView();
      },
    });
  }
  if (state.view === "fintech") {
    bindFintechEvents({
      state,
      api,
      toast,
      rerender: renderCurrentView,
      reload: async () => {
        await loadViewData("fintech");
        renderCurrentView();
      },
    });
  }
  if (state.view === "vault" || state.view === "boardroom_live") {
    bindVaultAndLiveEvents({
      state,
      api,
      navigate,
      toast,
      rerender: renderCurrentView,
      reload: async () => {
        await loadViewData(state.view);
        renderCurrentView();
      },
    });
  }
  if (state.view === "boardroom") {
    bindBoardroomEvents(
      state,
      api,
      toast,
      renderCurrentView,
      async () => {
        await loadBoardroomData(state, api);
        renderCurrentView();
      },
      navigate,
    );
  }
}

let overviewRefreshTimer = null;
function stopOverviewAutoRefresh() {
  if (overviewRefreshTimer) {
    clearInterval(overviewRefreshTimer);
    overviewRefreshTimer = null;
  }
}
function startOverviewAutoRefresh() {
  stopOverviewAutoRefresh();
  overviewRefreshTimer = setInterval(async () => {
    if (state.view !== "overview" || state.gatePhase !== "terminal" || !state.adminAuthenticated) {
      stopOverviewAutoRefresh();
      return;
    }
    const modal = document.getElementById("cc-modal");
    if (modal && !modal.hidden) return;
    try {
      await loadCoreData();
      await loadCommandCentreData(state, api);
      if (state.view === "overview") renderCurrentView();
    } catch {
      // Quietly retry on next tick
    }
  }, 15_000);
}

function closeMobileNav() {
  // Single-row topbar layout uses horizontal scrollable nav on mobile (no drawer)
}

async function navigate(view, options = {}) {
  if (!VIEW_LABELS[view]) return;
  stopOverviewAutoRefresh();
  if (view !== "boardroom") disconnectBoardroomStream();
  state.view = view;
  closeMobileNav();
  updateGlobalChrome();
  const root = document.getElementById("view-root");
  root.innerHTML = skeletonHtml();
  try {
    await loadViewData(view, options);
    renderCurrentView();
    if (view === "overview") startOverviewAutoRefresh();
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

function updateOrderEstimate() {
  const qty = Number(document.getElementById("order-qty-input")?.value);
  const type = document.getElementById("order-type-select")?.value || "MARKET";
  const side = document.getElementById("order-side-select")?.value || "BUY";
  const limitInput = document.getElementById("order-price-input");
  const liveEl = document.getElementById("paper-live-price");
  const estValEl = document.getElementById("order-est-value");
  const estCostsEl = document.getElementById("order-est-costs");
  const estTotalLbl = document.getElementById("order-est-total-label");
  const estTotalEl = document.getElementById("order-est-total");
  if (!estValEl) return;

  if (limitInput) {
    limitInput.disabled = type !== "LIMIT";
    limitInput.required = type === "LIMIT";
  }
  const refPrice = type === "LIMIT" ? Number(limitInput?.value) : Number(liveEl?.dataset?.price);
  const isInr = liveEl?.dataset?.currency === "INR";
  const exch = liveEl?.dataset?.exchange === "BSE" ? "BSE" : "NSE";
  const indiaChargesEl = document.getElementById("order-india-charges");
  if (estTotalLbl) estTotalLbl.textContent = side === "BUY" ? "Est. Total Debit" : "Est. Net Proceeds";

  const fmtMoney = isInr ? fmtInr : fmtUsd;
  if (Number.isFinite(qty) && qty > 0 && Number.isFinite(refPrice) && refPrice > 0) {
    const slipRate = type === "MARKET" ? 0.0003 : 0;
    const fillPx = side === "BUY" ? refPrice * (1 + slipRate) : refPrice * (1 - slipRate);
    const notional = qty * fillPx;
    const fee = notional * 0.0006;
    const slip = Math.abs(fillPx - refPrice) * qty;
    const total = side === "BUY" ? notional + fee : Math.max(0, notional - fee);
    estValEl.textContent = fmtMoney(notional);
    if (estCostsEl) estCostsEl.textContent = `${fmtMoney(fee)} / ${fmtMoney(slip)}`;
    if (indiaChargesEl && isInr) {
      const ch = estimateIndiaChargesClient(exch, side, qty, fillPx);
      indiaChargesEl.textContent = `~${fmtInr(ch.total)} (STT ${fmtInr(ch.stt)} + Stamp ${fmtInr(ch.stamp)} + Exch/GST)`;
    }
    if (estTotalEl) estTotalEl.textContent = fmtMoney(total);
  } else {
    estValEl.textContent = "—";
    if (estCostsEl) estCostsEl.textContent = "—";
    if (indiaChargesEl) indiaChargesEl.textContent = "—";
    if (estTotalEl) estTotalEl.textContent = "—";
  }
}

function bindViewEvents() {
  document.querySelectorAll("[data-goto]").forEach((el) => el.addEventListener("click", () => navigate(el.dataset.goto)));
  document.querySelectorAll("[data-goto-engine-view]").forEach((el) =>
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      state.matrixOverlayOpen = false;
      const target = ENGINE_TO_VIEW[el.dataset.gotoEngineView] || "engines";
      navigate(target);
    }),
  );
  document.querySelectorAll("[data-select-engine]").forEach((el) => {
    const pick = () => {
      const id = el.dataset.selectEngine;
      if (!id || id === state.selectedEngineId) return;
      state.selectedEngineId = id;
      renderCurrentView();
    };
    el.addEventListener("click", pick);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        pick();
      }
    });
  });
  document.querySelectorAll("[data-pick-symbol]").forEach((el) =>
    el.addEventListener("click", () => {
      state.symbol = el.dataset.pickSymbol;
      navigate("terminal");
    }),
  );
  document.querySelectorAll("[data-select-symbol]").forEach((el) =>
    el.addEventListener("click", () => {
      state.symbol = el.dataset.selectSymbol;
      navigate("terminal");
    }),
  );
  document.querySelectorAll("[data-tf]").forEach((el) =>
    el.addEventListener("click", () => {
      state.timeframe = el.dataset.tf;
      navigate("terminal");
    }),
  );

  document.querySelectorAll("[data-ov-tf]").forEach((el) =>
    el.addEventListener("click", () => {
      state.timeframe = el.dataset.ovTf;
      navigate("overview");
    }),
  );
  document.getElementById("ov-symbol-select")?.addEventListener("change", (e) => {
    state.symbol = e.target.value;
    navigate("overview");
  });
  document.getElementById("ov-toggle-ema")?.addEventListener("click", () => {
    state.showEma = !state.showEma;
    renderCurrentView();
  });
  document.getElementById("ov-toggle-bb")?.addEventListener("click", () => {
    state.showBollinger = !state.showBollinger;
    renderCurrentView();
  });
  document.getElementById("ov-toggle-levels")?.addEventListener("click", () => {
    state.showLevels = !state.showLevels;
    renderCurrentView();
  });

  // Expandable KPI matrix overlay with smooth real-value counter roll-up
  const openMatrixBtn = document.getElementById("open-matrix-overlay");
  if (openMatrixBtn) {
    const openOverlay = () => {
      state.matrixOverlayOpen = true;
      renderCurrentView();
      animateMatrixCounter();
    };
    openMatrixBtn.addEventListener("click", openOverlay);
    openMatrixBtn.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openOverlay();
      }
    });
  }
  document.getElementById("close-matrix-overlay")?.addEventListener("click", () => {
    state.matrixOverlayOpen = false;
    renderCurrentView();
  });
  document.getElementById("matrix-overlay-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "matrix-overlay-backdrop") {
      state.matrixOverlayOpen = false;
      renderCurrentView();
    }
  });
  document.getElementById("toggle-ema")?.addEventListener("click", () => {
    state.showEma = !state.showEma;
    renderCurrentView();
  });
  document.getElementById("toggle-bb")?.addEventListener("click", () => {
    state.showBollinger = !state.showBollinger;
    renderCurrentView();
  });
  document.getElementById("toggle-levels")?.addEventListener("click", () => {
    state.showLevels = !state.showLevels;
    renderCurrentView();
  });
  document.getElementById("refresh-md")?.addEventListener("click", () => navigate("terminal", { bypassCache: true }));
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

  document.querySelectorAll("[data-select-strategy]").forEach((btn) =>
    btn.addEventListener("click", () => {
      state.selectedStrategyId = btn.dataset.selectStrategy;
      applyDefaultStrategyParams(state.selectedStrategyId);
      navigate("strategies");
    }),
  );
  document.querySelectorAll("[data-param-key]").forEach((input) =>
    input.addEventListener("change", () => {
      state.strategyParams[input.dataset.paramKey] = Number(input.value);
    }),
  );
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
      startDate: String(fd.get("startDate") || "").trim() || undefined,
      endDate: String(fd.get("endDate") || "").trim() || undefined,
      limit: Number(fd.get("limit")) || state.backtestForm.limit,
    };
    state.backtestForm = {
      ...state.backtestForm,
      ...payload,
      startDate: String(fd.get("startDate") || "").trim(),
      endDate: String(fd.get("endDate") || "").trim(),
    };
    try {
      const res = await api("/api/omniverse/backtest", { method: "POST", body: JSON.stringify(payload) });
      state.backtestResult = res.result;
      await loadCoreData().catch(() => {});
      toast("Simulation completed.", "success");
      renderCurrentView();
    } catch (err) {
      toast(err.message, "error");
    }
  });

  document.getElementById("paper-refresh-btn")?.addEventListener("click", () => navigate("paper", { bypassCache: true }));
  document.querySelectorAll("[data-paper-pick-symbol]").forEach((el) =>
    el.addEventListener("click", () => {
      state.symbol = el.dataset.paperPickSymbol;
      navigate("paper");
    }),
  );
  document.getElementById("order-symbol-search")?.addEventListener("input", (e) => {
    state.orderSymbolSearch = e.target.value;
    renderCurrentView();
    const input = document.getElementById("order-symbol-search");
    if (input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  });
  document.getElementById("order-market-filter")?.addEventListener("change", (e) => {
    state.orderMarketFilter = e.target.value;
    renderCurrentView();
  });
  document.getElementById("order-symbol-select")?.addEventListener("change", (e) => {
    state.symbol = e.target.value;
    navigate("paper");
  });
  document.getElementById("order-type-select")?.addEventListener("change", updateOrderEstimate);
  document.getElementById("order-side-select")?.addEventListener("change", updateOrderEstimate);
  document.getElementById("order-qty-input")?.addEventListener("input", updateOrderEstimate);
  document.getElementById("order-price-input")?.addEventListener("input", updateOrderEstimate);
  updateOrderEstimate();

  document.getElementById("paper-order-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById("paper-submit-btn");
    if (submitBtn?.disabled) return;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Submitting…";
    }
    const fd = new FormData(e.target);
    const type = String(fd.get("type"));
    const priceRaw = String(fd.get("price") || "").trim();
    const priceVal = priceRaw ? Number(priceRaw) : undefined;
    const clientOrderId = `ui_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    try {
      const res = await api("/api/omniverse/orders", {
        method: "POST",
        body: JSON.stringify({
          symbol: String(fd.get("symbol")),
          side: String(fd.get("side")),
          type,
          quantity: Number(fd.get("quantity")),
          limitPrice: type === "LIMIT" ? priceVal : undefined,
          strategyId: String(fd.get("strategyId")),
          clientOrderId,
          dataMode: state.dataMode,
          mode: "PAPER_ONLY",
        }),
      });
      const ord = res.order;
      const provTag = ord?.priceProvenance ? ` [${ord.priceProvenance}]` : "";
      toast(`Paper order ${ord?.status || "submitted"}: ${ord?.side} ${ord?.quantity} ${ord?.symbol}${provTag}.`, "success");
      navigate("paper");
    } catch (err) {
      toast(err.message, "error");
      if (err.status === 401) openAuthModal();
      else navigate("paper");
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Submit Paper Order";
      }
    }
  });

  document.querySelectorAll("[data-cancel-order]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      try {
        await api(`/api/omniverse/orders/${encodeURIComponent(btn.dataset.cancelOrder)}/cancel`, { method: "POST" });
        toast("Order cancelled.", "success");
        navigate("paper");
      } catch (err) {
        toast(err.message, "error");
        if (err.status === 401) openAuthModal();
      }
    }),
  );

  document.getElementById("reset-paper-btn")?.addEventListener("click", async () => {
    try {
      await api("/api/omniverse/portfolio/reset", { method: "POST", body: JSON.stringify({ startingCashUsd: 100000 }) });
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
        body: JSON.stringify({ engaged: nextEngaged, reason: String(fd.get("reason") || "") }),
      });
      toast(nextEngaged ? "Emergency kill switch ENGAGED." : "Kill switch RELEASED.", nextEngaged ? "error" : "success");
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

  document.getElementById("settings-auth-btn")?.addEventListener("click", openAuthModal);
  document.getElementById("settings-data-mode")?.addEventListener("change", (e) => {
    state.dataMode = e.target.value;
    document.getElementById("global-data-mode").value = state.dataMode;
    toast(`Feed mode set to ${state.dataMode.toUpperCase()}.`);
    updateGlobalChrome();
  });
}

// Delegated floating SVG tooltip controller (desktop hover + mobile tap)
const tooltip = document.getElementById("chart-tooltip");
function showTooltip(target, clientX, clientY) {
  const tip = target?.getAttribute?.("data-tip");
  if (!tip) {
    tooltip.hidden = true;
    return;
  }
  tooltip.textContent = tip;
  tooltip.hidden = false;
  const maxX = window.innerWidth - 252;
  const x = Math.min(maxX, Math.max(8, clientX + 12));
  const y = Math.max(8, clientY - 12);
  tooltip.style.left = `${x}px`;
  tooltip.style.top = `${y}px`;
}
document.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse") return;
  showTooltip(e.target, e.clientX, e.clientY);
});
document.addEventListener("click", (e) => {
  if (e.target?.getAttribute?.("data-tip")) {
    showTooltip(e.target, e.clientX, e.clientY);
  } else {
    tooltip.hidden = true;
  }
});

// Shell chrome wiring (single-row topbar + UTC clock + HttpOnly cookie session auth)
document.querySelectorAll(".nav-item").forEach((btn) =>
  btn.addEventListener("click", () => {
    if (state.gatePhase !== "terminal" || !state.adminAuthenticated) {
      lockToAuthGate("Administrator authorization is required to access terminal views.");
      return;
    }
    navigate(btn.dataset.view);
  }),
);
document.getElementById("global-data-mode")?.addEventListener("change", (e) => {
  state.dataMode = e.target.value;
  if (state.gatePhase === "terminal" && state.adminAuthenticated) navigate(state.view);
});
document.getElementById("auth-btn")?.addEventListener("click", () => {
  if (state.adminAuthenticated) {
    signOutAndLock("Terminal locked and session revoked.");
  } else {
    lockToAuthGate();
  }
});
document.getElementById("auth-modal-close")?.addEventListener("click", closeAuthModal);
document.getElementById("auth-signout-btn")?.addEventListener("click", () => {
  closeAuthModal();
  signOutAndLock("Signed out and session revoked.");
});
document.getElementById("auth-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const pwInput = document.getElementById("auth-password-input");
  const pw = pwInput.value;
  const errBox = document.getElementById("auth-error");
  errBox.hidden = true;
  try {
    const res = await fetch("/api/omniverse/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ password: pw }),
    });
    const data = await res.json().catch(() => null);
    pwInput.value = "";
    if (!res.ok) {
      errBox.hidden = false;
      errBox.textContent =
        res.status === 429
          ? data?.error || "Too many failed attempts. Please wait before retrying."
          : data?.error || "Invalid administrator password.";
      return;
    }
    await syncAuthStatus();
    if (state.adminAuthenticated) {
      closeAuthModal();
      toast("Administrator session refreshed.", "success");
      renderCurrentView();
    }
  } catch {
    pwInput.value = "";
    errBox.hidden = false;
    errBox.textContent = "Server unavailable. Please verify the backend is running.";
  }
});

// Real UTC wall clock for topbar
function tickClock() {
  const el = document.getElementById("utc-clock");
  if (el) el.textContent = `${new Date().toISOString().slice(11, 19)} UTC`;
}
tickClock();
setInterval(tickClock, 1000);

function animateMatrixCounter() {
  const el = document.getElementById("matrix-animated-count");
  if (!el) return;
  const target = Math.max(0, Number(el.dataset.target) || 0);
  if (target === 0 || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    el.textContent = target.toLocaleString("en-US");
    return;
  }
  const duration = 560;
  const started = performance.now();
  const step = (now) => {
    const node = document.getElementById("matrix-animated-count");
    if (!node) return;
    const t = Math.min(1, (now - started) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    node.textContent = Math.round(target * eased).toLocaleString("en-US");
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.matrixOverlayOpen) {
    state.matrixOverlayOpen = false;
    renderCurrentView();
  }
});

// ---------------------------------------------------------------------------
// 2-STAGE CINEMATIC WEBSITE OPENING -> AUTH GATE -> COMMAND CENTRE
//   Stage 1 (Cinematic Welcome): Plays official MP4 intro video full-screen
//            (graceful Scene 1 -> Scene 2 visual fallback if video unavailable
//             or prefers-reduced-motion is active).
//   Stage 2 (Exact 25-Second Countdown): Starts ONLY AFTER Stage 1 finishes
//            (never simultaneously), using performance.now() elapsed-time
//            tracking (25, 24, 23 ... 1, 0) with emerald SVG ring & progress bar.
//   Controls: Discreet Skip Intro transitions directly to Dashboard (if already
//            authenticated via HttpOnly cookie) or Administrator Authorization.
//   Navigation: Never restarts on internal view navigation.
// ---------------------------------------------------------------------------
const INTRO_DURATION_MS = 25_000;
const INTRO_RING_CIRCUMFERENCE = 2 * Math.PI * 64; // 402.1239
let introTimerId = null;
let introRafId = null;
let introFallbackTimerA = null;
let introFallbackTimerB = null;
let introVideoWatchdogId = null;
let introCompleted = false;

function stopAllIntroMediaAndTimers() {
  if (introTimerId) {
    clearInterval(introTimerId);
    introTimerId = null;
  }
  if (introRafId) {
    cancelAnimationFrame(introRafId);
    introRafId = null;
  }
  if (introFallbackTimerA) {
    clearTimeout(introFallbackTimerA);
    introFallbackTimerA = null;
  }
  if (introFallbackTimerB) {
    clearTimeout(introFallbackTimerB);
    introFallbackTimerB = null;
  }
  if (introVideoWatchdogId) {
    clearTimeout(introVideoWatchdogId);
    introVideoWatchdogId = null;
  }
  const videoEl = document.getElementById("intro-hero-video");
  if (videoEl) {
    try {
      videoEl.pause();
    } catch {
      // Ignore pause errors on detached media
    }
  }
}

function clearPrivateState() {
  closeActiveBoardroomSession();
  state.adminAuthenticated = false;
  state.sessionExpiresAt = null;
  state.portfolio = null;
  state.indiaPortfolio = null;
  state.risk = null;
  state.performance = null;
  state.events = [];
  state.fxState = null;
  state.globalProvidersMonitor = null;
  state.globalOverview = null;
  state.forexOverview = null;
  state.commoditiesOverview = null;
  const root = document.getElementById("view-root");
  if (root) root.innerHTML = "";
}

function setGatePhase(phase) {
  state.gatePhase = phase;
  document.body.dataset.gate = phase;
  const introEl = document.getElementById("startup-intro-screen");
  const authEl = document.getElementById("auth-gate-screen");
  const shellEl = document.getElementById("app-shell");
  if (introEl) {
    introEl.classList.remove("is-exiting");
    introEl.hidden = phase !== "intro";
  }
  if (authEl) authEl.hidden = phase !== "auth";
  if (shellEl) shellEl.hidden = phase !== "terminal";
}

async function lockToAuthGate(message = null) {
  stopAllIntroMediaAndTimers();
  clearPrivateState();
  setGatePhase("auth");
  const errEl = document.getElementById("gate-auth-error");
  const noticeEl = document.getElementById("gate-server-notice");
  const pwInput = document.getElementById("gate-password-input");
  if (pwInput) {
    pwInput.value = "";
    setTimeout(() => pwInput.focus(), 60);
  }
  if (errEl) {
    if (message) {
      errEl.textContent = message;
      errEl.hidden = false;
    } else {
      errEl.hidden = true;
      errEl.textContent = "";
    }
  }
  // Check server auth configuration status only (does NOT unlock or access protected data)
  try {
    const statusRes = await fetch("/api/omniverse/auth/session", { credentials: "same-origin" });
    const statusData = await statusRes.json().catch(() => null);
    state.adminEnabled = Boolean(statusData?.enabled);
    state.adminReason = statusData?.reason || null;
    if (noticeEl) {
      if (!state.adminEnabled) {
        noticeEl.hidden = false;
        noticeEl.textContent =
          state.adminReason ||
          "Administrator authentication is disabled on the server (fail-closed). Configure ADMIN_PASSWORD (12+ chars, non-default) in the server environment.";
      } else {
        noticeEl.hidden = true;
        noticeEl.textContent = "";
      }
    }
  } catch {
    if (noticeEl) {
      noticeEl.hidden = false;
      noticeEl.textContent = "Server unavailable. Unable to verify authorization service.";
    }
  }
  updateGlobalChrome();
}

async function signOutAndLock(toastMsg = "Signed out.") {
  try {
    await fetch("/api/omniverse/auth/logout", {
      method: "POST",
      credentials: "same-origin",
    });
  } catch {
    // Even if network fails, immediately clear client terminal state and lock
  }
  await lockToAuthGate(toastMsg);
}

async function unlockTerminal() {
  stopAllIntroMediaAndTimers();
  setGatePhase("terminal");
  updateGlobalChrome();
  const targetView = VIEW_LABELS[state.view] ? state.view : "overview";
  await navigate(targetView);
}

async function completeIntroSequence() {
  if (introCompleted) return;
  introCompleted = true;
  stopAllIntroMediaAndTimers();

  const introEl = document.getElementById("startup-intro-screen");
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (introEl && !reducedMotion) {
    introEl.classList.add("is-exiting");
    await new Promise((resolve) => setTimeout(resolve, 360));
  }

  // If the user already holds a valid server-verified HttpOnly session cookie, enter the Command Centre directly.
  // Otherwise, present the fail-closed Administrator Authorization gate.
  try {
    await syncAuthStatus();
    if (state.adminAuthenticated) {
      await unlockTerminal();
      return;
    }
  } catch {
    // Fall through cleanly to auth gate
  }
  await lockToAuthGate();
}

document.getElementById("skip-intro-btn")?.addEventListener("click", () => {
  completeIntroSequence();
});

document.getElementById("intro-audio-btn")?.addEventListener("click", () => {
  const videoEl = document.getElementById("intro-hero-video");
  const btn = document.getElementById("intro-audio-btn");
  if (!videoEl || !btn) return;
  videoEl.muted = !videoEl.muted;
  const unmuted = !videoEl.muted;
  btn.textContent = unmuted ? "SOUND ON" : "SOUND OFF";
  btn.setAttribute("aria-pressed", unmuted ? "true" : "false");
  if (unmuted && videoEl.paused) {
    videoEl.play().catch(() => {});
  }
});

document.getElementById("gate-auth-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (state.gatePhase !== "auth") return;
  const pwInput = document.getElementById("gate-password-input");
  const errEl = document.getElementById("gate-auth-error");
  const submitBtn = document.getElementById("gate-submit-btn");
  const password = pwInput ? pwInput.value : "";

  if (errEl) {
    errEl.hidden = true;
    errEl.textContent = "";
  }
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "VERIFYING…";
  }

  try {
    const res = await fetch("/api/omniverse/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ password }),
    });
    const data = await res.json().catch(() => null);
    if (pwInput) pwInput.value = "";

    if (!res.ok) {
      if (errEl) {
        errEl.hidden = false;
        if (res.status === 429) {
          errEl.textContent = data?.error || "Too many failed authorization attempts. Please wait and try again.";
        } else if (res.status === 401) {
          errEl.textContent = data?.error || "Incorrect authorization password.";
        } else {
          errEl.textContent = data?.error || `Authorization failed (HTTP ${res.status}).`;
        }
      }
      return;
    }

    // Confirm server-side HttpOnly session actually holds before revealing Screen 3
    await syncAuthStatus();
    if (!state.adminAuthenticated) {
      if (errEl) {
        errEl.hidden = false;
        errEl.textContent = "Session cookie could not be verified by server. Check cookie/HTTPS configuration.";
      }
      return;
    }

    toast("OMNIVERSE TERMINAL unlocked.", "success");
    await unlockTerminal();
  } catch {
    if (pwInput) pwInput.value = "";
    if (errEl) {
      errEl.hidden = false;
      errEl.textContent = "Server unavailable. Please ensure the OMNIVERSE backend is running.";
    }
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = "UNLOCK OMNIVERSE TERMINAL";
    }
  }
});

// Prevent browser hash/history navigation from bypassing Screen 1 or Screen 2
function enforceGateOnNavigation() {
  if (state.gatePhase === "intro") {
    setGatePhase("intro");
  } else if (state.gatePhase === "auth" || !state.adminAuthenticated) {
    setGatePhase("auth");
  }
}
window.addEventListener("hashchange", enforceGateOnNavigation);
window.addEventListener("popstate", enforceGateOnNavigation);

function startStage2Countdown() {
  if (introCompleted || state.gatePhase !== "intro") return;
  stopAllIntroMediaAndTimers();

  const introEl = document.getElementById("startup-intro-screen");
  const welcomeStage = document.getElementById("intro-stage-welcome");
  const countdownStage = document.getElementById("intro-stage-countdown");
  const stageLabel = document.getElementById("intro-stage-label");
  const audioBtn = document.getElementById("intro-audio-btn");
  const secEl = document.getElementById("intro-seconds-left");
  const ringEl = document.getElementById("intro-ring-progress");
  const barEl = document.getElementById("intro-progress-fill");

  if (introEl) introEl.dataset.introStage = "countdown";
  if (welcomeStage) welcomeStage.hidden = true;
  if (countdownStage) countdownStage.hidden = false;
  if (stageLabel) stageLabel.textContent = "STAGE 2 / 2 · INITIALISING COMMAND CENTRE";
  if (audioBtn) audioBtn.hidden = true;

  if (ringEl) {
    ringEl.style.strokeDasharray = `${INTRO_RING_CIRCUMFERENCE.toFixed(4)}`;
    ringEl.style.strokeDashoffset = "0";
  }

  // Accurate elapsed-time countdown strictly AFTER Stage 1 finishes: 25, 24, 23 ... 1, 0
  const startedAt = performance.now();
  let lastDisplayedSec = 25;

  const updateProgress = () => {
    if (introCompleted || state.gatePhase !== "intro") return;
    const elapsed = performance.now() - startedAt;
    const remainingMs = Math.max(0, INTRO_DURATION_MS - elapsed);
    const pct = Math.min(1, elapsed / INTRO_DURATION_MS);
    const secs = Math.max(0, Math.ceil(remainingMs / 1000));

    if (secEl) {
      secEl.textContent = String(secs);
      if (secs !== lastDisplayedSec) {
        lastDisplayedSec = secs;
        secEl.classList.add("tick");
        setTimeout(() => secEl.classList.remove("tick"), 160);
      }
    }
    if (ringEl) {
      ringEl.style.strokeDashoffset = String((INTRO_RING_CIRCUMFERENCE * pct).toFixed(2));
    }
    if (barEl) {
      barEl.style.width = `${(pct * 100).toFixed(2)}%`;
    }

    if (elapsed >= INTRO_DURATION_MS) {
      if (secEl) secEl.textContent = "0";
      if (ringEl) ringEl.style.strokeDashoffset = String(INTRO_RING_CIRCUMFERENCE.toFixed(2));
      if (barEl) barEl.style.width = "100%";
      completeIntroSequence();
      return;
    }
    introRafId = requestAnimationFrame(updateProgress);
  };

  updateProgress();
  // Safety interval keeps accurate progress even if browser throttles RAF in a background tab
  introTimerId = setInterval(() => {
    if (!introCompleted && state.gatePhase === "intro" && performance.now() - startedAt >= INTRO_DURATION_MS) {
      completeIntroSequence();
    }
  }, 200);
}

function runStage1VisualFallback(reducedMotion = false) {
  if (introCompleted || state.gatePhase !== "intro") return;
  if (introVideoWatchdogId) {
    clearTimeout(introVideoWatchdogId);
    introVideoWatchdogId = null;
  }

  const videoEl = document.getElementById("intro-hero-video");
  const fallbackEl = document.getElementById("intro-fallback-scenes");
  const scene1 = document.getElementById("intro-scene-1");
  const scene2 = document.getElementById("intro-scene-2");
  const audioBtn = document.getElementById("intro-audio-btn");
  const progressBar = document.getElementById("intro-video-progress");

  if (videoEl) {
    try {
      videoEl.pause();
    } catch {
      // Ignore
    }
    videoEl.hidden = true;
  }
  if (audioBtn) audioBtn.hidden = true;
  if (fallbackEl) fallbackEl.hidden = false;
  if (scene1) scene1.classList.add("active");
  if (scene2) scene2.classList.remove("active");
  if (progressBar) progressBar.style.width = "35%";

  const scene1Ms = reducedMotion ? 2200 : 3200;
  const scene2Ms = reducedMotion ? 2200 : 3400;

  introFallbackTimerA = setTimeout(() => {
    if (introCompleted || state.gatePhase !== "intro") return;
    if (scene1) scene1.classList.remove("active");
    if (scene2) scene2.classList.add("active");
    if (progressBar) progressBar.style.width = "85%";

    introFallbackTimerB = setTimeout(() => {
      if (progressBar) progressBar.style.width = "100%";
      startStage2Countdown();
    }, scene2Ms);
  }, scene1Ms);
}

function startBrandIntroSequence() {
  introCompleted = false;
  stopAllIntroMediaAndTimers();
  clearPrivateState();
  state.view = "overview";
  setGatePhase("intro");

  const introEl = document.getElementById("startup-intro-screen");
  const welcomeStage = document.getElementById("intro-stage-welcome");
  const countdownStage = document.getElementById("intro-stage-countdown");
  const stageLabel = document.getElementById("intro-stage-label");
  const videoEl = document.getElementById("intro-hero-video");
  const fallbackEl = document.getElementById("intro-fallback-scenes");
  const audioBtn = document.getElementById("intro-audio-btn");
  const videoBar = document.getElementById("intro-video-progress");

  if (introEl) introEl.dataset.introStage = "video";
  if (welcomeStage) welcomeStage.hidden = false;
  if (countdownStage) countdownStage.hidden = true;
  if (stageLabel) stageLabel.textContent = "STAGE 1 / 2 · CINEMATIC WELCOME";
  if (fallbackEl) fallbackEl.hidden = true;
  if (videoBar) videoBar.style.width = "0%";

  const reducedMotion = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  if (reducedMotion || !videoEl) {
    runStage1VisualFallback(true);
    return;
  }

  videoEl.hidden = false;
  videoEl.muted = true;
  videoEl.currentTime = 0;
  if (audioBtn) {
    audioBtn.hidden = false;
    audioBtn.textContent = "SOUND OFF";
    audioBtn.setAttribute("aria-pressed", "false");
  }

  let stage1Settled = false;
  let playbackStarted = false;

  const finishVideoToStage2 = () => {
    if (stage1Settled || introCompleted) return;
    stage1Settled = true;
    if (introVideoWatchdogId) {
      clearTimeout(introVideoWatchdogId);
      introVideoWatchdogId = null;
    }
    if (videoBar) videoBar.style.width = "100%";
    startStage2Countdown();
  };

  const fallbackIfBlocked = () => {
    if (stage1Settled || introCompleted) return;
    stage1Settled = true;
    runStage1VisualFallback(false);
  };

  videoEl.onplaying = () => {
    playbackStarted = true;
    if (introVideoWatchdogId) {
      clearTimeout(introVideoWatchdogId);
      introVideoWatchdogId = null;
    }
  };
  videoEl.ontimeupdate = () => {
    if (videoEl.duration && Number.isFinite(videoEl.duration) && videoBar) {
      const pct = Math.min(100, (videoEl.currentTime / videoEl.duration) * 100);
      videoBar.style.width = `${pct.toFixed(1)}%`;
    }
  };
  videoEl.onended = finishVideoToStage2;
  videoEl.onerror = fallbackIfBlocked;

  // Watchdog: if video stalls or cannot autoplay within 4.5s on slow mobile/browser, smoothly fall back to Scene 1 -> Scene 2
  introVideoWatchdogId = setTimeout(() => {
    if (!playbackStarted && !stage1Settled) {
      fallbackIfBlocked();
    }
  }, 4500);

  const playPromise = videoEl.play();
  if (playPromise && typeof playPromise.catch === "function") {
    playPromise.catch(() => {
      fallbackIfBlocked();
    });
  }
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.ecModal) {
    state.ecModal = null;
    renderCurrentView();
  }
});

document.getElementById("nav-advanced-toggle")?.addEventListener("click", () => {
  const grp = document.getElementById("nav-advanced-group");
  const btn = document.getElementById("nav-advanced-toggle");
  if (!grp || !btn) return;
  const open = grp.hidden;
  grp.hidden = !open;
  btn.setAttribute("aria-expanded", String(open));
  btn.innerHTML = open ? "<span>Advanced Tools ▴</span>" : "<span>Advanced Tools ▾</span>";
});

// Always boot fresh website visits into Stage 1 (Cinematic Welcome) -> Stage 2 (Exact 25-second Countdown) -> Auth/Dashboard
startBrandIntroSequence();



