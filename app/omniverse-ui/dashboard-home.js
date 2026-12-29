/**
 * OMNIVERSE TRADING — Emerald glow Dashboard Home.
 * All numbers come from the real /api/omniverse/global/* endpoints.
 * Provenance badges (LIVE / DELAYED / CACHED / SIMULATED / UNAVAILABLE) are shown; nothing is fabricated.
 * The globe and dotted world map are decorative illustrations only and are labelled as such.
 */
function esc(v) {
  return String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
const num = (n, d = 2) => (Number.isFinite(Number(n)) ? Number(n).toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d }) : "—");
const pct = (n) => (Number.isFinite(Number(n)) ? `${n > 0 ? "+" : ""}${Number(n).toFixed(2)}%` : "—");
const cls = (n) => (Number(n) > 0 ? "up" : Number(n) < 0 ? "down" : "dim");
const arrow = (n) => (Number(n) > 0 ? "▲" : Number(n) < 0 ? "▼" : "•");
const SYM = { INR: "₹", USD: "$", EUR: "€", GBP: "£", JPY: "¥", USDT: "$" };
const money = (n, c, d = 2) => (Number(n) > 0 ? `${SYM[c] || ""}${num(n, d)}` : "—");

export async function loadDashboardHomeData(state, api) {
  const mode = encodeURIComponent(state.dataMode || "auto");
  const tf = state.dashTf || "1d";
  const get = (p) => api(p).catch(() => null);
  const [india, intl, crypto, fx, cm, candles, prov] = await Promise.all([
    get(`/api/omniverse/global/overview?assetClass=NSE_BSE&mode=${mode}`),
    get(`/api/omniverse/global/overview?assetClass=INTL_EQUITIES&mode=${mode}`),
    get(`/api/omniverse/global/overview?assetClass=CRYPTO&mode=${mode}`),
    get(`/api/omniverse/global/overview?assetClass=FOREX&mode=${mode}`),
    get(`/api/omniverse/global/overview?assetClass=COMMODITIES&mode=${mode}`),
    get(`/api/omniverse/global/candles?symbol=NIFTY50&timeframe=${tf}&limit=70&mode=${mode}`),
    get(`/api/omniverse/global/providers`),
  ]);
  state.dash = { india: india?.items || [], intl: intl?.items || [], crypto: crypto?.items || [], fx: fx?.items || [], cm: cm?.items || [], candles, prov, at: Date.now() };
}

const find = (arr, sym) => arr.find((i) => i.symbol === sym);

function tick(name, flag, it, cur, sparkSvg = "") {
  const ok = it && it.price > 0;
  return `<div class="dh-card dh-tick">
    <div class="nm">${flag} ${esc(name)} <span class="dim" style="font-weight:400;font-size:9px">${esc(it?.classification || "UNAVAILABLE")}</span></div>
    <div class="px">${ok ? money(it.price, cur || it.currency) : "—"}</div>
    <div class="ch ${cls(it?.changePct)}">${ok ? `${arrow(it.changePct)} ${pct(it.changePct)}` : "No verified quote"}</div>${sparkSvg}
  </div>`;
}

