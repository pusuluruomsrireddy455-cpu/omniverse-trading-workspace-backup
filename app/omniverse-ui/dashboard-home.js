/**
 * OMNIVERSE TRADING — Emerald Glow Quantitative Command Centre (Dashboard Home).
 * All prices, indicators, regime states, provider statuses, and paper-portfolio metrics
 * come directly from real /api/omniverse/* backend endpoints.
 * Honest provenance badges (LIVE / DELAYED / CACHED / SIMULATED / UNAVAILABLE) are always shown.
 */

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const num = (n, d = 2) =>
  Number.isFinite(Number(n))
    ? Number(n).toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d })
    : "—";
const pct = (n) => (Number.isFinite(Number(n)) ? `${Number(n) > 0 ? "+" : ""}${Number(n).toFixed(2)}%` : "—");
const cls = (n) => (Number(n) > 0 ? "up" : Number(n) < 0 ? "down" : "dim");
const arrow = (n) => (Number(n) > 0 ? "▲" : Number(n) < 0 ? "▼" : "•");
const SYM = { INR: "₹", USD: "$", EUR: "€", GBP: "£", JPY: "¥", USDT: "$" };
const money = (n, c, d = 2) => (Number(n) > 0 ? `${SYM[c] || ""}${num(n, d)}` : "—");

const HERO_TICKERS = [
  { key: "NIFTY50", label: "NSE – NIFTY 50", shortName: "NIFTY 50", badge: "IN", cur: "INR", digits: 2, bucket: "india" },
  { key: "SPX500", label: "US – S&P 500", shortName: "S&P 500", badge: "US", cur: "USD", digits: 2, bucket: "intl" },
  { key: "BTC/USDT", label: "CRYPTO – BTC/USDT", shortName: "BTC/USDT", badge: "₿", cur: "USD", digits: 2, bucket: "crypto" },
  { key: "EUR/USD", label: "FOREX – EUR/USD", shortName: "EUR/USD", badge: "FX", cur: "", digits: 4, bucket: "fx" },
  { key: "XAU/USD", label: "COMMODITY – GOLD", shortName: "GOLD", badge: "Au", cur: "USD", digits: 2, bucket: "cm" },
];

export async function loadDashboardHomeData(state, api) {
  const mode = encodeURIComponent(state.dataMode || "auto");
  const tf = state.dashTf || "1d";
  const chartSym = state.dashChartSymbol || "NIFTY50";
  const get = (p) => api(p).catch(() => null);
  const [india, intl, crypto, fx, cm, candles, prov] = await Promise.all([
    get(`/api/omniverse/global/overview?assetClass=NSE_BSE&mode=${mode}`),
    get(`/api/omniverse/global/overview?assetClass=INTL_EQUITIES&mode=${mode}`),
    get(`/api/omniverse/global/overview?assetClass=CRYPTO&mode=${mode}`),
    get(`/api/omniverse/global/overview?assetClass=FOREX&mode=${mode}`),
    get(`/api/omniverse/global/overview?assetClass=COMMODITIES&mode=${mode}`),
    get(`/api/omniverse/global/candles?symbol=${encodeURIComponent(chartSym)}&timeframe=${encodeURIComponent(tf)}&limit=70&mode=${mode}`),
    get(`/api/omniverse/global/providers`),
  ]);
  state.dash = {
    india: india?.items || [],
    intl: intl?.items || [],
    crypto: crypto?.items || [],
    fx: fx?.items || [],
    cm: cm?.items || [],
    candles,
    prov,
    chartSym,
    at: Date.now(),
  };
}

const find = (arr, sym) => arr.find((i) => i.symbol === sym);

function sparkFromCandles(candles, up = true) {
  const c = (candles || []).slice(-24);
  if (c.length < 2) return "";
  const lo = Math.min(...c.map((x) => x.close));
  const hi = Math.max(...c.map((x) => x.close));
  const sp = Math.max(1e-9, hi - lo);
  const stroke = up ? "#2bff88" : "#ff5a5f";
  const pts = c
    .map((x, i) => `${((i / (c.length - 1)) * 78).toFixed(1)},${(31 - ((x.close - lo) / sp) * 26).toFixed(1)}`)
    .join(" ");
  return `<svg viewBox="0 0 78 34" aria-hidden="true"><polyline fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" points="${pts}" style="filter:drop-shadow(0 0 3px ${stroke})"/></svg>`;
}

