import crypto from "node:crypto";
import type { MediaMode } from "./livekit-sfu.js";

/**
 * OMNIVERSE BOARDROOM LIVE — authoritative meeting state, access control and signalling.
 *
 * The OMNIVERSE server is the single source of truth for WHO may be in a meeting.
 * Media itself flows either through:
 *   - SFU_LIVEKIT: an open-source LiveKit SFU (production-style multi-participant), or
 *   - P2P_MESH:    browser-to-browser WebRTC (honestly limited to 1:1 / very small groups).
 *
 * Security model:
 * - Every participant receives a random per-participant session token (only its SHA-256
 *   hash is stored). All participant actions require that token — participant IDs alone
 *   grant nothing.
 * - Session tokens expire after inactivity (sliding TTL). Invite tokens are 144-bit CSPRNG.
 * - Host / co-host permissions are enforced here, server-side.
 * - Nothing is recorded. Media never touches this server in mesh mode.
 */

export type LiveParticipantRole = "HOST" | "COHOST" | "PARTICIPANT";
export type LiveParticipantStatus = "IN_ROOM" | "WAITING" | "REMOVED" | "DENIED" | "LEFT";
export type LiveLeftReason = "LEFT" | "TIMEOUT" | "REMOVED" | "DENIED" | "MEETING_ENDED" | null;
export type LiveConnectionState = "CONNECTED" | "RECONNECTING" | "OFFLINE";

export interface LiveParticipant {
  id: string;
  name: string;
  role: LiveParticipantRole;
  status: LiveParticipantStatus;
  micMuted: boolean;
  cameraOff: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  /** Host requested mute; the participant client must honour it (SFU mode also enforces server-side). */
  forceMutedAt: number | null;
  joinedAt: number;
  lastSeenAt: number;
  leftReason: LiveLeftReason;
}

export interface PublicParticipant extends LiveParticipant {
  connection: LiveConnectionState;
}

export type LiveChatKind = "chat" | "announcement" | "system";

export interface LiveChatMessage {
  id: string;
  seq: number;
  kind: LiveChatKind;
  participantId: string | null;
  senderName: string;
  text: string;
  timestamp: number;
}

export type WebRtcSignalType = "offer" | "answer" | "ice-candidate";

export interface WebRtcSignalMessage {
  id: string;
  fromParticipantId: string;
  toParticipantId: string;
  type: WebRtcSignalType;
  payload: unknown;
  timestamp: number;
}

export interface LiveRoomPermissions {
  allowChat: boolean;
  allowScreenShare: boolean;
  allowUnmute: boolean;
  allowCamera: boolean;
}

export interface LiveBoardroomRoom {
  meetingId: string;
  title: string;
  scheduledFor: number | null;
  inviteToken: string;
  locked: boolean;
  waitingRoomEnabled: boolean;
  ended: boolean;
  recordingConsentNotice: string;
  sfuArchitectureNote: string;
  stunServers: string[];
  createdAt: number;
  endedAt: number | null;
  hostParticipantId: string;
  permissions: LiveRoomPermissions;
  participants: Map<string, LiveParticipant>;
  sessions: Map<string, { participantId: string; expiresAt: number }>;
  chat: LiveChatMessage[];
  chatSeq: number;
  signalQueue: WebRtcSignalMessage[];
}

export interface PublicRoomSnapshot {
  meetingId: string;
  title: string;
  scheduledFor: number | null;
  locked: boolean;
  waitingRoomEnabled: boolean;
  ended: boolean;
  recordingConsentNotice: string;
  sfuArchitectureNote: string;
  stunServers: string[];
  createdAt: number;
  endedAt: number | null;
  hostParticipantId: string;
  permissions: LiveRoomPermissions;
  mediaMode: MediaMode;
  serverNow: number;
  participants: PublicParticipant[];
  waiting: PublicParticipant[];
  chat: LiveChatMessage[];
}

export type HostAction =
  | "admit"
  | "admit_all"
  | "deny"
  | "mute"
  | "mute_all"
  | "remove"
  | "lock"
  | "unlock"
  | "end"
  | "make_cohost"
  | "revoke_cohost"
  | "lower_hand"
  | "set_permissions"
  | "announce";

export const HOST_ACTIONS: HostAction[] = [
  "admit",
  "admit_all",
  "deny",
  "mute",
  "mute_all",
  "remove",
  "lock",
  "unlock",
  "end",
  "make_cohost",
  "revoke_cohost",
  "lower_hand",
  "set_permissions",
  "announce",
];

