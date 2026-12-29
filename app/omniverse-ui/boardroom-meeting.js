/**
 * OMNIVERSE BOARDROOM LIVE — Complete Zoom-Style Video Conferencing Controller
 *
 * Strict integrity guarantees:
 * - REAL LIVE MEDIA ONLY: Only genuine MediaStreamTracks from navigator.mediaDevices.getUserMedia(),
 *   navigator.mediaDevices.getDisplayMedia(), RTCPeerConnection, or LiveKit SFU are rendered as video.
 * - ZERO AI faces, ZERO avatars, ZERO static profile photos substituting for video, ZERO fake feeds.
 * - When a camera is off or unavailable, a dark tile with plain monogram initials and an explicit
 *   status label ("Camera off" / exact hardware/permission reason) is shown.
 * - Persistent keyed DOM <video> tiles prevent flicker across state/chat updates.
 * - Never activates camera or microphone before an explicit user join/preview action.
 */

import {
  AudioLevelMonitor,
  LiveKitTransport,
  LocalMedia,
  MeshTransport,
  describeMediaError,
  listMediaDevices,
  mediaCaps,
} from "./boardroom-rtc.js";

const ICONS = {
  micOn: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="17" x2="12" y2="22"/><line x1="8" y1="22" x2="16" y2="22"/></svg>`,
  micOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="2" y1="2" x2="22" y2="22"/><path d="M9 9v2a3 3 0 0 0 5.12 2.12M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M17 16.95A7 7 0 0 1 5 10m14 0a7 7 0 0 1-.11 1.23"/><line x1="12" y1="17" x2="12" y2="22"/><line x1="8" y1="22" x2="16" y2="22"/></svg>`,
  camOn: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="14" height="12" rx="2"/><polygon points="22 8 16 12 22 16 22 8"/></svg>`,
  camOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="2" y1="2" x2="22" y2="22"/><path d="M10.66 6H14a2 2 0 0 1 2 2v2.34l1 1L22 8v8"/><path d="M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2"/></svg>`,
  screen: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><polyline points="8 11 12 7 16 11"/><line x1="12" y1="7" x2="12" y2="15"/><line x1="8" y1="21" x2="16" y2="21"/></svg>`,
  users: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  chat: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
  hand: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 11V6a2 2 0 0 0-4 0v5"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  leave: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
  flip: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>`,
  grid: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>`,
};

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function initialsOf(name) {
  const parts = String(name || "?")
    .replace(/\([^)]*\)/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function fmtDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

function fmtChatTime(ts) {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(Number(ts)));
  } catch {
    return new Date(Number(ts)).toISOString().slice(11, 16);
  }
}

export function buildGuestInviteUrl(meetingId, inviteToken) {
  const base = `${window.location.origin}/meet.html?room=${encodeURIComponent(meetingId)}`;
  return inviteToken ? `${base}#token=${encodeURIComponent(inviteToken)}` : base;
}

async function liveFetch(url, { method = "GET", sessionToken, body } = {}) {
  const headers = {};
  if (sessionToken) headers["X-Omni-Live-Session"] = sessionToken;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: "same-origin",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.ok === false) {
    const err = new Error(json?.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.code = json?.code;
    throw err;
  }
  return json;
}

let activeSession = null;

export function closeActiveBoardroomSession() {
  if (activeSession) {
    activeSession.destroy();
    activeSession = null;
  }
}

/**
 * Full-screen Zoom-style meeting session controller.
 * Works both inside the authenticated OMNIVERSE terminal (overlay on document.body)
 * and standalone inside /meet.html for invited guests.
 */
export class BoardroomZoomSession {
  constructor(opts) {
    this.mountEl = opts.mountEl || document.body;
    this.standalone = Boolean(opts.standalone);
    this.meetingId = String(opts.meetingId || "").trim().toUpperCase();
    this.inviteToken = opts.inviteToken || "";
    this.sessionToken = opts.sessionToken || "";
    this.self = opts.participant || null;
    this.room = opts.room || null;
    this.iceServers = opts.iceServers || [];
    this.isHostCreate = Boolean(opts.isHostCreate);
    this.defaultName = opts.defaultName || (this.self ? this.self.name : "");
    this.onClosed = opts.onClosed || (() => {});

    this.phase = opts.prejoin
      ? "prejoin"
      : this.sessionToken && this.self
        ? this.self.status === "WAITING"
          ? "waiting"
          : "in_room"
        : "prejoin";
    this.wantVideoOnJoin = true;
    this.wantAudioOnJoin = true;
    this.prejoinPreviewStarted = false;

    this.localMedia = new LocalMedia();
    this.audioLevels = new AudioLevelMonitor();
    this.transport = null;
    this.remoteTracks = new Map(); // pid -> { camera, mic, screen, screenAudio }
    this.remoteAudioEls = new Map(); // key -> HTMLAudioElement
    this.peerStates = new Map(); // pid -> connectionState
    this.tileEls = new Map(); // key -> { root, video, off, offLabel, nameText, roleEl, micIco, handEl, connEl, levelBar, boundTrack }

    this.layoutMode = "auto"; // "auto" | "gallery" | "speaker"
    this.activeSpeakerId = null;
    this.drawer = null; // null | "participants" | "chat"
    this.settingsOpen = false;
    this.leavePopoverOpen = false;
    this.speakerDeviceId = "";
    this.chatMessages = [];
    this.lastChatSeq = 0;
    this.unreadChat = 0;
    this.pollFailures = 0;
    this.networkBanner = null;
    this.lastHandledForceMuteAt = 0;
    this.clockOffsetMs = 0;
    this.destroyed = false;

    this.pollTimer = null;
    this.uiTickTimer = null;
    this.levelTimer = null;

    this.root = document.createElement("div");
    this.root.className = "bm-root";
    this.root.setAttribute("role", "application");
    this.root.setAttribute("aria-label", "OMNIVERSE Boardroom Live Meeting");
    this.mountEl.appendChild(this.root);

    this._wireLocalMediaEvents();
  }

  async start() {
    if (this.room?.serverNow) {
      this.clockOffsetMs = this.room.serverNow - Date.now();
    }
    if (this.room?.chat?.length) {
      this._mergeChat(this.room.chat, false);
    }
    if (this.phase === "prejoin") {
      await this._renderPrejoin();
      return;
    }
    if (this.phase === "waiting") {
      this._renderWaiting();
      this._startPolling();
      return;
    }
    await this._enterLiveRoom();
  }

  _wireLocalMediaEvents() {
    this.localMedia.on("screen-ended", () => {
      if (this.destroyed || this.phase !== "in_room") return;
      void this._stopScreenShare(false);
    });
    this.localMedia.on("camera-ended", () => {
      if (this.destroyed || this.phase !== "in_room") return;
      void this.transport?.setCameraTrack(null);
      void this._patchSelf({ cameraOff: true });
      this._syncStage();
      this._syncToolbar();
    });
    this.localMedia.on("mic-ended", () => {
      if (this.destroyed || this.phase !== "in_room") return;
      void this.transport?.setMicTrack(null);
      void this._patchSelf({ micMuted: true });
      this._syncStage();
      this._syncToolbar();
    });
    this.localMedia.on("change", () => {
      if (this.destroyed) return;
      if (this.phase === "in_room") {
        this._syncStage();
        this._syncToolbar();
      }
    });
  }

