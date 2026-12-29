import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Fastify from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import { createAdminAuthenticator } from "../../auth.js";
import { registerOmniverseRoutes } from "../routes.js";
import { BoardroomLiveManager, TIMEOUT_AFTER_MS } from "./live-room.js";
import { registerBoardroomLiveRoutes } from "./live-routes.js";
import {
  LiveKitRoomService,
  buildIceServers,
  mintLiveKitToken,
  readLiveKitConfig,
  verifyLiveKitToken,
} from "./livekit-sfu.js";

const STRONG_PW = "BoardroomLiveTest!2026#Zoom";
const tempDirs: string[] = [];

function makeTempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "omni-live-"));
  tempDirs.push(dir);
  return dir;
}

function cookiePair(header: string | string[] | undefined): string {
  const raw = Array.isArray(header) ? header[0] : header;
  expect(raw).toBeTruthy();
  return String(raw).split(";")[0];
}

afterEach(() => {
  delete process.env.OMNIVERSE_STATE_PATH;
  delete process.env.LIVEKIT_URL;
  delete process.env.LIVEKIT_HTTP_URL;
  delete process.env.LIVEKIT_API_KEY;
  delete process.env.LIVEKIT_API_SECRET;
  delete process.env.TURN_URLS;
  delete process.env.TURN_SHARED_SECRET;
  for (const d of tempDirs.splice(0, tempDirs.length)) {
    fs.rmSync(d, { recursive: true, force: true });
  }
});