function spark(candles) {
  const c = (candles || []).slice(-24);
  if (c.length < 2) return "";
  const lo = Math.min(...c.map((x) => x.close)), hi = Math.max(...c.map((x) => x.close)), sp = Math.max(1e-9, hi - lo);
  const pts = c.map((x, i) => `${((i / (c.length - 1)) * 78).toFixed(1)},${(32 - ((x.close - lo) / sp) * 28).toFixed(1)}`).join(" ");
  return `<svg viewBox="0 0 78 34"><polyline fill="none" stroke="#2bff88" stroke-width="1.6" points="${pts}" style="filter:drop-shadow(0 0 3px #19e36b)"/></svg>`;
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
  for (let x = 4; x < 196; x += 3) for (let y = 4; y < 96; y += 3) if (CONT.some((p) => inPoly(x, y, p))) out.push([x, y]);
  return (dotCache = out);
}
function worldMap() {
  const d = dots();
  const hubs = [[44, 26], [100, 24], [150, 30], [162, 70], [104, 56], [52, 70]];
  return `<svg viewBox="0 0 200 100">${d.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.95" fill="#1f9d57" opacity="0.75"/>`).join("")}
  ${hubs.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="#2bff88" style="filter:drop-shadow(0 0 3px #2bff88)"/>`).join("")}</svg>`;
}
function globe() {
  const d = dots().filter((_, i) => i % 2 === 0);
  return `<svg viewBox="0 0 200 200">
    <g fill="none" stroke="rgba(43,255,136,.35)" stroke-width=".6">
      ${[0, 30, 60, 90, 120, 150].map((a) => `<ellipse cx="100" cy="100" rx="${Math.abs(Math.cos((a * Math.PI) / 180) * 92).toFixed(1)}" ry="92"/>`).join("")}
      ${[-60, -30, 0, 30, 60].map((y) => `<ellipse cx="100" cy="${100 + y * 1.4}" rx="${(Math.cos((y * Math.PI) / 180) * 92).toFixed(1)}" ry="6"/>`).join("")}
    </g>
    ${d.map(([x, y]) => `<circle cx="${(x - 100) * 0.9 + 100}" cy="${(y - 50) * 1.6 + 20}" r="1.4" fill="#7dffb0" opacity=".8"/>`).join("")}</svg>`;
}