  toast(msg, bad = false) {
    const box = this.root.querySelector("#bm-toasts");
    if (!box) return;
    const el = document.createElement("div");
    el.className = `bm-toast${bad ? " bad" : ""}`;
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  // -------------------------------------------------------------------------
  // PHASE 1 — PRE-JOIN CAMERA & AUDIO CHECK (EXPLICIT USER CONSENT)
  // -------------------------------------------------------------------------
  async _renderPrejoin() {
    let info = null;
    let infoErr = null;
    if (this.meetingId && this.inviteToken) {
      try {
        info = await liveFetch(`/api/omniverse/boardroom/live/rooms/${encodeURIComponent(this.meetingId)}/invite-info`, {
          method: "POST",
          body: { inviteToken: this.inviteToken },
        });
      } catch (err) {
        infoErr = err.message;
      }
    } else if (this.room) {
      info = {
        meetingId: this.room.meetingId,
        title: this.room.title,
        locked: this.room.locked,
        waitingRoomEnabled: this.room.waitingRoomEnabled,
        mediaMode: this.room.mediaMode || "P2P_MESH",
      };
    }

    if (infoErr) {
      this._renderStatusCard({
        title: "Cannot Open Meeting Invitation",
        message: infoErr,
        bad: true,
        actionLabel: this.standalone ? "Enter Meeting ID Manually" : "Return to OMNIVERSE",
        onAction: () => {
          if (this.standalone) {
            this.inviteToken = "";
            this.meetingId = "";
            void this._renderPrejoin();
          } else {
            this.closeAndNotify();
          }
        },
      });
      return;
    }

    const alreadyJoined = Boolean(this.sessionToken && this.self);
    this.root.innerHTML = `
      <header class="bm-topbar">
        <div class="bm-brand">
          <div class="bm-brand-mark">O</div>
          <div class="bm-title-wrap">
            <div class="bm-kicker">OMNIVERSE BOARDROOM LIVE · REAL CAMERA &amp; VOICE</div>
            <div class="bm-title">${esc(info ? info.title : "Join Boardroom Meeting")}</div>
          </div>
        </div>
        <div class="bm-top-right">
          ${info ? `<span class="bm-pill mono">${esc(info.meetingId)}</span>` : ""}
          ${info ? `<span class="bm-pill ${info.mediaMode === "SFU_LIVEKIT" ? "ok" : "warn"}">${info.mediaMode === "SFU_LIVEKIT" ? "SFU · LiveKit" : "P2P Mesh"}</span>` : ""}
          ${!this.standalone ? `<button class="bm-btn sm" type="button" id="bm-prejoin-cancel">Back to Terminal</button>` : ""}
        </div>
      </header>
      <div class="bm-center">
        <div class="bm-card">
          <div>
            <div class="bm-preview" id="bm-prejoin-preview">
              <video id="bm-prejoin-video" autoplay playsinline muted class="bm-hidden"></video>
              <div class="bm-tile-off" id="bm-prejoin-off">
                <div class="bm-avatar">${esc(initialsOf(this.defaultName || "Participant"))}</div>
                <div class="bm-off-label" id="bm-prejoin-status">
                  Camera &amp; microphone are OFF until you click Preview or Join.
                </div>
              </div>
              <div class="bm-preview-tools">
                <button class="bm-round" type="button" id="bm-prejoin-mic" title="Toggle Microphone on Join">${ICONS.micOn}</button>
                <button class="bm-round" type="button" id="bm-prejoin-cam" title="Toggle Camera on Join">${ICONS.camOn}</button>
                ${mediaCaps.isMobile ? `<button class="bm-round bm-hidden" type="button" id="bm-prejoin-flip" title="Switch Front/Back Camera">${ICONS.flip}</button>` : ""}
              </div>
            </div>
            <div style="margin-top:10px;display:flex;align-items:center;gap:10px;">
              <button class="bm-btn sm" type="button" id="bm-prejoin-test">Preview Camera &amp; Mic</button>
              <div class="bm-meter" style="flex:1;" title="Live microphone input level"><i id="bm-prejoin-meter"></i></div>
            </div>
            <div class="bm-note" style="margin-top:8px;">
              Privacy guarantee: Recording is <strong>DISABLED</strong>. OMNIVERSE never activates your camera or microphone without your explicit permission, and never uses AI faces or fake avatars.
            </div>
          </div>

          <form class="bm-form" id="bm-prejoin-form" autocomplete="off">
            <h2>${alreadyJoined ? "Ready to Enter Meeting" : "Join Live Video Meeting"}</h2>
            ${
              !this.meetingId
                ? `<label>Meeting ID
                     <input type="text" name="meetingId" placeholder="OMN-XXXX-XXXX" required />
                   </label>`
                : ""
            }
            ${
              !alreadyJoined
                ? `<label>Your Display Name
                     <input type="text" name="displayName" value="${esc(this.defaultName)}" placeholder="Enter your full name" maxlength="40" required />
                   </label>`
                : `<div class="bm-note">Joining as <strong>${esc(this.self.name)}</strong> (${esc(this.self.role)})</div>`
            }
            ${
              !alreadyJoined && !this.inviteToken
                ? `<label>Invitation Token
                     <input type="text" name="inviteToken" placeholder="Paste secure invitation token" required />
                   </label>`
                : ""
            }
            <label>Camera
              <select id="bm-prejoin-cam-sel"><option value="">Default Camera</option></select>
            </label>
            <label>Microphone
              <select id="bm-prejoin-mic-sel"><option value="">Default Microphone</option></select>
            </label>
            ${
              info?.waitingRoomEnabled && !alreadyJoined
                ? `<div class="bm-note warn">Waiting Room is active. The host will admit you after you join.</div>`
                : ""
            }
            ${
              !mediaCaps.secureContext
                ? `<div class="bm-note bad">Browser security notice: Camera &amp; microphone require HTTPS (or localhost).</div>`
                : ""
            }
            <div class="bm-note bad bm-hidden" id="bm-prejoin-err" role="alert"></div>
            <button class="bm-btn primary" type="submit" id="bm-prejoin-submit" style="min-height:44px;font-size:14px;">
              ${alreadyJoined ? "Enter Boardroom Now" : "Join Meeting"}
            </button>
          </form>
        </div>
      </div>
    `;

    const vid = this.root.querySelector("#bm-prejoin-video");
    if (vid) vid.muted = true;
    const offEl = this.root.querySelector("#bm-prejoin-off");
    const statusEl = this.root.querySelector("#bm-prejoin-status");
    const micBtn = this.root.querySelector("#bm-prejoin-mic");
    const camBtn = this.root.querySelector("#bm-prejoin-cam");
    const flipBtn = this.root.querySelector("#bm-prejoin-flip");
    const camSel = this.root.querySelector("#bm-prejoin-cam-sel");
    const micSel = this.root.querySelector("#bm-prejoin-mic-sel");
    const meterEl = this.root.querySelector("#bm-prejoin-meter");

    const syncPrejoinUi = () => {
      micBtn.classList.toggle("off", !this.wantAudioOnJoin);
      micBtn.innerHTML = this.wantAudioOnJoin ? ICONS.micOn : ICONS.micOff;
      camBtn.classList.toggle("off", !this.wantVideoOnJoin);
      camBtn.innerHTML = this.wantVideoOnJoin ? ICONS.camOn : ICONS.camOff;
      const track = this.localMedia.camTrack;
      if (this.wantVideoOnJoin && track && track.readyState === "live") {
        if (!vid.srcObject || vid.srcObject.getVideoTracks()[0] !== track) {
          vid.srcObject = new MediaStream([track]);
          vid.muted = true;
          void vid.play().catch(() => {});
        }
        vid.classList.remove("bm-hidden");
        offEl.classList.add("bm-hidden");
        flipBtn?.classList.remove("bm-hidden");
      } else {
        vid.srcObject = null;
        vid.classList.add("bm-hidden");
        offEl.classList.remove("bm-hidden");
        flipBtn?.classList.add("bm-hidden");
        if (!this.wantVideoOnJoin) {
          statusEl.textContent = "You will join with your camera turned OFF.";
        } else if (this.localMedia.camError) {
          statusEl.textContent = this.localMedia.camError;
        } else {
          statusEl.textContent = this.wantAudioOnJoin
            ? "Camera & microphone will request browser permission when you join."
            : "Camera will request browser permission when you join (mic muted).";
        }
      }
    };

    const populateDevices = async () => {
      const devs = await listMediaDevices();
      if (devs.videoinput.length) {
        camSel.innerHTML = devs.videoinput
          .map((d) => `<option value="${esc(d.deviceId)}" ${d.deviceId === this.localMedia.camDeviceId ? "selected" : ""}>${esc(d.label)}</option>`)
          .join("");
      }
      if (devs.audioinput.length) {
        micSel.innerHTML = devs.audioinput
          .map((d) => `<option value="${esc(d.deviceId)}" ${d.deviceId === this.localMedia.micDeviceId ? "selected" : ""}>${esc(d.label)}</option>`)
          .join("");
      }
    };
    void populateDevices();

    const startPreview = async () => {
      this.prejoinPreviewStarted = true;
      this.audioLevels.ensureContext();
      this.audioLevels.resume();
      await this.localMedia.acquire({ video: this.wantVideoOnJoin, audio: this.wantAudioOnJoin });
      this.localMedia.setMicEnabled(this.wantAudioOnJoin);
      if (this.localMedia.micTrack) this.audioLevels.track("local", this.localMedia.micTrack);
      await populateDevices();
      syncPrejoinUi();
      if (!this.levelTimer) {
        this.levelTimer = setInterval(() => {
          const lv = this.audioLevels.sample().get("local") || 0;
          if (meterEl) meterEl.style.width = `${Math.round((this.wantAudioOnJoin ? lv : 0) * 100)}%`;
        }, 120);
      }
    };

    this.root.querySelector("#bm-prejoin-test")?.addEventListener("click", () => void startPreview());
    this.root.querySelector("#bm-prejoin-cancel")?.addEventListener("click", () => this.closeAndNotify());
    micBtn.addEventListener("click", async () => {
      this.wantAudioOnJoin = !this.wantAudioOnJoin;
      this.localMedia.setMicEnabled(this.wantAudioOnJoin);
      if (this.prejoinPreviewStarted && this.wantAudioOnJoin && !this.localMedia.micTrack) {
        await this.localMedia.startMic();
        if (this.localMedia.micTrack) this.audioLevels.track("local", this.localMedia.micTrack);
      }
      syncPrejoinUi();
    });
    camBtn.addEventListener("click", async () => {
      this.wantVideoOnJoin = !this.wantVideoOnJoin;
      if (this.prejoinPreviewStarted) {
        if (this.wantVideoOnJoin) await this.localMedia.startCamera();
        else this.localMedia.stopCamera();
      }
      syncPrejoinUi();
    });
    flipBtn?.addEventListener("click", async () => {
      await this.localMedia.flipCamera();
      syncPrejoinUi();
    });
    camSel.addEventListener("change", async () => {
      this.localMedia.camDeviceId = camSel.value || null;
      if (this.prejoinPreviewStarted && this.wantVideoOnJoin) {
        await this.localMedia.switchCamera(this.localMedia.camDeviceId);
        syncPrejoinUi();
      }
    });
    micSel.addEventListener("change", async () => {
      this.localMedia.micDeviceId = micSel.value || null;
      if (this.prejoinPreviewStarted && this.wantAudioOnJoin) {
        await this.localMedia.switchMic(this.localMedia.micDeviceId);
        if (this.localMedia.micTrack) this.audioLevels.track("local", this.localMedia.micTrack);
      }
    });

    this.root.querySelector("#bm-prejoin-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const errEl = this.root.querySelector("#bm-prejoin-err");
      const btn = this.root.querySelector("#bm-prejoin-submit");
      errEl.classList.add("bm-hidden");
      btn.disabled = true;
      const fd = new FormData(e.currentTarget);
      if (!this.meetingId) this.meetingId = String(fd.get("meetingId") || "").trim().toUpperCase();
      if (!this.inviteToken && fd.get("inviteToken")) this.inviteToken = String(fd.get("inviteToken") || "").trim();
      const displayName = String(fd.get("displayName") || this.defaultName || "Participant").trim();

      try {
        this.audioLevels.ensureContext();
        this.audioLevels.resume();
        if (!alreadyJoined) {
          const joined = await liveFetch(`/api/omniverse/boardroom/live/rooms/${encodeURIComponent(this.meetingId)}/join`, {
            method: "POST",
            body: {
              name: displayName,
              inviteToken: this.inviteToken || undefined,
              asHost: this.standalone ? false : undefined,
            },
          });
          this.sessionToken = joined.sessionToken;
          this.self = joined.participant;
          this.room = joined.room;
          this.iceServers = joined.iceServers || this.iceServers;
          if (joined.room?.serverNow) this.clockOffsetMs = joined.room.serverNow - Date.now();
          if (joined.room?.chat?.length) this._mergeChat(joined.room.chat, false);
        }

        if (this.levelTimer) {
          clearInterval(this.levelTimer);
          this.levelTimer = null;
        }

        if (this.self.status === "WAITING") {
          this.phase = "waiting";
          this._renderWaiting();
          this._startPolling();
          return;
        }
        this.phase = "in_room";
        await this._enterLiveRoom();
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove("bm-hidden");
        btn.disabled = false;
      }
    });

    syncPrejoinUi();
  }

