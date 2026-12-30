/**
 * OMNIVERSE BOARDROOM — INTELLIGENCE & GOVERNANCE CHAMBER
 * Deterministic, evidence-backed executive interface wired to all 8 real backend engines.
 * Never fabricates LLM reasoning, live quotes, broker connections, or auto-executes trades/code.
 */

const ALL_ENGINES = [
  { id: "OMNI_DATA", code: "E1", label: "OMNI DATA" },
  { id: "OMNI_INTELLIGENCE", code: "E2", label: "OMNI INTELLIGENCE" },
  { id: "OMNI_QUANT", code: "E3", label: "OMNI QUANT" },
  { id: "OMNI_PREDICT", code: "E4", label: "OMNI PREDICT" },
  { id: "OMNI_BACKTEST", code: "E5", label: "OMNI BACKTEST" },
  { id: "OMNI_GUARD", code: "E6", label: "OMNI GUARD" },
  { id: "OMNI_EXECUTE", code: "E7", label: "OMNI EXECUTE" },
  { id: "OMNI_PERFORMANCE", code: "E8", label: "OMNI PERFORMANCE" },
];

const QUICK_QUESTIONS = [
  "What is every engine currently doing?",
  "What did you complete today?",
  "Why is the Indian market data delayed?",
  "Is our paper trading system working correctly?",
  "What security vulnerabilities remain?",
  "What is preventing us from launching?",
  "Which tasks should be completed next?",
  "Show me the current portfolio reconciliation.",
  "Are there any risk-control failures?",
  "Prepare a complete development progress report.",
];

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function statusPillClass(status) {
  if (status === "HEALTHY" || status === "APPROVED" || status === "COMPLETED") return "emerald";
  if (status === "DEGRADED" || status === "SIMULATED" || status === "PENDING" || status === "IN_PROGRESS" || status === "PROPOSED") {
    return "amber";
  }
  return "crimson";
}

