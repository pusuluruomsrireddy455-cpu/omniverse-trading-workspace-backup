/**
 * OMNIVERSE TRADING — Futuristic AI Boardroom Meeting View
 *
 * Connects all 8 real backend AI intelligence engines (E1..E8) around the
 * holographic OMNIVERSE TRADING conference table with:
 * - Real 10-step backend join handshake (INVITED -> CONNECTING -> JOINED -> ANALYSING -> SPEAKING -> COMPLETED | FAILED)
 * - Real-time Server-Sent Events (/api/omniverse/boardroom/meetings/:id/stream)
 * - Honest failure handling & per-agent Retry Join (never fakes attendance)
 * - Beginner-friendly plain-English Boardroom Discussion summary & Market Snapshot
 * - Full controls: Start Meeting, End Meeting, Invite All, Retry Failed, Mute Audio,
 *   View Discussion, View Agent Analysis, Export Report (.md/.json), Tasks & Schedules
 */

const BOARDROOM_BOT_META = [
  { id: "OMNI_DATA", code: "E1", name: "OMNI DATA", role: "Market Data Feeds", accent: "#34d399", seat: "top" },
  { id: "OMNI_INTELLIGENCE", code: "E2", name: "OMNI INTELLIGENCE", role: "Market Intel & News", accent: "#38bdf8", seat: "top" },
  { id: "OMNI_QUANT", code: "E3", name: "OMNI QUANT", role: "Strategy & Signals", accent: "#f59e0b", seat: "top" },
  { id: "OMNI_PREDICT", code: "E4", name: "OMNI PREDICT", role: "Probability Forecast", accent: "#22d3ee", seat: "top" },
  { id: "OMNI_BACKTEST", code: "E5", name: "OMNI BACKTEST", role: "Historical Validation", accent: "#c084fc", seat: "left" },
  { id: "OMNI_GUARD", code: "E6", name: "OMNI GUARD", role: "Risk & Safety Shield", accent: "#10b981", seat: "right" },
  { id: "OMNI_EXECUTE", code: "E7", name: "OMNI EXECUTE", role: "Paper Execution", accent: "#60a5fa", seat: "right" },
  { id: "OMNI_PERFORMANCE", code: "E8", name: "OMNI PERFORMANCE", role: "System Insights", accent: "#facc15", seat: "left" },
];

const LOGO_URL = "/assets/aistudio/8A34F132-3E14-4944-B782-A08332D2AA70_b13f83e8.png";

let activeEventSource = null;
let activeStreamMeetingId = null;
let activeTimerInterval = null;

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
    return new Date(ts).toLocaleTimeString("en-IN", { hour12: false });
  } catch {
    return "—";
  }
}