  // -------------------------------------------------------------------------
  // PHASE 2 — WAITING ROOM
  // -------------------------------------------------------------------------
  _renderWaiting() {
    this.root.innerHTML = `
      <header class="bm-topbar">
        <div class="bm-brand">
          <div class="bm-brand-mark">O</div>
          <div class="bm-title-wrap">
            <div class="bm-kicker">OMNIVERSE BOARDROOM LIVE · WAITING ROOM</div>
            <div class="bm-title">${esc(this.room?.title || this.meetingId)}</div>
          </div>
        </div>
        <div class="bm-top-right">
          <span class="bm-pill mono">${esc(this.meetingId)}</span>
        </div>
      </header>
      <div class="bm-center">
        <div class="bm-card narrow">
          <div>
            <div class="bm-spinner" aria-hidden="true"></div>
            <h2 style="margin:0 0 8px;">Please wait, the meeting host will let you in soon</h2>
            <p class="bm-note">
              Meeting: <strong>${esc(this.room?.title || this.meetingId)}</strong><br />
              Joined as: <strong>${esc(this.self?.name || "Participant")}</strong>
            </p>
            <p class="bm-note">Your camera and microphone will only transmit once you are admitted.</p>
            <button class="bm-btn danger" type="button" id="bm-waiting-leave" style="margin-top:10px;">Leave Waiting Room</button>
          </div>
        </div>
      </div>
    `;
    this.root.querySelector("#bm-waiting-leave")?.addEventListener("click", () => this.closeAndNotify());
  }

  _renderStatusCard({ title, message, bad = false, actionLabel = "Close", onAction }) {
    this.root.innerHTML = `
      <header class="bm-topbar">
        <div class="bm-brand">
          <div class="bm-brand-mark">O</div>
          <div class="bm-title-wrap">
            <div class="bm-kicker">OMNIVERSE BOARDROOM LIVE</div>
            <div class="bm-title">${esc(title)}</div>
          </div>
        </div>
      </header>
      <div class="bm-center">
        <div class="bm-card narrow">
          <div>
            <h2 style="margin:0 0 8px;">${esc(title)}</h2>
            <p class="bm-note ${bad ? "bad" : ""}">${esc(message)}</p>
            <button class="bm-btn primary" type="button" id="bm-status-action" style="margin-top:12px;">${esc(actionLabel)}</button>
          </div>
        </div>
      </div>
    `;
    this.root.querySelector("#bm-status-action")?.addEventListener("click", () => (onAction ? onAction() : this.closeAndNotify()));
  }

  // -------------------------------------------------------------------------
  // PHASE 3 — LIVE ZOOM-STYLE CONFERENCE ROOM
  // -------------------------------------------------------------------------
  async _enterLiveRoom() {
    this.phase = "in_room";
    this.tileEls.clear();

    this.root.innerHTML = `
      <header class="bm-topbar">
        <div class="bm-brand">
          <div class="bm-brand-mark">O</div>
          <div class="bm-title-wrap">
            <div class="bm-kicker">OMNIVERSE BOARDROOM LIVE · NO RECORDING</div>
            <div class="bm-title" id="bm-top-title">${esc(this.room?.title || this.meetingId)}</div>
          </div>
        </div>
        <div class="bm-top-right">
          <button class="bm-pill mono click" type="button" id="bm-copy-id-pill" title="Click to copy Meeting ID / Invitation Link">${esc(this.meetingId)}</button>
          <span class="bm-pill" id="bm-mode-pill">…</span>
          <span class="bm-pill bm-hide-sm" id="bm-lock-pill" hidden>${ICONS.lock} Locked</span>
          <span class="bm-pill ok" id="bm-conn-pill"><span class="bm-dot"></span><span id="bm-conn-text">Connected</span></span>
          <span class="bm-pill mono" id="bm-duration-pill">00:00</span>
          <button class="bm-pill click bm-hide-sm" type="button" id="bm-layout-btn" title="Switch Gallery / Active Speaker layout">${ICONS.grid} <span id="bm-layout-lbl">Gallery</span></button>
        </div>
      </header>

      <div class="bm-banners" id="bm-banners"></div>

      <div class="bm-body">
        <div class="bm-stage" id="bm-stage">
          <div class="bm-grid" id="bm-grid"></div>
          <div class="bm-main bm-hidden" id="bm-main"></div>
          <div class="bm-strip bm-hidden" id="bm-strip"></div>
        </div>
        <aside class="bm-panel bm-hidden" id="bm-side-panel" aria-label="Meeting Side Panel"></aside>
        <div class="bm-toasts" id="bm-toasts" aria-live="polite"></div>
        <div class="bm-modal-backdrop bm-hidden" id="bm-modal-backdrop"></div>
      </div>

      <footer class="bm-toolbar" aria-label="Meeting Controls">
        <button class="bm-tool" type="button" id="bm-btn-mic"><span class="ico">${ICONS.micOn}</span><span class="lbl">Mute</span></button>
        <button class="bm-tool" type="button" id="bm-btn-cam"><span class="ico">${ICONS.camOn}</span><span class="lbl">Stop Video</span></button>
        ${mediaCaps.isMobile ? `<button class="bm-tool" type="button" id="bm-btn-flip" title="Switch Front/Back Camera"><span class="ico">${ICONS.flip}</span><span class="lbl">Flip</span></button>` : ""}
        <button class="bm-tool" type="button" id="bm-btn-screen"><span class="ico">${ICONS.screen}</span><span class="lbl">Share Screen</span></button>
        <div class="bm-tool-sep"></div>
        <button class="bm-tool" type="button" id="bm-btn-participants">
          <span class="ico">${ICONS.users}</span><span class="lbl">Participants</span>
          <span class="bm-count" id="bm-count-participants">1</span>
        </button>
        <button class="bm-tool" type="button" id="bm-btn-chat">
          <span class="ico">${ICONS.chat}</span><span class="lbl">Chat</span>
          <span class="bm-count red bm-hidden" id="bm-count-chat">0</span>
        </button>
        <button class="bm-tool" type="button" id="bm-btn-hand"><span class="ico">${ICONS.hand}</span><span class="lbl">Raise Hand</span></button>
        <button class="bm-tool" type="button" id="bm-btn-settings"><span class="ico">${ICONS.settings}</span><span class="lbl">Settings</span></button>
        <div class="bm-tool-sep"></div>
        <button class="bm-tool leave" type="button" id="bm-btn-leave"><span class="ico">${ICONS.leave}</span><span class="lbl">Leave</span></button>
        <div class="bm-popover bm-hidden" id="bm-leave-popover" style="right:12px;"></div>
      </footer>
      <div class="bm-audio-sink" id="bm-audio-sink"></div>
    `;

    this._bindRoomControls();

    // Acquire real local camera/mic if requested and not already acquired during pre-join preview.
    if (!this.prejoinPreviewStarted && (this.wantVideoOnJoin || this.wantAudioOnJoin)) {
      await this.localMedia.acquire({ video: this.wantVideoOnJoin, audio: this.wantAudioOnJoin });
    }
    this.localMedia.setMicEnabled(this.wantAudioOnJoin);
    if (!this.wantVideoOnJoin && this.localMedia.camTrack) {
      this.localMedia.stopCamera();
    }
    if (this.localMedia.micTrack) {
      this.audioLevels.track(this.self.id, this.localMedia.micTrack);
    }

    // Sync initial camera/mic availability honestly with server.
    const actualCamOff = !this.localMedia.camTrack || this.localMedia.camTrack.readyState !== "live";
    const actualMicMuted = !this.wantAudioOnJoin || !this.localMedia.micTrack || this.localMedia.micTrack.readyState !== "live";
    await this._patchSelf({ cameraOff: actualCamOff, micMuted: actualMicMuted });

    await this._connectMediaTransport();

    this._syncTopbar();
    this._syncToolbar();
    this._syncStage();
    this._startPolling();
    this._startTimers();
  }

  async _connectMediaTransport() {
    if (this.transport) {
      this.transport.close();
      this.transport = null;
    }
    let useSfu = this.room?.mediaMode === "SFU_LIVEKIT";
    let lkCreds = null;
    if (useSfu) {
      try {
        lkCreds = await liveFetch(`/api/omniverse/boardroom/live/rooms/${encodeURIComponent(this.meetingId)}/media-token`, {
          method: "POST",
          sessionToken: this.sessionToken,
        });
      } catch {
        useSfu = false;
      }
    }

    if (useSfu && lkCreds) {
      const sfu = new LiveKitTransport({ selfId: this.self.id });
      this._wireTransportEvents(sfu);
      try {
        await sfu.connect({ url: lkCreds.url, token: lkCreds.token, iceServers: lkCreds.iceServers });
        this.transport = sfu;
        if (this.localMedia.micTrack) {
          await sfu.setMicTrack(this.localMedia.micTrack);
          await sfu.setMicEnabled(this.localMedia.micEnabled);
        }
        if (this.localMedia.camTrack) await sfu.setCameraTrack(this.localMedia.camTrack);
        if (this.localMedia.screenStream) await sfu.startScreen(this.localMedia.screenStream);
        return;
      } catch (err) {
        sfu.close();
        this.toast(`LiveKit SFU unreachable (${err.message}); falling back to P2P WebRTC mesh.`, true);
      }
    }

    const mesh = new MeshTransport({
      selfId: this.self.id,
      iceServers: this.iceServers,
      sendSignal: async (toParticipantId, type, payload) => {
        try {
          await liveFetch(`/api/omniverse/boardroom/live/rooms/${encodeURIComponent(this.meetingId)}/signal`, {
            method: "POST",
            sessionToken: this.sessionToken,
            body: { toParticipantId, type, payload },
          });
        } catch {}
      },
    });
    this._wireTransportEvents(mesh);
    this.transport = mesh;
    if (this.localMedia.micTrack) mesh.setMicTrack(this.localMedia.micTrack);
    if (this.localMedia.camTrack) mesh.setCameraTrack(this.localMedia.camTrack);
    if (this.localMedia.screenStream) mesh.startScreen(this.localMedia.screenStream);
    mesh.syncParticipants((this.room?.participants || []).map((p) => p.id));
  }

