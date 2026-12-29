/**
 * OMNIVERSE BOARDROOM LIVE — real browser media + transports.
 *
 * - LocalMedia:      navigator.mediaDevices.getUserMedia / getDisplayMedia (real devices only).
 * - MeshTransport:   RTCPeerConnection per remote participant using the W3C "perfect negotiation"
 *                    pattern, signalled through the authenticated OMNIVERSE server.
 *                    Honest scope: 1:1 and very small groups.
 * - LiveKitTransport: open-source LiveKit SFU via the official livekit-client SDK (served locally).
 *
 * Nothing here fabricates media. If a device is unavailable the UI is told exactly why.
 */

export class Emitter {
  constructor() {
    this._handlers = new Map();
  }
  on(evt, fn) {
    if (!this._handlers.has(evt)) this._handlers.set(evt, new Set());
    this._handlers.get(evt).add(fn);
    return () => this._handlers.get(evt)?.delete(fn);
  }
  emit(evt, data) {
    for (const fn of this._handlers.get(evt) || []) {
      try {
        fn(data);
      } catch (err) {
        console.error(`[boardroom] handler for ${evt} failed`, err);
      }
    }
  }
}

const isIOS =
  typeof navigator !== "undefined" &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

export const mediaCaps = {
  secureContext: typeof window !== "undefined" ? window.isSecureContext : false,
  getUserMedia: !!(typeof navigator !== "undefined" && navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
  getDisplayMedia: !!(typeof navigator !== "undefined" && navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia),
  setSinkId: typeof HTMLMediaElement !== "undefined" && "setSinkId" in HTMLMediaElement.prototype,
  isIOS,
  isMobile: typeof navigator !== "undefined" && (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || isIOS),
  webrtc: typeof RTCPeerConnection !== "undefined",
};

export function describeMediaError(err, kind = "camera/microphone") {
  const name = err && err.name ? err.name : "";
  if (!mediaCaps.secureContext) return `Browser blocked ${kind}: page must be opened over HTTPS (or localhost).`;
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return `Permission denied for ${kind}. Allow access in your browser/site settings and try again.`;
    case "NotFoundError":
    case "DevicesNotFoundError":
      return `No ${kind} device was found on this device.`;
    case "NotReadableError":
    case "TrackStartError":
      return `${kind} is in use by another application or blocked by the operating system.`;
    case "OverconstrainedError":
      return `The selected ${kind} is not available.`;
    case "SecurityError":
      return `Browser security settings blocked ${kind} (HTTPS required).`;
    case "AbortError":
      return `${kind} start was interrupted. Try again.`;
    default:
      return `${kind} unavailable${err && err.message ? `: ${err.message}` : "."}`;
  }
}

export async function listMediaDevices() {
  if (!navigator.mediaDevices?.enumerateDevices) return { audioinput: [], videoinput: [], audiooutput: [] };
  const devices = await navigator.mediaDevices.enumerateDevices();
  const out = { audioinput: [], videoinput: [], audiooutput: [] };
  for (const d of devices) {
    if (out[d.kind]) out[d.kind].push({ deviceId: d.deviceId, label: d.label || `${d.kind} ${out[d.kind].length + 1}` });
  }
  return out;
}

/** Owns the participant's REAL local tracks. */
export class LocalMedia extends Emitter {
  constructor() {
    super();
    this.camTrack = null;
    this.micTrack = null;
    this.screenStream = null;
    this.camDeviceId = null;
    this.micDeviceId = null;
    this.facingMode = "user";
    this.camError = null;
    this.micError = null;
    this.micEnabled = true;
  }

