/**
 * OMNIVERSE TRADING — Global Market Overview, Forex Terminal, Commodities Terminal & Zero-Cost API Provider Monitor
 *
 * Preserves OMNIVERSE cyber-industrial dark emerald command-centre aesthetic.
 * Renders real OHLCV SVG charts from actual fetched provider candles, explicit LIVE/DELAYED/HISTORICAL/CACHED/SIMULATED
 * badges, verified FX conversion (never invents rates), and zero-cost API quota & circuit-breaker telemetry.
 */

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtNum(n, digits = 2) {
  const num = Number(n);
  if (!Number.isFinite(num)) return "—";
  return num.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function fmtCompactUsd(n) {
  const num = Number(n);
  if (!Number.isFinite(num) || num <= 0) return "—";
  if (num >= 1e12) return `$${(num / 1e12).toFixed(2)}T`;
  if (num >= 1e9) return `$${(num / 1e9).toFixed(2)}B`;
  if (num >= 1e6) return `$${(num / 1e6).toFixed(2)}M`;
  return `$${num.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

function fmtAge(ts) {
  if (!ts || !Number.isFinite(Number(ts))) return "—";
  const sec = Math.max(0, Math.round((Date.now() - Number(ts)) / 1000));
  if (sec < 60) return `${sec}s ago`;
  if (sec < 3600) return `${Math.round(sec / 60)}m ago`;
  if (sec < 86400) return `${(sec / 3600).toFixed(1)}h ago`;
  return `${Math.round(sec / 86400)}d ago`;
}

function badgeClass(cls) {
  switch (String(cls || "").toUpperCase()) {
    case "LIVE":
    case "HEALTHY":
    case "CLOSED":
      return "emerald";
    case "DELAYED":
    case "HISTORICAL":
    case "CACHED":
    case "HALF_OPEN":
      return "amber";
    case "SIMULATED":
      return "cyan";
    default:
      return "crimson";
  }
}

function renderRealCandlestickSvg(candles, currency = "") {
  if (!Array.isArray(candles) || candles.length < 2) {
    return `<div class="empty-state" style="padding:28px;text-align:center;">No validated historical candles available from configured free providers. Switch mode to <strong>SIM</strong> or configure <code>ALPHAVANTAGE_API_KEY</code>.</div>`;
  }
  const bars = candles.slice(-70);
  const w = 780;
  const h = 230;
  const padL = 12;
  const padR = 64;
  const padT = 14;
  const padB = 24;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  let minP = Infinity;
  let maxP = -Infinity;
  for (const b of bars) {
    if (b.low < minP) minP = b.low;
    if (b.high > maxP) maxP = b.high;
  }
  if (!Number.isFinite(minP) || !Number.isFinite(maxP) || maxP <= minP) {
    maxP = minP + 1;
  }
  const yOf = (p) => padT + plotH - ((p - minP) / (maxP - minP)) * plotH;
  const step = plotW / bars.length;
  const bodyW = Math.max(2.5, Math.min(9, step * 0.64));

  const gridLines = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const val = minP + (maxP - minP) * (1 - f);
      const y = (padT + plotH * f).toFixed(1);
      const digits = val < 10 ? 4 : 2;
      return `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="rgba(148,163,184,0.12)" stroke-dasharray="3,3" />
              <text x="${w - padR + 5}" y="${Number(y) + 3.5}" fill="#8fa3b0" font-size="9.5" font-family="JetBrains Mono, monospace">${esc(val.toFixed(digits))}</text>`;
    })
    .join("");

  // Causal SMA-10 overlay line computed directly from actual closes
  const smaPts = [];
  for (let i = 0; i < bars.length; i += 1) {
    if (i < 9) continue;
    let sum = 0;
    for (let j = i - 9; j <= i; j += 1) sum += bars[j].close;
    const x = (padL + i * step + step / 2).toFixed(1);
    const y = yOf(sum / 10).toFixed(1);
    smaPts.push(`${x},${y}`);
  }

  const shapes = bars
    .map((b, idx) => {
      const cx = padL + idx * step + step / 2;
      const up = b.close >= b.open;
      const color = up ? "#10b981" : "#ef4444";
      const yHigh = yOf(b.high).toFixed(1);
      const yLow = yOf(b.low).toFixed(1);
      const yTop = yOf(Math.max(b.open, b.close));
      const yBot = yOf(Math.min(b.open, b.close));
      const bh = Math.max(1.5, yBot - yTop).toFixed(1);
      return `<line x1="${cx.toFixed(1)}" y1="${yHigh}" x2="${cx.toFixed(1)}" y2="${yLow}" stroke="${color}" stroke-width="1" />
              <rect x="${(cx - bodyW / 2).toFixed(1)}" y="${yTop.toFixed(1)}" width="${bodyW.toFixed(1)}" height="${bh}" fill="${color}" rx="0.8" />`;
    })
    .join("");

  const firstDate = new Date(bars[0].timestamp).toISOString().slice(0, 10);
  const lastDate = new Date(bars[bars.length - 1].timestamp).toISOString().slice(0, 10);

  return `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;max-height:250px;display:block;background:#050a0d;border:1px solid var(--border);border-radius:6px;" role="img" aria-label="Historical OHLC Chart (${esc(currency)})">
      ${gridLines}
      ${shapes}
      ${smaPts.length > 1 ? `<polyline fill="none" stroke="#38bdf8" stroke-width="1.4" points="${smaPts.join(" ")}" />` : ""}
      <text x="${padL + 4}" y="${h - 6}" fill="#8fa3b0" font-size="9.5" font-family="JetBrains Mono, monospace">${esc(firstDate)}</text>
      <text x="${w - padR - 68}" y="${h - 6}" fill="#8fa3b0" font-size="9.5" font-family="JetBrains Mono, monospace">${esc(lastDate)}</text>
    </svg>
  `;
}

// ---------------------------------------------------------------------------
// DATA LOADERS
// ---------------------------------------------------------------------------

export async function loadForexViewData(state, api) {
  const sel = state.selectedForexSymbol || "USD/INR";
  state.selectedForexSymbol = sel;
  const tf = state.selectedGlobalTf || "1d";
  const [ov, chart, conv] = await Promise.all([
    api(`/api/omniverse/global/overview?assetClass=FOREX&mode=${encodeURIComponent(state.dataMode)}`).catch(() => null),
    api(`/api/omniverse/global/candles?symbol=${encodeURIComponent(sel)}&timeframe=${encodeURIComponent(tf)}&mode=${encodeURIComponent(state.dataMode)}&limit=90`).catch(() => null),
    state.fxConvertResult
      ? Promise.resolve(state.fxConvertResult)
      : api(`/api/omniverse/global/fx/convert?amount=1000&from=USD&to=INR&mode=${encodeURIComponent(state.dataMode)}`).catch(() => null),
  ]);
  state.forexOverview = ov;
  state.forexChart = chart;
  state.fxConvertResult = conv;
}

export async function loadCommoditiesViewData(state, api) {
  const sel = state.selectedCommoditySymbol || "XAU/USD";
  state.selectedCommoditySymbol = sel;
  const tf = state.selectedGlobalTf || "1d";
  const [ov, chart] = await Promise.all([
    api(`/api/omniverse/global/overview?assetClass=COMMODITIES&mode=${encodeURIComponent(state.dataMode)}`).catch(() => null),
    api(`/api/omniverse/global/candles?symbol=${encodeURIComponent(sel)}&timeframe=${encodeURIComponent(tf)}&mode=${encodeURIComponent(state.dataMode)}&limit=90`).catch(() => null),
  ]);
  state.commoditiesOverview = ov;
  state.commoditiesChart = chart;
}

export async function loadApiMonitorData(state, api) {
  const region = state.globalRegionFilter || "ALL";
  const assetParam = ["NSE_BSE", "INTL_EQUITIES", "CRYPTO", "FOREX", "COMMODITIES"].includes(region)
    ? `&assetClass=${encodeURIComponent(region)}`
    : ["INDIA", "US", "UK", "EUROPE", "ASIA"].includes(region)
      ? `&region=${encodeURIComponent(region)}`
      : "";
  const [prov, ov] = await Promise.all([
    api("/api/omniverse/global/providers").catch(() => null),
    api(`/api/omniverse/global/overview?mode=${encodeURIComponent(state.dataMode)}${assetParam}`).catch(() => null),
  ]);
  state.globalProvidersMonitor = prov;
  state.globalOverview = ov;
}

// ---------------------------------------------------------------------------
// 1. FOREX TERMINAL VIEW
// ---------------------------------------------------------------------------

export function renderForexView(state) {
  const items = state.forexOverview?.items || [];
  const chart = state.forexChart;
  const series = chart?.series;
  const quant = chart?.quantSummary;
  const intel = chart?.intelligenceSummary;
  const conv = state.fxConvertResult;
  const sel = state.selectedForexSymbol || "USD/INR";

  return `
    <div class="cc-wrap">
      <section class="panel cc-section">
        <div class="panel-head" style="flex-wrap:wrap;gap:8px;">
          <div>
            <div class="cc-kicker">SPOT FOREX &amp; VERIFIED CURRENCY CONVERSION · NO CURRENCY MIXING</div>
            <h1 class="panel-title" style="font-size:18px;margin-top:2px;">FOREX TERMINAL</h1>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <span class="badge cyan">PAIRS: ${items.length}</span>
            <button class="btn btn-outline btn-sm" type="button" data-gm-refresh="forex">Refresh FX Feeds</button>
          </div>
        </div>

        <div class="cc-two-col" style="margin-bottom:14px;">
          <div class="panel" style="padding:12px;">
            <div class="panel-head" style="flex-wrap:wrap;gap:6px;margin-bottom:8px;">
              <div>
                <h2 class="panel-title" style="font-size:14px;">${esc(sel)} · Historical OHLC &amp; SMA(10)</h2>
                <span class="muted" style="font-size:11px;">Source: ${esc(series?.source || "—")} · Currency: ${esc(series?.currency || "—")}</span>
              </div>
              <span class="badge ${badgeClass(series?.provenance)}">${esc(series?.provenance || "UNAVAILABLE")}</span>
            </div>
            ${renderRealCandlestickSvg(series?.candles || [], series?.currency || "")}
            ${
              quant || intel
                ? `<div class="muted" style="font-size:11.5px;margin-top:8px;display:flex;gap:14px;flex-wrap:wrap;">
                     <span>Regime: <strong>${esc(intel?.regime || "—")}</strong></span>
                     <span>RSI(14): <strong class="mono">${quant?.latestRsi14 != null ? fmtNum(quant.latestRsi14, 1) : "—"}</strong></span>
                     <span>ATR(14): <strong class="mono">${quant?.latestAtr14 != null ? fmtNum(quant.latestAtr14, 4) : "—"}</strong></span>
                     <span>Ann. Vol: <strong class="mono">${quant?.summary?.annualizedVolatilityPct != null ? `${fmtNum(quant.summary.annualizedVolatilityPct, 2)}%` : "—"}</strong></span>
                   </div>`
                : ""
            }
          </div>

          <div class="panel" style="padding:14px;">
            <h2 class="panel-title" style="font-size:14px;margin-bottom:8px;">Verified FX Currency Converter</h2>
            <p class="muted" style="font-size:11.5px;margin-bottom:10px;">
              Uses server-verified FX quotes only (direct, inverted, or USD-triangulated). Never invents exchange rates.
            </p>
            <form id="gm-fx-convert-form" class="stack-form">
              <label class="field"><span>Amount</span><input type="number" name="amount" step="any" min="0" value="${esc(conv?.amount ?? 1000)}" required /></label>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <label class="field"><span>From Currency</span>
                  <select name="from">
                    ${["USD", "EUR", "GBP", "INR", "JPY", "AUD"].map((c) => `<option value="${c}" ${(conv?.from || "USD") === c ? "selected" : ""}>${c}</option>`).join("")}
                  </select>
                </label>
                <label class="field"><span>To Currency</span>
                  <select name="to">
                    ${["INR", "USD", "EUR", "GBP", "JPY", "AUD"].map((c) => `<option value="${c}" ${(conv?.to || "INR") === c ? "selected" : ""}>${c}</option>`).join("")}
                  </select>
                </label>
              </div>
              <button class="btn btn-primary btn-sm" type="submit">Convert with Verified Rate</button>
            </form>
            ${
              conv
                ? `<div class="notice-box ${conv.ok ? "" : "warning"}" style="margin-top:10px;font-size:12px;">
                     ${
                       conv.ok
                         ? `<div><strong>${esc(fmtNum(conv.amount, 2))} ${esc(conv.from)}</strong> = <strong class="emerald mono">${esc(fmtNum(conv.converted, 4))} ${esc(conv.to)}</strong></div>
                            <div class="muted" style="font-size:11px;margin-top:4px;">Rate: <code>${esc(conv.rateUsed)}</code> via <code>${esc(conv.pairUsed)}</code> · Source: <strong>${esc(conv.provider)}</strong> (${esc(conv.classification)})</div>`
                         : `<div>Conversion unavailable: ${esc(conv.error || "No verified FX rate")}</div>`
                     }
                   </div>`
                : ""
            }
          </div>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Pair</th>
                <th>Name</th>
                <th>Rate</th>
                <th>Currency</th>
                <th>Change</th>
                <th>Session</th>
                <th>Freshness</th>
                <th>Status</th>
                <th>Provider</th>
                <th>Chart</th>
              </tr>
            </thead>
            <tbody>
              ${items
                .map(
                  (r) => `<tr>
                    <td class="mono"><strong>${esc(r.symbol)}</strong></td>
                    <td>${esc(r.displayName)}</td>
                    <td class="mono">${r.price > 0 ? esc(fmtNum(r.price, r.currency === "JPY" || r.currency === "INR" ? 3 : 4)) : "UNAVAILABLE"}</td>
                    <td class="mono">${esc(r.currency)}</td>
                    <td class="mono ${r.changePct > 0 ? "emerald" : r.changePct < 0 ? "crimson" : "muted"}">${r.changePct != null ? `${r.changePct > 0 ? "+" : ""}${r.changePct}%` : "—"}</td>
                    <td><span class="badge ${r.marketStatus === "OPEN" ? "emerald" : "amber"}">${esc(r.marketStatus)}</span></td>
                    <td class="mono muted" style="font-size:11px;">${esc(fmtAge(r.eventTimestamp))}</td>
                    <td><span class="badge ${badgeClass(r.classification)}">${esc(r.classification)}</span></td>
                    <td class="muted" style="font-size:11px;">${esc(r.dataSource)}</td>
                    <td><button class="btn btn-outline btn-sm" type="button" data-gm-fx-pick="${esc(r.symbol)}">View</button></td>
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
// 2. COMMODITIES TERMINAL VIEW
// ---------------------------------------------------------------------------

export function renderCommoditiesView(state) {
  const items = state.commoditiesOverview?.items || [];
  const chart = state.commoditiesChart;
  const series = chart?.series;
  const quant = chart?.quantSummary;
  const intel = chart?.intelligenceSummary;
  const sel = state.selectedCommoditySymbol || "XAU/USD";

  return `
    <div class="cc-wrap">
      <section class="panel cc-section">
        <div class="panel-head" style="flex-wrap:wrap;gap:8px;">
          <div>
            <div class="cc-kicker">PRECIOUS METALS &amp; ENERGY BENCHMARKS · ALPHA VANTAGE / TWELVE DATA / YAHOO</div>
            <h1 class="panel-title" style="font-size:18px;margin-top:2px;">COMMODITIES TERMINAL</h1>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <span class="badge cyan">BENCHMARKS: ${items.length}</span>
            <button class="btn btn-outline btn-sm" type="button" data-gm-refresh="commodities">Refresh Commodities</button>
          </div>
        </div>

        <div class="panel" style="padding:12px;margin-bottom:14px;">
          <div class="panel-head" style="flex-wrap:wrap;gap:6px;margin-bottom:8px;">
            <div>
              <h2 class="panel-title" style="font-size:14px;">${esc(sel)} · Historical Price &amp; SMA(10)</h2>
              <span class="muted" style="font-size:11px;">Source: ${esc(series?.source || "—")} · Quoted in ${esc(series?.currency || "USD")}</span>
            </div>
            <span class="badge ${badgeClass(series?.provenance)}">${esc(series?.provenance || "UNAVAILABLE")}</span>
          </div>
          ${renderRealCandlestickSvg(series?.candles || [], series?.currency || "USD")}
          ${
            quant || intel
              ? `<div class="muted" style="font-size:11.5px;margin-top:8px;display:flex;gap:16px;flex-wrap:wrap;">
                   <span>Market Regime: <strong>${esc(intel?.regime || "—")}</strong></span>
                   <span>Volatility State: <strong>${esc(intel?.volatilityState || "—")}</strong></span>
                   <span>RSI(14): <strong class="mono">${quant?.latestRsi14 != null ? fmtNum(quant.latestRsi14, 1) : "—"}</strong></span>
                   <span>ATR(14): <strong class="mono">${quant?.latestAtr14 != null ? fmtNum(quant.latestAtr14, 2) : "—"}</strong></span>
                 </div>`
              : ""
          }
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Commodity</th>
                <th>Price</th>
                <th>Currency</th>
                <th>Change</th>
                <th>Session</th>
                <th>Freshness</th>
                <th>Classification</th>
                <th>Source Attribution</th>
                <th>Chart</th>
              </tr>
            </thead>
            <tbody>
              ${items
                .map(
                  (r) => `<tr>
                    <td class="mono"><strong>${esc(r.symbol)}</strong></td>
                    <td>${esc(r.displayName)}</td>
                    <td class="mono">${r.price > 0 ? esc(fmtNum(r.price, r.symbol === "NATGAS/USD" ? 3 : 2)) : "UNAVAILABLE"}</td>
                    <td class="mono">${esc(r.currency)}</td>
                    <td class="mono ${r.changePct > 0 ? "emerald" : r.changePct < 0 ? "crimson" : "muted"}">${r.changePct != null ? `${r.changePct > 0 ? "+" : ""}${r.changePct}%` : "—"}</td>
                    <td><span class="badge ${r.marketStatus === "OPEN" ? "emerald" : "amber"}">${esc(r.marketStatus)}</span></td>
                    <td class="mono muted" style="font-size:11px;">${esc(fmtAge(r.eventTimestamp))}</td>
                    <td><span class="badge ${badgeClass(r.classification)}">${esc(r.classification)}</span></td>
                    <td class="muted" style="font-size:11px;">${esc(r.dataSource)}</td>
                    <td><button class="btn btn-outline btn-sm" type="button" data-gm-cmdty-pick="${esc(r.symbol)}">View</button></td>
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
// 3. ZERO-COST API PROVIDER MONITOR & GLOBAL MULTI-ASSET OVERVIEW
// ---------------------------------------------------------------------------

export function renderApiProviderMonitorView(state) {
  const mon = state.globalProvidersMonitor;
  const providers = mon?.providers || [];
  const qualityEvents = mon?.qualityEvents || [];
  const scanSignals = mon?.recentScanSignals || [];
  const items = state.globalOverview?.items || [];
  const region = state.globalRegionFilter || "ALL";

  return `
    <div class="cc-wrap">
      <section class="panel cc-section">
        <div class="panel-head" style="flex-wrap:wrap;gap:8px;">
          <div>
            <div class="cc-kicker">ZERO-COST API QUOTA ENFORCEMENT · CIRCUIT BREAKERS · PRIORITY ROUTING</div>
            <h1 class="panel-title" style="font-size:18px;margin-top:2px;">API PROVIDER MONITOR &amp; GLOBAL MARKET OVERVIEW</h1>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <span class="badge emerald">API BUDGET: ₹0 (FREE PLANS ONLY)</span>
            <span class="badge ${mon?.alphaVantageConfigured ? "emerald" : "amber"}">ALPHA VANTAGE: ${mon?.alphaVantageConfigured ? "KEY CONFIGURED" : "READY FOR KEY"}</span>
            <span class="badge cyan">ENABLE_UPSTOX=${mon?.upstoxEnabled ? "true" : "false"}</span>
            <button class="btn btn-outline btn-sm" type="button" data-gm-refresh="api_monitor">Refresh Telemetry</button>
          </div>
        </div>

        ${
          !mon?.alphaVantageConfigured
            ? `<div class="notice-box warning" style="margin-bottom:12px;">
                 <strong>Alpha Vantage Priority #1 Ready:</strong> Set <code>ALPHAVANTAGE_API_KEY</code> in your server environment or Antigravity secret vault (never in frontend code or Git). Until set, OMNIVERSE automatically falls back to free public CoinGecko / Yahoo Finance feeds.
               </div>`
            : ""
        }

        <div class="table-wrap" style="margin-bottom:14px;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Priority</th>
                <th>Provider</th>
                <th>Key / Config</th>
                <th>Circuit</th>
                <th>Minute Usage</th>
                <th>Daily Free Quota</th>
                <th>Monthly Usage</th>
                <th>Cache Hits</th>
                <th>Throttled</th>
                <th>Latency</th>
                <th>Free-Plan Limits &amp; Last Status</th>
              </tr>
            </thead>
            <tbody>
              ${providers
                .map((p) => {
                  const u = p.usage || {};
                  const statusTone = !p.enabled ? "cyan" : !p.configured ? "amber" : badgeClass(p.circuitState);
                  return `<tr>
                    <td class="mono">#${p.priority}</td>
                    <td><strong>${esc(p.displayName)}</strong></td>
                    <td><span class="badge ${!p.enabled ? "cyan" : p.configured ? "emerald" : "amber"}">${!p.enabled ? "DISABLED" : p.configured ? "CONFIGURED" : "KEY NOT SET"}</span></td>
                    <td><span class="badge ${statusTone}">${esc(p.circuitState)}</span></td>
                    <td class="mono">${u.minuteUsed ?? 0} / ${u.minuteLimit ?? "—"}</td>
                    <td class="mono ${u.quotaExhausted ? "crimson" : u.softThrottled ? "amber" : ""}">${u.dailyUsed ?? 0} / ${u.dailyLimit ?? "∞"}</td>
                    <td class="mono">${u.monthlyUsed ?? 0} / ${u.monthlyLimit ?? "∞"}</td>
                    <td class="mono emerald">${u.cachedHits ?? 0}</td>
                    <td class="mono">${u.throttledCount ?? 0}</td>
                    <td class="mono">${p.lastLatencyMs != null ? `${fmtNum(p.lastLatencyMs, 0)}ms` : "—"}</td>
                    <td class="muted" style="font-size:11px;">${esc(p.lastErrorMessage || p.freePlanSummary)}</td>
                  </tr>`;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="panel cc-section">
        <div class="panel-head" style="flex-wrap:wrap;gap:8px;">
          <div>
            <h2 class="panel-title">Global Multi-Market Coverage (${state.globalOverview?.totalCatalogInstruments || items.length} Instruments)</h2>
            <span class="muted" style="font-size:11.5px;">India (NSE/BSE) · US · UK (LSE) · Europe (XETRA) · Asia (Tokyo) · Crypto (Market Cap &amp; Liquidity) · Forex · Commodities</span>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            ${["ALL", "INDIA", "US", "UK", "EUROPE", "ASIA", "CRYPTO", "FOREX", "COMMODITIES"]
              .map(
                (flt) =>
                  `<button class="btn ${region === flt ? "btn-primary" : "btn-outline"} btn-sm" type="button" data-gm-region="${flt}">${flt}</button>`,
              )
              .join("")}
          </div>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Name</th>
                <th>Class / Exchange</th>
                <th>Price</th>
                <th>Currency</th>
                <th>Market Cap / 24h Liq.</th>
                <th>Session</th>
                <th>Freshness</th>
                <th>Status</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              ${items
                .map(
                  (r) => `<tr>
                    <td class="mono"><strong>${esc(r.symbol)}</strong></td>
                    <td>${esc(r.displayName)}</td>
                    <td class="mono" style="font-size:11px;">${esc(r.assetClass)} · ${esc(r.exchange)}</td>
                    <td class="mono">${r.price > 0 ? esc(fmtNum(r.price, r.assetClass === "FOREX" ? 4 : 2)) : "UNAVAILABLE"}</td>
                    <td class="mono">${esc(r.currency)}</td>
                    <td class="mono muted" style="font-size:11px;">${r.marketCap ? `${esc(fmtCompactUsd(r.marketCap))} / ${esc(fmtCompactUsd(r.liquidityQuoteVolume))}` : r.volume ? `Vol ${esc(fmtNum(r.volume, 0))}` : "—"}</td>
                    <td><span class="badge ${r.marketStatus === "OPEN" ? "emerald" : "amber"}">${esc(r.marketStatus)}</span></td>
                    <td class="mono muted" style="font-size:11px;">${esc(fmtAge(r.eventTimestamp))}</td>
                    <td><span class="badge ${badgeClass(r.classification)}">${esc(r.classification)}</span></td>
                    <td class="muted" style="font-size:11px;">${esc(r.dataSource)}</td>
                  </tr>`,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>

      <div class="cc-two-col">
        <section class="panel cc-section">
          <div class="panel-head"><h2 class="panel-title">24/7 Scanner Movement, Volatility &amp; Volume Signals</h2></div>
          ${
            scanSignals.length === 0
              ? `<div class="muted" style="font-size:12px;">No automated scan signals yet. Trigger <strong>RUN NOW</strong> in Automation Control to compute volatility, trend, and unusual-volume ratios.</div>`
              : `<div class="table-wrap"><table class="data-table"><thead><tr><th>Symbol</th><th>Price</th><th>Move</th><th>Ann. Vol</th><th>Vol Ratio</th><th>Trend</th></tr></thead><tbody>
                  ${scanSignals
                    .slice(0, 12)
                    .map(
                      (s) => `<tr>
                        <td class="mono"><strong>${esc(s.symbol)}</strong></td>
                        <td class="mono">${esc(fmtNum(s.price, 2))} ${esc(s.currency)}</td>
                        <td class="mono ${s.changePct > 0 ? "emerald" : s.changePct < 0 ? "crimson" : ""}">${s.changePct != null ? `${s.changePct > 0 ? "+" : ""}${s.changePct}%` : "—"}</td>
                        <td class="mono">${s.volatilityPct != null ? `${fmtNum(s.volatilityPct, 1)}%` : "—"}</td>
                        <td class="mono ${s.unusualVolume ? "amber" : ""}">${s.volumeRatio != null ? `${s.volumeRatio}x${s.unusualVolume ? " ⚡" : ""}` : "—"}</td>
                        <td><span class="badge ${s.trend === "UPTREND" ? "emerald" : s.trend === "DOWNTREND" ? "crimson" : "cyan"}">${esc(s.trend)}</span></td>
                      </tr>`,
                    )
                    .join("")}
                </tbody></table></div>`
          }
        </section>

        <section class="panel cc-section">
          <div class="panel-head"><h2 class="panel-title">Data Quality &amp; Discrepancy Events (${qualityEvents.length})</h2></div>
          ${
            qualityEvents.length === 0
              ? `<div class="muted" style="font-size:12px;">Zero data-quality anomalies, outliers, or cross-source discrepancies recorded.</div>`
              : `<div class="table-wrap"><table class="data-table"><thead><tr><th>Age</th><th>Symbol</th><th>Provider</th><th>Type</th><th>Details</th></tr></thead><tbody>
                  ${qualityEvents
                    .slice(0, 12)
                    .map(
                      (ev) => `<tr>
                        <td class="mono muted" style="font-size:11px;">${esc(fmtAge(ev.detectedAt))}</td>
                        <td class="mono">${esc(ev.symbol)}</td>
                        <td class="mono">${esc(ev.provider)}</td>
                        <td><span class="badge ${ev.severity === "CRITICAL" ? "crimson" : "amber"}">${esc(ev.eventType)}</span></td>
                        <td class="muted" style="font-size:11px;">${esc(ev.details)}</td>
                      </tr>`,
                    )
                    .join("")}
                </tbody></table></div>`
          }
        </section>
      </div>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// EVENT BINDINGS
// ---------------------------------------------------------------------------

export function bindGlobalMarketsEvents({ state, api, toast, reload }) {
  document.querySelectorAll("[data-gm-refresh]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      await reload();
      toast("Market intelligence & provider telemetry refreshed.", "info");
    }),
  );

  document.querySelectorAll("[data-gm-fx-pick]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      state.selectedForexSymbol = btn.dataset.gmFxPick;
      await reload();
    }),
  );

  document.querySelectorAll("[data-gm-cmdty-pick]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      state.selectedCommoditySymbol = btn.dataset.gmCmdtyPick;
      await reload();
    }),
  );

  document.querySelectorAll("[data-gm-region]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      state.globalRegionFilter = btn.dataset.gmRegion;
      await reload();
    }),
  );

  document.getElementById("gm-fx-convert-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const amount = Number(fd.get("amount") || 0);
    const from = String(fd.get("from") || "USD");
    const to = String(fd.get("to") || "INR");
    try {
      state.fxConvertResult = await api(
        `/api/omniverse/global/fx/convert?amount=${encodeURIComponent(amount)}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&mode=${encodeURIComponent(state.dataMode)}`,
      );
      await reload();
    } catch (err) {
      state.fxConvertResult = err.data || { ok: false, error: err.message };
      toast(err.message, "error");
      await reload();
    }
  });
}