describe("OMNIVERSE BOARDROOM LIVE — Security, Roles, Permissions, Reconnection, Persistence & LiveKit SFU", () => {
  it("enforces host/co-host/participant permissions, waiting room, lock, screen-share exclusivity, removal session revocation, and invite rotation", async () => {
    const dir = makeTempDir();
    process.env.OMNIVERSE_STATE_PATH = path.join(dir, "state.json");
    const app = Fastify();
    const adminAuth = createAdminAuthenticator({ ADMIN_PASSWORD: STRONG_PW });
    registerOmniverseRoutes(app, adminAuth);
    registerBoardroomLiveRoutes(app, adminAuth);
    await app.ready();

    try {
      const login = await app.inject({ method: "POST", url: "/api/omniverse/auth/login", payload: { password: STRONG_PW } });
      const adminHeaders = { cookie: cookiePair(login.headers["set-cookie"]) };

      // Public config endpoint never leaks secrets and reports P2P_MESH by default
      const cfg0 = await app.inject({ method: "GET", url: "/api/omniverse/boardroom/live/config" });
      expect(cfg0.statusCode).toBe(200);
      expect(cfg0.json().mediaMode).toBe("P2P_MESH");
      expect(cfg0.json().recording).toBe("DISABLED");

      // Local LiveKit browser SDK bundle is served without external CDN dependency
      const sdk = await app.inject({ method: "GET", url: "/vendor/livekit-client.umd.js" });
      expect(sdk.statusCode).toBe(200);
      expect(sdk.headers["content-type"]).toContain("application/javascript");
      expect(sdk.body.length).toBeGreaterThan(50_000);

      // Host creates meeting with waiting room enabled
      const created = await app.inject({
        method: "POST",
        url: "/api/omniverse/boardroom/live/rooms",
        headers: adminHeaders,
        payload: { title: "Boardroom Multi-Peer QA", hostName: "Owner (Host)", waitingRoomEnabled: true },
      });
      expect(created.statusCode).toBe(200);
      const { room, inviteToken, sessionToken: hostSession } = created.json();
      const mid = room.meetingId;

      // Invite-info requires exact token
      expect(
        (await app.inject({
          method: "POST",
          url: `/api/omniverse/boardroom/live/rooms/${mid}/invite-info`,
          payload: { inviteToken: "wrong" },
        })).statusCode,
      ).toBe(403);
      expect(
        (await app.inject({
          method: "POST",
          url: `/api/omniverse/boardroom/live/rooms/${mid}/invite-info`,
          payload: { inviteToken },
        })).statusCode,
      ).toBe(200);

      // Guest A, Guest B, Guest C join into Waiting Room
      const jA = (await app.inject({ method: "POST", url: `/api/omniverse/boardroom/live/rooms/${mid}/join`, payload: { name: "Alice", inviteToken } })).json();
      const jB = (await app.inject({ method: "POST", url: `/api/omniverse/boardroom/live/rooms/${mid}/join`, payload: { name: "Bob", inviteToken } })).json();
      const jC = (await app.inject({ method: "POST", url: `/api/omniverse/boardroom/live/rooms/${mid}/join`, payload: { name: "Charlie", inviteToken } })).json();
      expect(jA.participant.status).toBe("WAITING");
      expect(jB.participant.status).toBe("WAITING");
      expect(jC.participant.status).toBe("WAITING");

      // Waiting participant CANNOT chat or send WebRTC signals before admission
      expect(
        (await app.inject({
          method: "POST",
          url: `/api/omniverse/boardroom/live/rooms/${mid}/chat`,
          headers: { "x-omni-live-session": jA.sessionToken },
          payload: { text: "Sneaking in early" },
        })).statusCode,
      ).toBe(403);

      // Deny Charlie; Admit Alice & Bob
      await app.inject({
        method: "POST",
        url: `/api/omniverse/boardroom/live/rooms/${mid}/host`,
        headers: { "x-omni-live-session": hostSession },
        payload: { action: "deny", targetParticipantId: jC.participant.id },
      });
      const charliePoll = await app.inject({
        method: "GET",
        url: `/api/omniverse/boardroom/live/rooms/${mid}/poll`,
        headers: { "x-omni-live-session": jC.sessionToken },
      });
      expect(charliePoll.json().self.status).toBe("DENIED");

      const admitAll = await app.inject({
        method: "POST",
        url: `/api/omniverse/boardroom/live/rooms/${mid}/host`,
        headers: { "x-omni-live-session": hostSession },
        payload: { action: "admit_all" },
      });
      expect(admitAll.json().room.participants).toHaveLength(3); // Host + Alice + Bob

      // Regular participant Alice CANNOT execute host actions (403)
      const aliceIllegalMute = await app.inject({
        method: "POST",
        url: `/api/omniverse/boardroom/live/rooms/${mid}/host`,
        headers: { "x-omni-live-session": jA.sessionToken },
        payload: { action: "mute", targetParticipantId: jB.participant.id },
      });
      expect(aliceIllegalMute.statusCode).toBe(403);

      // Host promotes Alice to COHOST -> Alice CAN mute Bob, CANNOT end meeting for all (403)
      expect(
        (await app.inject({
          method: "POST",
          url: `/api/omniverse/boardroom/live/rooms/${mid}/host`,
          headers: { "x-omni-live-session": hostSession },
          payload: { action: "make_cohost", targetParticipantId: jA.participant.id },
        })).statusCode,
      ).toBe(200);
      expect(
        (await app.inject({
          method: "POST",
          url: `/api/omniverse/boardroom/live/rooms/${mid}/host`,
          headers: { "x-omni-live-session": jA.sessionToken },
          payload: { action: "mute", targetParticipantId: jB.participant.id },
        })).statusCode,
      ).toBe(200);
      expect(
        (await app.inject({
          method: "POST",
          url: `/api/omniverse/boardroom/live/rooms/${mid}/host`,
          headers: { "x-omni-live-session": jA.sessionToken },
          payload: { action: "end" },
        })).statusCode,
      ).toBe(403);

      // Screen-share exclusivity: Alice shares screen; Bob gets 409 SCREEN_SHARE_BUSY until Alice stops
      expect(
        (await app.inject({
          method: "POST",
          url: `/api/omniverse/boardroom/live/rooms/${mid}/self`,
          headers: { "x-omni-live-session": jA.sessionToken },
          payload: { screenSharing: true },
        })).statusCode,
      ).toBe(200);
      expect(
        (await app.inject({
          method: "POST",
          url: `/api/omniverse/boardroom/live/rooms/${mid}/self`,
          headers: { "x-omni-live-session": jB.sessionToken },
          payload: { screenSharing: true },
        })).statusCode,
      ).toBe(409);

      // Host disables participant chat, unmute, camera & screen share -> Bob is blocked (403)
      await app.inject({
        method: "POST",
        url: `/api/omniverse/boardroom/live/rooms/${mid}/host`,
        headers: { "x-omni-live-session": hostSession },
        payload: {
          action: "set_permissions",
          permissions: { allowChat: false, allowUnmute: false, allowCamera: false, allowScreenShare: false },
        },
      });
      expect(
        (await app.inject({
          method: "POST",
          url: `/api/omniverse/boardroom/live/rooms/${mid}/chat`,
          headers: { "x-omni-live-session": jB.sessionToken },
          payload: { text: "Blocked chat" },
        })).statusCode,
      ).toBe(403);
      expect(
        (await app.inject({
          method: "POST",
          url: `/api/omniverse/boardroom/live/rooms/${mid}/self`,
          headers: { "x-omni-live-session": jB.sessionToken },
          payload: { micMuted: false },
        })).statusCode,
      ).toBe(403);
      expect(
        (await app.inject({
          method: "POST",
          url: `/api/omniverse/boardroom/live/rooms/${mid}/self`,
          headers: { "x-omni-live-session": jB.sessionToken },
          payload: { cameraOff: false },
        })).statusCode,
      ).toBe(403);

      // Host removes Bob -> Bob's session token is immediately revoked (401)
      await app.inject({
        method: "POST",
        url: `/api/omniverse/boardroom/live/rooms/${mid}/host`,
        headers: { "x-omni-live-session": hostSession },
        payload: { action: "remove", targetParticipantId: jB.participant.id },
      });
      expect(
        (await app.inject({
          method: "GET",
          url: `/api/omniverse/boardroom/live/rooms/${mid}/poll`,
          headers: { "x-omni-live-session": jB.sessionToken },
        })).statusCode,
      ).toBe(401);

      // Host rotates invite link -> old inviteToken rejected (403), new inviteToken works (until locked)
      const rot = await app.inject({
        method: "POST",
        url: `/api/omniverse/boardroom/live/rooms/${mid}/rotate-invite`,
        headers: adminHeaders,
      });
      expect(rot.statusCode).toBe(200);
      const newToken = rot.json().inviteToken;
      expect(newToken).not.toBe(inviteToken);
      expect(
        (await app.inject({
          method: "POST",
          url: `/api/omniverse/boardroom/live/rooms/${mid}/join`,
          payload: { name: "OldLinkGuest", inviteToken },
        })).statusCode,
      ).toBe(403);

      // Lock meeting -> even valid new inviteToken is blocked (403 MEETING_LOCKED)
      await app.inject({
        method: "POST",
        url: `/api/omniverse/boardroom/live/rooms/${mid}/host`,
        headers: { "x-omni-live-session": hostSession },
        payload: { action: "lock" },
      });
      expect(
        (await app.inject({
          method: "POST",
          url: `/api/omniverse/boardroom/live/rooms/${mid}/join`,
          payload: { name: "LateGuest", inviteToken: newToken },
        })).statusCode,
      ).toBe(403);
    } finally {
      await app.close();
    }
  });

  it("recovers timed-out participants on poll reconnection and persists room history without leaking tokens", () => {
    const mgr = new BoardroomLiveManager();
    const created = mgr.createRoom({ title: "Scheduled Strategy Sync", hostName: "Owner", waitingRoomEnabled: false });
    const joined = mgr.joinRoom(created.room.meetingId, { name: "Analyst", inviteToken: created.inviteToken });
    expect(joined.ok).toBe(true);
    if (!joined.ok) return;

    // Simulate network drop > TIMEOUT_AFTER_MS
    const internalRoom = mgr.getRoom(created.room.meetingId)!;
    const internalGuest = internalRoom.participants.get(joined.participant.id)!;
    internalGuest.lastSeenAt = Date.now() - TIMEOUT_AFTER_MS - 5_000;
    mgr.listRooms(); // triggers sweep -> marks TIMEOUT
    expect(internalGuest.status).toBe("LEFT");
    expect(internalGuest.leftReason).toBe("TIMEOUT");

    // Client poll resumes participant automatically
    const polled = mgr.poll(created.room.meetingId, joined.sessionToken);
    expect(polled.ok).toBe(true);
    if (polled.ok) {
      expect(polled.resumed).toBe(true);
      expect(polled.self.status).toBe("IN_ROOM");
    }

    // Exported state NEVER contains inviteToken or session hashes
    const exported = mgr.exportState();
    const serialized = JSON.stringify(exported);
    expect(serialized).not.toContain(created.inviteToken);
    expect(serialized).not.toContain(joined.sessionToken);

    const mgr2 = new BoardroomLiveManager();
    mgr2.hydrate(exported);
    expect(mgr2.listRooms()).toHaveLength(1);
    expect(mgr2.listRooms()[0]?.meetingId).toBe(created.room.meetingId);
  });

  it("mints & verifies LiveKit SFU HS256 JWTs, enforces /media-token admission, mirrors Twirp moderation, and generates coturn HMAC credentials", async () => {
    process.env.LIVEKIT_URL = "ws://127.0.0.1:7880";
    process.env.LIVEKIT_API_KEY = "lk_test_key_omniverse";
    process.env.LIVEKIT_API_SECRET = "lk_test_secret_omniverse_32_characters_min";
    process.env.TURN_URLS = "turn:turn.example.com:3478?transport=udp,turns:turn.example.com:5349";
    process.env.TURN_SHARED_SECRET = "coturn_static_secret_test_value_1234";

    const cfg = readLiveKitConfig()!;
    expect(cfg.wsUrl).toBe("ws://127.0.0.1:7880");
    expect(cfg.httpUrl).toBe("http://127.0.0.1:7880");

    const minted = mintLiveKitToken(cfg, {
      identity: "p_123",
      name: "Alice",
      ttlSeconds: 600,
      grant: { room: "OMN-1234-5678", roomJoin: true, canPublish: true, canSubscribe: true },
    });
    const verified = verifyLiveKitToken(cfg, minted.token);
    expect(verified?.sub).toBe("p_123");
    expect((verified?.video as { room: string }).room).toBe("OMN-1234-5678");
    expect(verifyLiveKitToken(cfg, `${minted.token}tampered`)).toBeNull();

    const turn = buildIceServers("p_123");
    expect(turn.turnConfigured).toBe(true);
    expect(turn.iceServers).toHaveLength(2);
    expect(turn.iceServers[1]?.username).toContain(":p_123");
    expect(turn.iceServers[1]?.credential).toBeTruthy();

    // Verify Twirp RoomService moderation contract with mock transport
    const twirpCalls: string[] = [];
    const svc = new LiveKitRoomService(cfg, async (url) => {
      twirpCalls.push(url);
      if (url.endsWith("/GetParticipant")) {
        return { ok: true, status: 200, json: async () => ({ tracks: [{ sid: "TR_MIC_1", source: "MICROPHONE" }] }) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    });
    expect((await svc.muteMicrophone("OMN-1234-5678", "p_123")).muted).toBe(1);
    await svc.removeParticipant("OMN-1234-5678", "p_123");
    await svc.deleteRoom("OMN-1234-5678");
    expect(twirpCalls.map((u) => u.split("/").pop())).toEqual([
      "GetParticipant",
      "MutePublishedTrack",
      "RemoveParticipant",
      "DeleteRoom",
    ]);

    // Verify /media-token endpoint grants token ONLY to admitted IN_ROOM participants
    const dir = makeTempDir();
    process.env.OMNIVERSE_STATE_PATH = path.join(dir, "state.json");
    const app = Fastify();
    const adminAuth = createAdminAuthenticator({ ADMIN_PASSWORD: STRONG_PW });
    registerOmniverseRoutes(app, adminAuth);
    registerBoardroomLiveRoutes(app, adminAuth);
    await app.ready();
    try {
      const login = await app.inject({ method: "POST", url: "/api/omniverse/auth/login", payload: { password: STRONG_PW } });
      const adminHeaders = { cookie: cookiePair(login.headers["set-cookie"]) };
      const created = (
        await app.inject({
          method: "POST",
          url: "/api/omniverse/boardroom/live/rooms",
          headers: adminHeaders,
          payload: { title: "SFU Token Test", waitingRoomEnabled: true },
        })
      ).json();
      const mid = created.room.meetingId;

      const guest = (
        await app.inject({
          method: "POST",
          url: `/api/omniverse/boardroom/live/rooms/${mid}/join`,
          payload: { name: "WaitingGuest", inviteToken: created.inviteToken },
        })
      ).json();

      // Denied while still in WAITING room
      expect(
        (await app.inject({
          method: "POST",
          url: `/api/omniverse/boardroom/live/rooms/${mid}/media-token`,
          headers: { "x-omni-live-session": guest.sessionToken },
        })).statusCode,
      ).toBe(403);

      // Admitted -> receives valid signed LiveKit JWT + TURN ICE servers
      await app.inject({
        method: "POST",
        url: `/api/omniverse/boardroom/live/rooms/${mid}/host`,
        headers: adminHeaders,
        payload: { action: "admit", targetParticipantId: guest.participant.id },
      });
      const mt = await app.inject({
        method: "POST",
        url: `/api/omniverse/boardroom/live/rooms/${mid}/media-token`,
        headers: { "x-omni-live-session": guest.sessionToken },
      });
      expect(mt.statusCode).toBe(200);
      expect(mt.json().url).toBe("ws://127.0.0.1:7880");
      const decoded = verifyLiveKitToken(cfg, mt.json().token);
      expect(decoded?.sub).toBe(guest.participant.id);
    } finally {
      await app.close();
    }
  });
});