/** Actions only the HOST (or authenticated administrator) may perform — never a co-host. */
const HOST_ONLY_ACTIONS = new Set<HostAction>(["end", "make_cohost", "revoke_cohost"]);

export const LIVE_SESSION_TTL_MS = 2 * 60 * 60 * 1000; // sliding 2h inactivity expiry
export const RECONNECTING_AFTER_MS = 8_000;
export const TIMEOUT_AFTER_MS = 45_000;
const MAX_PARTICIPANTS = 50;
const MAX_SIGNAL_PAYLOAD_BYTES = 64 * 1024;

type Result<T = Record<string, never>> = ({ ok: true } & T) | { ok: false; code: string; error: string };

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

function cleanName(v: unknown, fallback: string): string {
  const s = typeof v === "string" ? v : "";
  // Strip control characters & angle brackets; UI escapes again on render.
  const cleaned = s.replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 40);
  return cleaned || fallback;
}

class SlidingWindowLimiter {
  private readonly hits = new Map<string, number[]>();
  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}
  allow(key: string, now = Date.now()): boolean {
    const arr = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (arr.length >= this.limit) {
      this.hits.set(key, arr);
      return false;
    }
    arr.push(now);
    this.hits.set(key, arr);
    if (this.hits.size > 5000) {
      const first = this.hits.keys().next().value;
      if (first !== undefined) this.hits.delete(first);
    }
    return true;
  }
}

export interface PersistedLiveRoomSummary {
  meetingId: string;
  title: string;
  scheduledFor: number | null;
  locked: boolean;
  waitingRoomEnabled: boolean;
  ended: boolean;
  createdAt: number;
  endedAt: number | null;
  hostName: string;
}

export class BoardroomLiveManager {
  private readonly rooms = new Map<string, LiveBoardroomRoom>();
  private readonly chatLimiter = new SlidingWindowLimiter(8, 10_000);
  private readonly signalLimiter = new SlidingWindowLimiter(400, 10_000);
  private readonly selfLimiter = new SlidingWindowLimiter(40, 10_000);
  private mediaModeResolver: () => MediaMode = () => "P2P_MESH";
  private readonly onPersist?: () => void;

  constructor(onPersist?: () => void) {
    this.onPersist = onPersist;
  }

  setMediaModeResolver(fn: () => MediaMode) {
    this.mediaModeResolver = fn;
  }

