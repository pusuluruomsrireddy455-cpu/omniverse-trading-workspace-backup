/**
 * OMNIVERSE TRADING — Upgraded UI Views (Phases 2–8 + Final Release Override)
 * Primary Currency: INR (₹, en-IN locale formatting).
 * Never invents exchange rates; displays original currency + "INR FX unavailable" when unverified.
 */

import { renderCandlestickChart } from "./charts.js";
import { formatInr, formatUsdWithInr } from "./currency.js";

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtInr(v) {
  return formatInr(v);
}

function provBadge(prov) {
  const map = {
    LIVE: "emerald",
    DELAYED: "amber",
    HISTORICAL: "cyan",
    CACHED: "amber",
    SIMULATED: "muted",
    UNAVAILABLE: "red",
  };
  return `<span class="badge ${map[prov] || "muted"}">${esc(prov || "UNKNOWN")}</span>`;
}

function fmtTime(ts) {
  if (!ts) return "—";
  try {
    return new Date(ts).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", hour12: false });
  } catch {
    return new Date(ts).toISOString();
  }
}

export async function loadUpgradeViewData(view, api, state) {
  if (view === "india") {
    const [ov, wlRes] = await Promise.all([
      api("/api/omniverse/india/overview"),
      api("/api/omniverse/india/watchlist").catch(() => ({ watchlist: [] })),
    ]);
    state.indiaOverview = ov;
    state.indiaWatchlist = wlRes?.watchlist || [];
    if (!state.indiaQuoteSymbol) state.indiaQuoteSymbol = "RELIANCE.NS";

    const [quoteRes, chartRes] = await Promise.all([
      api(
        `/api/omniverse/india/quote?symbol=${encodeURIComponent(state.indiaQuoteSymbol)}&mode=${encodeURIComponent(state.dataMode)}`,
      ).catch((err) => ({ quote: err.data?.quote || { symbol: state.indiaQuoteSymbol, provenance: "UNAVAILABLE", error: err.message } })),
      api(
        `/api/omniverse/market-data?symbol=${encodeURIComponent(state.indiaQuoteSymbol)}&timeframe=1d&limit=90&mode=${encodeURIComponent(state.dataMode)}`,
      ).catch(() => null),
    ]);
    state.indiaQuote = quoteRes.quote;
    state.indiaChartData = chartRes;
  } else if (view === "brokers") {
    const [cat, st, tm] = await Promise.all([
      api("/api/omniverse/brokers/catalog"),
      api("/api/omniverse/brokers/status").catch(() => null),
      api("/api/omniverse/trading-mode/status").catch(() => null),
    ]);
    state.brokerCatalog = cat;
    state.brokerStatus = st;
    state.tradingModeStatus = tm;
  } else if (view === "portfolio") {
    const [ov, pfRes, autoRes] = await Promise.all([
      api("/api/omniverse/india/overview").catch(() => state.indiaOverview),
      api("/api/omniverse/india/portfolios").catch(() => null),
      api("/api/omniverse/automation").catch(() => null),
    ]);
    state.indiaOverview = ov;
    state.indiaPortfoliosRes = pfRes;
    state.automationState = autoRes;
    if (!state.indiaOrderSymbol) state.indiaOrderSymbol = "RELIANCE.NS";
    try {
      const q = await api(
        `/api/omniverse/india/quote?symbol=${encodeURIComponent(state.indiaOrderSymbol)}&mode=${encodeURIComponent(state.dataMode)}`,
      );
      state.indiaOrderQuote = q.quote;
    } catch (err) {
      state.indiaOrderQuote = err.data?.quote || { symbol: state.indiaOrderSymbol, provenance: "UNAVAILABLE", error: err.message };
    }
  } else if (view === "research") {
    if (!state.researchSymbol) state.researchSymbol = "RELIANCE.NS";
  } else if (view === "ops") {
    state.opsHealth = await api("/api/v1/ops/health").catch(() => state.opsHealth);
    const [diag, cfg, logs, backups] = await Promise.all([
      api("/api/v1/ops/diagnostics").catch(() => null),
      api("/api/v1/ops/config").catch(() => null),
      api("/api/v1/ops/logs?limit=50").catch(() => null),
      api("/api/v1/ops/backups").catch(() => null),
    ]);
    state.opsDiagnostics = diag;
    state.opsConfig = cfg;
    state.opsLogs = logs;
    state.opsBackups = backups;
  }
}

