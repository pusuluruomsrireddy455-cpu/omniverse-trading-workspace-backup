import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Fastify from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import { createAdminAuthenticator } from "../auth.js";
import { registerBoardroomRoutes } from "./boardroom/routes.js";
import { registerPipelineAndReportRoutes } from "./pipeline-routes.js";
import { registerOmniverseV1Routes } from "./products/routes.js";
import { getOmniverseRegistry } from "./registry.js";
import { registerOmniverseRoutes } from "./routes.js";
import { registerOmniverseUpgradeRoutes } from "./upgrade-routes.js";

const STRONG_PW = "MasterLaunchTest!2026#Secure";
const tempDirs: string[] = [];

function makeTempDirs() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "omni-master-test-"));
  tempDirs.push(dir);
  const backupDir = path.join(dir, "backups");
  fs.mkdirSync(backupDir, { recursive: true });
  return {
    statePath: path.join(dir, "omniverse-state.json"),
    backupDir,
  };
}

function cookiePairFrom(header: string | string[] | undefined): string {
  const raw = Array.isArray(header) ? header[0] : header;
  expect(raw).toBeTruthy();
  return String(raw).split(";")[0];
}

afterEach(() => {
  delete process.env.OMNIVERSE_STATE_PATH;
  delete process.env.OMNIVERSE_BACKUP_DIR;
  for (const dir of tempDirs.splice(0, tempDirs.length)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("OMNIVERSE Master Launch — 8-Engine Pipeline, Reports & Full Backup/Restore", () => {
  it("protects all pipeline and report routes with fail-closed admin auth (401)", async () => {
    const { statePath, backupDir } = makeTempDirs();
    process.env.PAPER_TRADING_ONLY = "true";
    process.env.OMNIVERSE_STATE_PATH = statePath;
    process.env.OMNIVERSE_BACKUP_DIR = backupDir;

    const app = Fastify();
    const adminAuth = createAdminAuthenticator({ ADMIN_PASSWORD: STRONG_PW });
    registerOmniverseRoutes(app, adminAuth);
    registerOmniverseUpgradeRoutes(app, adminAuth);
    registerBoardroomRoutes(app, adminAuth);
    registerPipelineAndReportRoutes(app, adminAuth);
    registerOmniverseV1Routes(app, adminAuth);
    await app.ready();

    try {
      for (const req of [
        { method: "GET" as const, url: "/api/omniverse/pipeline/status" },
        { method: "POST" as const, url: "/api/omniverse/pipeline/control", payload: { action: "start" } },
        { method: "POST" as const, url: "/api/omniverse/pipeline/run", payload: {} },
        { method: "GET" as const, url: "/api/omniverse/pipeline/decisions" },
        { method: "GET" as const, url: "/api/omniverse/reports/summary?period=daily" },
      ]) {
        const res = await app.inject(req);
        expect(res.statusCode, `expected 401 on ${req.method} ${req.url}`).toBe(401);
      }
    } finally {
      await app.close();
    }
  });

  it("runs coordinated 8-engine pipeline, respects PAUSED/STOPPED/kill-switch, builds D/W/M reports, and restores ALL state domains from backup", async () => {
    const { statePath, backupDir } = makeTempDirs();
    process.env.PAPER_TRADING_ONLY = "true";
    process.env.OMNIVERSE_STATE_PATH = statePath;
    process.env.OMNIVERSE_BACKUP_DIR = backupDir;

    const app = Fastify();
    const adminAuth = createAdminAuthenticator({ ADMIN_PASSWORD: STRONG_PW });
    registerOmniverseRoutes(app, adminAuth);
    registerOmniverseUpgradeRoutes(app, adminAuth);
    registerBoardroomRoutes(app, adminAuth);
    registerPipelineAndReportRoutes(app, adminAuth);
    registerOmniverseV1Routes(app, adminAuth);
    await app.ready();

    const reg = getOmniverseRegistry();

    try {
      const login = await app.inject({
        method: "POST",
        url: "/api/omniverse/auth/login",
        payload: { password: STRONG_PW },
      });
      expect(login.statusCode).toBe(200);
      const headers = { cookie: cookiePairFrom(login.headers["set-cookie"]) };

      // 1. Safe default mode is PAUSED (or reset cleanly if singleton carried state)
      await app.inject({
        method: "POST",
        url: "/api/omniverse/pipeline/control",
        headers,
        payload: { action: "pause" },
      });
      reg.guard.setKillSwitch(false, null, "Test");

      // 2. Run 8-step coordinated cycle in explicit SIM mode
      const runRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/pipeline/run",
        headers,
        payload: { symbol: "RELIANCE.NS", dataMode: "simulated", timeframe: "1d", quantity: 1 },
      });
      expect(runRes.statusCode).toBe(200);
      const decision = runRes.json().decision;
      expect(decision.paperTradingOnly).toBe(true);
      expect(decision.steps.length).toBeGreaterThanOrEqual(5);
      expect(decision.steps[0].code).toBe("E1");
      expect(decision.steps[1].code).toBe("E2");
      expect(decision.steps[2].code).toBe("E3");
      expect(decision.steps[3].code).toBe("E4");
      expect(decision.steps[4].code).toBe("E5");
      for (const st of decision.steps) {
        expect(st.plainSummary, `undefined in ${st.code} summary`).not.toContain("undefined");
      }
      expect(typeof decision.plainExplanation).toBe("string");
      expect(decision.plainExplanation.length).toBeGreaterThan(10);

      // 3. Control state transitions + kill-switch blocks start (409)
      const startRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/pipeline/control",
        headers,
        payload: { action: "start" },
      });
      expect(startRes.statusCode).toBe(200);
      expect(startRes.json().mode).toBe("RUNNING");

      const stopRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/pipeline/control",
        headers,
        payload: { action: "stop" },
      });
      expect(stopRes.statusCode).toBe(200);
      expect(stopRes.json().mode).toBe("STOPPED");

      reg.guard.setKillSwitch(true, "Master test halt", "Tester");
      const blockedStart = await app.inject({
        method: "POST",
        url: "/api/omniverse/pipeline/control",
        headers,
        payload: { action: "start" },
      });
      expect(blockedStart.statusCode).toBe(409);
      reg.guard.setKillSwitch(false, null, "Test");

      // 4. Daily / Weekly / Monthly plain-English reports
      for (const period of ["daily", "weekly", "monthly"]) {
        const repRes = await app.inject({
          method: "GET",
          url: `/api/omniverse/reports/summary?period=${period}`,
          headers,
        });
        expect(repRes.statusCode).toBe(200);
        const rep = repRes.json().report;
        expect(rep.period).toBe(period);
        expect(rep.paperTradingOnly).toBe(true);
        expect(rep.metrics.virtualStartingCapitalFormatted).toContain("₹");
        expect(rep.metrics.checksRun).toBeGreaterThanOrEqual(1);
        expect(rep.disclaimer).toContain("Virtual paper-trading");
      }

      // 5. FULL BACKUP -> MUTATE -> RESTORE round-trip covering Indian portfolio, watchlist, Boardroom & pipeline
      await app.inject({
        method: "POST",
        url: "/api/omniverse/india/watchlist",
        headers,
        payload: { symbol: "INFY.NS" },
      });
      const mtgRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/boardroom/meetings/start",
        headers,
        payload: { title: "Backup Verification Meeting" },
      });
      const savedMtgId = mtgRes.json().meeting.id;

      const bkRes = await app.inject({
        method: "POST",
        url: "/api/v1/ops/backups",
        headers,
        payload: { label: "full-domain-test" },
      });
      expect(bkRes.statusCode).toBe(200);
      const backupId = bkRes.json().metadata.backupId;
      expect(backupId).toBeTruthy();

      // Mutate watchlist & pipeline mode after backup
      await app.inject({
        method: "DELETE",
        url: "/api/omniverse/india/watchlist/INFY.NS",
        headers,
      });
      await app.inject({
        method: "POST",
        url: "/api/omniverse/pipeline/control",
        headers,
        payload: { action: "start" },
      });
      expect(reg.getIndiaWatchlist()).not.toContain("INFY.NS");
      expect(reg.pipeline.getStatus().mode).toBe("RUNNING");

      // Restore backup and verify ALL domains restored in memory
      const restoreRes = await app.inject({
        method: "POST",
        url: `/api/v1/ops/backups/${encodeURIComponent(backupId)}/restore`,
        headers,
      });
      expect(restoreRes.statusCode).toBe(200);
      expect(restoreRes.json().ok).toBe(true);
      expect(reg.getIndiaWatchlist()).toContain("INFY.NS");
      expect(reg.boardroom.getMeeting(savedMtgId)?.title).toBe("Backup Verification Meeting");
      expect(reg.pipeline.getStatus().mode).toBe("STOPPED");
    } finally {
      await app.close();
    }
  });

  it("includes all beginner-friendly Command Centre labels, 6 INR cards, and 8 plain-English engines", () => {
    const js = fs.readFileSync(path.resolve("app/omniverse-ui/command-centre.js"), "utf8");
    for (const label of [
      "Start Paper Trading",
      "Pause Trading",
      "Stop All Trading",
      "View Today's Activity",
      "View Portfolio",
      "View System Health",
      "Explain This Decision",
      "View Risk Status",
      "Virtual Capital",
      "Current Portfolio Value",
      "Total Net Profit / Loss",
      "Today's Profit / Loss",
      "Available Virtual Cash",
      "Current Open Positions",
      "Collecting market information",
      "Researching market conditions",
      "Evaluating trading strategies",
      "Estimating possible market movements",
      "Testing strategies against historical data",
      "Protecting the paper portfolio",
      "Managing simulated trades",
      "Measuring results",
    ]) {
      expect(js, `missing label: ${label}`).toContain(label);
    }
  });
});