function fmtIsoShort(ts) {
  if (!ts) return "—";
  return new Date(ts).toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

export async function loadBoardroomData(state, api) {
  const [ov, hist, agentsRes] = await Promise.all([
    api("/api/omniverse/boardroom/overview"),
    api(
      `/api/omniverse/boardroom/meetings${
        state.boardroomSearch ? `?search=${encodeURIComponent(state.boardroomSearch)}` : ""
      }`,
    ).catch(() => ({ meetings: [] })),
    api("/api/omniverse/boardroom/agents").catch(() => ({ agents: [], recentRuns: [], aiSynthesis: null })),
  ]);
  state.boardroomOverview = ov;
  state.boardroomMeetings = hist?.meetings || [];
  state.boardroomTasks = ov?.tasks || [];
  state.boardroomSchedules = ov?.schedules || [];
  state.boardroomAgents = agentsRes?.agents || ov?.agents || [];
  state.boardroomAgentRuns = agentsRes?.recentRuns || [];
  state.boardroomAiSynthesis = agentsRes?.aiSynthesis || null;
  if (state.activeBoardroomMeetingId) {
    const found = state.boardroomMeetings.find((m) => m.id === state.activeBoardroomMeetingId);
    state.activeBoardroomMeeting = found || ov?.activeMeeting || null;
  } else {
    state.activeBoardroomMeeting = ov?.activeMeeting || state.boardroomMeetings[0] || null;
    state.activeBoardroomMeetingId = state.activeBoardroomMeeting?.id || null;
  }
}

export function renderBoardroomView(state) {
  const ov = state.boardroomOverview;
  if (!ov) {
    return `<div class="panel"><div class="muted">Loading OMNIVERSE BOARDROOM chamber…</div></div>`;
  }
  const ctx = ov.context || {};
  const active = state.activeBoardroomMeeting;
  const reports = active?.memberReports?.length ? active.memberReports : ov.engineReports || [];
  const meetings = state.boardroomMeetings || [];
  const tasks = state.boardroomTasks || [];
  const schedules = state.boardroomSchedules || [];

  return `
    <div class="br-header-panel panel">
      <div>
        <div class="br-kicker">OMNIVERSE BOARDROOM · INTELLIGENCE &amp; GOVERNANCE CHAMBER</div>
        <h1 class="br-title">Executive Engine Briefing &amp; Decision Chamber</h1>
        <p class="muted" style="margin:4px 0 0;font-size:12px;">
          Grounded strictly in real E1–E8 backend APIs, telemetry, reconciliation, and risk state.
          Deterministic report adapters — zero fabricated LLM reasoning, zero auto-execution,
          <code>PAPER_TRADING_ONLY=true</code>.
        </p>
      </div>
      <div class="br-header-badges">
        <span class="badge ${ctx.opsStatus === "HEALTHY" ? "emerald" : "amber"}">OPS: ${esc(ctx.opsStatus || "—")}</span>
        <span class="badge ${ctx.databaseStatus === "HEALTHY" ? "emerald" : "crimson"}">DB: ${esc(ctx.databaseStatus || "—")}</span>
        <span class="badge ${ctx.auditChainValid ? "emerald" : "crimson"}">AUDIT: ${ctx.auditChainValid ? "INTACT" : "CHECK"}</span>
        <span class="badge cyan">${esc(ctx.istClock || "IST —")}</span>
        <span class="badge amber">SINGLE-TENANT BETA</span>
      </div>
    </div>

    <!-- START / MANAGE MEETING BAR -->
    <section class="panel" style="margin-bottom:12px;">
      <div class="br-start-row">
        <form id="br-start-form" class="br-start-form">
          <input
            id="br-meeting-title"
            class="compact-input"
            type="text"
            placeholder="Meeting title (e.g., Pre-Market Readiness & Risk Review)"
            maxlength="120"
          />
          <button id="br-start-btn" class="btn btn-primary" type="submit">START MEETING</button>
        </form>
        <div class="br-start-actions">
          <button id="br-refresh-btn" class="btn btn-outline btn-sm" type="button">Refresh Live Status</button>
          ${
            active
              ? `<button id="br-export-md-btn" class="btn btn-outline btn-sm" type="button">Export Minutes (.md)</button>
                 <button id="br-export-json-btn" class="btn btn-outline btn-sm" type="button">Export JSON</button>
                 ${
                   active.status === "ACTIVE"
                     ? `<button id="br-end-btn" class="btn btn-danger btn-sm" type="button">End Meeting</button>`
                     : ""
                 }`
              : ""
          }
        </div>
      </div>
      ${
        active
          ? `<div class="br-active-meta">
               <span><strong>ID:</strong> <span class="mono cyan">${esc(active.id)}</span></span>
               <span><strong>TITLE:</strong> ${esc(active.title)}</span>
               <span><strong>STATUS:</strong> <span class="badge ${active.status === "ACTIVE" ? "emerald" : "amber"}">${esc(active.status)}</span></span>
               <span><strong>ADMIN:</strong> ${esc(active.initiatedBy)}</span>
               <span><strong>STARTED:</strong> <span class="mono">${fmtIsoShort(active.startedAt)}</span></span>
               ${active.endedAt ? `<span><strong>ENDED:</strong> <span class="mono">${fmtIsoShort(active.endedAt)}</span></span>` : ""}
               ${
                 active.orchestration
                   ? `<span><strong>ATTENDANCE:</strong> <span class="badge ${active.orchestration.failedCount === 0 && active.orchestration.timedOutCount === 0 ? "emerald" : "amber"}">${active.orchestration.completedCount}/${active.orchestration.totalInvited} COMPLETED · ${active.orchestration.timedOutCount} TIMEOUT · ${active.orchestration.failedCount} FAIL (${active.orchestration.totalDurationMs}ms)</span></span>
                      <span><strong>SYNTHESIS:</strong> <span class="badge ${active.orchestration.aiSynthesis?.mode === "REAL_LLM_SYNTHESIS" ? "emerald" : "cyan"}">${esc(active.orchestration.aiSynthesis?.mode || "DETERMINISTIC_ONLY")}</span></span>`
                   : ""
               }
             </div>`
          : `<div class="muted" style="margin-top:8px;font-size:12px;">No meeting active yet. Click <strong>START MEETING</strong> to asynchronously invoke all eight Boardroom agents with real tool execution, timeouts, and attendance tracking.</div>`
      }
    </section>

    <!-- EIGHT ENGINE BOARDROOM AGENTS (INDEPENDENT ASYNC ORCHESTRATION & TOOL PERMISSIONS) -->
    <section class="panel" style="margin-bottom:12px;">
      <div class="panel-head">
        <div>
          <h2 class="panel-title">Eight Engine Boardroom Agents (Independent Async Execution &amp; Tool Permissions)</h2>
          <div class="muted" style="font-size:11px;margin-top:2px;">
            ${esc(state.boardroomAiSynthesis?.note || "Each agent executes asynchronously with explicit read-only tool permissions, timeout guards, and persistent run history.")}
          </div>
        </div>
        <span class="badge ${state.boardroomAiSynthesis?.configured ? "emerald" : "cyan"}">
          ${state.boardroomAiSynthesis?.configured ? `AI SYNTHESIS: ${esc(state.boardroomAiSynthesis.provider)}` : "DETERMINISTIC TOOL AGENTS"}
        </span>
      </div>
      <div class="br-member-grid">
        ${reports
          .map((r) => {
            const agent = (state.boardroomAgents || []).find((a) => a.engineId === r.engineId);
            const tools = agent?.allowedTools || [];
            const stats = agent?.stats || { totalRuns: 0, completedRuns: 0, timedOutRuns: 0, failedRuns: 0, lastStatus: "IDLE", avgDurationMs: null };
            return `
          <article class="br-member-card" data-engine="${esc(r.engineId)}">
            <div class="br-member-head">
              <div>
                <span class="mono cyan" style="font-weight:700;">${esc(r.code)}</span>
                <strong style="margin-left:4px;">${esc(r.name)}</strong>
              </div>
              <span class="badge ${statusPillClass(r.status)}">${esc(r.status)}</span>
            </div>
            <div class="br-member-role">${esc(r.roleTitle)}</div>
            <div class="br-member-summary">${esc(r.summary)}</div>
            <div class="muted mono" style="font-size:10px;margin:6px 0 4px;">
              Tools: ${esc(tools.join(", ") || "build_engine_report")}
            </div>
            <div class="br-member-metrics mono">
              <span>Runs: ${stats.completedRuns}/${stats.totalRuns}</span>
              <span>Last: ${esc(stats.lastStatus)}</span>
              <span>${stats.avgDurationMs != null ? `${stats.avgDurationMs}ms` : `${Number(r.latencyAvgMs || 0).toFixed(1)}ms`}</span>
            </div>
            <div style="margin-top:8px;display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <button type="button" class="btn btn-outline btn-sm" data-br-run-agent="${esc(r.engineId)}">Run Agent</button>
              <span class="muted mono" style="font-size:10px;">Timeout: ${agent?.defaultTimeoutMs || 4000}ms</span>
            </div>
            ${
              r.blockersOrLimitations?.length
                ? `<div class="br-member-warn">⚠ ${esc(r.blockersOrLimitations[0])}</div>`
                : ""
            }
          </article>`;
          })
          .join("")}
      </div>
    </section>

    <!-- PERSISTENT AGENT EXECUTION HISTORY -->
    ${
      (state.boardroomAgentRuns || []).length > 0
        ? `<section class="panel" style="margin-bottom:12px;">
            <div class="panel-head">
              <h2 class="panel-title">Persistent Agent Execution History (Real Backend Runs)</h2>
              <span class="muted" style="font-size:11px;">${state.boardroomAgentRuns.length} most recent run(s)</span>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Run ID</th>
                    <th>Agent</th>
                    <th>Status</th>
                    <th>Duration</th>
                    <th>Tools</th>
                    <th>Output / Error</th>
                    <th>Completed</th>
                  </tr>
                </thead>
                <tbody>
                  ${state.boardroomAgentRuns
                    .slice(0, 12)
                    .map(
                      (run) => `
                    <tr>
                      <td class="mono muted" style="font-size:10.5px;">${esc(run.runId)}</td>
                      <td><strong>${esc(run.code)}</strong> ${esc(run.name)}</td>
                      <td><span class="badge ${statusPillClass(run.status)}">${esc(run.status)}</span></td>
                      <td class="mono">${run.durationMs}ms</td>
                      <td class="mono">${(run.toolsInvoked || []).length}</td>
                      <td style="font-size:11px;">${esc((run.error || run.outputSummary || "—").slice(0, 160))}</td>
                      <td class="mono muted" style="font-size:10.5px;">${esc(fmtIsoShort(run.completedAt))}</td>
                    </tr>`,
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          </section>`
        : ""
    }

    <div class="br-two-col">
      <!-- LIVE DISCUSSION TIMELINE & Q&A -->
      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">Boardroom Discussion &amp; Interrogation</h2>
          <span class="badge cyan">EVIDENCE-GROUNDED</span>
        </div>

        <div class="br-chip-row">
          ${QUICK_QUESTIONS.map(
            (q) => `<button type="button" class="br-prompt-chip" data-br-q="${esc(q)}">${esc(q)}</button>`,
          ).join("")}
        </div>

        <form id="br-ask-form" class="br-ask-form">
          <select id="br-target-engine" class="compact-select" aria-label="Target engine">
            <option value="ALL">Auto-Route / All</option>
            ${ALL_ENGINES.map((e) => `<option value="${e.id}">${e.code} · ${e.label}</option>`).join("")}
          </select>
          <input
            id="br-question-input"
            class="compact-input"
            type="text"
            placeholder="${active?.status === "ACTIVE" ? "Ask the Boardroom any operational, risk, data, or launch question…" : "Start a meeting first to ask questions…"}"
            ${active?.status === "ACTIVE" ? "" : "disabled"}
          />
          <button class="btn btn-primary btn-sm" type="submit" ${active?.status === "ACTIVE" ? "" : "disabled"}>
            Ask
          </button>
        </form>

        <div class="br-timeline">
          ${
            active?.discussion?.length
              ? active.discussion
                  .map(
                    (m) => `
                <div class="br-msg br-msg-${esc(m.senderType.toLowerCase())}">
                  <div class="br-msg-head">
                    <strong>${esc(m.senderLabel)}</strong>
                    ${m.reportMode ? `<span class="badge amber" style="font-size:9px;">DETERMINISTIC</span>` : ""}
                    <span class="muted mono" style="font-size:10px;margin-left:auto;">${fmtIsoShort(m.timestamp)}</span>
                  </div>
                  <div class="br-msg-body">${esc(m.content)}</div>
                  ${
                    m.evidence?.length
                      ? `<div class="br-ev-row">${m.evidence
                          .slice(0, 6)
                          .map((ev) => `<span class="br-ev-tag">${esc(ev.source)}·${esc(ev.key)}=${esc(ev.value)}</span>`)
                          .join("")}</div>`
                      : ""
                  }
                  ${
                    m.unavailableDisclosures?.length
                      ? `<div class="br-unavail"><strong>Unavailable:</strong> ${esc(m.unavailableDisclosures.join(" | "))}</div>`
                      : ""
                  }
                </div>`,
                  )
                  .join("")
              : `<div class="muted" style="padding:18px;text-align:center;">Convene a meeting to generate the live eight-engine briefing and open discussion.</div>`
          }
        </div>
      </section>

      <!-- GOVERNANCE: RECOMMENDATIONS, TASKS, HISTORY, SCHEDULES -->
      <div class="br-side-stack">
        <section class="panel">
          <div class="panel-head">
            <h2 class="panel-title">Recommendations (Advisory Only)</h2>
            <span class="muted" style="font-size:11px;">Never auto-executed</span>
          </div>
          ${
            active?.recommendations?.length
              ? active.recommendations
                  .map(
                    (rec) => `
                <div class="br-rec-card">
                  <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                    <strong>${esc(rec.title)}</strong>
                    <span class="badge ${rec.priority === "CRITICAL" ? "crimson" : rec.priority === "HIGH" ? "amber" : "cyan"}">${esc(rec.priority)}</span>
                  </div>
                  <p class="muted" style="margin:4px 0;font-size:11.5px;">${esc(rec.rationale)}</p>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                    <span class="muted" style="font-size:10.5px;">${esc(rec.safetyNote)}</span>
                    <button
                      type="button"
                      class="btn btn-outline btn-sm"
                      data-br-propose-title="${esc(rec.title)}"
                      data-br-propose-desc="${esc(rec.rationale)}"
                      data-br-propose-prio="${esc(rec.priority)}"
                    >Track Task</button>
                  </div>
                </div>`,
                  )
                  .join("")
              : `<div class="muted" style="font-size:12px;">No open system recommendations reported.</div>`
          }
        </section>

        <section class="panel">
          <div class="panel-head">
            <h2 class="panel-title">Decision &amp; Action Tasks (${tasks.length})</h2>
            <span class="muted" style="font-size:11px;">Explicit admin approval</span>
          </div>
          <form id="br-task-form" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
            <input id="br-task-title" class="compact-input" style="flex:1;min-width:160px;" type="text" placeholder="Propose new development task…" required />
            <select id="br-task-prio" class="compact-select">
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="CRITICAL">CRITICAL</option>
              <option value="LOW">LOW</option>
            </select>
            <button class="btn btn-outline btn-sm" type="submit">Add Task</button>
          </form>
          <div class="br-task-list">
            ${
              tasks.length
                ? tasks
                    .map(
                      (t) => `
                  <div class="br-task-item">
                    <div style="display:flex;justify-content:space-between;gap:6px;align-items:center;flex-wrap:wrap;">
                      <strong>${esc(t.title)}</strong>
                      <div style="display:flex;gap:4px;">
                        <span class="badge ${statusPillClass(t.approvalState)}">${esc(t.approvalState)}</span>
                        <span class="badge ${statusPillClass(t.status)}">${esc(t.status)}</span>
                        <span class="badge cyan">${esc(t.priority)}</span>
                      </div>
                    </div>
                    ${t.description ? `<div class="muted" style="font-size:11px;margin-top:3px;">${esc(t.description)}</div>` : ""}
                    <div class="br-task-actions">
                      <button type="button" class="btn btn-primary btn-sm" data-br-approve="${esc(t.id)}">Approve</button>
                      <button type="button" class="btn btn-danger btn-sm" data-br-reject="${esc(t.id)}">Reject</button>
                      <select class="compact-select" data-br-task-status="${esc(t.id)}" aria-label="Task status">
                        ${["PENDING", "IN_PROGRESS", "COMPLETED", "BLOCKED", "REJECTED"]
                          .map((st) => `<option value="${st}" ${t.status === st ? "selected" : ""}>${st}</option>`)
                          .join("")}
                      </select>
                      <span class="muted mono" style="font-size:10px;">${t.history?.length || 1} evt</span>
                    </div>
                  </div>`,
                    )
                    .join("")
                : `<div class="muted" style="font-size:12px;">No governance tasks proposed yet.</div>`
            }
          </div>
        </section>

        <section class="panel">
          <div class="panel-head">
            <h2 class="panel-title">Meeting History &amp; Minutes (${meetings.length})</h2>
          </div>
          <div style="display:flex;gap:6px;margin-bottom:8px;">
            <input id="br-search-input" class="compact-input" style="flex:1;" type="search" value="${esc(state.boardroomSearch || "")}" placeholder="Search meetings, topics, minutes…" />
            <button id="br-search-btn" class="btn btn-outline btn-sm" type="button">Search</button>
          </div>
          <div class="br-history-list">
            ${
              meetings.length
                ? meetings
                    .slice(0, 12)
                    .map(
                      (m) => `
                  <button type="button" class="br-history-item ${active?.id === m.id ? "active" : ""}" data-br-select="${esc(m.id)}">
                    <div>
                      <span class="mono cyan">${esc(m.id)}</span>
                      <span class="badge ${m.status === "ACTIVE" ? "emerald" : "amber"}" style="margin-left:6px;font-size:9px;">${esc(m.status)}</span>
                    </div>
                    <div style="font-size:12px;text-align:left;">${esc(m.title)}</div>
                    <div class="muted mono" style="font-size:10px;">${fmtIsoShort(m.startedAt)} · ${m.discussion?.length || 0} msgs</div>
                  </button>`,
                    )
                    .join("")
                : `<div class="muted" style="font-size:12px;">No recorded meetings match your filter.</div>`
            }
          </div>
        </section>

        <section class="panel">
          <div class="panel-head">
            <h2 class="panel-title">Optional Scheduled Reviews (${schedules.length})</h2>
          </div>
          <p class="muted" style="font-size:11px;margin:0 0 8px;">
            Optional &amp; advisory-only. Schedules never run while the server is offline and never trigger trades or deployments.
          </p>
          <form id="br-sched-form" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
            <select id="br-sched-cadence" class="compact-select" style="flex:1;min-width:160px;">
              <option value="DAILY_SYSTEM_HEALTH">Daily System Health</option>
              <option value="DAILY_MARKET_READINESS">Daily Market Readiness</option>
              <option value="WEEKLY_STRATEGY_REVIEW">Weekly Strategy Review</option>
              <option value="WEEKLY_SECURITY_REVIEW">Weekly Security Review</option>
              <option value="WEEKLY_DEV_PROGRESS">Weekly Dev Progress</option>
            </select>
            <button class="btn btn-outline btn-sm" type="submit">Add</button>
          </form>
          ${
            schedules.length
              ? schedules
                  .map(
                    (s) => `
                <div class="br-sched-item">
                  <div>
                    <strong>${esc(s.name)}</strong>
                    <div class="muted mono" style="font-size:10px;">${esc(s.cronHint)} · ${esc(s.lastStatus)}</div>
                  </div>
                  <div style="display:flex;gap:4px;">
                    <button type="button" class="btn btn-outline btn-sm" data-br-sched-toggle="${esc(s.id)}" data-br-sched-next="${s.enabled ? "false" : "true"}">
                      ${s.enabled ? "Disable" : "Enable"}
                    </button>
                    <button type="button" class="btn btn-danger btn-sm" data-br-sched-del="${esc(s.id)}">Del</button>
                  </div>
                </div>`,
                  )
                  .join("")
              : `<div class="muted" style="font-size:12px;">No optional review schedules configured.</div>`
          }
        </section>
      </div>
    </div>
  `;
}

export function bindBoardroomEvents(state, api, toast, rerender, reload) {
  document.getElementById("br-refresh-btn")?.addEventListener("click", async () => {
    try {
      await reload();
      toast("Boardroom telemetry refreshed from live engines.", "success");
    } catch (err) {
      toast(err.message, "error");
    }
  });

  document.getElementById("br-start-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("br-meeting-title")?.value?.trim();
    try {
      const res = await api("/api/omniverse/boardroom/meetings/start", {
        method: "POST",
        body: JSON.stringify({ title: title || undefined }),
      });
      state.activeBoardroomMeetingId = res.meeting.id;
      toast(`Meeting ${res.meeting.id} started with 8 engine participants.`, "success");
      await reload();
    } catch (err) {
      toast(err.message, "error");
    }
  });

  document.getElementById("br-end-btn")?.addEventListener("click", async () => {
    if (!state.activeBoardroomMeetingId) return;
    try {
      await api(`/api/omniverse/boardroom/meetings/${encodeURIComponent(state.activeBoardroomMeetingId)}/end`, {
        method: "POST",
        body: JSON.stringify({ closingNote: "Meeting closed by administrator via Boardroom chamber." }),
      });
      toast("Meeting ended and final minutes saved.", "success");
      await reload();
    } catch (err) {
      toast(err.message, "error");
    }
  });

  const downloadMinutes = async (format) => {
    if (!state.activeBoardroomMeetingId) return;
    try {
      const res = await fetch(
        `/api/omniverse/boardroom/meetings/${encodeURIComponent(state.activeBoardroomMeetingId)}/export?format=${format}`,
        { credentials: "same-origin" },
      );
      if (!res.ok) throw new Error(`Export failed (HTTP ${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${state.activeBoardroomMeetingId}-minutes.${format === "json" ? "json" : "md"}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast(`Exported ${format.toUpperCase()} minutes (secrets redacted).`, "success");
    } catch (err) {
      toast(err.message, "error");
    }
  };
  document.getElementById("br-export-md-btn")?.addEventListener("click", () => downloadMinutes("markdown"));
  document.getElementById("br-export-json-btn")?.addEventListener("click", () => downloadMinutes("json"));

  const submitQuestion = async (question) => {
    if (!state.activeBoardroomMeetingId) {
      toast("Start a meeting first to ask the Boardroom.", "error");
      return;
    }
    const sel = document.getElementById("br-target-engine")?.value || "ALL";
    const targetEngines = sel !== "ALL" ? [sel] : undefined;
    try {
      await api(`/api/omniverse/boardroom/meetings/${encodeURIComponent(state.activeBoardroomMeetingId)}/ask`, {
        method: "POST",
        body: JSON.stringify({ question, targetEngines }),
      });
      await reload();
    } catch (err) {
      toast(err.message, "error");
    }
  };

  document.getElementById("br-ask-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = document.getElementById("br-question-input");
    const q = input?.value?.trim();
    if (!q) return;
    input.value = "";
    await submitQuestion(q);
  });

  document.querySelectorAll("[data-br-q]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      await submitQuestion(btn.dataset.brQ);
    }),
  );

  document.querySelectorAll("[data-br-propose-title]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      try {
        await api("/api/omniverse/boardroom/tasks", {
          method: "POST",
          body: JSON.stringify({
            meetingId: state.activeBoardroomMeetingId,
            title: btn.dataset.brProposeTitle,
            description: btn.dataset.brProposeDesc,
            priority: btn.dataset.brProposePrio || "MEDIUM",
          }),
        });
        toast("Recommendation added as proposed governance task.", "success");
        await reload();
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );

  document.getElementById("br-task-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("br-task-title")?.value?.trim();
    const priority = document.getElementById("br-task-prio")?.value || "MEDIUM";
    if (!title) return;
    try {
      await api("/api/omniverse/boardroom/tasks", {
        method: "POST",
        body: JSON.stringify({ meetingId: state.activeBoardroomMeetingId, title, priority }),
      });
      toast("Governance task proposed (requires explicit approval).", "success");
      await reload();
    } catch (err) {
      toast(err.message, "error");
    }
  });

  document.querySelectorAll("[data-br-approve]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      try {
        await api(`/api/omniverse/boardroom/tasks/${encodeURIComponent(btn.dataset.brApprove)}/approve`, {
          method: "POST",
          body: JSON.stringify({ note: "Approved via Boardroom UI (tracked only, no auto-execution)." }),
        });
        toast("Task approved for tracked execution.", "success");
        await reload();
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );

  document.querySelectorAll("[data-br-reject]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      try {
        await api(`/api/omniverse/boardroom/tasks/${encodeURIComponent(btn.dataset.brReject)}/reject`, {
          method: "POST",
          body: JSON.stringify({ note: "Rejected via Boardroom UI; will not be executed." }),
        });
        toast("Task rejected.", "success");
        await reload();
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );

  document.querySelectorAll("[data-br-task-status]").forEach((sel) =>
    sel.addEventListener("change", async () => {
      try {
        await api(`/api/omniverse/boardroom/tasks/${encodeURIComponent(sel.dataset.brTaskStatus)}`, {
          method: "PATCH",
          body: JSON.stringify({ status: sel.value }),
        });
        toast(`Task status updated to ${sel.value}.`, "success");
        await reload();
      } catch (err) {
        toast(err.message, "error");
        rerender();
      }
    }),
  );

  document.getElementById("br-search-btn")?.addEventListener("click", async () => {
    state.boardroomSearch = document.getElementById("br-search-input")?.value?.trim() || "";
    await reload();
  });

  document.querySelectorAll("[data-br-select]").forEach((btn) =>
    btn.addEventListener("click", () => {
      state.activeBoardroomMeetingId = btn.dataset.brSelect;
      state.activeBoardroomMeeting = (state.boardroomMeetings || []).find((m) => m.id === btn.dataset.brSelect) || null;
      rerender();
    }),
  );

  document.getElementById("br-sched-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const cadence = document.getElementById("br-sched-cadence")?.value || "DAILY_SYSTEM_HEALTH";
    try {
      await api("/api/omniverse/boardroom/schedules", {
        method: "POST",
        body: JSON.stringify({ cadence, enabled: false }),
      });
      toast("Optional schedule added (disabled by default).", "success");
      await reload();
    } catch (err) {
      toast(err.message, "error");
    }
  });

  document.querySelectorAll("[data-br-sched-toggle]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      try {
        await api(`/api/omniverse/boardroom/schedules/${encodeURIComponent(btn.dataset.brSchedToggle)}/toggle`, {
          method: "POST",
          body: JSON.stringify({ enabled: btn.dataset.brSchedNext === "true" }),
        });
        await reload();
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );

  document.querySelectorAll("[data-br-sched-del]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      try {
        await api(`/api/omniverse/boardroom/schedules/${encodeURIComponent(btn.dataset.brSchedDel)}`, {
          method: "DELETE",
        });
        await reload();
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );

  document.querySelectorAll("[data-br-run-agent]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      const engineId = btn.dataset.brRunAgent;
      const orig = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Running…";
      try {
        const res = await api(`/api/omniverse/boardroom/agents/${encodeURIComponent(engineId)}/run`, {
          method: "POST",
          body: JSON.stringify({ prompt: "On-demand independent agent diagnostic and audit." }),
        });
        toast(
          `${engineId}: ${res?.run?.status || "DONE"} (${res?.run?.durationMs ?? 0}ms, ${(res?.run?.toolsInvoked || []).length} tools)`,
          res?.ok ? "success" : "error",
        );
        await reload();
      } catch (err) {
        toast(err.message, "error");
        btn.disabled = false;
        btn.textContent = orig;
      }
    }),
  );
}
