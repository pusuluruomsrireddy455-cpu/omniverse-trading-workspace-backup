/* OMNIVERSE TRADING — Permanent Emerald Edge-Orbit Controller
 * Computes exact pixel-crisp clockwise rounded-rectangle viewport perimeter geometry
 * (TOP -> RIGHT -> BOTTOM -> LEFT -> TOP) on load and responsive viewport resize.
 * Runs zero per-frame JS loops: all continuous motion is GPU/CSS/SVG-driven.
 */
(function initOmniverseEdgeOrbit() {
  const layer = document.getElementById("emerald-edge-orbit");
  const svg = document.getElementById("edge-orbit-svg");
  if (!layer || !svg) return;

  const pathEls = Array.from(svg.querySelectorAll("path[data-orbit-path]"));
  const particleEls = Array.from(layer.querySelectorAll("[data-orbit-particle]"));
  if (pathEls.length === 0) return;

  /**
   * Builds a strictly clockwise closed rounded-rectangle SVG path:
   * TOP (left->right) -> Top-Right arc -> RIGHT (top->bottom) -> Bottom-Right arc
   * -> BOTTOM (right->left) -> Bottom-Left arc -> LEFT (bottom->top) -> Top-Left arc -> TOP.
   */
  function buildClockwisePerimeterPath(width, height, inset, radius) {
    const x = inset;
    const y = inset;
    const w = Math.max(40, width - inset * 2);
    const h = Math.max(40, height - inset * 2);
    const r = Math.max(4, Math.min(radius, w / 4, h / 4));

    const x1 = +(x + r).toFixed(2);
    const x2 = +(x + w - r).toFixed(2);
    const xR = +(x + w).toFixed(2);
    const y1 = +(y + r).toFixed(2);
    const y2 = +(y + h - r).toFixed(2);
    const yB = +(y + h).toFixed(2);
    const xL = +x.toFixed(2);
    const yT = +y.toFixed(2);
    const rr = +r.toFixed(2);

    return (
      `M ${x1} ${yT} ` +
      `L ${x2} ${yT} ` +
      `A ${rr} ${rr} 0 0 1 ${xR} ${y1} ` +
      `L ${xR} ${y2} ` +
      `A ${rr} ${rr} 0 0 1 ${x2} ${yB} ` +
      `L ${x1} ${yB} ` +
      `A ${rr} ${rr} 0 0 1 ${xL} ${y2} ` +
      `L ${xL} ${y1} ` +
      `A ${rr} ${rr} 0 0 1 ${x1} ${yT} Z`
    );
  }

  let rafPending = false;
  let lastKey = "";

  function updatePerimeterGeometry() {
    rafPending = false;
    const vw = Math.max(320, Math.round(window.innerWidth || document.documentElement.clientWidth || 1280));
    const vh = Math.max(320, Math.round(window.innerHeight || document.documentElement.clientHeight || 720));
    const isMobile = vw <= 860;
    const inset = isMobile ? 3 : 5;
    const radius = isMobile ? 11 : 16;

    const key = `${vw}x${vh}:${inset}:${radius}`;
    if (key === lastKey) return;
    lastKey = key;

    const d = buildClockwisePerimeterPath(vw, vh, inset, radius);
    svg.setAttribute("viewBox", `0 0 ${vw} ${vh}`);
    for (const el of pathEls) {
      el.setAttribute("d", d);
    }

    const cssPath = `path("${d}")`;
    for (const p of particleEls) {
      p.style.offsetPath = cssPath;
    }
  }

  function scheduleUpdate() {
    if (rafPending) return;
    rafPending = true;
    window.requestAnimationFrame(updatePerimeterGeometry);
  }

  updatePerimeterGeometry();
  window.addEventListener("resize", scheduleUpdate, { passive: true });
  window.addEventListener("orientationchange", scheduleUpdate, { passive: true });
  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(scheduleUpdate);
    ro.observe(document.documentElement);
  }
})();