  _videoConstraints() {
    const c = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24, max: 30 } };
    if (this.camDeviceId) c.deviceId = { exact: this.camDeviceId };
    else c.facingMode = this.facingMode;
    return c;
  }

  _audioConstraints() {
    const c = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
    if (this.micDeviceId) c.deviceId = { exact: this.micDeviceId };
    return c;
  }

  /** Requests camera + microphone. Only called after the user presses a button. */
  async acquire({ video = true, audio = true } = {}) {
    if (!mediaCaps.getUserMedia) {
      const msg = mediaCaps.secureContext
        ? "This browser does not support camera/microphone access."
        : "Camera/microphone require HTTPS (or localhost). Open the meeting over a secure https:// link.";
      if (video) this.camError = msg;
      if (audio) this.micError = msg;
      this.emit("change");
      return;
    }
    if (video && audio) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: this._videoConstraints(), audio: this._audioConstraints() });
        this._setCam(s.getVideoTracks()[0] || null);
        this._setMic(s.getAudioTracks()[0] || null);
        this.camError = null;
        this.micError = null;
        this.emit("change");
        return;
      } catch {
        // Fall through: try each device separately so one failure does not block the other.
      }
    }
    if (audio) await this.startMic();
    if (video) await this.startCamera();
  }

  _setCam(track) {
    if (this.camTrack && this.camTrack !== track) this.camTrack.stop();
    this.camTrack = track;
    if (track) {
      const s = track.getSettings ? track.getSettings() : {};
      if (s.deviceId) this.camDeviceId = s.deviceId;
      if (s.facingMode) this.facingMode = s.facingMode;
      track.addEventListener("ended", () => {
        if (this.camTrack === track) {
          this.camTrack = null;
          this.camError = "Camera stopped (device disconnected or permission revoked).";
          this.emit("change");
          this.emit("camera-ended");
        }
      });
    }
  }

  _setMic(track) {
    if (this.micTrack && this.micTrack !== track) this.micTrack.stop();
    this.micTrack = track;
    if (track) {
      track.enabled = this.micEnabled;
      const s = track.getSettings ? track.getSettings() : {};
      if (s.deviceId) this.micDeviceId = s.deviceId;
      track.addEventListener("ended", () => {
        if (this.micTrack === track) {
          this.micTrack = null;
          this.micError = "Microphone stopped (device disconnected or permission revoked).";
          this.emit("change");
          this.emit("mic-ended");
        }
      });
    }
  }

  async startCamera() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: this._videoConstraints() });
      this._setCam(s.getVideoTracks()[0] || null);
      this.camError = null;
    } catch (err) {
      if (this.camDeviceId && err && err.name === "OverconstrainedError") {
        this.camDeviceId = null;
        return this.startCamera();
      }
      this.camError = describeMediaError(err, "Camera");
      this._setCam(null);
    }
    this.emit("change");
    return this.camTrack;
  }

  stopCamera() {
    if (this.camTrack) this.camTrack.stop();
    this.camTrack = null;
    this.emit("change");
  }

  async startMic() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: this._audioConstraints() });
      this._setMic(s.getAudioTracks()[0] || null);
      this.micError = null;
    } catch (err) {
      if (this.micDeviceId && err && err.name === "OverconstrainedError") {
        this.micDeviceId = null;
        return this.startMic();
      }
      this.micError = describeMediaError(err, "Microphone");
      this._setMic(null);
    }
    this.emit("change");
    return this.micTrack;
  }

  setMicEnabled(enabled) {
    this.micEnabled = !!enabled;
    if (this.micTrack) this.micTrack.enabled = this.micEnabled;
    this.emit("change");
  }

  async switchCamera(deviceId) {
    this.camDeviceId = deviceId || null;
    const hadCam = !!this.camTrack;
    if (this.camTrack) this.camTrack.stop();
    this.camTrack = null;
    if (hadCam) await this.startCamera();
    return this.camTrack;
  }

  /** Front/back camera flip for phones. */
  async flipCamera() {
    this.facingMode = this.facingMode === "user" ? "environment" : "user";
    this.camDeviceId = null;
    if (this.camTrack) this.camTrack.stop();
    this.camTrack = null;
    await this.startCamera();
    return this.camTrack;
  }

  async switchMic(deviceId) {
    this.micDeviceId = deviceId || null;
    if (this.micTrack) this.micTrack.stop();
    this.micTrack = null;
    await this.startMic();
    return this.micTrack;
  }

  async startScreen() {
    if (!mediaCaps.getDisplayMedia) {
      throw Object.assign(new Error(
        mediaCaps.isIOS
          ? "Screen sharing is not supported by iPhone/iPad web browsers."
          : "Screen sharing is not supported by this browser.",
      ), { name: "NotSupportedError" });
    }
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: 15, max: 30 } },
      audio: true,
    });
    this.screenStream = stream;
    const v = stream.getVideoTracks()[0];
    if (v) {
      try {
        v.contentHint = "detail";
      } catch {}
      v.addEventListener("ended", () => {
        if (this.screenStream === stream) {
          this.screenStream = null;
          this.emit("screen-ended");
          this.emit("change");
        }
      });
    }
    this.emit("change");
    return stream;
  }

  stopScreen() {
    if (this.screenStream) this.screenStream.getTracks().forEach((t) => t.stop());
    this.screenStream = null;
    this.emit("change");
  }

  stopAll() {
    this.stopScreen();
    if (this.camTrack) this.camTrack.stop();
    if (this.micTrack) this.micTrack.stop();
    this.camTrack = null;
    this.micTrack = null;
  }
}

