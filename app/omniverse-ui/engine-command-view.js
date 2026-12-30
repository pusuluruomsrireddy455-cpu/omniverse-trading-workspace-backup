/**
 * OMNIVERSE INTELLIGENCE COMMAND — Eight-Engine Command Centre UI
 * Matches the futuristic 16:9 emerald/cyan metallic command reference while
 * wiring EVERY indicator, bot state, market quote, gauge, log, and control
 * button to real authenticated /api/omniverse/* backend endpoints.
 */

const OFFICIAL_LOGO_URL = "/assets/aistudio/8A34F132-3E14-4944-B782-A08332D2AA70_b13f83e8.png";

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const CUR_SYMBOL = { INR: "₹", USD: "$", EUR: "€", GBP: "£", JPY: "¥", USDT: "$" };

function fmtNum(n, digits = 2) {
  const num = Number(n);
  if (!Number.isFinite(num)) return "—";
  return num.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function fmtPrice(item) {
  if (!item || !(Number(item.price) > 0)) return "UNAVAILABLE";
  const digits = item.marketClass === "FOREX" ? 4 : 2;
  const sym = CUR_SYMBOL[item.currency] ?? "";
  return `${sym}${fmtNum(item.price, digits)}`;
}

function fmtPct(val, withSign = false) {
  const num = Number(val);
  if (!Number.isFinite(num)) return "—";
  const sign = withSign && num > 0 ? "+" : "";
  return `${sign}${num.toFixed(2)}%`;
}

function fmtTime(ts) {
  if (!ts) return "—";
  try {
    return new Date(ts).toISOString().slice(11, 19);
  } catch {
    return "—";
  }
}

function fmtRelativeAge(ts) {
  if (!ts) return "—";
  const diffSec = Math.max(0, Math.round((Date.now() - Number(ts)) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  return `${Math.floor(diffSec / 3600)}h ago`;
}

/**
 * Visual profile & distinct cybernetic geometry for all 8 real backend engines (E1–E8).
 */
const ENGINE_BOT_PROFILES = {
  OMNI_DATA: {
    posClass: "pos-e1",
    accent: "#00f59b",
    secondary: "#13d9b8",
    shortLabel: "OMNI DATA",
    visorStyle: "sensor-twin",
    crestStyle: "antenna-crown",
    blinkDur: "4.6s",
    blinkDelay: "0.2s",
    swayDur: "6.4s",
    swayDelay: "0s",
    orbitDur: "11s",
    pulseDur: "3.4s",
    pulseDelay: "0.1s",
    wirePath: "M 328 96 L 372 96 L 392 152",
  },
  OMNI_INTELLIGENCE: {
    posClass: "pos-e2",
    accent: "#00d4ff",
    secondary: "#3bf2ff",
    shortLabel: "OMNI INTEL",
    visorStyle: "neural-bar",
    crestStyle: "tri-fin",
    blinkDur: "5.2s",
    blinkDelay: "1.1s",
    swayDur: "7.1s",
    swayDelay: "0.7s",
    orbitDur: "13s",
    pulseDur: "3.9s",
    pulseDelay: "0.6s",
    wirePath: "M 225 182 L 320 182 L 348 214",
  },
  OMNI_QUANT: {
    posClass: "pos-e3",
    accent: "#ffb830",
    secondary: "#ffd86b",
    shortLabel: "OMNI QUANT",
    visorStyle: "hex-optics",
    crestStyle: "angular-ridge",
    blinkDur: "4.1s",
    blinkDelay: "2.0s",
    swayDur: "5.9s",
    swayDelay: "1.4s",
    orbitDur: "10s",
    pulseDur: "3.2s",
    pulseDelay: "1.1s",
    wirePath: "M 225 298 L 320 298 L 348 266",
  },
  OMNI_PREDICT: {
    posClass: "pos-e4",
    accent: "#2ce6d6",
    secondary: "#7ef7ec",
    shortLabel: "OMNI PREDICT",
    visorStyle: "prism-eyes",
    crestStyle: "halo-arc",
    blinkDur: "5.6s",
    blinkDelay: "0.7s",
    swayDur: "6.8s",
    swayDelay: "2.1s",
    orbitDur: "12.5s",
    pulseDur: "3.8s",
    pulseDelay: "1.6s",
    wirePath: "M 328 384 L 372 384 L 392 328",
  },
  OMNI_BACKTEST: {
    posClass: "pos-e5",
    accent: "#b975ff",
    secondary: "#d9b3ff",
    shortLabel: "OMNI BACKTEST",
    visorStyle: "chrono-slit",
    crestStyle: "dual-horn",
    blinkDur: "4.9s",
    blinkDelay: "1.6s",
    swayDur: "6.6s",
    swayDelay: "0.4s",
    orbitDur: "11.8s",
    pulseDur: "3.5s",
    pulseDelay: "0.4s",
    wirePath: "M 512 96 L 468 96 L 448 152",
  },
  OMNI_GUARD: {
    posClass: "pos-e6",
    accent: "#ff5468",
    secondary: "#00f59b",
    shortLabel: "OMNI GUARD",
    visorStyle: "sentinel-v",
    crestStyle: "shield-helm",
    blinkDur: "5.8s",
    blinkDelay: "2.4s",
    swayDur: "7.4s",
    swayDelay: "1.2s",
    orbitDur: "14s",
    pulseDur: "3.1s",
    pulseDelay: "0.9s",
    wirePath: "M 615 182 L 520 182 L 492 214",
  },
  OMNI_EXECUTE: {
    posClass: "pos-e7",
    accent: "#38bdf8",
    secondary: "#7dd3fc",
    shortLabel: "OMNI EXECUTE",
    visorStyle: "tactical-twin",
    crestStyle: "blade-crest",
    blinkDur: "4.3s",
    blinkDelay: "0.5s",
    swayDur: "6.1s",
    swayDelay: "1.8s",
    orbitDur: "9.8s",
    pulseDur: "3.3s",
    pulseDelay: "1.3s",
    wirePath: "M 615 298 L 520 298 L 492 266",
  },
  OMNI_PERFORMANCE: {
    posClass: "pos-e8",
    accent: "#d4ff33",
    secondary: "#f0ff8f",
    shortLabel: "OMNI PERF",
    visorStyle: "telemetry-eyes",
    crestStyle: "crown-plate",
    blinkDur: "5.0s",
    blinkDelay: "1.9s",
    swayDur: "6.9s",
    swayDelay: "0.9s",
    orbitDur: "12s",
    pulseDur: "3.7s",
    pulseDelay: "1.9s",
    wirePath: "M 512 384 L 468 384 L 448 328",
  },
};

const MARKET_TAB_CONFIG = {
  INR: { label: "INR", assetClass: "NSE_BSE", fallbackSymbols: ["NIFTY50", "BANKNIFTY", "RELIANCE.NS", "TCS.NS"] },
  US: { label: "US", assetClass: "INTL_EQUITIES", fallbackSymbols: ["SPX500", "AAPL", "MSFT", "NVDA"] },
  CRYPTO: { label: "CRYPTO", assetClass: "CRYPTO", fallbackSymbols: ["BTC/USDT", "ETH/USDT", "SOL/USDT", "BNB/USDT"] },
  FOREX: { label: "FOREX", assetClass: "FOREX", fallbackSymbols: ["EUR/USD", "GBP/USD", "USD/JPY", "USD/INR"] },
};

/**
 * Renders a unique, metallic, animated humanoid robotic AI face SVG per engine.
 */
function renderHumanoidBotSvg(engine, profile, isInactive) {
  const accent = isInactive ? "#6e8880" : profile.accent;
  const secondary = isInactive ? "#4a5d58" : profile.secondary;
  const uid = esc(engine.code.toLowerCase());

  let crestMarkup = "";
  switch (profile.crestStyle) {
    case "antenna-crown":
      crestMarkup = `
        <path d="M36 14 L50 8 L64 14 L60 22 L40 22 Z" fill="url(#ec-metal-${uid})" stroke="${accent}" stroke-width="1.2"/>
        <line x1="50" y1="8" x2="50" y2="20" stroke="${accent}" stroke-width="1.4"/>
      `;
      break;
    case "tri-fin":
      crestMarkup = `
        <path d="M33 18 L43 10 L50 14 L57 10 L67 18" fill="none" stroke="${accent}" stroke-width="1.5"/>
        <circle cx="50" cy="18" r="2.6" fill="${accent}"/>
      `;
      break;
    case "angular-ridge":
      crestMarkup = `
        <polygon points="41,11 59,11 65,21 35,21" fill="url(#ec-metal-${uid})" stroke="${accent}" stroke-width="1.2"/>
        <path d="M44 16 H56" stroke="${accent}" stroke-width="1.6"/>
      `;
      break;
    case "halo-arc":
      crestMarkup = `
        <path d="M31 20 Q50 5 69 20" fill="none" stroke="${accent}" stroke-width="1.6"/>
        <polygon points="50,12 54,19 46,19" fill="${accent}"/>
      `;
      break;
    case "dual-horn":
      crestMarkup = `
        <path d="M30 22 L35 10 L44 18 M70 22 L65 10 L56 18" fill="none" stroke="${accent}" stroke-width="1.5"/>
        <rect x="46" y="14" width="8" height="4" rx="1" fill="${accent}"/>
      `;
      break;
    case "shield-helm":
      crestMarkup = `
        <path d="M34 15 L50 8 L66 15 L63 24 L50 20 L37 24 Z" fill="url(#ec-metal-${uid})" stroke="${accent}" stroke-width="1.4"/>
        <path d="M50 11 L53 16 L50 19 L47 16 Z" fill="${secondary}"/>
      `;
      break;
    case "blade-crest":
      crestMarkup = `
        <path d="M38 19 L50 7 L62 19" fill="url(#ec-metal-${uid})" stroke="${accent}" stroke-width="1.4"/>
        <line x1="44" y1="18" x2="56" y2="18" stroke="${secondary}" stroke-width="1.4"/>
      `;
      break;
    default:
      crestMarkup = `
        <path d="M34 17 L42 11 L50 15 L58 11 L66 17 L62 23 L38 23 Z" fill="url(#ec-metal-${uid})" stroke="${accent}" stroke-width="1.2"/>
      `;
      break;
  }

  let eyesMarkup = "";
  switch (profile.visorStyle) {
    case "neural-bar":
      eyesMarkup = `
        <g class="ec-bot-eye-glow">
          <path d="M33 44 L45 45 L44 49 L34 48 Z" fill="${accent}" filter="url(#ec-glow-${uid})"/>
          <path d="M67 44 L55 45 L56 49 L66 48 Z" fill="${accent}" filter="url(#ec-glow-${uid})"/>
          <line x1="45" y1="47" x2="55" y2="47" stroke="${secondary}" stroke-width="1" opacity="0.8"/>
        </g>
      `;
      break;
    case "hex-optics":
      eyesMarkup = `
        <g class="ec-bot-eye-glow">
          <polygon points="33,46 37,43 44,44 45,48 38,49" fill="${accent}" filter="url(#ec-glow-${uid})"/>
          <polygon points="67,46 63,43 56,44 55,48 62,49" fill="${accent}" filter="url(#ec-glow-${uid})"/>
        </g>
      `;
      break;
    case "sentinel-v":
      eyesMarkup = `
        <g class="ec-bot-eye-glow">
          <polygon points="32,42 46,46 44,50 34,47" fill="${accent}" filter="url(#ec-glow-${uid})"/>
          <polygon points="68,42 54,46 56,50 66,47" fill="${accent}" filter="url(#ec-glow-${uid})"/>
        </g>
      `;
      break;
    case "chrono-slit":
      eyesMarkup = `
        <g class="ec-bot-eye-glow">
          <rect x="33" y="44" width="12" height="4.2" rx="2" fill="${accent}" filter="url(#ec-glow-${uid})"/>
          <rect x="55" y="44" width="12" height="4.2" rx="2" fill="${accent}" filter="url(#ec-glow-${uid})"/>
          <circle cx="39" cy="46.1" r="1.1" fill="#ffffff"/>
          <circle cx="61" cy="46.1" r="1.1" fill="#ffffff"/>
        </g>
      `;
      break;
    default:
      eyesMarkup = `
        <g class="ec-bot-eye-glow">
          <path d="M33 45 Q39 41.5 45 45.5 Q39 49.5 33 45 Z" fill="${accent}" filter="url(#ec-glow-${uid})"/>
          <path d="M67 45 Q61 41.5 55 45.5 Q61 49.5 67 45 Z" fill="${accent}" filter="url(#ec-glow-${uid})"/>
          <circle cx="39" cy="45.5" r="1.2" fill="#ffffff"/>
          <circle cx="61" cy="45.5" r="1.2" fill="#ffffff"/>
        </g>
      `;
      break;
  }

  return `
    <svg class="ec-bot-svg" viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <linearGradient id="ec-metal-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#334c49"/>
          <stop offset="48%" stop-color="#172826"/>
          <stop offset="100%" stop-color="#0a1413"/>
        </linearGradient>
        <linearGradient id="ec-face-${uid}" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stop-color="#415b58"/>
          <stop offset="52%" stop-color="#1d302d"/>
          <stop offset="100%" stop-color="#0c1715"/>
        </linearGradient>
        <filter id="ec-glow-${uid}" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="1.8" result="blur"/>
          <feMerge>
            <feMergeNode in="blur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      </defs>

      <!-- Robotic shoulders & neck conduits -->
      <path d="M22 92 L30 76 L40 73 L60 73 L70 76 L78 92 Z" fill="url(#ec-metal-${uid})" stroke="${accent}" stroke-width="1.1" opacity="0.9"/>
      <path d="M40 70 V84 M50 72 V88 M60 70 V84" stroke="${accent}" stroke-width="1.2" opacity="0.7"/>

      <!-- Ear / Audio Receiver Nodes -->
      <rect x="20" y="40" width="6" height="16" rx="2" fill="url(#ec-metal-${uid})" stroke="${accent}" stroke-width="1.1"/>
      <rect x="74" y="40" width="6" height="16" rx="2" fill="url(#ec-metal-${uid})" stroke="${accent}" stroke-width="1.1"/>
      <circle cx="23" cy="48" r="1.4" fill="${accent}"/>
      <circle cx="77" cy="48" r="1.4" fill="${accent}"/>

      <!-- Sculpted Humanoid Cranium & Jawline -->
      <path d="M27 36 C27 21 37 15 50 15 C63 15 73 21 73 36 L71 57 L62 71 L50 75 L38 71 L29 57 Z"
            fill="url(#ec-face-${uid})" stroke="${accent}" stroke-width="1.4"/>

      <!-- Metallic Brow & Cheekbone Seam Lines -->
      <path d="M31 35 L43 39 L50 37 L57 39 L69 35" fill="none" stroke="${secondary}" stroke-width="1" opacity="0.72"/>
      <path d="M30 53 L39 58 L44 69 M70 53 L61 58 L56 69" fill="none" stroke="${accent}" stroke-width="0.9" opacity="0.58"/>
      <path d="M50 37 V56" stroke="${accent}" stroke-width="0.85" opacity="0.55"/>

      <!-- Distinct Helmet Crest -->
      ${crestMarkup}

      <!-- Eye Socket Recesses -->
      <path d="M31 43 L46 43.5 L45 50 L32 49 Z" fill="#040a09" opacity="0.9"/>
      <path d="M69 43 L54 43.5 L55 50 L68 49 Z" fill="#040a09" opacity="0.9"/>

      <!-- Independently Animated Glowing Eyes -->
      ${eyesMarkup}

      <!-- Synthesized Vocal Plate / Chin Accent -->
      <path d="M43 62 H57" stroke="${accent}" stroke-width="1.3" stroke-linecap="round" opacity="0.82"/>
      <path d="M46 66 H54" stroke="${secondary}" stroke-width="1" stroke-linecap="round" opacity="0.62"/>
    </svg>
  `;
}

function renderMiniSparkline(item) {
  const vals = [item?.previousClose, item?.open, item?.low, item?.high, item?.price]
    .map((v) => Number(v))
    .filter((v) => Number.isFinite(v) && v > 0);
  if (vals.length < 2) {
    return `<svg class="ec-sparkline" viewBox="0 0 64 24" aria-hidden="true"><line x1="2" y1="12" x2="62" y2="12" stroke="rgba(132,171,160,0.35)" stroke-dasharray="3 3" stroke-width="1.2"/></svg>`;
  }
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = Math.max(1e-9, max - min);
  const up = Number(item?.changePct ?? 0) >= 0;
  const stroke = up ? "#00f59b" : "#ff5a6e";
  const pts = vals
    .map((v, i) => `${((i / (vals.length - 1)) * 60 + 2).toFixed(1)},${(21 - ((v - min) / span) * 17).toFixed(1)}`)
    .join(" ");
  return `<svg class="ec-sparkline" viewBox="0 0 64 24" aria-hidden="true">
    <polyline fill="none" stroke="${stroke}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/>
  </svg>`;
}

function renderEquitySparkChart(equityHistory, currentEquity) {
  const ptsArr = Array.isArray(equityHistory) && equityHistory.length >= 2
    ? equityHistory.map((p) => Number(p.equityUsd ?? p.equity ?? 0)).filter((v) => Number.isFinite(v) && v > 0)
    : Number.isFinite(Number(currentEquity)) && Number(currentEquity) > 0
    ? [Number(currentEquity), Number(currentEquity)]
    : [];

  if (ptsArr.length < 2) {
    return `<svg viewBox="0 0 240 82" aria-hidden="true">
      <line x1="8" y1="41" x2="232" y2="41" stroke="rgba(0,245,155,0.35)" stroke-dasharray="4 4" stroke-width="1.5"/>
      <text x="120" y="34" text-anchor="middle" fill="#7ca89b" font-size="10" font-family="JetBrains Mono, monospace">NO PAPER TRADES YET</text>
    </svg>`;
  }

  const min = Math.min(...ptsArr);
  const max = Math.max(...ptsArr);
  const span = Math.max(1e-6, max - min);
  const up = ptsArr[ptsArr.length - 1] >= ptsArr[0];
  const stroke = up ? "#00f59b" : "#ff5468";
  const coords = ptsArr.map((v, i) => {
    const x = 6 + (i / (ptsArr.length - 1)) * 228;
    const y = span < 1e-4 ? 42 : 70 - ((v - min) / span) * 56;
    return [x, y];
  });
  const poly = coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `6,78 ${poly} 234,78`;

  return `<svg viewBox="0 0 240 82" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="ec-perf-fill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${stroke}" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="${stroke}" stop-opacity="0.02"/>
      </linearGradient>
    </defs>
    <polygon points="${area}" fill="url(#ec-perf-fill)"/>
    <polyline fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${poly}"/>
  </svg>`;
}

function renderCircularGauge(pctVal, label, tone = "ok") {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(Number(pctVal)) ? Number(pctVal) : 0));
  const radius = 38;
  const circ = 2 * Math.PI * radius;
  const offset = circ * (1 - clamped / 100);
  const toneCls = tone === "err" ? "err" : tone === "warn" ? "warn" : "";
  return `
    <div class="ec-gauge-box">
      <svg class="ec-gauge-svg" viewBox="0 0 94 94" aria-hidden="true">
        <circle class="ec-gauge-track" cx="47" cy="47" r="${radius}"></circle>
        <circle class="ec-gauge-arc ${toneCls}" cx="47" cy="47" r="${radius}"
                stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"></circle>
      </svg>
      <div class="ec-gauge-center">
        <span class="ec-gauge-num">${Math.round(clamped)}%</span>
        ${label ? `<span class="ec-gauge-lbl">${esc(label)}</span>` : ""}
      </div>
    </div>
  `;
}

function classifyEngineUiState(engine) {
  const op = engine?.operationalState || (engine?.status === "OFFLINE" ? "OFFLINE" : engine?.status === "DEGRADED" ? "DEGRADED" : "RUNNING");
  if (op === "STOPPED") {
    return { cls: "is-stopped", text: "Stopped", badgeCls: "muted", wireCls: "state-stopped", active: false };
  }
  if (op === "OFFLINE" || engine?.status === "OFFLINE") {
    return { cls: "is-offline", text: "Offline", badgeCls: "err", wireCls: "state-offline", active: false };
  }
  if (op === "DEGRADED" || engine?.status === "DEGRADED") {
    return { cls: "is-degraded", text: "Degraded", badgeCls: "warn", wireCls: "state-degraded", active: true };
  }
  return { cls: "is-active", text: "Active", badgeCls: "", wireCls: "state-active", active: true };
}

function getStatusValClass(val) {
  const up = String(val || "").toUpperCase();
  if (["ONLINE", "CONNECTED", "ACTIVE", "ARMED", "RUNNING", "NOMINAL"].includes(up)) return "ok";
  if (["DEGRADED", "PAUSED", "WARNING", "STALE", "DELAYED"].includes(up)) return "warn";
  return "err";
}

/**
 * Loads all real backend datasets for the Eight-Engine Command Centre.
 */
export async function loadEngineCommandData(state, api) {
  const mode = encodeURIComponent(state.dataMode || "auto");
  const get = (url) => api(url).catch(() => null);
  const [cmdCentre, inr, us, crypto, fx, eventsRes, perfRes] = await Promise.all([
    get("/api/omniverse/engines/command-centre"),
    get(`/api/omniverse/global/overview?assetClass=NSE_BSE&mode=${mode}`),
    get(`/api/omniverse/global/overview?assetClass=INTL_EQUITIES&mode=${mode}`),
    get(`/api/omniverse/global/overview?assetClass=CRYPTO&mode=${mode}`),
    get(`/api/omniverse/global/overview?assetClass=FOREX&mode=${mode}`),
    get("/api/omniverse/events"),
    get("/api/omniverse/performance"),
  ]);

  if (cmdCentre) {
    state.enginesOverview = cmdCentre;
    state.engineCommandCentre = cmdCentre;
  }
  if (perfRes) {
    state.performance = perfRes;
  }
  if (eventsRes?.events) {
    state.events = eventsRes.events;
  }
  state.ecMarketTab = state.ecMarketTab || "INR";
  state.ecMarkets = {
    INR: inr?.items || [],
    US: us?.items || [],
    CRYPTO: crypto?.items || [],
    FOREX: fx?.items || [],
    fetchedAt: Date.now(),
  };
}

function renderMarketOverviewPanel(state) {
  const activeTab = state.ecMarketTab || "INR";
  const bucket = state.ecMarkets?.[activeTab] || [];
  const rows = bucket.slice(0, 4);
  const provSet = Array.from(new Set(rows.map((r) => r.provenance).filter(Boolean)));
  const provText = provSet.length ? provSet.join(" / ") : "UNAVAILABLE";

  return `
    <section class="ec-panel">
      <div class="ec-panel-head">
        <h2 class="ec-panel-title"><span class="ec-panel-dot"></span>MARKET OVERVIEW</h2>
        <span class="ec-market-prov">${esc(provText)}</span>
      </div>
      <div class="ec-market-tabs" role="tablist" aria-label="Market class tabs">
        ${Object.keys(MARKET_TAB_CONFIG)
          .map(
            (key) => `<button type="button" role="tab" aria-selected="${activeTab === key}" class="ec-market-tab ${
              activeTab === key ? "active" : ""
            }" data-ec-market-tab="${key}">${key}</button>`,
          )
          .join("")}
      </div>
      <div class="ec-market-list">
        ${
          rows.length
            ? rows
                .map((it) => {
                  const chg = Number(it.change ?? 0);
                  const chgPct = Number(it.changePct ?? 0);
                  const hasPrice = Number(it.price) > 0;
                  const dirCls = !hasPrice ? "flat" : chgPct > 0 ? "up" : chgPct < 0 ? "down" : "flat";
                  const arrow = !hasPrice ? "•" : chgPct > 0 ? "▲" : chgPct < 0 ? "▼" : "•";
                  return `
                    <div class="ec-market-row">
                      <div>
                        <div class="ec-market-row-head">
                          <span class="ec-market-sym" title="${esc(it.displayName || it.symbol)}">${esc(it.displayName || it.symbol)}</span>
                        </div>
                        <div class="ec-market-price">${esc(fmtPrice(it))}</div>
                        <div class="ec-market-sub">
                          <span class="ec-market-chg ${dirCls}">${arrow} ${hasPrice ? `${chg >= 0 ? "+" : ""}${fmtNum(chg, it.marketClass === "FOREX" ? 4 : 2)} (${fmtPct(chgPct, true)})` : esc(it.provenance || "UNAVAILABLE")}</span>
                        </div>
                      </div>
                      ${renderMiniSparkline(it)}
                    </div>
                  `;
                })
                .join("")
            : `<div class="muted" style="font-size:11px;padding:12px 4px;">Market quotes currently unavailable for ${esc(activeTab)}. Verify provider connectivity in API Centre.</div>`
        }
      </div>
      <div class="ec-market-foot">
        <span>SRC: ${esc(rows[0]?.provider || "UNAVAILABLE")}</span>
        <span>${state.ecMarkets?.fetchedAt ? fmtTime(state.ecMarkets.fetchedAt) + " UTC" : "—"}</span>
      </div>
    </section>
  `;
}

function renderSystemStatusPanel(cmd) {
  const sys = cmd?.systemStatus || {
    backend: "OFFLINE",
    database: "OFFLINE",
    dataFeeds: "OFFLINE",
    riskEngine: "OFFLINE",
    omniGuard: "OFFLINE",
  };
  const rows = [
    { label: "Backend", val: sys.backend },
    { label: "Database", val: sys.database },
    { label: "Data Feeds", val: sys.dataFeeds },
    { label: "Risk Engine", val: sys.riskEngine },
    { label: "OMNI Guard", val: sys.omniGuard },
  ];
  const anyIssue = rows.some((r) => getStatusValClass(r.val) !== "ok");
  return `
    <section class="ec-panel">
      <div class="ec-panel-head">
        <h2 class="ec-panel-title"><span class="ec-panel-dot ${anyIssue ? "amber" : ""}"></span>SYSTEM STATUS</h2>
        <span class="ec-market-prov">${sys.uptimeSec != null ? `UP ${Math.floor(sys.uptimeSec / 60)}m` : "—"}</span>
      </div>
      <div class="ec-status-list">
        ${rows
          .map((r) => {
            const cls = getStatusValClass(r.val);
            const dotCls = cls === "ok" ? "" : cls === "warn" ? "amber" : "crimson";
            return `
              <div class="ec-status-item">
                <span class="ec-status-left"><span class="ec-panel-dot ${dotCls}"></span>${esc(r.label)}</span>
                <span class="ec-status-val ${cls}">${esc(r.val)}</span>
              </div>
            `;
          })
          .join("")}
      </div>
    </section>
  `;
}

function renderLivePerformancePanel(state) {
  const perf = state.performance;
  const pf = state.portfolio;
  const s = perf?.summary;
  const retPct = Number(s?.totalReturnPct ?? 0);
  const tradesCount = Number(s?.totalExecutions ?? pf?.trades?.length ?? 0);
  const equityHistory = perf?.equityHistory || pf?.equityHistory || [];
  const pctCls = tradesCount === 0 ? "flat" : retPct > 0 ? "" : retPct < 0 ? "down" : "flat";
  const arrow = retPct > 0 ? "▲" : retPct < 0 ? "▼" : "•";

  return `
    <section class="ec-panel">
      <div class="ec-panel-head">
        <h2 class="ec-panel-title"><span class="ec-panel-dot"></span>LIVE PERFORMANCE</h2>
        <span class="ec-market-prov">PAPER</span>
      </div>
      <div class="ec-perf-chart-wrap">
        ${renderEquitySparkChart(equityHistory, s?.equityUsd ?? pf?.equityUsd)}
      </div>
      <div class="ec-perf-big">
        <span class="ec-perf-pct ${pctCls}">${fmtPct(retPct, true)} ${arrow}</span>
        <div class="ec-perf-sub">
          <div>${tradesCount} paper fills</div>
          <div>Eq $${fmtNum(s?.equityUsd ?? pf?.equityUsd ?? 100000, 0)}</div>
        </div>
      </div>
    </section>
  `;
}

function renderRiskMetricsPanel(state) {
  const pf = state.portfolio;
  const risk = state.risk;
  const exposurePct = Number(pf?.exposurePct ?? 0);
  const maxExpLimit = Number(risk?.limits?.maxPortfolioExposurePct ?? 80);
  const riskUtilPct = maxExpLimit > 0 ? Math.min(100, (exposurePct / maxExpLimit) * 100) : 0;
  const drawdownPct = Number(pf?.drawdownPct ?? 0);
  const maxDdLimit = Number(risk?.limits?.maxDrawdownPct ?? 15);
  const dailyPnl = Number(pf?.dailyRealizedPnlUsd ?? 0);
  const killEngaged = Boolean(risk?.killSwitch?.engaged);
  const riskTone = killEngaged || riskUtilPct >= 85 ? "err" : riskUtilPct >= 55 ? "warn" : "ok";
  const riskLbl = killEngaged ? "Halted" : riskUtilPct >= 85 ? "High" : riskUtilPct >= 55 ? "Elevated" : "Optimal";

  return `
    <section class="ec-panel">
      <div class="ec-panel-head">
        <h2 class="ec-panel-title"><span class="ec-panel-dot ${riskTone === "err" ? "crimson" : riskTone === "warn" ? "amber" : ""}"></span>RISK METRICS</h2>
        <span class="ec-market-prov">${killEngaged ? "KILL SWITCH" : "GUARDED"}</span>
      </div>
      <div class="ec-risk-grid">
        ${renderCircularGauge(riskUtilPct, `Risk (${riskLbl})`, riskTone)}
        <div class="ec-risk-stats">
          <div>
            <div class="ec-risk-stat-label">Max Drawdown</div>
            <div class="ec-risk-stat-val ${drawdownPct > 0 ? "crimson" : ""}">-${drawdownPct.toFixed(2)}%</div>
            <div class="ec-market-prov">Limit -${maxDdLimit}%</div>
          </div>
          <div>
            <div class="ec-risk-stat-label">Daily Realized P&amp;L</div>
            <div class="ec-risk-stat-val">${dailyPnl >= 0 ? "+" : "-"}$${fmtNum(Math.abs(dailyPnl), 2)}</div>
            <div class="ec-market-prov">Exposure ${exposurePct.toFixed(1)}%</div>
          </div>
        </div>
      </div>
    </section>
  `;
}

function renderTradingModePanel(cmd) {
  const tm = cmd?.tradingMode || { label: "PAPER TRADING ONLY", detail: "Real Money Trading Disabled" };
  return `
    <section class="ec-panel">
      <div class="ec-panel-head">
        <h2 class="ec-panel-title"><span class="ec-panel-dot"></span>TRADING MODE</h2>
        <span class="ec-market-prov">LOCKED</span>
      </div>
      <div class="ec-mode-box">
        <div class="ec-mode-lock-icon" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <rect x="4" y="11" width="16" height="10" rx="2"/>
            <path d="M8 11V7a4 4 0 0 1 8 0v4"/>
          </svg>
        </div>
        <div>
          <div class="ec-mode-title">${esc(tm.label)}</div>
          <div class="ec-mode-sub">${esc(tm.detail)}</div>
        </div>
      </div>
    </section>
  `;
}

function renderCenterIntelligenceHub(cmd) {
  const engines = cmd?.engines || [];
  const healthyCount = Number(cmd?.healthyCount ?? 0);
  const totalCount = Number(cmd?.engineCount ?? 8);
  const healthBadgeCls = healthyCount === totalCount && !cmd?.killSwitchEngaged ? "" : healthyCount >= 5 ? "warn" : "err";

  return `
    <section class="ec-hub-stage" aria-label="Eight-Engine Holographic Intelligence Network">
      <!-- Interconnected glowing circuit conduits & traveling energy particles -->
      <svg class="ec-network-svg" viewBox="0 0 840 480" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <filter id="ec-wire-glow-filter" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.5" result="blur"/>
            <feMerge>
              <feMergeNode in="blur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>
        ${engines
          .map((eng, i) => {
            const prof = ENGINE_BOT_PROFILES[eng.id] || ENGINE_BOT_PROFILES.OMNI_DATA;
            const ui = classifyEngineUiState(eng);
            const pathId = `ec-wire-path-${eng.code.toLowerCase()}`;
            const dur = (2.4 + (i % 4) * 0.45).toFixed(2);
            const stroke = ui.active ? prof.accent : "#5b736c";
            return `
              <path class="ec-wire-base" d="${prof.wirePath}" />
              <path id="${pathId}" class="ec-wire-glow ${ui.wireCls}" d="${prof.wirePath}" stroke="${stroke}" filter="url(#ec-wire-glow-filter)"/>
              ${
                ui.active
                  ? `<circle r="3.2" fill="${prof.accent}" filter="url(#ec-wire-glow-filter)">
                       <animateMotion dur="${dur}s" repeatCount="indefinite" keyPoints="0;1" keyTimes="0;1">
                         <mpath href="#${pathId}"/>
                       </animateMotion>
                     </circle>`
                  : ""
              }
            `;
          })
          .join("")}
      </svg>

      <!-- Central Glowing Holographic Globe with Official OMNIVERSE TRADING Logo -->
      <div class="ec-globe-core" title="OMNIVERSE TRADING Central Intelligence Hub">
        <div class="ec-globe-ring" aria-hidden="true"></div>
        <div class="ec-globe-ring-outer" aria-hidden="true"></div>
        <svg class="ec-globe-svg" viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="92" fill="none" stroke="rgba(0,245,155,0.45)" stroke-width="1"/>
          <ellipse cx="100" cy="100" rx="92" ry="30" fill="none" stroke="rgba(0,245,155,0.28)" stroke-width="0.9"/>
          <ellipse cx="100" cy="100" rx="92" ry="62" fill="none" stroke="rgba(0,245,155,0.22)" stroke-width="0.9"/>
          <g class="ec-globe-meridian">
            <ellipse cx="100" cy="100" rx="34" ry="92" fill="none" stroke="rgba(34,227,255,0.34)" stroke-width="0.9"/>
            <ellipse cx="100" cy="100" rx="66" ry="92" fill="none" stroke="rgba(0,245,155,0.28)" stroke-width="0.9"/>
          </g>
          <line x1="8" y1="100" x2="192" y2="100" stroke="rgba(0,245,155,0.26)" stroke-width="0.8"/>
          <line x1="100" y1="8" x2="100" y2="192" stroke="rgba(0,245,155,0.26)" stroke-width="0.8"/>
        </svg>
        <div class="ec-globe-logo-wrap">
          <img
            src="${OFFICIAL_LOGO_URL}"
            alt="OMNIVERSE TRADING Official Logo"
            class="ec-globe-logo-img"
            referrerpolicy="no-referrer"
          />
          <span class="ec-globe-caption">OMNIVERSE TRADING</span>
          <span class="ec-globe-health-badge ${healthBadgeCls}">${healthyCount}/${totalCount} ONLINE</span>
        </div>
      </div>

      <!-- Eight Independently Animated Humanoid AI Bot Nodes (E1–E8) -->
      <div class="ec-bots-layer">
        ${engines
          .map((eng) => {
            const prof = ENGINE_BOT_PROFILES[eng.id] || ENGINE_BOT_PROFILES.OMNI_DATA;
            const ui = classifyEngineUiState(eng);
            const latencyText =
              eng.lastLatencyMs != null
                ? `${eng.lastLatencyMs}ms`
                : eng.avgLatencyMs != null
                ? `${eng.avgLatencyMs}ms`
                : "Ready";
            const styleVars = `--bot-accent:${prof.accent};--blink-dur:${prof.blinkDur};--blink-delay:${prof.blinkDelay};--sway-dur:${prof.swayDur};--sway-delay:${prof.swayDelay};--orbit-dur:${prof.orbitDur};--pulse-dur:${prof.pulseDur};--pulse-delay:${prof.pulseDelay};`;

            return `
              <button
                type="button"
                class="ec-bot-node ${prof.posClass} ${ui.cls} ${eng.criticalProtected ? "is-protected" : ""}"
                style="${styleVars}"
                data-ec-open-engine="${esc(eng.id)}"
                aria-label="Inspect and control ${esc(eng.code)} ${esc(eng.name)} — ${esc(ui.text)}"
              >
                <div class="ec-bot-avatar">
                  ${renderHumanoidBotSvg(eng, prof, !ui.active)}
                  ${eng.criticalProtected ? `<span class="ec-bot-shield-badge" title="Mandatory safety engine — protected from shutdown">🛡</span>` : ""}
                </div>
                <div class="ec-bot-card">
                  <div class="ec-bot-title">${esc(eng.code)} · ${esc(prof.shortLabel)}</div>
                  <div class="ec-bot-state ${ui.badgeCls}">
                    <span class="ec-bot-state-dot"></span>
                    <span>${esc(ui.text)}</span>
                  </div>
                  <div class="ec-bot-latency">
                    <span class="ec-bot-latency-tri">▲</span>
                    <span>Latency: ${esc(latencyText)}</span>
                  </div>
                </div>
              </button>
            `;
          })
          .join("")}
      </div>
    </section>
  `;
}

function renderBottomActivityPanel(state) {
  const events = (state.events || []).slice(0, 6);
  return `
    <section class="ec-panel">
      <div class="ec-panel-head">
        <h2 class="ec-panel-title"><span class="ec-panel-dot"></span>LIVE ACTIVITY LOG</h2>
        <button type="button" class="ec-panel-link" data-ec-nav="ops">View All →</button>
      </div>
      <div class="ec-log-list">
        ${
          events.length
            ? events
                .map((ev) => {
                  const dotCls =
                    ev.severity === "CRITICAL" ? "critical" : ev.severity === "WARN" ? "warn" : "";
                  return `
                    <div class="ec-log-row">
                      <span class="ec-log-dot ${dotCls}"></span>
                      <span class="ec-log-time">${esc(fmtTime(ev.timestamp))}</span>
                      <span class="ec-log-src">${esc(ev.source)}</span>
                      <span class="ec-log-msg" title="${esc(ev.message)}">${esc(ev.message)}</span>
                    </div>
                  `;
                })
                .join("")
            : `<div class="muted" style="font-size:11px;padding:8px 2px;">No recent backend events recorded yet. Run Health Check All or execute a paper workflow.</div>`
        }
      </div>
    </section>
  `;
}

function renderEngineCommandsPanel(state) {
  const busy = Boolean(state.ecBusyCommand);
  return `
    <section class="ec-panel ec-commands-panel">
      <div class="ec-panel-head">
        <h2 class="ec-panel-title">ENGINE COMMANDS</h2>
      </div>
      <div class="ec-commands-grid">
        <button type="button" class="ec-cmd-btn cmd-cyan" data-ec-cmd="REFRESH_ALL" ${busy ? "disabled" : ""}>
          <span class="ec-cmd-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/></svg>
          </span>
          <span class="ec-cmd-label">REFRESH ALL</span>
        </button>

        <button type="button" class="ec-cmd-btn cmd-teal" data-ec-cmd="HEALTH_CHECK_ALL" ${busy ? "disabled" : ""}>
          <span class="ec-cmd-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M12 21s-7-4.35-9.2-8.4C1.2 9.4 3.1 5.5 6.8 5.5c2 0 3.5 1 5.2 2.9 1.7-1.9 3.2-2.9 5.2-2.9 3.7 0 5.6 3.9 4 7.1C19 16.65 12 21 12 21z"/><path d="M7.5 12.5h2.2l1.3-2.5 2 5 1.3-2.5h2.2"/></svg>
          </span>
          <span class="ec-cmd-label">HEALTH CHECK ALL</span>
        </button>

        <button type="button" class="ec-cmd-btn cmd-emerald" data-ec-cmd="START_ALL" ${busy ? "disabled" : ""}>
          <span class="ec-cmd-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><polygon points="6,4 20,12 6,20" fill="currentColor"/></svg>
          </span>
          <span class="ec-cmd-label">START ALL</span>
        </button>

        <button type="button" class="ec-cmd-btn cmd-danger" data-ec-cmd="STOP_ALL" ${busy ? "disabled" : ""}>
          <span class="ec-cmd-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor"/></svg>
          </span>
          <span class="ec-cmd-label">STOP ALL</span>
        </button>

        <button type="button" class="ec-cmd-btn cmd-slate" data-ec-cmd="ENGINE_LOGS" ${busy ? "disabled" : ""}>
          <span class="ec-cmd-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>
          </span>
          <span class="ec-cmd-label">ENGINE LOGS</span>
        </button>

        <button type="button" class="ec-cmd-btn cmd-cyan" data-ec-cmd="SYSTEM_DIAGNOSTICS" ${busy ? "disabled" : ""}>
          <span class="ec-cmd-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>
          </span>
          <span class="ec-cmd-label">SYSTEM DIAGNOSTICS</span>
        </button>
      </div>
    </section>
  `;
}

function renderNetworkHealthPanel(cmd) {
  const pctVal = Number(cmd?.networkHealthPct ?? 0);
  const healthyCount = Number(cmd?.healthyCount ?? 0);
  const totalCount = Number(cmd?.engineCount ?? 8);
  const stoppedCount = Number(cmd?.stoppedCount ?? 0);
  const degradedCount = Number(cmd?.degradedCount ?? 0);
  const tone = pctVal === 100 && !cmd?.killSwitchEngaged ? "ok" : pctVal >= 50 ? "warn" : "err";

  const rows = [
    {
      label: "Engines Online",
      val: `${healthyCount}/${totalCount}`,
      ok: healthyCount === totalCount,
      warn: healthyCount > 0 && healthyCount < totalCount,
    },
    {
      label: "Connections",
      val: cmd?.systemStatus?.backend === "ONLINE" ? "Stable" : "Degraded",
      ok: cmd?.systemStatus?.backend === "ONLINE",
    },
    {
      label: "Data Flow",
      val: cmd?.systemStatus?.dataFeeds === "ACTIVE" ? "Normal" : String(cmd?.systemStatus?.dataFeeds || "Halted"),
      ok: cmd?.systemStatus?.dataFeeds === "ACTIVE",
      warn: cmd?.systemStatus?.dataFeeds === "DEGRADED",
    },
    {
      label: "System Status",
      val: cmd?.allHealthy ? "Nominal" : stoppedCount > 0 ? `${stoppedCount} Stopped` : degradedCount > 0 ? "Degraded" : "Attention",
      ok: Boolean(cmd?.allHealthy),
      warn: stoppedCount > 0 || degradedCount > 0,
    },
  ];

  return `
    <section class="ec-panel">
      <div class="ec-panel-head">
        <h2 class="ec-panel-title"><span class="ec-panel-dot ${tone === "ok" ? "" : tone === "warn" ? "amber" : "crimson"}"></span>NETWORK HEALTH</h2>
        <span class="ec-market-prov">${cmd?.timestamp ? fmtTime(cmd.timestamp) : "—"}</span>
      </div>
      <div class="ec-net-grid">
        ${renderCircularGauge(pctVal, "", tone)}
        <div class="ec-net-checks">
          ${rows
            .map((r) => {
              const badgeCls = r.ok ? "" : r.warn ? "warn" : "err";
              const icon = r.ok ? "✓" : r.warn ? "!" : "✕";
              return `
                <div class="ec-net-row">
                  <span class="ec-net-row-left"><span class="ec-net-badge ${badgeCls}">${icon}</span>${esc(r.label)}</span>
                  <strong class="mono">${esc(r.val)}</strong>
                </div>
              `;
            })
            .join("")}
        </div>
      </div>
    </section>
  `;
}

/**
 * Renders the active interactive modal (Engine Control, Confirm Action, Engine Logs, or System Diagnostics).
 */
function renderActiveOverlay(state) {
  const modal = state.ecModal;
  if (!modal) return "";

  if (modal.type === "CONFIRM") {
    return `
      <div class="ec-modal-backdrop" data-ec-close-backdrop="true">
        <div class="ec-modal-card" style="max-width:520px;" role="dialog" aria-modal="true" aria-label="${esc(modal.title)}">
          <div class="ec-modal-head">
            <div class="ec-modal-title-group">
              <div>
                <h2 class="ec-modal-title">${esc(modal.title)}</h2>
                <div class="ec-modal-sub">Authenticated Administrator Operation</div>
              </div>
            </div>
            <button type="button" class="ec-modal-close" data-ec-close-modal="true" aria-label="Close">×</button>
          </div>
          <div class="ec-modal-body">
            <div class="ec-safety-banner ${modal.danger ? "warn" : ""}">${esc(modal.message)}</div>
            <div class="ec-modal-actions-row" style="justify-content:flex-end;">
              <button type="button" class="ec-ctrl-btn outline" data-ec-close-modal="true">Cancel</button>
              <button type="button" class="ec-ctrl-btn ${modal.danger ? "danger" : ""}" data-ec-confirm-exec="true">
                ${esc(modal.confirmLabel || "Confirm")}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  if (modal.type === "ENGINE_DETAILS") {
    const d = modal.data;
    if (!d) {
      return `
        <div class="ec-modal-backdrop" data-ec-close-backdrop="true">
          <div class="ec-modal-card" role="dialog" aria-modal="true">
            <div class="ec-modal-head">
              <h2 class="ec-modal-title">Loading Engine Telemetry…</h2>
              <button type="button" class="ec-modal-close" data-ec-close-modal="true" aria-label="Close">×</button>
            </div>
            <div class="ec-modal-body"><div class="muted">Querying authenticated backend endpoint…</div></div>
          </div>
        </div>
      `;
    }
    const prof = ENGINE_BOT_PROFILES[d.id] || ENGINE_BOT_PROFILES.OMNI_DATA;
    const ui = classifyEngineUiState(d);
    const isStopped = d.operationalState === "STOPPED";
    const metricEntries = Object.entries(d.metrics || {});
    return `
      <div class="ec-modal-backdrop" data-ec-close-backdrop="true">
        <div class="ec-modal-card" role="dialog" aria-modal="true" aria-label="${esc(d.code)} ${esc(d.name)} Control Panel">
          <div class="ec-modal-head">
            <div class="ec-modal-title-group">
              <div class="ec-bot-avatar" style="width:52px;height:52px;--bot-accent:${prof.accent};">
                ${renderHumanoidBotSvg(d, prof, !ui.active)}
              </div>
              <div>
                <h2 class="ec-modal-title">${esc(d.code)} · ${esc(d.name)}</h2>
                <div class="ec-modal-sub">${esc(d.responsibility)}</div>
              </div>
            </div>
            <button type="button" class="ec-modal-close" data-ec-close-modal="true" aria-label="Close">×</button>
          </div>
          <div class="ec-modal-body">
            ${
              d.safetyNotice
                ? `<div class="ec-safety-banner ${d.criticalProtected ? "" : "warn"}">${esc(d.safetyNotice)}</div>`
                : ""
            }

            <div class="ec-modal-actions-row">
              <button type="button" class="ec-ctrl-btn" data-ec-eng-action="HEALTH_CHECK" data-ec-eng-id="${esc(d.id)}">Run Health Check</button>
              <button type="button" class="ec-ctrl-btn" data-ec-eng-action="START" data-ec-eng-id="${esc(d.id)}" ${!isStopped && d.status === "HEALTHY" ? "" : ""}>
                ${isStopped ? "Start Engine" : "Refresh / Resume"}
              </button>
              <button type="button" class="ec-ctrl-btn danger" data-ec-eng-action="STOP" data-ec-eng-id="${esc(d.id)}"
                ${d.criticalProtected || isStopped ? "disabled" : ""}
                title="${d.criticalProtected ? "OMNI GUARD is a mandatory safety engine and cannot be stopped." : ""}">
                ${d.criticalProtected ? "Protected (Cannot Stop)" : isStopped ? "Already Stopped" : "Stop Engine"}
              </button>
              <button type="button" class="ec-ctrl-btn outline" data-ec-eng-action="RESET_TELEMETRY" data-ec-eng-id="${esc(d.id)}">Reset Telemetry</button>
            </div>

            <div class="ec-modal-kpi-grid">
              <div class="ec-modal-kpi"><div class="ec-modal-kpi-lbl">State / Health</div><div class="ec-modal-kpi-val">${esc(d.operationalState)} · ${esc(d.status)}</div></div>
              <div class="ec-modal-kpi"><div class="ec-modal-kpi-lbl">Invocations / Errors</div><div class="ec-modal-kpi-val">${d.invocationCount} / ${d.errorCount}</div></div>
              <div class="ec-modal-kpi"><div class="ec-modal-kpi-lbl">Last / Avg Latency</div><div class="ec-modal-kpi-val">${d.lastLatencyMs != null ? `${d.lastLatencyMs}ms` : "—"} / ${d.avgLatencyMs != null ? `${d.avgLatencyMs}ms` : "—"}</div></div>
              <div class="ec-modal-kpi"><div class="ec-modal-kpi-lbl">Heartbeat</div><div class="ec-modal-kpi-val">${esc(fmtRelativeAge(d.lastHeartbeatAt))}</div></div>
            </div>

            <div>
              <h3 class="ec-modal-section-title">Dependencies &amp; Interfaces</h3>
              <div class="ec-kv-grid">
                <div class="ec-kv-item"><span>Depends On</span><span>${esc(d.dependencies?.length ? d.dependencies.join(", ") : "None (root)")}</span></div>
                <div class="ec-kv-item"><span>Dependents</span><span>${esc(d.dependentEngines?.length ? d.dependentEngines.join(", ") : "Leaf engine")}</span></div>
                <div class="ec-kv-item"><span>Division</span><span>${esc(d.division)}</span></div>
                <div class="ec-kv-item"><span>Last Diagnostic</span><span>${esc(d.lastDiagnosticSummary || "Not yet run")}</span></div>
              </div>
            </div>

            ${
              metricEntries.length
                ? `<div>
                    <h3 class="ec-modal-section-title">Live Engine Metrics &amp; Configuration</h3>
                    <div class="ec-kv-grid">
                      ${metricEntries
                        .map(([k, v]) => `<div class="ec-kv-item"><span>${esc(k)}</span><span>${esc(v === null ? "—" : String(v))}</span></div>`)
                        .join("")}
                    </div>
                  </div>`
                : ""
            }

            ${
              d.lastDiagnostic?.checks?.length
                ? `<div>
                    <h3 class="ec-modal-section-title">Latest Diagnostic Checks (${esc(fmtTime(d.lastDiagnostic.checkedAt))} UTC)</h3>
                    <table class="ec-detail-table">
                      <thead><tr><th>Check</th><th>Status</th><th>Detail</th></tr></thead>
                      <tbody>
                        ${d.lastDiagnostic.checks
                          .map(
                            (c) => `<tr>
                              <td>${esc(c.name)}</td>
                              <td style="color:${c.ok ? "#00f59b" : "#ff6978"};font-weight:700;">${c.ok ? "PASS" : "FAIL"}</td>
                              <td>${esc(c.detail)}</td>
                            </tr>`,
                          )
                          .join("")}
                      </tbody>
                    </table>
                  </div>`
                : ""
            }

            <div>
              <h3 class="ec-modal-section-title">Recent Execution History (${d.executionHistory?.length || 0})</h3>
              ${
                d.executionHistory?.length
                  ? `<table class="ec-detail-table">
                      <thead><tr><th>UTC</th><th>Action</th><th>Status</th><th>Latency</th><th>Detail</th></tr></thead>
                      <tbody>
                        ${d.executionHistory
                          .slice(0, 10)
                          .map(
                            (h) => `<tr>
                              <td>${esc(fmtTime(h.timestamp))}</td>
                              <td>${esc(h.action)}</td>
                              <td style="color:${h.status === "OK" ? "#00f59b" : h.status === "WARN" ? "#ffb830" : "#ff6978"};">${esc(h.status)}</td>
                              <td>${h.latencyMs != null ? `${h.latencyMs}ms` : "—"}</td>
                              <td>${esc(h.detail)}</td>
                            </tr>`,
                          )
                          .join("")}
                      </tbody>
                    </table>`
                  : `<div class="muted" style="font-size:11px;">No executions recorded yet. Click "Run Health Check" to test live diagnostics.</div>`
              }
            </div>

            <div>
              <h3 class="ec-modal-section-title">Recent Engine Logs (${d.recentLogs?.length || 0})</h3>
              ${
                d.recentLogs?.length
                  ? `<table class="ec-detail-table">
                      <thead><tr><th>UTC</th><th>Level</th><th>Code</th><th>Message</th></tr></thead>
                      <tbody>
                        ${d.recentLogs
                          .slice(0, 10)
                          .map(
                            (l) => `<tr>
                              <td>${esc(fmtTime(l.timestamp))}</td>
                              <td style="color:${l.level === "ERROR" ? "#ff6978" : l.level === "WARN" ? "#ffb830" : "#00f59b"};">${esc(l.level)}</td>
                              <td>${esc(l.code)}</td>
                              <td>${esc(l.message)}</td>
                            </tr>`,
                          )
                          .join("")}
                      </tbody>
                    </table>`
                  : `<div class="muted" style="font-size:11px;">No engine-specific log entries yet.</div>`
              }
            </div>
          </div>
        </div>
      </div>
    `;
  }

  if (modal.type === "ENGINE_LOGS") {
    const engineLogs = modal.data?.engineLogs || [];
    const systemLogs = modal.data?.systemLogs || [];
    return `
      <div class="ec-modal-backdrop" data-ec-close-backdrop="true">
        <div class="ec-modal-card" role="dialog" aria-modal="true" aria-label="Aggregated Engine Logs">
          <div class="ec-modal-head">
            <div>
              <h2 class="ec-modal-title">EIGHT-ENGINE OPERATIONAL LOGS</h2>
              <div class="ec-modal-sub">Live chronological logs from E1–E8 &amp; Operations Structured Logger</div>
            </div>
            <button type="button" class="ec-modal-close" data-ec-close-modal="true" aria-label="Close">×</button>
          </div>
          <div class="ec-modal-body">
            <div>
              <h3 class="ec-modal-section-title">Engine Events (${engineLogs.length})</h3>
              ${
                engineLogs.length
                  ? `<table class="ec-detail-table">
                      <thead><tr><th>UTC</th><th>Engine</th><th>Level</th><th>Code</th><th>Message</th></tr></thead>
                      <tbody>
                        ${engineLogs
                          .slice(0, 25)
                          .map(
                            (l) => `<tr>
                              <td>${esc(fmtTime(l.timestamp))}</td>
                              <td>${esc(l.engineCode)} · ${esc(l.engineName)}</td>
                              <td style="color:${l.level === "ERROR" ? "#ff6978" : l.level === "WARN" ? "#ffb830" : "#00f59b"};">${esc(l.level)}</td>
                              <td>${esc(l.code)}</td>
                              <td>${esc(l.message)}</td>
                            </tr>`,
                          )
                          .join("")}
                      </tbody>
                    </table>`
                  : `<div class="muted" style="font-size:11px;">No per-engine lifecycle logs recorded yet. Run Health Check All to generate diagnostic telemetry.</div>`
              }
            </div>

            <div>
              <h3 class="ec-modal-section-title">System Structured Logs (${systemLogs.length})</h3>
              ${
                systemLogs.length
                  ? `<table class="ec-detail-table">
                      <thead><tr><th>UTC</th><th>Category</th><th>Level</th><th>Event</th><th>Message</th></tr></thead>
                      <tbody>
                        ${systemLogs
                          .slice(0, 20)
                          .map(
                            (s) => `<tr>
                              <td>${esc(fmtTime(s.timestamp))}</td>
                              <td>${esc(s.category)}</td>
                              <td style="color:${s.level === "ERROR" ? "#ff6978" : s.level === "WARN" ? "#ffb830" : "#00f59b"};">${esc(s.level)}</td>
                              <td>${esc(s.event)}</td>
                              <td>${esc(s.message)}</td>
                            </tr>`,
                          )
                          .join("")}
                      </tbody>
                    </table>`
                  : `<div class="muted" style="font-size:11px;">No system structured logs available.</div>`
              }
            </div>
          </div>
        </div>
      </div>
    `;
  }

  if (modal.type === "DIAGNOSTICS") {
    const hc = modal.data?.healthCheck;
    const ops = modal.data?.opsDiagnostics;
    const results = hc?.results || [];
    return `
      <div class="ec-modal-backdrop" data-ec-close-backdrop="true">
        <div class="ec-modal-card" role="dialog" aria-modal="true" aria-label="System Diagnostics Report">
          <div class="ec-modal-head">
            <div>
              <h2 class="ec-modal-title">LIVE SYSTEM DIAGNOSTICS</h2>
              <div class="ec-modal-sub">Real-time probe results across E1–E8, persistence, memory, and HTTP health</div>
            </div>
            <button type="button" class="ec-modal-close" data-ec-close-modal="true" aria-label="Close">×</button>
          </div>
          <div class="ec-modal-body">
            <div class="ec-modal-kpi-grid">
              <div class="ec-modal-kpi"><div class="ec-modal-kpi-lbl">Engines Passed</div><div class="ec-modal-kpi-val">${hc?.passedCount ?? 0} / ${results.length}</div></div>
              <div class="ec-modal-kpi"><div class="ec-modal-kpi-lbl">Network Health</div><div class="ec-modal-kpi-val">${hc?.overview?.networkHealthPct ?? 0}%</div></div>
              <div class="ec-modal-kpi"><div class="ec-modal-kpi-lbl">Process RSS</div><div class="ec-modal-kpi-val">${ops?.process?.memoryRssMb != null ? `${ops.process.memoryRssMb} MB` : "—"}</div></div>
              <div class="ec-modal-kpi"><div class="ec-modal-kpi-lbl">Persistence</div><div class="ec-modal-kpi-val">${ops?.persistence?.ok ? "OK" : "CHECK"}</div></div>
            </div>

            <div>
              <h3 class="ec-modal-section-title">Eight-Engine Live Probes</h3>
              <table class="ec-detail-table">
                <thead><tr><th>Engine</th><th>State</th><th>Probe</th><th>Latency</th><th>Summary</th></tr></thead>
                <tbody>
                  ${results
                    .map(
                      (r) => `<tr>
                        <td>${esc(r.code)} · ${esc(r.name)}</td>
                        <td>${esc(r.operationalState)}</td>
                        <td style="color:${r.ok ? "#00f59b" : "#ff6978"};font-weight:700;">${r.ok ? "PASS" : "ISSUE"}</td>
                        <td>${r.latencyMs}ms</td>
                        <td>${esc(r.summary)}</td>
                      </tr>`,
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  return "";
}

/**
 * Main renderer for the Eight-Engine Command Centre view.
 */
export function renderEngineCommandView(state) {
  const cmd = state.engineCommandCentre || state.enginesOverview;
  const headline = cmd?.operationalHeadline || "CONNECTING TO EIGHT-ENGINE BACKEND…";
  const subCls = cmd?.killSwitchEngaged
    ? "is-critical"
    : cmd && !cmd.allHealthy
    ? "is-degraded"
    : "";

  return `
    <div class="ec-root" id="eight-engine-command-root">
      <header class="ec-header-crest">
        <h1 class="ec-title">OMNIVERSE INTELLIGENCE COMMAND</h1>
        <div class="ec-subtitle ${subCls}">
          <span>${esc(headline)}</span>
          <span class="ec-subtitle-sep">•</span>
          <span>PAPER_TRADING_ONLY=TRUE</span>
          <span class="ec-subtitle-sep">•</span>
          <span>UPDATED ${esc(cmd?.timestamp ? fmtTime(cmd.timestamp) + " UTC" : "—")}</span>
        </div>
      </header>

      <div class="ec-main-grid">
        <div class="ec-rail">
          ${renderMarketOverviewPanel(state)}
          ${renderSystemStatusPanel(cmd)}
        </div>

        ${renderCenterIntelligenceHub(cmd)}

        <div class="ec-rail">
          ${renderLivePerformancePanel(state)}
          ${renderRiskMetricsPanel(state)}
          ${renderTradingModePanel(cmd)}
        </div>
      </div>

      <div class="ec-bottom-grid">
        ${renderBottomActivityPanel(state)}
        ${renderEngineCommandsPanel(state)}
        ${renderNetworkHealthPanel(cmd)}
      </div>

      ${renderActiveOverlay(state)}
    </div>
  `;
}

/**
 * Binds all interactive handlers for the Eight-Engine Command Centre view.
 */
export function bindEngineCommandEvents(state, { api, toast, render, navigate, openAuthModal }) {
  const root = document.getElementById("eight-engine-command-root");
  if (!root) return;

  const handleApiError = (err) => {
    toast(err?.message || "Operation failed.", "error");
    if (err?.status === 401) openAuthModal?.();
  };

  // Market overview tab switcher (INR | US | CRYPTO | FOREX)
  root.querySelectorAll("[data-ec-market-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.ecMarketTab = btn.getAttribute("data-ec-market-tab") || "INR";
      render();
    });
  });

  // View All navigation link
  root.querySelectorAll("[data-ec-nav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-ec-nav");
      if (target) navigate(target);
    });
  });

  // Open individual humanoid bot control panel (E1–E8)
  const openEngineDetails = async (engineId) => {
    state.ecModal = { type: "ENGINE_DETAILS", engineId, data: null };
    render();
    try {
      const res = await api(`/api/omniverse/engines/${encodeURIComponent(engineId)}/details`);
      state.ecModal = { type: "ENGINE_DETAILS", engineId, data: res.engine };
      render();
    } catch (err) {
      state.ecModal = null;
      render();
      handleApiError(err);
    }
  };

  root.querySelectorAll("[data-ec-open-engine]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-ec-open-engine");
      if (id) void openEngineDetails(id);
    });
  });

  // Master 6-Button ENGINE COMMANDS bar
  const runMasterCommand = async (cmd) => {
    if (cmd === "REFRESH_ALL") {
      state.ecBusyCommand = cmd;
      render();
      try {
        await loadEngineCommandData(state, api);
        toast("All 8 engines, market quotes, and system metrics refreshed.", "success");
      } catch (err) {
        handleApiError(err);
      } finally {
        state.ecBusyCommand = null;
        render();
      }
      return;
    }

    if (cmd === "HEALTH_CHECK_ALL") {
      state.ecBusyCommand = cmd;
      render();
      try {
        const res = await api("/api/omniverse/engines/health-check", { method: "POST", body: JSON.stringify({}) });
        await loadEngineCommandData(state, api);
        toast(
          `Health Check Complete: ${res.passedCount}/${res.results?.length || 8} passed (${res.overview?.networkHealthPct ?? 0}% network health).`,
          res.failedCount > 0 ? "error" : "success",
        );
      } catch (err) {
        handleApiError(err);
      } finally {
        state.ecBusyCommand = null;
        render();
      }
      return;
    }

    if (cmd === "START_ALL") {
      state.ecModal = {
        type: "CONFIRM",
        title: "START ALL ENGINES",
        message:
          "Start and resume all supported engines across E1–E8 and refresh engine heartbeats? Paper-trading-only mode remains strictly enforced.",
        confirmLabel: "Start All Engines",
        danger: false,
        onConfirm: async () => {
          state.ecModal = null;
          state.ecBusyCommand = "START_ALL";
          render();
          try {
            const res = await api("/api/omniverse/engines/start-all", { method: "POST", body: JSON.stringify({}) });
            await loadEngineCommandData(state, api);
            toast(res.message || "All engines started.", "success");
          } catch (err) {
            handleApiError(err);
          } finally {
            state.ecBusyCommand = null;
            render();
          }
        },
      };
      render();
      return;
    }

    if (cmd === "STOP_ALL") {
      state.ecModal = {
        type: "CONFIRM",
        title: "STOP ALL STOPPABLE ENGINES",
        message:
          "This will stop all non-critical engines (E1–E5, E7–E8) and pause automated market scanning. Mandatory safety engine OMNI GUARD (E6) remains permanently active and cannot be bypassed.",
        confirmLabel: "Confirm Stop All",
        danger: true,
        onConfirm: async () => {
          state.ecModal = null;
          state.ecBusyCommand = "STOP_ALL";
          render();
          try {
            const res = await api("/api/omniverse/engines/stop-all", {
              method: "POST",
              body: JSON.stringify({ reason: "Administrator STOP ALL from Eight-Engine Command Centre" }),
            });
            await loadEngineCommandData(state, api);
            toast(res.message || "Stoppable engines halted; OMNI GUARD remains protected.", "success");
          } catch (err) {
            handleApiError(err);
          } finally {
            state.ecBusyCommand = null;
            render();
          }
        },
      };
      render();
      return;
    }

    if (cmd === "ENGINE_LOGS") {
      state.ecBusyCommand = cmd;
      render();
      try {
        const res = await api("/api/omniverse/engines/logs?limit=80");
        state.ecModal = { type: "ENGINE_LOGS", data: res };
      } catch (err) {
        handleApiError(err);
      } finally {
        state.ecBusyCommand = null;
        render();
      }
      return;
    }

    if (cmd === "SYSTEM_DIAGNOSTICS") {
      state.ecBusyCommand = cmd;
      render();
      try {
        const [healthCheck, opsDiagnostics] = await Promise.all([
          api("/api/omniverse/engines/health-check", { method: "POST", body: JSON.stringify({}) }),
          api("/api/v1/ops/diagnostics").catch(() => null),
        ]);
        await loadEngineCommandData(state, api);
        state.ecModal = { type: "DIAGNOSTICS", data: { healthCheck, opsDiagnostics } };
      } catch (err) {
        handleApiError(err);
      } finally {
        state.ecBusyCommand = null;
        render();
      }
    }
  };

  root.querySelectorAll("[data-ec-cmd]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cmd = btn.getAttribute("data-ec-cmd");
      if (cmd) void runMasterCommand(cmd);
    });
  });

  // Modal close handlers
  root.querySelectorAll("[data-ec-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.ecModal = null;
      render();
    });
  });

  root.querySelector("[data-ec-close-backdrop]")?.addEventListener("click", (e) => {
    if (e.target === e.currentTarget) {
      state.ecModal = null;
      render();
    }
  });

  // Confirmation modal execution
  root.querySelector("[data-ec-confirm-exec]")?.addEventListener("click", () => {
    const fn = state.ecModal?.onConfirm;
    if (typeof fn === "function") void fn();
  });

  // Per-engine operational controls inside Engine Details modal
  root.querySelectorAll("[data-ec-eng-action]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const action = btn.getAttribute("data-ec-eng-action");
      const engineId = btn.getAttribute("data-ec-eng-id");
      if (!action || !engineId) return;

      const executeEngineAction = async () => {
        try {
          const res = await api(`/api/omniverse/engines/${encodeURIComponent(engineId)}/control`, {
            method: "POST",
            body: JSON.stringify({ action }),
          });
          await loadEngineCommandData(state, api);
          state.ecModal = { type: "ENGINE_DETAILS", engineId, data: res.engine };
          toast(res.message || `${engineId} ${action} completed.`, "success");
          render();
        } catch (err) {
          handleApiError(err);
        }
      };

      if (action === "STOP") {
        state.ecModal = {
          type: "CONFIRM",
          title: `STOP ${engineId}`,
          message: `Stop ${engineId}? Downstream dependent engines may report degraded data flow until restarted. OMNI GUARD remains enforced.`,
          confirmLabel: `Stop ${engineId}`,
          danger: true,
          onConfirm: executeEngineAction,
        };
        render();
        return;
      }

      await executeEngineAction();
    });
  });
}