  _wireTransportEvents(tr) {
    tr.on("remote-track", ({ pid, kind, track }) => {
      if (this.destroyed) return;
      const slot = this.remoteTracks.get(pid) || { camera: null, mic: null, screen: null, screenAudio: null };
      slot[kind] = track;
      this.remoteTracks.set(pid, slot);

      if (kind === "mic" || kind === "screenAudio") {
        this._attachRemoteAudio(`${pid}:${kind}`, track);
        if (kind === "mic") {
          if (track) this.audioLevels.track(pid, track);
          else this.audioLevels.untrack(pid);
        }
      }
      this._syncStage();
    });
    tr.on("remote-track-mute", () => {
      if (!this.destroyed) this._syncStage();
    });
    tr.on("peer-state", ({ pid, state }) => {
      if (this.destroyed) return;
      this.peerStates.set(pid, state);
      this._syncTopbar();
      this._syncStage();
    });
    tr.on("peer-removed", ({ pid }) => {
      if (this.destroyed) return;
      this.remoteTracks.delete(pid);
      this.peerStates.delete(pid);
      this.audioLevels.untrack(pid);
      this._attachRemoteAudio(`${pid}:mic`, null);
      this._attachRemoteAudio(`${pid}:screenAudio`, null);
      this._syncStage();
    });
    tr.on("forced-mute", () => {
      if (this.destroyed) return;
      this.localMedia.setMicEnabled(false);
      this.toast("The host muted your microphone.");
      this._syncToolbar();
      this._syncStage();
    });
    tr.on("transport-state", ({ state }) => {
      if (this.destroyed) return;
      if (state === "reconnecting") {
        this.networkBanner = "Media connection interrupted — reconnecting automatically…";
      } else if (state === "connected") {
        this.networkBanner = null;
      }
      this._syncTopbar();
      this._syncBanners();
    });
  }

  _attachRemoteAudio(key, track) {
    const sink = this.root.querySelector("#bm-audio-sink");
    const prev = this.remoteAudioEls.get(key);
    if (!track) {
      if (prev) {
        prev.srcObject = null;
        prev.remove();
        this.remoteAudioEls.delete(key);
      }
      return;
    }
    let el = prev;
    if (!el && sink) {
      el = document.createElement("audio");
      el.autoplay = true;
      el.playsInline = true;
      sink.appendChild(el);
      this.remoteAudioEls.set(key, el);
    }
    if (el) {
      el.srcObject = new MediaStream([track]);
      if (this.speakerDeviceId && typeof el.setSinkId === "function") {
        void el.setSinkId(this.speakerDeviceId).catch(() => {});
      }
      void el.play().catch(() => {});
    }
  }

  // -------------------------------------------------------------------------
  // POLLING, SIGNALLING & RECONNECTION
  // -------------------------------------------------------------------------
  _startPolling() {
    if (this.pollTimer) clearInterval(this.pollTimer);
    const tick = async () => {
      if (this.destroyed || !this.sessionToken) return;
      try {
        const res = await liveFetch(
          `/api/omniverse/boardroom/live/rooms/${encodeURIComponent(this.meetingId)}/poll?since=${this.lastChatSeq}`,
          { sessionToken: this.sessionToken },
        );
        const hadFailures = this.pollFailures > 0;
        this.pollFailures = 0;
        if (hadFailures) {
          this.networkBanner = null;
          this.toast("Connection restored.");
        }
        if (res.room?.serverNow) this.clockOffsetMs = res.room.serverNow - Date.now();
        const prevRoom = this.room;
        this.room = res.room;
        this.self = res.self;

        if (res.room.ended) {
          this._stopMediaOnly();
          this._renderStatusCard({
            title: "Meeting Ended",
            message: "The host has ended this meeting for all participants.",
            actionLabel: this.standalone ? "Done" : "Return to OMNIVERSE",
          });
          return;
        }
        if (this.self.status === "DENIED") {
          this._stopMediaOnly();
          this._renderStatusCard({
            title: "Entry Declined",
            message: "The meeting host declined your waiting-room request.",
            bad: true,
          });
          return;
        }
        if (this.self.status === "REMOVED") {
          this._stopMediaOnly();
          this._renderStatusCard({
            title: "Removed from Meeting",
            message: "The host removed you from this meeting.",
            bad: true,
          });
          return;
        }

        // Transition Waiting Room -> Live Room once admitted!
        if (this.phase === "waiting" && this.self.status === "IN_ROOM") {
          await this._enterLiveRoom();
          return;
        }
        if (this.phase !== "in_room") return;

        // Honour host-enforced mute / permission revocation immediately.
        if (this.self.forceMutedAt && this.self.forceMutedAt > this.lastHandledForceMuteAt) {
          this.lastHandledForceMuteAt = this.self.forceMutedAt;
          if (this.localMedia.micEnabled) {
            this.localMedia.setMicEnabled(false);
            void this.transport?.setMicEnabled?.(false);
            this.toast("The host muted your microphone.");
          }
        }
        if (this.self.cameraOff && this.localMedia.camTrack) {
          this.localMedia.stopCamera();
          await this.transport?.setCameraTrack(null);
          this.toast("Your camera was turned off by host permissions.");
        }
        if (!this.self.screenSharing && this.localMedia.screenStream) {
          await this._stopScreenShare(false);
          this.toast("Screen sharing stopped by host permissions.");
        }

        if (res.resumed) {
          await this._connectMediaTransport();
        }
        this.transport?.syncParticipants((this.room.participants || []).map((p) => p.id));
        for (const sig of res.signals || []) {
          this.transport?.handleSignal(sig);
        }
        if (res.room.chat?.length) {
          this._mergeChat(res.room.chat, true);
        }
        if (
          this.drawer === "participants" &&
          JSON.stringify(prevRoom?.participants) !== JSON.stringify(this.room.participants)
        ) {
          this._renderSidePanel();
        } else if (
          this.drawer === "participants" &&
          JSON.stringify(prevRoom?.waiting) !== JSON.stringify(this.room.waiting)
        ) {
          this._renderSidePanel();
        }

        this._syncTopbar();
        this._syncBanners();
        this._syncToolbar();
        this._syncStage();
      } catch (err) {
        if (err.status === 401 || err.status === 403) {
          this._stopMediaOnly();
          this._renderStatusCard({
            title: "Session Ended",
            message: err.message || "Your meeting session is no longer valid.",
            bad: true,
          });
          return;
        }
        this.pollFailures += 1;
        if (this.pollFailures >= 2) {
          this.networkBanner = "Connection lost — attempting to reconnect to Boardroom server…";
          this._syncTopbar();
          this._syncBanners();
        }
      }
    };
    this.pollTimer = setInterval(() => void tick(), 1200);
  }

  _startTimers() {
    if (this.uiTickTimer) clearInterval(this.uiTickTimer);
    this.uiTickTimer = setInterval(() => {
      if (this.destroyed || this.phase !== "in_room") return;
      const durEl = this.root.querySelector("#bm-duration-pill");
      if (durEl && this.room?.createdAt) {
        const now = Date.now() + this.clockOffsetMs;
        durEl.textContent = fmtDuration(now - this.room.createdAt);
      }
      // Sample real Web Audio levels for active speaker ring + per-tile meter.
      const levels = this.audioLevels.sample();
      let bestId = null;
      let bestLv = 0.06;
      for (const p of this.room?.participants || []) {
        const lv = p.micMuted ? 0 : levels.get(p.id) || 0;
        const t = this.tileEls.get(`cam:${p.id}`);
        if (t?.levelBar) t.levelBar.style.height = `${Math.round(lv * 100)}%`;
        if (lv > bestLv) {
          bestLv = lv;
          bestId = p.id;
        }
      }
      if (bestId && bestId !== this.activeSpeakerId) {
        this.activeSpeakerId = bestId;
        if (this.layoutMode === "speaker") this._syncStage();
      }
      for (const [key, t] of this.tileEls) {
        if (!key.startsWith("cam:")) continue;
        const pid = key.slice(4);
        const lv = levels.get(pid) || 0;
        const p = (this.room?.participants || []).find((x) => x.id === pid);
        t.root.classList.toggle("speaking", Boolean(p && !p.micMuted && lv > 0.06));
      }
    }, 180);
  }

  _mergeChat(incoming, notify) {
    for (const m of incoming) {
      if (m.seq <= this.lastChatSeq) continue;
      this.lastChatSeq = m.seq;
      this.chatMessages.push(m);
      if (notify && this.drawer !== "chat" && m.participantId !== this.self?.id) {
        this.unreadChat += 1;
      }
      if (notify && m.kind === "announcement" && m.participantId !== this.self?.id) {
        this.toast(`📢 ${m.senderName}: ${m.text}`);
      }
    }
    if (this.chatMessages.length > 300) {
      this.chatMessages.splice(0, this.chatMessages.length - 300);
    }
    if (this.drawer === "chat") this._renderChatMessages();
    this._syncToolbar();
  }

  // -------------------------------------------------------------------------
  // PERSISTENT VIDEO STAGE (GALLERY / SPEAKER / PRESENTATION)
  // -------------------------------------------------------------------------
  _trackFor(p, kind) {
    if (p.id === this.self?.id) {
      if (kind === "camera") return this.localMedia.camTrack;
      if (kind === "screen") return this.localMedia.screenStream?.getVideoTracks()[0] || null;
      return null;
    }
    const slot = this.remoteTracks.get(p.id);
    return slot ? slot[kind] : null;
  }

