// Institutional pure SVG chart renderers with interactive tooltip metadata (zero external CDN)

function fmtNum(v) {
  if (!Number.isFinite(v)) return "—";
  if (Math.abs(v) >= 1000) return v.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (Math.abs(v) >= 1) return v.toFixed(2);
  return v.toFixed(4);
}

function fmtShortDate(ts) {
  const d = new Date(ts);
  return `${String(d.getUTCMonth() + 1).padStart(2, "0")}/${String(d.getUTCDate()).padStart(2, "0")} ${String(
    d.getUTCHours(),
  ).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

function tipAttr(text) {
  return String(text).replace(/"/g, "&quot;");
}

export function renderCandlestickChart(candles, indicators, options = {}) {
  if (!candles || candles.length === 0) {
    return `<div class="empty-state">No validated OHLCV candles available for this selection.</div>`;
  }
  const showEma = Boolean(options.showEma);
  const showBollinger = Boolean(options.showBollinger);
  const showLevels = Boolean(options.showLevels);
  const supports = options.supports || [];
  const resistances = options.resistances || [];
  const compact = Boolean(options.compact);

  const slice = candles.slice(-90);
  const offset = candles.length - slice.length;

  const W = 860;
  const H = compact ? 256 : 316;
  const padL = 62;
  const padR = 74; // Dedicated right gutter for live price badge & R/S tags (zero candle collision)
  const padT = 16;
  const padB = compact ? 42 : 54;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const volH = compact ? 28 : 38;
  const volTop = H - 20 - volH;

  let minP = Infinity;
  let maxP = -Infinity;
  let maxV = 0;

  for (let i = 0; i < slice.length; i += 1) {
    const c = slice[i];
    if (c.low < minP) minP = c.low;
    if (c.high > maxP) maxP = c.high;
    if (c.volume > maxV) maxV = c.volume;
    if (showBollinger && indicators?.bollinger) {
      const up = indicators.bollinger.upper[offset + i];
      const lo = indicators.bollinger.lower[offset + i];
      if (up !== null && up > maxP) maxP = up;
      if (lo !== null && lo < minP) minP = lo;
    }
  }
  if (showLevels) {
    for (const s of supports.slice(0, 2)) if (Number.isFinite(s) && s < minP) minP = s;
    for (const r of resistances.slice(0, 2)) if (Number.isFinite(r) && r > maxP) maxP = r;
  }
  if (!Number.isFinite(minP) || !Number.isFinite(maxP) || maxP <= minP) {
    minP = slice[0].close * 0.98;
    maxP = slice[0].close * 1.02;
  }
  const range = (maxP - minP) * 1.1;
  const loBound = minP - range * 0.05;
  const hiBound = loBound + range;

  const priceBottomY = padT + plotH - volH * 0.15;
  const xOf = (i) => padL + ((i + 0.5) / slice.length) * plotW;
  const yOf = (p) => padT + (1 - (p - loBound) / (hiBound - loBound)) * (priceBottomY - padT - 4);
  const candleW = Math.max(2, Math.min(7.5, (plotW / slice.length) * 0.62));
  const hitW = plotW / slice.length;

  let grid = "";
  const gridSteps = compact ? 3 : 4;
  for (let g = 0; g <= gridSteps; g += 1) {
    const val = loBound + ((hiBound - loBound) * g) / gridSteps;
    const y = yOf(val);
    grid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#162830" stroke-opacity="0.82" stroke-width="0.8" />`;
    grid += `<text x="${padL - 6}" y="${(y + 3).toFixed(1)}" fill="#6c8b95" font-size="9" font-family="JetBrains Mono, monospace" text-anchor="end">${fmtNum(val)}</text>`;
  }

  // Subtle vertical time guide lines
  for (const vi of [0.25, 0.5, 0.75]) {
    const vx = padL + plotW * vi;
    grid += `<line x1="${vx.toFixed(1)}" y1="${padT}" x2="${vx.toFixed(1)}" y2="${(H - 20).toFixed(1)}" stroke="#13232a" stroke-opacity="0.65" stroke-width="0.7" stroke-dasharray="2 4" />`;
  }

  // Plot separator line between price field & right gutter
  grid += `<line x1="${(W - padR).toFixed(1)}" y1="${padT}" x2="${(W - padR).toFixed(1)}" y2="${(H - 20).toFixed(1)}" stroke="#1c343d" stroke-width="0.8" />`;

  // Last-price horizontal guide & right-gutter badge (with anti-overlap tracking)
  const usedRightTagYs = [];
  const claimTagY = (rawY) => {
    let y = Math.max(padT + 8, Math.min(H - 30, rawY));
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const clash = usedRightTagYs.find((uy) => Math.abs(uy - y) < 14);
      if (clash == null) break;
      y = clash + (y >= clash ? 14 : -14);
      y = Math.max(padT + 8, Math.min(H - 30, y));
    }
    usedRightTagYs.push(y);
    return y;
  };

  const lastCandle = slice[slice.length - 1];
  const lastUp = lastCandle.close >= lastCandle.open;
  const lastY = yOf(lastCandle.close);
  const lastCol = lastUp ? "#2ce6d6" : "#ff4d6d";
  const lastTagY = claimTagY(lastY);
  const lastPriceGuide = `
    <line x1="${padL}" y1="${lastY.toFixed(1)}" x2="${W - padR}" y2="${lastY.toFixed(1)}" stroke="${lastCol}" stroke-opacity="0.45" stroke-width="0.9" stroke-dasharray="3 3" />
    <rect x="${(W - padR + 4).toFixed(1)}" y="${(lastTagY - 7.5).toFixed(1)}" width="${padR - 8}" height="15" rx="1.5" fill="${lastUp ? "#082124" : "#240a12"}" stroke="${lastCol}" stroke-width="0.95" />
    <text x="${(W - 8).toFixed(1)}" y="${(lastTagY + 3).toFixed(1)}" fill="${lastCol}" font-size="8.6" font-weight="700" font-family="JetBrains Mono, monospace" text-anchor="end">${fmtNum(lastCandle.close)}</text>
  `;

  let levelLines = "";
  if (showLevels) {
    for (const r of resistances.slice(0, 2)) {
      if (!Number.isFinite(r)) continue;
      const y = yOf(r);
      const tagY = claimTagY(y);
      levelLines += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="rgba(255,77,109,0.52)" stroke-width="0.9" stroke-dasharray="4 4" />`;
      levelLines += `<text x="${(W - padR + 5).toFixed(1)}" y="${(tagY + 3).toFixed(1)}" fill="#ff6b84" font-size="8.2" font-weight="600" font-family="JetBrains Mono, monospace">R ${fmtNum(r)}</text>`;
    }
    for (const s of supports.slice(0, 2)) {
      if (!Number.isFinite(s)) continue;
      const y = yOf(s);
      const tagY = claimTagY(y);
      levelLines += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="rgba(44,230,214,0.44)" stroke-width="0.9" stroke-dasharray="4 4" />`;
      levelLines += `<text x="${(W - padR + 5).toFixed(1)}" y="${(tagY + 3).toFixed(1)}" fill="#2ce6d6" font-size="8.2" font-weight="600" font-family="JetBrains Mono, monospace">S ${fmtNum(s)}</text>`;
    }
  }

  let bars = "";
  let vols = "";
  let hitZones = "";
  for (let i = 0; i < slice.length; i += 1) {
    const c = slice[i];
    const x = xOf(i);
    const up = c.close >= c.open;
    const col = up ? "#2ce6d6" : "#ff4d6d";
    const yHi = yOf(c.high);
    const yLo = yOf(c.low);
    const yO = yOf(c.open);
    const yC = yOf(c.close);
    const bodyY = Math.min(yO, yC);
    const bodyH = Math.max(1.2, Math.abs(yO - yC));
    bars += `<line x1="${x.toFixed(1)}" y1="${yHi.toFixed(1)}" x2="${x.toFixed(1)}" y2="${yLo.toFixed(1)}" stroke="${col}" stroke-opacity="0.88" stroke-width="1.05" />`;
    bars += `<rect x="${(x - candleW / 2).toFixed(1)}" y="${bodyY.toFixed(1)}" width="${candleW.toFixed(1)}" height="${bodyH.toFixed(1)}" fill="${col}" fill-opacity="${up ? "0.9" : "0.86"}" rx="0.3" />`;

    if (maxV > 0) {
      const vh = Math.max(1.2, (c.volume / maxV) * volH);
      vols += `<rect x="${(x - candleW / 2).toFixed(1)}" y="${(volTop + volH - vh).toFixed(1)}" width="${candleW.toFixed(1)}" height="${vh.toFixed(1)}" fill="${up ? "rgba(44,230,214,0.22)" : "rgba(255,77,109,0.24)"}" />`;
    }

    const chg = c.open > 0 ? ((c.close - c.open) / c.open) * 100 : 0;
    const tip = `${fmtShortDate(c.timestamp)} UTC\nO: ${fmtNum(c.open)}  H: ${fmtNum(c.high)}\nL: ${fmtNum(c.low)}  C: ${fmtNum(c.close)}\nVol: ${fmtNum(c.volume)} (${chg >= 0 ? "+" : ""}${chg.toFixed(2)}%)`;
    hitZones += `<rect x="${(x - hitW / 2).toFixed(1)}" y="${padT}" width="${hitW.toFixed(1)}" height="${H - padT - 20}" fill="transparent" data-tip="${tipAttr(tip)}" />`;
  }

  const linePath = (arr, color, dash = "", width = 1.3) => {
    if (!arr) return "";
    let d = "";
    let open = false;
    for (let i = 0; i < slice.length; i += 1) {
      const v = arr[offset + i];
      if (v === null || !Number.isFinite(v)) {
        open = false;
        continue;
      }
      const x = xOf(i).toFixed(1);
      const y = yOf(v).toFixed(1);
      d += open ? ` L${x},${y}` : ` M${x},${y}`;
      open = true;
    }
    return d
      ? `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" ${dash ? `stroke-dasharray="${dash}"` : ""} />`
      : "";
  };

  let overlays = "";
  if (showBollinger && indicators?.bollinger) {
    overlays += linePath(indicators.bollinger.upper, "rgba(192,132,252,0.58)", "3 3", 1.1);
    overlays += linePath(indicators.bollinger.middle, "rgba(116,145,156,0.4)", "", 0.9);
    overlays += linePath(indicators.bollinger.lower, "rgba(192,132,252,0.58)", "3 3", 1.1);
  }
  if (showEma && indicators) {
    overlays += linePath(indicators.ema12, "#2ce6d6", "", 1.35);
    overlays += linePath(indicators.ema26, "#f5a623", "", 1.2);
  }

  const labels = [0, Math.floor(slice.length / 3), Math.floor((slice.length * 2) / 3), slice.length - 1]
    .filter((i, idx, arr) => arr.indexOf(i) === idx)
    .map(
      (i) =>
        `<text x="${xOf(i).toFixed(1)}" y="${H - 5}" fill="#6c8b95" font-size="8.8" font-family="JetBrains Mono, monospace" text-anchor="${
          i === 0 ? "start" : i === slice.length - 1 ? "end" : "middle"
        }">${fmtShortDate(slice[i].timestamp)}</text>`,
    )
    .join("");

  // Real swing High/Low anchor callouts
  let hiIdx = 0;
  let loIdx = 0;
  for (let i = 1; i < slice.length; i += 1) {
    if (slice[i].high > slice[hiIdx].high) hiIdx = i;
    if (slice[i].low < slice[loIdx].low) loIdx = i;
  }
  const hiX = xOf(hiIdx);
  const hiY = yOf(slice[hiIdx].high);
  const loX = xOf(loIdx);
  const loY = yOf(slice[loIdx].low);
  const hiAnchor = hiIdx > slice.length * 0.72 ? "end" : hiIdx < slice.length * 0.2 ? "start" : "middle";
  const loAnchor = loIdx > slice.length * 0.72 ? "end" : loIdx < slice.length * 0.2 ? "start" : "middle";
  const swingAnnotations = `
    <g class="chart-annotation">
      <circle cx="${hiX.toFixed(1)}" cy="${hiY.toFixed(1)}" r="2.8" fill="#f5a623" />
      <text x="${hiX.toFixed(1)}" y="${Math.max(10, hiY - 5).toFixed(1)}" fill="#f5a623" font-size="8.2" font-weight="700" font-family="JetBrains Mono, monospace" text-anchor="${hiAnchor}">HI ${fmtNum(slice[hiIdx].high)}</text>
      <circle cx="${loX.toFixed(1)}" cy="${loY.toFixed(1)}" r="2.8" fill="#2ce6d6" />
      <text x="${loX.toFixed(1)}" y="${Math.min(priceBottomY + 8, loY + 12).toFixed(1)}" fill="#2ce6d6" font-size="8.2" font-weight="700" font-family="JetBrains Mono, monospace" text-anchor="${loAnchor}">LO ${fmtNum(slice[loIdx].low)}</text>
    </g>
  `;

  // Optional real event/alert markers (only real backend events whose timestamp falls in visible window)
  const alerts = Array.isArray(options.alerts) ? options.alerts : [];
  let alertMarkers = "";
  if (alerts.length && slice.length >= 2) {
    const firstTs = slice[0].timestamp;
    const lastTs = slice[slice.length - 1].timestamp;
    const stepMs = Math.max(60_000, slice[1].timestamp - slice[0].timestamp);
    for (const al of alerts.slice(0, 6)) {
      if (!al || !Number.isFinite(al.timestamp)) continue;
      if (al.timestamp < firstTs - stepMs || al.timestamp > lastTs + stepMs) continue;
      let nearest = 0;
      let bestDist = Infinity;
      for (let i = 0; i < slice.length; i += 1) {
        const d = Math.abs(slice[i].timestamp - al.timestamp);
        if (d < bestDist) {
          bestDist = d;
          nearest = i;
        }
      }
      const ax = xOf(nearest);
      const ay = yOf(slice[nearest].high);
      const tone = al.severity === "CRITICAL" ? "#ff4d6d" : al.severity === "WARN" ? "#f5a623" : "#c084fc";
      const tag = String(al.label || "ALT").toUpperCase().replace(/[^A-Z0-9_./-]/g, "").slice(0, 8) || "ALT";
      const tip = tipAttr(`${al.label || "Alert"}\n${fmtShortDate(al.timestamp)} UTC\n${al.message || ""}`);
      alertMarkers += `
        <g data-tip="${tip}" style="cursor:pointer;">
          <line x1="${ax.toFixed(1)}" y1="${padT}" x2="${ax.toFixed(1)}" y2="${(H - 20).toFixed(1)}" stroke="${tone}" stroke-opacity="0.34" stroke-width="1" stroke-dasharray="2 3" />
          <polygon points="${ax.toFixed(1)},${Math.max(padT + 2, ay - 6).toFixed(1)} ${(ax - 4.5).toFixed(1)},${Math.max(padT - 4, ay - 13).toFixed(1)} ${(ax + 4.5).toFixed(1)},${Math.max(padT - 4, ay - 13).toFixed(1)}" fill="${tone}" />
          <text x="${ax.toFixed(1)}" y="${Math.max(padT + 10, ay - 15).toFixed(1)}" fill="${tone}" font-size="7.8" font-weight="700" font-family="JetBrains Mono, monospace" text-anchor="middle">${tag}</text>
        </g>
      `;
    }
  }

  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="OHLCV Candlestick Chart">
    ${grid}
    ${levelLines}
    ${vols}
    ${overlays}
    ${bars}
    ${lastPriceGuide}
    ${swingAnnotations}
    ${alertMarkers}
    ${hitZones}
    ${labels}
  </svg>`;
}

export function renderRsiChart(candles, rsiArr) {
  if (!candles?.length || !rsiArr?.length) {
    return `<div class="empty-state">RSI oscillator unavailable.</div>`;
  }
  const slice = rsiArr.slice(-90);
  const cSlice = candles.slice(-90);
  const W = 400;
  const H = 128;
  const padL = 34;
  const padR = 10;
  const padT = 10;
  const padB = 18;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const xOf = (i) => padL + (i / Math.max(1, slice.length - 1)) * plotW;
  const yOf = (v) => padT + (1 - v / 100) * plotH;

  let path = "";
  let started = false;
  let tips = "";
  for (let i = 0; i < slice.length; i += 1) {
    const v = slice[i];
    if (v === null || !Number.isFinite(v)) continue;
    path += started ? ` L${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}` : `M${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`;
    started = true;
    tips += `<circle cx="${xOf(i).toFixed(1)}" cy="${yOf(v).toFixed(1)}" r="4" fill="transparent" data-tip="${tipAttr(
      `${fmtShortDate(cSlice[i].timestamp)}\nRSI(14): ${v.toFixed(1)}`,
    )}" />`;
  }

  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="RSI Oscillator Chart">
    <line x1="${padL}" y1="${yOf(70).toFixed(1)}" x2="${W - padR}" y2="${yOf(70).toFixed(1)}" stroke="rgba(255,77,109,0.5)" stroke-dasharray="3 3" />
    <line x1="${padL}" y1="${yOf(50).toFixed(1)}" x2="${W - padR}" y2="${yOf(50).toFixed(1)}" stroke="#1c2f38" />
    <line x1="${padL}" y1="${yOf(30).toFixed(1)}" x2="${W - padR}" y2="${yOf(30).toFixed(1)}" stroke="rgba(44,230,214,0.5)" stroke-dasharray="3 3" />
    <text x="${padL - 5}" y="${(yOf(70) + 3).toFixed(1)}" fill="#6c8b95" font-size="9" font-family="JetBrains Mono, monospace" text-anchor="end">70</text>
    <text x="${padL - 5}" y="${(yOf(30) + 3).toFixed(1)}" fill="#6c8b95" font-size="9" font-family="JetBrains Mono, monospace" text-anchor="end">30</text>
    ${path ? `<path d="${path}" fill="none" stroke="#2ce6d6" stroke-width="1.4" />` : ""}
    ${tips}
  </svg>`;
}

export function renderMacdChart(candles, macd) {
  if (!candles?.length || !macd?.histogram?.length) {
    return `<div class="empty-state">MACD oscillator unavailable.</div>`;
  }
  const hist = macd.histogram.slice(-90);
  const line = macd.line.slice(-90);
  const sig = macd.signal.slice(-90);
  const cSlice = candles.slice(-90);

  const vals = [...hist, ...line, ...sig].filter((v) => v !== null && Number.isFinite(v));
  if (vals.length === 0) return `<div class="empty-state">Need more bars for MACD(12,26,9).</div>`;
  const maxAbs = Math.max(1e-6, ...vals.map(Math.abs));
  const W = 400;
  const H = 128;
  const padL = 44;
  const padR = 10;
  const padT = 10;
  const padB = 18;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const xOf = (i) => padL + (i / Math.max(1, hist.length - 1)) * plotW;
  const yOf = (v) => padT + (0.5 - (v / maxAbs) * 0.44) * plotH;
  const zeroY = yOf(0);
  const bw = Math.max(1.5, (plotW / hist.length) * 0.58);

  let bars = "";
  for (let i = 0; i < hist.length; i += 1) {
    const v = hist[i];
    if (v === null) continue;
    const y = yOf(v);
    bars += `<rect x="${(xOf(i) - bw / 2).toFixed(1)}" y="${Math.min(zeroY, y).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, Math.abs(zeroY - y)).toFixed(1)}" fill="${v >= 0 ? "rgba(44,230,214,0.52)" : "rgba(255,77,109,0.55)"}" data-tip="${tipAttr(
      `${fmtShortDate(cSlice[i].timestamp)}\nMACD Hist: ${v.toFixed(4)}`,
    )}" />`;
  }

  const mkPath = (arr, col) => {
    let d = "";
    let st = false;
    for (let i = 0; i < arr.length; i += 1) {
      const v = arr[i];
      if (v === null) continue;
      d += st ? ` L${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}` : `M${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`;
      st = true;
    }
    return d ? `<path d="${d}" fill="none" stroke="${col}" stroke-width="1.25" />` : "";
  };

  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="MACD Histogram Chart">
    <line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${W - padR}" y2="${zeroY.toFixed(1)}" stroke="#2b4550" />
    <text x="${padL - 5}" y="${(zeroY + 3).toFixed(1)}" fill="#6c8b95" font-size="9" font-family="JetBrains Mono, monospace" text-anchor="end">0</text>
    ${bars}
    ${mkPath(line, "#2ce6d6")}
    ${mkPath(sig, "#f5a623")}
  </svg>`;
}

export function renderEquityCurveChart(points, options = {}) {
  if (!points || points.length < 2) {
    return `<div class="empty-state">Execute paper trades or run a backtest to populate the equity curve.</div>`;
  }
  const W = 820;
  const H = options.height || 230;
  const padL = 70;
  const padR = 14;
  const padT = 14;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const vals = points.map((p) => p.equity);
  let minV = Math.min(...vals);
  let maxV = Math.max(...vals);
  if (maxV <= minV) {
    minV *= 0.99;
    maxV *= 1.01;
  }
  const pad = (maxV - minV) * 0.1;
  minV -= pad;
  maxV += pad;

  const xOf = (i) => padL + (i / (points.length - 1)) * plotW;
  const yOf = (v) => padT + (1 - (v - minV) / (maxV - minV)) * plotH;

  let grid = "";
  for (let g = 0; g <= 3; g += 1) {
    const v = minV + ((maxV - minV) * g) / 3;
    const y = yOf(v);
    grid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#162830" stroke-width="1" />`;
    grid += `<text x="${padL - 6}" y="${(y + 3).toFixed(1)}" fill="#6c8b95" font-size="10" font-family="JetBrains Mono, monospace" text-anchor="end">$${fmtNum(v)}</text>`;
  }

  let splitLine = "";
  if (options.splitIndex && options.splitIndex > 0 && options.splitIndex < points.length) {
    const sx = xOf(options.splitIndex).toFixed(1);
    splitLine = `<line x1="${sx}" y1="${padT}" x2="${sx}" y2="${H - padB}" stroke="#f5a623" stroke-width="1" stroke-dasharray="4 3" />
      <text x="${Number(sx) + 4}" y="${padT + 11}" fill="#f5a623" font-size="10" font-family="JetBrains Mono, monospace">OUT-OF-SAMPLE</text>`;
  }

  const linePts = points.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(i).toFixed(1)},${yOf(p.equity).toFixed(1)}`).join(" ");
  const areaPts = `${linePts} L${xOf(points.length - 1).toFixed(1)},${H - padB} L${xOf(0).toFixed(1)},${H - padB} Z`;
  const last = points[points.length - 1].equity;
  const first = points[0].equity;
  const col = last >= first ? "#2ce6d6" : "#ff4d6d";
  const fillCol = last >= first ? "rgba(44,230,214,0.14)" : "rgba(255,77,109,0.14)";

  const step = Math.max(1, Math.floor(points.length / 45));
  let dots = "";
  for (let i = 0; i < points.length; i += step) {
    const p = points[i];
    dots += `<circle cx="${xOf(i).toFixed(1)}" cy="${yOf(p.equity).toFixed(1)}" r="5" fill="transparent" data-tip="${tipAttr(
      `${fmtShortDate(p.timestamp)} UTC\nEquity: $${fmtNum(p.equity)}${p.drawdownPct != null ? `\nDD: -${p.drawdownPct.toFixed(2)}%` : ""}`,
    )}" />`;
  }

  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="Equity Curve Chart">
    ${grid}
    ${splitLine}
    <path d="${areaPts}" fill="${fillCol}" />
    <path d="${linePts}" fill="none" stroke="${col}" stroke-width="1.65" />
    ${dots}
    <text x="${padL}" y="${H - 8}" fill="#6c8b95" font-size="10" font-family="JetBrains Mono, monospace">${fmtShortDate(points[0].timestamp)}</text>
    <text x="${W - padR}" y="${H - 8}" fill="#6c8b95" font-size="10" font-family="JetBrains Mono, monospace" text-anchor="end">${fmtShortDate(points[points.length - 1].timestamp)}</text>
  </svg>`;
}

export function renderDrawdownChart(points) {
  if (!points || points.length < 2) {
    return `<div class="empty-state">Drawdown curve appears once equity history has multiple observations.</div>`;
  }
  const W = 820;
  const H = 148;
  const padL = 56;
  const padR = 14;
  const padT = 12;
  const padB = 24;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxDd = Math.max(1, ...points.map((p) => Number(p.drawdownPct) || 0));

  const xOf = (i) => padL + (i / (points.length - 1)) * plotW;
  const yOf = (dd) => padT + (dd / maxDd) * plotH;

  const linePts = points.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(i).toFixed(1)},${yOf(Number(p.drawdownPct) || 0).toFixed(1)}`).join(" ");
  const areaPts = `${linePts} L${xOf(points.length - 1).toFixed(1)},${padT} L${xOf(0).toFixed(1)},${padT} Z`;

  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="Drawdown Chart">
    <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="#2b4550" />
    <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="#162830" stroke-dasharray="3 3" />
    <text x="${padL - 6}" y="${padT + 4}" fill="#6c8b95" font-size="9.5" font-family="JetBrains Mono, monospace" text-anchor="end">0%</text>
    <text x="${padL - 6}" y="${H - padB + 3}" fill="#ff4d6d" font-size="9.5" font-family="JetBrains Mono, monospace" text-anchor="end">-${maxDd.toFixed(1)}%</text>
    <path d="${areaPts}" fill="rgba(255,77,109,0.18)" />
    <path d="${linePts}" fill="none" stroke="#ff4d6d" stroke-width="1.4" />
    <text x="${padL}" y="${H - 6}" fill="#6c8b95" font-size="9.5" font-family="JetBrains Mono, monospace">${fmtShortDate(points[0].timestamp)}</text>
    <text x="${W - padR}" y="${H - 6}" fill="#6c8b95" font-size="9.5" font-family="JetBrains Mono, monospace" text-anchor="end">${fmtShortDate(points[points.length - 1].timestamp)}</text>
  </svg>`;
}

export function renderPnlSplitBar(realized, unrealized) {
  const maxAbs = Math.max(100, Math.abs(realized), Math.abs(unrealized));
  const rPct = Math.min(100, (Math.abs(realized) / maxAbs) * 100);
  const uPct = Math.min(100, (Math.abs(unrealized) / maxAbs) * 100);
  return `
    <div class="meter-row">
      <div class="meter-head"><span>Realized P&amp;L</span><span class="mono ${realized >= 0 ? "emerald" : "crimson"}">${realized >= 0 ? "+" : "-"}$${Math.abs(realized).toFixed(2)}</span></div>
      <div class="meter-track"><div class="meter-fill ${realized < 0 ? "danger" : ""}" style="width:${rPct.toFixed(1)}%"></div></div>
    </div>
    <div class="meter-row">
      <div class="meter-head"><span>Unrealized P&amp;L</span><span class="mono ${unrealized >= 0 ? "emerald" : "crimson"}">${unrealized >= 0 ? "+" : "-"}$${Math.abs(unrealized).toFixed(2)}</span></div>
      <div class="meter-track"><div class="meter-fill ${unrealized < 0 ? "danger" : ""}" style="width:${uPct.toFixed(1)}%"></div></div>
    </div>
  `;
}

export function renderForecastConeChart(candles, forecast) {
  if (!candles?.length || !forecast?.points?.length) {
    return `<div class="empty-state">Forecast unavailable.</div>`;
  }
  const hist = candles.slice(-32).map((c) => ({ ts: c.timestamp, v: c.close }));
  const pts = forecast.points;
  const W = 760;
  const H = 224;
  const padL = 66;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const totalN = hist.length + pts.length;

  let minV = Math.min(...hist.map((h) => h.v), ...pts.map((p) => p.lower95));
  let maxV = Math.max(...hist.map((h) => h.v), ...pts.map((p) => p.upper95));
  const pad = (maxV - minV) * 0.08 || 1;
  minV -= pad;
  maxV += pad;

  const xOf = (i) => padL + (i / Math.max(1, totalN - 1)) * plotW;
  const yOf = (v) => padT + (1 - (v - minV) / (maxV - minV)) * plotH;

  let grid = "";
  for (let g = 0; g <= 3; g += 1) {
    const v = minV + ((maxV - minV) * g) / 3;
    const y = yOf(v);
    grid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#162830" stroke-width="1" />`;
    grid += `<text x="${padL - 6}" y="${(y + 3).toFixed(1)}" fill="#6c8b95" font-size="10" font-family="JetBrains Mono, monospace" text-anchor="end">${fmtNum(v)}</text>`;
  }

  const startIdx = hist.length - 1;
  const histPath = hist.map((h, i) => `${i === 0 ? "M" : "L"}${xOf(i).toFixed(1)},${yOf(h.v).toFixed(1)}`).join(" ");
  const meanPath =
    `M${xOf(startIdx).toFixed(1)},${yOf(hist[startIdx].v).toFixed(1)} ` +
    pts.map((p, i) => `L${xOf(hist.length + i).toFixed(1)},${yOf(p.mean).toFixed(1)}`).join(" ");

  const cone95 =
    `M${xOf(startIdx).toFixed(1)},${yOf(hist[startIdx].v).toFixed(1)} ` +
    pts.map((p, i) => `L${xOf(hist.length + i).toFixed(1)},${yOf(p.upper95).toFixed(1)}`).join(" ") +
    " " +
    [...pts]
      .reverse()
      .map((p, i) => `L${xOf(hist.length + pts.length - 1 - i).toFixed(1)},${yOf(p.lower95).toFixed(1)}`)
      .join(" ") +
    " Z";

  const cone68 =
    `M${xOf(startIdx).toFixed(1)},${yOf(hist[startIdx].v).toFixed(1)} ` +
    pts.map((p, i) => `L${xOf(hist.length + i).toFixed(1)},${yOf(p.upper68).toFixed(1)}`).join(" ") +
    " " +
    [...pts]
      .reverse()
      .map((p, i) => `L${xOf(hist.length + pts.length - 1 - i).toFixed(1)},${yOf(p.lower68).toFixed(1)}`)
      .join(" ") +
    " Z";

  const dots = pts
    .map(
      (p, i) =>
        `<circle cx="${xOf(hist.length + i).toFixed(1)}" cy="${yOf(p.mean).toFixed(1)}" r="4.5" fill="transparent" data-tip="${tipAttr(
          `+${p.step} bar forecast\nMean: ${fmtNum(p.mean)}\n68%: ${fmtNum(p.lower68)} – ${fmtNum(p.upper68)}\n95%: ${fmtNum(p.lower95)} – ${fmtNum(p.upper95)}`,
        )}" />`,
    )
    .join("");

  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="EWMA Forecast Uncertainty Cone">
    ${grid}
    <path d="${cone95}" fill="rgba(192,132,252,0.12)" />
    <path d="${cone68}" fill="rgba(44,230,214,0.22)" />
    <path d="${histPath}" fill="none" stroke="#98b0b8" stroke-width="1.5" />
    <path d="${meanPath}" fill="none" stroke="#c084fc" stroke-width="1.6" stroke-dasharray="4 3" />
    ${dots}
    <text x="${padL}" y="${H - 6}" fill="#6c8b95" font-size="10" font-family="JetBrains Mono, monospace">Historical</text>
    <text x="${W - padR}" y="${H - 6}" fill="#c084fc" font-size="10" font-family="JetBrains Mono, monospace" text-anchor="end">+${forecast.horizonSteps} bars (68% / 95% bands)</text>
  </svg>`;
}