export function renderIndiaMarketsView(state) {
  const ov = state.indiaOverview;
  if (!ov) return `<section class="panel"><div class="muted">Indian market overview unavailable.</div></section>`;
  const nse = ov.sessions?.NSE || {};
  const bse = ov.sessions?.BSE || {};
  const q = state.indiaQuote;
  const cd = state.indiaChartData;
  const segFilter = state.indiaSegFilter || "ALL";
  const search = (state.indiaSearch || "").trim().toLowerCase();
  const wlSymbols = (state.indiaWatchlist || []).map((w) => w.symbol);
  const list = (ov.instruments || []).filter((i) => {
    const matchSeg = segFilter === "ALL" || i.segment === segFilter;
    const matchSearch =
      !search ||
      i.symbol.toLowerCase().includes(search) ||
      i.displayName.toLowerCase().includes(search) ||
      (i.exchange || "").toLowerCase().includes(search);
    return matchSeg && matchSearch;
  });

  const fxBanner = state.fxState?.available
    ? `FX USD/INR: <strong class="mono">${fmtInr(state.fxState.rate)}</strong> (${esc(state.fxState.provenance)} · ${esc(state.fxState.provider)})`
    : `FX USD/INR: <strong class="amber">UNAVAILABLE</strong> (global USD values show original currency without fabricated conversion)`;

  return `
    <div class="page-head">
      <div>
        <h1>Indian Stock Market Platform (NSE / BSE)</h1>
        <p class="muted">Timezone: <strong>Asia/Kolkata (IST)</strong> · Base Currency: <strong>INR (₹, en-IN)</strong> · ${fxBanner}</p>
      </div>
      <div class="badge-row">
        <span class="badge ${nse.isRegularTradingOpen ? "emerald" : "amber"}">NSE: ${esc(nse.session)}</span>
        <span class="badge ${bse.isRegularTradingOpen ? "emerald" : "amber"}">BSE: ${esc(bse.session)}</span>
        <span class="badge cyan">${esc(nse.dateIst)} ${esc(nse.timeIst)} IST</span>
      </div>
    </div>

    <div class="notice-box ${ov.connectedBrokers > 0 ? "" : "warning"}" style="margin-bottom:12px;">
      ${esc(ov.dataSourceNote)} ${esc(nse.calendarNote || "")}
      ${nse.isHoliday ? `<strong> Today is a holiday: ${esc(nse.holidayName)}.</strong>` : ""}
    </div>

    <section class="panel" style="margin-bottom:12px;">
      <div class="panel-head">
        <h2 class="panel-title">Indian Watchlist (${wlSymbols.length})</h2>
        <span class="muted" style="font-size:11px;">Persisted server-side · Click symbol to load quote &amp; chart</span>
      </div>
      <div class="watchlist-chips">
        ${
          wlSymbols.length
            ? wlSymbols
                .map(
                  (sym) => `<span class="watchlist-chip">
                    <a href="#" data-india-inspect="${esc(sym)}" class="mono">${esc(sym)}</a>
                    <button type="button" title="Remove from watchlist" data-wl-remove="${esc(sym)}">×</button>
                  </span>`,
                )
                .join("")
            : `<span class="muted">No symbols in watchlist yet. Use "+ Watch" in the registry below.</span>`
        }
      </div>
    </section>

    <div class="grid-equal" style="margin-bottom:12px;">
      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">Verified Quote &amp; Chart — ${esc(state.indiaQuoteSymbol || "RELIANCE.NS")}</h2>
          ${provBadge(q?.provenance)}
        </div>
        <form id="india-quote-form" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <select id="india-quote-symbol" class="compact-select">
            ${(ov.instruments || []).map((i) => `<option value="${esc(i.symbol)}" ${i.symbol === (state.indiaQuoteSymbol || "RELIANCE.NS") ? "selected" : ""}>${esc(i.symbol)} (${esc(i.exchange)} · ${esc(i.segment)})</option>`).join("")}
          </select>
          <button type="submit" class="btn btn-primary btn-sm">Refresh Quote &amp; Chart</button>
          <button type="button" class="btn btn-outline btn-sm" id="india-trade-selected-btn">Paper Trade →</button>
        </form>
        ${
          q
            ? `<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;font-size:12px;margin-bottom:10px;">
                <div><span class="muted">Verified Price:</span> <strong class="mono emerald">${q.price > 0 ? fmtInr(q.price) : "UNAVAILABLE"}</strong></div>
                <div><span class="muted">Exchange / Mkt:</span> ${esc(q.exchange || "—")} / ${esc(q.marketStatus || "—")}</div>
                <div><span class="muted">Provider:</span> <span class="mono">${esc(q.provider || "—")}</span></div>
                <div><span class="muted">Age:</span> ${q.dataAgeMs != null ? `${Math.round(q.dataAgeMs / 1000)}s${q.isStale ? " (STALE)" : ""}` : "—"}</div>
                <div style="grid-column:1/-1;" class="muted">${esc(q.disclaimer || q.error || "")}</div>
              </div>`
            : `<div class="muted">Select an NSE/BSE security to inspect provenance and freshness.</div>`
        }
        <div class="chart-box" style="min-height:210px;">
          ${
            cd?.candles?.length
              ? renderCandlestickChart(cd.candles, cd.indicators, { compact: true, showEma: true, showBollinger: false, showLevels: false })
              : `<div class="muted" style="padding:36px;text-align:center;">No historical candle data available in ${esc(state.dataMode.toUpperCase())} mode. Switch to SIM for offline testing.</div>`
          }
        </div>
      </section>

      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Exchange Sessions (IST) &amp; Holidays</h2></div>
        <div class="table-wrap" style="margin-bottom:12px;">
          <table class="data-table">
            <thead><tr><th>Exchange</th><th>Pre-Open</th><th>Regular</th><th>Post-Close</th><th>Status</th></tr></thead>
            <tbody>
              <tr><td>NSE</td><td>${esc(nse.preOpenHours)}</td><td>${esc(nse.regularHours)}</td><td>${esc(nse.postCloseHours)}</td><td>${esc(nse.session)}</td></tr>
              <tr><td>BSE</td><td>${esc(bse.preOpenHours)}</td><td>${esc(bse.regularHours)}</td><td>${esc(bse.postCloseHours)}</td><td>${esc(bse.session)}</td></tr>
            </tbody>
          </table>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Date</th><th>Upcoming NSE/BSE Holiday</th><th>Note</th></tr></thead>
            <tbody>
              ${(ov.upcomingHolidays || []).slice(0, 6).map((h) => `<tr><td class="mono">${esc(h.date)}</td><td>${esc(h.name)}</td><td class="muted">${esc(h.specialSession || "Closed")}</td></tr>`).join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <section class="panel">
      <div class="panel-head">
        <h2 class="panel-title">Supported NSE / BSE Instrument Registry (${list.length} of ${ov.instrumentCounts?.total || 0})</h2>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <input id="india-search-input" type="search" placeholder="Search symbol or company…" value="${esc(state.indiaSearch || "")}" style="min-width:190px;" />
          <select id="india-seg-filter" class="compact-select">
            <option value="ALL" ${segFilter === "ALL" ? "selected" : ""}>All Segments</option>
            <option value="INDEX" ${segFilter === "INDEX" ? "selected" : ""}>Indices (${ov.instrumentCounts?.indices || 0})</option>
            <option value="EQUITY" ${segFilter === "EQUITY" ? "selected" : ""}>Equities (${(ov.instrumentCounts?.nseEquities || 0) + (ov.instrumentCounts?.bseEquities || 0)})</option>
            <option value="ETF" ${segFilter === "ETF" ? "selected" : ""}>ETFs (${ov.instrumentCounts?.etfs || 0})</option>
          </select>
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Symbol</th><th>Name</th><th>Exch</th><th>Seg</th><th>Tick</th><th>Min Qty</th><th>Tradable</th><th>Actions</th></tr></thead>
          <tbody>
            ${
              list.length
                ? list
                    .map(
                      (i) => `<tr>
                        <td class="mono">${esc(i.symbol)}</td>
                        <td>${esc(i.displayName)}</td>
                        <td>${esc(i.exchange)}</td>
                        <td class="muted">${esc(i.segment)}</td>
                        <td class="mono">${fmtInr(i.tickSize)}</td>
                        <td class="mono">${esc(i.minQty)}</td>
                        <td>${i.tradable === false ? '<span class="badge muted">Index</span>' : '<span class="badge emerald">Paper OK</span>'}</td>
                        <td style="display:flex;gap:4px;">
                          <button type="button" class="btn btn-outline btn-sm" data-india-inspect="${esc(i.symbol)}">Quote</button>
                          <button type="button" class="btn btn-outline btn-sm" data-wl-add="${esc(i.symbol)}">${wlSymbols.includes(i.symbol) ? "Saved" : "+ Watch"}</button>
                        </td>
                      </tr>`,
                    )
                    .join("")
                : `<tr><td colspan="8" class="muted">No supported NSE/BSE instruments match "${esc(state.indiaSearch || "")}".</td></tr>`
            }
          </tbody>
        </table>
      </div>
    </section>
  `;
}

