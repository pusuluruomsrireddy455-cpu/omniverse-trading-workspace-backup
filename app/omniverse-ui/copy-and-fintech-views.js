function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtTime(ts) {
  if (!ts) return "—";
  try {
    return new Date(ts).toISOString().replace("T", " ").slice(0, 19) + " UTC";
  } catch {
    return "—";
  }
}

function fmtPct(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "—";
  return `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;
}

export async function loadCopyStrategyData(state, api) {
  const [catRes, subRes] = await Promise.all([
    api("/api/omniverse/copy-strategies/catalog").catch((err) => ({ ok: false, error: err?.message })),
    api("/api/omniverse/copy-strategies/subscriptions").catch((err) => ({ ok: false, error: err?.message, authError: true })),
  ]);
  state.copyCatalog = catRes?.strategies || [];
  state.copySafety = catRes?.safety || subRes?.safety || null;
  state.copySubscriptions = subRes?.subscriptions || [];
  state.copySignals = subRes?.recentSignals || [];
  state.copyAccountEquity = subRes?.accountEquityUsd ?? null;
  state.copyError = subRes?.ok === false && !subRes?.authError ? subRes.error : null;
}

export function renderCopyStrategyView(state) {
  const safety = state.copySafety || {
    PAPER_TRADING_ONLY: true,
    LIVE_TRADING_ENABLED: false,
    BROKER_CONNECTED: false,
    COPY_MODE: "PAPER_SIGNAL_COPY_ONLY",
  };
  const strategies = state.copyCatalog || [];
  const subs = state.copySubscriptions || [];
  const signals = state.copySignals || [];
  const comparison = state.copyComparison || null;
  const tradableInstruments = (state.instruments || []).filter((i) => i.tradable !== false);

  return `
    <div class="panel">
      <div class="panel-head">
        <div>
          <span class="eyebrow">DIVISION B · PAPER SIGNAL COPY ENGINE</span>
          <h2>Copy Strategy Centre</h2>
          <p class="muted-copy">Discover strategies, inspect genuine historical backtests, allocate virtual capital, and route copied signals through OMNI GUARD into your virtual paper account. Live broker order copying is permanently disabled.</p>
        </div>
        <div class="row-actions">
          <span class="badge ok">PAPER_TRADING_ONLY=${safety.PAPER_TRADING_ONLY ? "TRUE" : "FALSE"}</span>
          <span class="badge warn">LIVE_TRADING_ENABLED=FALSE</span>
          <span class="badge muted">BROKER_CONNECTED=${safety.BROKER_CONNECTED ? "TRUE" : "FALSE"}</span>
        </div>
      </div>
      <div class="notice-box info">
        <strong>Signal Copy vs Live Order Copy:</strong> ${esc(safety.disclosure || "Copies strategy signals into the virtual paper account only after mandatory OMNI GUARD checks. Zero real broker orders are ever sent.")}
      </div>
      ${state.copyError ? `<div class="notice-box danger">${esc(state.copyError)}</div>` : ""}
    </div>

    <div class="grid-2">
      <div class="panel">
        <div class="panel-head">
          <div>
            <h3>Allocate Virtual Capital &amp; Start Copying</h3>
            <p class="muted-copy">Virtual account equity: <strong>${state.copyAccountEquity != null ? "$" + Number(state.copyAccountEquity).toLocaleString("en-US", { maximumFractionDigits: 2 }) : "Sign in to inspect"}</strong></p>
          </div>
        </div>
        <form id="copy-start-form" class="stack-form">
          <div class="form-grid-2">
            <label class="field">
              <span>Strategy</span>
              <select name="strategyId" required>
                ${strategies.map((s) => `<option value="${esc(s.strategyId)}">${esc(s.name)} (${esc(s.category)})</option>`).join("")}
              </select>
            </label>
            <label class="field">
              <span>Tradable Instrument</span>
              <select name="symbol" required>
                ${(tradableInstruments.length ? tradableInstruments : [{ symbol: "RELIANCE.NS", name: "Reliance Industries" }, { symbol: "TCS.NS", name: "TCS" }, { symbol: "BTC/USDT", name: "Bitcoin" }])
                  .slice(0, 40)
                  .map((i) => `<option value="${esc(i.symbol)}">${esc(i.symbol)} — ${esc(i.name || "")}</option>`)
                  .join("")}
              </select>
            </label>
            <label class="field">
              <span>Timeframe</span>
              <select name="timeframe">
                <option value="1d">1d (Daily)</option>
                <option value="1h" selected>1h (Hourly)</option>
                <option value="15m">15m</option>
                <option value="4h">4h</option>
              </select>
            </label>
            <label class="field">
              <span>Allocated Virtual Capital (USD)</span>
              <input name="allocatedCapitalUsd" type="number" min="100" max="500000" step="100" value="10000" required />
            </label>
            <label class="field">
              <span>Max Order Notional (USD)</span>
              <input name="maxOrderNotionalUsd" type="number" min="100" max="250000" step="100" value="5000" required />
            </label>
          </div>
          <div class="row-actions">
            <button type="submit" class="btn btn-primary">Start Paper Signal Copying</button>
          </div>
        </form>
      </div>

      <div class="panel">
        <div class="panel-head">
          <div>
            <h3>Compare Strategies (Real Historical Backtest)</h3>
            <p class="muted-copy">Chronological next-bar open comparison with fees &amp; slippage.</p>
          </div>
        </div>
        <form id="copy-compare-form" class="row-actions" style="flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <input name="symbol" value="${esc(comparison?.symbol || "RELIANCE.NS")}" placeholder="RELIANCE.NS or BTC/USDT" style="min-width:150px;" />
          <select name="timeframe">
            <option value="1d" ${comparison?.timeframe === "1d" ? "selected" : ""}>1d</option>
            <option value="1h" ${comparison?.timeframe === "1h" ? "selected" : ""}>1h</option>
          </select>
          <button type="submit" class="btn btn-outline">Run Comparison</button>
        </form>
        ${
          comparison
            ? `
          <div class="muted-copy" style="margin-bottom:8px;">
            Dataset: <strong>${esc(comparison.symbol)}</strong> (${esc(comparison.timeframe)}) · Provenance: <span class="badge muted">${esc(comparison.provenance)}</span> · Source: ${esc(comparison.source)} · ${comparison.barCount} bars
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Strategy</th><th>Return</th><th>OOS Return</th><th>Max DD</th><th>Win Rate</th><th>Trades</th></tr></thead>
              <tbody>
                ${(comparison.rows || [])
                  .map(
                    (r) => `<tr>
                      <td><strong>${esc(r.strategyName)}</strong></td>
                      <td>${fmtPct(r.totalReturnPct)}</td>
                      <td>${fmtPct(r.oosReturnPct)}</td>
                      <td>${fmtPct(-Math.abs(r.maxDrawdownPct || 0))}</td>
                      <td>${Number(r.winRatePct || 0).toFixed(1)}%</td>
                      <td>${r.tradeCount}</td>
                    </tr>`,
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
          <div class="muted-copy" style="margin-top:6px;">${esc(comparison.disclaimer || "")}</div>
        `
            : `<div class="empty-state">Click <strong>Run Comparison</strong> to run real chronological backtests across strategies on live/historical candles.</div>`
        }
      </div>
    </div>

    <div class="panel">
      <div class="panel-head">
        <div>
          <h3>Strategy Discovery Profiles</h3>
          <p class="muted-copy">Real metrics derived solely from executed backtests — never hardcoded.</p>
        </div>
      </div>
      <div class="grid-3">
        ${strategies
          .map((s) => {
            const h = s.historicalSummary || {};
            return `
            <div class="card-sub">
              <div class="row-between">
                <strong>${esc(s.name)}</strong>
                <span class="badge muted">${esc(s.category)}</span>
              </div>
              <p class="muted-copy" style="margin:6px 0;">${esc(s.description)}</p>
              <div class="kv-mini">
                <span>Backtests Run</span><strong>${h.backtestCount || 0}</strong>
                <span>Latest Return</span><strong>${h.totalReturnPct != null ? fmtPct(h.totalReturnPct) : "Not run"}</strong>
                <span>Max Drawdown</span><strong>${h.maxDrawdownPct != null ? fmtPct(-Math.abs(h.maxDrawdownPct)) : "—"}</strong>
                <span>Win Rate</span><strong>${h.winRatePct != null ? Number(h.winRatePct).toFixed(1) + "%" : "—"}</strong>
              </div>
              <div class="muted-copy" style="font-size:11px;margin-top:6px;">${esc(h.honestNote || "")}</div>
            </div>`;
          })
          .join("")}
      </div>
    </div>

    <div class="panel">
      <div class="panel-head">
        <div>
          <h3>Active &amp; Historical Copy Subscriptions (${subs.length})</h3>
          <p class="muted-copy">Every evaluated signal is routed through OMNI GUARD before virtual paper execution.</p>
        </div>
      </div>
      ${
        subs.length === 0
          ? `<div class="empty-state">No copy subscriptions created yet. Allocate virtual capital above to begin paper signal copying.</div>`
          : `<div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr><th>ID</th><th>Strategy</th><th>Symbol</th><th>Allocated</th><th>Status</th><th>Signals / Fills / Guard Rejects</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  ${subs
                    .map(
                      (sub) => `<tr>
                        <td><code>${esc(sub.id)}</code></td>
                        <td><strong>${esc(sub.strategyName)}</strong><br><small class="muted-copy">${esc(sub.timeframe)}</small></td>
                        <td>${esc(sub.symbol)}</td>
                        <td>$${Number(sub.allocatedCapitalUsd).toLocaleString()}</td>
                        <td><span class="badge ${sub.status === "ACTIVE" ? "ok" : sub.status === "PAUSED" ? "warn" : "muted"}">${esc(sub.status)}</span></td>
                        <td>${sub.stats?.signalsEvaluated || 0} eval · ${sub.stats?.ordersFilled || 0} filled · ${sub.stats?.ordersRejectedByGuard || 0} rejected</td>
                        <td class="row-actions">
                          ${
                            sub.status === "ACTIVE"
                              ? `<button class="btn btn-primary btn-sm" data-copy-eval="${esc(sub.id)}" type="button">Evaluate Signal</button>
                                 <button class="btn btn-outline btn-sm" data-copy-status="${esc(sub.id)}" data-next="PAUSED" type="button">Pause</button>
                                 <button class="btn btn-outline btn-sm" data-copy-status="${esc(sub.id)}" data-next="STOPPED" type="button">Stop</button>`
                              : `<button class="btn btn-outline btn-sm" data-copy-status="${esc(sub.id)}" data-next="ACTIVE" type="button">Resume</button>`
                          }
                        </td>
                      </tr>`,
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
      }
    </div>

    <div class="panel">
      <div class="panel-head">
        <div>
          <h3>Copied Signal &amp; Paper Execution Ledger (${signals.length})</h3>
          <p class="muted-copy">Immutable record of evaluated signals, OMNI GUARD decisions, and virtual paper orders.</p>
        </div>
      </div>
      ${
        signals.length === 0
          ? `<div class="empty-state">No copied signals recorded yet. Click <strong>Evaluate Signal</strong> on an active subscription.</div>`
          : `<div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr><th>Time</th><th>Strategy</th><th>Symbol</th><th>Signal</th><th>Data Provenance</th><th>OMNI GUARD</th><th>Paper Order</th><th>Detail</th></tr>
                </thead>
                <tbody>
                  ${signals
                    .map(
                      (r) => `<tr>
                        <td>${fmtTime(r.evaluatedAt)}</td>
                        <td>${esc(r.strategyId)}</td>
                        <td>${esc(r.symbol)}</td>
                        <td><strong>${esc(r.action)}</strong></td>
                        <td><span class="badge muted">${esc(r.dataProvenance)}</span><br><small>${esc(r.dataSource)}</small></td>
                        <td><span class="badge ${r.guardDecision === "ALLOWED" ? "ok" : r.guardDecision === "REJECTED" ? "danger" : "muted"}">${esc(r.guardDecision)}</span></td>
                        <td>${r.paperOrderId ? `<code>${esc(r.paperOrderId)}</code> (${esc(r.paperOrderStatus)})` : "—"}</td>
                        <td>${esc(r.guardReason)}</td>
                      </tr>`,
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
      }
    </div>
  `;
}

export function bindCopyStrategyEvents({ state, api, toast, reload, rerender }) {
  const startForm = document.getElementById("copy-start-form");
  if (startForm) {
    startForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(startForm);
      try {
        await api("/api/omniverse/copy-strategies/subscriptions", {
          method: "POST",
          body: JSON.stringify({
            strategyId: String(fd.get("strategyId") || ""),
            symbol: String(fd.get("symbol") || ""),
            timeframe: String(fd.get("timeframe") || "1h"),
            allocatedCapitalUsd: Number(fd.get("allocatedCapitalUsd") || 10000),
            maxOrderNotionalUsd: Number(fd.get("maxOrderNotionalUsd") || 5000),
          }),
        });
        toast("Paper copy subscription activated (OMNI GUARD enforced).", "ok");
        await reload();
      } catch (err) {
        toast(err?.message || "Failed to start copy subscription.", "error");
      }
    });
  }

  const compareForm = document.getElementById("copy-compare-form");
  if (compareForm) {
    compareForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(compareForm);
      try {
        const res = await api("/api/omniverse/copy-strategies/compare", {
          method: "POST",
          body: JSON.stringify({
            symbol: String(fd.get("symbol") || "RELIANCE.NS").trim(),
            timeframe: String(fd.get("timeframe") || "1d"),
          }),
        });
        state.copyComparison = res;
        toast("Real historical strategy comparison completed.", "ok");
        rerender();
      } catch (err) {
        toast(err?.message || "Comparison failed.", "error");
      }
    });
  }

  document.querySelectorAll("[data-copy-status]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-copy-status");
      const next = btn.getAttribute("data-next");
      try {
        await api(`/api/omniverse/copy-strategies/subscriptions/${encodeURIComponent(id)}/status`, {
          method: "POST",
          body: JSON.stringify({ status: next }),
        });
        toast(`Subscription ${id} set to ${next}.`, "ok");
        await reload();
      } catch (err) {
        toast(err?.message || "Failed to update subscription status.", "error");
      }
    });
  });

  document.querySelectorAll("[data-copy-eval]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-copy-eval");
      btn.disabled = true;
      try {
        const res = await api(`/api/omniverse/copy-strategies/subscriptions/${encodeURIComponent(id)}/evaluate`, {
          method: "POST",
          body: JSON.stringify({ mode: state.dataMode || "auto" }),
        });
        const rec = res?.record;
        toast(
          rec
            ? `Signal ${rec.action} · OMNI GUARD: ${rec.guardDecision} (${rec.guardReason})`
            : "Signal evaluated.",
          rec?.guardDecision === "REJECTED" ? "warn" : "ok",
        );
        await reload();
      } catch (err) {
        toast(err?.message || "Signal evaluation failed.", "error");
      } finally {
        btn.disabled = false;
      }
    });
  });
}

// ============================================================================
// GLOBAL FINANCIAL TECHNOLOGY CENTRE (DOCUMENT ANALYSIS & PRODUCT APIs)
// ============================================================================

export async function loadFintechData(state, api) {
  const [docsRes, prodRes] = await Promise.all([
    api("/api/v1/products/fintech/documents").catch(() => ({ reports: [] })),
    api("/api/v1/products/health").catch(() => ({ products: [] })),
  ]);
  state.fintechReports = docsRes?.reports || [];
  state.fintechProductHealth = prodRes?.products || [];
}

export function renderFintechView(state) {
  const reports = state.fintechReports || [];
  const active = state.activeFintechReport || reports[0] || null;
  const products = state.fintechProductHealth || [];

  return `
    <div class="panel">
      <div class="panel-head">
        <div>
          <span class="eyebrow">DIVISION B · GLOBAL FINANCIAL TECHNOLOGY</span>
          <h2>Financial Technology &amp; Document Intelligence Centre</h2>
          <p class="muted-copy">Deterministic financial document extraction, ratio verification, risk-clause identification, and reusable FinTech product services (P1–P3).</p>
        </div>
        <div class="row-actions">
          ${products
            .map((p) => `<span class="badge ${p.status === "HEALTHY" ? "ok" : "warn"}">${esc(p.productId)}: ${esc(p.status)}</span>`)
            .join("")}
        </div>
      </div>
    </div>

    <div class="grid-2">
      <div class="panel">
        <div class="panel-head">
          <div>
            <h3>Analyze Financial Filing / Earnings Release</h3>
            <p class="muted-copy">Extracts verifiable figures with exact line numbers and source quotes — missing figures are explicitly reported as unavailable.</p>
          </div>
        </div>
        <form id="fintech-doc-form" class="stack-form">
          <div class="form-grid-2">
            <label class="field">
              <span>Document Title</span>
              <input name="title" placeholder="e.g. Reliance Q3 FY26 Earnings Release" required />
            </label>
            <label class="field">
              <span>Ticker (Optional)</span>
              <input name="ticker" placeholder="e.g. RELIANCE.NS" />
            </label>
          </div>
          <label class="field">
            <span>Document Type</span>
            <select name="documentType">
              <option value="EARNINGS_RELEASE">Earnings Release</option>
              <option value="QUARTERLY_FILING">Quarterly Filing (NSE/BSE / 10-Q)</option>
              <option value="ANNUAL_REPORT">Annual Report (10-K / AR)</option>
              <option value="RESEARCH_NOTE">Financial Research Note</option>
              <option value="OTHER">Other Financial Document</option>
            </select>
          </label>
          <label class="field">
            <span>Financial Document Text</span>
            <textarea name="content" rows="8" placeholder="Paste earnings summary, income statement lines, balance sheet highlights, risk disclosures, or guidance text..." required></textarea>
          </label>
          <div class="row-actions">
            <button type="submit" class="btn btn-primary">Extract &amp; Verify Financial Data</button>
          </div>
        </form>
      </div>

      <div class="panel">
        <div class="panel-head">
          <div>
            <h3>Structured Extraction Report</h3>
            <p class="muted-copy">${active ? `${esc(active.title)} · ${esc(active.analysisMode)} · ${fmtTime(active.analyzedAt)}` : "Submit a document to view traceable computational results."}</p>
          </div>
        </div>
        ${
          !active
            ? `<div class="empty-state">No financial document analyzed yet. Paste an earnings release or quarterly filing on the left.</div>`
            : `
          <div class="notice-box info">${esc(active.summary)}</div>
          <h4 style="margin:12px 0 6px;">Extracted Metrics (${active.extractedMetrics?.length || 0})</h4>
          ${
            active.extractedMetrics?.length
              ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Metric</th><th>Value</th><th>Line</th><th>Source Quote</th></tr></thead><tbody>
                  ${active.extractedMetrics
                    .map(
                      (m) => `<tr><td><strong>${esc(m.label)}</strong></td><td>${esc(m.unit || "")} ${m.numericValue != null ? m.numericValue.toLocaleString() : esc(m.rawMatch)}</td><td>L${m.lineNumber}</td><td><small>${esc(m.evidenceQuote)}</small></td></tr>`,
                    )
                    .join("")}
                </tbody></table></div>`
              : `<div class="muted-copy">No standard financial figures matched in submitted text.</div>`
          }
          <h4 style="margin:12px 0 6px;">Derived Ratios</h4>
          <div class="table-wrap"><table class="data-table"><thead><tr><th>Ratio</th><th>Value</th><th>Status</th><th>Trace</th></tr></thead><tbody>
            ${(active.derivedRatios || [])
              .map(
                (r) => `<tr><td>${esc(r.name)}</td><td><strong>${r.valuePct != null ? r.valuePct.toFixed(2) + "%" : "—"}</strong></td><td><span class="badge ${r.status === "COMPUTED" ? "ok" : "muted"}">${esc(r.status)}</span></td><td><small>${esc(r.note)}</small></td></tr>`,
              )
              .join("")}
          </tbody></table></div>
          ${
            active.riskClauses?.length
              ? `<h4 style="margin:12px 0 6px;">Risk Clauses Identified (${active.riskClauses.length})</h4>
                 <ul class="bullet-list">${active.riskClauses.map((rc) => `<li><strong>L${rc.lineNumber}</strong> [${esc(rc.matchedTerms.join(", "))}]: ${esc(rc.excerpt)}</li>`).join("")}</ul>`
              : ""
          }
          ${
            active.missingMetrics?.length
              ? `<div class="muted-copy" style="margin-top:8px;"><strong>Not present in document:</strong> ${esc(active.missingMetrics.join(", "))}</div>`
              : ""
          }
        `
        }
      </div>
    </div>

    <div class="panel">
      <div class="panel-head">
        <div>
          <h3>Persisted Financial Analysis History (${reports.length})</h3>
        </div>
      </div>
      ${
        reports.length === 0
          ? `<div class="empty-state">Analyzed reports persist across server restarts here.</div>`
          : `<div class="table-wrap"><table class="data-table"><thead><tr><th>Analyzed</th><th>Title</th><th>Ticker</th><th>Metrics</th><th>Tone</th><th>Action</th></tr></thead><tbody>
              ${reports
                .map(
                  (r) => `<tr>
                    <td>${fmtTime(r.analyzedAt)}</td>
                    <td><strong>${esc(r.title)}</strong></td>
                    <td>${esc(r.ticker || "—")}</td>
                    <td>${r.extractedMetrics?.length || 0}</td>
                    <td><span class="badge muted">${esc(r.toneBreakdown?.label || "—")}</span></td>
                    <td><button class="btn btn-outline btn-sm" data-doc-open="${esc(r.id)}" type="button">Inspect</button></td>
                  </tr>`,
                )
                .join("")}
            </tbody></table></div>`
      }
    </div>
  `;
}

export function bindFintechEvents({ state, api, toast, reload, rerender }) {
  const form = document.getElementById("fintech-doc-form");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      try {
        const res = await api("/api/v1/products/fintech/documents/analyze", {
          method: "POST",
          body: JSON.stringify({
            title: String(fd.get("title") || ""),
            ticker: String(fd.get("ticker") || "").trim() || null,
            documentType: String(fd.get("documentType") || "OTHER"),
            content: String(fd.get("content") || ""),
          }),
        });
        state.activeFintechReport = res?.report || null;
        toast("Financial document extracted and persisted.", "ok");
        await reload();
      } catch (err) {
        toast(err?.message || "Document analysis failed.", "error");
      }
    });
  }

  document.querySelectorAll("[data-doc-open]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-doc-open");
      state.activeFintechReport = (state.fintechReports || []).find((r) => r.id === id) || null;
      rerender();
    });
  });
}