// ---------------------------------------------------------------------------
// P2P MESH TRANSPORT (perfect negotiation)
// ---------------------------------------------------------------------------

export class MeshTransport extends Emitter {
  constructor({ selfId, iceServers, sendSignal }) {
    super();
    this.kind = "P2P_MESH";
    this.selfId = selfId;
    this.iceServers = iceServers || [];
    this.sendSignal = sendSignal;
    this.peers = new Map();
    this.camStream = new MediaStream();
    this.local = { cam: null, mic: null, screen: null, screenStream: null };
    this.closed = false;
  }

  setIceServers(iceServers) {
    if (Array.isArray(iceServers) && iceServers.length) this.iceServers = iceServers;
  }

  _meta() {
    return { screenStreamId: this.local.screenStream ? this.local.screenStream.id : null };
  }

  _remoteState(pid) {
    const p = this.peers.get(pid);
    return p ? p.remote : null;
  }

  _createPeer(pid) {
    if (this.peers.has(pid)) return this.peers.get(pid);
    const pc = new RTCPeerConnection({ iceServers: this.iceServers, bundlePolicy: "max-bundle" });
    const peer = {
      pid,
      pc,
      polite: this.selfId < pid,
      makingOffer: false,
      ignoreOffer: false,
      hasInitialNegotiation: false,
      initialFallbackTimer: null,
      pendingCandidates: [],
      queue: Promise.resolve(),
      sendChain: Promise.resolve(),
      senders: { audio: null, video: null, screen: null, screenAudio: null },
      remoteScreenStreamId: null,
      remote: { camera: null, mic: null, screen: null, screenAudio: null },
      disconnectTimer: null,
    };
    this.peers.set(pid, peer);

    const enqueueSend = (type, payload) => {
      peer.sendChain = peer.sendChain
        .then(() => (this.closed || !this.peers.has(pid) ? undefined : this.sendSignal(pid, type, payload)))
        .catch(() => {});
      return peer.sendChain;
    };

    const negotiate = () => {
      peer.queue = peer.queue
        .then(async () => {
          if (this.closed || !this.peers.has(pid)) return;
          if (pc.signalingState !== "stable") return;
          try {
            peer.makingOffer = true;
            await pc.setLocalDescription();
            await enqueueSend("offer", { description: pc.localDescription, meta: this._meta() });
          } catch (err) {
            console.warn("[boardroom] negotiation failed", err);
          } finally {
            peer.makingOffer = false;
          }
        })
        .catch(() => {});
    };

    pc.onnegotiationneeded = () => {
      // Avoid 100% initial glare when two peers discover each other simultaneously:
      // the impolite peer sends the initial offer immediately; the polite peer answers it
      // (with a 2.5s fallback in case the impolite peer has not polled yet).
      if (!peer.hasInitialNegotiation && peer.polite) {
        clearTimeout(peer.initialFallbackTimer);
        peer.initialFallbackTimer = setTimeout(() => {
          if (!peer.hasInitialNegotiation && pc.signalingState === "stable") negotiate();
        }, 2500);
        return;
      }
      negotiate();
    };
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) void enqueueSend("ice-candidate", { candidate: candidate.toJSON ? candidate.toJSON() : candidate });
    };
    pc.ontrack = (ev) => {
      const track = ev.track;
      const streamId = ev.streams && ev.streams[0] ? ev.streams[0].id : null;
      const isScreen = !!(streamId && peer.remoteScreenStreamId && streamId === peer.remoteScreenStreamId);
      const kind = track.kind === "audio" ? (isScreen ? "screenAudio" : "mic") : isScreen ? "screen" : "camera";
      peer.remote[kind] = track;
      this.emit("remote-track", { pid, kind, track });
      const clear = () => {
        if (peer.remote[kind] === track) {
          peer.remote[kind] = null;
          this.emit("remote-track", { pid, kind, track: null });
        }
      };
      track.addEventListener("ended", clear);
      if (ev.streams && ev.streams[0]) {
        ev.streams[0].addEventListener("removetrack", (e) => {
          if (e.track === track) clear();
        });
      }
      track.addEventListener("mute", () => this.emit("remote-track-mute", { pid, kind, muted: true }));
      track.addEventListener("unmute", () => this.emit("remote-track-mute", { pid, kind, muted: false }));
    };
    pc.onconnectionstatechange = () => {
      const st = pc.connectionState;
      if (st === "connected") peer.hasInitialNegotiation = true;
      this.emit("peer-state", { pid, state: st });
      if (st === "failed") {
        try {
          pc.restartIce();
        } catch {}
      } else if (st === "disconnected") {
        clearTimeout(peer.disconnectTimer);
        peer.disconnectTimer = setTimeout(() => {
          if (pc.connectionState === "disconnected") {
            try {
              pc.restartIce();
            } catch {}
          }
        }, 4000);
      }
    };

    peer._enqueueSend = enqueueSend;

    // Attach current local tracks.
    if (this.local.mic) peer.senders.audio = pc.addTrack(this.local.mic, this.camStream);
    if (this.local.cam) peer.senders.video = pc.addTrack(this.local.cam, this.camStream);
    if (this.local.screen && this.local.screenStream) {
      peer.senders.screen = pc.addTrack(this.local.screen, this.local.screenStream);
      const sa = this.local.screenStream.getAudioTracks()[0];
      if (sa) peer.senders.screenAudio = pc.addTrack(sa, this.local.screenStream);
    }
    // Ensure we can RECEIVE even if we have no devices.
    if (!peer.senders.audio) pc.addTransceiver("audio", { direction: "recvonly" });
    if (!peer.senders.video) pc.addTransceiver("video", { direction: "recvonly" });
    return peer;
  }

  _closePeer(pid) {
    const peer = this.peers.get(pid);
    if (!peer) return;
    clearTimeout(peer.disconnectTimer);
    clearTimeout(peer.initialFallbackTimer);
    try {
      peer.pc.close();
    } catch {}
    this.peers.delete(pid);
    this.emit("peer-removed", { pid });
  }

  /** Keep peer connections aligned with the server's authoritative participant list. */
  syncParticipants(remoteIds) {
    if (this.closed) return;
    const want = new Set(remoteIds.filter((id) => id && id !== this.selfId));
    for (const pid of Array.from(this.peers.keys())) if (!want.has(pid)) this._closePeer(pid);
    for (const pid of want) if (!this.peers.has(pid)) this._createPeer(pid);
  }

  handleSignal(sig) {
    if (this.closed || !sig || !sig.fromParticipantId) return;
    const peer = this._createPeer(sig.fromParticipantId);
    peer.queue = peer.queue.then(() => this._processSignal(peer, sig)).catch((err) => console.warn("[boardroom] signal error", err));
  }

  async _processSignal(peer, sig) {
    const pc = peer.pc;
    const payload = sig.payload || {};
    if (sig.type === "offer" || sig.type === "answer") {
      const description = payload.description;
      if (!description || !description.type) return;
      if (payload.meta && "screenStreamId" in payload.meta) peer.remoteScreenStreamId = payload.meta.screenStreamId;
      const offerCollision = description.type === "offer" && (peer.makingOffer || pc.signalingState !== "stable");
      peer.ignoreOffer = !peer.polite && offerCollision;
      if (peer.ignoreOffer) return;
      clearTimeout(peer.initialFallbackTimer);
      if (offerCollision && pc.signalingState !== "stable") {
        await pc.setLocalDescription({ type: "rollback" }).catch(() => {});
      }
      await pc.setRemoteDescription(description);
      peer.hasInitialNegotiation = true;
      if (description.type === "offer") {
        await pc.setLocalDescription();
        await peer._enqueueSend("answer", { description: pc.localDescription, meta: this._meta() });
      }
      while (peer.pendingCandidates.length > 0) {
        const cand = peer.pendingCandidates.shift();
        await pc.addIceCandidate(cand).catch(() => {});
      }
    } else if (sig.type === "ice-candidate") {
      if (!payload.candidate) return;
      if (peer.ignoreOffer) return;
      if (!pc.remoteDescription || !pc.remoteDescription.type) {
        peer.pendingCandidates.push(payload.candidate);
        return;
      }
      try {
        await pc.addIceCandidate(payload.candidate);
      } catch (err) {
        console.warn("[boardroom] addIceCandidate failed", err);
      }
    }
  }

  _forEachPeer(fn) {
    for (const peer of this.peers.values()) {
      try {
        fn(peer);
      } catch (err) {
        console.warn("[boardroom] peer update failed", err);
      }
    }
  }

  _upsertSender(peer, slot, track, stream) {
    const existing = peer.senders[slot];
    if (existing) {
      void existing.replaceTrack(track);
      return;
    }
    if (!track) return;
    // Re-use a recvonly transceiver of the same kind if available (avoids extra m-lines).
    const kind = track.kind;
    const tr = peer.pc
      .getTransceivers()
      .find((t) => t.receiver.track && t.receiver.track.kind === kind && t.direction === "recvonly" && !t.sender.track);
    if (tr && slot !== "screen" && slot !== "screenAudio") {
      tr.direction = "sendrecv";
      void tr.sender.replaceTrack(track);
      try {
        tr.sender.setStreams(stream);
      } catch {}
      peer.senders[slot] = tr.sender;
      return;
    }
    peer.senders[slot] = peer.pc.addTrack(track, stream);
  }

  setCameraTrack(track) {
    if (this.local.cam) this.camStream.removeTrack(this.local.cam);
    this.local.cam = track || null;
    if (track) this.camStream.addTrack(track);
    this._forEachPeer((peer) => this._upsertSender(peer, "video", this.local.cam, this.camStream));
  }

  setMicTrack(track) {
    if (this.local.mic) this.camStream.removeTrack(this.local.mic);
    this.local.mic = track || null;
    if (track) this.camStream.addTrack(track);
    this._forEachPeer((peer) => this._upsertSender(peer, "audio", this.local.mic, this.camStream));
  }

  setMicEnabled() {
    // Track.enabled is toggled on the shared MediaStreamTrack by LocalMedia.
  }

  startScreen(stream) {
    this.local.screenStream = stream;
    this.local.screen = stream.getVideoTracks()[0] || null;
    const audio = stream.getAudioTracks()[0] || null;
    this._forEachPeer((peer) => {
      if (this.local.screen) peer.senders.screen = peer.pc.addTrack(this.local.screen, stream);
      if (audio) peer.senders.screenAudio = peer.pc.addTrack(audio, stream);
    });
  }

  stopScreen() {
    this._forEachPeer((peer) => {
      for (const slot of ["screen", "screenAudio"]) {
        if (peer.senders[slot]) {
          try {
            peer.pc.removeTrack(peer.senders[slot]);
          } catch {}
          peer.senders[slot] = null;
        }
      }
    });
    this.local.screen = null;
    this.local.screenStream = null;
  }

  async getStats() {
    const out = [];
    for (const peer of this.peers.values()) {
      let rtt = null;
      let localType = null;
      let remoteType = null;
      try {
        const stats = await peer.pc.getStats();
        stats.forEach((r) => {
          if (r.type === "candidate-pair" && r.state === "succeeded" && r.nominated) {
            rtt = r.currentRoundTripTime != null ? Math.round(r.currentRoundTripTime * 1000) : rtt;
            const l = stats.get(r.localCandidateId);
            const rm = stats.get(r.remoteCandidateId);
            localType = l ? l.candidateType : null;
            remoteType = rm ? rm.candidateType : null;
          }
        });
      } catch {}
      out.push({ pid: peer.pid, state: peer.pc.connectionState, rttMs: rtt, localCandidate: localType, remoteCandidate: remoteType });
    }
    return out;
  }

  close() {
    this.closed = true;
    for (const pid of [...this.peers.keys()]) this._closePeer(pid);
  }
}