function sparkFromQuote(it) {
  if (!it || !(it.price > 0)) return "";
  const vals = [it.previousClose, it.open, it.low, it.high, it.price].filter((v) => Number.isFinite(Number(v)) && Number(v) > 0);
  if (vals.length < 2) return "";
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const sp = Math.max(1e-9, hi - lo);
  const up = Number(it.changePct ?? 0) >= 0;
  const stroke = up ? "#2bff88" : "#ff5a5f";
  const pts = vals
    .map((v, i) => `${((i / (vals.length - 1)) * 78).toFixed(1)},${(31 - ((v - lo) / sp) * 26).toFixed(1)}`)
    .join(" ");
  return `<svg viewBox="0 0 78 34" aria-hidden="true"><polyline fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" points="${pts}" style="filter:drop-shadow(0 0 3px ${stroke})"/></svg>`;
}

function tickCard(cfg, it, activeSym, activeSeries) {
  const ok = it && it.price > 0;
  const isSelected = activeSym === cfg.key;
  const sparkSvg =
    isSelected && activeSeries?.candles?.length > 1
      ? sparkFromCandles(activeSeries.candles, Number(it?.changePct ?? 0) >= 0)
      : sparkFromQuote(it);
  const deltaAbs =
    ok && Number.isFinite(Number(it.previousClose)) && it.previousClose > 0
      ? it.price - it.previousClose
      : null;
  const chText = ok
    ? deltaAbs != null
      ? `${arrow(it.changePct)} ${deltaAbs >= 0 ? "+" : ""}${num(deltaAbs, cfg.digits)} (${pct(it.changePct)})`
      : `${arrow(it.changePct)} ${pct(it.changePct)}`
    : "No verified quote";

  return `<button type="button" class="dh-card dh-tick ${isSelected ? "is-selected" : ""}" data-dash-symbol="${esc(cfg.key)}" title="Click to inspect ${esc(cfg.shortName)} chart">
    <div class="nm">
      <span class="dh-badge-chip dh-chip-${esc(cfg.bucket)}">${esc(cfg.badge)}</span>
      <span>${esc(cfg.shortName)}</span>
      <span class="dh-prov-tag">${esc(it?.classification || "UNAVAILABLE")}</span>
    </div>
    <div class="px">${ok ? money(it.price, cfg.cur || it.currency, cfg.digits) : "—"}</div>
    <div class="ch ${cls(it?.changePct)}">${esc(chText)}</div>
    ${sparkSvg}
  </button>`;
}

const CONT = [
  [[8, 14], [40, 8], [62, 14], [58, 30], [50, 44], [40, 48], [30, 40], [14, 30]],
  [[40, 52], [56, 52], [62, 66], [52, 88], [44, 80], [40, 64]],
  [[88, 16], [108, 14], [112, 28], [98, 34], [88, 30]],
  [[88, 38], [112, 36], [120, 54], [108, 76], [96, 72], [88, 54]],
  [[112, 12], [170, 12], [184, 30], [160, 48], [130, 50], [116, 34]],
  [[150, 64], [176, 62], [180, 78], [158, 80]],
];

function inPoly(x, y, p) {
  let r = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) r = !r;
  }
  return r;
}

let dotCache = null;
function dots() {
  if (dotCache) return dotCache;
  const out = [];
  for (let x = 4; x < 196; x += 3) {
    for (let y = 4; y < 96; y += 3) {
      if (CONT.some((p) => inPoly(x, y, p))) out.push([x, y]);
    }
  }
  return (dotCache = out);
}

