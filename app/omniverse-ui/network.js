// Stage C Precision Reference Conduit: Dense 38+ strand layered cubic Bezier fibre-optic network (pure SVG, zero globe/sphere)

export const ENGINE_DEPENDENCIES = {
  OMNI_DATA: [],
  OMNI_INTELLIGENCE: ["OMNI_DATA", "OMNI_QUANT"],
  OMNI_QUANT: ["OMNI_DATA"],
  OMNI_PREDICT: ["OMNI_DATA"],
  OMNI_BACKTEST: ["OMNI_DATA", "OMNI_QUANT"],
  OMNI_GUARD: ["OMNI_QUANT", "OMNI_PREDICT"],
  OMNI_EXECUTE: ["OMNI_DATA", "OMNI_GUARD"],
  OMNI_PERFORMANCE: ["OMNI_EXECUTE", "OMNI_BACKTEST"],
};

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function statusStroke(status, killEngaged) {
  if (killEngaged) return "#E04856";
  if (status === "HEALTHY") return "#2CE6D6";
  if (status === "SIMULATED") return "#27D17F";
  if (status === "DEGRADED") return "#E5A93C";
  if (status === "OFFLINE") return "#E04856";
  return "#3E5861";
}

// Reconstructs the dense central vertical fibre-optic conduit (~16% screen width) between the 6 left telemetry cards & 3-tier right modules
export function renderVerticalFlowSpine(engines, selectedId, options = {}) {
  const byId = new Map((engines || []).map((e) => [e.id, e]));
  const killEngaged = Boolean(options.killSwitchEngaged);
  const W = 210;
  const H = 620;
  const cx = 104;
  const cy = 286;

  // 6 tightly spaced anchor points matching the 6 left telemetry cards
  const leftCards = [
    { y: 48, col: "#2CE6D6", targetId: "OMNI_DATA" },
    { y: 146, col: "#27D17F", targetId: "OMNI_EXECUTE" },
    { y: 244, col: "#2CE6D6", targetId: "OMNI_EXECUTE" },
    { y: 342, col: "#C855E8", targetId: "OMNI_QUANT" },
    { y: 444, col: killEngaged ? "#E04856" : "#E5A93C", targetId: "OMNI_GUARD" },
    { y: 544, col: "#27D17F", targetId: "OMNI_PERFORMANCE" },
  ];

  // Right workspace 3-tier anchors: Tier 1 context strip, Tier 2 engines (E1–E3), Tier 3 engines (E4–E8 + matrix), Chart bus
  const rightTargets = [
    { id: "PLAN_FEED", y: 38, col: "#2CE6D6", speed: "slow", alwaysPulse: true },
    { id: "OMNI_DATA", y: 108, col: "#2CE6D6", speed: "fast" },
    { id: "OMNI_INTELLIGENCE", y: 142, col: "#C855E8", speed: "med" },
    { id: "OMNI_QUANT", y: 176, col: "#27D17F", speed: "fast" },
    { id: "OMNI_GUARD", y: 252, col: killEngaged ? "#E04856" : "#E5A93C", speed: "fast" },
    { id: "OMNI_PREDICT", y: 294, col: "#C855E8", speed: "slow" },
    { id: "OMNI_EXECUTE", y: 336, col: "#2CE6D6", speed: "fast" },
    { id: "OMNI_PERFORMANCE", y: 378, col: "#E04856", speed: "med" },
    { id: "OMNI_BACKTEST", y: 416, col: "#27D17F", speed: "slow" },
    { id: "ENGINE_TOTAL", y: 454, col: "#27D17F", speed: "fast", alwaysPulse: true },
  ];

  const hubCol = killEngaged ? "#E04856" : "#2CE6D6";
  const hubSecondary = killEngaged ? "#E5A93C" : "#27D17F";

  const defs = `
    <defs>
      <radialGradient id="omniHubGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${hubCol}" stop-opacity="0.48" />
        <stop offset="35%" stop-color="${hubSecondary}" stop-opacity="0.16" />
        <stop offset="70%" stop-color="#1B333B" stop-opacity="0.06" />
        <stop offset="100%" stop-color="#090E12" stop-opacity="0" />
      </radialGradient>
      <linearGradient id="omniSpineFade" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#1B333B" stop-opacity="0" />
        <stop offset="12%" stop-color="#2CE6D6" stop-opacity="0.55" />
        <stop offset="48%" stop-color="${hubCol}" stop-opacity="0.95" />
        <stop offset="86%" stop-color="#27D17F" stop-opacity="0.5" />
        <stop offset="100%" stop-color="#1B333B" stop-opacity="0" />
      </linearGradient>
    </defs>
  `;

  // 1. Dense 15-strand vertical optical backbone (curves slightly around central hub)
  const trunkOffsets = [-28, -22, -17, -13, -9, -6, -3, 0, 3, 6, 9, 13, 17, 22, 28];
  const trunkColors = [
    "#1B333B",
    "#2CE6D6",
    "#1B333B",
    "#C855E8",
    "#27D17F",
    "#1B333B",
    "#E5A93C",
    "url(#omniSpineFade)",
    "#2CE6D6",
    "#1B333B",
    "#27D17F",
    "#C855E8",
    "#1B333B",
    "#E04856",
    "#1B333B",
  ];
  const backbone = trunkOffsets
    .map((dx, i) => {
      const col = trunkColors[i];
      const absDx = Math.abs(dx);
      const baseOp = dx === 0 ? 0.85 : absDx <= 9 ? 0.34 : absDx <= 17 ? 0.2 : 0.13;
      const pulseCls = i === 1 || i === 8 ? "spine-flow-fast" : i === 4 || i === 10 ? "spine-flow" : i === 3 || i === 6 || i === 11 ? "spine-flow-slow" : "";
      const bulge = dx === 0 ? 0 : dx * 1.32;
      const d = `M${cx + dx},6 C${cx + dx * 0.55},145 ${cx + bulge},${cy - 84} ${cx + bulge},${cy} C${cx + bulge},${cy + 84} ${cx + dx * 0.55},475 ${cx + dx},${H - 6}`;
      return `
        <path d="${d}" fill="none" stroke="${col}" stroke-opacity="${baseOp}" stroke-width="${dx === 0 ? 1.4 : absDx <= 6 ? 0.85 : 0.6}" />
        ${pulseCls ? `<path d="${d}" fill="none" stroke="${col}" stroke-opacity="${absDx <= 9 ? 0.72 : 0.45}" stroke-width="${absDx <= 9 ? 0.95 : 0.7}" class="${pulseCls}" style="animation-delay:${(i * 0.27).toFixed(2)}s" />` : ""}
      `;
    })
    .join("");

  // 2. Micro cross-bus ladder ticks and junction nodes along spine
  const rungs = Array.from({ length: 28 }, (_, i) => {
    const y = 24 + i * 21;
    const nearHub = Math.abs(y - cy) < 52;
    const span = nearHub ? 24 : i % 4 === 0 ? 18 : 11;
    const col = nearHub ? hubCol : i % 5 === 0 ? "#2CE6D6" : "#1B333B";
    return `
      <line x1="${cx - span}" y1="${y}" x2="${cx + span}" y2="${y}" stroke="${col}" stroke-opacity="${nearHub ? 0.42 : 0.26}" stroke-width="0.6" />
      ${i % 3 === 0 ? `<circle cx="${cx + (i % 2 === 0 ? -span : span)}" cy="${y}" r="${nearHub ? 1.7 : 1.1}" fill="${col}" fill-opacity="${nearHub ? 0.88 : 0.55}" />` : ""}
    `;
  }).join("");

  // 3. Layered Bezier bundles from 6 left telemetry cards into central spine (3 strands per card = 18 strands)
  const leftCurves = leftCards
    .map((lc, i) => {
      const active = selectedId === lc.targetId;
      const spread = (i - 2.5) * 16;
      const dMain = `M0,${lc.y} C46,${lc.y} 60,${cy + spread} ${cx - 8},${cy + spread * 0.72}`;
      const dTop = `M0,${lc.y - 8} C34,${lc.y - 6} 56,${lc.y + (cy - lc.y) * 0.42} ${cx - 14},${cy + spread - 12}`;
      const dBot = `M0,${lc.y + 8} C40,${lc.y + 12} 66,${cy + spread + 18} ${cx - 6},${cy + spread + 14}`;
      return `
        <path d="${dMain}" fill="none" stroke="${lc.col}" stroke-opacity="${active ? 0.92 : 0.42}" stroke-width="${active ? 1.35 : 0.9}" />
        <path d="${dMain}" fill="none" stroke="${active ? "#DCE8EC" : lc.col}" stroke-opacity="${active ? 0.85 : 0.65}" stroke-width="${active ? 1.15 : 0.8}" class="${i % 2 === 0 ? "spine-flow-fast" : "spine-flow"}" style="animation-delay:${(i * 0.22).toFixed(2)}s" />
        <path d="${dTop}" fill="none" stroke="${lc.col}" stroke-opacity="${active ? 0.46 : 0.17}" stroke-width="0.65" />
        <path d="${dBot}" fill="none" stroke="${lc.col}" stroke-opacity="${active ? 0.36 : 0.15}" stroke-width="0.65" class="spine-flow-slow" style="animation-delay:${(i * 0.35).toFixed(2)}s" />
        <circle cx="3" cy="${lc.y}" r="${active ? 2.8 : 2}" fill="${lc.col}" />
        <circle cx="3" cy="${lc.y}" r="${active ? 6 : 4}" fill="none" stroke="${lc.col}" stroke-opacity="0.32" stroke-width="0.7" />
      `;
    })
    .join("");

  // 4. Layered Bezier bundles fanning out from central spine to right 3-tier workspace (3 strands per target = 30 strands)
  const rightCurves = rightTargets
    .map((n, idx) => {
      const eng = byId.get(n.id);
      const isSel = selectedId === n.id;
      const stroke = eng ? statusStroke(eng.status, n.id === "OMNI_GUARD" && killEngaged) : n.col;
      const sy = cy + (idx - 4.5) * 11;
      const dMain = `M${cx + 8},${sy} C148,${sy} 162,${n.y} ${W},${n.y}`;
      const dUp = `M${cx + 12},${sy - 6} C140,${sy - 18} 160,${n.y - 8} ${W},${n.y - 5}`;
      const dDn = `M${cx + 10},${sy + 6} C146,${sy + 18} 164,${n.y + 8} ${W},${n.y + 5}`;
      const activeFlow = Boolean(n.alwaysPulse || isSel || (eng && eng.invocationCount > 0));
      const flowCls = n.speed === "fast" ? "spine-flow-fast" : n.speed === "slow" ? "spine-flow-slow" : "spine-flow";
      return `
        <path d="${dMain}" fill="none" stroke="${stroke}" stroke-opacity="${isSel ? 0.96 : 0.4}" stroke-width="${isSel ? 1.55 : 0.9}" />
        ${activeFlow ? `<path d="${dMain}" fill="none" stroke="${isSel ? "#DCE8EC" : stroke}" stroke-opacity="${isSel ? 0.92 : 0.72}" stroke-width="${isSel ? 1.25 : 0.9}" class="${flowCls}" style="animation-delay:${(idx * 0.16).toFixed(2)}s" />` : ""}
        <path d="${dUp}" fill="none" stroke="${stroke}" stroke-opacity="${isSel ? 0.5 : 0.14}" stroke-width="0.65" />
        <path d="${dDn}" fill="none" stroke="${stroke}" stroke-opacity="${isSel ? 0.42 : 0.12}" stroke-width="0.65" />
        <circle cx="${W - 3}" cy="${n.y}" r="${isSel ? 3 : 2}" fill="${stroke}" />
        ${isSel ? `<circle cx="${W - 3}" cy="${n.y}" r="6.5" fill="none" stroke="${stroke}" stroke-opacity="0.65" stroke-width="0.9" class="hub-ring-pulse" />` : ""}
      `;
    })
    .join("");

  // 5. Lower chart data conduit feeding candlestick plot directly (3 distinct cyan/emerald/amber strands)
  const chartBus = `
    <path d="M${cx + 2},${cy + 46} C106,495 140,542 ${W},542" fill="none" stroke="#2CE6D6" stroke-opacity="0.45" stroke-width="1.1" />
    <path d="M${cx + 2},${cy + 46} C106,495 140,542 ${W},542" fill="none" stroke="#2CE6D6" stroke-opacity="0.9" stroke-width="1" class="spine-flow-fast" />
    <path d="M${cx - 6},${cy + 56} C98,512 138,556 ${W},556" fill="none" stroke="#27D17F" stroke-opacity="0.32" stroke-width="0.8" class="spine-flow" />
    <path d="M${cx - 12},${cy + 64} C92,526 142,570 ${W},570" fill="none" stroke="#E5A93C" stroke-opacity="0.28" stroke-width="0.7" class="spine-flow-slow" />
    <circle cx="${W - 3}" cy="542" r="2.4" fill="#2CE6D6" />
    <circle cx="${W - 3}" cy="556" r="1.8" fill="#27D17F" />
    <circle cx="${W - 3}" cy="570" r="1.6" fill="#E5A93C" />
  `;

  // 6. Central OMNI optical junction core (sharp terminal emblem, NOT a large globe)
  const hub = `
    <g transform="translate(${cx}, ${cy})">
      <circle r="54" fill="url(#omniHubGlow)" class="hub-halo" />
      <circle r="32" fill="none" stroke="${hubCol}" stroke-opacity="0.24" stroke-width="0.8" stroke-dasharray="2 4" class="hub-ring-pulse" />
      <circle r="24" fill="none" stroke="${hubSecondary}" stroke-opacity="0.3" stroke-width="0.75" />
      <polygon points="0,-19 17,-9 17,9 0,19 -17,9 -17,-9" fill="#0A1216" stroke="${hubCol}" stroke-width="1.35" style="filter:drop-shadow(0 0 8px ${hubCol}55);" />
      <polygon points="0,-13 11,-6 11,6 0,13 -11,6 -11,-6" fill="none" stroke="${hubSecondary}" stroke-opacity="0.45" stroke-width="0.7" />
      <text y="3" text-anchor="middle" fill="#DCE8EC" font-size="8" font-weight="700" font-family="JetBrains Mono, monospace" letter-spacing="0.06em">OMNI</text>
    </g>
  `;

  return `
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="ref-spine-svg" role="img" aria-label="Omniverse Fibre-Optic Signal Conduit">
      ${defs}
      ${backbone}
      ${rungs}
      ${leftCurves}
      ${rightCurves}
      ${chartBus}
      ${hub}
    </svg>
  `;
}

// Compact horizontal dependency schematic for the Engine Control page (exact Stage C palette)
export function renderCommandNetwork(engines, selectedId, options = {}) {
  const byId = new Map((engines || []).map((e) => [e.id, e]));
  const killEngaged = Boolean(options.killSwitchEngaged);
  const cols = [
    { x: 18, items: ["OMNI_DATA"] },
    { x: 192, items: ["OMNI_INTELLIGENCE", "OMNI_QUANT", "OMNI_PREDICT"] },
    { x: 376, items: ["OMNI_BACKTEST", "OMNI_GUARD"] },
    { x: 542, items: ["OMNI_EXECUTE", "OMNI_PERFORMANCE"] },
  ];
  const pos = {
    OMNI_DATA: { x: 88, y: 126 },
    OMNI_INTELLIGENCE: { x: 262, y: 52 },
    OMNI_QUANT: { x: 262, y: 126 },
    OMNI_PREDICT: { x: 262, y: 200 },
    OMNI_BACKTEST: { x: 446, y: 86 },
    OMNI_GUARD: { x: 446, y: 168 },
    OMNI_EXECUTE: { x: 612, y: 86 },
    OMNI_PERFORMANCE: { x: 612, y: 168 },
  };
  const edges = [
    ["OMNI_DATA", "OMNI_INTELLIGENCE"],
    ["OMNI_DATA", "OMNI_QUANT"],
    ["OMNI_DATA", "OMNI_PREDICT"],
    ["OMNI_INTELLIGENCE", "OMNI_QUANT"],
    ["OMNI_QUANT", "OMNI_BACKTEST"],
    ["OMNI_QUANT", "OMNI_GUARD"],
    ["OMNI_PREDICT", "OMNI_GUARD"],
    ["OMNI_GUARD", "OMNI_EXECUTE"],
    ["OMNI_BACKTEST", "OMNI_PERFORMANCE"],
    ["OMNI_EXECUTE", "OMNI_PERFORMANCE"],
  ];

  const wireSvg = edges
    .map(([aId, bId]) => {
      const a = pos[aId];
      const b = pos[bId];
      const isAct = selectedId === aId || selectedId === bId;
      const err = aId === "OMNI_GUARD" && killEngaged;
      const col = err ? "#E04856" : isAct ? "#2CE6D6" : "#1B333B";
      const mx = (a.x + b.x) / 2;
      return `<path d="M${a.x + 62},${a.y} C${mx},${a.y} ${mx},${b.y} ${b.x - 62},${b.y}" fill="none" stroke="${col}" stroke-width="${isAct ? 1.5 : 1}" ${isAct ? `class="spine-flow"` : ""} />`;
    })
    .join("");

  const nodeSvg = cols
    .flatMap((c) => c.items)
    .map((id) => {
      const p = pos[id];
      const eng = byId.get(id);
      const isSel = selectedId === id;
      const stroke = statusStroke(eng?.status, id === "OMNI_GUARD" && killEngaged);
      const code = eng?.code || "?";
      const shortName = id.replace("OMNI_", "").toLowerCase();
      const tip = eng
        ? `${eng.code} ${eng.name}\nStatus: ${eng.status}\nCalls: ${eng.invocationCount} · Err: ${eng.errorCount}`
        : `${id}: UNAVAILABLE`;
      return `
        <g data-select-engine="${esc(id)}" data-tip="${esc(tip)}" role="button" tabindex="0" style="cursor:pointer;">
          <rect x="${p.x - 62}" y="${p.y - 22}" width="124" height="44" rx="2"
            fill="${isSel ? "#11222A" : "#0D161B"}" stroke="${isSel ? "#2CE6D6" : stroke}" stroke-width="${isSel ? 1.5 : 1}" />
          <line x1="${p.x - 62}" y1="${p.y - 22}" x2="${p.x + 62}" y2="${p.y - 22}" stroke="${stroke}" stroke-width="2" />
          <text x="${p.x - 54}" y="${p.y - 4}" fill="${stroke}" font-size="9" font-weight="700" font-family="JetBrains Mono, monospace">${esc(code)} · ${esc(eng?.status || "N/A")}</text>
          <text x="${p.x - 54}" y="${p.y + 12}" fill="#DCE8EC" font-size="11" font-weight="700" font-family="JetBrains Mono, monospace">${esc(shortName)}</text>
          <text x="${p.x + 54}" y="${p.y + 12}" fill="#6C8790" font-size="9.5" font-family="JetBrains Mono, monospace" text-anchor="end">${eng ? eng.invocationCount : "—"}</text>
        </g>`;
    })
    .join("");

  return `
    <div style="background:#090E12;border:1px solid var(--border);padding:8px;overflow:hidden;">
      <svg viewBox="0 0 700 250" class="chart-svg" role="img" aria-label="Omniverse Eight-Engine Pipeline Map">
        ${wireSvg}
        ${nodeSvg}
      </svg>
    </div>
  `;
}

export function renderSelectedEngineInspector(engine) {
  if (!engine) {
    return `<div class="cmd-inspector-empty">Select any engine node (E1–E8) to inspect real telemetry and dependencies.</div>`;
  }
  const deps = ENGINE_DEPENDENCIES[engine.id] || [];
  const col = statusStroke(engine.status, false);
  return `
    <div class="cmd-inspector">
      <div class="cmd-inspector-head">
        <div>
          <span style="color:${col};font-size:10px;font-weight:700;">${esc(engine.code)} · ${esc(engine.status)}</span>
          <div style="font-weight:700;font-size:13.5px;margin-top:2px;">${esc(engine.name)}</div>
        </div>
        <span class="cmd-div-tag">${engine.division === "PROPRIETARY_TRADING" ? "PROP" : "FINTECH"}</span>
      </div>
      <p style="font-family:var(--font-sans);font-size:11.5px;color:var(--text-secondary);margin:0 0 8px;">${esc(engine.responsibility)}</p>
      <div class="cmd-stat-row">
        <div><span class="kpi-label">Calls</span><div>${engine.invocationCount}</div></div>
        <div><span class="kpi-label">Err</span><div class="${engine.errorCount ? "amber" : ""}">${engine.errorCount}</div></div>
        <div><span class="kpi-label">Avg ms</span><div>${engine.avgLatencyMs ?? "—"}</div></div>
        <div><span class="kpi-label">Last ms</span><div>${engine.lastLatencyMs ?? "—"}</div></div>
      </div>
      <div class="muted" style="font-size:10px;margin-top:8px;border-top:1px solid var(--border);padding-top:6px;">
        <div><strong>Deps:</strong> ${deps.length ? deps.map((d) => esc(d.replace("OMNI_", "").toLowerCase())).join(", ") : "public read-only feeds"}</div>
        <div style="margin-top:2px;"><strong>Out:</strong> ${esc(engine.interfaces.outputs.join(" · "))}</div>
      </div>
      <div style="margin-top:9px;">
        <button class="btn btn-outline btn-sm" data-goto-engine-view="${esc(engine.id)}" type="button">Open Workspace →</button>
      </div>
    </div>
  `;
}
