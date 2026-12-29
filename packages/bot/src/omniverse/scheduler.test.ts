import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Fastify from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import { createAdminAuthenticator } from "../auth.js";
import { registerBoardroomRoutes } from "./boardroom/routes.js";
import { MarketSchedulerService } from "./market-scheduler.js";
import { registerPipelineAndReportRoutes } from "./pipeline-routes.js";
import { registerOmniverseV1Routes } from "./products/routes.js";
import { getOmniverseRegistry, OmniverseRegistry } from "./registry.js";
import { registerOmniverseRoutes } from "./routes.js";
import { registerSchedulerAndAlertRoutes } from "./scheduler-routes.js";
import { registerOmniverseUpgradeRoutes } from "./upgrade-routes.js";

const STRONG_PW = "SchedulerTest!2026#Secure";
const tempDirs: string[] = [];

function makeTempDirs() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "omni-sched-test-"));
  tempDirs.push(dir);
  const backupDir = path.join(dir, "backups");
  fs.mkdirSync(backupDir, { recursive: true });
  return {
    dir,
    statePath: path.join(dir, "omniverse-state.json"),
    lockPath: path.join(dir, "scheduler-lock.json"),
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

describe("OMNIVERSE 24/7 Market Scheduler & Alerts", () => {
  it("protects all scheduler and alert routes with fail-closed admin auth (401)", async () => {
    const { statePath, backupDir } = makeTempDirs();
    process.env.PAPER_TRADING_ONLY = "true";
    process.env.OMNIVERSE_STATE_PATH = statePath;
    process.env.OMNIVERSE_BACKUP_DIR = backupDir;

    const app = Fastify();
    const adminAuth = createAdminAuthenticator({ ADMIN_PASSWORD: STRONG_PW });
    registerSchedulerAndAlertRoutes(app, adminAuth);
    await app.ready();

    try {
      for (const req of [
        { method: "GET" as const, url: "/api/omniverse/scheduler/status" },
        { method: "POST" as const, url: "/api/omniverse/scheduler/control", payload: { action: "start" } },
        { method: "POST" as const, url: "/api/omniverse/scheduler/run-now", payload: { dataMode: "simulated" } },
        { method: "PATCH" as const, url: "/api/omniverse/scheduler/config", payload: { indiaIntervalSec: 60 } },
        { method: "GET" as const, url: "/api/omniverse/scheduler/history" },
        { method: "GET" as const, url: "/api/omniverse/alerts" },
        { method: "POST" as const, url: "/api/omniverse/alerts/alt_fake/ack" },
        { method: "POST" as const, url: "/api/omniverse/alerts/ack-all" },
      ]) {
        const res = await app.inject(req);
        expect(res.statusCode, `expected 401 on ${req.method} ${req.url}`).toBe(401);
      }
    } finally {
      await app.close();
    }
  });

  it("defaults to PAUSED, supports START/PAUSE/RESUME/STOP, clamps intervals, blocks START on kill-switch, and runs SIM scan + alert ack", async () => {
    const { statePath, backupDir, lockPath } = makeTempDirs();
    process.env.PAPER_TRADING_ONLY = "true";
    process.env.OMNIVERSE_STATE_PATH = statePath;
    process.env.OMNIVERSE_BACKUP_DIR = backupDir;

    const app = Fastify();
    const adminAuth = createAdminAuthenticator({ ADMIN_PASSWORD: STRONG_PW });
    registerOmniverseRoutes(app, adminAuth);
    registerOmniverseUpgradeRoutes(app, adminAuth);
    registerBoardroomRoutes(app, adminAuth);
    registerPipelineAndReportRoutes(app, adminAuth);
    registerSchedulerAndAlertRoutes(app, adminAuth);
    registerOmniverseV1Routes(app, adminAuth);
    await app.ready();

    const reg = getOmniverseRegistry();

    try {
      // Ensure clean start state on singleton
      reg.guard.setKillSwitch(false, null, "Test");
      reg.scheduler.control("pause", reg);

      const login = await app.inject({
        method: "POST",
        url: "/api/omniverse/auth/login",
        payload: { password: STRONG_PW },
      });
      expect(login.statusCode).toBe(200);
      const headers = { cookie: cookiePairFrom(login.headers["set-cookie"]) };

      // Verify default safe paused state & paperTradingOnly
      const st0 = await app.inject({ method: "GET", url: "/api/omniverse/scheduler/status", headers });
      expect(st0.statusCode).toBe(200);
      expect(st0.json().status).toBe("PAUSED");
      expect(st0.json().paperTradingOnly).toBe(true);
      expect(st0.json().requiresAlwaysOnHost).toBe(true);

      // Clamp intervals >= 30s
      const cfgRes = await app.inject({
        method: "PATCH",
        url: "/api/omniverse/scheduler/config",
        headers,
        payload: { indiaIntervalSec: 5, globalIntervalSec: 600, cryptoIntervalSec: 10, dataMode: "simulated" },
      });
      expect(cfgRes.statusCode).toBe(200);
      expect(cfgRes.json().config.indiaIntervalSec).toBe(30);
      expect(cfgRes.json().config.globalIntervalSec).toBe(600);
      expect(cfgRes.json().config.cryptoIntervalSec).toBe(30);

      // Kill switch blocks START (409) and emits CRITICAL alert
      reg.guard.setKillSwitch(true, "Safety test", "Test");
      const blocked = await app.inject({
        method: "POST",
        url: "/api/omniverse/scheduler/control",
        headers,
        payload: { action: "start" },
      });
      expect(blocked.statusCode).toBe(409);
      expect(blocked.json().error).toBe("KILL_SWITCH_ENGAGED");

      reg.guard.setKillSwitch(false, null, "Test");

      // START -> PAUSE -> RESUME -> STOP
      const startRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/scheduler/control",
        headers,
        payload: { action: "start" },
      });
      expect(startRes.statusCode).toBe(200);
      expect(startRes.json().status).toBe("RUNNING");
      expect(startRes.json().scheduler.nextScheduledScanAt).toBeTypeOf("number");

      const pauseRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/scheduler/control",
        headers,
        payload: { action: "pause" },
      });
      expect(pauseRes.json().status).toBe("PAUSED");

      const resumeRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/scheduler/control",
        headers,
        payload: { action: "resume" },
      });
      expect(resumeRes.json().status).toBe("RUNNING");

      const stopRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/scheduler/control",
        headers,
        payload: { action: "stop" },
      });
      expect(stopRes.json().status).toBe("STOPPED");

      // RUN NOW in explicit SIM mode
      const runRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/scheduler/run-now",
        headers,
        payload: { dataMode: "simulated" },
      });
      expect(runRes.statusCode).toBe(200);
      const scan = runRes.json().scan;
      expect(scan).toBeTruthy();
      expect(scan.trigger).toBe("MANUAL");
      expect(scan.dataMode).toBe("simulated");
      expect(scan.targets.length).toBeGreaterThanOrEqual(2);
      expect(fs.existsSync(lockPath)).toBe(false); // lock released cleanly

      // Lease lock prevents duplicate concurrent scans
      fs.writeFileSync(
        lockPath,
        JSON.stringify({ scanId: "OTHER-WORKER", pid: 99999, acquiredAt: Date.now(), expiresAt: Date.now() + 60_000 }),
      );
      const dupRes = await app.inject({
        method: "POST",
        url: "/api/omniverse/scheduler/run-now",
        headers,
        payload: { dataMode: "simulated" },
      });
      expect(dupRes.json().skipped).toBe(true);
      expect(dupRes.json().reason).toMatch(/lease lock/i);
      fs.unlinkSync(lockPath);

      // Acknowledge alerts
      const alertsRes = await app.inject({ method: "GET", url: "/api/omniverse/alerts", headers });
      expect(alertsRes.statusCode).toBe(200);
      const alerts = alertsRes.json().alerts;
      expect(alerts.length).toBeGreaterThanOrEqual(1);
      const firstId = alerts[0].id;
      const ackOne = await app.inject({ method: "POST", url: `/api/omniverse/alerts/${firstId}/ack`, headers });
      expect(ackOne.statusCode).toBe(200);
      const ackAll = await app.inject({ method: "POST", url: "/api/omniverse/alerts/ack-all", headers });
      expect(ackAll.statusCode).toBe(200);

      // Verify history & backup/restore round-trip includes marketScheduler
      const backupRes = await app.inject({
        method: "POST",
        url: "/api/v1/ops/backups",
        headers,
        payload: { label: "scheduler-test-backup" },
      });
      expect(backupRes.statusCode).toBe(200);
      const backupId = backupRes.json().metadata.backupId;
      expect(backupId).toBeTruthy();

      // Mutate scheduler status to PAUSED then restore back
      reg.scheduler.control("pause", reg);
      const restoreRes = await app.inject({
        method: "POST",
        url: `/api/v1/ops/backups/${backupId}/restore`,
        headers,
      });
      expect(restoreRes.statusCode).toBe(200);
      expect(reg.scheduler.getStatus().status).toBe("STOPPED");
      expect(reg.scheduler.getHistory(10).length).toBeGreaterThanOrEqual(1);
    } finally {
      reg.scheduler.control("pause", reg);
      await app.close();
    }
  });

  it("recovers missed scheduled runs across restart and releases lock on shutdown", () => {
    const { statePath, lockPath } = makeTempDirs();
    process.env.OMNIVERSE_STATE_PATH = statePath;

    const reg = new OmniverseRegistry({ persist: false });
    const svc = new MarketSchedulerService();
    svc.hydrate({
      status: "RUNNING",
      nextScheduledScanAt: Date.now() - 120_000, // 2 minutes overdue
      totalScans: 3,
      successfulScans: 3,
      failedScans: 0,
      missedRunsRecovered: 0,
      consecutiveFailures: 0,
      scanHistory: [],
      alerts: [],
    });
    svc.attachRegistry(reg);

    const status = svc.getStatus();
    expect(status.missedRunsRecovered).toBe(1);
    expect(status.nextScheduledScanAt).toBeGreaterThan(Date.now());
    const recAlert = svc.listAlerts(5).find((a) => a.category === "SCHEDULER_RECOVERY");
    expect(recAlert).toBeTruthy();

    svc.shutdown();
    reg.dispose();
    expect(fs.existsSync(lockPath)).toBe(false);
  });

  it("exposes Watchlist, Automation, Reports views and start:local launcher", () => {
    const root = path.resolve(process.cwd());
    const uiDir = path.join(root, "app/omniverse-ui");
    expect(fs.existsSync(path.join(uiDir, "automation-views.js"))).toBe(true);
    expect(fs.existsSync(path.join(root, "scripts/start-local.mjs"))).toBe(true);
    expect(fs.existsSync(path.join(root, "docs/HOSTING_24_7_GUIDE.md"))).toBe(true);

    const html = fs.readFileSync(path.join(uiDir, "index.html"), "utf8");
    expect(html).toContain('data-view="watchlist"');
    expect(html).toContain('data-view="automation"');
    expect(html).toContain('data-view="reports"');
  });
});
