import crypto from "node:crypto";

/**
 * OMNIVERSE BOARDROOM LIVE — LiveKit (open-source SFU) + coturn (TURN) integration.
 *
 * Zero-dependency implementation:
 * - LiveKit access tokens are standard HS256 JWTs signed with LIVEKIT_API_SECRET.
 * - Server-side moderation uses LiveKit's documented Twirp RoomService HTTP API
 *   (RemoveParticipant, GetParticipant, MutePublishedTrack, DeleteRoom).
 * - TURN credentials use coturn's documented "TURN REST API" (static-auth-secret)
 *   scheme: username = "<unixExpiry>:<participantId>", credential = base64(HMAC-SHA1(secret, username)).
 *
 * Nothing here is active unless the owner configures the environment variables.
 * When LIVEKIT_* is not set, the Boardroom falls back to honest P2P mesh WebRTC
 * (suitable for 1:1 and very small groups only) and reports that clearly.
 */

export interface LiveKitConfig {
  wsUrl: string;
  httpUrl: string;
  apiKey: string;
  apiSecret: string;
}

export interface IceServerConfig {
  urls: string[];
  username?: string;
  credential?: string;
}

export type MediaMode = "SFU_LIVEKIT" | "P2P_MESH";

export function readLiveKitConfig(env: NodeJS.ProcessEnv = process.env): LiveKitConfig | null {
  const wsUrl = (env.LIVEKIT_URL || "").trim();
  const apiKey = (env.LIVEKIT_API_KEY || "").trim();
  const apiSecret = (env.LIVEKIT_API_SECRET || "").trim();
  if (!wsUrl || !apiKey || !apiSecret) return null;
  if (!/^wss?:\/\//i.test(wsUrl)) return null;
  const httpUrl = (env.LIVEKIT_HTTP_URL || wsUrl.replace(/^ws/i, "http")).trim().replace(/\/+$/, "");
  return { wsUrl, httpUrl, apiKey, apiSecret };
}

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

export interface LiveKitGrant {
  room: string;
  roomJoin?: boolean;
  roomAdmin?: boolean;
  roomCreate?: boolean;
  canPublish?: boolean;
  canSubscribe?: boolean;
  canPublishData?: boolean;
  canPublishSources?: string[];
  hidden?: boolean;
}

export function mintLiveKitToken(
  cfg: LiveKitConfig,
  input: { identity: string; name?: string; grant: LiveKitGrant; ttlSeconds: number; metadata?: string },
): { token: string; expiresAt: number } {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + Math.max(30, Math.min(input.ttlSeconds, 6 * 3600));
  const header = { alg: "HS256", typ: "JWT" };
  const payload: Record<string, unknown> = {
    iss: cfg.apiKey,
    sub: input.identity,
    nbf: now - 5,
    iat: now,
    exp,
    jti: crypto.randomUUID(),
    video: input.grant,
  };
  if (input.name) payload.name = input.name;
  if (input.metadata) payload.metadata = input.metadata;
  const signingInput = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const sig = crypto.createHmac("sha256", cfg.apiSecret).update(signingInput).digest("base64url");
  return { token: `${signingInput}.${sig}`, expiresAt: exp * 1000 };
}

/** Verifies an HS256 LiveKit JWT (used by tests and diagnostics). */
export function verifyLiveKitToken(cfg: LiveKitConfig, token: string): Record<string, unknown> | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const expected = crypto.createHmac("sha256", cfg.apiSecret).update(`${parts[0]}.${parts[1]}`).digest();
  const given = Buffer.from(parts[2] ?? "", "base64url");
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1] ?? "", "base64url").toString("utf8")) as Record<string, unknown>;
    if (typeof payload.exp === "number" && payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}>;

/** Minimal LiveKit RoomService client (Twirp JSON over HTTP). */
export class LiveKitRoomService {
  constructor(
    private readonly cfg: LiveKitConfig,
    private readonly fetchImpl: FetchLike = (url, init) => fetch(url, init) as unknown as ReturnType<FetchLike>,
  ) {}

  private async call(method: string, room: string, body: Record<string, unknown>, extraGrant: Partial<LiveKitGrant> = {}) {
    const { token } = mintLiveKitToken(this.cfg, {
      identity: "omniverse-server",
      grant: { room, roomAdmin: true, ...extraGrant },
      ttlSeconds: 60,
    });
    const res = await this.fetchImpl(`${this.cfg.httpUrl}/twirp/livekit.RoomService/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, json: json as Record<string, unknown> };
  }

  removeParticipant(room: string, identity: string) {
    return this.call("RemoveParticipant", room, { room, identity });
  }

  async muteMicrophone(room: string, identity: string) {
    const info = await this.call("GetParticipant", room, { room, identity });
    if (!info.ok) return { ok: false, status: info.status, muted: 0 };
    const tracks = Array.isArray(info.json.tracks) ? (info.json.tracks as Array<Record<string, unknown>>) : [];
    let muted = 0;
    for (const t of tracks) {
      const isMic = t.source === "MICROPHONE" || t.source === 2 || t.type === "AUDIO" || t.type === 0;
      if (!isMic || typeof t.sid !== "string") continue;
      const r = await this.call("MutePublishedTrack", room, { room, identity, track_sid: t.sid, muted: true });
      if (r.ok) muted += 1;
    }
    return { ok: true, status: 200, muted };
  }

  deleteRoom(room: string) {
    return this.call("DeleteRoom", room, { room }, { roomCreate: true });
  }
}

/**
 * ICE servers for P2P mesh / SFU fallback.
 * STUN: public Google STUN (free). TURN: only if the owner deploys coturn and sets
 * TURN_URLS + TURN_SHARED_SECRET. Credentials are short-lived (default 1 hour).
 */
export function buildIceServers(participantId: string, env: NodeJS.ProcessEnv = process.env, ttlSeconds = 3600): {
  iceServers: IceServerConfig[];
  turnConfigured: boolean;
} {
  const iceServers: IceServerConfig[] = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
  const turnUrls = (env.TURN_URLS || "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^turns?:/i.test(s));
  const secret = (env.TURN_SHARED_SECRET || "").trim();
  if (turnUrls.length > 0 && secret) {
    const username = `${Math.floor(Date.now() / 1000) + ttlSeconds}:${participantId}`;
    const credential = crypto.createHmac("sha1", secret).update(username).digest("base64");
    iceServers.push({ urls: turnUrls, username, credential });
    return { iceServers, turnConfigured: true };
  }
  return { iceServers, turnConfigured: false };
}
