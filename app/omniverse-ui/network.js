// Stage I Precision Reference Conduit: Dense HiDPI Canvas fibre-optic bundle (cached static layer + smooth ~30fps animated pulses, interactive node selection)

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
  if (killEngaged) return "#ff4d6d";
  if (status === "HEALTHY") return "#2ce6d6";
  if (status === "SIMULATED") return "#27d17f";
  if (status === "DEGRADED") return "#f5a623";
  if (status === "OFFLINE") return "#ff4d6d";
  return "#3e5861";
}

function cubicAt(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x: mt2 * mt * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t2 * t * p3.x,
    y: mt2 * mt * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t2 * t * p3.y,
  };
}

export function renderVerticalFlowSpine(engines, selectedId, options = {}) {
  const killEngaged = Boolean(options.killSwitchEngaged);
  const compactLabel = killEngaged ? "HALT" : "OMNI";
  return `
    <div class="conduit-stage" id="omni-conduit-stage" data-kill="${killEngaged ? "1" : "0"}" data-selected="${esc(selectedId || "")}">
      <canvas id="omni-conduit-canvas" class="conduit-canvas" aria-label="Omniverse Fibre-Optic Signal Conduit"></canvas>
      <div class="conduit-hub-label ${killEngaged ? "is-alert" : ""}" aria-hidden="true">${compactLabel}</div>
    </div>
  `;
}

let activeConduitCleanup = null;

export function unmountConduitCanvas() {
  if (typeof activeConduitCleanup === "function") {
    activeConduitCleanup();
    activeConduitCleanup = null;
  }
}