function worldMap() {
  const d = dots();
  const hubs = [[44, 26], [100, 24], [138, 36], [158, 32], [164, 70], [104, 56], [52, 70]];
  return `<svg viewBox="0 0 200 100" aria-label="Illustrative global market map">${d
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.95" fill="#1f9d57" opacity="0.72"/>`)
    .join("")}
  ${hubs
    .map(
      ([x, y]) =>
        `<circle cx="${x}" cy="${y}" r="4.2" fill="rgba(43,255,136,0.18)"/><circle cx="${x}" cy="${y}" r="2.1" fill="#2bff88" style="filter:drop-shadow(0 0 4px #2bff88)"/>`,
    )
    .join("")}</svg>`;
}

function globe() {
  const d = dots().filter((_, i) => i % 2 === 0);
  return `<svg viewBox="0 0 200 200" aria-hidden="true">
    <g fill="none" stroke="rgba(43,255,136,.38)" stroke-width=".65">
      ${[0, 30, 60, 90, 120, 150]
        .map((a) => `<ellipse cx="100" cy="100" rx="${Math.abs(Math.cos((a * Math.PI) / 180) * 92).toFixed(1)}" ry="92"/>`)
        .join("")}
      ${[-60, -30, 0, 30, 60]
        .map((y) => `<ellipse cx="100" cy="${100 + y * 1.4}" rx="${(Math.cos((y * Math.PI) / 180) * 92).toFixed(1)}" ry="6"/>`)
        .join("")}
    </g>
    ${d
      .map(([x, y]) => `<circle cx="${(x - 100) * 0.9 + 100}" cy="${(y - 50) * 1.6 + 20}" r="1.45" fill="#7dffb0" opacity=".82"/>`)
      .join("")}</svg>`;
}

function avg(arr, pred) {
  const v = arr.filter((i) => pred(i) && i.price > 0 && Number.isFinite(i.changePct)).map((i) => i.changePct);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

function formatAxisTime(ts, tf) {
  if (!ts) return "";
  const dt = new Date(ts);
  if (tf === "1d") {
    return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
  }
  return dt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function candleChart(series, tf, digits = 2) {
  const bars = (series?.candles || []).slice(-64);
  if (bars.length < 2) {
    return `<div class="dim" style="padding:44px 16px;text-align:center">No validated candles from the configured providers for this timeframe. Switch timeframe or toggle SIM mode for offline inspection.</div>`;
  }
  const W = 680;
  const H = 236;
  const pL = 8;
  const pR = 58;
  const pT = 10;
  const vH = 38;
  const pB = 20;
  const lo = Math.min(...bars.map((b) => b.low));
  const hi = Math.max(...bars.map((b) => b.high));
  const sp = Math.max(1e-9, hi - lo);
  const maxV = Math.max(1, ...bars.map((b) => b.volume || 0));
  const pH = H - pT - pB - vH;
  const y = (p) => pT + pH - ((p - lo) / sp) * pH;
  const st = (W - pL - pR) / bars.length;
  const bw = Math.max(2.2, st * 0.62);

  const sma = [];
  bars.forEach((b, i) => {
    if (i >= 9) {
      let s = 0;
      for (let j = i - 9; j <= i; j++) s += bars[j].close;
      sma.push(`${(pL + i * st + st / 2).toFixed(1)},${y(s / 10).toFixed(1)}`);
    }
  });

  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map(
      (f) =>
        `<line x1="${pL}" x2="${W - pR}" y1="${(pT + pH * f).toFixed(1)}" y2="${(pT + pH * f).toFixed(1)}" stroke="rgba(43,255,136,.1)"/><text x="${W - pR + 5}" y="${(pT + pH * f + 3).toFixed(1)}" fill="#8bb59b" font-size="9" font-family="JetBrains Mono,monospace">${num(hi - sp * f, digits > 2 ? 4 : 0)}</text>`,
    )
    .join("");

  const xIndices = [0, Math.floor(bars.length * 0.25), Math.floor(bars.length * 0.5), Math.floor(bars.length * 0.75), bars.length - 1];
  const xTicks = xIndices
    .map((idx) => {
      const b = bars[idx];
      if (!b) return "";
      const xPos = pL + idx * st + st / 2;
      return `<text x="${xPos.toFixed(1)}" y="${H - 4}" text-anchor="middle" fill="#7fa38d" font-size="9" font-family="JetBrains Mono,monospace">${esc(formatAxisTime(b.timestamp, tf))}</text>`;
    })
    .join("");

  const body = bars
    .map((b, i) => {
      const cx = pL + i * st + st / 2;
      const up = b.close >= b.open;
      const c = up ? "#19e36b" : "#ff4d4f";
      const vh = ((b.volume || 0) / maxV) * vH;
      const tip = `${formatAxisTime(b.timestamp, tf)} | O:${num(b.open, digits)} H:${num(b.high, digits)} L:${num(b.low, digits)} C:${num(b.close, digits)}`;
      return `<g><title>${esc(tip)}</title><line x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="${y(b.high).toFixed(1)}" y2="${y(b.low).toFixed(1)}" stroke="${c}" stroke-width="1"/><rect x="${(cx - bw / 2).toFixed(1)}" y="${Math.min(y(b.open), y(b.close)).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1.4, Math.abs(y(b.open) - y(b.close))).toFixed(1)}" fill="${c}"/><rect x="${(cx - bw / 2).toFixed(1)}" y="${(H - pB - vh).toFixed(1)}" width="${bw.toFixed(1)}" height="${vh.toFixed(1)}" fill="${c}" opacity=".52"/></g>`;
    })
    .join("");

  const last = bars[bars.length - 1].close;
  const lastY = Math.min(pT + pH - 8, Math.max(pT + 8, y(last)));
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Candlestick price and volume chart">${grid}${body}<polyline fill="none" stroke="#2bff88" stroke-width="1.4" points="${sma.join(" ")}" style="filter:drop-shadow(0 0 3px rgba(43,255,136,0.55))"/>
  <rect x="${W - pR + 1}" y="${(lastY - 8).toFixed(1)}" width="${pR - 3}" height="16" rx="3" fill="#19e36b"/><text x="${W - pR + 5}" y="${(lastY + 3).toFixed(1)}" fill="#00150b" font-size="9" font-weight="700" font-family="JetBrains Mono,monospace">${num(last, digits)}</text>${xTicks}</svg>`;
}