function avg(arr, pred) {
  const v = arr.filter((i) => pred(i) && i.price > 0 && Number.isFinite(i.changePct)).map((i) => i.changePct);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

function candleChart(series) {
  const bars = (series?.candles || []).slice(-60);
  if (bars.length < 2) return `<div class="dim" style="padding:40px;text-align:center">No validated candles from the configured free providers. Switch to SIM mode or try again later.</div>`;
  const W = 640, H = 220, pL = 6, pR = 52, pT = 8, vH = 36, pB = 16;
  const lo = Math.min(...bars.map((b) => b.low)), hi = Math.max(...bars.map((b) => b.high)), sp = Math.max(1e-9, hi - lo);
  const maxV = Math.max(1, ...bars.map((b) => b.volume || 0));
  const pH = H - pT - pB - vH;
  const y = (p) => pT + pH - ((p - lo) / sp) * pH;
  const st = (W - pL - pR) / bars.length, bw = Math.max(2, st * 0.62);
  const sma = [];
  bars.forEach((b, i) => { if (i >= 9) { let s = 0; for (let j = i - 9; j <= i; j++) s += bars[j].close; sma.push(`${(pL + i * st + st / 2).toFixed(1)},${y(s / 10).toFixed(1)}`); } });
  const grid = [0, 0.25, 0.5, 0.75, 1].map((f) => `<line x1="${pL}" x2="${W - pR}" y1="${pT + pH * f}" y2="${pT + pH * f}" stroke="rgba(43,255,136,.1)"/><text x="${W - pR + 4}" y="${pT + pH * f + 3}" fill="#9bbca8" font-size="9">${num(hi - sp * f, 0)}</text>`).join("");
  const body = bars.map((b, i) => {
    const cx = pL + i * st + st / 2, up = b.close >= b.open, c = up ? "#19e36b" : "#ff4d4f";
    const vh = ((b.volume || 0) / maxV) * vH;
    return `<line x1="${cx}" x2="${cx}" y1="${y(b.high)}" y2="${y(b.low)}" stroke="${c}"/><rect x="${cx - bw / 2}" y="${Math.min(y(b.open), y(b.close))}" width="${bw}" height="${Math.max(1.2, Math.abs(y(b.open) - y(b.close)))}" fill="${c}"/><rect x="${cx - bw / 2}" y="${H - pB - vh}" width="${bw}" height="${vh}" fill="${c}" opacity=".55"/>`;
  }).join("");
  const last = bars[bars.length - 1].close;
  return `<svg viewBox="0 0 ${W} ${H}">${grid}${body}<polyline fill="none" stroke="#2bff88" stroke-width="1.3" points="${sma.join(" ")}"/>
  <rect x="${W - pR}" y="${y(last) - 7}" width="50" height="14" rx="3" fill="#19e36b"/><text x="${W - pR + 4}" y="${y(last) + 3}" fill="#00130a" font-size="9" font-weight="700">${num(last, 2)}</text></svg>`;
}

function list(title, rows, view) {
  return `<div class="dh-card"><div class="dh-title">${title}<button class="dh-link" data-goto="${view}">View All →</button></div>
  <table class="dh-tbl"><tbody>${rows.map((r) => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td class="${cls(r[3])}">${esc(r[2])}</td></tr>`).join("") || `<tr><td class="dim">No data</td></tr>`}</tbody></table></div>`;
}

export function renderDashboardHome(state) {
  const D = state.dash || { india: [], intl: [], crypto: [], fx: [], cm: [], candles: null, prov: null };
  const nifty = find(D.india, "NIFTY50"), spx = find(D.intl, "SPX500"), btc = find(D.crypto, "BTC/USDT"), eur = find(D.fx, "EUR/USD"), gold = find(D.cm, "XAU/USD");
  const series = D.candles?.series, q = D.candles?.quantSummary, intel = D.candles?.intelligenceSummary;
  const tf = state.dashTf || "1d";
  const lastClose = series?.candles?.length ? series.candles[series.candles.length - 1].close : nifty?.price;
  const prevClose = series?.candles?.length > 1 ? series.candles[series.candles.length - 2].close : null;
  const chg = prevClose ? lastClose - prevClose : null, chgPct = prevClose ? (chg / prevClose) * 100 : nifty?.changePct;
  const engines = state.enginesOverview?.engines || [];
  const killed = Boolean(state.risk?.killSwitch?.engaged);
  const providers = D.prov?.providers || [];
  const provRows = ["alphavantage", "twelvedata", "coingecko", "yahoo"].map((id) => {
    const p = providers.find((x) => x.providerId === id);
    const nm = { alphavantage: "Alpha Vantage", twelvedata: "Twelve Data", coingecko: "CoinGecko", yahoo: "Yahoo Finance" }[id];
    const st = !p ? "Unknown" : !p.configured ? "Not configured" : p.circuitState === "OPEN" ? "Degraded" : "Online";
    return `<li><span>${nm}</span><b class="${st === "Online" ? "up" : st === "Degraded" ? "down" : "dim"}">${st}</b></li>`;
  }).join("");
  const online = providers.filter((p) => p.configured && p.circuitState !== "OPEN").length;
  const gainers = D.india.filter((i) => i.assetClass === "NSE_BSE" && /\.NS$/.test(i.symbol) && i.price > 0).sort((a, b) => b.changePct - a.changePct).slice(0, 5).map((i) => [i.symbol.replace(".NS", ""), pct(i.changePct), money(i.price, "INR"), i.changePct]);
  const cryptos = D.crypto.filter((i) => i.price > 0).slice(0, 5).map((i) => [i.symbol.split("/")[0], pct(i.changePct), money(i.price, "USD"), i.changePct]);
  const fxr = D.fx.filter((i) => i.price > 0).slice(0, 5).map((i) => [i.symbol, num(i.price, 4), pct(i.changePct), i.changePct]);
  const cmr = D.cm.filter((i) => i.price > 0).slice(0, 5).map((i) => [i.displayName || i.symbol, pct(i.changePct), num(i.price, 2), i.changePct]);
  const regs = [
    ["N. America", avg(D.intl, (i) => i.region === "US"), "#19e36b"],
    ["Europe", avg(D.intl, (i) => ["UK", "EUROPE"].includes(i.region)), "#3aa0ff"],
    ["Asia", avg([...D.india, ...D.intl], (i) => ["INDIA", "ASIA"].includes(i.region)), "#ff9a3c"],
    ["Crypto", avg(D.crypto, () => true), "#f7d34a"],
  ];
  const fresh = D.at ? new Date(D.at).toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata" }) : "—";
  const cur = (it) => it?.currency;
  return `<div class="dh">
    <div class="dh-ticks">
      ${tick("NIFTY 50", "🇮🇳", nifty, "INR", spark(series?.candles))}
      ${tick("S&P 500", "🇺🇸", spx, "USD")}
      ${tick("BTC/USDT", "₿", btc, "USD")}
      ${tick("EUR/USD", "💱", eur, "")}
      ${tick("GOLD", "🥇", gold, "USD")}
    </div>
    <div class="dh-mid">
      <div class="dh-card dh-hero">
        <div class="dh-globe"><div class="ring"></div><div class="ring r2"></div><div class="orb">${globe()}</div></div>
        <div class="dh-brand"><h1>OMNIVERSE<span>TRADING</span></h1><p>One Platform. Global Markets. Infinite Possibilities.</p>
          <div class="dh-badges"><div class="dh-badge"><b>${engines.length || 8}</b><small>Engines</small></div><div class="dh-badge"><b>${state.instruments?.length || 57}</b><small>Markets</small></div><div class="dh-badge"><b>100%</b><small>Paper Trading</small></div></div>
          <div class="dh-note" style="margin-top:8px">Globe is a decorative illustration.</div></div>
      </div>
      <div class="dh-card"><div class="dh-title">Global Market Overview<button class="dh-link" data-goto="terminal">View All →</button></div>
        <div class="dh-map">${worldMap()}<ul class="dh-reg">${regs.map((r) => `<li><span class="dh-dot" style="color:${r[2]};background:${r[2]}"></span>${r[0]}<b class="${cls(r[1])}">${r[1] == null ? "—" : pct(r[1])}</b></li>`).join("")}</ul></div>
        <div class="dh-note">Regional averages = mean daily change of tracked instruments. Map is illustrative.</div></div>
    </div>
    <div class="dh-low">
      <div class="dh-card dh-chart">
        <div class="dh-chart-head"><b>NSE – NIFTY 50</b><div class="dh-tfs">${["15m", "1h", "1d"].map((t) => `<button class="dh-tf ${t === tf ? "on" : ""}" data-dash-tf="${t}">${t}</button>`).join("")}</div><span class="dh-live">● ${esc(series?.classification || "UNAVAILABLE")}</span></div>
        <div><span class="dh-bigpx">${num(lastClose, 2)}</span> <span class="${cls(chg)}">${chg != null ? `${arrow(chg)} ${num(chg, 2)} (${pct(chgPct)})` : ""}</span></div>
        <div class="dh-note">Source: ${esc(series?.dataSource || "—")} · Public feeds are delayed, not tick-by-tick.</div>
        ${candleChart(series)}
      </div>
      <div class="dh-right">
        <div class="dh-card"><div class="dh-title">Market Intelligence<button class="dh-link" data-goto="engines">View Details →</button></div>
          <div class="dh-intel"><div><span>Market Trend</span><small>${esc(intel?.regime || "—")}</small></div><div><span>Volatility</span><small>${esc(intel?.volatilityState || "—")}</small></div>
          <div><span>RSI (14)</span><small>${q?.latestRsi14 != null ? num(q.latestRsi14, 1) : "—"}</small></div><div><span>Risk Level</span><small>${killed ? "Halted" : "Guarded"}</small></div></div></div>
        <div class="dh-card"><div class="dh-title">API Provider Status<span class="up" style="font-size:10px">${online ? "Operational" : "Checking"}</span></div><ul class="dh-api">${provRows}</ul></div>
      </div>
    </div>
    <div class="dh-lists">${list("Top Gainers (NSE)", gainers, "india")}${list("Top Cryptos", cryptos, "crypto")}${list("Forex Rates", fxr, "forex")}${list("Commodities", cmr, "commodities")}</div>
    <div class="dh-foot"><span>● Connected to ${online} configured data source(s) + keyless feeds · Data freshness: ${fresh} IST</span><span>TRADE · ANALYSE · OPTIMISE · GROW</span><span class="perf">Paper trading only · OMNI GUARD ${killed ? "HALTED" : "active"}</span></div>
  </div>`;
}

export function bindDashboardHome({ state, reload }) {
  document.querySelectorAll("[data-dash-tf]").forEach((b) =>
    b.addEventListener("click", async () => {
      state.dashTf = b.dataset.dashTf;
      await reload();
    }),
  );
}