export function mountConduitCanvas(engines, selectedId, options = {}, onSelectEngine) {
  unmountConduitCanvas();
  const stage = document.getElementById("omni-conduit-stage");
  const canvas = document.getElementById("omni-conduit-canvas");
  if (!stage || !canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const staticCanvas = document.createElement("canvas");
  const sctx = staticCanvas.getContext("2d");

  const byId = new Map((engines || []).map((e) => [e.id, e]));
  const killEngaged = Boolean(options.killSwitchEngaged);
  const reducedMotion = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const compactHorizontal = () => stage.clientWidth > stage.clientHeight * 1.45;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = null;
  let hoveredId = null;
  let anchors = [];
  let strands = [];
  let pulses = [];
  let hubX = 0;
  let hubY = 0;

  const paintStaticLayer = () => {
    if (!sctx) return;
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.clearRect(0, 0, width, height);

    const colGrad = sctx.createLinearGradient(0, 0, width, 0);
    colGrad.addColorStop(0, "rgba(4, 6, 8, 0)");
    colGrad.addColorStop(0.5, killEngaged ? "rgba(255, 77, 109, 0.065)" : "rgba(44, 230, 214, 0.055)");
    colGrad.addColorStop(1, "rgba(4, 6, 8, 0)");
    sctx.fillStyle = colGrad;
    sctx.fillRect(0, 0, width, height);

    if (!compactHorizontal()) {
      const rungCount = Math.max(18, Math.floor(height / 24));
      for (let i = 0; i < rungCount; i += 1) {
        const y = (i + 0.5) * (height / rungCount);
        const nearHub = Math.abs(y - hubY) < 62;
        const span = nearHub ? Math.min(width * 0.24, 34) : i % 3 === 0 ? 18 : 10;
        sctx.strokeStyle = nearHub
          ? killEngaged
            ? "rgba(255,77,109,0.28)"
            : "rgba(44,230,214,0.26)"
          : "rgba(110,142,152,0.16)";
        sctx.lineWidth = 0.65;
        sctx.beginPath();
        sctx.moveTo(hubX - span, y);
        sctx.lineTo(hubX + span, y);
        sctx.stroke();
        if (i % 4 === 0) {
          sctx.fillStyle = nearHub ? "#2ce6d6" : "rgba(160,192,202,0.42)";
          sctx.beginPath();
          sctx.arc(hubX + (i % 8 === 0 ? -span : span), y, 1.15, 0, Math.PI * 2);
          sctx.fill();
        }
      }
    }

    for (let i = 0; i < strands.length; i += 1) {
      const s = strands[i];
      const isHot = hoveredId && s.id === hoveredId;
      sctx.strokeStyle = isHot ? "#f5a623" : s.col;
      sctx.globalAlpha = isHot ? Math.min(1, s.alpha + 0.48) : s.alpha;
      sctx.lineWidth = isHot ? s.width + 0.65 : s.width;
      sctx.beginPath();
      sctx.moveTo(s.p0.x, s.p0.y);
      sctx.bezierCurveTo(s.p1.x, s.p1.y, s.p2.x, s.p2.y, s.p3.x, s.p3.y);
      sctx.stroke();
    }
    sctx.globalAlpha = 1;

    // Reticle ring & hexagon terminal core (static crisp outline)
    const hubMainCol = killEngaged ? "#ff4d6d" : "#2ce6d6";
    sctx.strokeStyle = killEngaged ? "rgba(255,77,109,0.38)" : "rgba(44,230,214,0.28)";
    sctx.lineWidth = 0.8;
    sctx.setLineDash([2, 4]);
    sctx.beginPath();
    sctx.arc(hubX, hubY, compactHorizontal() ? 22 : 31, 0, Math.PI * 2);
    sctx.stroke();
    sctx.setLineDash([]);

    const hexR = compactHorizontal() ? 15 : 19;
    sctx.fillStyle = "#080d11";
    sctx.strokeStyle = hubMainCol;
    sctx.lineWidth = 1.45;
    sctx.beginPath();
    for (let k = 0; k < 6; k += 1) {
      const a = (Math.PI / 3) * k - Math.PI / 2;
      const hx = hubX + Math.cos(a) * hexR;
      const hy = hubY + Math.sin(a) * hexR;
      if (k === 0) sctx.moveTo(hx, hy);
      else sctx.lineTo(hx, hy);
    }
    sctx.closePath();
    sctx.fill();
    sctx.stroke();

    for (const a of anchors) {
      const isHot = hoveredId === a.id || selectedId === a.id;
      sctx.fillStyle = isHot ? "#f5a623" : a.col;
      sctx.beginPath();
      sctx.arc(a.x, a.y, isHot ? 3 : 2, 0, Math.PI * 2);
      sctx.fill();
      if (isHot) {
        sctx.strokeStyle = "rgba(245,166,35,0.6)";
        sctx.lineWidth = 1;
        sctx.beginPath();
        sctx.arc(a.x, a.y, 6.2, 0, Math.PI * 2);
        sctx.stroke();
      }
    }
  };

  const buildGeometry = () => {
    const rect = stage.getBoundingClientRect();
    width = Math.max(80, Math.round(rect.width));
    height = Math.max(60, Math.round(rect.height));
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    staticCanvas.width = canvas.width;
    staticCanvas.height = canvas.height;

    hubX = width * 0.5;
    hubY = compactHorizontal() ? height * 0.5 : height * 0.45;
    const hubLabel = stage.querySelector(".conduit-hub-label");
    if (hubLabel) {
      hubLabel.style.left = `${hubX}px`;
      hubLabel.style.top = `${hubY}px`;
    }

    anchors = [];
    strands = [];
    pulses = [];

    const horiz = compactHorizontal();
    const leftDefs = [
      { yf: 0.08, col: "#2ce6d6", id: "OMNI_DATA" },
      { yf: 0.25, col: "#27d17f", id: "OMNI_EXECUTE" },
      { yf: 0.42, col: "#2ce6d6", id: "OMNI_EXECUTE" },
      { yf: 0.59, col: "#c084fc", id: "OMNI_QUANT" },
      { yf: 0.76, col: "#ff4d6d", id: "OMNI_GUARD" },
      { yf: 0.92, col: "#27d17f", id: "OMNI_PERFORMANCE" },
    ];

    const rightDefs = [
      { yf: 0.04, col: "#2ce6d6", id: "OMNI_DATA", spd: 0.34 },
      { yf: 0.14, col: "#2ce6d6", id: "OMNI_DATA", spd: 0.46 },
      { yf: 0.21, col: "#c084fc", id: "OMNI_INTELLIGENCE", spd: 0.36 },
      { yf: 0.28, col: "#27d17f", id: "OMNI_QUANT", spd: 0.42 },
      { yf: 0.38, col: "#ff4d6d", id: "OMNI_GUARD", spd: 0.52 },
      { yf: 0.45, col: "#c084fc", id: "OMNI_PREDICT", spd: 0.28 },
      { yf: 0.52, col: "#2ce6d6", id: "OMNI_EXECUTE", spd: 0.45 },
      { yf: 0.59, col: "#ff4d6d", id: "OMNI_PERFORMANCE", spd: 0.34 },
      { yf: 0.66, col: "#27d17f", id: "OMNI_BACKTEST", spd: 0.26 },
      { yf: 0.80, col: "#2ce6d6", id: "OMNI_DATA", spd: 0.5 },
      { yf: 0.87, col: "#f5a623", id: "OMNI_PREDICT", spd: 0.24 },
    ];

    if (horiz) {
      for (let i = 0; i < 20; i += 1) {
        const yOff = ((i - 9.5) / 9.5) * (height * 0.42);
        const col = i % 5 === 0 ? "#ff4d6d" : i % 3 === 0 ? "#2ce6d6" : i % 2 === 0 ? "#c084fc" : "#9db5be";
        const p0 = { x: 0, y: hubY + yOff };
        const p1 = { x: width * 0.32, y: hubY + yOff * 0.35 };
        const p2 = { x: width * 0.68, y: hubY + yOff * 0.35 };
        const p3 = { x: width, y: hubY - yOff * 0.7 };
        strands.push({ p0, p1, p2, p3, col, alpha: i % 3 === 0 ? 0.5 : 0.24, width: i % 4 === 0 ? 1.05 : 0.65, id: null });
        if (i % 3 === 0) {
          pulses.push({ strandIdx: strands.length - 1, t: (i * 0.13) % 1, speed: 0.18 + (i % 5) * 0.04, col, size: 1.8 });
        }
      }
      paintStaticLayer();
      return;
    }

    const trunkCount = 30;
    const bundleW = Math.min(width * 0.44, 64);
    for (let i = 0; i < trunkCount; i += 1) {
      const n = (i / (trunkCount - 1)) * 2 - 1;
      const spreadTop = n * bundleW * 0.78;
      const spreadHub = n * bundleW * 1.18 + Math.sin(i * 1.7) * 3;
      const spreadBot = n * bundleW * 0.72;
      const isCore = Math.abs(n) < 0.22;
      const col =
        killEngaged && i % 2 === 0
          ? "#ff4d6d"
          : i % 9 === 0
            ? "#ff4d6d"
            : i % 7 === 0
              ? "#f5a623"
              : i % 5 === 0
                ? "#c084fc"
                : i % 3 === 0
                  ? "#2ce6d6"
                  : isCore
                    ? "#d8eef2"
                    : "#6e8e98";
      const alpha = isCore ? 0.36 : Math.abs(n) < 0.55 ? 0.24 : 0.14;
      const p0 = { x: hubX + spreadTop, y: -4 };
      const p1 = { x: hubX + spreadHub * 1.08, y: hubY - height * 0.18 };
      const p2 = { x: hubX + spreadHub * 1.06, y: hubY + height * 0.18 };
      const p3 = { x: hubX + spreadBot, y: height + 4 };
      const idx = strands.length;
      strands.push({ p0, p1, p2, p3, col, alpha, width: isCore ? 0.95 : 0.6, id: null });
      if (i % 3 === 0) {
        pulses.push({
          strandIdx: idx,
          t: (i * 0.17) % 1,
          speed: (0.09 + (i % 5) * 0.025) * (i % 4 === 0 ? -1 : 1),
          col: i % 3 === 0 ? "#e8f8fb" : col,
          size: isCore ? 1.8 : 1.4,
        });
      }
    }

    leftDefs.forEach((ld, li) => {
      const ly = ld.yf * height;
      const isSel = selectedId === ld.id;
      anchors.push({ x: 5, y: ly, id: ld.id, col: ld.col, side: "left" });
      for (let s = 0; s < 4; s += 1) {
        const dy = (s - 1.5) * 5.2;
        const hubOffY = (li - 2.5) * 18 + dy * 1.2;
        const p0 = { x: 0, y: ly + dy };
        const p1 = { x: width * 0.26, y: ly + dy * 0.8 };
        const p2 = { x: hubX - bundleW * 0.95, y: hubY + hubOffY };
        const p3 = { x: hubX - 6, y: hubY + hubOffY * 0.52 };
        const idx = strands.length;
        strands.push({
          p0,
          p1,
          p2,
          p3,
          col: s === 1 ? (isSel ? "#ffffff" : ld.col) : ld.col,
          alpha: s === 1 ? (isSel ? 0.86 : 0.44) : isSel ? 0.36 : 0.16,
          width: s === 1 ? (isSel ? 1.35 : 0.95) : 0.6,
          id: ld.id,
        });
        if (s === 1) {
          pulses.push({
            strandIdx: idx,
            t: (li * 0.19) % 1,
            speed: isSel ? 0.38 : 0.22 + (li % 3) * 0.04,
            col: isSel ? "#fff2c6" : ld.col,
            size: isSel ? 2.2 : 1.75,
          });
        }
      }
    });

    rightDefs.forEach((rd, ri) => {
      const ry = rd.yf * height;
      const eng = byId.get(rd.id);
      const isSel = selectedId === rd.id;
      const baseCol =
        rd.id === "OMNI_GUARD" || rd.id === "OMNI_PERFORMANCE"
          ? "#ff4d6d"
          : rd.id === "OMNI_INTELLIGENCE" || rd.id === "OMNI_PREDICT"
            ? eng?.status === "OFFLINE"
              ? "#ff4d6d"
              : "#c084fc"
            : eng
              ? statusStroke(eng.status, false)
              : rd.col;
      anchors.push({ x: width - 5, y: ry, id: rd.id, col: baseCol, side: "right" });
      for (let s = 0; s < 3; s += 1) {
        const dy = (s - 1) * 5;
        const hubOffY = (ri - 5) * 11 + dy * 0.9;
        const p0 = { x: hubX + 6, y: hubY + hubOffY * 0.62 };
        const p1 = { x: hubX + bundleW * 0.85, y: hubY + hubOffY };
        const p2 = { x: width * 0.78, y: ry + dy * 0.75 };
        const p3 = { x: width, y: ry + dy };
        const idx = strands.length;
        strands.push({
          p0,
          p1,
          p2,
          p3,
          col: s === 1 ? (isSel ? "#ffe9b0" : baseCol) : baseCol,
          alpha: s === 1 ? (isSel ? 0.9 : 0.45) : isSel ? 0.34 : 0.16,
          width: s === 1 ? (isSel ? 1.4 : 0.95) : 0.58,
          id: rd.id,
        });
        if (s === 1) {
          pulses.push({
            strandIdx: idx,
            t: (ri * 0.11) % 1,
            speed: isSel ? 0.46 : rd.spd * 0.62,
            col: isSel ? "#fff2c6" : baseCol,
            size: isSel ? 2.4 : 1.75,
          });
        }
      }
    });

    paintStaticLayer();
  };

  let lastTs = performance.now();
  let lastPaintTs = 0;
  const drawFrame = (now) => {
    if (!reducedMotion && !document.hidden) {
      rafId = requestAnimationFrame(drawFrame);
    }
    if (now - lastPaintTs < 40 && lastPaintTs !== 0) return; // Cap ~25fps for silky low-CPU compositing
    const dt = Math.min(0.08, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    lastPaintTs = now;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(staticCanvas, 0, 0, width, height);

    const pulseScale = 0.5 + 0.5 * Math.sin(now * 0.0024);
    const hubBloomR = compactHorizontal() ? 38 : 66 + pulseScale * 8;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const bloom = ctx.createRadialGradient(hubX, hubY, 2, hubX, hubY, hubBloomR);
    bloom.addColorStop(0, killEngaged ? "rgba(255,77,109,0.48)" : "rgba(44,230,214,0.42)");
    bloom.addColorStop(0.32, killEngaged ? "rgba(245,166,35,0.14)" : "rgba(200,235,245,0.12)");
    bloom.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(hubX, hubY, hubBloomR, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < pulses.length; i += 1) {
      const p = pulses[i];
      if (!reducedMotion) {
        p.t = (p.t + p.speed * dt) % 1;
        if (p.t < 0) p.t += 1;
      }
      const s = strands[p.strandIdx];
      if (!s) continue;
      const pt = cubicAt(s.p0, s.p1, s.p2, s.p3, p.t);
      const trail = cubicAt(s.p0, s.p1, s.p2, s.p3, Math.max(0, Math.min(1, p.t - Math.sign(p.speed) * 0.045)));
      ctx.strokeStyle = p.col;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = p.size * 0.85;
      ctx.beginPath();
      ctx.moveTo(trail.x, trail.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();

      ctx.fillStyle = p.col;
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, p.size * 2.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.96;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  const findNearestAnchor = (mx, my) => {
    let best = null;
    let bestD = 26;
    for (const a of anchors) {
      const d = Math.hypot(mx - a.x, my - a.y);
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    return best;
  };

  const onMove = (e) => {
    const r = canvas.getBoundingClientRect();
    const hit = findNearestAnchor(e.clientX - r.left, e.clientY - r.top);
    const nextId = hit ? hit.id : null;
    if (nextId !== hoveredId) {
      hoveredId = nextId;
      canvas.style.cursor = hit ? "pointer" : "default";
      paintStaticLayer();
      if (reducedMotion) {
        lastPaintTs = 0;
        drawFrame(performance.now());
      }
    }
  };
  const onLeave = () => {
    if (hoveredId !== null) {
      hoveredId = null;
      canvas.style.cursor = "default";
      paintStaticLayer();
    }
  };
  const onClick = (e) => {
    const r = canvas.getBoundingClientRect();
    const hit = findNearestAnchor(e.clientX - r.left, e.clientY - r.top);
    if (hit && typeof onSelectEngine === "function") onSelectEngine(hit.id);
  };
  const onVis = () => {
    if (document.hidden && rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    } else if (!document.hidden && !reducedMotion && !rafId) {
      lastTs = performance.now();
      rafId = requestAnimationFrame(drawFrame);
    }
  };

  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => {
    buildGeometry();
    lastPaintTs = 0;
    drawFrame(performance.now());
  }) : null;

  buildGeometry();
  drawFrame(performance.now());
  if (ro) ro.observe(stage);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("click", onClick);
  document.addEventListener("visibilitychange", onVis);

  activeConduitCleanup = () => {
    if (rafId) cancelAnimationFrame(rafId);
    if (ro) ro.disconnect();
    canvas.removeEventListener("pointermove", onMove);
    canvas.removeEventListener("pointerleave", onLeave);
    canvas.removeEventListener("click", onClick);
    document.removeEventListener("visibilitychange", onVis);
  };
}

// Compact horizontal dependency schematic for the Engine Control page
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
      const col = err ? "#ff4d6d" : isAct ? "#2ce6d6" : "#1b333b";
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
            fill="${isSel ? "#11222a" : "#0b1116"}" stroke="${isSel ? "#2ce6d6" : stroke}" stroke-width="${isSel ? 1.5 : 1}" />
          <line x1="${p.x - 62}" y1="${p.y - 22}" x2="${p.x + 62}" y2="${p.y - 22}" stroke="${stroke}" stroke-width="2" />
          <text x="${p.x - 54}" y="${p.y - 4}" fill="${stroke}" font-size="9" font-weight="700" font-family="JetBrains Mono, monospace">${esc(code)} · ${esc(eng?.status || "N/A")}</text>
          <text x="${p.x - 54}" y="${p.y + 12}" fill="#dce8ec" font-size="11" font-weight="700" font-family="JetBrains Mono, monospace">${esc(shortName)}</text>
          <text x="${p.x + 54}" y="${p.y + 12}" fill="#6c8b95" font-size="9.5" font-family="JetBrains Mono, monospace" text-anchor="end">${eng ? eng.invocationCount : "—"}</text>
        </g>`;
    })
    .join("");

  return `
    <div style="background:#070b0f;border:1px solid var(--border);padding:8px;overflow:hidden;">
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