// ---------------------------------------------------------------------------
// LIVEKIT SFU TRANSPORT
// ---------------------------------------------------------------------------

function loadScriptOnce(src) {
  if (window.LivekitClient) return Promise.resolve(window.LivekitClient);
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = () => (window.LivekitClient ? resolve(window.LivekitClient) : reject(new Error("LiveKit SDK failed to initialise.")));
    s.onerror = () => reject(new Error("LiveKit SDK could not be loaded."));
    document.head.appendChild(s);
  });
}

export class LiveKitTransport extends Emitter {
  constructor({ selfId }) {
    super();
    this.kind = "SFU_LIVEKIT";
    this.selfId = selfId;
    this.room = null;
    this.LK = null;
    this.pubs = { cam: null, mic: null, screen: null, screenAudio: null };
    this.closed = false;
  }

  _kindOf(source) {
    const S = this.LK.Track.Source;
    if (source === S.Camera) return "camera";
    if (source === S.Microphone) return "mic";
    if (source === S.ScreenShare) return "screen";
    if (source === S.ScreenShareAudio) return "screenAudio";
    return null;
  }

  async connect({ url, token, iceServers }) {
    this.LK = await loadScriptOnce("/vendor/livekit-client.umd.js");
    const LK = this.LK;
    const room = new LK.Room({
      adaptiveStream: false,
      dynacast: true,
      disconnectOnPageLeave: true,
      publishDefaults: { simulcast: true },
    });
    this.room = room;
    const E = LK.RoomEvent;
    room.on(E.TrackSubscribed, (track, pub, participant) => {
      const kind = this._kindOf(pub.source);
      if (!kind) return;
      this.emit("remote-track", { pid: participant.identity, kind, track: track.mediaStreamTrack });
    });
    room.on(E.TrackUnsubscribed, (_track, pub, participant) => {
      const kind = this._kindOf(pub.source);
      if (kind) this.emit("remote-track", { pid: participant.identity, kind, track: null });
    });
    room.on(E.TrackMuted, (pub, participant) => {
      const kind = this._kindOf(pub.source);
      if (participant === room.localParticipant) {
        if (kind === "mic") this.emit("forced-mute", {});
        return;
      }
      if (kind) this.emit("remote-track-mute", { pid: participant.identity, kind, muted: true });
    });
    room.on(E.TrackUnmuted, (pub, participant) => {
      const kind = this._kindOf(pub.source);
      if (participant !== room.localParticipant && kind) this.emit("remote-track-mute", { pid: participant.identity, kind, muted: false });
    });
    room.on(E.ParticipantDisconnected, (participant) => this.emit("peer-removed", { pid: participant.identity }));
    room.on(E.ParticipantConnected, (participant) => this.emit("peer-state", { pid: participant.identity, state: "connected" }));
    room.on(E.Reconnecting, () => this.emit("transport-state", { state: "reconnecting" }));
    room.on(E.Reconnected, () => this.emit("transport-state", { state: "connected" }));
    room.on(E.Disconnected, (reason) => {
      if (this.closed) return;
      const R = LK.DisconnectReason || {};
      if (reason === R.PARTICIPANT_REMOVED) this.emit("transport-state", { state: "removed" });
      else if (reason === R.ROOM_DELETED) this.emit("transport-state", { state: "ended" });
      else this.emit("transport-state", { state: "disconnected" });
    });
    await room.connect(url, token, { autoSubscribe: true, rtcConfig: iceServers && iceServers.length ? { iceServers } : undefined });
    this.emit("transport-state", { state: "connected" });
    // Existing remote tracks already subscribed are delivered via TrackSubscribed.
  }