  /** Exports non-secret meeting history metadata (never persists invite or session tokens). */
  exportState(): PersistedLiveRoomSummary[] {
    return Array.from(this.rooms.values())
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 40)
      .map((r) => ({
        meetingId: r.meetingId,
        title: r.title,
        scheduledFor: r.scheduledFor,
        locked: r.locked,
        waitingRoomEnabled: r.waitingRoomEnabled,
        ended: r.ended,
        createdAt: r.createdAt,
        endedAt: r.endedAt,
        hostName: r.participants.get(r.hostParticipantId)?.name ?? "Owner (Host)",
      }));
  }

  /** Restores meeting history / scheduled rooms with fresh CSPRNG invite tokens. */
  hydrate(items: unknown) {
    if (!Array.isArray(items)) return;
    for (const raw of items.slice(0, 40)) {
      if (!raw || typeof raw !== "object") continue;
      const item = raw as Partial<PersistedLiveRoomSummary>;
      const meetingId = typeof item.meetingId === "string" ? item.meetingId.trim().toUpperCase() : "";
      if (!/^OMN-[0-9A-F]{4}-[0-9A-F]{4}$/.test(meetingId) || this.rooms.has(meetingId)) continue;
      const hostId = `p_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
      const createdAt = typeof item.createdAt === "number" ? item.createdAt : Date.now();
      const host: LiveParticipant = {
        id: hostId,
        name: cleanName(item.hostName, "Owner (Host)"),
        role: "HOST",
        status: "LEFT",
        micMuted: false,
        cameraOff: false,
        screenSharing: false,
        handRaised: false,
        forceMutedAt: null,
        joinedAt: createdAt,
        lastSeenAt: createdAt,
        leftReason: item.ended ? "MEETING_ENDED" : "LEFT",
      };
      this.rooms.set(meetingId, {
        meetingId,
        title: cleanName(item.title, "OMNIVERSE Executive Briefing"),
        scheduledFor: typeof item.scheduledFor === "number" ? item.scheduledFor : null,
        inviteToken: crypto.randomBytes(18).toString("base64url"),
        locked: Boolean(item.locked),
        waitingRoomEnabled: item.waitingRoomEnabled ?? true,
        ended: Boolean(item.ended),
        recordingConsentNotice: "Recording is OFF. OMNIVERSE never records camera, microphone or screen streams.",
        sfuArchitectureNote:
          "SFU_LIVEKIT when LIVEKIT_URL/LIVEKIT_API_KEY/LIVEKIT_API_SECRET are configured; otherwise P2P mesh WebRTC (1:1 and very small groups only). Internet-wide reliability behind strict NATs requires a TURN server (coturn).",
        stunServers: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"],
        createdAt,
        endedAt: typeof item.endedAt === "number" ? item.endedAt : null,
        hostParticipantId: hostId,
        permissions: { allowChat: true, allowScreenShare: true, allowUnmute: true, allowCamera: true },
        participants: new Map([[hostId, host]]),
        sessions: new Map(),
        chat: [],
        chatSeq: 0,
        signalQueue: [],
      });
    }
  }

  getAdminInvite(meetingId: string): Result<{ meetingId: string; inviteToken: string; ended: boolean }> {
    const room = this.getRoom(meetingId);
    if (!room) return { ok: false, code: "MEETING_NOT_FOUND", error: "Meeting not found." };
    return { ok: true, meetingId: room.meetingId, inviteToken: room.inviteToken, ended: room.ended };
  }

  rotateInviteToken(meetingId: string): Result<{ meetingId: string; inviteToken: string }> {
    const room = this.getRoom(meetingId);
    if (!room) return { ok: false, code: "MEETING_NOT_FOUND", error: "Meeting not found." };
    if (room.ended) return { ok: false, code: "MEETING_ENDED", error: "This meeting has ended." };
    room.inviteToken = crypto.randomBytes(18).toString("base64url");
    this.systemMessage(room, "Host rotated the meeting invitation link.");
    return { ok: true, meetingId: room.meetingId, inviteToken: room.inviteToken };
  }

  private newSession(room: LiveBoardroomRoom, participantId: string): string {
    const token = `lsk_${crypto.randomBytes(32).toString("base64url")}`;
    room.sessions.set(hashToken(token), { participantId, expiresAt: Date.now() + LIVE_SESSION_TTL_MS });
    return token;
  }

  private systemMessage(room: LiveBoardroomRoom, text: string, kind: LiveChatKind = "system", from?: LiveParticipant) {
    room.chatSeq += 1;
    room.chat.push({
      id: `msg_${crypto.randomUUID().slice(0, 8)}`,
      seq: room.chatSeq,
      kind,
      participantId: from?.id ?? null,
      senderName: from?.name ?? "OMNIVERSE",
      text: text.slice(0, 600),
      timestamp: Date.now(),
    });
    if (room.chat.length > 300) room.chat.shift();
  }

  createRoom(input: { title?: string; hostName?: string; scheduledFor?: number | null; waitingRoomEnabled?: boolean }) {
    const meetingId = `OMN-${crypto.randomBytes(2).toString("hex").toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    const inviteToken = crypto.randomBytes(18).toString("base64url");
    const hostId = `p_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const now = Date.now();
    const isScheduledOnly = typeof input.scheduledFor === "number" && Number.isFinite(input.scheduledFor) && input.scheduledFor > now + 30_000;
    const host: LiveParticipant = {
      id: hostId,
      name: cleanName(input.hostName, "Owner (Host)"),
      role: "HOST",
      status: isScheduledOnly ? "LEFT" : "IN_ROOM",
      micMuted: false,
      cameraOff: false,
      screenSharing: false,
      handRaised: false,
      forceMutedAt: null,
      joinedAt: now,
      lastSeenAt: now,
      leftReason: isScheduledOnly ? "LEFT" : null,
    };
    const room: LiveBoardroomRoom = {
      meetingId,
      title: (typeof input.title === "string" && input.title.trim() ? input.title : "OMNIVERSE Executive Briefing")
        .replace(/[\u0000-\u001f\u007f<>]/g, "")
        .trim()
        .slice(0, 90),
      scheduledFor: typeof input.scheduledFor === "number" && Number.isFinite(input.scheduledFor) ? input.scheduledFor : null,
      inviteToken,
      locked: false,
      waitingRoomEnabled: input.waitingRoomEnabled ?? true,
      ended: false,
      recordingConsentNotice: "Recording is OFF. OMNIVERSE never records camera, microphone or screen streams.",
      sfuArchitectureNote:
        "SFU_LIVEKIT when LIVEKIT_URL/LIVEKIT_API_KEY/LIVEKIT_API_SECRET are configured; otherwise P2P mesh WebRTC (1:1 and very small groups only). Internet-wide reliability behind strict NATs requires a TURN server (coturn).",
      stunServers: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"],
      createdAt: now,
      endedAt: null,
      hostParticipantId: hostId,
      permissions: { allowChat: true, allowScreenShare: true, allowUnmute: true, allowCamera: true },
      participants: new Map([[hostId, host]]),
      sessions: new Map(),
      chat: [],
      chatSeq: 0,
      signalQueue: [],
    };
    const sessionToken = this.newSession(room, hostId);
    this.rooms.set(meetingId, room);
    this.systemMessage(room, isScheduledOnly ? `${host.name} scheduled the meeting.` : `${host.name} started the meeting.`);
    this.onPersist?.();
    return {
      ok: true as const,
      room: this.toPublic(room),
      inviteToken,
      hostParticipantId: hostId,
      participant: host,
      sessionToken,
    };
  }

  getRoom(meetingId: string): LiveBoardroomRoom | null {
    return this.rooms.get(String(meetingId || "").trim().toUpperCase()) ?? null;
  }

  /** Marks stale participants RECONNECTING / timed out. Called on every read. */
  private sweep(room: LiveBoardroomRoom, now = Date.now()) {
    for (const p of room.participants.values()) {
      if ((p.status === "IN_ROOM" || p.status === "WAITING") && now - p.lastSeenAt > TIMEOUT_AFTER_MS) {
        const wasInRoom = p.status === "IN_ROOM";
        p.status = "LEFT";
        p.leftReason = "TIMEOUT";
        p.screenSharing = false;
        p.handRaised = false;
        if (wasInRoom) this.systemMessage(room, `${p.name} lost connection.`);
      }
    }
    for (const [h, s] of room.sessions) {
      if (s.expiresAt < now) room.sessions.delete(h);
    }
  }

  listRooms(): Array<PublicRoomSnapshot & { participantCount: number }> {
    return Array.from(this.rooms.values())
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 25)
      .map((r) => {
        this.sweep(r);
        return {
          ...this.toPublic(r),
          chat: [],
          participantCount: Array.from(r.participants.values()).filter((p) => p.status === "IN_ROOM").length,
        };
      });
  }

  private toPublicParticipant(p: LiveParticipant, now: number): PublicParticipant {
    const idle = now - p.lastSeenAt;
    return {
      ...p,
      connection: idle > TIMEOUT_AFTER_MS ? "OFFLINE" : idle > RECONNECTING_AFTER_MS ? "RECONNECTING" : "CONNECTED",
    };
  }

  toPublic(room: LiveBoardroomRoom, sinceSeq = 0): PublicRoomSnapshot {
    const now = Date.now();
    const all = Array.from(room.participants.values());
    return {
      meetingId: room.meetingId,
      title: room.title,
      scheduledFor: room.scheduledFor,
      locked: room.locked,
      waitingRoomEnabled: room.waitingRoomEnabled,
      ended: room.ended,
      recordingConsentNotice: room.recordingConsentNotice,
      sfuArchitectureNote: room.sfuArchitectureNote,
      stunServers: [...room.stunServers],
      createdAt: room.createdAt,
      endedAt: room.endedAt,
      hostParticipantId: room.hostParticipantId,
      permissions: { ...room.permissions },
      mediaMode: this.mediaModeResolver(),
      serverNow: now,
      participants: all.filter((p) => p.status === "IN_ROOM").map((p) => this.toPublicParticipant(p, now)),
      waiting: all.filter((p) => p.status === "WAITING").map((p) => this.toPublicParticipant(p, now)),
      chat: room.chat.filter((m) => m.seq > sinceSeq).slice(-150),
    };
  }

  /** Public, non-sensitive invite landing info (requires the correct invite token). */
  inviteInfo(meetingId: string, inviteToken: string): Result<{ meetingId: string; title: string; scheduledFor: number | null; locked: boolean; waitingRoomEnabled: boolean; mediaMode: MediaMode }> {
    const room = this.getRoom(meetingId);
    if (!room || !inviteToken || !safeEqual(inviteToken, room.inviteToken)) {
      return { ok: false, code: "INVALID_INVITE", error: "Meeting not found or invitation link is invalid." };
    }
    if (room.ended) return { ok: false, code: "MEETING_ENDED", error: "This meeting has ended." };
    return {
      ok: true,
      meetingId: room.meetingId,
      title: room.title,
      scheduledFor: room.scheduledFor,
      locked: room.locked,
      waitingRoomEnabled: room.waitingRoomEnabled,
      mediaMode: this.mediaModeResolver(),
    };
  }

  joinRoom(
    meetingId: string,
    input: { name: string; inviteToken?: string; isAdminHost?: boolean; rejoinSessionToken?: string },
  ): Result<{ participant: LiveParticipant; room: PublicRoomSnapshot; sessionToken: string; rejoined?: boolean }> {
    const room = this.getRoom(meetingId);
    if (!room) return { ok: false, code: "MEETING_NOT_FOUND", error: "Meeting ID not found." };
    if (room.ended) return { ok: false, code: "MEETING_ENDED", error: "This meeting has ended." };
    if (input.rejoinSessionToken) {
      const existing = this.authenticate(meetingId, input.rejoinSessionToken);
      if (existing.ok && existing.participant.status !== "REMOVED" && existing.participant.status !== "DENIED") {
        const p = existing.participant;
        if (room.locked && p.role === "PARTICIPANT") {
          return { ok: false, code: "MEETING_LOCKED", error: "This meeting has been locked by the host." };
        }
        p.status = p.role === "PARTICIPANT" && room.waitingRoomEnabled && p.leftReason === "LEFT" ? "WAITING" : "IN_ROOM";
        p.leftReason = null;
        p.lastSeenAt = Date.now();
        if (p.status === "IN_ROOM") this.systemMessage(room, `${p.name} rejoined the meeting.`);
        return { ok: true, participant: p, room: this.toPublic(room), sessionToken: input.rejoinSessionToken, rejoined: true };
      }
    }
    if (!input.isAdminHost && !(input.inviteToken && safeEqual(input.inviteToken, room.inviteToken))) {
      return { ok: false, code: "INVALID_INVITE_TOKEN", error: "Invalid meeting invitation link or token." };
    }
    if (room.locked && !input.isAdminHost) {
      return { ok: false, code: "MEETING_LOCKED", error: "This meeting has been locked by the host." };
    }
    this.sweep(room);
    const active = Array.from(room.participants.values()).filter((p) => p.status === "IN_ROOM" || p.status === "WAITING");
    if (active.length >= MAX_PARTICIPANTS) {
      return { ok: false, code: "MEETING_FULL", error: "Meeting has reached its participant limit." };
    }
    const id = `p_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const now = Date.now();
    const role: LiveParticipantRole = input.isAdminHost ? "HOST" : "PARTICIPANT";
    const status: LiveParticipantStatus = role === "HOST" || !room.waitingRoomEnabled ? "IN_ROOM" : "WAITING";
    const participant: LiveParticipant = {
      id,
      name: cleanName(input.name, "Guest"),
      role,
      status,
      micMuted: false,
      cameraOff: false,
      screenSharing: false,
      handRaised: false,
      forceMutedAt: null,
      joinedAt: now,
      lastSeenAt: now,
      leftReason: null,
    };
    room.participants.set(id, participant);
    if (status === "IN_ROOM") this.systemMessage(room, `${participant.name} joined the meeting.`);
    const sessionToken = this.newSession(room, id);
    return { ok: true, participant, room: this.toPublic(room), sessionToken };
  }

  /** Resolves a session token to its participant. Fails closed. */
  authenticate(meetingId: string, sessionToken: string | undefined): Result<{ room: LiveBoardroomRoom; participant: LiveParticipant }> {
    const room = this.getRoom(meetingId);
    if (!room) return { ok: false, code: "MEETING_NOT_FOUND", error: "Meeting not found." };
    if (!sessionToken || typeof sessionToken !== "string" || !sessionToken.startsWith("lsk_")) {
      return { ok: false, code: "SESSION_REQUIRED", error: "Meeting session token required." };
    }
    const s = room.sessions.get(hashToken(sessionToken));
    if (!s || s.expiresAt < Date.now()) {
      return { ok: false, code: "SESSION_EXPIRED", error: "Meeting session expired. Please rejoin from your invitation link." };
    }
    const participant = room.participants.get(s.participantId);
    if (!participant) return { ok: false, code: "SESSION_INVALID", error: "Meeting session invalid." };
    s.expiresAt = Date.now() + LIVE_SESSION_TTL_MS;
    return { ok: true, room, participant };
  }

  updateSelfState(
    meetingId: string,
    sessionToken: string | undefined,
    patch: { micMuted?: boolean; cameraOff?: boolean; screenSharing?: boolean; handRaised?: boolean; leave?: boolean },
  ): Result<{ participant: LiveParticipant; room: PublicRoomSnapshot }> {
    const auth = this.authenticate(meetingId, sessionToken);
    if (!auth.ok) return auth;
    const { room, participant: p } = auth;
    if (!this.selfLimiter.allow(p.id)) return { ok: false, code: "RATE_LIMITED", error: "Too many state changes. Slow down." };
    if (p.status !== "IN_ROOM") return { ok: false, code: "NOT_IN_MEETING", error: "You are not inside the meeting." };
    const privileged = p.role !== "PARTICIPANT";
    if (patch.micMuted === false && !privileged && !room.permissions.allowUnmute) {
      return { ok: false, code: "UNMUTE_NOT_ALLOWED", error: "The host has disabled participant unmuting." };
    }
    if (patch.cameraOff === false && !privileged && !room.permissions.allowCamera) {
      return { ok: false, code: "CAMERA_NOT_ALLOWED", error: "The host has disabled participant cameras." };
    }
    if (patch.screenSharing === true) {
      if (!privileged && !room.permissions.allowScreenShare) {
        return { ok: false, code: "SCREEN_SHARE_NOT_ALLOWED", error: "The host has disabled participant screen sharing." };
      }
      const other = Array.from(room.participants.values()).find((x) => x.id !== p.id && x.status === "IN_ROOM" && x.screenSharing);
      if (other) return { ok: false, code: "SCREEN_SHARE_BUSY", error: `${other.name} is already sharing their screen.` };
    }
    if (typeof patch.micMuted === "boolean") {
      p.micMuted = patch.micMuted;
      if (!patch.micMuted) p.forceMutedAt = null;
    }
    if (typeof patch.cameraOff === "boolean") p.cameraOff = patch.cameraOff;
    if (typeof patch.screenSharing === "boolean") {
      if (patch.screenSharing !== p.screenSharing) {
        this.systemMessage(room, patch.screenSharing ? `${p.name} started screen sharing.` : `${p.name} stopped screen sharing.`);
      }
      p.screenSharing = patch.screenSharing;
    }
    if (typeof patch.handRaised === "boolean") {
      if (patch.handRaised && !p.handRaised) this.systemMessage(room, `${p.name} raised their hand ✋`);
      p.handRaised = patch.handRaised;
    }
    if (patch.leave) {
      p.status = "LEFT";
      p.leftReason = "LEFT";
      p.screenSharing = false;
      p.handRaised = false;
      this.systemMessage(room, `${p.name} left the meeting.`);
      room.signalQueue = room.signalQueue.filter((s) => s.toParticipantId !== p.id && s.fromParticipantId !== p.id);
    }
    p.lastSeenAt = Date.now();
    return { ok: true, participant: p, room: this.toPublic(room) };
  }

  /**
   * Host / co-host moderation. `actor` is either an authenticated participant (HOST/COHOST)
   * or the authenticated OMNIVERSE administrator ("ADMIN"), who always has full host rights.
   */
  hostAction(
    meetingId: string,
    action: HostAction,
    targetParticipantId?: string,
    options: { actor?: LiveParticipant | "ADMIN"; permissions?: Partial<LiveRoomPermissions>; text?: string } = {},
  ): Result<{ room: PublicRoomSnapshot; affected?: string[] }> {
    const room = this.getRoom(meetingId);
    if (!room) return { ok: false, code: "MEETING_NOT_FOUND", error: "Meeting not found." };
    if (room.ended && action !== "end") return { ok: false, code: "MEETING_ENDED", error: "This meeting has ended." };
    const actor = options.actor ?? "ADMIN";
    const actorRole: LiveParticipantRole | "ADMIN" = actor === "ADMIN" ? "ADMIN" : actor.role;
    if (actor !== "ADMIN" && (actor.status !== "IN_ROOM" || actor.role === "PARTICIPANT")) {
      return { ok: false, code: "FORBIDDEN", error: "Only the host or a co-host can do that." };
    }
    if (HOST_ONLY_ACTIONS.has(action) && actorRole === "COHOST") {
      return { ok: false, code: "FORBIDDEN", error: "Only the meeting host can do that." };
    }
    const actorName = actor === "ADMIN" ? "Host" : actor.name;
    this.sweep(room);

    if (action === "lock" || action === "unlock") {
      room.locked = action === "lock";
      this.systemMessage(room, `${actorName} ${room.locked ? "locked" : "unlocked"} the meeting.`);
      this.onPersist?.();
      return { ok: true, room: this.toPublic(room) };
    }
    if (action === "end") {
      const affected = Array.from(room.participants.values())
        .filter((p) => p.status === "IN_ROOM" || p.status === "WAITING")
        .map((p) => p.id);
      room.ended = true;
      room.endedAt = Date.now();
      for (const p of room.participants.values()) {
        if (p.status === "IN_ROOM" || p.status === "WAITING") {
          p.status = "LEFT";
          p.leftReason = "MEETING_ENDED";
        }
      }
      room.signalQueue = [];
      this.systemMessage(room, `${actorName} ended the meeting for everyone.`);
      this.onPersist?.();
      return { ok: true, room: this.toPublic(room), affected };
    }
    if (action === "admit_all") {
      const admitted: string[] = [];
      for (const p of room.participants.values()) {
        if (p.status === "WAITING") {
          p.status = "IN_ROOM";
          p.lastSeenAt = Date.now();
          admitted.push(p.id);
          this.systemMessage(room, `${p.name} joined the meeting.`);
        }
      }
      return { ok: true, room: this.toPublic(room), affected: admitted };
    }
    if (action === "mute_all") {
      const affected: string[] = [];
      for (const p of room.participants.values()) {
        if (p.status === "IN_ROOM" && p.role === "PARTICIPANT" && actor !== "ADMIN" && p.id === actor.id) continue;
        if (p.status === "IN_ROOM" && p.role === "PARTICIPANT") {
          p.micMuted = true;
          p.forceMutedAt = Date.now();
          affected.push(p.id);
        }
      }
      this.systemMessage(room, `${actorName} muted all participants.`);
      return { ok: true, room: this.toPublic(room), affected };
    }
    if (action === "set_permissions") {
      const perm = options.permissions ?? {};
      for (const k of ["allowChat", "allowScreenShare", "allowUnmute", "allowCamera"] as const) {
        if (typeof perm[k] === "boolean") room.permissions[k] = perm[k] as boolean;
      }
      for (const p of room.participants.values()) {
        if (p.role !== "PARTICIPANT") continue;
        if (!room.permissions.allowScreenShare) p.screenSharing = false;
        if (!room.permissions.allowCamera) p.cameraOff = true;
        if (!room.permissions.allowUnmute) {
          p.micMuted = true;
          p.forceMutedAt = Date.now();
        }
      }
      this.systemMessage(room, `${actorName} updated participant permissions.`);
      return { ok: true, room: this.toPublic(room) };
    }
    if (action === "announce") {
      const text = String(options.text ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, 600);
      if (!text) return { ok: false, code: "EMPTY", error: "Announcement cannot be empty." };
      const from = actor === "ADMIN" ? room.participants.get(room.hostParticipantId) : actor;
      this.systemMessage(room, text, "announcement", from);
      return { ok: true, room: this.toPublic(room) };
    }

    if (!targetParticipantId) return { ok: false, code: "TARGET_REQUIRED", error: "targetParticipantId required." };
    const target = room.participants.get(targetParticipantId);
    if (!target) return { ok: false, code: "TARGET_NOT_FOUND", error: "Target participant not found." };
    if (target.role === "HOST" && action !== "lower_hand") {
      return { ok: false, code: "FORBIDDEN", error: "The meeting host cannot be moderated." };
    }
    if (target.role === "COHOST" && actorRole === "COHOST" && action !== "lower_hand") {
      return { ok: false, code: "FORBIDDEN", error: "Co-hosts cannot moderate other co-hosts." };
    }

    switch (action) {
      case "admit":
        if (target.status !== "WAITING") return { ok: false, code: "NOT_WAITING", error: "Participant is not in the waiting room." };
        target.status = "IN_ROOM";
        target.lastSeenAt = Date.now();
        this.systemMessage(room, `${target.name} joined the meeting.`);
        break;
      case "deny":
        if (target.status !== "WAITING") return { ok: false, code: "NOT_WAITING", error: "Participant is not in the waiting room." };
        target.status = "DENIED";
        target.leftReason = "DENIED";
        break;
      case "remove":
        target.status = "REMOVED";
        target.leftReason = "REMOVED";
        target.screenSharing = false;
        target.handRaised = false;
        room.signalQueue = room.signalQueue.filter((s) => s.toParticipantId !== target.id && s.fromParticipantId !== target.id);
        // Revoke every session belonging to the removed participant.
        for (const [h, s] of room.sessions) if (s.participantId === target.id) room.sessions.delete(h);
        this.systemMessage(room, `${actorName} removed ${target.name} from the meeting.`);
        break;
      case "mute":
        target.micMuted = true;
        target.forceMutedAt = Date.now();
        break;
      case "lower_hand":
        target.handRaised = false;
        break;
      case "make_cohost":
        if (target.status !== "IN_ROOM") return { ok: false, code: "NOT_IN_MEETING", error: "Participant is not in the meeting." };
        target.role = "COHOST";
        this.systemMessage(room, `${target.name} is now a co-host.`);
        break;
      case "revoke_cohost":
        target.role = "PARTICIPANT";
        this.systemMessage(room, `${target.name} is no longer a co-host.`);
        break;
      default:
        return { ok: false, code: "INVALID_ACTION", error: "Invalid host action." };
    }
    return { ok: true, room: this.toPublic(room), affected: [target.id] };
  }

  sendChat(meetingId: string, sessionToken: string | undefined, text: string): Result<{ message: LiveChatMessage }> {
    const auth = this.authenticate(meetingId, sessionToken);
    if (!auth.ok) return auth;
    const { room, participant: p } = auth;
    if (room.ended) return { ok: false, code: "MEETING_ENDED", error: "This meeting has ended." };
    if (p.status !== "IN_ROOM") return { ok: false, code: "NOT_IN_MEETING", error: "Participant is not inside the meeting." };
    if (p.role === "PARTICIPANT" && !room.permissions.allowChat) {
      return { ok: false, code: "CHAT_DISABLED", error: "The host has disabled participant chat." };
    }
    if (!this.chatLimiter.allow(p.id)) return { ok: false, code: "RATE_LIMITED", error: "You are sending messages too quickly." };
    const clean = String(text ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, 600);
    if (!clean) return { ok: false, code: "EMPTY", error: "Message cannot be empty." };
    room.chatSeq += 1;
    const msg: LiveChatMessage = {
      id: `msg_${crypto.randomUUID().slice(0, 8)}`,
      seq: room.chatSeq,
      kind: "chat",
      participantId: p.id,
      senderName: p.name,
      text: clean,
      timestamp: Date.now(),
    };
    room.chat.push(msg);
    if (room.chat.length > 300) room.chat.shift();
    p.lastSeenAt = Date.now();
    return { ok: true, message: msg };
  }

  enqueueSignal(
    meetingId: string,
    sessionToken: string | undefined,
    input: { toParticipantId: string; type: WebRtcSignalType; payload: unknown },
  ): Result<{ signalId: string }> {
    const auth = this.authenticate(meetingId, sessionToken);
    if (!auth.ok) return auth;
    const { room, participant: fromP } = auth;
    if (room.ended) return { ok: false, code: "MEETING_ENDED", error: "This meeting has ended." };
    if (!this.signalLimiter.allow(fromP.id)) return { ok: false, code: "RATE_LIMITED", error: "Signalling rate limit exceeded." };
    const toP = room.participants.get(input.toParticipantId);
    if (fromP.status !== "IN_ROOM" || !toP || toP.status !== "IN_ROOM" || toP.id === fromP.id) {
      return { ok: false, code: "PEER_NOT_ACTIVE", error: "Both peers must be active participants in the meeting." };
    }
    let size = 0;
    try {
      size = Buffer.byteLength(JSON.stringify(input.payload ?? null));
    } catch {
      return { ok: false, code: "INVALID_PAYLOAD", error: "Signal payload must be JSON." };
    }
    if (size > MAX_SIGNAL_PAYLOAD_BYTES) return { ok: false, code: "PAYLOAD_TOO_LARGE", error: "Signal payload too large." };
    const sig: WebRtcSignalMessage = {
      id: `sig_${crypto.randomUUID().slice(0, 8)}`,
      fromParticipantId: fromP.id,
      toParticipantId: toP.id,
      type: input.type,
      payload: input.payload,
      timestamp: Date.now(),
    };
    room.signalQueue.push(sig);
    if (room.signalQueue.length > 2000) room.signalQueue.splice(0, room.signalQueue.length - 2000);
    return { ok: true, signalId: sig.id };
  }

  poll(
    meetingId: string,
    sessionToken: string | undefined,
    sinceSeq = 0,
  ): Result<{ room: PublicRoomSnapshot; self: LiveParticipant; signals: WebRtcSignalMessage[]; resumed: boolean }> {
    const auth = this.authenticate(meetingId, sessionToken);
    if (!auth.ok) return auth;
    const { room, participant: p } = auth;
    let resumed = false;
    // Reconnection: a participant that only timed out (network drop) may resume with its valid session.
    if (!room.ended && p.status === "LEFT" && p.leftReason === "TIMEOUT") {
      p.status = "IN_ROOM";
      p.leftReason = null;
      resumed = true;
      this.systemMessage(room, `${p.name} reconnected.`);
    }
    if (p.status === "IN_ROOM" || p.status === "WAITING") p.lastSeenAt = Date.now();
    this.sweep(room);
    const signals = p.status === "IN_ROOM" ? room.signalQueue.filter((s) => s.toParticipantId === p.id) : [];
    if (signals.length > 0) room.signalQueue = room.signalQueue.filter((s) => s.toParticipantId !== p.id);
    return { ok: true, room: this.toPublic(room, Math.max(0, Number(sinceSeq) || 0)), self: p, signals, resumed };
  }
}
