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

  const slice = candles.slice(-90);
  const offset = candles.length - slice.length;

  const W = 820;
  const H = 318;
  const padL = 66;
  const padR = 14;
  const padT = 14;
  const padB = 58;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const volH = 40;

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
    for (const s of supports) if (s < minP) minP = s;
    for (const r of resistances) if (r > maxP) maxP = r;
  }
  if (!Number.isFinite(minP) || !Number.isFinite(maxP) || maxP <= minP) {
    minP = slice[0].close * 0.98;
    maxP = slice[0].close * 1.02;
  }
  const range = (maxP - minP) * 1.08;
  const loBound = minP - range * 0.04;
  const hiBound = loBound + range;

  const xOf = (i) => padL + ((i + 0.5) / slice.length) * plotW;
  const yOf = (p) => padT + (1 - (p - loBound) / (hiBound - loBound)) * (plotH - volH - 8);
  const candleW = Math.max(2, Math.min(8, (plotW / slice.length) * 0.62));
  const hitW = plotW / slice.length;

  let grid = "";
  for (let g = 0; g <= 4; g += 1) {
    const val = loBound + ((hiBound - loBound) * g) / 4;
    const y = yOf(val);
    grid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#1B333B" stroke-opacity="0.7" stroke-width="0.9" />`;
    grid += `<text x="${padL - 6}" y="${(y + 3).toFixed(1)}" fill="#6C8790" font-size="9.5" font-family="JetBrains Mono, monospace" text-anchor="end">${fmtNum(val)}</text>`;
  }

  let levelLines = "";
  if (showLevels) {
    for (const s of supports.slice(0, 2)) {
      const y = yOf(s);
      levelLines += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="rgba(44,230,214,0.48)" stroke-width="1" stroke-dasharray="4 4" />`;
      levelLines += `<text x="${W - padR - 4}" y="${(y - 3).toFixed(1)}" fill="#2CE6D6" font-size="8.5" font-family="JetBrains Mono, monospace" text-anchor="end">S ${fmtNum(s)}</text>`;
    }
    for (const r of resistances.slice(0, 2)) {
      const y = yOf(r);
      levelLines += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="rgba(224,72,86,0.55)" stroke-width="1" stroke-dasharray="4 4" />`;
      levelLines += `<text x="${W - padR - 4}" y="${(y - 3).toFixed(1)}" fill="#E04856" font-size="8.5" font-family="JetBrains Mono, monospace" text-anchor="end">R ${fmtNum(r)}</text>`;
    }
  }

  let bars = "";
  let vols = "";
  let hitZones = "";
  for (let i = 0; i < slice.length; i += 1) {
    const c = slice[i];
    const x = xOf(i);
    const up = c.close >= c.open;
    const col = up ? "#27D17F" : "#E04856";
    const yHi = yOf(c.high);
    const yLo = yOf(c.low);
    const yO = yOf(c.open);
    const yC = yOf(c.close);
    const bodyY = Math.min(yO, yC);
    const bodyH = Math.max(1.2, Math.abs(yO - yC));
    bars += `<line x1="${x.toFixed(1)}" y1="${yHi.toFixed(1)}" x2="${x.toFixed(1)}" y2="${yLo.toFixed(1)}" stroke="${col}" stroke-width="1.15" />`;
    bars += `<rect x="${(x - candleW / 2).toFixed(1)}" y="${bodyY.toFixed(1)}" width="${candleW.toFixed(1)}" height="${bodyH.toFixed(1)}" fill="${col}" rx="0.4" />`;

    if (maxV > 0) {
      const vh = (c.volume / maxV) * volH;
      vols += `<rect x="${(x - candleW / 2).toFixed(1)}" y="${(H - 22 - vh).toFixed(1)}" width="${candleW.toFixed(1)}" height="${vh.toFixed(1)}" fill="${up ? "rgba(39,209,127,0.28)" : "rgba(224,72,86,0.28)"}" />`;
    }

    const chg = c.open > 0 ? ((c.close - c.open) / c.open) * 100 : 0;
    const tip = `${fmtShortDate(c.timestamp)} UTC\nO: ${fmtNum(c.open)}  H: ${fmtNum(c.high)}\nL: ${fmtNum(c.low)}  C: ${fmtNum(c.close)}\nVol: ${fmtNum(c.volume)} (${chg >= 0 ? "+" : ""}${chg.toFixed(2)}%)`;
    hitZones += `<rect x="${(x - hitW / 2).toFixed(1)}" y="${padT}" width="${hitW.toFixed(1)}" height="${H - padT - 20}" fill="transparent" data-tip="${tipAttr(tip)}" />`;
  }

  const linePath = (arr, color, dash = "") => {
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
      ? `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.35" ${dash ? `stroke-dasharray="${dash}"` : ""} />`
      : "";
  };

  let overlays = "";
  if (showBollinger && indicators?.bollinger) {
    overlays += linePath(indicators.bollinger.upper, "rgba(200,85,232,0.58)", "3 3");
    overlays += linePath(indicators.bollinger.middle, "rgba(108,135,144,0.45)");
    overlays += linePath(indicators.bollinger.lower, "rgba(200,85,232,0.58)", "3 3");
  }
  if (showEma && indicators) {
    overlays += linePath(indicators.ema12, "#2CE6D6");
    overlays += linePath(indicators.ema26, "#E5A93C");
  }

  const labels = [0, Math.floor(slice.length / 2), slice.length - 1]
    .filter((i, idx, arr) => arr.indexOf(i) === idx)
    .map(
      (i) =>
        `<text x="${xOf(i).toFixed(1)}" y="${H - 6}" fill="#6C8790" font-size="9.5" font-family="JetBrains Mono, monospace" text-anchor="${
          i === 0 ? "start" : i === slice.length - 1 ? "end" : "middle"
        }">${fmtShortDate(slice[i].timestamp)}</text>`,
    )
    .join("");

  // Last-price horizontal guide & crisp right-side price pill (real close)
  const lastCandle = slice[slice.length - 1];
  const lastUp = lastCandle.close >= lastCandle.open;
  const lastY = yOf(lastCandle.close);
  const lastCol = lastUp ? "#27D17F" : "#E04856";
  const lastPriceGuide = `
    <line x1="${padL}" y1="${lastY.toFixed(1)}" x2="${W - padR}" y2="${lastY.toFixed(1)}" stroke="${lastCol}" stroke-opacity="0.5" stroke-width="0.9" stroke-dasharray="2 3" />
    <rect x="${(W - padR - 58).toFixed(1)}" y="${(lastY - 8).toFixed(1)}" width="58" height="16" rx="1.5" fill="#0D161B" stroke="${lastCol}" stroke-width="0.9" />
    <text x="${(W - padR - 4).toFixed(1)}" y="${(lastY + 3).toFixed(1)}" fill="${lastCol}" font-size="9" font-weight="700" font-family="JetBrains Mono, monospace" text-anchor="end">${fmtNum(lastCandle.close)}</text>
  `;

  // Real swing High/Low anchor callouts (matches reference chart marker tags)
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
      <circle cx="${hiX.toFixed(1)}" cy="${hiY.toFixed(1)}" r="2.6" fill="#E5A93C" />
      <text x="${hiX.toFixed(1)}" y="${Math.max(11, hiY - 5).toFixed(1)}" fill="#E5A93C" font-size="8.5" font-weight="700" font-family="JetBrains Mono, monospace" text-anchor="${hiAnchor}">HI ${fmtNum(slice[hiIdx].high)}</text>
      <circle cx="${loX.toFixed(1)}" cy="${loY.toFixed(1)}" r="2.6" fill="#2CE6D6" />
      <text x="${loX.toFixed(1)}" y="${Math.min(H - padB - 6, loY + 11).toFixed(1)}" fill="#2CE6D6" font-size="8.5" font-weight="700" font-family="JetBrains Mono, monospace" text-anchor="${loAnchor}">LO ${fmtNum(slice[loIdx].low)}</text>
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
      const tone = al.severity === "CRITICAL" ? "#E04856" : al.severity === "WARN" ? "#E5A93C" : "#C855E8";
      const tag = String(al.label || "ALT").toUpperCase().replace(/[^A-Z0-9_./-]/g, "").slice(0, 8) || "ALT";
      const tip = tipAttr(`${al.label || "Alert"}\n${fmtShortDate(al.timestamp)} UTC\n${al.message || ""}`);
      alertMarkers += `
        <g data-tip="${tip}" style="cursor:pointer;">
          <line x1="${ax.toFixed(1)}" y1="${padT}" x2="${ax.toFixed(1)}" y2="${(H - padB).toFixed(1)}" stroke="${tone}" stroke-opacity="0.34" stroke-width="1" stroke-dasharray="2 3" />
          <polygon points="${ax.toFixed(1)},${Math.max(padT + 2, ay - 6).toFixed(1)} ${(ax - 4).toFixed(1)},${Math.max(padT - 4, ay - 12).toFixed(1)} ${(ax + 4).toFixed(1)},${Math.max(padT - 4, ay - 12).toFixed(1)}" fill="${tone}" />
          <text x="${ax.toFixed(1)}" y="${Math.max(padT + 10, ay - 15).toFixed(1)}" fill="${tone}" font-size="8" font-weight="700" font-family="JetBrains Mono, monospace" text-anchor="middle">${tag}</text>
        </g>
      `;
    }
  }

  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="OHLCV Candlestick Chart">
    ${grid}
    ${levelLines}
    ${lastPriceGuide}
    ${vols}
    ${overlays}
    ${bars}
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
    <line x1="${padL}" y1="${yOf(70).toFixed(1)}" x2="${W - padR}" y2="${yOf(70).toFixed(1)}" stroke="rgba(216,58,68,0.48)" stroke-dasharray="3 3" />
    <line x1="${padL}" y1="${yOf(50).toFixed(1)}" x2="${W - padR}" y2="${yOf(50).toFixed(1)}" stroke="#242a30" />
    <line x1="${padL}" y1="${yOf(30).toFixed(1)}" x2="${W - padR}" y2="${yOf(30).toFixed(1)}" stroke="rgba(83,186,165,0.48)" stroke-dasharray="3 3" />
    <text x="${padL - 5}" y="${(yOf(70) + 3).toFixed(1)}" fill="#5d6870" font-size="9" font-family="JetBrains Mono, monospace" text-anchor="end">70</text>
    <text x="${padL - 5}" y="${(yOf(30) + 3).toFixed(1)}" fill="#5d6870" font-size="9" font-family="JetBrains Mono, monospace" text-anchor="end">30</text>
    ${path ? `<path d="${path}" fill="none" stroke="#53baa5" stroke-width="1.4" />` : ""}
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
    bars += `<rect x="${(xOf(i) - bw / 2).toFixed(1)}" y="${Math.min(zeroY, y).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, Math.abs(zeroY - y)).toFixed(1)}" fill="${v >= 0 ? "rgba(16,185,129,0.55)" : "rgba(239,68,68,0.55)"}" data-tip="${tipAttr(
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
    <line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${W - padR}" y2="${zeroY.toFixed(1)}" stroke="#353e46" />
    <text x="${padL - 5}" y="${(zeroY + 3).toFixed(1)}" fill="#5d6870" font-size="9" font-family="JetBrains Mono, monospace" text-anchor="end">0</text>
    ${bars}
    ${mkPath(line, "#53baa5")}
    ${mkPath(sig, "#c9942a")}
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
    grid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#1b2126" stroke-width="1" />`;
    grid += `<text x="${padL - 6}" y="${(y + 3).toFixed(1)}" fill="#5d6870" font-size="10" font-family="JetBrains Mono, monospace" text-anchor="end">$${fmtNum(v)}</text>`;
  }

  let splitLine = "";
  if (options.splitIndex && options.splitIndex > 0 && options.splitIndex < points.length) {
    const sx = xOf(options.splitIndex).toFixed(1);
    splitLine = `<line x1="${sx}" y1="${padT}" x2="${sx}" y2="${H - padB}" stroke="#c9942a" stroke-width="1" stroke-dasharray="4 3" />
      <text x="${Number(sx) + 4}" y="${padT + 11}" fill="#c9942a" font-size="10" font-family="JetBrains Mono, monospace">OUT-OF-SAMPLE</text>`;
  }

  const linePts = points.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(i).toFixed(1)},${yOf(p.equity).toFixed(1)}`).join(" ");
  const areaPts = `${linePts} L${xOf(points.length - 1).toFixed(1)},${H - padB} L${xOf(0).toFixed(1)},${H - padB} Z`;
  const last = points[points.length - 1].equity;
  const first = points[0].equity;
  const col = last >= first ? "#53baa5" : "#d83a44";
  const fillCol = last >= first ? "rgba(73,143,136,0.14)" : "rgba(216,58,68,0.14)";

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
    <text x="${padL}" y="${H - 8}" fill="#5d6870" font-size="10" font-family="JetBrains Mono, monospace">${fmtShortDate(points[0].timestamp)}</text>
    <text x="${W - padR}" y="${H - 8}" fill="#5d6870" font-size="10" font-family="JetBrains Mono, monospace" text-anchor="end">${fmtShortDate(points[points.length - 1].timestamp)}</text>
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
    <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="#353e46" />
    <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="#1b2126" stroke-dasharray="3 3" />
    <text x="${padL - 6}" y="${padT + 4}" fill="#5d6870" font-size="9.5" font-family="JetBrains Mono, monospace" text-anchor="end">0%</text>
    <text x="${padL - 6}" y="${H - padB + 3}" fill="#d83a44" font-size="9.5" font-family="JetBrains Mono, monospace" text-anchor="end">-${maxDd.toFixed(1)}%</text>
    <path d="${areaPts}" fill="rgba(216,58,68,0.18)" />
    <path d="${linePts}" fill="none" stroke="#d83a44" stroke-width="1.4" />
    <text x="${padL}" y="${H - 6}" fill="#5d6870" font-size="9.5" font-family="JetBrains Mono, monospace">${fmtShortDate(points[0].timestamp)}</text>
    <text x="${W - padR}" y="${H - 6}" fill="#5d6870" font-size="9.5" font-family="JetBrains Mono, monospace" text-anchor="end">${fmtShortDate(points[points.length - 1].timestamp)}</text>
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
    grid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#1b2126" stroke-width="1" />`;
    grid += `<text x="${padL - 6}" y="${(y + 3).toFixed(1)}" fill="#5d6870" font-size="10" font-family="JetBrains Mono, monospace" text-anchor="end">${fmtNum(v)}</text>`;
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
    <path d="${cone95}" fill="rgba(124,98,204,0.12)" />
    <path d="${cone68}" fill="rgba(73,143,136,0.22)" />
    <path d="${histPath}" fill="none" stroke="#98a4ac" stroke-width="1.5" />
    <path d="${meanPath}" fill="none" stroke="#a38cf0" stroke-width="1.6" stroke-dasharray="4 3" />
    ${dots}
    <text x="${padL}" y="${H - 6}" fill="#5d6870" font-size="10" font-family="JetBrains Mono, monospace">Historical</text>
    <text x="${W - padR}" y="${H - 6}" fill="#a38cf0" font-size="10" font-family="JetBrains Mono, monospace" text-anchor="end">+${forecast.horizonSteps} bars (68% / 95% bands)</text>
  </svg>`;
}