  async _publish(slot, track, source, opts = {}) {
    if (!this.room || !track) return null;
    const pub = await this.room.localParticipant.publishTrack(track, { source, ...opts });
    this.pubs[slot] = pub;
    return pub;
  }

  async _unpublish(slot) {
    const pub = this.pubs[slot];
    this.pubs[slot] = null;
    if (pub && pub.track && this.room) {
      try {
        await this.room.localParticipant.unpublishTrack(pub.track, false);
      } catch {}
    }
  }

  async setCameraTrack(track) {
    await this._unpublish("cam");
    if (track) await this._publish("cam", track, this.LK.Track.Source.Camera, { simulcast: true });
  }

  async setMicTrack(track) {
    await this._unpublish("mic");
    if (track) await this._publish("mic", track, this.LK.Track.Source.Microphone);
  }

  async setMicEnabled(enabled) {
    const pub = this.pubs.mic;
    if (!pub || !pub.track) return;
    try {
      if (enabled) await pub.track.unmute();
      else await pub.track.mute();
    } catch {}
  }

  async startScreen(stream) {
    const v = stream.getVideoTracks()[0];
    const a = stream.getAudioTracks()[0];
    if (v) await this._publish("screen", v, this.LK.Track.Source.ScreenShare, { simulcast: false });
    if (a) await this._publish("screenAudio", a, this.LK.Track.Source.ScreenShareAudio);
  }

