// Pure SVG institutional chart renderers (zero external CDN dependency)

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

export function renderCandlestickChart(candles, indicators, options = {}) {
  if (!candles || candles.length === 0) {
    return `<div class="empty-state">No validated OHLCV candles available for this selection.</div>`;
  }
  const showEma = Boolean(options.showEma);
  const showBollinger = Boolean(options.showBollinger);
  const slice = candles.slice(-90);
  const offset = candles.length - slice.length;

  const W = 820;
  const H = 310;
  const padL = 64;
  const padR = 14;
  const padT = 14;
  const padB = 56;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const volH = 38;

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

  let grid = "";
  for (let g = 0; g <= 4; g += 1) {
    const val = loBound + ((hiBound - loBound) * g) / 4;
    const y = yOf(val);
    grid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#1b2b27" stroke-width="1" />`;
    grid += `<text x="${padL - 6}" y="${(y + 3).toFixed(1)}" fill="#6f857e" font-size="10" font-family="JetBrains Mono, monospace" text-anchor="end">${fmtNum(val)}</text>`;
  }

  let bars = "";
  let vols = "";
  for (let i = 0; i < slice.length; i += 1) {
    const c = slice[i];
    const x = xOf(i);
    const up = c.close >= c.open;
    const col = up ? "#10b981" : "#ef4444";
    const yHi = yOf(c.high);
    const yLo = yOf(c.low);
    const yO = yOf(c.open);
    const yC = yOf(c.close);
    const bodyY = Math.min(yO, yC);
    const bodyH = Math.max(1.2, Math.abs(yO - yC));
    bars += `<line x1="${x.toFixed(1)}" y1="${yHi.toFixed(1)}" x2="${x.toFixed(1)}" y2="${yLo.toFixed(1)}" stroke="${col}" stroke-width="1.1" />`;
    bars += `<rect x="${(x - candleW / 2).toFixed(1)}" y="${bodyY.toFixed(1)}" width="${candleW.toFixed(1)}" height="${bodyH.toFixed(1)}" fill="${col}" rx="0.5" />`;

    if (maxV > 0) {
      const vh = (c.volume / maxV) * volH;
      vols += `<rect x="${(x - candleW / 2).toFixed(1)}" y="${(H - 22 - vh).toFixed(1)}" width="${candleW.toFixed(1)}" height="${vh.toFixed(1)}" fill="${up ? "rgba(16,185,129,0.28)" : "rgba(239,68,68,0.28)"}" />`;
    }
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
      ? `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.4" ${dash ? `stroke-dasharray="${dash}"` : ""} />`
      : "";
  };

  let overlays = "";
  if (showBollinger && indicators?.bollinger) {
    overlays += linePath(indicators.bollinger.upper, "rgba(156,176,169,0.65)", "3 3");
    overlays += linePath(indicators.bollinger.middle, "rgba(156,176,169,0.45)");
    overlays += linePath(indicators.bollinger.lower, "rgba(156,176,169,0.65)", "3 3");
  }
  if (showEma && indicators) {
    overlays += linePath(indicators.ema12, "#34d399");
    overlays += linePath(indicators.ema26, "#f59e0b");
  }

  const labels = [0, Math.floor(slice.length / 2), slice.length - 1]
    .filter((i, idx, arr) => arr.indexOf(i) === idx)
    .map(
      (i) =>
        `<text x="${xOf(i).toFixed(1)}" y="${H - 6}" fill="#6f857e" font-size="10" font-family="JetBrains Mono, monospace" text-anchor="${
          i === 0 ? "start" : i === slice.length - 1 ? "end" : "middle"
        }">${fmtShortDate(slice[i].timestamp)}</text>`,
    )
    .join("");

  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="OHLCV Candlestick Chart">
    ${grid}
    ${vols}
    ${overlays}
    ${bars}
    ${labels}
  </svg>`;
}

export function renderEquityCurveChart(points, options = {}) {
  if (!points || points.length < 2) {
    return `<div class="empty-state">Execute trades or run a backtest to populate the equity curve.</div>`;
  }
  const W = 820;
  const H = 220;
  const padL = 68;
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
    grid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#1b2b27" stroke-width="1" />`;
    grid += `<text x="${padL - 6}" y="${(y + 3).toFixed(1)}" fill="#6f857e" font-size="10" font-family="JetBrains Mono, monospace" text-anchor="end">$${fmtNum(v)}</text>`;
  }

  let splitLine = "";
  if (options.splitIndex && options.splitIndex > 0 && options.splitIndex < points.length) {
    const sx = xOf(options.splitIndex).toFixed(1);
    splitLine = `<line x1="${sx}" y1="${padT}" x2="${sx}" y2="${H - padB}" stroke="#f59e0b" stroke-width="1" stroke-dasharray="4 3" />
      <text x="${Number(sx) + 4}" y="${padT + 11}" fill="#f59e0b" font-size="10" font-family="JetBrains Mono, monospace">OOS</text>`;
  }

  const linePts = points.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(i).toFixed(1)},${yOf(p.equity).toFixed(1)}`).join(" ");
  const areaPts = `${linePts} L${xOf(points.length - 1).toFixed(1)},${H - padB} L${xOf(0).toFixed(1)},${H - padB} Z`;
  const last = points[points.length - 1].equity;
  const first = points[0].equity;
  const col = last >= first ? "#10b981" : "#ef4444";
  const fillCol = last >= first ? "rgba(16,185,129,0.12)" : "rgba(239,68,68,0.12)";

  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="Equity Curve">
    ${grid}
    ${splitLine}
    <path d="${areaPts}" fill="${fillCol}" />
    <path d="${linePts}" fill="none" stroke="${col}" stroke-width="1.8" />
    <text x="${padL}" y="${H - 8}" fill="#6f857e" font-size="10" font-family="JetBrains Mono, monospace">${fmtShortDate(points[0].timestamp)}</text>
    <text x="${W - padR}" y="${H - 8}" fill="#6f857e" font-size="10" font-family="JetBrains Mono, monospace" text-anchor="end">${fmtShortDate(points[points.length - 1].timestamp)}</text>
  </svg>`;
}

export function renderForecastConeChart(candles, forecast) {
  if (!candles?.length || !forecast?.points?.length) {
    return `<div class="empty-state">Forecast unavailable.</div>`;
  }
  const hist = candles.slice(-32).map((c) => ({ ts: c.timestamp, v: c.close }));
  const pts = forecast.points;
  const W = 760;
  const H = 220;
  const padL = 64;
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
    grid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#1b2b27" stroke-width="1" />`;
    grid += `<text x="${padL - 6}" y="${(y + 3).toFixed(1)}" fill="#6f857e" font-size="10" font-family="JetBrains Mono, monospace" text-anchor="end">${fmtNum(v)}</text>`;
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

  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="EWMA Forecast Uncertainty Cone">
    ${grid}
    <path d="${cone95}" fill="rgba(16,185,129,0.09)" />
    <path d="${cone68}" fill="rgba(16,185,129,0.20)" />
    <path d="${histPath}" fill="none" stroke="#9cb0a9" stroke-width="1.6" />
    <path d="${meanPath}" fill="none" stroke="#34d399" stroke-width="1.7" stroke-dasharray="4 3" />
    <text x="${padL}" y="${H - 6}" fill="#6f857e" font-size="10" font-family="JetBrains Mono, monospace">Historical</text>
    <text x="${W - padR}" y="${H - 6}" fill="#34d399" font-size="10" font-family="JetBrains Mono, monospace" text-anchor="end">+${forecast.horizonSteps} bars (68% / 95% bands)</text>
  </svg>`;
}
