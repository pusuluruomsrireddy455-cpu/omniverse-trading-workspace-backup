// Dedicated Market Intelligence View (E2 OMNI INTELLIGENCE + E4 OMNI PREDICT + Research Notes)

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtNum(v, digits = 2) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function fmtPrice(v, currency) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "—";
  if (currency === "INR") {
    return `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (Math.abs(n) >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (Math.abs(n) >= 1) return n.toFixed(2);
  return n.toFixed(4);
}

function fmtTs(ts) {
  if (!ts) return "—";
  try {
    return `${new Date(ts).toISOString().replace("T", " ").slice(0, 19)} UTC`;
  } catch {
    return "—";
  }
}

function regimeBadgeClass(regime) {
  const r = String(regime || "");
  if (r.includes("UPTREND") || r.includes("BULL")) return "emerald";
  if (r.includes("DOWNTREND") || r.includes("BEAR")) return "crimson";
  if (r.includes("VOLATIL") || r.includes("INSUFFICIENT")) return "amber";
  return "cyan";
}

function sentimentBadgeClass(sentiment) {
  if (sentiment === "BULLISH") return "emerald";
  if (sentiment === "BEARISH") return "crimson";
  return "amber";
}

export async function loadIntelligenceViewData(state, api) {
  const sym = state.symbol || "RELIANCE.NS";
  const tf = state.timeframe || "1h";
  const mode = state.dataMode || "auto";

  const [intelRes, mdRes, fcRes, p1Res] = await Promise.all([
    api(`/api/omniverse/intelligence?symbol=${encodeURIComponent(sym)}&timeframe=${encodeURIComponent(tf)}&mode=${encodeURIComponent(mode)}`),
    api(`/api/omniverse/market-data?symbol=${encodeURIComponent(sym)}&timeframe=${encodeURIComponent(tf)}&mode=${encodeURIComponent(mode)}&limit=90`).catch(() => null),
    api(`/api/omniverse/predict?symbol=${encodeURIComponent(sym)}&timeframe=${encodeURIComponent(tf)}&mode=${encodeURIComponent(mode)}&horizon=12`).catch(() => null),
    api(`/api/v1/market-intelligence/conditions?symbol=${encodeURIComponent(sym)}&timeframe=${encodeURIComponent(tf)}&mode=${encodeURIComponent(mode)}`).catch(() => null),
  ]);

  state.intelligence = intelRes?.report || null;
  state.notes = intelRes?.allNotes || [];
  state.marketData = mdRes || state.marketData;
  state.forecast = fcRes?.forecast || null;
  state.p1Conditions = p1Res?.conditions || p1Res || null;
}

export function renderIntelligenceView(state) {
  const report = state.intelligence;
  const forecast = state.forecast;
  const md = state.marketData;
  const instruments = state.instruments || [];
  const activeInst = instruments.find((i) => i.symbol === state.symbol) || null;
  const currency = activeInst?.quoteCurrency || (activeInst?.marketClass === "NSE_BSE" ? "INR" : "USD");
  const notes = state.notes || [];
  const symbolNotes = notes.filter((n) => String(n.symbol || "").toUpperCase() === String(state.symbol || "").toUpperCase());

  const tfs = ["5m", "15m", "1h", "4h", "1d"];
  const lastPrice = report?.stats?.lastClose ?? md?.candles?.[md.candles.length - 1]?.close ?? null;
  const prov = report?.provenance || md?.provenance || "UNAVAILABLE";
  const provClass = prov === "LIVE" ? "emerald" : prov === "UNAVAILABLE" ? "crimson" : "amber";

  const fcPoints = Array.isArray(forecast?.points) ? forecast.points : [];
  const fcEnd = fcPoints.length ? fcPoints[fcPoints.length - 1] : null;
  const fcDriftPct =
    fcEnd && forecast?.currentPrice > 0
      ? ((fcEnd.mean - forecast.currentPrice) / forecast.currentPrice) * 100
      : null;

  const groupedOptions = instruments
    .slice(0, 80)
    .map(
      (i) =>
        `<option value="${esc(i.symbol)}" ${i.symbol === state.symbol ? "selected" : ""}>${esc(i.symbol)} — ${esc(i.displayName)} (${esc(i.marketClass)})</option>`,
    )
    .join("");

  return `
    <div class="intel-page">
      <section class="dh-card intel-header-bar">
        <div class="intel-title-block">
          <div class="intel-eyebrow">E2 OMNI INTELLIGENCE · E4 OMNI PREDICT · STRUCTURED RESEARCH</div>
          <h2 class="intel-h2">Market Intelligence Centre</h2>
          <p class="intel-sub">Real-time regime classification, pivot support/resistance mapping, volatility telemetry, probabilistic drift bands, and analyst research notes.</p>
        </div>
        <div class="intel-controls">
          <select id="intel-symbol-select" class="compact-select" aria-label="Select Instrument">
            ${groupedOptions || `<option value="${esc(state.symbol)}">${esc(state.symbol)}</option>`}
          </select>
          <div class="dh-tfs" role="group" aria-label="Timeframe">
            ${tfs
              .map(
                (tf) =>
                  `<button type="button" class="dh-tf ${state.timeframe === tf ? "on" : ""}" data-intel-tf="${tf}">${tf.toUpperCase()}</button>`,
              )
              .join("")}
          </div>
          <button id="intel-refresh-btn" class="btn btn-outline btn-sm" type="button">Refresh</button>
        </div>
      </section>

      <section class="intel-kpi-row">
        <div class="dh-card intel-kpi">
          <span class="intel-kpi-label">ACTIVE INSTRUMENT</span>
          <strong class="intel-kpi-val">${esc(state.symbol)}</strong>
          <small class="intel-kpi-meta">Last: ${esc(fmtPrice(lastPrice, currency))} · <span class="badge ${provClass}">${esc(prov)}</span></small>
        </div>
        <div class="dh-card intel-kpi">
          <span class="intel-kpi-label">MARKET REGIME</span>
          <strong class="intel-kpi-val"><span class="badge ${regimeBadgeClass(report?.regime)}">${esc(String(report?.regime || "UNAVAILABLE").replace(/_/g, " "))}</span></strong>
          <small class="intel-kpi-meta">Trend Strength: ${report ? fmtNum(report.trendStrength, 2) : "—"} · ${esc(state.timeframe.toUpperCase())}</small>
        </div>
        <div class="dh-card intel-kpi">
          <span class="intel-kpi-label">ANNUALIZED VOLATILITY</span>
          <strong class="intel-kpi-val">${report ? `${fmtNum(report.volatilityAnnualizedPct, 2)}%` : "—"}</strong>
          <small class="intel-kpi-meta">ATR(14): ${report?.atr14Latest != null ? esc(fmtPrice(report.atr14Latest, currency)) : "—"}</small>
        </div>
        <div class="dh-card intel-kpi">
          <span class="intel-kpi-label">OSCILLATOR TELEMETRY</span>
          <strong class="intel-kpi-val">RSI ${report?.rsi14Latest != null ? fmtNum(report.rsi14Latest, 1) : "—"}</strong>
          <small class="intel-kpi-meta">Z-Score(20): ${report?.zScore20Latest != null ? fmtNum(report.zScore20Latest, 2) : "—"} · Mom(10): ${report?.momentum10Latest != null ? `${fmtNum(report.momentum10Latest, 2)}%` : "—"}</small>
        </div>
      </section>

      <section class="intel-grid-2">
        <div class="dh-card">
          <div class="dh-title">
            <span>Structural Key Observations &amp; Pivot Map</span>
            <span class="dim">${report?.evaluatedAt ? fmtTs(report.evaluatedAt) : "Awaiting data"}</span>
          </div>
          <div class="intel-levels-grid">
            <div class="intel-level-box">
              <div class="intel-level-head up">SUPPORT PIVOTS</div>
              ${
                report?.supportLevels?.length
                  ? report.supportLevels.map((lvl, idx) => `<div class="intel-level-row"><span>S${idx + 1}</span><strong>${esc(fmtPrice(lvl, currency))}</strong></div>`).join("")
                  : `<div class="dim">No confirmed support pivots in window.</div>`
              }
            </div>
            <div class="intel-level-box">
              <div class="intel-level-head down">RESISTANCE PIVOTS</div>
              ${
                report?.resistanceLevels?.length
                  ? report.resistanceLevels.map((lvl, idx) => `<div class="intel-level-row"><span>R${idx + 1}</span><strong>${esc(fmtPrice(lvl, currency))}</strong></div>`).join("")
                  : `<div class="dim">No confirmed resistance pivots in window.</div>`
              }
            </div>
          </div>

          <h4 class="intel-sec-title">Key Technical Observations</h4>
          <ul class="intel-list">
            ${
              report?.keyObservations?.length
                ? report.keyObservations.map((o) => `<li>${esc(o)}</li>`).join("")
                : `<li class="dim">Insufficient candles for technical observations.</li>`
            }
          </ul>

          <h4 class="intel-sec-title">Model Scope &amp; Limitations</h4>
          <ul class="intel-list muted-list">
            ${
              report?.limitations?.length
                ? report.limitations.map((l) => `<li>${esc(l)}</li>`).join("")
                : `<li>All market intelligence is derived from validated OHLCV data and does not guarantee future returns.</li>`
            }
          </ul>
        </div>

        <div class="dh-card">
          <div class="dh-title">
            <span>E4 OMNI PREDICT — 12-Bar Probabilistic Horizon</span>
            <span class="dim">${forecast?.method ? esc(forecast.method) : "Statistical Drift"}</span>
          </div>
          ${
            fcEnd
              ? `
            <div class="intel-fc-metrics">
              <div><span>Current Reference</span><strong>${esc(fmtPrice(forecast.currentPrice, currency))}</strong></div>
              <div><span>Projected Mean (t+12)</span><strong class="${fcDriftPct >= 0 ? "up" : "down"}">${esc(fmtPrice(fcEnd.mean, currency))} (${fcDriftPct >= 0 ? "+" : ""}${fmtNum(fcDriftPct, 2)}%)</strong></div>
              <div><span>Lower 95% Band</span><strong>${esc(fmtPrice(fcEnd.lower95 ?? fcEnd.lower, currency))}</strong></div>
              <div><span>Upper 95% Band</span><strong>${esc(fmtPrice(fcEnd.upper95 ?? fcEnd.upper, currency))}</strong></div>
            </div>
            <p class="intel-disclaimer">${esc(forecast.disclaimer || "Probabilistic bands quantify historical dispersion only; they are not trade advice or guaranteed targets.")}</p>
          `
              : `<div class="dim">Forecast unavailable for current data window. Switch to a symbol with >= 30 bars.</div>`
          }

          <div class="intel-divider"></div>

          <div class="dh-title">
            <span>Add Analyst Research Note</span>
            <span class="dim">${esc(state.symbol)}</span>
          </div>
          <form id="intel-note-form" class="intel-note-form">
            <div class="intel-form-row">
              <input id="intel-note-title" type="text" maxlength="120" placeholder="Note headline (e.g., Breakout above 20-EMA resistance)" required />
              <select id="intel-note-sentiment" aria-label="Sentiment">
                <option value="NEUTRAL">NEUTRAL</option>
                <option value="BULLISH">BULLISH</option>
                <option value="BEARISH">BEARISH</option>
              </select>
            </div>
            <textarea id="intel-note-summary" rows="3" maxlength="1200" placeholder="Document technical regime, catalyst, risk levels, or invalidation criteria..." required></textarea>
            <div class="intel-form-actions">
              <span class="dim">Persisted to OMNI INTELLIGENCE · Admin session required</span>
              <button class="btn btn-primary btn-sm" type="submit">Save Research Note</button>
            </div>
          </form>
        </div>
      </section>

      <section class="dh-card">
        <div class="dh-title">
          <span>Structured Research Notes (${symbolNotes.length} for ${esc(state.symbol)} · ${notes.length} Total)</span>
          <button type="button" class="dh-link" data-goto="terminal">Open Full Chart Terminal →</button>
        </div>
        ${
          notes.length
            ? `<div class="intel-notes-list">
                ${notes
                  .slice(0, 12)
                  .map(
                    (n) => `
                  <article class="intel-note-item">
                    <div class="intel-note-head">
                      <strong>${esc(n.title)}</strong>
                      <div class="intel-note-tags">
                        <span class="badge ${sentimentBadgeClass(n.sentiment)}">${esc(n.sentiment)}</span>
                        <span class="badge cyan">${esc(n.symbol)}</span>
                        <span class="dim">${fmtTs(n.createdAt)}</span>
                      </div>
                    </div>
                    <p>${esc(n.summary)}</p>
                  </article>
                `,
                  )
                  .join("")}
              </div>`
            : `<div class="dim">No research notes saved yet. Add a note above to track market theses and invalidation levels.</div>`
        }
      </section>
    </div>
  `;
}

export function bindIntelligenceViewEvents({ state, api, toast, reload }) {
  document.getElementById("intel-symbol-select")?.addEventListener("change", async (e) => {
    state.symbol = e.target.value;
    await reload();
  });

  document.querySelectorAll("[data-intel-tf]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      state.timeframe = btn.dataset.intelTf;
      await reload();
    });
  });

  document.getElementById("intel-refresh-btn")?.addEventListener("click", async () => {
    await reload();
    toast("Market intelligence refreshed.", "info");
  });

  document.getElementById("intel-note-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const titleEl = document.getElementById("intel-note-title");
    const summaryEl = document.getElementById("intel-note-summary");
    const sentimentEl = document.getElementById("intel-note-sentiment");
    const title = titleEl?.value?.trim() || "";
    const summary = summaryEl?.value?.trim() || "";
    const sentiment = sentimentEl?.value || "NEUTRAL";
    if (!title || !summary) return;
    try {
      await api("/api/omniverse/notes", {
        method: "POST",
        body: JSON.stringify({
          symbol: state.symbol,
          division: "PROPRIETARY_TRADING",
          title,
          summary,
          sentiment,
          tags: [state.timeframe, state.intelligence?.regime || "RESEARCH"],
        }),
      });
      if (titleEl) titleEl.value = "";
      if (summaryEl) summaryEl.value = "";
      toast("Research note saved to OMNI INTELLIGENCE.", "success");
      await reload();
    } catch (err) {
      toast(err?.message || "Failed to save research note.", "error");
    }
  });
}
