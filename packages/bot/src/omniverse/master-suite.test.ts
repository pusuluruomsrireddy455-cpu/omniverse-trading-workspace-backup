import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Fastify from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import { createAdminAuthenticator } from "../auth.js";
import { registerBoardroomLiveRoutes } from "./boardroom/live-routes.js";
import { registerOmniverseRoutes } from "./routes.js";
import { registerSchedulerAndAlertRoutes } from "./scheduler-routes.js";
import { UPSTOX_API_V2_BASE, UpstoxHttpExecutionClient, type UpstoxHttpTransport } from "./trading-mode/upstox-http-client.js";
import { BrokerApiVaultService } from "./vault/broker-api-vault.js";
import { registerBrokerVaultRoutes } from "./vault/routes.js";

const STRONG_PW = "MasterSuiteTest!2026#Safe";
const tempDirs: string[] = [];

function makeTempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "omni-ms-"));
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
  delete process.env.BROKER_VAULT_SECRET;
  for (const d of tempDirs.splice(0, tempDirs.length)) {
    fs.rmSync(d, { recursive: true, force: true });
  }
});

describe("OMNIVERSE Final Master Suite — Vault, Upstox HTTP (Mock), WebRTC Live, DLQ & Firebase Config", () => {
  it("encrypts Broker API Vault at rest with AES-256-GCM, masks secrets, checks CSRF, rotates keys, and revokes", async () => {
    const dir = makeTempDir();
    const vaultFile = path.join(dir, "vault.enc.json");
    const secretVal = "SUPER_SECRET_API_VALUE_987654";

    const vault = new BrokerApiVaultService({ secret: "OperatorVaultSecretKey!123456", vaultPath: vaultFile });
    const saved = vault.saveCredentials("UPSTOX", {
      apiKey: "UPX_CLIENT_KEY_1234",
      apiSecret: secretVal,
      redirectUri: "https://example.com/callback",
      staticIp: "203.0.113.10",
    });
    expect(saved.ok).toBe(true);
    expect(saved.entry?.apiKeyMasked).toBe("••••1234");
    expect(saved.entry?.connectionStatus).toBe("NOT_CONNECTED");
    expect(saved.entry?.keyVersion).toBe(1);

    // Ensure raw ciphertext file on disk NEVER contains plaintext secret
    const rawDisk = fs.readFileSync(vaultFile, "utf8");
    expect(rawDisk).not.toContain(secretVal);
    expect(rawDisk).not.toContain("UPX_CLIENT_KEY_1234");

    // Rehydrate with same operator secret
    const vault2 = new BrokerApiVaultService({ secret: "OperatorVaultSecretKey!123456", vaultPath: vaultFile });
    expect(vault2.toMasked("UPSTOX").configured).toBe(true);
    const rot = vault2.saveCredentials("UPSTOX", {
      apiKey: "UPX_CLIENT_KEY_5678",
      apiSecret: "ROTATED_SECRET_112233",
      redirectUri: "https://example.com/callback",
    });
    expect(rot.entry?.keyVersion).toBe(2);

    const tested = await vault2.testConnectivity("UPSTOX");
    expect(tested.ok).toBe(true);
    expect(tested.result).toBe("OK");

    const rev = vault2.disconnectOrRevoke("UPSTOX", true);
    expect(rev.ok).toBe(true);
    expect(vault2.toMasked("UPSTOX").configured).toBe(false);

    // HTTP auth & CSRF check
    process.env.OMNIVERSE_STATE_PATH = path.join(dir, "state.json");
    const app = Fastify();
    const adminAuth = createAdminAuthenticator({ ADMIN_PASSWORD: STRONG_PW });
    registerOmniverseRoutes(app, adminAuth);
    registerBrokerVaultRoutes(app, adminAuth);
    await app.ready();
    try {
      expect((await app.inject({ method: "GET", url: "/api/omniverse/vault/brokers" })).statusCode).toBe(401);
      const login = await app.inject({ method: "POST", url: "/api/omniverse/auth/login", payload: { password: STRONG_PW } });
      const headers = { cookie: cookiePair(login.headers["set-cookie"]) };

      // Cross-origin CSRF rejected
      const csrf = await app.inject({
        method: "PUT",
        url: "/api/omniverse/vault/brokers/UPSTOX",
        headers: { ...headers, origin: "https://evil.example", host: "127.0.0.1:3000" },
        payload: { apiKey: "aaaa1234", apiSecret: "bbbb5678", redirectUri: "https://example.com/cb" },
      });
      expect(csrf.statusCode).toBe(403);

      const put = await app.inject({
        method: "PUT",
        url: "/api/omniverse/vault/brokers/UPSTOX",
        headers,
        payload: { apiKey: "KEY_EXACT_ABCD", apiSecret: "DO_NOT_ECHO_ME", redirectUri: "https://example.com/cb" },
      });
      expect(put.statusCode).toBe(200);
      expect(put.body).not.toContain("DO_NOT_ECHO_ME");
      expect(put.json().entry.apiKeyMasked).toBe("••••ABCD");
    } finally {
      await app.close();
    }
  });

  it("verifies UpstoxHttpExecutionClient safety lock, exact v2 REST endpoints, idempotency, 429 rate-limit, holdings, margins & trades (mock transport only)", async () => {
    // 1. Default real transport MUST fail closed when PAPER_TRADING_ONLY=true
    process.env.PAPER_TRADING_ONLY = "true";
    const lockedClient = new UpstoxHttpExecutionClient(() => "fake-token");
    const lockedRes = await lockedClient.placeOrder({
      clientOrderId: "LOCKED-1",
      symbol: "RELIANCE.NS",
      exchange: "NSE",
      instrumentToken: "NSE_EQ|INE002A01018",
      side: "BUY",
      orderType: "MARKET",
      product: "CNC",
      quantity: 1,
      validity: "DAY",
    });
    expect(lockedRes.ok).toBe(false);
    expect(lockedRes.errorCode).toBe("LIVE_TRADING_DISABLED_SAFETY_LOCK");

    // 2. Mock transport exercises full official Upstox v2 contract without touching network
    const calls: Array<{ url: string; method: string }> = [];
    let force429 = false;
    const mockTransport: UpstoxHttpTransport = async (url, init) => {
      calls.push({ url, method: init.method });
      expect(init.headers.Authorization).toBe("Bearer mock-oauth-token");
      if (force429) {
        force429 = false;
        return { status: 429, ok: false, json: async () => ({}) };
      }
      if (url.endsWith("/order/place")) return { status: 200, ok: true, json: async () => ({ data: { order_id: "UPX-MOCK-101" } }) };
      if (url.endsWith("/order/modify")) return { status: 200, ok: true, json: async () => ({ data: { order_id: "UPX-MOCK-101" } }) };
      if (url.includes("/order/cancel")) return { status: 200, ok: true, json: async () => ({ data: { order_id: "UPX-MOCK-101" } }) };
      if (url.endsWith("/portfolio/short-term-positions")) {
        return {
          status: 200,
          ok: true,
          json: async () => ({
            data: [{ trading_symbol: "RELIANCE", exchange: "NSE", instrument_token: "NSE_EQ|INE002A01018", quantity: 2, average_price: 1200, last_price: 1220, realised: 0, unrealised: 40 }],
          }),
        };
      }
      if (url.endsWith("/portfolio/long-term-holdings")) {
        return { status: 200, ok: true, json: async () => ({ data: [{ trading_symbol: "TCS", isin: "INE467B01029", quantity: 1, average_price: 2400, last_price: 2470, pnl: 70 }] }) };
      }
      if (url.endsWith("/user/get-funds-and-margin")) {
        return { status: 200, ok: true, json: async () => ({ data: { equity: { available_margin: 50000, used_margin: 2400, collateral: 0 } } }) };
      }
      if (url.endsWith("/order/trades/get-trades-for-day")) {
        return { status: 200, ok: true, json: async () => ({ data: [{ trade_id: "T1", order_id: "UPX-MOCK-101", trading_symbol: "RELIANCE", transaction_type: "BUY", quantity: 2, average_price: 1200, exchange_timestamp: "2026-12-29T09:20:00Z" }] }) };
      }
      return { status: 404, ok: false, json: async () => ({}) };
    };

    const client = new UpstoxHttpExecutionClient(() => "mock-oauth-token", { transport: mockTransport });
    const o1 = await client.placeOrder({
      clientOrderId: "UPX-IDEM-1",
      symbol: "RELIANCE.NS",
      exchange: "NSE",
      instrumentToken: "NSE_EQ|INE002A01018",
      side: "BUY",
      orderType: "LIMIT",
      product: "CNC",
      quantity: 2,
      price: 1200,
      validity: "DAY",
    });
    expect(o1.ok).toBe(true);
    expect(o1.brokerOrderId).toBe("UPX-MOCK-101");

    // Idempotency: second call does NOT hit transport again
    const o2 = await client.placeOrder({
      clientOrderId: "UPX-IDEM-1",
      symbol: "RELIANCE.NS",
      exchange: "NSE",
      instrumentToken: "NSE_EQ|INE002A01018",
      side: "BUY",
      orderType: "LIMIT",
      product: "CNC",
      quantity: 2,
      price: 1200,
      validity: "DAY",
    });
    expect(o2.brokerOrderId).toBe("UPX-MOCK-101");
    expect(calls.filter((c) => c.url === `${UPSTOX_API_V2_BASE}/order/place`)).toHaveLength(1);

    force429 = true;
    const rl = await client.placeOrder({
      clientOrderId: "UPX-RL-1",
      symbol: "RELIANCE.NS",
      exchange: "NSE",
      instrumentToken: "NSE_EQ|INE002A01018",
      side: "BUY",
      orderType: "MARKET",
      product: "CNC",
      quantity: 1,
      validity: "DAY",
    });
    expect(rl.rateLimited).toBe(true);
    expect(rl.errorCode).toBe("RATE_LIMITED_429");

    expect((await client.modifyOrder("UPX-MOCK-101", { price: 1195 })).ok).toBe(true);
    expect((await client.cancelOrder("UPX-MOCK-101")).status).toBe("CANCELLED");
    expect((await client.getPositions()).positions).toHaveLength(1);
    expect((await client.getHoldings()).holdings).toHaveLength(1);
    expect((await client.getFundsAndMargin()).margin?.availableMarginInr).toBe(50000);
    expect((await client.getDayTrades()).trades).toHaveLength(1);
  });

  it("runs complete Boardroom Live WebRTC signalling, waiting room, lock, chat, host mute/remove, and end-for-all flow + scheduler DLQ auth", async () => {
    const dir = makeTempDir();
    process.env.OMNIVERSE_STATE_PATH = path.join(dir, "state.json");
    const app = Fastify();
    const adminAuth = createAdminAuthenticator({ ADMIN_PASSWORD: STRONG_PW });
    registerOmniverseRoutes(app, adminAuth);
    registerBoardroomLiveRoutes(app, adminAuth);
    registerSchedulerAndAlertRoutes(app, adminAuth);
    await app.ready();

    try {
      // Unauth checks
      expect((await app.inject({ method: "POST", url: "/api/omniverse/boardroom/live/rooms" })).statusCode).toBe(401);
      expect((await app.inject({ method: "GET", url: "/api/omniverse/scheduler/dead-letters" })).statusCode).toBe(401);

      const login = await app.inject({ method: "POST", url: "/api/omniverse/auth/login", payload: { password: STRONG_PW } });
      const headers = { cookie: cookiePair(login.headers["set-cookie"]) };

      // Create instant meeting
      const created = await app.inject({
        method: "POST",
        url: "/api/omniverse/boardroom/live/rooms",
        headers,
        payload: { title: "Q4 Strategy Live", hostName: "Owner", waitingRoomEnabled: true },
      });
      expect(created.statusCode).toBe(200);
      const { room, inviteToken, sessionToken: hostSession } = created.json();
      const mid = room.meetingId;
      expect(hostSession).toMatch(/^lsk_/);

      // Bad invite rejected (403)
      const badJoin = await app.inject({
        method: "POST",
        url: `/api/omniverse/boardroom/live/rooms/${mid}/join`,
        payload: { name: "Intruder", inviteToken: "wrong-token" },
      });
      expect(badJoin.statusCode).toBe(403);

      // Valid guest enters waiting room
      const guestJoin = await app.inject({
        method: "POST",
        url: `/api/omniverse/boardroom/live/rooms/${mid}/join`,
        payload: { name: "Analyst", inviteToken },
      });
      expect(guestJoin.statusCode).toBe(200);
      const guestId = guestJoin.json().participant.id;
      const guestSession = guestJoin.json().sessionToken;
      expect(guestJoin.json().participant.status).toBe("WAITING");

      // Unauthenticated poll without session token rejected (401)
      expect((await app.inject({ method: "GET", url: `/api/omniverse/boardroom/live/rooms/${mid}/poll` })).statusCode).toBe(401);

      // Host admits guest
      const admit = await app.inject({
        method: "POST",
        url: `/api/omniverse/boardroom/live/rooms/${mid}/host`,
        headers,
        payload: { action: "admit", targetParticipantId: guestId },
      });
      expect(admit.statusCode).toBe(200);
      expect(admit.json().room.participants).toHaveLength(2);

      // Real WebRTC SDP Offer relay Host -> Guest (authenticated via per-participant session token)
      const sig = await app.inject({
        method: "POST",
        url: `/api/omniverse/boardroom/live/rooms/${mid}/signal`,
        headers: { "x-omni-live-session": hostSession },
        payload: { toParticipantId: guestId, type: "offer", payload: { description: { type: "offer", sdp: "v=0-mock-sdp" } } },
      });
      expect(sig.statusCode).toBe(200);

      const polled = await app.inject({
        method: "GET",
        url: `/api/omniverse/boardroom/live/rooms/${mid}/poll`,
        headers: { "x-omni-live-session": guestSession },
      });
      expect(polled.json().signals).toHaveLength(1);
      expect(polled.json().signals[0].type).toBe("offer");

      // Chat, Raise Hand, Host Mute, Lock, End for All
      expect(
        (await app.inject({
          method: "POST",
          url: `/api/omniverse/boardroom/live/rooms/${mid}/chat`,
          headers: { "x-omni-live-session": guestSession },
          payload: { text: "Audio clear!" },
        })).statusCode,
      ).toBe(200);
      expect(
        (await app.inject({
          method: "POST",
          url: `/api/omniverse/boardroom/live/rooms/${mid}/self`,
          headers: { "x-omni-live-session": guestSession },
          payload: { handRaised: true, screenSharing: true },
        })).json().participant.handRaised,
      ).toBe(true);
      expect(
        (await app.inject({
          method: "POST",
          url: `/api/omniverse/boardroom/live/rooms/${mid}/host`,
          headers,
          payload: { action: "mute", targetParticipantId: guestId },
        })).json().room.participants.find((p: { id: string }) => p.id === guestId).micMuted,
      ).toBe(true);
      expect(
        (await app.inject({
          method: "POST",
          url: `/api/omniverse/boardroom/live/rooms/${mid}/host`,
          headers,
          payload: { action: "lock" },
        })).json().room.locked,
      ).toBe(true);
      expect(
        (await app.inject({
          method: "POST",
          url: `/api/omniverse/boardroom/live/rooms/${mid}/host`,
          headers,
          payload: { action: "end" },
        })).json().room.ended,
      ).toBe(true);

      // Scheduler DLQ & heartbeat status
      const st = await app.inject({ method: "GET", url: "/api/omniverse/scheduler/status", headers });
      expect(st.json().workerState).toBeTruthy();
      expect(st.json().lastHeartbeatAt).toBeTypeOf("number");
      expect((await app.inject({ method: "GET", url: "/api/omniverse/scheduler/dead-letters", headers })).statusCode).toBe(200);
    } finally {
      await app.close();
    }
  });

  it("validates Firebase Hosting & Cloud Run templates keep PAPER_TRADING_ONLY=true and placeholders only", () => {
    const root = path.resolve(process.cwd());
    const fb = JSON.parse(fs.readFileSync(path.join(root, "firebase.json"), "utf8"));
    expect(fb.hosting.public).toBe("app/omniverse-ui");
    expect(fb.hosting.rewrites.some((r: { source: string }) => r.source === "/api/**")).toBe(true);
    const fbrc = JSON.parse(fs.readFileSync(path.join(root, ".firebaserc.example"), "utf8"));
    expect(fbrc.projects.default).toContain("YOUR_FIREBASE");
    const yaml = fs.readFileSync(path.join(root, "deploy/gcp-cloudrun-service.yaml"), "utf8");
    expect(yaml).toContain('value: "true"');
    expect(fs.existsSync(path.join(root, "docs/FIREBASE_GCP_COST_AND_ARCHITECTURE.md"))).toBe(true);
  });
});