  _ensureTile(key) {
    let t = this.tileEls.get(key);
    if (t) return t;
    const root = document.createElement("div");
    root.className = "bm-tile";
    root.dataset.tileKey = key;
    root.innerHTML = `
      <video autoplay playsinline class="bm-hidden"></video>
      <div class="bm-tile-off">
        <div class="bm-avatar"></div>
        <div class="bm-off-label"></div>
      </div>
      <div class="bm-screen-label bm-hidden"></div>
      <div class="bm-tile-badges">
        <span class="bm-badge-hand bm-hidden">✋</span>
        <span class="bm-badge-conn bm-hidden"></span>
      </div>
      <div class="bm-tile-name">
        <span class="mic-slot"></span>
        <span class="name-txt"></span>
        <span class="bm-role bm-hidden"></span>
      </div>
      <div class="bm-level"><i></i></div>
    `;
    const video = root.querySelector("video");
    t = {
      root,
      video,
      off: root.querySelector(".bm-tile-off"),
      avatar: root.querySelector(".bm-avatar"),
      offLabel: root.querySelector(".bm-off-label"),
      screenLabel: root.querySelector(".bm-screen-label"),
      handEl: root.querySelector(".bm-badge-hand"),
      connEl: root.querySelector(".bm-badge-conn"),
      micIco: root.querySelector(".mic-slot"),
      nameText: root.querySelector(".name-txt"),
      roleEl: root.querySelector(".bm-role"),
      levelBar: root.querySelector(".bm-level > i"),
      boundTrack: null,
    };
    this.tileEls.set(key, t);
    return t;
  }

  _updateCameraTile(p) {
    const isSelf = p.id === this.self?.id;
    const t = this._ensureTile(`cam:${p.id}`);
    t.root.classList.toggle("mirror", isSelf);
    t.root.classList.remove("screen");
    t.screenLabel.classList.add("bm-hidden");

    const track = this._trackFor(p, "camera");
    const hasLiveVideo = !p.cameraOff && Boolean(track && track.readyState === "live");

    if (hasLiveVideo) {
      if (t.boundTrack !== track) {
        t.boundTrack = track;
        t.video.srcObject = new MediaStream([track]);
        t.video.muted = true; // Audio is handled separately via _attachRemoteAudio (zero local feedback)
        void t.video.play().catch(() => {});
      }
      t.video.classList.remove("bm-hidden");
      t.off.classList.add("bm-hidden");
    } else {
      if (t.boundTrack) {
        t.boundTrack = null;
        t.video.srcObject = null;
      }
      t.video.classList.add("bm-hidden");
      t.off.classList.remove("bm-hidden");
      t.avatar.textContent = initialsOf(p.name);
      let reason = "Camera off";
      if (isSelf && this.localMedia.camError) {
        reason = this.localMedia.camError;
      } else if (!isSelf && !p.cameraOff) {
        const peerSt = this.peerStates.get(p.id);
        reason =
          p.connection === "RECONNECTING" || peerSt === "disconnected"
            ? "Reconnecting video…"
            : peerSt === "failed"
              ? "Video unreachable (NAT/TURN required)"
              : "Connecting live camera…";
      }
      t.offLabel.innerHTML = `${ICONS.camOff} <span>${esc(reason)}</span>`;
    }

    t.micIco.className = `mic-slot ${p.micMuted ? "muted-ico" : "live-ico"}`;
    t.micIco.innerHTML = p.micMuted ? ICONS.micOff : ICONS.micOn;
    t.nameText.textContent = isSelf ? `${p.name} (You)` : p.name;
    if (p.role === "HOST" || p.role === "COHOST") {
      t.roleEl.textContent = p.role === "HOST" ? "HOST" : "CO-HOST";
      t.roleEl.classList.remove("bm-hidden");
    } else {
      t.roleEl.classList.add("bm-hidden");
    }
    t.handEl.classList.toggle("bm-hidden", !p.handRaised);

    const peerSt = !isSelf ? this.peerStates.get(p.id) : null;
    if (p.connection === "RECONNECTING" || peerSt === "disconnected") {
      t.connEl.textContent = "Reconnecting…";
      t.connEl.classList.remove("bm-hidden", "bad");
    } else if (peerSt === "failed") {
      t.connEl.textContent = "ICE Failed";
      t.connEl.classList.remove("bm-hidden");
      t.connEl.classList.add("bad");
    } else {
      t.connEl.classList.add("bm-hidden");
    }
    return t.root;
  }

  _updateScreenTile(p) {
    const isSelf = p.id === this.self?.id;
    const track = this._trackFor(p, "screen");
    if (!track || track.readyState !== "live") return null;
    const t = this._ensureTile(`screen:${p.id}`);
    t.root.classList.add("screen");
    t.root.classList.remove("mirror");
    if (t.boundTrack !== track) {
      t.boundTrack = track;
      t.video.srcObject = new MediaStream([track]);
      t.video.muted = true;
      void t.video.play().catch(() => {});
    }
    t.video.classList.remove("bm-hidden");
    t.off.classList.add("bm-hidden");
    t.screenLabel.textContent = `${isSelf ? "You are" : `${p.name} is`} sharing screen`;
    t.screenLabel.classList.remove("bm-hidden");
    t.nameText.textContent = `${p.name}'s Shared Screen`;
    t.micIco.innerHTML = ICONS.screen;
    t.roleEl.classList.add("bm-hidden");
    t.handEl.classList.add("bm-hidden");
    t.connEl.classList.add("bm-hidden");
    return t.root;
  }

  _syncStage() {
    const stage = this.root.querySelector("#bm-stage");
    const grid = this.root.querySelector("#bm-grid");
    const main = this.root.querySelector("#bm-main");
    const strip = this.root.querySelector("#bm-strip");
    if (!stage || !grid || !main || !strip || !this.room) return;

    const participants = this.room.participants || [];
    const activeKeys = new Set();

    let screenTileEl = null;
    const presenter = participants.find((p) => p.screenSharing);
    if (presenter) {
      screenTileEl = this._updateScreenTile(presenter);
      if (screenTileEl) activeKeys.add(`screen:${presenter.id}`);
    }

    const camTiles = participants.map((p) => {
      activeKeys.add(`cam:${p.id}`);
      return { p, el: this._updateCameraTile(p) };
    });

    // Garbage-collect tiles of departed participants.
    for (const [k, t] of this.tileEls) {
      if (!activeKeys.has(k)) {
        t.video.srcObject = null;
        t.root.remove();
        this.tileEls.delete(k);
      }
    }

    const placeChildren = (container, nodes) => {
      nodes.forEach((n, idx) => {
        if (container.children[idx] !== n) container.insertBefore(n, container.children[idx] || null);
      });
      while (container.children.length > nodes.length) {
        container.lastElementChild.remove();
      }
    };

    if (screenTileEl) {
      stage.className = "bm-stage presenting";
      grid.classList.add("bm-hidden");
      main.classList.remove("bm-hidden");
      strip.classList.remove("bm-hidden");
      placeChildren(main, [screenTileEl]);
      placeChildren(strip, camTiles.map((c) => c.el));
      return;
    }

    if (this.layoutMode === "speaker" && camTiles.length > 1) {
      stage.className = "bm-stage speaker";
      grid.classList.add("bm-hidden");
      main.classList.remove("bm-hidden");
      strip.classList.remove("bm-hidden");
      const featured =
        camTiles.find((c) => c.p.id === this.activeSpeakerId) ||
        camTiles.find((c) => c.p.id !== this.self?.id) ||
        camTiles[0];
      placeChildren(main, [featured.el]);
      placeChildren(strip, camTiles.filter((c) => c !== featured).map((c) => c.el));
      return;
    }

    stage.className = "bm-stage";
    main.classList.add("bm-hidden");
    strip.classList.add("bm-hidden");
    grid.classList.remove("bm-hidden");

    const n = Math.max(1, camTiles.length);
    const portrait = window.innerWidth < 640 && window.innerHeight > window.innerWidth;
    const cols = n === 1 ? 1 : portrait ? (n <= 2 ? 1 : 2) : n <= 4 ? 2 : n <= 9 ? 3 : 4;
    const rows = Math.ceil(n / cols);
    const stageH = Math.max(220, stage.clientHeight - 24);
    const rowH = Math.max(120, Math.floor((stageH - (rows - 1) * 8) / rows));
    grid.style.setProperty("--bm-cols", String(cols));
    grid.style.setProperty("--bm-row-h", `${rowH}px`);
    placeChildren(grid, camTiles.map((c) => c.el));
  }

  _syncTopbar() {
    const titleEl = this.root.querySelector("#bm-top-title");
    const modePill = this.root.querySelector("#bm-mode-pill");
    const lockPill = this.root.querySelector("#bm-lock-pill");
    const connPill = this.root.querySelector("#bm-conn-pill");
    const connTxt = this.root.querySelector("#bm-conn-text");
    const layoutLbl = this.root.querySelector("#bm-layout-lbl");
    if (!titleEl || !this.room) return;
    titleEl.textContent = this.room.title;
    const isSfu = this.transport?.kind === "SFU_LIVEKIT";
    modePill.className = `bm-pill ${isSfu ? "ok" : "warn"}`;
    modePill.textContent = isSfu ? "SFU · LiveKit" : "P2P Mesh";
    lockPill.hidden = !this.room.locked;
    if (this.pollFailures >= 2 || this.networkBanner) {
      connPill.className = "bm-pill bad";
      connTxt.textContent = "Reconnecting";
    } else {
      connPill.className = "bm-pill ok";
      connTxt.textContent = "Connected";
    }
    if (layoutLbl) layoutLbl.textContent = this.layoutMode === "speaker" ? "Speaker" : "Gallery";
  }

