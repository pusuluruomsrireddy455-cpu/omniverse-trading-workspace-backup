/**
 * OMNIVERSE TRADING — Dedicated Broker API Vault & Boardroom Live (WebRTC) UI
 *
 * Security invariants:
 * - Vault forms NEVER store API keys, secrets, or tokens in localStorage/sessionStorage.
 * - Secret fields are masked password inputs and cleared after save.
 * - Never fakes CONNECTED status (server validates & keeps NOT_CONNECTED until real OAuth completes).
 * - Boardroom Live uses genuine navigator.mediaDevices + RTCPeerConnection + backend SDP/ICE signalling.
 *   Honestly discloses SFU/TURN requirements for large multi-participant calls and records nothing by default.
 */

import {
  buildGuestInviteUrl,
  closeActiveBoardroomSession,
  launchBoardroomZoomSession,
} from "./boardroom-meeting.js";

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtTime(ts) {
  if (!ts || !Number.isFinite(Number(ts))) return "—";
  try {
    return (
      new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }).format(new Date(Number(ts))) + " IST"
    );
  } catch {
    return new Date(Number(ts)).toISOString().slice(11, 19) + " UTC";
  }
}

// ---------------------------------------------------------------------------
// 1. DEDICATED BROKER API VAULT
// ---------------------------------------------------------------------------

export async function loadVaultData(state, api) {
  state.apiVault = await api("/api/omniverse/vault/brokers").catch(() => null);
}