export function renderBrokersView(state) {
  const cat = state.brokerCatalog;
  const stMap = new Map((state.brokerStatus?.brokers || []).map((b) => [b.id, b]));
  const vault = state.brokerStatus?.vault || cat?.vault;

  return `
    <div class="page-head">
      <div>
        <h1>Broker Connection Centre (Read-Only Market Data)</h1>
        <p class="muted">Official OAuth/consent login only. Omniverse <strong>never</strong> asks for broker passwords or OTPs and <strong>never</strong> places live orders.</p>
      </div>
      <div class="badge-row">
        <span class="badge emerald">PAPER_TRADING_ONLY=TRUE</span>
        <span class="badge cyan">Connected: ${esc(state.brokerStatus?.connectedCount ?? 0)}</span>
      </div>
    </div>

    <div class="notice-box" style="margin-bottom:14px;">
      <strong>Security Architecture:</strong> ${esc(cat?.securityNotice || "")}
      ${vault ? ` Vault: <code>${esc(vault.encryptedAlgorithm)}</code> — ${esc(vault.note)}` : ""}
    </div>

    ${(() => {
      const tm = state.tradingModeStatus;
      const gates = tm?.live?.gates || [];
      const liveLabel = tm?.live?.liveStatusLabel || "BROKER NOT CONNECTED";
      const opState = tm?.operationalState || "SCHEDULER_PAUSED";
      const paused = Boolean(tm?.newOrdersPaused);
      return `
        <section class="panel" style="margin-bottom:16px;border-color:rgba(201,148,42,0.45);">
          <div class="panel-head" style="flex-wrap:wrap;gap:8px;">
            <div>
              <h2 class="panel-title">Live-Trading Mode Readiness (Upstox Architecture)</h2>
              <p class="muted" style="margin:3px 0 0;font-size:12px;">
                Operational State: <strong class="cyan mono">${esc(opState)}</strong> ·
                Paper Mode: <strong class="emerald">ACTIVE (₹10,00,000.00 Virtual)</strong> ·
                Live Mode: <strong class="amber">${esc(liveLabel)}</strong>
              </p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-outline btn-sm" type="button" id="tm-toggle-orders-btn">
                ${paused ? "Resume New Orders" : "Disable New Orders (Keep Monitoring)"}
              </button>
              <button class="btn btn-danger btn-sm" type="button" id="tm-emergency-stop-btn">Emergency Stop</button>
            </div>
          </div>
          <div class="table-wrap" style="margin-top:10px;">
            <table class="data-table">
              <thead><tr><th>Activation Gate</th><th>Status</th><th>Detail</th></tr></thead>
              <tbody>
                ${
                  gates.length === 0
                    ? `<tr><td colspan="3" class="muted">Sign in to inspect the 8 live-mode activation gates.</td></tr>`
                    : gates
                        .map(
                          (g) => `<tr>
                            <td><strong>${esc(g.label)}</strong></td>
                            <td><span class="badge ${g.passed ? "emerald" : "red"}">${g.passed ? "PASS" : "LOCKED"}</span></td>
                            <td class="muted" style="font-size:11.5px;">${esc(g.detail)}</td>
                          </tr>`,
                        )
                        .join("")
                }
              </tbody>
            </table>
          </div>
          <div style="margin-top:10px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <button class="btn btn-outline btn-sm" type="button" id="tm-attempt-live-btn">Verify Live Activation Gate</button>
            <span class="muted" style="font-size:11px;">Live mode cannot activate automatically. All 8 gates must pass and PAPER_TRADING_ONLY=true keeps real-money routing locked.</span>
          </div>
        </section>`;
    })()}

    <div class="grid-equal" style="grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:14px;">
      ${(cat?.brokers || [])
        .map((m) => {
          const s = stMap.get(m.id);
          const connState = s?.connectionState || "NOT_CONFIGURED";
          const badgeTone =
            connState === "CONNECTED" ? "emerald" : connState === "ERROR" || connState === "TOKEN_EXPIRED" ? "red" : "amber";
          return `<section class="panel">
            <div class="panel-head">
              <div>
                <h2 class="panel-title">${esc(m.name)}</h2>
                <div class="muted" style="font-size:11px;">Exchanges: ${esc(m.supportedExchanges.join(", "))} · <a href="${esc(m.officialDocsUrl)}" target="_blank" rel="noopener noreferrer">Official Docs ↗</a></div>
              </div>
              <span class="badge ${badgeTone}">${esc(connState)}</span>
            </div>
            <div style="font-size:12px;display:flex;flex-direction:column;gap:6px;margin-bottom:12px;">
              <div><span class="muted">Auth Status:</span> <strong>${esc(s?.authStatus || "—")}</strong></div>
              <div><span class="muted">Market Data Permission:</span> <strong>${esc(s?.marketDataPermission || "—")}</strong></div>
              <div><span class="muted">Last Successful Sync:</span> ${fmtTime(s?.lastSuccessfulSync)}</div>
              <div><span class="muted">Required Server Env:</span> <code>${esc(m.requiredEnvVars.join(", "))}</code></div>
              ${s?.missingEnvVars?.length ? `<div class="form-error">Missing: ${esc(s.missingEnvVars.join(", "))}</div>` : ""}
              <div><span class="muted">Pricing:</span> ${esc(m.marketDataPricing)}</div>
              <div><span class="muted">WebSocket:</span> ${esc(m.websocketNotes)}</div>
              <div><span class="muted">Official Sandbox:</span> ${m.sandboxAvailable ? "Yes" : "No"} — ${esc(m.sandboxNotes)}</div>
              <div><span class="muted">Token Expiry:</span> ${esc(m.tokenExpiryPolicy)}</div>
              <div><span class="muted">Regulatory Note:</span> ${esc(m.regulatoryNotes)}</div>
              ${s?.lastError ? `<div class="form-error">Last error: ${esc(s.lastError)}</div>` : ""}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" data-broker-connect="${esc(m.id)}">Connect Broker (OAuth)</button>
              <button type="button" class="btn btn-outline btn-sm" data-broker-disconnect="${esc(m.id)}">Disconnect</button>
              <button type="button" class="btn btn-outline btn-sm" data-broker-revoke="${esc(m.id)}">Revoke Token</button>
            </div>
            ${
              s?.diagnostics?.length
                ? `<div style="margin-top:10px;border-top:1px solid var(--border);padding-top:8px;font-size:11px;">
                    <strong class="muted">Provider Diagnostics</strong>
                    ${s.diagnostics.slice(0, 4).map((d) => `<div class="mono muted" style="margin-top:3px;">[${esc(d.level)}] ${esc(d.code)}: ${esc(d.message)}</div>`).join("")}
                  </div>`
                : ""
            }
          </section>`;
        })
        .join("")}
    </div>
  `;
}