  _syncBanners() {
    const box = this.root.querySelector("#bm-banners");
    if (!box) return;
    const items = [];
    if (this.networkBanner) {
      items.push(`<div class="bm-banner bad"><span>${esc(this.networkBanner)}</span></div>`);
    }
    const waitingCount = (this.room?.waiting || []).length;
    const isMod = this.self?.role === "HOST" || this.self?.role === "COHOST";
    if (isMod && waitingCount > 0) {
      items.push(
        `<div class="bm-banner info">
           <span><strong>${waitingCount}</strong> participant${waitingCount > 1 ? "s" : ""} waiting in the Waiting Room.</span>
           <div style="display:flex;gap:6px;">
             <button class="bm-btn sm primary" type="button" data-banner-admit-all="1">Admit All</button>
             <button class="bm-btn sm" type="button" data-banner-open-waiting="1">Review</button>
           </div>
         </div>`,
      );
    }
    box.innerHTML = items.join("");
    box.querySelector("[data-banner-admit-all]")?.addEventListener("click", () => void this._hostAction("admit_all"));
    box.querySelector("[data-banner-open-waiting]")?.addEventListener("click", () => this._toggleDrawer("participants"));
  }

  _syncToolbar() {
    const micBtn = this.root.querySelector("#bm-btn-mic");
    const camBtn = this.root.querySelector("#bm-btn-cam");
    const scrBtn = this.root.querySelector("#bm-btn-screen");
    const partBtn = this.root.querySelector("#bm-btn-participants");
    const chatBtn = this.root.querySelector("#bm-btn-chat");
    const handBtn = this.root.querySelector("#bm-btn-hand");
    const partCount = this.root.querySelector("#bm-count-participants");
    const chatCount = this.root.querySelector("#bm-count-chat");
    if (!micBtn || !this.self) return;

    const micLive = Boolean(this.localMedia.micTrack && this.localMedia.micTrack.readyState === "live" && this.localMedia.micEnabled && !this.self.micMuted);
    micBtn.classList.toggle("off", !micLive);
    micBtn.querySelector(".ico").innerHTML = micLive ? ICONS.micOn : ICONS.micOff;
    micBtn.querySelector(".lbl").textContent = micLive ? "Mute" : "Unmute";

    const camLive = Boolean(this.localMedia.camTrack && this.localMedia.camTrack.readyState === "live" && !this.self.cameraOff);
    camBtn.classList.toggle("off", !camLive);
    camBtn.querySelector(".ico").innerHTML = camLive ? ICONS.camOn : ICONS.camOff;
    camBtn.querySelector(".lbl").textContent = camLive ? "Stop Video" : "Start Video";

    const sharing = Boolean(this.localMedia.screenStream && this.self.screenSharing);
    scrBtn.classList.toggle("active", sharing);
    scrBtn.querySelector(".lbl").textContent = sharing ? "Stop Share" : "Share Screen";

    partBtn.classList.toggle("active", this.drawer === "participants");
    const inCount = (this.room?.participants || []).length;
    const waitCount = (this.room?.waiting || []).length;
    const isMod = this.self.role === "HOST" || this.self.role === "COHOST";
    partCount.textContent = isMod && waitCount > 0 ? `${inCount}+${waitCount}` : String(inCount);
    partCount.classList.toggle("alert", isMod && waitCount > 0);

    chatBtn.classList.toggle("active", this.drawer === "chat");
    chatCount.textContent = String(this.unreadChat);
    chatCount.classList.toggle("bm-hidden", this.unreadChat === 0);

    handBtn.classList.toggle("hand-on", Boolean(this.self.handRaised));
    handBtn.querySelector(".lbl").textContent = this.self.handRaised ? "Lower Hand" : "Raise Hand";
  }

  // -------------------------------------------------------------------------
  // CONTROLS, SIDE DRAWERS & SETTINGS MODAL
  // -------------------------------------------------------------------------
  _bindRoomControls() {
    window.addEventListener("resize", (this._onResize = () => this._syncStage()));

    this.root.querySelector("#bm-copy-id-pill")?.addEventListener("click", () => void this._copyInvite());
    this.root.querySelector("#bm-layout-btn")?.addEventListener("click", () => {
      this.layoutMode = this.layoutMode === "speaker" ? "gallery" : "speaker";
      this._syncTopbar();
      this._syncStage();
    });

    this.root.querySelector("#bm-btn-mic")?.addEventListener("click", async () => {
      this.audioLevels.ensureContext();
      this.audioLevels.resume();
      const privileged = this.self.role !== "PARTICIPANT";
      const currentlyMuted = !this.localMedia.micTrack || !this.localMedia.micEnabled || this.self.micMuted;
      if (currentlyMuted) {
        if (!privileged && this.room && !this.room.permissions.allowUnmute) {
          this.toast("The host has disabled participant unmuting.", true);
          return;
        }
        if (!this.localMedia.micTrack || this.localMedia.micTrack.readyState !== "live") {
          await this.localMedia.startMic();
          if (!this.localMedia.micTrack) {
            this.toast(this.localMedia.micError || "Microphone unavailable.", true);
            return;
          }
          await this.transport?.setMicTrack(this.localMedia.micTrack);
          this.audioLevels.track(this.self.id, this.localMedia.micTrack);
        }
        this.localMedia.setMicEnabled(true);
        await this.transport?.setMicEnabled?.(true);
        await this._patchSelf({ micMuted: false });
      } else {
        this.localMedia.setMicEnabled(false);
        await this.transport?.setMicEnabled?.(false);
        await this._patchSelf({ micMuted: true });
      }
      this._syncToolbar();
      this._syncStage();
    });

    this.root.querySelector("#bm-btn-cam")?.addEventListener("click", async () => {
      const privileged = this.self.role !== "PARTICIPANT";
      const camLive = Boolean(this.localMedia.camTrack && this.localMedia.camTrack.readyState === "live" && !this.self.cameraOff);
      if (!camLive) {
        if (!privileged && this.room && !this.room.permissions.allowCamera) {
          this.toast("The host has disabled participant cameras.", true);
          return;
        }
        await this.localMedia.startCamera();
        if (!this.localMedia.camTrack) {
          this.toast(this.localMedia.camError || "Camera unavailable.", true);
          this._syncStage();
          return;
        }
        await this.transport?.setCameraTrack(this.localMedia.camTrack);
        await this._patchSelf({ cameraOff: false });
      } else {
        this.localMedia.stopCamera();
        await this.transport?.setCameraTrack(null);
        await this._patchSelf({ cameraOff: true });
      }
      this._syncToolbar();
      this._syncStage();
    });

    this.root.querySelector("#bm-btn-flip")?.addEventListener("click", async () => {
      const track = await this.localMedia.flipCamera();
      if (track) {
        await this.transport?.setCameraTrack(track);
        await this._patchSelf({ cameraOff: false });
      } else if (this.localMedia.camError) {
        this.toast(this.localMedia.camError, true);
      }
      this._syncStage();
    });

    this.root.querySelector("#bm-btn-screen")?.addEventListener("click", async () => {
      if (this.localMedia.screenStream && this.self.screenSharing) {
        await this._stopScreenShare(true);
        return;
      }
      const privileged = this.self.role !== "PARTICIPANT";
      if (!privileged && this.room && !this.room.permissions.allowScreenShare) {
        this.toast("The host has disabled participant screen sharing.", true);
        return;
      }
      const other = (this.room?.participants || []).find((p) => p.id !== this.self.id && p.screenSharing);
      if (other) {
        this.toast(`${other.name} is already sharing their screen.`, true);
        return;
      }
      try {
        const stream = await this.localMedia.startScreen();
        const patched = await this._patchSelf({ screenSharing: true });
        if (!patched) {
          this.localMedia.stopScreen();
          return;
        }
        await this.transport?.startScreen(stream);
        this._syncToolbar();
        this._syncStage();
      } catch (err) {
        if (err?.name === "NotAllowedError") {
          this.toast("Screen share cancelled.");
        } else {
          this.toast(err?.message || describeMediaError(err, "Screen sharing"), true);
        }
      }
    });

    this.root.querySelector("#bm-btn-participants")?.addEventListener("click", () => this._toggleDrawer("participants"));
    this.root.querySelector("#bm-btn-chat")?.addEventListener("click", () => this._toggleDrawer("chat"));
    this.root.querySelector("#bm-btn-hand")?.addEventListener("click", async () => {
      await this._patchSelf({ handRaised: !this.self.handRaised });
      this._syncToolbar();
      this._syncStage();
    });
    this.root.querySelector("#bm-btn-settings")?.addEventListener("click", () => void this._openSettingsModal());
    this.root.querySelector("#bm-btn-leave")?.addEventListener("click", () => this._handleLeaveClick());
  }

  async _stopScreenShare(notifyServer = true) {
    this.localMedia.stopScreen();
    await this.transport?.stopScreen();
    if (notifyServer) await this._patchSelf({ screenSharing: false });
    this._syncToolbar();
    this._syncStage();
  }

  async _patchSelf(patch) {
    try {
      const res = await liveFetch(`/api/omniverse/boardroom/live/rooms/${encodeURIComponent(this.meetingId)}/self`, {
        method: "POST",
        sessionToken: this.sessionToken,
        body: patch,
      });
      this.self = res.participant;
      this.room = res.room;
      return true;
    } catch (err) {
      this.toast(err.message, true);
      return false;
    }
  }

  async _hostAction(action, targetParticipantId, extra = {}) {
    try {
      const res = await liveFetch(`/api/omniverse/boardroom/live/rooms/${encodeURIComponent(this.meetingId)}/host`, {
        method: "POST",
        sessionToken: this.sessionToken,
        body: { action, targetParticipantId, ...extra },
      });
      this.room = res.room;
      if (action === "end") {
        this.closeAndNotify();
        return;
      }
      this._syncTopbar();
      this._syncBanners();
      this._syncStage();
      if (this.drawer === "participants") this._renderSidePanel();
    } catch (err) {
      this.toast(err.message, true);
    }
  }

  async _copyInvite() {
    let token = this.inviteToken;
    if (!token && !this.standalone) {
      try {
        const res = await liveFetch(`/api/omniverse/boardroom/live/rooms/${encodeURIComponent(this.meetingId)}/invite`);
        token = res.inviteToken;
        this.inviteToken = token;
      } catch {}
    }
    const text = token ? buildGuestInviteUrl(this.meetingId, token) : this.meetingId;
    try {
      await navigator.clipboard.writeText(text);
      this.toast(token ? "Secure invitation link copied to clipboard." : `Meeting ID ${this.meetingId} copied.`);
    } catch {
      this.toast(`Invite link: ${text}`);
    }
  }

