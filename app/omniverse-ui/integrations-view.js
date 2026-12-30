/**
 * OMNIVERSE TRADING — API MANAGEMENT CENTRE & LIVE SYSTEM READINESS AUDIT
 * Separated 5-category integration manager (AI, Market Data, Broker, News, Notification)
 * with server-side AES-256-GCM encryption, masking, live connection testing,
 * SEBI Feb 2025 Indian broker compliance gates, and live PASS/FAIL/BLOCKED system audit.
 *
 * SECURITY INVARIANT: Zero browser storage (no localStorage/sessionStorage).
 * Credentials are submitted over authenticated same-origin HTTPS/HTTP requests and never returned in plaintext.
 */

const CATEGORY_TABS = [
  { id: "ALL", label: "All Categories" },
  { id: "AI", label: "AI Models" },
  { id: "MARKET_DATA", label: "Market Data" },
  { id: "BROKER", label: "Brokers (India)" },
  { id: "NEWS", label: "News Feeds" },
  { id: "NOTIFICATION", label: "Notifications" },
];

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtTime(ts) {
  if (!ts) return "Never";
  return new Date(ts).toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

function statusBadge(st) {
  if (st === "CONNECTED_VERIFIED" || st === "PASS") return "emerald";
  if (st === "CONFIGURED_UNTESTED" || st === "AUTH_REQUIRED" || st === "RATE_LIMITED" || st === "WARNING") return "amber";
  if (st === "NOT_CONFIGURED" || st === "BLOCKED") return "cyan";
  return "crimson";
}

export async function loadIntegrationsData(state, api) {
  const [intRes, compRes, auditRes] = await Promise.all([
    api("/api/omniverse/integrations").catch((err) => ({ ok: false, error: err.message, integrations: [] })),
    api("/api/omniverse/brokers/compliance").catch(() => null),
    api("/api/omniverse/system/audit").catch(() => null),
  ]);
  state.integrationsData = intRes;
  state.brokerCompliance = compRes?.compliance || null;
  state.systemAudit = auditRes?.audit || null;
  if (!state.integrationsCategory) state.integrationsCategory = "ALL";
}

export function renderIntegrationsView(state) {
  const data = state.integrationsData;
  const activeCat = state.integrationsCategory || "ALL";
  const allItems = data?.integrations || [];
  const filtered = activeCat === "ALL" ? allItems : allItems.filter((i) => i.category === activeCat);
  const comp = state.brokerCompliance;
  const audit = state.systemAudit;
  const auditEvents = data?.audit || [];

  const storagePersistent = data?.storageBackend === "ENCRYPTED_FILE_PERSISTENT";

  return `
    <div class="cc-wrap">
      <!-- HEADER & ENCRYPTION POSTURE -->
      <section class="panel cc-section">
        <div class="panel-head">
          <div>
            <div class="cc-kicker">OMNIVERSE API MANAGEMENT CENTRE · AES-256-GCM SERVER VAULT</div>
            <h1 class="panel-title" style="font-size:18px;margin-top:2px;">API Credentials, Live Provider Testing &amp; System Readiness</h1>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <span class="badge ${storagePersistent ? "emerald" : "amber"}">
              ${storagePersistent ? "PERSISTENT AES-256-GCM DISK" : "EPHEMERAL MEMORY VAULT"}
            </span>
            <button class="btn btn-outline btn-sm" type="button" id="int-refresh-btn">Refresh All</button>
          </div>
        </div>
        <p class="muted" style="font-size:12px;margin:0 0 10px;">
          ${esc(data?.securityNotice || "Credentials are encrypted server-side with AES-256-GCM and never returned in plaintext to browser storage, logs, or API responses.")}
        </p>

        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;">
          ${CATEGORY_TABS.map((t) => {
            const count = t.id === "ALL" ? allItems.length : allItems.filter((x) => x.category === t.id).length;
            const cfgCount =
              t.id === "ALL"
                ? allItems.filter((x) => x.configured).length
                : allItems.filter((x) => x.category === t.id && x.configured).length;
            return `<button type="button" class="btn btn-sm ${activeCat === t.id ? "btn-primary" : "btn-outline"}" data-int-cat="${t.id}">
              ${esc(t.label)} <span class="mono" style="opacity:0.8;">(${cfgCount}/${count})</span>
            </button>`;
          }).join("")}
        </div>
      </section>

      <!-- INTEGRATION CARDS -->
      <section class="panel cc-section">
        <div class="panel-head">
          <h2 class="panel-title">Managed Integrations (${filtered.length})</h2>
          <span class="muted" style="font-size:11px;">Live outbound verification tests real upstream endpoints</span>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:12px;">
          ${filtered
            .map(
              (item) => `
            <article class="panel" style="margin:0;padding:12px;border:1px solid rgba(114,255,197,0.16);" data-int-card="${esc(item.id)}">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                <div>
                  <span class="badge cyan" style="font-size:10px;">${esc(item.category)}</span>
                  <strong style="margin-left:6px;font-size:13.5px;">${esc(item.name)}</strong>
                </div>
                <span class="badge ${statusBadge(item.connectionStatus)}">${esc(item.connectionStatus)}</span>
              </div>
              <p class="muted" style="font-size:11.5px;margin:6px 0 8px;line-height:1.4;">${esc(item.description)}</p>
              <div class="mono muted" style="font-size:10.5px;display:flex;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
                <span>Source: <strong>${esc(item.credentialSource)}</strong></span>
                <span>Ver: <strong>v${item.keyVersion || 0}</strong></span>
                ${item.lastLatencyMs != null ? `<span>Latency: <strong>${item.lastLatencyMs}ms</strong></span>` : ""}
                <span>Tested: <strong>${esc(fmtTime(item.lastTestedAt))}</strong></span>
              </div>
              ${
                item.lastTestMessage
                  ? `<div style="font-size:11px;padding:6px 8px;border-radius:6px;background:rgba(255,255,255,0.03);margin-bottom:8px;border-left:2px solid ${
                      item.connectionStatus === "CONNECTED_VERIFIED" ? "#19e36b" : "#f5a623"
                    };">${esc(item.lastTestMessage)}</div>`
                  : ""
              }

              ${
                item.fields && item.fields.length > 0
                  ? `<form class="stack-form int-save-form" data-int-id="${esc(item.id)}" autocomplete="off">
                      ${item.fields
                        .map((f) => {
                          const masked = item.maskedFields?.[f.key];
                          return `
                          <label class="field" style="margin-bottom:6px;">
                            <span style="font-size:11px;display:flex;justify-content:space-between;">
                              <span>${esc(f.label)} ${f.required ? "*" : ""}</span>
                              ${masked ? `<code class="cyan" style="font-size:10px;">Saved: ${esc(masked)}</code>` : `<span class="muted" style="font-size:10px;">Not set</span>`}
                            </span>
                            <input
                              type="${f.secret ? "password" : "text"}"
                              name="${esc(f.key)}"
                              placeholder="${masked ? "Enter new value to rotate/update…" : esc(f.placeholder)}"
                              autocomplete="new-password"
                            />
                          </label>`;
                        })
                        .join("")}
                      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
                        <button class="btn btn-primary btn-sm" type="submit">Save Encrypted</button>
                        <button class="btn btn-outline btn-sm" type="button" data-int-test="${esc(item.id)}">Test Connection</button>
                        ${
                          item.credentialSource === "VAULT_ENCRYPTED"
                            ? `<button class="btn btn-danger btn-sm" type="button" data-int-del="${esc(item.id)}">Delete</button>`
                            : ""
                        }
                      </div>
                    </form>`
                  : `<div style="display:flex;gap:6px;align-items:center;margin-top:8px;">
                      <span class="muted" style="font-size:11px;">Keyless public read-only feed</span>
                      <button class="btn btn-outline btn-sm" type="button" data-int-test="${esc(item.id)}">Test Live Feed</button>
                    </div>`
              }
            </article>`,
            )
            .join("")}
        </div>
      </section>

      <!-- SEBI INDIAN RETAIL ALGO COMPLIANCE GATES -->
      ${
        comp
          ? `<section class="panel cc-section">
              <div class="panel-head">
                <div>
                  <div class="cc-kicker">INDIAN REGULATORY COMPLIANCE · ${esc(comp.jurisdiction)}</div>
                  <h2 class="panel-title">SEBI Retail Algorithmic Trading Framework (Feb 2025)</h2>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <span class="badge emerald">${comp.passedCount} PASS</span>
                  <span class="badge amber">${comp.blockedCount} BLOCKED</span>
                  <span class="badge crimson">PAPER_TRADING_ONLY=TRUE</span>
                </div>
              </div>
              <p class="muted" style="font-size:11.5px;margin:0 0 10px;">${esc(comp.frameworkRef)}</p>
              <div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Compliance Gate</th>
                      <th>Status</th>
                      <th>Regulation Reference</th>
                      <th>Live Assessment</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${comp.gates
                      .map(
                        (g) => `
                      <tr>
                        <td><strong>${esc(g.title)}</strong></td>
                        <td><span class="badge ${statusBadge(g.status)}">${esc(g.status)}</span></td>
                        <td class="muted" style="font-size:11px;">${esc(g.regulationRef)}</td>
                        <td style="font-size:11.5px;">
                          ${esc(g.detail)}
                          ${g.requiredAction ? `<div class="amber" style="margin-top:3px;font-size:11px;">Action: ${esc(g.requiredAction)}</div>` : ""}
                        </td>
                      </tr>`,
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>
            </section>`
          : ""
      }

      <!-- LIVE SYSTEM READINESS AUDIT (PASS / FAIL / BLOCKED) -->
      ${
        audit
          ? `<section class="panel cc-section">
              <div class="panel-head">
                <div>
                  <div class="cc-kicker">LIVE FEATURE-BY-FEATURE ENGINEERING AUDIT</div>
                  <h2 class="panel-title">Operational Readiness Matrix (${audit.counts.pass} PASS · ${audit.counts.fail} FAIL · ${audit.counts.blocked} BLOCKED)</h2>
                </div>
                <span class="muted mono" style="font-size:11px;">Evaluated: ${esc(fmtTime(audit.generatedAt))}</span>
              </div>
              <div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Subsystem</th>
                      <th>Status</th>
                      <th>Verified Live Summary</th>
                      <th>Blockers / Missing Prerequisites</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${audit.features
                      .map(
                        (f) => `
                      <tr>
                        <td><strong>${esc(f.area)}</strong></td>
                        <td><span class="badge ${statusBadge(f.status)}">${esc(f.status)}</span></td>
                        <td style="font-size:11.5px;">${esc(f.summary)}</td>
                        <td style="font-size:11px;">
                          ${
                            f.blockers.length > 0
                              ? f.blockers.map((b) => `<div class="amber">• ${esc(b)}</div>`).join("")
                              : `<span class="emerald">No blockers</span>`
                          }
                        </td>
                      </tr>`,
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>
            </section>`
          : ""
      }

      <!-- RECENT INTEGRATION AUDIT LOG -->
      <section class="panel cc-section">
        <div class="panel-head">
          <h2 class="panel-title">Integration Vault Audit Log (Redacted)</h2>
          <span class="muted" style="font-size:11px;">${auditEvents.length} recent event(s)</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Time (UTC)</th>
                <th>Category</th>
                <th>Integration</th>
                <th>Action</th>
                <th>Detail</th>
              </tr>
            </thead>
            <tbody>
              ${
                auditEvents.length === 0
                  ? `<tr><td colspan="5" class="muted">No credential save, delete, or connection test events recorded in this session yet.</td></tr>`
                  : auditEvents
                      .map(
                        (ev) => `
                    <tr>
                      <td class="mono muted" style="font-size:11px;">${esc(fmtTime(ev.timestamp))}</td>
                      <td><span class="badge cyan">${esc(ev.category)}</span></td>
                      <td class="mono">${esc(ev.integrationId)}</td>
                      <td><span class="badge ${ev.action.includes("FAILED") ? "crimson" : "emerald"}">${esc(ev.action)}</span></td>
                      <td style="font-size:11.5px;">${esc(ev.detail)}</td>
                    </tr>`,
                      )
                      .join("")
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

export function bindIntegrationsEvents({ state, api, toast, reload, rerender }) {
  document.getElementById("int-refresh-btn")?.addEventListener("click", async () => {
    await reload();
    toast("Refreshed API Management Centre & live audit.", "success");
  });

  document.querySelectorAll("[data-int-cat]").forEach((btn) =>
    btn.addEventListener("click", () => {
      state.integrationsCategory = btn.dataset.intCat || "ALL";
      rerender();
    }),
  );

  document.querySelectorAll(".int-save-form").forEach((form) =>
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = form.dataset.intId;
      const fd = new FormData(form);
      const payload = {};
      for (const [k, v] of fd.entries()) {
        const s = String(v || "").trim();
        if (s) payload[k] = s;
      }
      if (Object.keys(payload).length === 0) {
        toast("Enter at least one credential field to save.", "error");
        return;
      }
      try {
        await api(`/api/omniverse/integrations/${encodeURIComponent(id)}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast(`Saved ${id} credentials encrypted server-side (AES-256-GCM).`, "success");
        await reload();
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );

  document.querySelectorAll("[data-int-test]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      const id = btn.dataset.intTest;
      const original = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Testing…";
      try {
        const res = await api(`/api/omniverse/integrations/${encodeURIComponent(id)}/test`, {
          method: "POST",
          body: JSON.stringify({}),
        });
        toast(
          `${id}: ${res.status} (${res.latencyMs ?? 0}ms) — ${res.message || ""}`,
          res.ok ? "success" : "error",
        );
        await reload();
      } catch (err) {
        toast(err.message, "error");
        btn.disabled = false;
        btn.textContent = original;
      }
    }),
  );

  document.querySelectorAll("[data-int-del]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      const id = btn.dataset.intDel;
      try {
        await api(`/api/omniverse/integrations/${encodeURIComponent(id)}`, {
          method: "DELETE",
        });
        toast(`Deleted stored encrypted credentials for ${id}.`, "success");
        await reload();
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );
}