  async stopScreen() {
    await this._unpublish("screen");
    await this._unpublish("screenAudio");
  }

  syncParticipants() {}
  handleSignal() {}
  setIceServers() {}

  async getStats() {
    if (!this.room) return [];
    return Array.from(this.room.remoteParticipants.values()).map((p) => ({
      pid: p.identity,
      state: "connected (SFU)",
      rttMs: null,
      localCandidate: "sfu",
      remoteCandidate: "sfu",
    }));
  }

  close() {
    this.closed = true;
    try {
      this.room?.disconnect(true);
    } catch {}
    this.room = null;
  }
}

// ---------------------------------------------------------------------------
// AUDIO LEVEL / ACTIVE SPEAKER DETECTION (Web Audio API on REAL tracks)
// ---------------------------------------------------------------------------

export class AudioLevelMonitor {
  constructor() {
    this.ctx = null;
    this.nodes = new Map();
    this.levels = new Map();
  }

  ensureContext() {
    if (this.ctx) return this.ctx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    this.ctx = new Ctx();
    return this.ctx;
  }

  resume() {
    if (this.ctx && this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
  }

  track(key, mediaTrack) {
    const existing = this.nodes.get(key);
    if (existing && existing.track === mediaTrack) return;
    this.untrack(key);
    if (!mediaTrack) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const src = ctx.createMediaStreamSource(new MediaStream([mediaTrack]));
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.6;
      src.connect(analyser);
      this.nodes.set(key, { track: mediaTrack, src, analyser, buf: new Uint8Array(analyser.fftSize) });
    } catch {}
  }

  untrack(key) {
    const n = this.nodes.get(key);
    if (!n) return;
    try {
      n.src.disconnect();
    } catch {}
    this.nodes.delete(key);
    this.levels.delete(key);
  }

  sample() {
    for (const [key, n] of this.nodes) {
      if (!n.track || n.track.readyState === "ended" || n.track.enabled === false) {
        this.levels.set(key, 0);
        continue;
      }
      n.analyser.getByteTimeDomainData(n.buf);
      let sum = 0;
      for (let i = 0; i < n.buf.length; i += 1) {
        const v = (n.buf[i] - 128) / 128;
        sum += v * v;
      }
      this.levels.set(key, Math.min(1, Math.sqrt(sum / n.buf.length) * 4));
    }
    return this.levels;
  }

  close() {
    for (const key of [...this.nodes.keys()]) this.untrack(key);
    try {
      this.ctx?.close();
    } catch {}
    this.ctx = null;
  }
}