export function renderPortfolioView(state) {
  const portfolios = state.indiaPortfoliosRes?.portfolios || [];
  const activeId = state.activeIndiaPortfolioId || portfolios[0]?.portfolioId || "india-paper";
  const p = portfolios.find((x) => x.portfolioId === activeId) || portfolios[0];
  const ov = state.indiaOverview;
  const q = state.indiaOrderQuote;
  const auto = state.automationState;
  const tradableIndian = (ov?.instruments || []).filter((i) => i.tradable !== false);
  const globalUsdEq = state.portfolio?.equityUsd;

  return `
    <div class="page-head">
      <div>
        <h1>Indian-Market Paper Portfolio (INR ₹ · VIRTUAL MONEY)</h1>
        <p class="muted">Starting capital is <strong>virtual</strong>, not deposited money. Server-verified quotes · Tick &amp; quantity validation · Indian statutory charges · Mandatory OMNI GUARD checks.</p>
      </div>
      <div class="badge-row">
        <span class="badge emerald">VIRTUAL · PAPER_ONLY</span>
        <span class="badge ${p?.reconciliation?.reconciled ? "emerald" : "red"}">${p?.reconciliation?.reconciled ? "RECONCILED (₹0.00 DIFF)" : "CHECK RECON"}</span>
        <button type="button" class="btn btn-outline btn-sm" data-goto="paper">Global Paper →</button>
      </div>
    </div>

    <div class="notice-box" style="margin-bottom:12px;">
      <strong>Primary INR Account:</strong> ${esc(p?.name || "India Equity Paper Portfolio")} (${fmtInr(p?.initialCashInr ?? 1000000)} virtual starting balance).
      ${globalUsdEq !== undefined ? ` Global USD sandbox account equivalent: <strong>${esc(formatUsdWithInr(globalUsdEq, state.fxState))}</strong>.` : ""}
    </div>

    <div class="kpi-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:10px;margin-bottom:14px;">
      <div class="panel"><div class="muted" style="font-size:11px;">VIRTUAL EQUITY (INR)</div><div class="mono" style="font-size:18px;font-weight:700;">${fmtInr(p?.equityInr)}</div></div>
      <div class="panel"><div class="muted" style="font-size:11px;">AVAILABLE CASH</div><div class="mono emerald" style="font-size:18px;font-weight:700;">${fmtInr(p?.availableCashInr)}</div></div>
      <div class="panel"><div class="muted" style="font-size:11px;">RESERVED CASH</div><div class="mono amber" style="font-size:18px;font-weight:700;">${fmtInr(p?.reservedCashInr)}</div></div>
      <div class="panel"><div class="muted" style="font-size:11px;">REALIZED P&amp;L</div><div class="mono" style="font-size:18px;font-weight:700;">${fmtInr(p?.realizedPnlInr)}</div></div>
      <div class="panel"><div class="muted" style="font-size:11px;">UNREALIZED P&amp;L</div><div class="mono" style="font-size:18px;font-weight:700;">${fmtInr(p?.unrealizedPnlInr)}</div></div>
      <div class="panel"><div class="muted" style="font-size:11px;">CHARGES + SLIPPAGE</div><div class="mono muted" style="font-size:16px;font-weight:600;">${fmtInr((p?.cumulativeChargesInr || 0) + (p?.cumulativeSlippageInr || 0))}</div></div>
    </div>

    <div class="grid-equal" style="margin-bottom:14px;">
      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">INR Paper Order Ticket</h2>
          ${provBadge(q?.provenance)}
        </div>
        <div style="font-size:12px;margin-bottom:10px;" class="muted">
          Verified quote: <strong class="mono emerald">${q?.price > 0 ? fmtInr(q.price) : "UNAVAILABLE"}</strong> · Provider: ${esc(q?.provider || "—")} · Age: ${q?.dataAgeMs != null ? `${Math.round(q.dataAgeMs / 1000)}s` : "—"}
        </div>
        <form id="india-order-form" class="stack-form">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <label class="field"><span>Portfolio</span>
              <select name="portfolioId" id="india-portfolio-select">
                ${portfolios.map((pf) => `<option value="${esc(pf.portfolioId)}" ${pf.portfolioId === activeId ? "selected" : ""}>${esc(pf.name)}</option>`).join("")}
              </select>
            </label>
            <label class="field"><span>Symbol (NSE/BSE)</span>
              <select name="symbol" id="india-order-symbol">
                ${tradableIndian.map((i) => `<option value="${esc(i.symbol)}" ${i.symbol === (state.indiaOrderSymbol || "RELIANCE.NS") ? "selected" : ""}>${esc(i.symbol)} (${esc(i.exchange)} · tick ${fmtInr(i.tickSize)})</option>`).join("")}
              </select>
            </label>
            <label class="field"><span>Side</span><select name="side"><option value="BUY">BUY</option><option value="SELL">SELL</option></select></label>
            <label class="field"><span>Type</span><select name="type" id="india-order-type"><option value="MARKET">MARKET</option><option value="LIMIT">LIMIT</option></select></label>
            <label class="field"><span>Quantity (Shares)</span><input name="quantity" type="number" min="1" step="1" value="2" required /></label>
            <label class="field"><span>Product</span><select name="productType"><option value="CNC">CNC (Delivery)</option><option value="MIS">MIS (Intraday)</option></select></label>
            <label class="field"><span>Limit Price (₹, optional)</span><input name="limitPrice" type="number" step="0.01" placeholder="Aligned to tickSize" /></label>
            <label class="field"><span>Data Mode</span>
              <select name="dataMode">
                <option value="auto" ${state.dataMode === "auto" ? "selected" : ""}>Auto (Broker LIVE / Delayed)</option>
                <option value="simulated" ${state.dataMode === "simulated" ? "selected" : ""}>Simulated (Explicit Testing)</option>
              </select>
            </label>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <button type="submit" class="btn btn-primary btn-sm">Submit Paper Order (OMNI GUARD)</button>
            <button type="button" class="btn btn-outline btn-sm" id="india-preview-charges-btn">Preview Indian Charges</button>
          </div>
          <div id="india-charge-preview" class="muted" style="font-size:11px;"></div>
        </form>
        <form id="india-reset-form" style="display:flex;gap:8px;align-items:center;margin-top:10px;border-top:1px solid var(--border);padding-top:10px;">
          <label class="muted" style="font-size:11px;">Virtual Start (₹):</label>
          <input id="india-reset-amount" type="number" min="10000" max="100000000" step="1000" value="${esc(p?.initialCashInr ?? 1000000)}" style="width:140px;" />
          <button type="submit" class="btn btn-outline btn-sm">Reset Virtual Balance</button>
        </form>
      </section>

      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Paper-Only Strategy Automation &amp; Recon</h2></div>
        <div class="muted" style="font-size:12px;margin-bottom:8px;">Global Status: <strong>${auto?.globalEnabled ? "ENABLED (PAPER ONLY)" : "DISABLED"}</strong> · Rules: ${auto?.rules?.length || 0}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
          <button type="button" class="btn btn-primary btn-sm" id="auto-toggle-btn">${auto?.globalEnabled ? "Disable Automation" : "Enable Paper Automation"}</button>
          <button type="button" class="btn btn-outline btn-sm" id="auto-estop-btn">Emergency Stop All</button>
        </div>
        ${
          p?.reconciliation
            ? `<div style="border-top:1px solid var(--border);padding-top:10px;font-size:12px;display:grid;grid-template-columns:1fr 1fr;gap:6px;">
                <div><span class="muted">Starting Virtual:</span> ${fmtInr(p.reconciliation.initialCashInr)}</div>
                <div><span class="muted">Buy Charges:</span> ${fmtInr(p.reconciliation.cumulativeBuyChargesInr)}</div>
                <div><span class="muted">Expected Equity:</span> ${fmtInr(p.reconciliation.expectedEquityInr)}</div>
                <div><span class="muted">Actual Equity:</span> ${fmtInr(p.reconciliation.actualEquityInr)}</div>
                <div style="grid-column:1/-1;"><span class="muted">Discrepancy:</span> <strong class="${p.reconciliation.reconciled ? "emerald" : "crimson"}">${fmtInr(p.reconciliation.discrepancyInr)} (${p.reconciliation.reconciled ? "RECONCILED" : "MISMATCH"})</strong></div>
              </div>`
            : ""
        }
        <div class="muted" style="font-size:11px;margin-top:8px;">${esc(auto?.disclaimer || "All automated signals require OMNI GUARD approval. Never guarantees future profits.")}</div>
      </section>
    </div>

    <div class="grid-equal" style="margin-bottom:12px;">
      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Holdings (${p?.positions?.length || 0})</h2></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Symbol</th><th>Qty</th><th>Avg Entry</th><th>Last</th><th>Market Value</th><th>Unrealized P&amp;L</th><th>Prov</th></tr></thead>
            <tbody>
              ${(p?.positions || []).length ? p.positions.map((pos) => `<tr><td class="mono">${esc(pos.symbol)}</td><td class="mono">${esc(pos.quantity)}</td><td class="mono">${fmtInr(pos.avgEntryPrice)}</td><td class="mono">${fmtInr(pos.lastPrice)}</td><td class="mono">${fmtInr(pos.marketValueInr)}</td><td class="mono">${fmtInr(pos.unrealizedPnlInr)} (${esc(pos.unrealizedPnlPct)}%)</td><td>${provBadge(pos.priceProvenance)}</td></tr>`).join("") : `<tr><td colspan="7" class="muted">No open Indian equity holdings.</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Orders (${p?.orders?.length || 0})</h2></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Side</th><th>Symbol</th><th>Type</th><th>Filled/Qty</th><th>Status</th><th>Charges</th><th>Action</th></tr></thead>
            <tbody>
              ${(p?.orders || []).length ? p.orders.slice(0, 20).map((o) => `<tr><td>${esc(o.side)}</td><td class="mono">${esc(o.symbol)}</td><td>${esc(o.type)}</td><td class="mono">${esc(o.filledQuantity)}/${esc(o.quantity)}</td><td>${esc(o.status)}</td><td class="mono">${fmtInr(o.chargesInr)}</td><td>${o.status === "OPEN" || o.status === "PARTIALLY_FILLED" ? `<button type="button" class="btn btn-outline btn-sm" data-india-cancel="${esc(o.id)}" data-india-pf="${esc(p.portfolioId)}">Cancel</button>` : "—"}</td></tr>`).join("") : `<tr><td colspan="7" class="muted">No INR paper orders submitted yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <section class="panel">
      <div class="panel-head"><h2 class="panel-title">Executed Trade History (${p?.trades?.length || 0})</h2></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Time (IST)</th><th>Side</th><th>Symbol</th><th>Qty</th><th>Fill Price</th><th>Charges</th><th>Realized P&amp;L</th><th>Provenance</th></tr></thead>
          <tbody>
            ${(p?.trades || []).length ? p.trades.slice(0, 25).map((t) => `<tr><td class="muted">${fmtTime(t.executedAt)}</td><td>${esc(t.side)}</td><td class="mono">${esc(t.symbol)}</td><td class="mono">${esc(t.quantity)}</td><td class="mono">${fmtInr(t.price)}</td><td class="mono">${fmtInr(t.chargesInr)}</td><td class="mono">${fmtInr(t.realizedPnlInr)}</td><td>${provBadge(t.priceProvenance)}</td></tr>`).join("") : `<tr><td colspan="8" class="muted">No executed INR paper trades yet.</td></tr>`}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

export function renderResearchView(state) {
  const sym = state.researchSymbol || "RELIANCE.NS";
  const comp = state.researchCompare;
  const wf = state.researchWalkForward;
  const rob = state.researchRobustness;
  const pipe = state.researchPipeline;

  return `
    <div class="page-head">
      <div>
        <h1>Quantitative Research &amp; Validation Lab (Stage F)</h1>
        <p class="muted">Chronological TRAIN / VALIDATION / TEST splits · Walk-Forward · Cost &amp; Parameter Robustness · <code>NO_AUTO_SELECTION</code> enforced.</p>
      </div>
      <span class="badge cyan">READ-ONLY SIMULATION</span>
    </div>

    <section class="panel" style="margin-bottom:14px;">
      <div class="panel-head"><h2 class="panel-title">Run Research Suite</h2></div>
      <form id="research-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;">
        <label class="field"><span>Symbol</span><input id="research-symbol" type="text" value="${esc(sym)}" class="mono" /></label>
        <label class="field"><span>Timeframe</span>
          <select id="research-tf"><option value="1h">1h</option><option value="4h">4h</option><option value="1d" selected>1d</option></select>
        </label>
        <label class="field"><span>Strategy</span>
          <select id="research-strategy">
            ${(state.strategies || []).map((s) => `<option value="${esc(s.id)}">${esc(s.id)}</option>`).join("") || `<option value="EMA_CROSSOVER">EMA_CROSSOVER</option>`}
          </select>
        </label>
        <label class="field"><span>Mode</span>
          <select id="research-mode"><option value="simulated">SIMULATED</option><option value="auto">AUTO</option></select>
        </label>
        <button type="button" class="btn btn-primary btn-sm" id="btn-res-compare">Compare All Strategies</button>
        <button type="button" class="btn btn-outline btn-sm" id="btn-res-wf">Walk-Forward</button>
        <button type="button" class="btn btn-outline btn-sm" id="btn-res-rob">Robustness Sweep</button>
        <button type="button" class="btn btn-outline btn-sm" id="btn-res-pipe">E1→E8 Pipeline</button>
      </form>
    </section>

    ${
      comp
        ? `<section class="panel" style="margin-bottom:14px;">
            <div class="panel-head"><h2 class="panel-title">Strategy Comparison — ${esc(comp.symbol)} (${esc(comp.provenance)})</h2><span class="badge muted">${esc(comp.selectionPolicy)}</span></div>
            <div class="table-wrap"><table class="data-table">
              <thead><tr><th>Strategy</th><th>Status</th><th>Full Ret%</th><th>Sharpe</th><th>Max DD%</th><th>Win%</th><th>Trades</th><th>Overfit Flags</th></tr></thead>
              <tbody>${(comp.strategies || []).map((s) => `<tr><td class="mono">${esc(s.strategyId)}</td><td>${esc(s.validationStatus)}</td><td class="mono">${esc(s.fullPeriodMetrics.totalReturnPct)}%</td><td class="mono">${esc(s.fullPeriodMetrics.sharpeRatio ?? "—")}</td><td class="mono">${esc(s.fullPeriodMetrics.maxDrawdownPct)}%</td><td class="mono">${esc(s.fullPeriodMetrics.winRatePct)}%</td><td class="mono">${esc(s.fullPeriodMetrics.tradeCount)}</td><td class="muted">${esc((s.robustness?.overfitFlags || []).join(", ") || "None")}</td></tr>`).join("")}</tbody>
            </table></div>
          </section>`
        : ""
    }

    ${
      wf
        ? `<section class="panel" style="margin-bottom:14px;">
            <div class="panel-head"><h2 class="panel-title">Walk-Forward Report — ${esc(wf.strategyId)} (${esc(wf.status)})</h2></div>
            <div class="muted" style="font-size:12px;margin-bottom:8px;">Aggregate OOS Return: <strong>${esc(wf.aggregateTestReturnPct ?? "—")}%</strong> · Positive Fold Rate: <strong>${esc(wf.positiveFoldRatePct ?? "—")}%</strong></div>
            <div class="table-wrap"><table class="data-table">
              <thead><tr><th>Fold</th><th>Train Bars</th><th>Test Bars</th><th>Train Ret%</th><th>Test Ret%</th><th>Test DD%</th><th>Trades</th></tr></thead>
              <tbody>${(wf.folds || []).map((f) => `<tr><td>#${esc(f.foldIndex)}</td><td>${esc(f.trainRange.bars)}</td><td>${esc(f.testRange.bars)}</td><td class="mono">${esc(f.trainReturnPct)}%</td><td class="mono">${esc(f.testReturnPct)}%</td><td class="mono">${esc(f.testMaxDrawdownPct)}%</td><td>${esc(f.testTradeCount)}</td></tr>`).join("")}</tbody>
            </table></div>
          </section>`
        : ""
    }

    ${
      rob
        ? `<section class="panel" style="margin-bottom:14px;">
            <div class="panel-head"><h2 class="panel-title">Robustness Diagnostics — ${esc(rob.strategyId)}</h2><span class="badge amber">${esc(rob.validationStatus)}</span></div>
            <div class="muted" style="font-size:12px;margin-bottom:8px;">Flags: <strong>${esc((rob.overfitFlags || []).join(", ") || "None")}</strong> · Param Spread: ${esc(rob.paramReturnSpreadPct)}% · Sign Flip: ${rob.paramSignFlips ? "YES" : "NO"}</div>
            <div class="table-wrap"><table class="data-table">
              <thead><tr><th>Cost Mult</th><th>Fee bps</th><th>Slip bps</th><th>Return%</th><th>Net PnL</th><th>Trades</th></tr></thead>
              <tbody>${(rob.costSensitivity || []).map((c) => `<tr><td>${esc(c.multiplier)}x</td><td>${esc(c.feeBps)}</td><td>${esc(c.slippageBps)}</td><td class="mono">${esc(c.totalReturnPct)}%</td><td class="mono">${esc(c.netPnl)}</td><td>${esc(c.tradeCount)}</td></tr>`).join("")}</tbody>
            </table></div>
          </section>`
        : ""
    }

    ${
      pipe
        ? `<section class="panel"><div class="panel-head"><h2 class="panel-title">Traceable Pipeline (${esc(pipe.traceId)})</h2></div><pre class="mono" style="font-size:11px;overflow:auto;max-height:240px;">${esc(JSON.stringify(pipe.stages || pipe, null, 2))}</pre></section>`
        : ""
    }
  `;
}

export function renderOpsView(state) {
  const h = state.opsHealth;
  const d = state.opsDiagnostics;
  const cfg = state.opsConfig?.config;
  const logs = state.opsLogs?.logs || [];
  const backups = state.opsBackups?.backups || [];

  return `
    <div class="page-head">
      <div>
        <h1>Operations, Health &amp; Diagnostics (Stage H)</h1>
        <p class="muted">Unified health, latency telemetry, redacted structured logs, and SHA-256 atomic state backups.</p>
      </div>
      <span class="badge ${h?.status === "HEALTHY" ? "emerald" : h?.status === "DEGRADED" ? "amber" : "red"}">${esc(h?.status || "UNKNOWN")}</span>
    </div>

    <div class="grid-equal" style="margin-bottom:14px;">
      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Operational Health Snapshot</h2></div>
        <div style="font-size:12px;display:grid;grid-template-columns:1fr 1fr;gap:6px;">
          <div><span class="muted">Paper Lock:</span> <strong>${h?.paperTradingOnly ? "ENFORCED" : "—"}</strong></div>
          <div><span class="muted">Admin Auth:</span> <strong>${h?.authEnabled ? "ENABLED" : "DISABLED"}</strong></div>
          <div><span class="muted">Engines:</span> ${esc(h?.engineCount ?? "—")} (deg: ${esc(h?.enginesDegraded ?? 0)}, off: ${esc(h?.enginesOffline ?? 0)})</div>
          <div><span class="muted">Audit Chain:</span> <strong>${h?.auditChainValid ? "INTACT" : "CHECK"}</strong></div>
          <div><span class="muted">Database:</span> <strong>${esc(h?.databaseStatus || "—")}</strong></div>
          <div><span class="muted">Persistence:</span> <strong>${esc(h?.persistenceStatus || "—")}</strong></div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">State Backups</h2>
          <button type="button" class="btn btn-primary btn-sm" id="ops-create-backup-btn">Create Backup</button>
        </div>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Backup ID</th><th>Size</th><th>Action</th></tr></thead>
          <tbody>${backups.length ? backups.slice(0, 8).map((b) => `<tr><td class="mono">${esc(b.backupId)}</td><td>${esc(b.sizeBytes)} B</td><td><button type="button" class="btn btn-outline btn-sm" data-ops-validate="${esc(b.backupId)}">Validate</button></td></tr>`).join("") : `<tr><td colspan="3" class="muted">No backups created yet.</td></tr>`}</tbody>
        </table></div>
      </section>
    </div>

    ${
      d
        ? `<div class="grid-equal">
            <section class="panel">
              <div class="panel-head"><h2 class="panel-title">Runtime Config Summary (No Secrets)</h2></div>
              <pre class="mono" style="font-size:11px;overflow:auto;max-height:220px;">${esc(JSON.stringify(cfg, null, 2))}</pre>
            </section>
            <section class="panel">
              <div class="panel-head"><h2 class="panel-title">Redacted Structured Logs (${logs.length})</h2></div>
              <div style="max-height:220px;overflow:auto;font-size:11px;" class="mono">
                ${logs.map((l) => `<div style="padding:3px 0;border-bottom:1px solid var(--border);">[${esc(l.level)}] [${esc(l.category)}] ${esc(l.event)}: ${esc(l.message)}</div>`).join("") || `<div class="muted">No logs recorded yet.</div>`}
              </div>
            </section>
          </div>`
        : ""
    }
  `;
}

export function bindUpgradeViewEvents({ api, state, navigate, renderCurrentView, toast }) {
  // Indian Markets search, filter, watchlist & quote
  document.getElementById("india-search-input")?.addEventListener("input", (e) => {
    state.indiaSearch = e.target.value;
    renderCurrentView();
    const el = document.getElementById("india-search-input");
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  });
  document.getElementById("india-seg-filter")?.addEventListener("change", (e) => {
    state.indiaSegFilter = e.target.value;
    renderCurrentView();
  });
  document.getElementById("india-quote-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    state.indiaQuoteSymbol = document.getElementById("india-quote-symbol").value;
    await navigate("india");
  });
  document.getElementById("india-trade-selected-btn")?.addEventListener("click", async () => {
    state.indiaOrderSymbol = state.indiaQuoteSymbol || "RELIANCE.NS";
    await navigate("portfolio");
  });
  document.querySelectorAll("[data-india-inspect]").forEach((el) =>
    el.addEventListener("click", async (e) => {
      e.preventDefault();
      state.indiaQuoteSymbol = el.dataset.indiaInspect;
      await navigate("india");
    }),
  );
  document.querySelectorAll("[data-wl-add]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      try {
        await api("/api/omniverse/india/watchlist", { method: "POST", body: JSON.stringify({ symbol: btn.dataset.wlAdd }) });
        toast(`Added ${btn.dataset.wlAdd} to Indian Watchlist.`, "success");
        await navigate("india");
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );
  document.querySelectorAll("[data-wl-remove]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      try {
        await api(`/api/omniverse/india/watchlist/${encodeURIComponent(btn.dataset.wlRemove)}`, { method: "DELETE" });
        toast(`Removed ${btn.dataset.wlRemove} from watchlist.`, "success");
        await navigate("india");
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );

  // Brokers
  document.querySelectorAll("[data-broker-connect]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      const id = btn.dataset.brokerConnect;
      try {
        const res = await api(`/api/omniverse/brokers/${encodeURIComponent(id)}/connect`, { method: "POST" });
        toast(`Official OAuth URL generated for ${id}.`, "success");
        if (res.authorizationUrl) window.open(res.authorizationUrl, "_blank", "noopener,noreferrer");
        await navigate("brokers");
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );
  document.querySelectorAll("[data-broker-disconnect]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      try {
        const res = await api(`/api/omniverse/brokers/${encodeURIComponent(btn.dataset.brokerDisconnect)}/disconnect`, { method: "POST" });
        toast(res.message || "Disconnected.", "success");
        await navigate("brokers");
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );
  document.querySelectorAll("[data-broker-revoke]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      try {
        const res = await api(`/api/omniverse/brokers/${encodeURIComponent(btn.dataset.brokerRevoke)}/revoke`, { method: "POST" });
        toast(res.message || "Revoked.", "success");
        await navigate("brokers");
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );

  // Live-Mode Gate & Monitoring-Only Controls
  document.getElementById("tm-toggle-orders-btn")?.addEventListener("click", async () => {
    const currentlyPaused = Boolean(state.tradingModeStatus?.newOrdersPaused);
    try {
      await api("/api/omniverse/trading-mode/new-orders-toggle", {
        method: "POST",
        body: JSON.stringify({ paused: !currentlyPaused }),
      });
      toast(!currentlyPaused ? "New orders paused; position monitoring remains active." : "New paper orders resumed.", "info");
      await navigate("brokers");
    } catch (err) {
      toast(err.message, "error");
    }
  });
  document.getElementById("tm-emergency-stop-btn")?.addEventListener("click", async () => {
    if (!window.confirm("Engage Global Emergency Stop? All new orders will stop, scheduler will pause, and position monitoring remains active.")) return;
    try {
      const res = await api("/api/omniverse/trading-mode/emergency-stop", {
        method: "POST",
        body: JSON.stringify({ reason: "Owner triggered emergency stop from Brokers console" }),
      });
      toast(res.message || "Emergency stop engaged.", "info");
      await navigate("brokers");
    } catch (err) {
      toast(err.message, "error");
    }
  });
  document.getElementById("tm-attempt-live-btn")?.addEventListener("click", async () => {
    try {
      await api("/api/omniverse/trading-mode/activate-live", {
        method: "POST",
        body: JSON.stringify({ ownerConfirmed: false }),
      });
      toast("Live activation check completed.", "info");
    } catch (err) {
      toast(err.message, "error");
    }
    await navigate("brokers");
  });

  // INR Portfolio
  document.getElementById("india-order-symbol")?.addEventListener("change", async (e) => {
    state.indiaOrderSymbol = e.target.value;
    await navigate("portfolio");
  });
  document.getElementById("india-portfolio-select")?.addEventListener("change", (e) => {
    state.activeIndiaPortfolioId = e.target.value;
    renderCurrentView();
  });
  document.getElementById("india-preview-charges-btn")?.addEventListener("click", async () => {
    const form = document.getElementById("india-order-form");
    const fd = new FormData(form);
    const px = Number(fd.get("limitPrice")) || Number(state.indiaOrderQuote?.price) || 0;
    const out = document.getElementById("india-charge-preview");
    if (!px) {
      if (out) out.textContent = "Fetch a verified quote or enter a limit price first.";
      return;
    }
    try {
      const exch = String(fd.get("symbol")).endsWith(".BO") ? "BSE" : "NSE";
      const res = await api(
        `/api/omniverse/india/charges?exchange=${exch}&side=${fd.get("side")}&quantity=${fd.get("quantity")}&price=${px}&productType=${fd.get("productType")}`,
      );
      const e = res.estimate;
      if (out) out.textContent = `Est. Charges (${e.productType}): ${fmtInr(e.totalChargesInr)} (${e.effectiveBps} bps) — STT ${fmtInr(e.sttInr)}, Stamp ${fmtInr(e.stampDutyInr)}, Txn ${fmtInr(e.exchangeTxnInr)}, GST ${fmtInr(e.gstInr)}`;
    } catch (err) {
      if (out) out.textContent = err.message;
    }
  });
  document.getElementById("india-order-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const dataMode = String(fd.get("dataMode") || "auto");
    try {
      const res = await api("/api/omniverse/india/orders", {
        method: "POST",
        body: JSON.stringify({
          portfolioId: fd.get("portfolioId"),
          symbol: fd.get("symbol"),
          side: fd.get("side"),
          type: fd.get("type"),
          quantity: Number(fd.get("quantity")),
          productType: fd.get("productType"),
          limitPrice: fd.get("limitPrice") ? Number(fd.get("limitPrice")) : undefined,
          dataMode,
          allowSimulatedForTesting: dataMode === "simulated",
        }),
      });
      toast(`INR Paper Order ${res.order?.status}: ${res.order?.id}`, "success");
      await navigate("portfolio");
    } catch (err) {
      toast(err.message, "error");
    }
  });
  document.querySelectorAll("[data-india-cancel]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      try {
        await api(`/api/omniverse/india/orders/${encodeURIComponent(btn.dataset.indiaCancel)}/cancel`, {
          method: "POST",
          body: JSON.stringify({ portfolioId: btn.dataset.indiaPf || "india-paper" }),
        });
        toast("INR paper order cancelled.", "success");
        await navigate("portfolio");
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );
  document.getElementById("india-reset-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const amount = Number(document.getElementById("india-reset-amount")?.value) || 1000000;
    try {
      await api(`/api/omniverse/india/portfolios/${encodeURIComponent(state.activeIndiaPortfolioId || "india-paper")}/reset`, {
        method: "POST",
        body: JSON.stringify({ startingCashInr: amount }),
      });
      toast(`INR virtual portfolio reset to ${fmtInr(amount)}.`, "success");
      await navigate("portfolio");
    } catch (err) {
      toast(err.message, "error");
    }
  });
  document.getElementById("auto-toggle-btn")?.addEventListener("click", async () => {
    try {
      await api("/api/omniverse/automation/toggle", {
        method: "POST",
        body: JSON.stringify({ enabled: !state.automationState?.globalEnabled }),
      });
      await navigate("portfolio");
    } catch (err) {
      toast(err.message, "error");
    }
  });
  document.getElementById("auto-estop-btn")?.addEventListener("click", async () => {
    try {
      await api("/api/omniverse/automation/emergency-stop", { method: "POST" });
      toast("Emergency stop engaged — all paper automation halted.", "success");
      await navigate("portfolio");
    } catch (err) {
      toast(err.message, "error");
    }
  });

  // Quantitative Research (Stage F)
  const getResPayload = () => ({
    symbol: document.getElementById("research-symbol")?.value?.trim() || "RELIANCE.NS",
    timeframe: document.getElementById("research-tf")?.value || "1d",
    strategyId: document.getElementById("research-strategy")?.value || "EMA_CROSSOVER",
    mode: document.getElementById("research-mode")?.value || "simulated",
    limit: 220,
  });
  document.getElementById("btn-res-compare")?.addEventListener("click", async () => {
    try {
      const p = getResPayload();
      state.researchSymbol = p.symbol;
      const res = await api("/api/omniverse/research/compare", { method: "POST", body: JSON.stringify(p) });
      state.researchCompare = res.report;
      renderCurrentView();
    } catch (err) {
      toast(err.message, "error");
    }
  });
  document.getElementById("btn-res-wf")?.addEventListener("click", async () => {
    try {
      const p = getResPayload();
      const res = await api("/api/omniverse/research/walk-forward", { method: "POST", body: JSON.stringify(p) });
      state.researchWalkForward = res.report;
      renderCurrentView();
    } catch (err) {
      toast(err.message, "error");
    }
  });
  document.getElementById("btn-res-rob")?.addEventListener("click", async () => {
    try {
      const p = getResPayload();
      const res = await api("/api/omniverse/research/robustness", { method: "POST", body: JSON.stringify(p) });
      state.researchRobustness = res.report;
      renderCurrentView();
    } catch (err) {
      toast(err.message, "error");
    }
  });
  document.getElementById("btn-res-pipe")?.addEventListener("click", async () => {
    try {
      const p = getResPayload();
      const res = await api("/api/omniverse/research/pipeline", { method: "POST", body: JSON.stringify(p) });
      state.researchPipeline = res;
      renderCurrentView();
    } catch (err) {
      toast(err.message, "error");
    }
  });

  // Operations & Diagnostics (Stage H)
  document.getElementById("ops-create-backup-btn")?.addEventListener("click", async () => {
    try {
      const res = await api("/api/v1/ops/backups", { method: "POST", body: JSON.stringify({ label: "ui-manual-backup" }) });
      toast(`Backup created: ${res.metadata?.backupId}`, "success");
      await navigate("ops");
    } catch (err) {
      toast(err.message, "error");
    }
  });
  document.querySelectorAll("[data-ops-validate]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      try {
        await api(`/api/v1/ops/backups/${encodeURIComponent(btn.dataset.opsValidate)}/validate`, { method: "POST" });
        toast(`Backup ${btn.dataset.opsValidate} verified (SHA-256 intact).`, "success");
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );
}