function fmtDuration(startedAt, endedAt) {
  if (!startedAt) return "00:00";
  const end = endedAt || Date.now();
  const sec = Math.max(0, Math.floor((end - startedAt) / 1000));
  const mm = String(Math.floor(sec / 60)).padStart(2, "0");
  const ss = String(sec % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export function disconnectBoardroomStream() {
  if (activeEventSource) {
    try {
      activeEventSource.close();
    } catch {
      // ignore
    }
    activeEventSource = null;
    activeStreamMeetingId = null;
  }
  if (activeTimerInterval) {
    clearInterval(activeTimerInterval);
    activeTimerInterval = null;
  }
}

function humanoidBotSvg(accent, isFailed) {
  const c = isFailed ? "#f87171" : accent;
  return `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="g-${c.replace("#", "")}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${c}" stop-opacity="0.95"/>
        <stop offset="100%" stop-color="#0f172a" stop-opacity="0.95"/>
      </linearGradient>
    </defs>
    <path d="M12 58c2-11 10-16 20-16s18 5 20 16" fill="url(#g-${c.replace("#", "")})" opacity="0.55" stroke="${c}" stroke-width="1.4"/>
    <rect x="20" y="13" width="24" height="27" rx="11" fill="#0b1720" stroke="${c}" stroke-width="1.7"/>
    <path d="M24 24h16" stroke="${c}" stroke-width="2.6" stroke-linecap="round" opacity="0.9"/>
    <circle cx="27" cy="24" r="2.2" fill="${c}"/>
    <circle cx="37" cy="24" r="2.2" fill="${c}"/>
    <path d="M27 33c3 1.8 7 1.8 10 0" stroke="${c}" stroke-width="1.4" stroke-linecap="round" opacity="0.75"/>
    <path d="M16 24h4M44 24h4" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`;
}

function renderBotSeatCard(meta, pState, liveSnap, hasActiveMeeting) {
  const st = hasActiveMeeting
    ? pState?.state || "INVITED"
    : liveSnap && liveSnap.operationalState !== "STOPPED" && liveSnap.status !== "OFFLINE"
    ? "STANDBY"
    : "OFFLINE";

  const stLower = st.toLowerCase();
  const isSpeaking = st === "SPEAKING";
  const isActiveWave = st === "SPEAKING" || st === "ANALYSING" || st === "CONNECTING";
  const isFailed = st === "FAILED" || st === "DISCONNECTED" || st === "OFFLINE";
  const latency =
    pState?.latencyMs != null
      ? `${Math.round(pState.latencyMs)}ms`
      : liveSnap?.latencyAvgMs != null
      ? `${Math.round(liveSnap.latencyAvgMs)}ms`
      : "—";

  const taskText = hasActiveMeeting
    ? pState?.failureReason || pState?.currentTask || "Waiting for coordinator..."
    : isFailed
    ? "Engine is STOPPED/OFFLINE. Start it in Eight-Engine Command before meeting."
    : `Ready · ${meta.role}`;

  return `
    <div class="bra-bot-seat state-${esc(stLower)}" data-bot-engine="${esc(meta.id)}" style="--bot-accent:${meta.accent}">
      <div class="bra-bot-top">
        <div class="bra-bot-avatar">${humanoidBotSvg(meta.accent, isFailed)}</div>
        <div class="bra-bot-ident">
          <div class="bra-bot-name">${esc(meta.code)} ${esc(meta.name)}</div>
          <div class="bra-bot-role">${esc(meta.role)}</div>
        </div>
      </div>
      <div class="bra-bot-state-row">
        <span class="bra-state-tag ${esc(stLower)}">
          ${isSpeaking ? "◉ " : isFailed ? "✕ " : st === "COMPLETED" || st === "JOINED" ? "● " : "○ "}${esc(st)}
        </span>
        <span class="bra-bot-latency">${esc(latency)}</span>
      </div>
      <div class="bra-waveform ${isActiveWave ? "active" : ""} ${isFailed ? "failed" : ""}" aria-hidden="true">
        <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
      </div>
      <div class="bra-bot-task" title="${esc(taskText)}">${esc(taskText)}</div>
      ${
        hasActiveMeeting && isFailed
          ? `<button class="bra-retry-btn" type="button" data-bra-retry-engine="${esc(meta.id)}">↻ Retry Join</button>`
          : ""
      }
    </div>
  `;
}

function renderRiskGaugeSvg(scoreOutOf10, riskLevel) {
  const safeScore = Math.max(1, Math.min(10, Number(scoreOutOf10) || 5));
  const angleDeg = -90 + ((safeScore - 1) / 9) * 180;
  const color = safeScore >= 7 ? "#f87171" : safeScore >= 4 ? "#fbbf24" : "#34d399";
  return `
    <div class="bra-risk-gauge-wrap">
      <svg viewBox="0 0 160 95" width="146" height="86" aria-label="Risk Gauge ${safeScore} out of 10">
        <path d="M 20 82 A 60 60 0 0 1 140 82" fill="none" stroke="rgba(148,163,184,0.2)" stroke-width="12" stroke-linecap="round"/>
        <path d="M 20 82 A 60 60 0 0 1 60 26" fill="none" stroke="#10b981" stroke-width="12" stroke-linecap="round"/>
        <path d="M 62 25 A 60 60 0 0 1 102 26" fill="none" stroke="#f59e0b" stroke-width="12"/>
        <path d="M 104 28 A 60 60 0 0 1 140 82" fill="none" stroke="#ef4444" stroke-width="12" stroke-linecap="round"/>
        <g transform="translate(80,82) rotate(${angleDeg.toFixed(1)})">
          <line x1="0" y1="0" x2="0" y2="-48" stroke="#f8fafc" stroke-width="3" stroke-linecap="round"/>
          <circle cx="0" cy="0" r="5" fill="${color}" stroke="#f8fafc" stroke-width="1.5"/>
        </g>
      </svg>
      <div style="font-weight:800;font-size:0.9rem;color:${color}">${esc(riskLevel || "Moderate Risk")}</div>
      <div style="font-size:0.72rem;color:#94a3b8;font-family:'JetBrains Mono',monospace">Risk Score: ${safeScore} / 10</div>
    </div>
  `;
}

export async function loadBoardroomData(state, api) {
  state.boardroomTab = state.boardroomTab || "discussion";
  state.boardroomSnapMarket = state.boardroomSnapMarket || "INR";
  if (typeof state.boardroomAudioMuted !== "boolean") state.boardroomAudioMuted = true;

  if (!state.adminAuthenticated) {
    state.boardroom = {
      locked: true,
      overview: null,
      meetings: [],
      selectedMeeting: null,
      tasks: [],
      schedules: [],
      tradingMode: null,
      unlockChecklist: null,
      indiaOverview: null,
    };
    return;
  }

  const [overview, meetingsRes, tasksRes, schedulesRes, tmRes, checklistRes, indiaRes] = await Promise.all([
    api("/api/omniverse/boardroom/overview"),
    api("/api/omniverse/boardroom/meetings"),
    api("/api/omniverse/boardroom/tasks"),
    api("/api/omniverse/boardroom/schedules"),
    api("/api/omniverse/trading-mode/status"),
    api("/api/omniverse/trading-mode/unlock-checklist"),
    api("/api/omniverse/india/overview"),
  ]);

  const meetings = meetingsRes.ok ? meetingsRes.data.meetings || [] : [];
  let selectedMeeting = null;
  if (state.boardroom?.selectedMeeting?.id) {
    selectedMeeting = meetings.find((m) => m.id === state.boardroom.selectedMeeting.id) || null;
  }
  if (!selectedMeeting) {
    selectedMeeting = meetings.find((m) => m.status === "ACTIVE") || meetings[0] || null;
  }

  state.boardroom = {
    locked: !overview.ok,
    error: overview.ok ? null : overview.error,
    overview: overview.ok ? overview.data : null,
    meetings,
    selectedMeeting,
    tasks: tasksRes.ok ? tasksRes.data.tasks || [] : [],
    schedules: schedulesRes.ok ? schedulesRes.data.schedules || [] : [],
    tradingMode: tmRes.ok ? tmRes.data : null,
    unlockChecklist: checklistRes.ok ? checklistRes.data : null,
    indiaOverview: indiaRes.ok ? indiaRes.data : null,
  };
}

export function renderBoardroomView(state) {
  const b = state.boardroom || {};
  if (!state.adminAuthenticated || b.locked) {
    return `
      <div class="bra-panel" style="max-width:680px;margin:24px auto;text-align:center;padding:28px">
        <img src="${LOGO_URL}" alt="OMNIVERSE TRADING" style="width:64px;height:64px;margin-bottom:10px" />
        <h2 style="margin:0 0 8px;color:#ecfdf5">AI Boardroom — Administrator Login Required</h2>
        <p style="color:#94a3b8;font-size:0.86rem;margin:0 0 16px">
          Sign in with your administrator session to convene all 8 live AI intelligence engines around the Boardroom table.
        </p>
        <button class="bra-btn bra-btn-primary" type="button" onclick="document.getElementById('auth-btn')?.click()">
          Sign In as Administrator
        </button>
      </div>
    `;
  }

  const mtg = b.selectedMeeting || null;
  const isActive = Boolean(mtg && mtg.status === "ACTIVE");
  const participantStates = mtg?.participantStates || {};
  const liveEngines = state.engines || [];
  const snapById = {};
  for (const s of liveEngines) snapById[s.id] = s;

  const joinedCount = isActive
    ? mtg.joinedCount ?? Object.values(participantStates).filter((p) => p.ackId && p.state !== "FAILED" && p.state !== "DISCONNECTED").length
    : liveEngines.filter((e) => e.operationalState !== "STOPPED" && e.status !== "OFFLINE").length;
  const failedCount = isActive
    ? mtg.failedCount ?? Object.values(participantStates).filter((p) => p.state === "FAILED" || p.state === "DISCONNECTED").length
    : liveEngines.filter((e) => e.operationalState === "STOPPED" || e.status === "OFFLINE").length;

  const topBots = BOARDROOM_BOT_META.filter((m) => m.seat === "top");
  const leftBots = BOARDROOM_BOT_META.filter((m) => m.seat === "left");
  const rightBots = BOARDROOM_BOT_META.filter((m) => m.seat === "right");

  const summary = mtg?.beginnerSummary || {
    marketTrend: "Uncertain",
    marketTrendDetail: "Click Start Meeting so all 8 AI agents connect and analyse live backend telemetry.",
    riskLevel: "Moderate Risk",
    riskScoreOutOf10: 4,
    riskDetail: "Paper Trading protection is active. Live real-money trading remains locked.",
    practiceActionTag: "Practice HOLD / Observe",
    practiceSuggestion: "Start a Boardroom Meeting to receive a plain-English practice briefing grounded in real data.",
    whyItMatters: "Paper Trading lets you practice reading market data and risk limits with ₹0 real money at risk.",
    agentBullets: [],
    disclaimer: "Educational & Paper-Trading analysis only. AI agents cannot place real-money orders.",
  };

  const activityLog = mtg?.activityLog || [];
  const tm = b.tradingMode || {};
  const checklist = b.unlockChecklist || {};
  const checks = checklist.checks || [];
  const isLiveUnlocked = tm.mode === "LIVE";
  const tab = state.boardroomTab || "discussion";

  // Market snapshot items from real backend
  const snapMarket = state.boardroomSnapMarket || "INR";
  const indiaIndices = b.indiaOverview?.indices || [];
  const indiaQuotes = b.indiaOverview?.quotes || [];
  const snapshotRows =
    snapMarket === "INR"
      ? (indiaIndices.length ? indiaIndices : indiaQuotes).slice(0, 4).map((q) => ({
          sym: q.displayName || q.symbol,
          price: Number.isFinite(q.priceInr ?? q.price) ? `₹${Number(q.priceInr ?? q.price).toLocaleString("en-IN", { maximumFractionDigits: 2 })}` : "Unavailable",
          chg: Number.isFinite(q.changePct) ? `${q.changePct >= 0 ? "+" : ""}${Number(q.changePct).toFixed(2)}%` : q.provenance || "—",
          up: (q.changePct ?? 0) >= 0,
        }))
      : [
          { sym: snapMarket === "CRYPTO" ? "BTC/USDT" : snapMarket === "FOREX" ? "USD/INR" : "SPY (US)", price: "Open Markets", chg: "Live Feed", up: true },
        ];

  return `
    <div class="bra-shell">
      <!-- LEFT RAIL: START HERE + QUICK TERMS -->
      <aside class="bra-rail-left">
        <div class="bra-panel">
          <h3 class="bra-start-title">🚀 Start Here</h3>
          <p class="bra-start-sub">New to trading? Follow these 5 simple steps. Zero experience needed.</p>
          <div class="bra-step-list">
            <button class="bra-step-card" type="button" data-bra-nav="india">
              <div class="bra-step-head"><span>Step 1: Choose Market</span><span class="bra-step-check">✓</span></div>
              <div class="bra-step-desc">Pick India (NSE), US, Crypto, or Forex stocks to explore.</div>
            </button>
            <button class="bra-step-card" type="button" id="bra-step-start-mtg">
              <div class="bra-step-head"><span>Step 2: View AI Summary</span><span class="bra-step-check">${isActive ? "✓" : "2"}</span></div>
              <div class="bra-step-desc">Start the Boardroom Meeting to see what all 8 AI bots find in plain English.</div>
            </button>
            <button class="bra-step-card" type="button" data-bra-nav="paper">
              <div class="bra-step-head"><span>Step 3: Practice in Paper Trading</span><span class="bra-step-check">3</span></div>
              <div class="bra-step-desc">Try a small virtual trade without risking a single rupee.</div>
              <div class="bra-step-tip"><strong>Paper Trading</strong> = practice mode with virtual funds only.</div>
            </button>
            <button class="bra-step-card" type="button" data-bra-nav="risk">
              <div class="bra-step-head"><span>Step 4: Review Risk</span><span class="bra-step-check">4</span></div>
              <div class="bra-step-desc">Check the Risk Gauge and Stop-Loss before any trade.</div>
              <div class="bra-step-tip"><strong>Risk</strong> = how much you could lose if price moves against you.</div>
            </button>
            <button class="bra-step-card" type="button" data-bra-nav="learn">
              <div class="bra-step-head"><span>Step 5: Learn the Basics</span><span class="bra-step-check">5</span></div>
              <div class="bra-step-desc">Read visual 2-minute lessons on Stocks, Profit, Loss &amp; Stop-Loss.</div>
            </button>
          </div>
        </div>

        <div class="bra-panel">
          <div style="font-size:0.84rem;font-weight:700;color:#67e8f9">ℹ Quick Terms (Plain English)</div>
          <div class="bra-terms-list">
            <div><strong>P&amp;L:</strong> Profit or Loss — how much you gained or lost.</div>
            <div><strong>Paper Trading:</strong> Practice trading with virtual money (zero real risk).</div>
            <div><strong>Stop-Loss:</strong> An automatic safety exit that limits your maximum loss.</div>
            <div><strong>Live Trading:</strong> Real money trading — strictly LOCKED until Admin completes 11 checks.</div>
          </div>
        </div>
      </aside>

      <!-- CENTER: FUTURISTIC 8-AI BOARDROOM CHAMBER + DISCUSSION SUMMARY -->
      <div class="bra-main">
        <section class="bra-chamber" aria-label="AI Boardroom Meeting Chamber">
          <div class="bra-chamber-head">
            <div class="bra-chamber-title-wrap">
              <h2 class="bra-chamber-title">👥 Boardroom Meeting</h2>
              <span class="bra-live-badge ${isActive ? "" : "standby"}">
                <span class="bra-live-dot"></span>
                ${isActive ? "LIVE MEETING" : "STANDBY"}
              </span>
              <span class="bra-live-badge" style="border-color:rgba(34,211,238,0.45);background:rgba(6,182,212,0.14);color:#67e8f9">
                ${joinedCount} / 8 AI Agents ${isActive ? "Joined" : "Ready"}
              </span>
            </div>
            <div class="bra-chamber-meta">
              <span class="bra-timer-pill" id="bra-meeting-timer" data-started-at="${mtg?.startedAt || ""}" data-ended-at="${mtg?.endedAt || ""}">
                ⏱ ${isActive ? fmtDuration(mtg.startedAt, null) : mtg ? fmtDuration(mtg.startedAt, mtg.endedAt) : "00:00"}
              </span>
              <span class="bra-timer-pill" id="bra-sse-status">
                ${isActive ? "SSE CONNECTED" : "READY"}
              </span>
            </div>
          </div>

          <!-- HOLOGRAPHIC BOARDROOM ARENA WITH ALL 8 SEATED HUMANOID AI BOTS -->
          <div class="bra-arena">
            <div class="bra-arena-grid-bg"></div>

            <!-- Top Row: E1, E2, E3, E4 -->
            <div class="bra-bots-arc-top">
              ${topBots.map((m) => renderBotSeatCard(m, participantStates[m.id], snapById[m.id], isActive)).join("")}
            </div>

            <!-- Middle Row: Left Bots (E5, E8) | Holographic Table & Globe | Right Bots (E6, E7) -->
            <div class="bra-bots-mid-row">
              <div class="bra-bots-side-col">
                ${leftBots.map((m) => renderBotSeatCard(m, participantStates[m.id], snapById[m.id], isActive)).join("")}
              </div>

              <div class="bra-holo-table">
                <div class="bra-holo-ring"></div>
                <img src="${LOGO_URL}" alt="OMNIVERSE TRADING Logo" class="bra-holo-logo" />
                <div class="bra-holo-brand">OMNIVERSE TRADING</div>
                <div class="bra-holo-sub">AI BOARDROOM · ${isActive ? esc(mtg.id) : "8-ENGINE COUNCIL"}</div>
                <div class="bra-holo-status">
                  ${
                    isActive
                      ? failedCount > 0
                        ? `${joinedCount}/8 agents joined via real backend handshake · ${failedCount} failed (click Retry Join).`
                        : `All ${joinedCount}/8 AI agents joined & verified via real backend services. Listening for your questions.`
                      : "Press Start Meeting below to send real backend join requests to all 8 AI engines."
                  }
                </div>
              </div>

              <div class="bra-bots-side-col">
                ${rightBots.map((m) => renderBotSeatCard(m, participantStates[m.id], snapById[m.id], isActive)).join("")}
              </div>
            </div>
          </div>

          <!-- FULL MEETING CONTROLS BAR -->
          <div class="bra-controls-bar">
            <button class="bra-btn bra-btn-primary" type="button" id="bra-start-btn">
              ▶ ${isActive ? "Start New Meeting" : "Start Meeting"}
            </button>
            <button class="bra-btn bra-btn-danger" type="button" id="bra-end-btn" ${!isActive ? "disabled" : ""}>
              ■ End Meeting
            </button>
            <button class="bra-btn" type="button" id="bra-invite-all-btn" ${!isActive ? "disabled" : ""}>
              ＋ Invite All Agents
            </button>
            <button class="bra-btn bra-btn-warn" type="button" id="bra-retry-failed-btn" ${!isActive || failedCount === 0 ? "disabled" : ""}>
              ↻ Retry Failed (${failedCount})
            </button>
            <button class="bra-btn" type="button" id="bra-audio-toggle-btn">
              ${state.boardroomAudioMuted ? "🔇 Audio Muted" : "🔊 Audio Briefing ON"}
            </button>
            <button class="bra-btn" type="button" data-bra-tab="discussion">💬 View Discussion</button>
            <button class="bra-btn" type="button" data-bra-tab="analysis">🔬 Agent Analysis</button>
            ${
              mtg
                ? `<a class="bra-btn" href="/api/omniverse/boardroom/meetings/${encodeURIComponent(mtg.id)}/export?format=markdown" target="_blank" rel="noopener">⬇ Export Report (.MD)</a>
                   <a class="bra-btn" href="/api/omniverse/boardroom/meetings/${encodeURIComponent(mtg.id)}/export?format=json" target="_blank" rel="noopener">{ } JSON</a>`
                : ""
            }
          </div>
        </section>

        <!-- BEGINNER-FRIENDLY BOARDROOM DISCUSSION SUMMARY -->
        <section class="bra-panel">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
            <div style="display:flex;align-items:center;gap:8px">
              <strong style="color:#ecfdf5;font-size:0.95rem">◉ Boardroom Discussion</strong>
              <span class="bra-live-badge ${isActive ? "" : "standby"}">${isActive ? "ACTIVE" : mtg ? "COMPLETED" : "READY"}</span>
            </div>
            <span style="font-size:0.74rem;color:#94a3b8">Plain-English summary derived strictly from real E1–E8 backend outputs</span>
          </div>

          <div class="bra-summary-grid-4">
            <div class="bra-summary-card">
              <div class="bra-summary-k">📈 Market Trend</div>
              <div class="bra-summary-v ${summary.marketTrend === "Negative" ? "red" : summary.marketTrend === "Uncertain" ? "cyan" : ""}">
                ${esc(summary.marketTrend)}
              </div>
              <div class="bra-summary-p">${esc(summary.marketTrendDetail)}</div>
            </div>
            <div class="bra-summary-card">
              <div class="bra-summary-k">🛡 Risk Check</div>
              <div class="bra-summary-v ${summary.riskLevel === "High Risk" ? "red" : summary.riskLevel === "Moderate Risk" ? "amber" : ""}">
                ${esc(summary.riskLevel)}
              </div>
              <div class="bra-summary-p">${esc(summary.riskDetail)}</div>
            </div>
            <div class="bra-summary-card">
              <div class="bra-summary-k">🎯 Action Suggestion</div>
              <div class="bra-summary-v">${esc(summary.practiceActionTag)}</div>
              <div class="bra-summary-p">${esc(summary.practiceSuggestion)}</div>
            </div>
            <div class="bra-summary-card">
              <div class="bra-summary-k">💡 Why This Matters</div>
              <div class="bra-summary-v cyan" style="font-size:0.84rem">Learn Before Risking Money</div>
              <div class="bra-summary-p">${esc(summary.whyItMatters)}</div>
            </div>
          </div>

          <!-- 4-Card Bottom Row matching Reference Image -->
          <div class="bra-summary-grid-4" style="margin-top:10px">
            <div class="bra-summary-card">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
                <span class="bra-summary-k" style="margin:0">📊 Today's Market Snapshot</span>
              </div>
              <div style="display:flex;gap:4px;margin-bottom:8px;flex-wrap:wrap">
                ${["INR", "US", "CRYPTO", "FOREX"]
                  .map(
                    (mk) =>
                      `<button type="button" data-bra-snap="${mk}" style="padding:2px 6px;font-size:0.65rem;border-radius:5px;border:1px solid ${
                        snapMarket === mk ? "#34d399" : "rgba(148,163,184,0.25)"
                      };background:${snapMarket === mk ? "rgba(16,185,129,0.22)" : "transparent"};color:${
                        snapMarket === mk ? "#ecfdf5" : "#94a3b8"
                      };cursor:pointer">${mk}</button>`,
                  )
                  .join("")}
              </div>
              ${snapshotRows
                .map(
                  (r) => `
                  <div style="display:flex;justify-content:space-between;font-size:0.73rem;padding:3px 0;border-bottom:1px solid rgba(148,163,184,0.1)">
                    <strong style="color:#e2e8f0">${esc(r.sym)}</strong>
                    <span style="font-family:'JetBrains Mono',monospace;color:${r.up ? "#34d399" : "#f87171"}">${esc(r.price)} <small>${esc(r.chg)}</small></span>
                  </div>`,
                )
                .join("")}
            </div>

            <div class="bra-summary-card">
              <div class="bra-summary-k">🧠 What the AI Thinks</div>
              <div style="display:flex;flex-direction:column;gap:4px;font-size:0.71rem;color:#cbd5e1">
                ${
                  summary.agentBullets && summary.agentBullets.length > 0
                    ? summary.agentBullets
                        .slice(0, 4)
                        .map(
                          (ab) =>
                            `<div><strong style="color:#6ee7b7">${esc(ab.code)}:</strong> ${esc(ab.plainEnglish)}</div>`,
                        )
                        .join("")
                    : `<div>● Overall mood: <strong>${esc(summary.marketTrend)}</strong></div>
                       <div>● Safety posture: <strong>${esc(summary.riskLevel)}</strong></div>
                       <div>● Start Meeting to load live E1–E8 analysis.</div>`
                }
              </div>
            </div>

            <div class="bra-summary-card" style="display:flex;flex-direction:column;justify-content:space-between">
              <div>
                <div class="bra-summary-k">🎯 Recommended Practice Action</div>
                <div class="bra-summary-v" style="font-size:0.9rem">${esc(summary.practiceActionTag)}</div>
                <div class="bra-summary-p">${esc(summary.practiceSuggestion)}</div>
              </div>
              <button class="bra-btn bra-btn-primary" type="button" data-bra-nav="paper" style="margin-top:8px;justify-content:center">
                ▶ Open in Paper Trading
              </button>
            </div>

            <div class="bra-summary-card">
              <div class="bra-summary-k">🛡 Risk Level</div>
              ${renderRiskGaugeSvg(summary.riskScoreOutOf10, summary.riskLevel)}
            </div>
          </div>

          <div style="margin-top:8px;font-size:0.69rem;color:#94a3b8;border-top:1px solid rgba(148,163,184,0.12);padding-top:6px">
            ${esc(summary.disclaimer)}
          </div>
        </section>

        <!-- DETAILED BOARDROOM TABS (DISCUSSION Q&A | AGENT ANALYSIS | HISTORY | TASKS | SCHEDULES) -->
        <section class="bra-panel" id="bra-detail-section">
          <div class="bra-tab-bar">
            <button class="bra-tab-btn ${tab === "discussion" ? "active" : ""}" type="button" data-bra-tab="discussion">💬 Live Discussion &amp; Q&amp;A</button>
            <button class="bra-tab-btn ${tab === "analysis" ? "active" : ""}" type="button" data-bra-tab="analysis">🔬 8-Agent Analysis</button>
            <button class="bra-tab-btn ${tab === "history" ? "active" : ""}" type="button" data-bra-tab="history">🗂 Meeting History (${(b.meetings || []).length})</button>
            <button class="bra-tab-btn ${tab === "tasks" ? "active" : ""}" type="button" data-bra-tab="tasks">✅ Approvals &amp; Tasks (${(b.tasks || []).length})</button>
            <button class="bra-tab-btn ${tab === "schedules" ? "active" : ""}" type="button" data-bra-tab="schedules">🕒 Schedules (${(b.schedules || []).length})</button>
          </div>

          ${
            tab === "discussion"
              ? `
                <form id="bra-ask-form" style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap">
                  <input id="bra-ask-input" type="text" placeholder="Ask the 8 AI Boardroom agents anything (e.g., Is my paper portfolio safe today?)" style="flex:1;min-width:220px;padding:8px 11px;border-radius:8px;border:1px solid rgba(52,211,153,0.32);background:#041114;color:#ecfdf5;font-size:0.82rem" ${!isActive ? "disabled" : ""} />
                  <button class="bra-btn bra-btn-primary" type="submit" ${!isActive ? "disabled" : ""}>Ask Boardroom</button>
                </form>
                <div style="display:flex;flex-direction:column;gap:8px;max-height:360px;overflow-y:auto">
                  ${
                    mtg && mtg.discussion && mtg.discussion.length > 0
                      ? mtg.discussion
                          .slice(-30)
                          .reverse()
                          .map(
                            (msg) => `
                            <div style="padding:9px 11px;border-radius:8px;background:rgba(4,16,20,0.86);border:1px solid rgba(52,211,153,0.18)">
                              <div style="display:flex;justify-content:space-between;font-size:0.72rem;margin-bottom:4px">
                                <strong style="color:${msg.senderType === "ADMIN" ? "#67e8f9" : msg.senderType === "SYNTHESIS" ? "#fbbf24" : "#6ee7b7"}">${esc(msg.senderLabel)}</strong>
                                <span style="color:#64748b;font-family:'JetBrains Mono',monospace">${fmtTime(msg.timestamp)}</span>
                              </div>
                              <div style="font-size:0.78rem;color:#e2e8f0;line-height:1.45;white-space:pre-wrap">${esc(msg.content)}</div>
                            </div>`,
                          )
                          .join("")
                      : `<div style="font-size:0.8rem;color:#94a3b8;padding:12px">No discussion messages yet. Click <strong>Start Meeting</strong> above to convene all 8 AI engines.</div>`
                  }
                </div>
              `
              : tab === "analysis"
              ? `
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px">
                  ${BOARDROOM_BOT_META.map((m) => {
                    const rep = (mtg?.memberReports || []).find((r) => r.engineId === m.id);
                    const ps = participantStates[m.id];
                    const bullet = (summary.agentBullets || []).find((a) => a.engineId === m.id);
                    return `
                      <div class="bra-summary-card">
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
                          <strong style="color:${m.accent};font-size:0.82rem">${esc(m.code)} ${esc(m.name)}</strong>
                          <span class="bra-state-tag ${esc((ps?.state || rep?.status || "standby").toLowerCase())}">${esc(ps?.state || rep?.status || "STANDBY")}</span>
                        </div>
                        <div style="font-size:0.74rem;color:#d1fae5;margin-bottom:5px"><strong>Plain English:</strong> ${esc(bullet?.plainEnglish || "Start a meeting to generate this agent's plain-English summary.")}</div>
                        <div style="font-size:0.71rem;color:#94a3b8;line-height:1.4">${esc(rep?.summary || ps?.failureReason || "Awaiting backend execution.")}</div>
                        ${ps?.ackId ? `<div style="margin-top:5px;font-size:0.65rem;color:#67e8f9;font-family:'JetBrains Mono',monospace">ACK: ${esc(ps.ackId)} · Heartbeat: ${fmtTime(ps.lastHeartbeatAt)}</div>` : ""}
                      </div>
                    `;
                  }).join("")}
                </div>
              `
              : tab === "history"
              ? `
                <div style="display:flex;flex-direction:column;gap:8px;max-height:320px;overflow-y:auto">
                  ${
                    (b.meetings || []).length > 0
                      ? b.meetings
                          .map(
                            (m) => `
                            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 11px;border-radius:8px;border:1px solid ${
                              mtg?.id === m.id ? "#34d399" : "rgba(148,163,184,0.2)"
                            };background:rgba(4,16,20,0.8)">
                              <div>
                                <div style="font-size:0.8rem;font-weight:700;color:#ecfdf5">${esc(m.title)} <span style="color:#67e8f9;font-family:'JetBrains Mono',monospace">${esc(m.id)}</span></div>
                                <div style="font-size:0.71rem;color:#94a3b8">${esc(m.status)} · ${m.joinedCount ?? (m.memberReports?.length || 0)}/8 joined · Started ${fmtTime(m.startedAt)}</div>
                              </div>
                              <button class="bra-btn" type="button" data-bra-select-meeting="${esc(m.id)}">Open</button>
                            </div>`,
                          )
                          .join("")
                      : `<div style="font-size:0.8rem;color:#94a3b8">No meetings recorded yet.</div>`
                  }
                </div>
              `
              : tab === "tasks"
              ? `
                <div style="display:flex;flex-direction:column;gap:8px">
                  ${
                    (b.tasks || []).length > 0
                      ? b.tasks
                          .slice(0, 12)
                          .map(
                            (t) => `
                            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 11px;border-radius:8px;border:1px solid rgba(52,211,153,0.22);background:rgba(4,16,20,0.8)">
                              <div>
                                <div style="font-size:0.8rem;font-weight:700;color:#ecfdf5">[${esc(t.priority)}] ${esc(t.title)}</div>
                                <div style="font-size:0.71rem;color:#94a3b8">Approval: ${esc(t.approvalState)} · Status: ${esc(t.status)} (Advisory only — never auto-executed)</div>
                              </div>
                              <div style="display:flex;gap:6px">
                                <button class="bra-btn" type="button" data-bra-task-approve="${esc(t.id)}">Approve</button>
                                <button class="bra-btn bra-btn-danger" type="button" data-bra-task-reject="${esc(t.id)}">Reject</button>
                              </div>
                            </div>`,
                          )
                          .join("")
                      : `<div style="font-size:0.8rem;color:#94a3b8">No tasks proposed yet. Recommendations from meetings can be tracked here with explicit admin approval.</div>`
                  }
                </div>
              `
              : `
                <div style="display:flex;flex-direction:column;gap:8px">
                  ${
                    (b.schedules || []).length > 0
                      ? b.schedules
                          .map(
                            (s) => `
                            <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-radius:8px;border:1px solid rgba(52,211,153,0.2)">
                              <div>
                                <strong style="color:#ecfdf5;font-size:0.8rem">${esc(s.name)}</strong>
                                <div style="font-size:0.71rem;color:#94a3b8">${esc(s.cronHint)} · ${esc(s.lastStatus)}</div>
                              </div>
                              <span class="bra-state-tag ${s.enabled ? "joined" : "standby"}">${s.enabled ? "ENABLED" : "PAUSED"}</span>
                            </div>`,
                          )
                          .join("")
                      : `<div style="font-size:0.8rem;color:#94a3b8">No recurring Boardroom schedules configured yet.</div>`
                  }
                </div>
              `
          }
        </section>
      </div>

      <!-- RIGHT RAIL: PAPER STATUS + ENGINE HEALTH + LIVE ACTIVITY + ADMIN CONTROLS -->
      <aside class="bra-rail-right">
        <div class="bra-panel">
          <div style="font-size:0.76rem;color:#94a3b8;font-weight:700;margin-bottom:6px">🎮 Paper Trading Status</div>
          <div style="display:flex;align-items:center;gap:8px;font-size:0.96rem;font-weight:800;color:${isLiveUnlocked ? "#fbbf24" : "#34d399"}">
            <span>${isLiveUnlocked ? "⚠" : "✔"}</span>
            <span>${isLiveUnlocked ? "Live Trading Authorised" : "Paper Trading Active"}</span>
          </div>
          <div style="font-size:0.73rem;color:#cbd5e1;margin-top:4px;line-height:1.4">
            ${
              isLiveUnlocked
                ? "Real-money permissions authorised by Admin. OMNI GUARD remains permanently active."
                : "You are in practice mode. No real money is used."
            }
          </div>
        </div>

        <div class="bra-panel">
          <div style="font-size:0.76rem;color:#94a3b8;font-weight:700;margin-bottom:6px">⚡ Engine Health (AI Network)</div>
          <div style="display:flex;align-items:baseline;justify-content:space-between">
            <strong style="font-size:1.05rem;color:${failedCount > 0 ? "#fbbf24" : "#34d399"}">${joinedCount} / 8 Bots ${isActive ? "Joined" : "Online"}</strong>
            <span style="font-family:'JetBrains Mono',monospace;font-size:0.7rem;color:#67e8f9">${Math.round((joinedCount / 8) * 100)}%</span>
          </div>
          <div style="height:6px;border-radius:999px;background:rgba(148,163,184,0.18);overflow:hidden;margin:7px 0">
            <div style="height:100%;width:${Math.round((joinedCount / 8) * 100)}%;background:linear-gradient(90deg,#10b981,#22d3ee)"></div>
          </div>
          <div style="font-size:0.72rem;color:#94a3b8">
            ${
              failedCount > 0
                ? `${failedCount} agent(s) offline or failed — click Retry Failed to reconnect.`
                : "All 8 AI intelligence agents are healthy and communicating."
            }
          </div>
        </div>

        <div class="bra-panel">
          <div style="display:flex;align-items:center;justify-content:space-between">
            <span style="font-size:0.8rem;font-weight:700;color:#ecfdf5">((•)) Live Activity (Boardroom)</span>
            <span style="font-family:'JetBrains Mono',monospace;font-size:0.66rem;color:#34d399">${activityLog.length} events</span>
          </div>
          <div class="bra-activity-list" id="bra-live-activity-list">
            ${
              activityLog.length > 0
                ? activityLog
                    .slice(0, 18)
                    .map(
                      (ev) => `
                      <div class="bra-activity-item ${ev.type === "AGENT_FAILED" || ev.type === "AGENT_DISCONNECTED" ? "failed" : ""}">
                        <span>${esc(ev.message)}</span>
                        <span class="bra-activity-time">${fmtTime(ev.timestamp)}</span>
                      </div>`,
                    )
                    .join("")
                : `<div style="font-size:0.74rem;color:#94a3b8;padding:8px 0">Start a Boardroom Meeting to watch real-time agent handshakes, acknowledgements, and heartbeats stream here.</div>`
            }
          </div>
        </div>

        <div class="bra-panel bra-panel-danger">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
            <strong style="color:#fecaca;font-size:0.86rem">🔒 Admin Controls</strong>
            <span style="font-size:0.64rem;padding:2px 6px;border-radius:5px;background:rgba(239,68,68,0.22);border:1px solid rgba(248,113,113,0.45);color:#fecaca">Admin Only</span>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
            <span style="font-weight:700;font-size:0.84rem;color:#fef2f2">Live Trading Unlock</span>
            <span style="font-family:'JetBrains Mono',monospace;font-size:0.66rem;padding:2px 7px;border-radius:5px;background:${
              isLiveUnlocked ? "rgba(16,185,129,0.25)" : "rgba(220,38,38,0.3)"
            };color:${isLiveUnlocked ? "#6ee7b7" : "#fecaca"}">${isLiveUnlocked ? "AUTHORISED" : "LOCKED"}</span>
          </div>
          <div style="font-size:0.71rem;color:#fca5a5;line-height:1.4;margin-bottom:8px">
            Live Trading uses real money and carries high risk of financial loss. Requires all 11 Admin checks.
          </div>
          <div style="display:flex;flex-direction:column;gap:5px;margin-bottom:10px;font-size:0.72rem">
            ${checks
              .filter((c) =>
                ["ADMIN_SESSION", "RISK_CONFIG_COMPLETE", "BROKER_API_CONNECTED", "REGULATORY_RESTRICTIONS_VERIFIED"].includes(c.id),
              )
              .map(
                (c) => `
                <div style="display:flex;align-items:center;justify-content:space-between;color:${c.passed ? "#a7f3d0" : "#fecaca"}">
                  <span>${c.passed ? "☑" : "☐"} ${esc(c.label.replace(/^\d+\.\s*/, ""))}</span>
                  <span style="font-family:'JetBrains Mono',monospace;font-size:0.64rem">${c.passed ? "PASS" : "LOCKED"}</span>
                </div>`,
              )
              .join("")}
          </div>
          <button class="bra-btn bra-btn-danger" type="button" data-bra-nav="admin_control" style="width:100%;justify-content:center">
            🔐 Open Live Trading Access (${checklist.passedCount ?? 0}/${checklist.totalCount ?? 11})
          </button>
        </div>
      </aside>
    </div>
  `;
}

function speakBriefingIfUnmuted(state, meeting) {
  if (state.boardroomAudioMuted || typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const sum = meeting?.beginnerSummary;
    const text = sum
      ? `Omniverse Boardroom update. ${meeting.joinedCount ?? 0} of 8 AI agents joined. Market trend is ${sum.marketTrend}. Risk level is ${sum.riskLevel}. ${sum.practiceSuggestion}`
      : meeting?.briefingSummary || "";
    if (!text) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.02;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speech synthesis browser restrictions
  }
}

function ensureBoardroomStream(state, render) {
  const mtg = state.boardroom?.selectedMeeting;
  if (!mtg || mtg.status !== "ACTIVE" || !state.adminAuthenticated) {
    disconnectBoardroomStream();
    return;
  }

  // Keep live timer ticking every second
  if (!activeTimerInterval) {
    activeTimerInterval = setInterval(() => {
      const el = document.getElementById("bra-meeting-timer");
      if (!el || state.view !== "boardroom") {
        clearInterval(activeTimerInterval);
        activeTimerInterval = null;
        return;
      }
      const started = Number(el.dataset.startedAt || 0);
      const ended = Number(el.dataset.endedAt || 0);
      if (started) el.textContent = `⏱ ${fmtDuration(started, ended || null)}`;
    }, 1000);
  }

  if (activeEventSource && activeStreamMeetingId === mtg.id) return;
  disconnectBoardroomStream();

  try {
    const es = new EventSource(`/api/omniverse/boardroom/meetings/${encodeURIComponent(mtg.id)}/stream`, {
      withCredentials: true,
    });
    activeEventSource = es;
    activeStreamMeetingId = mtg.id;

    es.addEventListener("snapshot", (ev) => {
      try {
        const updated = JSON.parse(ev.data);
        if (state.boardroom && state.boardroom.selectedMeeting?.id === updated.id) {
          state.boardroom.selectedMeeting = updated;
          if (state.view === "boardroom") render();
        }
      } catch {
        // ignore parse errors
      }
    });

    es.addEventListener("agent_state", (ev) => {
      try {
        const payload = JSON.parse(ev.data);
        const cur = state.boardroom?.selectedMeeting;
        if (cur && cur.id === payload.meetingId && payload.participant) {
          cur.participantStates = cur.participantStates || {};
          cur.participantStates[payload.participant.engineId] = payload.participant;
          cur.joinedCount = payload.joinedCount;
          cur.failedCount = payload.failedCount;
          if (state.view === "boardroom") render();
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener("heartbeat", (ev) => {
      try {
        const payload = JSON.parse(ev.data);
        const cur = state.boardroom?.selectedMeeting;
        if (cur && cur.id === payload.meetingId) {
          cur.participantStates = payload.participantStates || cur.participantStates;
          cur.joinedCount = payload.joinedCount;
          cur.failedCount = payload.failedCount;
          cur.lastHeartbeatAt = payload.timestamp;
          if (state.view === "boardroom") render();
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener("meeting_ended", () => {
      const cur = state.boardroom?.selectedMeeting;
      if (cur) cur.status = "ENDED";
      disconnectBoardroomStream();
      if (state.view === "boardroom") render();
    });

    es.onerror = () => {
      const badge = document.getElementById("bra-sse-status");
      if (badge) badge.textContent = "SSE RECONNECTING";
    };
  } catch {
    // EventSource unavailable
  }
}

export function bindBoardroomEvents(state, api, toast, render, reload, navigate) {
  ensureBoardroomStream(state, render);

  const startMeetingAction = async () => {
    const btn = document.getElementById("bra-start-btn");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "⏳ Connecting all 8 AI agents...";
    }
    const res = await api("/api/omniverse/boardroom/meetings/start", {
      method: "POST",
      body: JSON.stringify({
        title: "AI Boardroom Market, Risk & Readiness Meeting",
      }),
    });
    if (!res.ok) {
      toast(res.error || "Failed to start Boardroom meeting.", "error");
      if (btn) {
        btn.disabled = false;
        btn.textContent = "▶ Start Meeting";
      }
      return;
    }
    state.boardroom = state.boardroom || {};
    state.boardroom.selectedMeeting = res.data.meeting;
    toast(
      `Meeting ${res.data.meeting.id} started: ${res.data.meeting.joinedCount ?? 0}/8 AI agents joined via backend handshake.`,
      (res.data.meeting.failedCount ?? 0) > 0 ? "warning" : "success",
    );
    speakBriefingIfUnmuted(state, res.data.meeting);
    await reload();
  };

  document.getElementById("bra-start-btn")?.addEventListener("click", startMeetingAction);
  document.getElementById("bra-step-start-mtg")?.addEventListener("click", startMeetingAction);

  document.getElementById("bra-end-btn")?.addEventListener("click", async () => {
    const mtg = state.boardroom?.selectedMeeting;
    if (!mtg) return;
    const res = await api(`/api/omniverse/boardroom/meetings/${encodeURIComponent(mtg.id)}/end`, {
      method: "POST",
      body: JSON.stringify({ closingNote: "Ended by Administrator from AI Boardroom." }),
    });
    if (!res.ok) {
      toast(res.error || "Could not end meeting.", "error");
      return;
    }
    disconnectBoardroomStream();
    toast(`Meeting ${mtg.id} ended and minutes saved.`, "info");
    await reload();
  });

  document.getElementById("bra-invite-all-btn")?.addEventListener("click", async () => {
    const mtg = state.boardroom?.selectedMeeting;
    if (!mtg) return;
    const res = await api(`/api/omniverse/boardroom/meetings/${encodeURIComponent(mtg.id)}/invite-all`, {
      method: "POST",
      body: JSON.stringify({}),
    });
    if (!res.ok) {
      toast(res.error || "Failed to invite agents.", "error");
      return;
    }
    state.boardroom.selectedMeeting = res.data.meeting;
    toast(`Invited/refreshed all 8 AI agents (${res.data.meeting.joinedCount ?? 0}/8 joined).`, "success");
    render();
  });

  document.getElementById("bra-retry-failed-btn")?.addEventListener("click", async () => {
    const mtg = state.boardroom?.selectedMeeting;
    if (!mtg) return;
    const res = await api(`/api/omniverse/boardroom/meetings/${encodeURIComponent(mtg.id)}/retry-failed`, {
      method: "POST",
      body: JSON.stringify({}),
    });
    if (!res.ok) {
      toast(res.error || "Retry failed.", "error");
      return;
    }
    state.boardroom.selectedMeeting = res.data.meeting;
    toast(`Retried failed agents (${res.data.meeting.joinedCount ?? 0}/8 joined).`, "info");
    render();
  });

  document.querySelectorAll("[data-bra-retry-engine]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const mtg = state.boardroom?.selectedMeeting;
      const engineId = btn.getAttribute("data-bra-retry-engine");
      if (!mtg || !engineId) return;
      btn.disabled = true;
      btn.textContent = "Retrying...";
      const res = await api(`/api/omniverse/boardroom/meetings/${encodeURIComponent(mtg.id)}/retry-failed`, {
        method: "POST",
        body: JSON.stringify({ engineId }),
      });
      if (!res.ok) {
        toast(res.error || `Retry failed for ${engineId}.`, "error");
        render();
        return;
      }
      state.boardroom.selectedMeeting = res.data.meeting;
      const p = res.data.meeting.participantStates?.[engineId];
      toast(
        p?.state === "COMPLETED" || p?.state === "JOINED"
          ? `${engineId} rejoined the Boardroom cleanly.`
          : `${engineId} still unavailable: ${p?.failureReason || "Engine offline."}`,
        p?.state === "COMPLETED" || p?.state === "JOINED" ? "success" : "warning",
      );
      render();
    });
  });

  document.getElementById("bra-audio-toggle-btn")?.addEventListener("click", () => {
    state.boardroomAudioMuted = !state.boardroomAudioMuted;
    if (state.boardroomAudioMuted && typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    } else if (state.boardroom?.selectedMeeting) {
      speakBriefingIfUnmuted(state, state.boardroom.selectedMeeting);
    }
    render();
  });

  document.querySelectorAll("[data-bra-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.boardroomTab = btn.getAttribute("data-bra-tab") || "discussion";
      render();
      document.getElementById("bra-detail-section")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  });

  document.querySelectorAll("[data-bra-snap]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.boardroomSnapMarket = btn.getAttribute("data-bra-snap") || "INR";
      render();
    });
  });

  document.querySelectorAll("[data-bra-nav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-bra-nav");
      if (target && typeof navigate === "function") navigate(target);
    });
  });

  document.querySelectorAll("[data-bra-select-meeting]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-bra-select-meeting");
      const found = (state.boardroom?.meetings || []).find((m) => m.id === id);
      if (found) {
        state.boardroom.selectedMeeting = found;
        state.boardroomTab = "discussion";
        render();
      }
    });
  });

  document.getElementById("bra-ask-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const mtg = state.boardroom?.selectedMeeting;
    const input = document.getElementById("bra-ask-input");
    const question = input?.value?.trim();
    if (!mtg || !question) return;
    input.disabled = true;
    const res = await api(`/api/omniverse/boardroom/meetings/${encodeURIComponent(mtg.id)}/ask`, {
      method: "POST",
      body: JSON.stringify({ question }),
    });
    if (!res.ok) {
      toast(res.error || "Could not send question.", "error");
      input.disabled = false;
      return;
    }
    state.boardroom.selectedMeeting = res.data.meeting;
    toast("Boardroom agents responded with live backend analysis.", "success");
    render();
  });

  document.querySelectorAll("[data-bra-task-approve]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-bra-task-approve");
      const res = await api(`/api/omniverse/boardroom/tasks/${encodeURIComponent(id)}/approve`, {
        method: "POST",
        body: JSON.stringify({ note: "Approved in AI Boardroom." }),
      });
      if (res.ok) {
        toast("Task approved (tracked only — no auto-execution).", "success");
        await reload();
      }
    });
  });

  document.querySelectorAll("[data-bra-task-reject]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-bra-task-reject");
      const res = await api(`/api/omniverse/boardroom/tasks/${encodeURIComponent(id)}/reject`, {
        method: "POST",
        body: JSON.stringify({ note: "Rejected in AI Boardroom." }),
      });
      if (res.ok) {
        toast("Task rejected.", "info");
        await reload();
      }
    });
  });
}
