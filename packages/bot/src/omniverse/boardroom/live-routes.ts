import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { AdminAuthenticator } from "../../auth.js";
import { getOmniverseRegistry } from "../registry.js";
import { HOST_ACTIONS, type HostAction, type LiveParticipant } from "./live-room.js";
import { LiveKitRoomService, buildIceServers, mintLiveKitToken, readLiveKitConfig, type MediaMode } from "./livekit-sfu.js";

function asObj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function isAdmin(auth: AdminAuthenticator, req: FastifyRequest): boolean {
  if (!auth.enabled) return false;
  const clientKey = req.ip || req.socket?.remoteAddress || "unknown";
  return auth.verifyRequest(req.headers, clientKey).authenticated;
}

function requireAdmin(auth: AdminAuthenticator, req: FastifyRequest, reply: FastifyReply): boolean {
  if (!isAdmin(auth, req)) {
    reply.status(401).send({ ok: false, code: "UNAUTHORIZED", error: "Administrator authorization required." });
    return false;
  }
  return true;
}

function sessionOf(req: FastifyRequest): string | undefined {
  const h = req.headers["x-omni-live-session"];
  const v = Array.isArray(h) ? h[0] : h;
  return typeof v === "string" && v.length <= 200 ? v : undefined;
}

const MEETING_ID_RE = /^OMN-[0-9A-F]{4}-[0-9A-F]{4}$/i;

function meetingIdOf(req: FastifyRequest, reply: FastifyReply): string | null {
  const id = String((req.params as { id?: string }).id ?? "").trim().toUpperCase();
  if (!MEETING_ID_RE.test(id)) {
    reply.status(400).send({ ok: false, code: "INVALID_MEETING_ID", error: "Invalid meeting ID format." });
    return null;
  }
  return id;
}

function statusForCode(code: string): number {
  switch (code) {
    case "SESSION_REQUIRED":
    case "SESSION_EXPIRED":
    case "SESSION_INVALID":
      return 401;
    case "INVALID_INVITE_TOKEN":
    case "INVALID_INVITE":
    case "FORBIDDEN":
    case "MEETING_LOCKED":
    case "CHAT_DISABLED":
    case "UNMUTE_NOT_ALLOWED":
    case "CAMERA_NOT_ALLOWED":
    case "SCREEN_SHARE_NOT_ALLOWED":
    case "NOT_IN_MEETING":
      return 403;
    case "MEETING_NOT_FOUND":
      return 404;
    case "MEETING_ENDED":
      return 410;
    case "SCREEN_SHARE_BUSY":
      return 409;
    case "RATE_LIMITED":
      return 429;
    case "PAYLOAD_TOO_LARGE":
      return 413;
    default:
      return 400;
  }
}

class IpLimiter {
  private readonly hits = new Map<string, number[]>();
  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}
  allow(key: string) {
    const now = Date.now();
    const arr = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    const ok = arr.length < this.limit;
    if (ok) arr.push(now);
    this.hits.set(key, arr);
    if (this.hits.size > 5000) {
      const first = this.hits.keys().next().value;
      if (first !== undefined) this.hits.delete(first);
    }
    return ok;
  }
}