export function renderBrokerVaultView(state) {
  const vault = state.apiVault;
  const brokers = vault?.brokers || [];
  const audit = vault?.audit || [];

  return `
    <div class="cc-wrap">
      <section class="panel cc-section">
        <div class="panel-head" style="flex-wrap:wrap;gap:8px;">
          <div>
            <div class="cc-kicker">ENCRYPTED SERVER-SIDE CREDENTIAL MANAGEMENT · OWNER ONLY</div>
            <h1 class="panel-title" style="font-size:18px;margin-top:2px;">BROKER API VAULT</h1>
          </div>
          <span class="badge cyan">${esc(vault?.storageBackend || "EPHEMERAL_MEMORY_ONLY")}</span>
        </div>
        <div class="notice-box warning" style="margin-bottom:12px;">
          <strong>Security Notice:</strong> ${esc(
            vault?.securityNote ||
              "Credentials are encrypted server-side with AES-256-GCM. Never stored in browser localStorage and never returned in plaintext.",
          )}
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:14px;">
          ${brokers
            .map(
              (b) => `
              <article class="panel" style="padding:14px;">
                <div class="panel-head" style="flex-wrap:wrap;gap:6px;">
                  <div>
                    <h2 class="panel-title" style="font-size:14px;">${esc(b.displayName)}</h2>
                    <span class="mono muted" style="font-size:10px;">${esc(b.brokerId)} · v${b.keyVersion} · ${esc(b.encryptionAlgorithm)}</span>
                  </div>
                  <span class="badge ${b.configured ? "amber" : "crimson"}">${esc(b.connectionStatus)}</span>
                </div>
                <div class="muted" style="font-size:11.5px;margin:6px 0 10px;">
                  Auth: <strong>${esc(b.authStatus)}</strong> ·
                  Key: <code>${esc(b.apiKeyMasked || "not set")}</code> ·
                  Secret: <code>${b.apiSecretConfigured ? "•••••••• (saved)" : "not set"}</code><br />
                  Permissions: <code>${esc((b.permissions || []).join(", "))}</code><br />
                  Token Expiry: ${esc(fmtTime(b.tokenExpiresAt))} · Last Test: <strong>${esc(b.lastTestResult)}</strong>
                </div>
                ${
                  b.lastTestMessage
                    ? `<div class="muted" style="font-size:11px;margin-bottom:8px;">${esc(b.lastTestMessage)}</div>`
                    : ""
                }
                <form class="stack-form vault-save-form" data-vault-broker="${esc(b.brokerId)}" autocomplete="off">
                  <label class="field">
                    <span>API Key / Client ID</span>
                    <input type="password" name="apiKey" autocomplete="off" placeholder="Enter API Key / Client ID (masked)" required />
                  </label>
                  <label class="field">
                    <span>API Secret</span>
                    <input type="password" name="apiSecret" autocomplete="off" placeholder="Enter API Secret (encrypted at rest)" required />
                  </label>
                  <label class="field">
                    <span>Redirect URI (OAuth callback)</span>
                    <input type="url" name="redirectUri" value="${esc(b.redirectUri || "https://your-domain.example/api/omniverse/brokers/callback")}" required />
                  </label>
                  <label class="field">
                    <span>Static Outbound IP (optional, required by Upstox algo rules)</span>
                    <input type="text" name="staticIp" value="${esc(b.staticIp || "")}" placeholder="e.g. Cloud NAT reserved IP" />
                  </label>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
                    <button class="btn btn-primary btn-sm" type="submit">Save Encrypted</button>
                    <button class="btn btn-outline btn-sm" type="button" data-vault-test="${esc(b.brokerId)}">Test Config</button>
                    <button class="btn btn-outline btn-sm" type="button" data-vault-disconnect="${esc(b.brokerId)}">Disconnect</button>
                    <button class="btn btn-danger btn-sm" type="button" data-vault-revoke="${esc(b.brokerId)}">Revoke &amp; Wipe</button>
                  </div>
                </form>
              </article>`,
            )
            .join("")}
        </div>
      </section>

      <section class="panel cc-section">
        <div class="panel-head"><h2 class="panel-title">Vault Security Audit Log</h2></div>
        ${
          audit.length === 0
            ? `<div class="muted" style="font-size:12px;">No vault changes recorded yet.</div>`
            : `<div class="table-wrap"><table class="data-table"><thead><tr><th>Time (IST)</th><th>Broker</th><th>Action</th><th>Detail</th></tr></thead><tbody>
                 ${audit.map((a) => `<tr><td class="mono" style="font-size:11px;">${esc(fmtTime(a.timestamp))}</td><td class="mono">${esc(a.brokerId)}</td><td><span class="badge cyan">${esc(a.action)}</span></td><td class="muted">${esc(a.detail)}</td></tr>`).join("")}
               </tbody></table></div>`
        }
      </section>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// 2. OMNIVERSE BOARDROOM LIVE — ZOOM-STYLE VIDEO CONFERENCING LOBBY
// ---------------------------------------------------------------------------

export async function loadBoardroomLiveData(state, api) {
  const [roomsRes, cfgRes] = await Promise.all([
    api("/api/omniverse/boardroom/live/rooms").catch(() => ({ rooms: [] })),
    api("/api/omniverse/boardroom/live/config").catch(() => null),
  ]);
  state.liveRooms = roomsRes?.rooms || [];
  state.liveConfig = cfgRes;
}

export function renderBoardroomLiveView(state) {
  const rooms = state.liveRooms || [];
  const cfg = state.liveConfig || {};
  const isSfu = cfg.mediaMode === "SFU_LIVEKIT";
  const lastInvite = state.lastScheduledInvite || null;

  return `
    <div class="cc-wrap">
      <section class="panel cc-section">
        <div class="panel-head" style="flex-wrap:wrap;gap:8px;">
          <div>
            <div class="cc-kicker">ZOOM-STYLE REAL CAMERA &amp; VOICE CONFERENCING · RECORDING DISABLED</div>
            <h1 class="panel-title" style="font-size:18px;margin-top:2px;">OMNIVERSE BOARDROOM LIVE</h1>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <span class="badge ${isSfu ? "emerald" : "amber"}">${isSfu ? "SFU · LIVEKIT ACTIVE" : "P2P WEBRTC MESH"}</span>
            <span class="badge ${cfg?.turn?.status === "CONFIGURED" ? "emerald" : "cyan"}">TURN: ${esc(cfg?.turn?.status || "NOT_CONFIGURED")}</span>
            <button class="btn btn-outline btn-sm" type="button" data-vl-nav="boardroom">Executive AI/Engine Chamber →</button>
          </div>
        </div>

        <div class="notice-box ${isSfu ? "" : "warning"}" style="margin-bottom:12px;">
          <strong>Media &amp; Privacy Architecture:</strong> ${esc(
            cfg.honestNote ||
              "Uses genuine navigator.mediaDevices + WebRTC / LiveKit SFU. Zero AI faces, zero avatars, and zero recording by default.",
          )}
          Invited participants join via a dedicated guest link (<code>/meet.html</code>) without receiving administrator terminal access.
        </div>

        ${
          lastInvite
            ? `<div class="notice-box" style="margin-bottom:12px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;">
                 <div style="min-width:0;flex:1;">
                   <strong>Meeting Ready (${esc(lastInvite.meetingId)}):</strong>
                   <code style="word-break:break-all;">${esc(lastInvite.url)}</code>
                 </div>
                 <div style="display:flex;gap:6px;">
                   <button class="btn btn-primary btn-sm" type="button" data-live-copy-url="${esc(lastInvite.url)}">Copy Invite Link</button>
                   <button class="btn btn-outline btn-sm" type="button" data-live-rejoin="${esc(lastInvite.meetingId)}">Open Zoom Room</button>
                 </div>
               </div>`
            : ""
        }

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;">
          <form id="live-create-form" class="panel stack-form" style="padding:14px;">
            <h2 class="panel-title">Start Instant Video Meeting</h2>
            <label class="field"><span>Meeting Title</span><input type="text" name="title" value="Executive Strategy Briefing" maxlength="90" required /></label>
            <label class="field"><span>Your Host Display Name</span><input type="text" name="hostName" value="Owner (Host)" maxlength="40" required /></label>
            <label class="field" style="flex-direction:row;align-items:center;gap:8px;">
              <input type="checkbox" name="waitingRoom" checked style="width:auto;" />
              <span>Enable Waiting Room (host admits guests)</span>
            </label>
            <label class="field" style="flex-direction:row;align-items:center;gap:8px;">
              <input type="checkbox" name="prejoin" style="width:auto;" />
              <span>Open Camera/Mic Preview before entering</span>
            </label>
            <button class="btn btn-primary btn-sm" type="submit">Launch Instant Zoom Meeting</button>
          </form>

          <form id="live-schedule-form" class="panel stack-form" style="padding:14px;">
            <h2 class="panel-title">Schedule Future Meeting</h2>
            <label class="field"><span>Meeting Title</span><input type="text" name="title" placeholder="Weekly Portfolio &amp; Risk Review" maxlength="90" required /></label>
            <label class="field"><span>Scheduled Date &amp; Time</span><input type="datetime-local" name="scheduledAt" required /></label>
            <label class="field"><span>Host Display Name</span><input type="text" name="hostName" value="Owner (Host)" maxlength="40" required /></label>
            <label class="field" style="flex-direction:row;align-items:center;gap:8px;">
              <input type="checkbox" name="waitingRoom" checked style="width:auto;" />
              <span>Enable Waiting Room</span>
            </label>
            <button class="btn btn-outline btn-sm" type="submit">Schedule &amp; Generate Invite Link</button>
          </form>

          <form id="live-join-form" class="panel stack-form" style="padding:14px;">
            <h2 class="panel-title">Join by Meeting ID</h2>
            <label class="field"><span>Meeting ID</span><input type="text" name="meetingId" placeholder="OMN-XXXX-XXXX" required /></label>
            <label class="field"><span>Your Display Name</span><input type="text" name="name" value="Owner (Host)" maxlength="40" required /></label>
            <label class="field"><span>Invite Token (optional for Admin Host)</span><input type="password" name="inviteToken" placeholder="Leave blank to join as Host" /></label>
            <button class="btn btn-outline btn-sm" type="submit">Open Pre-Join &amp; Enter</button>
          </form>
        </div>

        <section class="panel" style="margin-top:14px;padding:12px;">
          <h2 class="panel-title" style="margin-bottom:8px;">Active, Scheduled &amp; Historical Meetings (${rooms.length})</h2>
          ${
            rooms.length === 0
              ? `<div class="muted" style="font-size:12px;">No meetings created yet. Launch an instant meeting or schedule one above.</div>`
              : `<div class="table-wrap"><table class="data-table"><thead><tr><th>Meeting ID</th><th>Title</th><th>Schedule / Created (IST)</th><th>Status</th><th>In Room</th><th>Waiting</th><th>Actions</th></tr></thead><tbody>
                  ${rooms
                    .map((r) => {
                      const isSched = !r.ended && r.scheduledFor && r.scheduledFor > Date.now() + 30_000 && r.participantCount === 0;
                      const badgeTone = r.ended ? "crimson" : r.locked ? "amber" : isSched ? "cyan" : "emerald";
                      const badgeLbl = r.ended ? "ENDED" : r.locked ? "LOCKED" : isSched ? "SCHEDULED" : "ACTIVE";
                      return `<tr>
                        <td class="mono">${esc(r.meetingId)}</td>
                        <td>${esc(r.title)}</td>
                        <td class="mono" style="font-size:11px;">${esc(fmtTime(r.scheduledFor || r.createdAt))}</td>
                        <td><span class="badge ${badgeTone}">${badgeLbl}</span></td>
                        <td>${r.participantCount}</td>
                        <td>${(r.waiting || []).length}</td>
                        <td style="display:flex;gap:6px;flex-wrap:wrap;">
                          ${
                            r.ended
                              ? `<span class="muted" style="font-size:11px;">Ended ${esc(fmtTime(r.endedAt))}</span>`
                              : `<button class="btn btn-primary btn-sm" type="button" data-live-rejoin="${esc(r.meetingId)}">Enter</button>
                                 <button class="btn btn-outline btn-sm" type="button" data-live-invite="${esc(r.meetingId)}">Copy Invite</button>
                                 <button class="btn btn-danger btn-sm" type="button" data-live-end-room="${esc(r.meetingId)}">End</button>`
                          }
                        </td>
                      </tr>`;
                    })
                    .join("")}
                </tbody></table></div>`
          }
        </section>
      </section>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// EVENT BINDINGS
// ---------------------------------------------------------------------------

export function bindVaultAndLiveEvents({ state, api, navigate, toast, rerender, reload }) {
  document.querySelectorAll("[data-vl-nav]").forEach((btn) =>
    btn.addEventListener("click", () => {
      closeActiveBoardroomSession();
      navigate(btn.dataset.vlNav);
    }),
  );

  // Vault handlers (preserved)
  document.querySelectorAll(".vault-save-form").forEach((form) =>
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const brokerId = form.dataset.vaultBroker;
      const fd = new FormData(form);
      try {
        await api(`/api/omniverse/vault/brokers/${encodeURIComponent(brokerId)}`, {
          method: "PUT",
          body: JSON.stringify({
            apiKey: String(fd.get("apiKey") || ""),
            apiSecret: String(fd.get("apiSecret") || ""),
            redirectUri: String(fd.get("redirectUri") || ""),
            staticIp: String(fd.get("staticIp") || ""),
          }),
        });
        toast(`${brokerId} credentials encrypted & saved in server vault.`, "success");
        form.reset();
        await reload();
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );
  document.querySelectorAll("[data-vault-test]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      try {
        const res = await api(`/api/omniverse/vault/brokers/${encodeURIComponent(btn.dataset.vaultTest)}/test`, { method: "POST" });
        toast(res.message, res.ok ? "success" : "info");
        await reload();
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );
  document.querySelectorAll("[data-vault-disconnect]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      try {
        const res = await api(`/api/omniverse/vault/brokers/${encodeURIComponent(btn.dataset.vaultDisconnect)}/disconnect`, { method: "POST" });
        toast(res.message, "info");
        await reload();
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );
  document.querySelectorAll("[data-vault-revoke]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      if (!window.confirm("Permanently wipe these encrypted API credentials from the vault?")) return;
      try {
        const res = await api(`/api/omniverse/vault/brokers/${encodeURIComponent(btn.dataset.vaultRevoke)}`, { method: "DELETE" });
        toast(res.message, "info");
        await reload();
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );

  // Boardroom Live handlers
  const openZoom = (opts) =>
    launchBoardroomZoomSession({
      ...opts,
      onClosed: () => {
        void reload();
      },
    });

  document.getElementById("live-create-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      const res = await api("/api/omniverse/boardroom/live/rooms", {
        method: "POST",
        body: JSON.stringify({
          title: String(fd.get("title") || ""),
          hostName: String(fd.get("hostName") || "Owner (Host)"),
          waitingRoomEnabled: fd.get("waitingRoom") === "on",
        }),
      });
      state.lastScheduledInvite = {
        meetingId: res.room.meetingId,
        url: buildGuestInviteUrl(res.room.meetingId, res.inviteToken),
      };
      openZoom({
        meetingId: res.room.meetingId,
        inviteToken: res.inviteToken,
        sessionToken: res.sessionToken,
        participant: res.participant,
        room: res.room,
        iceServers: res.iceServers,
        prejoin: fd.get("prejoin") === "on",
      });
    } catch (err) {
      toast(err.message, "error");
    }
  });

  document.getElementById("live-schedule-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const rawDt = String(fd.get("scheduledAt") || "");
    const scheduledFor = rawDt ? new Date(rawDt).getTime() : null;
    if (!scheduledFor || !Number.isFinite(scheduledFor)) {
      toast("Select a valid date and time.", "error");
      return;
    }
    try {
      const res = await api("/api/omniverse/boardroom/live/rooms", {
        method: "POST",
        body: JSON.stringify({
          title: String(fd.get("title") || ""),
          hostName: String(fd.get("hostName") || "Owner (Host)"),
          scheduledFor,
          waitingRoomEnabled: fd.get("waitingRoom") === "on",
        }),
      });
      const url = buildGuestInviteUrl(res.room.meetingId, res.inviteToken);
      state.lastScheduledInvite = { meetingId: res.room.meetingId, url };
      toast(`Scheduled ${res.room.meetingId}. Invite link ready.`, "success");
      await reload();
    } catch (err) {
      toast(err.message, "error");
    }
  });

  document.getElementById("live-join-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const meetingId = String(fd.get("meetingId") || "").trim().toUpperCase();
    const name = String(fd.get("name") || "Owner (Host)").trim();
    const inviteToken = String(fd.get("inviteToken") || "").trim();
    try {
      const joined = await api(`/api/omniverse/boardroom/live/rooms/${encodeURIComponent(meetingId)}/join`, {
        method: "POST",
        body: JSON.stringify({ name, inviteToken: inviteToken || undefined }),
      });
      let hostInvite = inviteToken;
      if (!hostInvite) {
        const inv = await api(`/api/omniverse/boardroom/live/rooms/${encodeURIComponent(meetingId)}/invite`).catch(() => null);
        if (inv?.inviteToken) hostInvite = inv.inviteToken;
      }
      openZoom({
        meetingId: joined.room.meetingId,
        inviteToken: hostInvite,
        sessionToken: joined.sessionToken,
        participant: joined.participant,
        room: joined.room,
        iceServers: joined.iceServers,
        prejoin: true,
      });
    } catch (err) {
      toast(err.message, "error");
    }
  });

  document.querySelectorAll("[data-live-rejoin]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      const meetingId = btn.dataset.liveRejoin;
      try {
        const [joined, inv] = await Promise.all([
          api(`/api/omniverse/boardroom/live/rooms/${encodeURIComponent(meetingId)}/join`, {
            method: "POST",
            body: JSON.stringify({ name: "Owner (Host)" }),
          }),
          api(`/api/omniverse/boardroom/live/rooms/${encodeURIComponent(meetingId)}/invite`).catch(() => null),
        ]);
        openZoom({
          meetingId: joined.room.meetingId,
          inviteToken: inv?.inviteToken || "",
          sessionToken: joined.sessionToken,
          participant: joined.participant,
          room: joined.room,
          iceServers: joined.iceServers,
          prejoin: false,
        });
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );

  document.querySelectorAll("[data-live-invite]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      try {
        const inv = await api(`/api/omniverse/boardroom/live/rooms/${encodeURIComponent(btn.dataset.liveInvite)}/invite`);
        const url = buildGuestInviteUrl(inv.meetingId, inv.inviteToken);
        state.lastScheduledInvite = { meetingId: inv.meetingId, url };
        await navigator.clipboard?.writeText(url).catch(() => {});
        toast("Guest invitation link copied.", "success");
        rerender();
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );

  document.querySelectorAll("[data-live-copy-url]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      await navigator.clipboard?.writeText(btn.dataset.liveCopyUrl).catch(() => {});
      toast("Guest invitation link copied.", "success");
    }),
  );

  document.querySelectorAll("[data-live-end-room]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      if (!window.confirm("End this meeting for everyone?")) return;
      try {
        await api(`/api/omniverse/boardroom/live/rooms/${encodeURIComponent(btn.dataset.liveEndRoom)}/host`, {
          method: "POST",
          body: JSON.stringify({ action: "end" }),
        });
        toast("Meeting ended.", "info");
        await reload();
      } catch (err) {
        toast(err.message, "error");
      }
    }),
  );
}

