import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Fastify from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import { createAdminAuthenticator } from "../../auth.js";
import { OmniverseRegistry } from "../registry.js";
import { registerOmniverseRoutes } from "../routes.js";
import { registerOmniverseUpgradeRoutes } from "../upgrade-routes.js";
import { registerBoardroomRoutes } from "./routes.js";
import { redactSecrets } from "./helpers.js";
import { ALL_BOARDROOM_ENGINES } from "./engine-adapters.js";

const STRONG_PW = "BoardroomTest!2026#SecureKey";
const tempDirs: string[] = [];

function makeTempStatePath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "omni-boardroom-test-"));
  tempDirs.push(dir);
  return path.join(dir, "state.json");
}

function cookiePairFrom(header: string | string[] | undefined): string {
  const raw = Array.isArray(header) ? header[0] : header;
  expect(raw).toBeTruthy();
  return String(raw).split(";")[0];
}

afterEach(() => {
  delete process.env.OMNIVERSE_STATE_PATH;
  for (const dir of tempDirs.splice(0, tempDirs.length)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("OMNIVERSE BOARDROOM — Intelligence & Governance Chamber", () => {
  it("blocks unauthorized users from all Boardroom endpoints and meeting history (401)", async () => {
    process.env.PAPER_TRADING_ONLY = "true";
    process.env.OMNIVERSE_STATE_PATH = makeTempStatePath();

    const app = Fastify();
    const adminAuth = createAdminAuthenticator({ ADMIN_PASSWORD: STRONG_PW });
    registerOmniverseRoutes(app, adminAuth);
    registerOmniverseUpgradeRoutes(app, adminAuth);
    registerBoardroomRoutes(app, adminAuth);
    await app.ready();

    try {
      for (const req of [
        { method: "GET" as const, url: "/api/omniverse/boardroom/overview" },
        { method: "GET" as const, url: "/api/omniverse/boardroom/meetings" },
        { method: "POST" as const, url: "/api/omniverse/boardroom/meetings/start", payload: {} },
        { method: "GET" as const, url: "/api/omniverse/boardroom/tasks" },
        { method: "POST" as const, url: "/api/omniverse/boardroom/tasks", payload: { title: "Unauthorized task" } },
        { method: "GET" as const, url: "/api/omniverse/boardroom/schedules" },
      ]) {
        const res = await app.inject(req);
        expect(res.statusCode, `expected 401 for ${req.method} ${req.url}`).toBe(401);
      }
    } finally {
      await app.close();
    }
  });

  it("supports full meeting lifecycle, all 8 grounded engine members, Q&A, minutes export, redaction, tasks, and safety locks", async () => {
    process.env.PAPER_TRADING_ONLY = "true";
    process.env.OMNIVERSE_STATE_PATH = makeTempStatePath();

    const app = Fastify();
    const adminAuth = createAdminAuthenticator({ ADMIN_PASSWORD: STRONG_PW });
    registerOmniverseRoutes(app, adminAuth);
    registerOmniverseUpgradeRoutes(app, adminAuth);
    registerBoardroomRoutes(app, adminAuth);
    await app.ready();

    try {
      const login = await app.inject({
        method: "POST",
        url: "/api/omniverse/auth/login",
        payload: { password: STRONG_PW },
      });
      expect(login.statusCode).toBe(200);
      const cookie = cookiePairFrom(login.headers["set-cookie"]);
      const headers = { cookie };

      // Start instant meeting
      const startRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/boardroom/meetings/start",
        headers,
        payload: { title: "Release Readiness Boardroom" },
      });
      expect(startRes.statusCode).toBe(201);
      const mtg = startRes.json().meeting;
      expect(mtg.id).toMatch(/^MTG-/);
      expect(mtg.status).toBe("ACTIVE");
      expect(mtg.paperTradingOnly).toBe(true);
      expect(mtg.liveExecutionAllowed).toBe(false);
      expect(mtg.participants).toHaveLength(8);
      for (const eng of ALL_BOARDROOM_ENGINES) {
        expect(mtg.participants).toContain(eng);
      }
      expect(mtg.memberReports).toHaveLength(8);
      expect(mtg.memberReports.every((r: { reportMode: string }) => r.reportMode === "DETERMINISTIC_BACKEND_ADAPTER")).toBe(true);
      expect(mtg.unavailableItems.length).toBeGreaterThan(0);

      // Ask several required operational questions + test secret redaction
      const q1 = await app.inject({
        method: "POST",
        url: `/api/omniverse/boardroom/meetings/${mtg.id}/ask`,
        headers,
        payload: { question: "Why is the Indian market data delayed?" },
      });
      expect(q1.statusCode).toBe(200);
      const q1Body = q1.json().meeting;
      expect(
        q1Body.discussion.some((m: { content: string }) => /Yahoo Finance|delayed|broker/i.test(m.content)),
      ).toBe(true);

      const q2 = await app.inject({
        method: "POST",
        url: `/api/omniverse/boardroom/meetings/${mtg.id}/ask`,
        headers,
        payload: {
          question: `Show me the current portfolio reconciliation. ADMIN_PASSWORD=${STRONG_PW}`,
        },
      });
      expect(q2.statusCode).toBe(200);
      const q2Text = JSON.stringify(q2.json().meeting);
      expect(q2Text).toContain("₹");
      expect(q2Text).not.toContain(STRONG_PW);
      expect(q2Text).toContain("[REDACTED]");

      // Propose, approve, and reject tasks — verify rejected tasks cannot enter IN_PROGRESS
      const t1Res = await app.inject({
        method: "POST",
        url: "/api/omniverse/boardroom/tasks",
        headers,
        payload: { meetingId: mtg.id, title: "Connect read-only broker feed", priority: "HIGH" },
      });
      expect(t1Res.statusCode).toBe(201);
      const t1 = t1Res.json().task;
      expect(t1.autoExecutable).toBe(false);

      const approveRes = await app.inject({
        method: "POST",
        url: `/api/omniverse/boardroom/tasks/${t1.id}/approve`,
        headers,
        payload: { note: "Owner approved for next sprint" },
      });
      expect(approveRes.statusCode).toBe(200);
      expect(approveRes.json().task.approvalState).toBe("APPROVED");

      const t2Res = await app.inject({
        method: "POST",
        url: "/api/omniverse/boardroom/tasks",
        headers,
        payload: { meetingId: mtg.id, title: "Enable live money trading", priority: "CRITICAL" },
      });
      const t2 = t2Res.json().task;
      const rejectRes = await app.inject({
        method: "POST",
        url: `/api/omniverse/boardroom/tasks/${t2.id}/reject`,
        headers,
        payload: { note: "Blocked by PAPER_TRADING_ONLY policy" },
      });
      expect(rejectRes.statusCode).toBe(200);
      expect(rejectRes.json().task.approvalState).toBe("REJECTED");
      expect(rejectRes.json().task.status).toBe("REJECTED");

      const badPromote = await app.inject({
        method: "PATCH",
        url: `/api/omniverse/boardroom/tasks/${t2.id}`,
        headers,
        payload: { status: "IN_PROGRESS" },
      });
      expect(badPromote.statusCode).toBe(400);

      // Export Markdown and JSON minutes (secrets redacted)
      const mdRes = await app.inject({
        method: "GET",
        url: `/api/omniverse/boardroom/meetings/${mtg.id}/export?format=markdown`,
        headers,
      });
      expect(mdRes.statusCode).toBe(200);
      expect(mdRes.headers["content-type"]).toContain("text/markdown");
      expect(mdRes.body).toContain(mtg.id);
      expect(mdRes.body).not.toContain(STRONG_PW);

      const jsonRes = await app.inject({
        method: "GET",
        url: `/api/omniverse/boardroom/meetings/${mtg.id}/export?format=json`,
        headers,
      });
      expect(jsonRes.statusCode).toBe(200);
      expect(jsonRes.body).not.toContain(STRONG_PW);

      // End meeting and verify searchable history
      const endRes = await app.inject({
        method: "POST",
        url: `/api/omniverse/boardroom/meetings/${mtg.id}/end`,
        headers,
        payload: { closingNote: "All checks reviewed." },
      });
      expect(endRes.statusCode).toBe(200);
      expect(endRes.json().meeting.status).toBe("ENDED");
      expect(endRes.json().meeting.finalMinutes).toContain("# OMNIVERSE BOARDROOM MINUTES");

      const searchRes = await app.inject({
        method: "GET",
        url: "/api/omniverse/boardroom/meetings?search=Readiness",
        headers,
      });
      expect(searchRes.statusCode).toBe(200);
      expect(searchRes.json().meetings.some((m: { id: string }) => m.id === mtg.id)).toBe(true);

      // Optional schedule CRUD (never auto-executes trades/code)
      const schedRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/boardroom/schedules",
        headers,
        payload: { cadence: "DAILY_SYSTEM_HEALTH", enabled: false },
      });
      expect(schedRes.statusCode).toBe(201);
      const sched = schedRes.json().schedule;
      expect(sched.autoExecuteTradesOrCode).toBe(false);

      const delSched = await app.inject({
        method: "DELETE",
        url: `/api/omniverse/boardroom/schedules/${sched.id}`,
        headers,
      });
      expect(delSched.statusCode).toBe(200);

      // Cannot bypass OMNI GUARD or enable live trading via any meeting action
      const healthAfter = await app.inject({ method: "GET", url: "/api/omniverse/health" });
      expect(healthAfter.json().paperTradingOnly).toBe(true);
    } finally {
      await app.close();
    }
  });

  it("persists meeting minutes and tasks across OmniverseRegistry rehydration and redacts secrets", () => {
    const statePath = makeTempStatePath();
    process.env.OMNIVERSE_STATE_PATH = statePath;

    const reg1 = new OmniverseRegistry({ persist: true });
    const ctx = {
      generatedAt: Date.now(),
      paperTradingOnly: true as const,
      adminAuthEnabled: true,
      singleTenantMode: true as const,
      istClock: "2026-12-29 09:45:00 IST",
      nseSession: "OPEN",
      bseSession: "OPEN",
      opsStatus: "HEALTHY",
      databaseStatus: "HEALTHY",
      persistenceStatus: "HEALTHY",
      auditChainValid: true,
      providers: { yahooPublicChart: "OK" },
      fxUsdInr: { available: false, rate: null, provider: null, provenance: "UNAVAILABLE", timestamp: null },
    };
    const mtg = reg1.boardroom.startMeeting(reg1, ctx, { title: "Persistence Test" });
    reg1.boardroom.proposeTask({ meetingId: mtg.id, title: "Persist task check", priority: "HIGH" });
    reg1.flushPersist();
    reg1.dispose();

    const reg2 = new OmniverseRegistry({ persist: true });
    expect(reg2.boardroom.getMeeting(mtg.id)?.title).toBe("Persistence Test");
    expect(reg2.boardroom.listTasks().some((t) => t.title === "Persist task check")).toBe(true);
    reg2.dispose();

    expect(redactSecrets("Bearer abc.def.ghi secret=topsecret")).not.toContain("topsecret");
    expect(redactSecrets("Bearer abc.def.ghi secret=topsecret")).not.toContain("abc.def.ghi");
  });
});