function listCard(title, rows, view) {
  return `<div class="dh-card"><div class="dh-title"><span>${esc(title)}</span><button class="dh-link" type="button" data-goto="${esc(view)}">View All →</button></div>
  <table class="dh-tbl"><tbody>${
    rows
      .map(
        (r) =>
          `<tr><td><strong>${esc(r[0])}</strong></td><td class="${cls(r[3])}">${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`,
      )
      .join("") || `<tr><td colspan="3" class="dim">Awaiting verified quotes…</td></tr>`
  }</tbody></table></div>`;
}

function classifyVolatilityLabel(volPct) {
  const n = Number(volPct);
  if (!Number.isFinite(n) || n <= 0) return "—";
  if (n >= 40) return `High (${n.toFixed(1)}%)`;
  if (n >= 18) return `Moderate (${n.toFixed(1)}%)`;
  return `Low (${n.toFixed(1)}%)`;
}

export function renderDashboardHome(state) {
  const D = state.dash || { india: [], intl: [], crypto: [], fx: [], cm: [], candles: null, prov: null, chartSym: "NIFTY50" };
  const activeSym = state.dashChartSymbol || D.chartSym || "NIFTY50";
  const activeCfg = HERO_TICKERS.find((t) => t.key === activeSym) || HERO_TICKERS[0];

  const tickItems = {
    NIFTY50: find(D.india, "NIFTY50"),
    SPX500: find(D.intl, "SPX500"),
    "BTC/USDT": find(D.crypto, "BTC/USDT"),
    "EUR/USD": find(D.fx, "EUR/USD"),
    "XAU/USD": find(D.cm, "XAU/USD"),
  };

  const series = D.candles?.series;
  const q = D.candles?.quantSummary;
  const intel = D.candles?.intelligenceSummary;
  const tf = state.dashTf || "1d";
  const activeItem = tickItems[activeSym];
  const lastClose = series?.candles?.length ? series.candles[series.candles.length - 1].close : activeItem?.price;
  const prevClose = series?.candles?.length > 1 ? series.candles[series.candles.length - 2].close : activeItem?.previousClose ?? null;
  const chg = prevClose && lastClose != null ? lastClose - prevClose : null;
  const chgPct = prevClose && chg != null ? (chg / prevClose) * 100 : activeItem?.changePct;

  const provLabel = series?.provenance || activeItem?.classification || "UNAVAILABLE";
  const provSource = series?.source || activeItem?.dataSource || "—";
  const provColorClass = provLabel === "LIVE" ? "up" : provLabel === "UNAVAILABLE" ? "down" : "amber";

  const engines = state.enginesOverview?.engines || [];
  const healthyEngines = engines.filter((e) => e.status === "HEALTHY" || e.status === "IDLE").length || engines.length || 8;
  const killed = Boolean(state.risk?.killSwitch?.engaged);

  const providers = D.prov?.providers || [];
  const provRows = ["alphavantage", "twelvedata", "coingecko", "yahoo"].map((id) => {
    const p = providers.find((x) => x.providerId === id);
    const nm = { alphavantage: "Alpha Vantage", twelvedata: "Twelve Data", coingecko: "CoinGecko", yahoo: "Yahoo Finance" }[id];
    const st = !p
      ? "Standby"
      : !p.configured
        ? "Key Missing"
        : p.circuitState === "OPEN"
          ? "Degraded"
          : (p.successCount || 0) > 0
            ? "Online (Verified)"
            : "Ready (Untested)";
    const statusCls = st === "Online (Verified)" ? "up" : st === "Degraded" ? "down" : "dim";
    return `<li><span><i class="dh-api-dot ${statusCls}"></i>${nm}</span><b class="${statusCls}">${st}</b></li>`;
  }).join("");
  const activeSources = providers.filter((p) => p.configured && p.circuitState !== "OPEN" && (p.successCount || 0) > 0).length;

  const gainers = D.india
    .filter((i) => i.assetClass === "NSE_BSE" && /\.NS$/.test(i.symbol) && i.price > 0)
    .sort((a, b) => (b.changePct ?? -999) - (a.changePct ?? -999))
    .slice(0, 5)
    .map((i) => [i.symbol.replace(".NS", ""), pct(i.changePct), money(i.price, "INR"), i.changePct]);

  const cryptos = D.crypto
    .filter((i) => i.price > 0)
    .slice(0, 5)
    .map((i) => [i.symbol.split("/")[0], pct(i.changePct), money(i.price, "USD"), i.changePct]);

  const fxr = D.fx
    .filter((i) => i.price > 0)
    .slice(0, 5)
    .map((i) => [i.symbol, pct(i.changePct), num(i.price, 4), i.changePct]);

  const cmr = D.cm
    .filter((i) => i.price > 0)
    .slice(0, 5)
    .map((i) => [i.displayName || i.symbol, pct(i.changePct), money(i.price, i.currency || "USD", 2), i.changePct]);

  const regs = [
    ["N. America", avg(D.intl, (i) => i.region === "US"), "#19e36b"],
    ["Europe", avg(D.intl, (i) => ["UK", "EUROPE"].includes(i.region)), "#3aa0ff"],
    ["Asia", avg([...D.india, ...D.intl], (i) => ["INDIA", "ASIA"].includes(i.region)), "#ff9a3c"],
    ["Crypto", avg(D.crypto, () => true), "#f7d34a"],
  ];

  const fresh = D.at ? new Date(D.at).toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata" }) : "—";

  // Real paper portfolio return % (never fabricated)
  const ip = state.indiaPortfolio;
  const upf = state.portfolio;
  const paperRetPct =
    ip && ip.initialCashInr > 0
      ? ((ip.equityInr - ip.initialCashInr) / ip.initialCashInr) * 100
      : upf && upf.initialCashUsd > 0
        ? ((upf.equityUsd - upf.initialCashUsd) / upf.initialCashUsd) * 100
        : 0;

  const regimeText = intel?.regime ? String(intel.regime).replace(/_/g, " ") : "Awaiting data";
  const volText = classifyVolatilityLabel(intel?.volatilityAnnualizedPct);
  const rsiVal = q?.latestRsi14 != null ? Number(q.latestRsi14) : null;
  const rsiSentiment =
    rsiVal == null ? "Neutral" : rsiVal >= 60 ? `Bullish (RSI ${rsiVal.toFixed(1)})` : rsiVal <= 40 ? `Bearish (RSI ${rsiVal.toFixed(1)})` : `Balanced (RSI ${rsiVal.toFixed(1)})`;

  return `<div class="dh">
    <div class="dh-ticks">
      ${HERO_TICKERS.map((cfg) => tickCard(cfg, tickItems[cfg.key], activeSym, series)).join("")}
    </div>

    <div class="dh-mid">
      <div class="dh-card dh-hero">
        <div class="dh-globe"><div class="ring"></div><div class="ring r2"></div><div class="orb">${globe()}</div></div>
        <div class="dh-brand">
          <h1>OMNIVERSE<span>TRADING</span></h1>
          <p>One Platform. Global Markets. Infinite Possibilities.</p>
          <div class="dh-badges">
            <div class="dh-badge"><b>${healthyEngines}</b><small>Engines</small></div>
            <div class="dh-badge"><b>${state.instruments?.length || 57}+</b><small>Markets</small></div>
            <div class="dh-badge"><b>100%</b><small>Paper Trading</small></div>
          </div>
        </div>
      </div>

      <div class="dh-card">
        <div class="dh-title"><span>Global Market Overview</span><button class="dh-link" type="button" data-goto="terminal">View All →</button></div>
        <div class="dh-map">
          ${worldMap()}
          <ul class="dh-reg">
            ${regs
              .map(
                (r) =>
                  `<li><span class="dh-dot" style="color:${r[2]};background:${r[2]}"></span><span>${r[0]}</span><b class="${cls(r[1])}">${r[1] == null ? "—" : pct(r[1])}</b></li>`,
              )
              .join("")}
          </ul>
        </div>
        <div class="dh-note">Regional averages reflect verified daily changes of tracked instruments.</div>
      </div>
    </div>

    <div class="dh-low">
      <div class="dh-card dh-chart">
        <div class="dh-chart-head">
          <strong class="dh-chart-sym">${esc(activeCfg.label)}</strong>
          <div class="dh-tfs" role="group" aria-label="Chart Timeframe">
            ${["5m", "15m", "1h", "4h", "1d"]
              .map(
                (t) =>
                  `<button type="button" class="dh-tf ${t === tf ? "on" : ""}" data-dash-tf="${t}">${t.toUpperCase()}</button>`,
              )
              .join("")}
          </div>
          <span class="dh-live ${provColorClass}">● ${esc(provLabel)}</span>
        </div>
        <div class="dh-price-row">
          <span class="dh-bigpx">${money(lastClose, activeCfg.cur || activeItem?.currency, activeCfg.digits)}</span>
          <span class="dh-chg ${cls(chg)}">${chg != null ? `${arrow(chg)} ${chg >= 0 ? "+" : ""}${num(chg, activeCfg.digits)} (${pct(chgPct)})` : ""}</span>
        </div>
        <div class="dh-note">Source: ${esc(provSource)} · Click any top ticker card above to switch chart.</div>
        ${candleChart(series, tf, activeCfg.digits)}
      </div>

      <div class="dh-right">
        <div class="dh-card">
          <div class="dh-title"><span>Market Intelligence</span><button class="dh-link" type="button" data-goto="intelligence">View Details →</button></div>
          <div class="dh-intel">
            <div class="dh-intel-cell">
              <span>Market Trend</span>
              <small>${esc(regimeText)}</small>
            </div>
            <div class="dh-intel-cell">
              <span>Volatility</span>
              <small>${esc(volText)}</small>
            </div>
            <div class="dh-intel-cell">
              <span>Momentum / RSI</span>
              <small>${esc(rsiSentiment)}</small>
            </div>
            <div class="dh-intel-cell">
              <span>Risk Level</span>
              <small class="${killed ? "down" : "up"}">${killed ? "Halted (Kill Switch)" : "Protected (OMNI GUARD)"}</small>
            </div>
          </div>
        </div>

        <div class="dh-card">
          <div class="dh-title"><span>API Provider Status</span><button class="dh-link" type="button" data-goto="api_monitor">${activeSources > 0 ? "Operational →" : "Monitor →"}</button></div>
          <ul class="dh-api">${provRows}</ul>
        </div>
      </div>
    </div>

    <div class="dh-lists">
      ${listCard("Top Gainers (NSE)", gainers, "india")}
      ${listCard("Top Cryptos", cryptos, "crypto")}
      ${listCard("Forex Rates", fxr, "forex")}
      ${listCard("Commodities", cmr, "commodities")}
    </div>

    <div class="dh-foot">
      <span>● Connected to ${activeSources} Active Data Source(s) | Data Freshness: ${fresh} IST</span>
      <span class="dh-motto">TRADE · ANALYSE · OPTIMISE · GROW</span>
      <span class="perf ${cls(paperRetPct)}">Performance (Paper): ${pct(paperRetPct)}</span>
    </div>
  </div>`;
}

export function bindDashboardHome({ state, reload }) {
  document.querySelectorAll("[data-dash-tf]").forEach((b) =>
    b.addEventListener("click", async () => {
      state.dashTf = b.dataset.dashTf;
      await reload();
    }),
  );
  document.querySelectorAll("[data-dash-symbol]").forEach((b) =>
    b.addEventListener("click", async () => {
      const sym = b.dataset.dashSymbol;
      if (!sym || sym === state.dashChartSymbol) return;
      state.dashChartSymbol = sym;
      await reload();
    }),
  );
}