  _toggleDrawer(which) {
    const panel = this.root.querySelector("#bm-side-panel");
    if (!panel) return;
    if (this.drawer === which) {
      this.drawer = null;
      panel.classList.add("bm-hidden");
    } else {
      this.drawer = which;
      if (which === "chat") this.unreadChat = 0;
      panel.classList.remove("bm-hidden");
      this._renderSidePanel();
    }
    this._syncToolbar();
    setTimeout(() => this._syncStage(), 20);
  }

  _renderSidePanel() {
    const panel = this.root.querySelector("#bm-side-panel");
    if (!panel || !this.drawer || !this.room) return;
    const isMod = this.self?.role === "HOST" || this.self?.role === "COHOST";
    const isHost = this.self?.role === "HOST";

    if (this.drawer === "participants") {
      const waiting = this.room.waiting || [];
      const list = [...(this.room.participants || [])].sort((a, b) => {
        if (a.handRaised !== b.handRaised) return a.handRaised ? -1 : 1;
        if (a.role !== b.role) return a.role === "HOST" ? -1 : b.role === "HOST" ? 1 : 0;
        return a.joinedAt - b.joinedAt;
      });
      const inviteUrl = this.inviteToken ? buildGuestInviteUrl(this.meetingId, this.inviteToken) : "";
      panel.innerHTML = `
        <div class="bm-panel-head">
          <span>Participants (${list.length})</span>
          <button class="bm-icon-btn" type="button" id="bm-panel-close" aria-label="Close panel">${ICONS.close}</button>
        </div>
        <div class="bm-panel-body">
          ${
            isMod && waiting.length > 0
              ? `<div class="bm-section-label">Waiting Room (${waiting.length})</div>
                 ${waiting
                   .map(
                     (w) => `
                   <div class="bm-person">
                     <div class="bm-avatar">${esc(initialsOf(w.name))}</div>
                     <div class="bm-person-name">${esc(w.name)}</div>
                     <div class="bm-person-actions">
                       <button class="bm-btn sm primary" type="button" data-p-admit="${esc(w.id)}">Admit</button>
                       <button class="bm-btn sm danger" type="button" data-p-deny="${esc(w.id)}">Reject</button>
                     </div>
                   </div>`,
                   )
                   .join("")}`
              : ""
          }
          <div class="bm-section-label">In Meeting (${list.length})</div>
          ${list
            .map((p) => {
              const canModTarget = isMod && p.id !== this.self.id && p.role !== "HOST" && !(this.self.role === "COHOST" && p.role === "COHOST");
              return `
                <div class="bm-person">
                  <div class="bm-avatar">${esc(initialsOf(p.name))}</div>
                  <div style="flex:1;min-width:0;">
                    <div class="bm-person-name">${esc(p.name)}${p.id === this.self.id ? " (You)" : ""} ${p.handRaised ? "✋" : ""}</div>
                    <div class="bm-person-sub">${esc(p.role)}${p.screenSharing ? " · Sharing screen" : ""}${p.connection !== "CONNECTED" ? ` · ${esc(p.connection)}` : ""}</div>
                  </div>
                  <div class="bm-person-icons">
                    <span class="${p.micMuted ? "off" : ""}">${p.micMuted ? ICONS.micOff : ICONS.micOn}</span>
                    <span class="${p.cameraOff ? "off" : ""}">${p.cameraOff ? ICONS.camOff : ICONS.camOn}</span>
                  </div>
                  ${
                    canModTarget
                      ? `<div class="bm-person-actions">
                           ${!p.micMuted ? `<button class="bm-btn sm" type="button" data-p-mute="${esc(p.id)}">Mute</button>` : ""}
                           ${p.handRaised ? `<button class="bm-btn sm" type="button" data-p-lower="${esc(p.id)}">Lower</button>` : ""}
                           ${
                             isHost
                               ? p.role === "COHOST"
                                 ? `<button class="bm-btn sm" type="button" data-p-uncohost="${esc(p.id)}">-CoHost</button>`
                                 : `<button class="bm-btn sm" type="button" data-p-cohost="${esc(p.id)}">+CoHost</button>`
                               : ""
                           }
                           <button class="bm-btn sm ghost-danger" type="button" data-p-remove="${esc(p.id)}">Remove</button>
                         </div>`
                      : ""
                  }
                </div>`;
            })
            .join("")}
        </div>
        <div class="bm-panel-foot">
          ${
            inviteUrl
              ? `<div class="bm-invite">
                   <input type="text" readonly value="${esc(inviteUrl)}" aria-label="Guest Invitation Link" />
                   <button class="bm-btn sm primary" type="button" id="bm-copy-invite-btn">Copy Invite</button>
                 </div>`
              : `<button class="bm-btn sm" type="button" id="bm-copy-invite-btn">Copy Invitation Link</button>`
          }
          ${
            isMod
              ? `<div style="display:flex;gap:6px;flex-wrap:wrap;">
                   <button class="bm-btn sm" type="button" id="bm-mute-all-btn">Mute All</button>
                   <button class="bm-btn sm" type="button" id="bm-lock-toggle-btn">${this.room.locked ? "Unlock Meeting" : "Lock Meeting"}</button>
                   ${!this.standalone && isHost ? `<button class="bm-btn sm" type="button" id="bm-rotate-invite-btn">Rotate Link</button>` : ""}
                 </div>`
              : ""
          }
        </div>
      `;
      panel.querySelector("#bm-panel-close")?.addEventListener("click", () => this._toggleDrawer("participants"));
      panel.querySelector("#bm-copy-invite-btn")?.addEventListener("click", () => void this._copyInvite());
      panel.querySelector("#bm-mute-all-btn")?.addEventListener("click", () => void this._hostAction("mute_all"));
      panel.querySelector("#bm-lock-toggle-btn")?.addEventListener("click", () => void this._hostAction(this.room.locked ? "unlock" : "lock"));
      panel.querySelector("#bm-rotate-invite-btn")?.addEventListener("click", async () => {
        try {
          const r = await liveFetch(`/api/omniverse/boardroom/live/rooms/${encodeURIComponent(this.meetingId)}/rotate-invite`, { method: "POST" });
          this.inviteToken = r.inviteToken;
          this.toast("New invitation link generated; old link invalidated.");
          this._renderSidePanel();
        } catch (err) {
          this.toast(err.message, true);
        }
      });
      panel.querySelectorAll("[data-p-admit]").forEach((b) => b.addEventListener("click", () => void this._hostAction("admit", b.dataset.pAdmit)));
      panel.querySelectorAll("[data-p-deny]").forEach((b) => b.addEventListener("click", () => void this._hostAction("deny", b.dataset.pDeny)));
      panel.querySelectorAll("[data-p-mute]").forEach((b) => b.addEventListener("click", () => void this._hostAction("mute", b.dataset.pMute)));
      panel.querySelectorAll("[data-p-lower]").forEach((b) => b.addEventListener("click", () => void this._hostAction("lower_hand", b.dataset.pLower)));
      panel.querySelectorAll("[data-p-cohost]").forEach((b) => b.addEventListener("click", () => void this._hostAction("make_cohost", b.dataset.pCohost)));
      panel.querySelectorAll("[data-p-uncohost]").forEach((b) => b.addEventListener("click", () => void this._hostAction("revoke_cohost", b.dataset.pUncohost)));
      panel.querySelectorAll("[data-p-remove]").forEach((b) => b.addEventListener("click", () => void this._hostAction("remove", b.dataset.pRemove)));
      return;
    }

    // Chat drawer
    const canChat = isMod || this.room.permissions.allowChat;
    panel.innerHTML = `
      <div class="bm-panel-head">
        <span>Meeting Chat</span>
        <button class="bm-icon-btn" type="button" id="bm-panel-close" aria-label="Close chat">${ICONS.close}</button>
      </div>
      <div class="bm-panel-body" id="bm-chat-scroll">
        <div class="bm-chat-list" id="bm-chat-list"></div>
      </div>
      <div class="bm-panel-foot">
        ${
          isMod
            ? `<form class="bm-chat-form" id="bm-announce-form">
                 <input type="text" name="announce" placeholder="Send host announcement…" maxlength="600" />
                 <button class="bm-btn sm" type="submit">Announce</button>
               </form>`
            : ""
        }
        <form class="bm-chat-form" id="bm-chat-form">
          <input type="text" name="text" placeholder="${canChat ? "Message everyone in meeting…" : "Chat disabled by host"}" maxlength="600" ${canChat ? "" : "disabled"} required />
          <button class="bm-btn primary" type="submit" ${canChat ? "" : "disabled"}>Send</button>
        </form>
      </div>
    `;
    panel.querySelector("#bm-panel-close")?.addEventListener("click", () => this._toggleDrawer("chat"));
    this._renderChatMessages();

    panel.querySelector("#bm-chat-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = e.currentTarget.elements.namedItem("text");
      const text = String(input.value || "").trim();
      if (!text) return;
      input.value = "";
      try {
        const res = await liveFetch(`/api/omniverse/boardroom/live/rooms/${encodeURIComponent(this.meetingId)}/chat`, {
          method: "POST",
          sessionToken: this.sessionToken,
          body: { text },
        });
        if (res.message) this._mergeChat([res.message], false);
      } catch (err) {
        this.toast(err.message, true);
      }
    });
    panel.querySelector("#bm-announce-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = e.currentTarget.elements.namedItem("announce");
      const text = String(input.value || "").trim();
      if (!text) return;
      input.value = "";
      await this._hostAction("announce", undefined, { text });
    });
  }

  _renderChatMessages() {
    const list = this.root.querySelector("#bm-chat-list");
    const scroll = this.root.querySelector("#bm-chat-scroll");
    if (!list) return;
    if (this.chatMessages.length === 0) {
      list.innerHTML = `<div class="bm-note">No messages yet. Messages are visible only to admitted participants.</div>`;
      return;
    }
    list.innerHTML = this.chatMessages
      .map((m) => {
        if (m.kind === "system") {
          return `<div class="bm-msg system">${esc(m.text)} · ${esc(fmtChatTime(m.timestamp))}</div>`;
        }
        return `
          <div class="bm-msg ${m.kind === "announcement" ? "announcement" : ""}">
            <div class="bm-msg-head">
              <span class="bm-msg-name">${esc(m.senderName)}${m.participantId === this.self?.id ? " (You)" : ""}</span>
              <span class="bm-msg-time">${esc(fmtChatTime(m.timestamp))}</span>
            </div>
            <div>${esc(m.text)}</div>
          </div>`;
      })
      .join("");
    if (scroll) scroll.scrollTop = scroll.scrollHeight;
  }

  async _openSettingsModal() {
    const backdrop = this.root.querySelector("#bm-modal-backdrop");
    if (!backdrop) return;
    const devs = await listMediaDevices();
    const stats = (await this.transport?.getStats?.()) || [];
    const cfg = await liveFetch("/api/omniverse/boardroom/live/config").catch(() => null);
    const isMod = this.self?.role === "HOST" || this.self?.role === "COHOST";
    const perms = this.room?.permissions || { allowChat: true, allowScreenShare: true, allowUnmute: true, allowCamera: true };

    backdrop.classList.remove("bm-hidden");
    backdrop.innerHTML = `
      <div class="bm-modal" role="dialog" aria-modal="true" aria-label="Meeting Settings">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <h3>Meeting &amp; Audio/Video Settings</h3>
          <button class="bm-icon-btn" type="button" id="bm-settings-close">${ICONS.close}</button>
        </div>

        <label>Camera
          <select id="bm-set-cam">
            ${devs.videoinput.length ? devs.videoinput.map((d) => `<option value="${esc(d.deviceId)}" ${d.deviceId === this.localMedia.camDeviceId ? "selected" : ""}>${esc(d.label)}</option>`).join("") : `<option value="">No camera detected</option>`}
          </select>
        </label>

        <label>Microphone
          <select id="bm-set-mic">
            ${devs.audioinput.length ? devs.audioinput.map((d) => `<option value="${esc(d.deviceId)}" ${d.deviceId === this.localMedia.micDeviceId ? "selected" : ""}>${esc(d.label)}</option>`).join("") : `<option value="">No microphone detected</option>`}
          </select>
        </label>

        <label>Speaker Output
          ${
            mediaCaps.setSinkId && devs.audiooutput.length
              ? `<select id="bm-set-spk">
                   ${devs.audiooutput.map((d) => `<option value="${esc(d.deviceId)}" ${d.deviceId === this.speakerDeviceId ? "selected" : ""}>${esc(d.label)}</option>`).join("")}
                 </select>`
              : `<div class="bm-note">Speaker selection is controlled by your OS / iPhone Control Centre (AirPlay) in this browser.</div>`
          }
        </label>

        <label>Stage Layout
          <select id="bm-set-layout">
            <option value="auto" ${this.layoutMode === "auto" ? "selected" : ""}>Auto (Gallery + Auto Presentation)</option>
            <option value="gallery" ${this.layoutMode === "gallery" ? "selected" : ""}>Gallery Grid</option>
            <option value="speaker" ${this.layoutMode === "speaker" ? "selected" : ""}>Active Speaker Focus</option>
          </select>
        </label>

        ${
          mediaCaps.isIOS
            ? `<div class="bm-note warn">iPhone / iPad note: Live camera, microphone, speaker audio, chat, raise-hand, and viewing shared screens work natively in Safari. Outbound browser screen capture (<code>getDisplayMedia</code>) is not supported by iOS Safari — share screens from a desktop browser.</div>`
            : ""
        }

        ${
          isMod
            ? `<div class="bm-section-label">Host Participant Permissions</div>
               <label class="bm-toggle-row"><span>Lock meeting (block new joins)</span><input type="checkbox" id="bm-perm-lock" ${this.room?.locked ? "checked" : ""} /></label>
               <label class="bm-toggle-row"><span>Allow participant chat</span><input type="checkbox" id="bm-perm-chat" ${perms.allowChat ? "checked" : ""} /></label>
               <label class="bm-toggle-row"><span>Allow participant screen sharing</span><input type="checkbox" id="bm-perm-screen" ${perms.allowScreenShare ? "checked" : ""} /></label>
               <label class="bm-toggle-row"><span>Allow participants to unmute</span><input type="checkbox" id="bm-perm-unmute" ${perms.allowUnmute ? "checked" : ""} /></label>
               <label class="bm-toggle-row"><span>Allow participant cameras</span><input type="checkbox" id="bm-perm-cam" ${perms.allowCamera ? "checked" : ""} /></label>`
            : ""
        }

        <div class="bm-section-label">Live Media &amp; Security Diagnostics</div>
        <div class="bm-kv">
          <span>Active Transport</span><span>${esc(this.transport?.kind || "NONE")}</span>
          <span>SFU Server</span><span>${esc(cfg?.sfu?.status || "NOT_CONFIGURED")}${cfg?.sfu?.url ? ` (${esc(cfg.sfu.url)})` : ""}</span>
          <span>TURN Relay (coturn)</span><span>${esc(cfg?.turn?.status || "NOT_CONFIGURED")}</span>
          <span>Recording</span><span>DISABLED (No streams recorded)</span>
          <span>Active Peer Links</span><span>${stats.length === 0 ? "0 remote peers" : esc(stats.map((s) => `${s.state}${s.rttMs != null ? ` (${s.rttMs}ms)` : ""}`).join(", "))}</span>
        </div>
      </div>
    `;

    const close = () => {
      backdrop.classList.add("bm-hidden");
      backdrop.innerHTML = "";
    };
    backdrop.querySelector("#bm-settings-close")?.addEventListener("click", close);
    backdrop.addEventListener("click", (ev) => {
      if (ev.target === backdrop) close();
    });

    backdrop.querySelector("#bm-set-cam")?.addEventListener("change", async (ev) => {
      const track = await this.localMedia.switchCamera(ev.target.value);
      if (track) await this.transport?.setCameraTrack(track);
      this._syncStage();
    });
    backdrop.querySelector("#bm-set-mic")?.addEventListener("change", async (ev) => {
      const track = await this.localMedia.switchMic(ev.target.value);
      if (track) {
        await this.transport?.setMicTrack(track);
        this.audioLevels.track(this.self.id, track);
      }
    });
    backdrop.querySelector("#bm-set-spk")?.addEventListener("change", (ev) => {
      this.speakerDeviceId = ev.target.value;
      for (const el of this.remoteAudioEls.values()) {
        if (typeof el.setSinkId === "function") void el.setSinkId(this.speakerDeviceId).catch(() => {});
      }
    });
    backdrop.querySelector("#bm-set-layout")?.addEventListener("change", (ev) => {
      this.layoutMode = ev.target.value;
      this._syncTopbar();
      this._syncStage();
    });

    const syncPerms = () => {
      void this._hostAction("set_permissions", undefined, {
        permissions: {
          allowChat: backdrop.querySelector("#bm-perm-chat")?.checked,
          allowScreenShare: backdrop.querySelector("#bm-perm-screen")?.checked,
          allowUnmute: backdrop.querySelector("#bm-perm-unmute")?.checked,
          allowCamera: backdrop.querySelector("#bm-perm-cam")?.checked,
        },
      });
    };
    backdrop.querySelector("#bm-perm-lock")?.addEventListener("change", (ev) => void this._hostAction(ev.target.checked ? "lock" : "unlock"));
    for (const id of ["#bm-perm-chat", "#bm-perm-screen", "#bm-perm-unmute", "#bm-perm-cam"]) {
      backdrop.querySelector(id)?.addEventListener("change", syncPerms);
    }
  }

  _handleLeaveClick() {
    const pop = this.root.querySelector("#bm-leave-popover");
    if (this.self?.role !== "HOST" || !pop) {
      void this._leaveRoom();
      return;
    }
    this.leavePopoverOpen = !this.leavePopoverOpen;
    pop.classList.toggle("bm-hidden", !this.leavePopoverOpen);
    if (!this.leavePopoverOpen) return;
    pop.innerHTML = `
      <button class="bm-btn danger" type="button" id="bm-end-all-btn">End Meeting for All</button>
      <button class="bm-btn" type="button" id="bm-leave-self-btn">Leave Meeting</button>
      <button class="bm-btn sm" type="button" id="bm-leave-cancel-btn">Cancel</button>
    `;
    pop.querySelector("#bm-end-all-btn")?.addEventListener("click", () => void this._hostAction("end"));
    pop.querySelector("#bm-leave-self-btn")?.addEventListener("click", () => void this._leaveRoom());
    pop.querySelector("#bm-leave-cancel-btn")?.addEventListener("click", () => {
      this.leavePopoverOpen = false;
      pop.classList.add("bm-hidden");
    });
  }

  async _leaveRoom() {
    if (this.sessionToken && this.meetingId) {
      await liveFetch(`/api/omniverse/boardroom/live/rooms/${encodeURIComponent(this.meetingId)}/self`, {
        method: "POST",
        sessionToken: this.sessionToken,
        body: { leave: true },
      }).catch(() => {});
    }
    this.closeAndNotify();
  }

  _stopMediaOnly() {
    if (this.pollTimer) clearInterval(this.pollTimer);
    if (this.uiTickTimer) clearInterval(this.uiTickTimer);
    if (this.levelTimer) clearInterval(this.levelTimer);
    this.pollTimer = null;
    this.uiTickTimer = null;
    this.levelTimer = null;
    this.transport?.close();
    this.transport = null;
    this.localMedia.stopAll();
    this.audioLevels.close();
    for (const el of this.remoteAudioEls.values()) {
      el.srcObject = null;
      el.remove();
    }
    this.remoteAudioEls.clear();
  }

  closeAndNotify() {
    const cb = this.onClosed;
    this.destroy();
    if (activeSession === this) activeSession = null;
    cb();
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this._onResize) window.removeEventListener("resize", this._onResize);
    this._stopMediaOnly();
    this.root.remove();
  }
}

export function launchBoardroomZoomSession(opts) {
  closeActiveBoardroomSession();
  activeSession = new BoardroomZoomSession(opts);
  void activeSession.start();
  return activeSession;
}