let cachedLiveKitBundle: string | null = null;
function loadLiveKitBrowserBundle(): string | null {
  if (cachedLiveKitBundle) return cachedLiveKitBundle;
  const roots = [process.cwd(), path.dirname(fileURLToPath(import.meta.url))];
  for (const start of roots) {
    let dir = start;
    for (let i = 0; i < 6; i += 1) {
      const candidate = path.join(dir, "node_modules", "livekit-client", "dist", "livekit-client.umd.js");
      if (fs.existsSync(candidate)) {
        cachedLiveKitBundle = fs.readFileSync(candidate, "utf8");
        return cachedLiveKitBundle;
      }
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  return null;
}

export function registerBoardroomLiveRoutes(fastify: FastifyInstance, adminAuth: AdminAuthenticator) {
  const registry = getOmniverseRegistry();
  const mediaMode = (): MediaMode => (readLiveKitConfig() ? "SFU_LIVEKIT" : "P2P_MESH");
  registry.boardroomLive.setMediaModeResolver(mediaMode);
  const joinLimiter = new IpLimiter(20, 60_000);
  const inviteLimiter = new IpLimiter(60, 60_000);
  const mediaTokenLimiter = new IpLimiter(60, 60_000);
  const clientKey = (req: FastifyRequest) => req.ip || req.socket?.remoteAddress || "unknown";

  const sfuSideEffect = async (fn: (svc: LiveKitRoomService) => Promise<unknown>) => {
    const cfg = readLiveKitConfig();
    if (!cfg) return { applied: false };
    try {
      await fn(new LiveKitRoomService(cfg));
      return { applied: true };
    } catch {
      return { applied: false, error: "SFU moderation call failed (meeting state still enforced by OMNIVERSE)." };
    }
  };

  // Public, non-secret capability report for the meeting UI.
  fastify.get("/api/omniverse/boardroom/live/config", async () => {
    const lk = readLiveKitConfig();
    const turn = buildIceServers("probe");
    return {
      ok: true,
      mediaMode: mediaMode(),
      sfu: lk ? { provider: "LIVEKIT_OSS", url: lk.wsUrl, status: "CONFIGURED" } : { provider: "LIVEKIT_OSS", status: "NOT_CONFIGURED" },
      turn: { status: turn.turnConfigured ? "CONFIGURED" : "NOT_CONFIGURED" },
      recording: "DISABLED",
      maxRecommendedMeshParticipants: 4,
      honestNote: lk
        ? "LiveKit SFU configured: media is forwarded by your LiveKit server."
        : "P2P mesh WebRTC: suitable for 1:1 and very small groups. Configure LiveKit (SFU) + coturn (TURN) for reliable multi-participant, internet-wide meetings.",
    };
  });

  // Serve the official open-source LiveKit browser SDK (Apache-2.0) from node_modules — no CDN.
  fastify.get("/vendor/livekit-client.umd.js", async (_req, reply) => {
    const js = loadLiveKitBrowserBundle();
    if (!js) return reply.status(404).send("// livekit-client not installed");
    reply.header("Content-Type", "application/javascript; charset=utf-8");
    reply.header("Cache-Control", "public, max-age=86400");
    return js;
  });

  fastify.get("/api/omniverse/boardroom/live/rooms", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    return { ok: true, mediaMode: mediaMode(), rooms: registry.boardroomLive.listRooms() };
  });

  fastify.post("/api/omniverse/boardroom/live/rooms", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const body = asObj(req.body);
    const res = registry.boardroomLive.createRoom({
      title: typeof body.title === "string" ? body.title : undefined,
      hostName: typeof body.hostName === "string" ? body.hostName : undefined,
      scheduledFor: typeof body.scheduledFor === "number" ? body.scheduledFor : null,
      waitingRoomEnabled: typeof body.waitingRoomEnabled === "boolean" ? body.waitingRoomEnabled : true,
    });
    return { ...res, iceServers: buildIceServers(res.hostParticipantId).iceServers };
  });

  fastify.get("/api/omniverse/boardroom/live/rooms/:id/invite", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const id = meetingIdOf(req, reply);
    if (!id) return;
    const res = registry.boardroomLive.getAdminInvite(id);
    if (!res.ok) return reply.status(statusForCode(res.code)).send(res);
    return res;
  });

  fastify.post("/api/omniverse/boardroom/live/rooms/:id/rotate-invite", async (req, reply) => {
    if (!requireAdmin(adminAuth, req, reply)) return;
    const id = meetingIdOf(req, reply);
    if (!id) return;
    const res = registry.boardroomLive.rotateInviteToken(id);
    if (!res.ok) return reply.status(statusForCode(res.code)).send(res);
    return res;
  });

  // Invite landing info (requires the invite token; reveals only title/schedule).
  fastify.post("/api/omniverse/boardroom/live/rooms/:id/invite-info", async (req, reply) => {
    if (!inviteLimiter.allow(clientKey(req))) return reply.status(429).send({ ok: false, code: "RATE_LIMITED", error: "Too many requests." });
    const id = meetingIdOf(req, reply);
    if (!id) return;
    const body = asObj(req.body);
    const res = registry.boardroomLive.inviteInfo(id, typeof body.inviteToken === "string" ? body.inviteToken : "");
    if (!res.ok) return reply.status(statusForCode(res.code)).send(res);
    return res;
  });

  // Join by meeting ID + invite token (or as authenticated administrator host)
  fastify.post("/api/omniverse/boardroom/live/rooms/:id/join", async (req, reply) => {
    if (!joinLimiter.allow(clientKey(req))) return reply.status(429).send({ ok: false, code: "RATE_LIMITED", error: "Too many join attempts. Try again shortly." });
    const id = meetingIdOf(req, reply);
    if (!id) return;
    const body = asObj(req.body);
    const res = registry.boardroomLive.joinRoom(id, {
      name: typeof body.name === "string" ? body.name : "Participant",
      inviteToken: typeof body.inviteToken === "string" ? body.inviteToken : undefined,
      isAdminHost: isAdmin(adminAuth, req) && body.asHost !== false,
      rejoinSessionToken: typeof body.rejoinSessionToken === "string" ? body.rejoinSessionToken : sessionOf(req),
    });
    if (!res.ok) return reply.status(statusForCode(res.code)).send(res);
    return { ...res, iceServers: buildIceServers(res.participant.id).iceServers };
  });

  fastify.post("/api/omniverse/boardroom/live/rooms/:id/self", async (req, reply) => {
    const id = meetingIdOf(req, reply);
    if (!id) return;
    const body = asObj(req.body);
    const res = registry.boardroomLive.updateSelfState(id, sessionOf(req), {
      micMuted: typeof body.micMuted === "boolean" ? body.micMuted : undefined,
      cameraOff: typeof body.cameraOff === "boolean" ? body.cameraOff : undefined,
      screenSharing: typeof body.screenSharing === "boolean" ? body.screenSharing : undefined,
      handRaised: typeof body.handRaised === "boolean" ? body.handRaised : undefined,
      leave: body.leave === true,
    });
    if (!res.ok) return reply.status(statusForCode(res.code)).send(res);
    return res;
  });

  // Host / co-host controls — authorised by host/co-host meeting session OR administrator cookie.
  fastify.post("/api/omniverse/boardroom/live/rooms/:id/host", async (req, reply) => {
    const id = meetingIdOf(req, reply);
    if (!id) return;
    const body = asObj(req.body);
    const action = String(body.action ?? "") as HostAction;
    if (!HOST_ACTIONS.includes(action)) {
      return reply.status(400).send({ ok: false, code: "INVALID_ACTION", error: "Invalid host action." });
    }
    let actor: LiveParticipant | "ADMIN";
    const token = sessionOf(req);
    if (token) {
      const auth = registry.boardroomLive.authenticate(id, token);
      if (!auth.ok) return reply.status(statusForCode(auth.code)).send(auth);
      actor = auth.participant;
    } else if (isAdmin(adminAuth, req)) {
      actor = "ADMIN";
    } else {
      return reply.status(401).send({ ok: false, code: "UNAUTHORIZED", error: "Host authorization required." });
    }
    const perms = asObj(body.permissions);
    const target = typeof body.targetParticipantId === "string" ? body.targetParticipantId : undefined;
    const res = registry.boardroomLive.hostAction(id, action, target, {
      actor,
      text: typeof body.text === "string" ? body.text : undefined,
      permissions: {
        allowChat: typeof perms.allowChat === "boolean" ? perms.allowChat : undefined,
        allowScreenShare: typeof perms.allowScreenShare === "boolean" ? perms.allowScreenShare : undefined,
        allowUnmute: typeof perms.allowUnmute === "boolean" ? perms.allowUnmute : undefined,
        allowCamera: typeof perms.allowCamera === "boolean" ? perms.allowCamera : undefined,
      },
    });
    if (!res.ok) return reply.status(statusForCode(res.code)).send(res);

    // Server-side SFU enforcement (when LiveKit is configured).
    let sfu: { applied: boolean; error?: string } = { applied: false };
    if (action === "remove" && target) sfu = await sfuSideEffect((s) => s.removeParticipant(id, target));
    else if (action === "mute" && target) sfu = await sfuSideEffect((s) => s.muteMicrophone(id, target));
    else if (action === "mute_all" && res.affected?.length)
      sfu = await sfuSideEffect(async (s) => {
        for (const pid of res.affected ?? []) await s.muteMicrophone(id, pid);
      });
    else if (action === "end") sfu = await sfuSideEffect((s) => s.deleteRoom(id));
    return { ...res, sfu };
  });

  fastify.post("/api/omniverse/boardroom/live/rooms/:id/chat", async (req, reply) => {
    const id = meetingIdOf(req, reply);
    if (!id) return;
    const body = asObj(req.body);
    const res = registry.boardroomLive.sendChat(id, sessionOf(req), String(body.text ?? ""));
    if (!res.ok) return reply.status(statusForCode(res.code)).send(res);
    return res;
  });

  // WebRTC SDP offer/answer & ICE candidate relay (P2P mesh mode)
  fastify.post("/api/omniverse/boardroom/live/rooms/:id/signal", async (req, reply) => {
    const id = meetingIdOf(req, reply);
    if (!id) return;
    const body = asObj(req.body);
    const type = String(body.type ?? "");
    if (!["offer", "answer", "ice-candidate"].includes(type)) {
      return reply.status(400).send({ ok: false, code: "INVALID_SIGNAL", error: "Invalid WebRTC signal type." });
    }
    const res = registry.boardroomLive.enqueueSignal(id, sessionOf(req), {
      toParticipantId: String(body.toParticipantId ?? ""),
      type: type as "offer" | "answer" | "ice-candidate",
      payload: body.payload,
    });
    if (!res.ok) return reply.status(statusForCode(res.code)).send(res);
    return res;
  });

  fastify.get("/api/omniverse/boardroom/live/rooms/:id/poll", async (req, reply) => {
    const id = meetingIdOf(req, reply);
    if (!id) return;
    const q = asObj(req.query);
    const res = registry.boardroomLive.poll(id, sessionOf(req), Number(q.since ?? 0));
    if (!res.ok) return reply.status(statusForCode(res.code)).send(res);
    return res;
  });

  // Short-lived LiveKit SFU access token — only for authenticated, admitted participants.
  fastify.post("/api/omniverse/boardroom/live/rooms/:id/media-token", async (req, reply) => {
    if (!mediaTokenLimiter.allow(clientKey(req))) return reply.status(429).send({ ok: false, code: "RATE_LIMITED", error: "Too many requests." });
    const id = meetingIdOf(req, reply);
    if (!id) return;
    const cfg = readLiveKitConfig();
    if (!cfg) {
      return reply.status(409).send({ ok: false, code: "SFU_NOT_CONFIGURED", error: "LiveKit SFU is not configured; using P2P mesh." });
    }
    const auth = registry.boardroomLive.authenticate(id, sessionOf(req));
    if (!auth.ok) return reply.status(statusForCode(auth.code)).send(auth);
    const { room, participant } = auth;
    if (room.ended || participant.status !== "IN_ROOM") {
      return reply.status(403).send({ ok: false, code: "NOT_IN_MEETING", error: "You must be admitted to the meeting first." });
    }
    const privileged = participant.role !== "PARTICIPANT";
    const sources = ["camera", "microphone"];
    if (privileged || room.permissions.allowScreenShare) sources.push("screen_share", "screen_share_audio");
    const { token, expiresAt } = mintLiveKitToken(cfg, {
      identity: participant.id,
      name: participant.name,
      ttlSeconds: 10 * 60,
      metadata: JSON.stringify({ role: participant.role }),
      grant: {
        room: room.meetingId,
        roomJoin: true,
        canPublish: true,
        canSubscribe: true,
        canPublishData: false,
        canPublishSources: sources,
      },
    });
    return { ok: true, url: cfg.wsUrl, token, expiresAt, iceServers: buildIceServers(participant.id).iceServers };
  });
}
