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
import {
  AUTHORIZED_PROVIDER_CATALOG,
  buildExternalResearchLinks,
  OmniDataProviderAdapter,
} from "./providers/market-data-provider.js";
import { getOmniverseRegistry, OmniverseRegistry } from "./registry.js";
import { registerOmniverseRoutes } from "./routes.js";
import { registerSchedulerAndAlertRoutes } from "./scheduler-routes.js";
import { registerOmniverseUpgradeRoutes } from "./upgrade-routes.js";

const STRONG_PW = "CriticalScenarios!2026#Safe";
const tempDirs: string[] = [];

function makeTempEnv() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "omni-crit-"));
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

function cookiePair(header: string | string[] | undefined): string {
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

describe("OMNIVERSE Master Launch — Modular Providers, CSV Export & 10 Critical Scenarios", () => {
  it("exposes modular MarketDataProvider contract, honest Google Finance / NSE / BSE links, and authorized provider catalog", async () => {
    const reg = new OmniverseRegistry({ persist: false });
    const adapter = new OmniDataProviderAdapter(reg.data);

    expect(adapter.supportedMarkets).toContain("NSE_BSE");
    expect(adapter.supportedSymbols()).toContain("RELIANCE.NS");

    const simQuote = await adapter.getQuote("RELIANCE.NS", "simulated");
    expect(simQuote.provenance).toBe("SIMULATED");
    expect(simQuote.price).toBeGreaterThan(0);

    const series = await adapter.getHistoricalCandles("RELIANCE.NS", "1d", 40, "simulated");
    expect(series.candles.length).toBeGreaterThanOrEqual(20);
    expect(series.provenance).toBe("SIMULATED");

    const mStatus = adapter.getMarketStatus("RELIANCE.NS");
    expect(mStatus.timezone).toBe("Asia/Kolkata");
    expect(mStatus.exchange).toBe("NSE");

    const info = adapter.getCompanyInformation("RELIANCE.NS");
    expect(info.available).toBe(true);
    expect(info.currency).toBe("INR");

    const ann = await adapter.getAnnouncements("RELIANCE.NS");
    expect(ann.available).toBe(false);
    expect(ann.items.some((i) => i.source === "NSE_INDIA")).toBe(true);

    const news = await adapter.getNews("RELIANCE.NS");
    expect(news.available).toBe(false);
    expect(news.items.some((i) => i.source === "GOOGLE_FINANCE")).toBe(true);

    const links = buildExternalResearchLinks({
      symbol: "RELIANCE.NS",
      displayName: "Reliance Industries Ltd",
      marketClass: "NSE_BSE",
      exchange: "NSE",
      tradingsymbol: "RELIANCE",
      providerSymbol: "RELIANCE.NS",
    });
    expect(links.map((l) => l.site)).toEqual(["GOOGLE_FINANCE", "NSE_INDIA", "BSE_INDIA", "YAHOO_FINANCE"]);
    expect(links.every((l) => l.url.startsWith("https://"))).toBe(true);
    expect(links.every((l) => l.kind === "EXTERNAL_RESEARCH_WEBSITE")).toBe(true);

    expect(AUTHORIZED_PROVIDER_CATALOG.some((p) => p.id === "TRUEDATA_AUTHORIZED" && p.statusInOmniverse === "EVALUATED_NOT_ACTIVATED")).toBe(true);
    expect(AUTHORIZED_PROVIDER_CATALOG.some((p) => p.id === "GOOGLE_FINANCE_WEB" && p.delayClass === "RESEARCH_ONLY")).toBe(true);

    reg.dispose();
  });

  it("verifies catalog, research-links, CSV export auth/safety, and alert filters over HTTP", async () => {
    const { statePath, backupDir } = makeTempEnv();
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

    try {
      const cat = await app.inject({ method: "GET", url: "/api/omniverse/providers/catalog" });
      expect(cat.statusCode).toBe(200);
      expect(cat.json().paperTradingOnly).toBe(true);
      expect(cat.json().providers.length).toBeGreaterThanOrEqual(6);

      const links = await app.inject({ method: "GET", url: "/api/omniverse/providers/research-links?symbol=TCS.NS" });
      expect(links.statusCode).toBe(200);
      expect(links.json().links.some((l: { site: string }) => l.site === "GOOGLE_FINANCE")).toBe(true);

      // CSV export must fail closed (401) when unauthenticated
      const unauthCsv = await app.inject({ method: "GET", url: "/api/omniverse/reports/export.csv?period=daily" });
      expect(unauthCsv.statusCode).toBe(401);

      const login = await app.inject({ method: "POST", url: "/api/omniverse/auth/login", payload: { password: STRONG_PW } });
      const headers = { cookie: cookiePair(login.headers["set-cookie"]) };

      const csvRes = await app.inject({ method: "GET", url: "/api/omniverse/reports/export.csv?period=daily", headers });
      expect(csvRes.statusCode).toBe(200);
      expect(csvRes.headers["content-type"]).toContain("text/csv");
      expect(csvRes.body).toContain("REPORT_SUMMARY");
      expect(csvRes.body).toContain("PORTFOLIO_EQUITY");

      // Alert filtering by severity & category
      const reg = getOmniverseRegistry();
      reg.scheduler.emitAlert({
        severity: "CRITICAL",
        category: "ORDER_REJECTION",
        title: "Test rejection",
        message: "Order blocked by max order notional limit.",
        symbol: "RELIANCE.NS",
      });
      const filt = await app.inject({
        method: "GET",
        url: "/api/omniverse/alerts?severity=CRITICAL&category=ORDER_REJECTION",
        headers,
      });
      expect(filt.statusCode).toBe(200);
      expect(filt.json().alerts.length).toBeGreaterThanOrEqual(1);
      expect(filt.json().alerts.every((a: { severity: string; category: string }) => a.severity === "CRITICAL" && a.category === "ORDER_REJECTION")).toBe(true);
    } finally {
      await app.close();
    }
  });

  it("verifies critical scenarios: SIM mode purity, stale/offline rejection, concurrency lock, stalled-run recovery, kill switch, INR reconciliation & restart persistence", async () => {
    const { statePath, lockPath } = makeTempEnv();
    process.env.OMNIVERSE_STATE_PATH = statePath;
    process.env.PAPER_TRADING_ONLY = "true";

    const reg = new OmniverseRegistry({ persist: true });
    try {
      // Scenario 1: Offline / UNAVAILABLE feed rejected fail-closed (never uses zero price)
      const offlineErr = await reg.indiaPaper.submitOrder({
        symbol: "RELIANCE.NS",
        side: "BUY",
        type: "MARKET",
        quantity: 1,
        dataMode: "auto",
        verifiedQuoteOverride: {
          provider: "TEST_OFFLINE",
          symbol: "RELIANCE.NS",
          exchange: "NSE",
          currency: "INR",
          price: 0,
          timestamp: null,
          dataAgeMs: null,
          isStale: true,
          provenance: "UNAVAILABLE",
          marketStatus: "UNKNOWN",
          fetchedAt: Date.now(),
          disclaimer: "Offline test quote",
          error: "Provider unreachable",
        },
      });
      expect(offlineErr.ok).toBe(false);
      expect(offlineErr.code).toBe("MARKET_PRICE_UNAVAILABLE");

      // Scenario 2: Stale LIVE quote rejected fail-closed (STALE_QUOTE_REJECTED)
      const staleErr = await reg.indiaPaper.submitOrder({
        symbol: "RELIANCE.NS",
        side: "BUY",
        type: "MARKET",
        quantity: 1,
        dataMode: "auto",
        verifiedQuoteOverride: {
          provider: "TEST_STALE_LIVE",
          symbol: "RELIANCE.NS",
          exchange: "NSE",
          currency: "INR",
          price: 1500,
          timestamp: Date.now() - 3_600_000,
          dataAgeMs: 3_600_000,
          isStale: true,
          provenance: "LIVE",
          marketStatus: "OPEN",
          fetchedAt: Date.now(),
          disclaimer: "Stale live test quote",
        },
      });
      expect(staleErr.ok).toBe(false);
      expect(staleErr.code).toBe("STALE_QUOTE_REJECTED");

      // Scenario 3: Stalled scan exceeding lease TTL is recovered cleanly with alert
      const sched = new MarketSchedulerService();
      (sched as unknown as { activeRunId: string | null; activeRunStartedAt: number | null }).activeRunId = "STUCK-1";
      (sched as unknown as { activeRunId: string | null; activeRunStartedAt: number | null }).activeRunStartedAt =
        Date.now() - 200_000;
      expect(sched.detectStalledRun()).toBe(true);
      expect(sched.listAlerts(5).some((a) => a.category === "SCANNER_FAILURE" && a.title.includes("STUCK-1"))).toBe(true);
      sched.shutdown();

      // Scenario 4: Simultaneous/overlapping run prevented by lease lock & SIM mode truly uses SIMULATED (no live network)
      const simScan = await reg.scheduler.runScan(reg, "MANUAL", { forceAllMarkets: true, dataMode: "simulated" });
      expect(simScan.ok).toBe(true);
      expect(simScan.scan?.targets.length).toBeGreaterThanOrEqual(2);
      expect(simScan.scan?.targets.every((t) => t.provenance === "SIMULATED")).toBe(true);

      // Simulate active lock from another worker
      fs.writeFileSync(
        lockPath,
        JSON.stringify({ scanId: "PEER", pid: 88888, acquiredAt: Date.now(), expiresAt: Date.now() + 60_000 }),
      );
      const blockedDup = await reg.scheduler.runScan(reg, "MANUAL", { dataMode: "simulated" });
      expect(blockedDup.skipped).toBe(true);
      fs.unlinkSync(lockPath);

      // Scenario 5: Kill switch skips scan safely and blocks start
      reg.guard.setKillSwitch(true, "Emergency stop test", "Owner");
      expect(reg.scheduler.control("start", reg).ok).toBe(false);
      const ksScan = await reg.scheduler.runScan(reg, "MANUAL", { dataMode: "simulated" });
      expect(ksScan.skipped).toBe(true);
      expect(ksScan.reason).toBe("KILL_SWITCH_ENGAGED");
      reg.guard.setKillSwitch(false, null, "Owner");

      // Scenario 7 & 8: Simulated BUY order executed + INR reconciliation exact (₹0.00 diff)
      const buyRes = await reg.indiaPaper.submitOrder({
        symbol: "RELIANCE.NS",
        side: "BUY",
        type: "MARKET",
        quantity: 2,
        dataMode: "simulated",
        allowSimulatedForTesting: true,
        clientOrderId: "CRIT-SIM-BUY-1",
      });
      expect(buyRes.ok).toBe(true);
      const pf = reg.indiaPaper.getSnapshot();
      expect(pf?.reconciliation?.reconciled).toBe(true);
      expect(Math.abs(pf?.reconciliation?.discrepancyInr ?? 999)).toBeLessThan(0.01);

      // Duplicate order prevented by idempotency key
      const dupOrder = await reg.indiaPaper.submitOrder({
        symbol: "RELIANCE.NS",
        side: "BUY",
        type: "MARKET",
        quantity: 2,
        dataMode: "simulated",
        allowSimulatedForTesting: true,
        clientOrderId: "CRIT-SIM-BUY-1",
      });
      expect(!dupOrder.ok || dupOrder.order?.id === buyRes.order?.id).toBe(true);

      // Scenario 10: Persist -> new registry instance restores portfolio & scan history without data loss
      expect(reg.flushPersist()).toBe(true);
      reg.dispose();

      const reg2 = new OmniverseRegistry({ persist: true });
      try {
        expect(reg2.scheduler.getHistory(10).length).toBeGreaterThanOrEqual(1);
        expect(reg2.indiaPaper.getSnapshot()?.positions.length).toBeGreaterThanOrEqual(1);
        expect(reg2.indiaPaper.getSnapshot()?.reconciliation?.reconciled).toBe(true);
      } finally {
        reg2.dispose();
      }
    } finally {
      reg.dispose();
    }
  });
});
