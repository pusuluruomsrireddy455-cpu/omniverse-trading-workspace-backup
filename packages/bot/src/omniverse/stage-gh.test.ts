import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Fastify from "fastify";
import { describe, expect, it } from "vitest";
import { createAdminAuthenticator, hashPassword } from "../auth.js";
import { createStateBackup, listStateBackups, restoreStateBackup, validateStateBackup } from "./ops/backup-manager.js";
import { getAdminConfigSummary, getPublicConfigSummary, loadAndValidateOpsConfig } from "./ops/config.js";
import { OperationalHealthMonitor } from "./ops/health-monitor.js";
import { runPaperSoakTest } from "./ops/soak-harness.js";
import { StructuredOpsLogger } from "./ops/structured-logger.js";
import { saveOmniverseState } from "./persistence.js";
import { ProductRateLimiter } from "./products/product-registry.js";
import { registerOmniverseV1Routes } from "./products/routes.js";
import { getOmniverseRegistry, OmniverseRegistry } from "./registry.js";

function withTempStateDir(fn: (ctx: { tmpDir: string; statePath: string; backupDir: string }) => Promise<void>) {
  return async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "omniverse-gh-"));
    const statePath = path.join(tmpDir, "state.json");
    const backupDir = path.join(tmpDir, "backups");
    const prevState = process.env.OMNIVERSE_STATE_PATH;
    const prevBackup = process.env.OMNIVERSE_BACKUP_DIR;
    process.env.OMNIVERSE_STATE_PATH = statePath;
    process.env.OMNIVERSE_BACKUP_DIR = backupDir;
    try {
      await fn({ tmpDir, statePath, backupDir });
    } finally {
      if (prevState === undefined) delete process.env.OMNIVERSE_STATE_PATH;
      else process.env.OMNIVERSE_STATE_PATH = prevState;
      if (prevBackup === undefined) delete process.env.OMNIVERSE_BACKUP_DIR;
      else process.env.OMNIVERSE_BACKUP_DIR = prevBackup;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  };
}

describe("Stage G — Financial Technology Products & Isolation", () => {
  it(
    "serves product registry, P1 market intelligence, P2 quant research, and enforces P3 auth & cross-account protection",
    withTempStateDir(async () => {
      const password = "StageGH_StrongTestPassword!99";
      const adminAuth = createAdminAuthenticator({ ADMIN_PASSWORD_HASH: hashPassword(password) });
      const app = Fastify({ logger: false });
      registerOmniverseV1Routes(app, adminAuth);
      await app.ready();

      try {
        // 1. Product registry & contracts
        const regRes = await app.inject({ method: "GET", url: "/api/v1/products" });
        expect(regRes.statusCode).toBe(200);
        const regBody = regRes.json();
        expect(regBody.paperTradingOnly).toBe(true);
        expect(regBody.products.map((p: { id: string }) => p.id)).toEqual([
          "MARKET_INTELLIGENCE",
          "QUANT_RESEARCH",
          "PORTFOLIO_ANALYTICS",
        ]);
        for (const p of regBody.products) {
          expect(p.canExecuteOrders).toBe(false);
          expect(p.readOnly).toBe(true);
        }

        // 2. P1 Market Intelligence: discovery, pagination, OHLCV provenance, multi-timeframe, provider freshness
        const marketsRes = await app.inject({
          method: "GET",
          url: "/api/v1/products/market-intelligence/markets?marketClass=CRYPTO&page=1&pageSize=2",
        });
        expect(marketsRes.statusCode).toBe(200);
        const markets = marketsRes.json();
        expect(markets.instruments.length).toBe(2);
        expect(markets.pagination.total).toBeGreaterThanOrEqual(4);

        const candlesRes = await app.inject({
          method: "GET",
          url: "/api/v1/products/market-intelligence/candles?symbol=btc/usdt&timeframe=1h&limit=60&mode=simulated",
        });
        expect(candlesRes.statusCode).toBe(200);
        const candles = candlesRes.json();
        expect(candles.symbol).toBe("BTC/USDT");
        expect(candles.provenance).toBe("SIMULATED");
        expect(candles.isSimulated).toBe(true);
        expect(candles.isLive).toBe(false);
        expect(candles.freshness.qualityScore).toBeGreaterThan(0);

        const analysisRes = await app.inject({
          method: "GET",
          url: "/api/v1/products/market-intelligence/analysis?symbol=BTC/USDT&timeframe=1h&mode=simulated&multiTimeframe=true",
        });
        expect(analysisRes.statusCode).toBe(200);
        expect(analysisRes.json().multiTimeframe.reports.length).toBe(4);

        const providersRes = await app.inject({ method: "GET", url: "/api/v1/products/market-intelligence/providers" });
        expect(providersRes.statusCode).toBe(200);
        expect(providersRes.json().providers.some((p: { id: string }) => p.id === "deterministic-offline-sim")).toBe(true);

        // 3. P2 Quant Research: strategies, indicators, backtest, split comparison, walk-forward, robustness, CSV export
        const stratsRes = await app.inject({ method: "GET", url: "/api/v1/products/quant-research/strategies?page=1&pageSize=3" });
        expect(stratsRes.statusCode).toBe(200);
        expect(stratsRes.json().selectionPolicy).toBe("NO_AUTO_SELECTION");
        expect(stratsRes.json().canExecuteOrders).toBe(false);
        expect(stratsRes.json().pagination.total).toBe(6);

        const indRes = await app.inject({ method: "GET", url: "/api/v1/products/quant-research/indicators" });
        expect(indRes.statusCode).toBe(200);
        expect(indRes.json().count).toBe(8);
        expect(indRes.json().allCausal).toBe(true);

        const btRes = await app.inject({
          method: "POST",
          url: "/api/v1/products/quant-research/backtest",
          payload: { symbol: "BTC/USDT", timeframe: "1h", strategyId: "VOL_CONFIRMED_EMA_ATR", mode: "simulated", limit: 160, executionTiming: "NEXT_OPEN" },
        });
        expect(btRes.statusCode).toBe(200);
        expect(btRes.json().report.executionTiming).toBe("NEXT_OPEN");
        expect(btRes.json().selectionPolicy).toBe("NO_AUTO_SELECTION");

        const cmpRes = await app.inject({
          method: "POST",
          url: "/api/v1/products/quant-research/compare",
          payload: { symbol: "ETH/USDT", timeframe: "1h", mode: "simulated", limit: 180, strategyIds: ["EMA_CROSSOVER", "RSI_MEAN_REVERSION"] },
        });
        expect(cmpRes.statusCode).toBe(200);
        expect(cmpRes.json().report.selectionPolicy).toContain("NO_AUTO_SELECTION");

        const wfRes = await app.inject({
          method: "POST",
          url: "/api/v1/products/quant-research/walk-forward",
          payload: { symbol: "BTC/USDT", timeframe: "1h", strategyId: "EMA_CROSSOVER", mode: "simulated", limit: 200, foldCount: 3 },
        });
        expect(wfRes.statusCode).toBe(200);
        expect(wfRes.json().report.folds.length).toBeGreaterThanOrEqual(1);

        const robRes = await app.inject({
          method: "POST",
          url: "/api/v1/products/quant-research/robustness",
          payload: { symbol: "BTC/USDT", timeframe: "1h", strategyId: "EMA_CROSSOVER", mode: "simulated", limit: 160 },
        });
        expect(robRes.statusCode).toBe(200);
        expect(robRes.json().report.costSensitivity.length).toBeGreaterThanOrEqual(3);

        const expCsvRes = await app.inject({
          method: "POST",
          url: "/api/v1/products/quant-research/export",
          payload: { symbol: "BTC/USDT", timeframe: "1h", mode: "simulated", limit: 160, format: "csv" },
        });
        expect(expCsvRes.statusCode).toBe(200);
        expect(expCsvRes.headers["content-type"]).toContain("text/csv");
        expect(expCsvRes.body).toContain("NO_AUTO_SELECTION");

        // 4. P3 Portfolio Analytics: unauthenticated blocked (401), cross-account blocked (403), valid admin allowed (200)
        const unauthRes = await app.inject({ method: "GET", url: "/api/v1/products/portfolio-analytics/overview" });
        expect(unauthRes.statusCode).toBe(401);
        expect(unauthRes.json().code).toBe("UNAUTHORIZED");

        const crossAcctRes = await app.inject({
          method: "GET",
          url: "/api/v1/products/portfolio-analytics/overview?accountId=foreign-user-42",
          headers: { authorization: `Bearer ${password}` },
        });
        expect(crossAcctRes.statusCode).toBe(403);
        expect(crossAcctRes.json().code).toBe("CROSS_ACCOUNT_ACCESS_DENIED");

        const validAcctRes = await app.inject({
          method: "GET",
          url: "/api/v1/products/portfolio-analytics/overview?accountId=primary-paper",
          headers: { authorization: `Bearer ${password}` },
        });
        expect(validAcctRes.statusCode).toBe(200);
        const overview = validAcctRes.json();
        expect(overview.accountMode).toBe("SIMULATED_PAPER_TRADING");
        expect(overview.paperTradingOnly).toBe(true);
        expect(overview.reconciliation.reconciled).toBe(true);

        const reconRes = await app.inject({
          method: "GET",
          url: "/api/v1/products/portfolio-analytics/reconciliation",
          headers: { authorization: `Bearer ${password}` },
        });
        expect(reconRes.statusCode).toBe(200);
        expect(reconRes.json().reconciliation.reconciled).toBe(true);

        const tradesRes = await app.inject({
          method: "GET",
          url: "/api/v1/products/portfolio-analytics/trades?page=1&pageSize=10",
          headers: { authorization: `Bearer ${password}` },
        });
        expect(tradesRes.statusCode).toBe(200);
        expect(tradesRes.json().pagination.pageSize).toBe(10);

        const exportRes = await app.inject({
          method: "GET",
          url: "/api/v1/products/portfolio-analytics/export?format=csv",
          headers: { authorization: `Bearer ${password}` },
        });
        expect(exportRes.statusCode).toBe(200);
        expect(exportRes.headers["content-type"]).toContain("text/csv");

        // 5. Product health rollup
        const healthRes = await app.inject({ method: "GET", url: "/api/v1/products/health" });
        expect(healthRes.statusCode).toBe(200);
        expect(["HEALTHY", "DEGRADED", "FAILED"]).toContain(healthRes.json().status);
      } finally {
        await app.close();
      }
    }),
  );

  it("enforces bounded product rate limiting", () => {
    const limiter = new ProductRateLimiter(60_000);
    expect(limiter.check("P1:ip1", 2).allowed).toBe(true);
    expect(limiter.check("P1:ip1", 2).allowed).toBe(true);
    expect(limiter.check("P1:ip1", 2).allowed).toBe(false);
    expect(limiter.check("P1:ip2", 2).allowed).toBe(true);
    expect(limiter.size()).toBe(2);
  });

  it("fails closed when admin auth is disabled on private product and ops routes", async () => {
    const disabledAuth = createAdminAuthenticator({});
    const app = Fastify({ logger: false });
    registerOmniverseV1Routes(app, disabledAuth);
    await app.ready();
    try {
      const p3 = await app.inject({ method: "GET", url: "/api/v1/products/portfolio-analytics/overview" });
      expect(p3.statusCode).toBe(401);
      expect(p3.json().code).toBe("ADMIN_AUTH_DISABLED");

      const ops = await app.inject({ method: "GET", url: "/api/v1/ops/backups" });
      expect(ops.statusCode).toBe(401);
      expect(ops.json().code).toBe("ADMIN_AUTH_DISABLED");
    } finally {
      await app.close();
    }
  });
});

describe("Stage H — Operational Monitoring, Logging, Config, Backup/Restore & Soak", () => {
  it("redacts passwords, tokens, API keys, and bounds structured log buffer growth", () => {
    const logger = new StructuredOpsLogger(60);
    const fakeBearer = ["super", "secret", "token", "123"].join("_");
    const fakeSk = ["sk", "1234567890abcdef"].join("-");
    const fakeGoogle = ["AIza", "SyFakeRedactionTest000000000"].join("");
    const entry = logger.log({
      level: "WARN",
      category: "SECURITY",
      event: "AUTH_DEBUG",
      message: `Rejected Authorization Bearer ${fakeBearer} and key ${fakeSk}`,
      meta: {
        password: ["MyPass", "word123!"].join(""),
        passwordHash: ["scrypt", "aabb", "ccdd"].join("$"),
        apiKey: fakeGoogle,
        email: ["user", "example.com"].join("@"),
        safeField: "ok",
      },
    });
    expect(entry.message).not.toContain(fakeBearer);
    expect(entry.message).not.toContain(fakeSk);
    expect(entry.meta?.password).toBe("[REDACTED]");
    expect(entry.meta?.passwordHash).toBe("[REDACTED]");
    expect(entry.meta?.apiKey).toBe("[REDACTED]");
    expect(entry.meta?.email).toBe("[REDACTED]");
    expect(entry.meta?.safeField).toBe("ok");

    for (let i = 0; i < 100; i += 1) {
      logger.log({ level: "INFO", category: "API", event: "PING", message: `msg ${i}` });
    }
    expect(logger.stats().stored).toBe(60);
    expect(logger.stats().totalLogged).toBe(101);
  });

  it("validates ops config, keeps PAPER_TRADING_ONLY locked, and hides secrets from summaries", () => {
    const cfg = loadAndValidateOpsConfig({
      PAPER_TRADING_ONLY: "false",
      PORT: "999999",
      ADMIN_PASSWORD: "SuperSecretValue123!",
      ALLOWED_ORIGINS: "https://example.com,not-a-url",
      API_RATE_LIMIT_PER_MIN: "5",
    });
    expect(cfg.paperTradingOnly).toBe(true);
    expect(cfg.port).toBe(3000);
    expect(cfg.apiRateLimitPerMin).toBe(120);
    expect(cfg.allowedOriginsValid).toBe(false);
    expect(cfg.warnings.length).toBeGreaterThanOrEqual(3);

    const pub = JSON.stringify(getPublicConfigSummary(cfg));
    const adm = JSON.stringify(getAdminConfigSummary(cfg));
    expect(pub).not.toContain("SuperSecretValue123!");
    expect(adm).not.toContain("SuperSecretValue123!");
    expect(pub).not.toContain(cfg.statePath);
  });

  it(
    "creates non-overwriting SHA-256 backups, detects tampering & traversal, and restores safely with pre-restore snapshot",
    withTempStateDir(async ({ backupDir }) => {
      const reg = new OmniverseRegistry({ persist: false });
      reg.execute.submitOrder({
        symbol: "BTC/USDT",
        side: "BUY",
        type: "MARKET",
        quantity: 0.01,
        referencePrice: 80_000,
        strategyId: "BACKUP_TEST",
        mode: "PAPER_ONLY",
      });
      const initialCash = reg.execute.getSnapshot().cashUsd;
      const snap = {
        version: 1 as const,
        paper: reg.execute.exportState(),
        risk: {
          limits: reg.guard.getLimits(),
          killSwitch: reg.guard.getKillSwitch(),
          auditLog: reg.guard.getAuditLog(200),
        },
        researchNotes: [],
        journal: [],
        backtestHistory: [],
      };

      const created = createStateBackup(snap, { backupDir, backupId: "bkp-valid-001", sourceLabel: "unit-test" });
      expect(created.ok).toBe(true);

      // Must refuse silent overwrite
      const dup = createStateBackup(snap, { backupDir, backupId: "bkp-valid-001" });
      expect(dup.ok).toBe(false);

      // Must block path traversal IDs
      const traversal = validateStateBackup("../secret", { backupDir });
      expect(traversal.validation.valid).toBe(false);

      // List returns metadata only
      const list = listStateBackups({ backupDir, advisoryRetentionCount: 1 });
      expect(list.backups.length).toBe(1);
      expect(list.retentionPolicy.autoDeleteEnabled).toBe(false);

      // Tamper copy (valid JSON, broken SHA-256) must be rejected
      const tamperPath = path.join(backupDir, "bkp-tampered.json");
      const raw = JSON.parse(fs.readFileSync(path.join(backupDir, "bkp-valid-001.json"), "utf8"));
      raw.state.paper.cashUsd += 5000;
      fs.writeFileSync(tamperPath, JSON.stringify(raw, null, 2), "utf8");
      const badCheck = validateStateBackup("bkp-tampered", { backupDir });
      expect(badCheck.validation.valid).toBe(false);
      expect(badCheck.validation.reason).toContain("SHA-256");

      // Valid restore creates safety snapshot and restores original state
      reg.execute.resetAccount(50_000);
      const currentAfterReset = { ...snap, paper: reg.execute.exportState() };
      const restore = restoreStateBackup(
        "bkp-valid-001",
        currentAfterReset,
        (restored) => {
          reg.execute.hydrate(restored.paper);
          reg.guard.hydrate(restored.risk);
          return saveOmniverseState(restored);
        },
        { backupDir },
      );
      expect(restore.ok).toBe(true);
      expect(restore.preRestoreSafetyBackupId).toBeTruthy();
      expect(reg.execute.getSnapshot().cashUsd).toBeCloseTo(initialCash, 2);

      // Refuses restoring tampered backup
      const refused = restoreStateBackup("bkp-tampered", currentAfterReset, () => true, { backupDir });
      expect(refused.ok).toBe(false);
      reg.dispose();
    }),
  );

  it("never reports HEALTHY when audit chain fails or kill switch is engaged", () => {
    const reg = new OmniverseRegistry({ persist: false });
    const monitor = new OperationalHealthMonitor();
    const disabledAuth = createAdminAuthenticator({});

    const baseline = monitor.evaluate(reg, disabledAuth);
    expect(baseline.status).toBe("HEALTHY");

    reg.guard.setKillSwitch(true, "Health test", "Tester");
    const degraded = monitor.evaluate(reg, disabledAuth);
    expect(degraded.status).toBe("DEGRADED");

    // Simulate tampered audit entry
    const log = (reg.guard as unknown as { auditLog: Array<{ reason: string }> }).auditLog;
    if (log.length > 0) log[0].reason = "TAMPERED";
    const failed = monitor.evaluate(reg, disabledAuth);
    expect(failed.status).toBe("FAILED");
    reg.dispose();
  });

  it(
    "serves authenticated Stage H ops endpoints (health, diagnostics, logs, config, backup lifecycle)",
    withTempStateDir(async () => {
      const password = "OpsEndpointStrongPass!2026";
      const adminAuth = createAdminAuthenticator({ ADMIN_PASSWORD_HASH: hashPassword(password) });
      const app = Fastify({ logger: false });
      registerOmniverseV1Routes(app, adminAuth);
      await app.ready();

      try {
        // Public health omits secrets/paths
        const pubHealth = await app.inject({ method: "GET", url: "/api/v1/ops/health" });
        expect(pubHealth.statusCode).toBe(200);
        expect(pubHealth.json().paperTradingOnly).toBe(true);
        expect(["HEALTHY", "DEGRADED", "FAILED"]).toContain(pubHealth.json().status);

        // Admin-only routes require auth
        expect((await app.inject({ method: "GET", url: "/api/v1/ops/diagnostics" })).statusCode).toBe(401);
        expect((await app.inject({ method: "GET", url: "/api/v1/ops/logs" })).statusCode).toBe(401);
        expect((await app.inject({ method: "GET", url: "/api/v1/ops/config" })).statusCode).toBe(401);

        const headers = { authorization: `Bearer ${password}` };
        const diag = await app.inject({ method: "GET", url: "/api/v1/ops/diagnostics", headers });
        expect(diag.statusCode).toBe(200);
        expect(diag.json().memory.heapUsedMb).toBeGreaterThan(0);

        const cfg = await app.inject({ method: "GET", url: "/api/v1/ops/config", headers });
        expect(cfg.statusCode).toBe(200);
        expect(cfg.body).not.toContain(password);

        const createBkp = await app.inject({
          method: "POST",
          url: "/api/v1/ops/backups",
          headers,
          payload: { label: "http-ops-test" },
        });
        expect(createBkp.statusCode).toBe(200);
        const backupId = createBkp.json().metadata.backupId;

        const validateBkp = await app.inject({
          method: "POST",
          url: `/api/v1/ops/backups/${backupId}/validate`,
          headers,
        });
        expect(validateBkp.statusCode).toBe(200);
        expect(validateBkp.json().validation.valid).toBe(true);

        const restoreBkp = await app.inject({
          method: "POST",
          url: `/api/v1/ops/backups/${backupId}/restore`,
          headers,
        });
        expect(restoreBkp.statusCode).toBe(200);
        expect(restoreBkp.json().preRestoreSafetyBackupId).toBeTruthy();

        const logs = await app.inject({ method: "GET", url: "/api/v1/ops/logs?category=BACKUP", headers });
        expect(logs.statusCode).toBe(200);
        expect(logs.json().logs.length).toBeGreaterThanOrEqual(1);

        // Flush/clean singleton timers safely without mutating dev.db
        getOmniverseRegistry().dispose();
      } finally {
        await app.close();
      }
    }),
  );

  it("completes accelerated multi-session paper-trading soak test with zero errors", async () => {
    const report = await runPaperSoakTest({ sessions: 5, ordersPerSession: 12 });
    expect(report.harnessMode).toBe("ACCELERATED_SIMULATION");
    expect(report.sessionsCompleted).toBe(5);
    expect(report.ordersSubmitted).toBe(65); // 5 * (12 + 1 duplicate probe)
    expect(report.duplicateClientOrderRejections).toBe(5);
    expect(report.reconciliationChecks).toBe(5);
    expect(report.reconciliationFailures).toBe(0);
    expect(report.restartRecoveriesVerified).toBe(5);
    expect(report.killSwitchPersistenceVerified).toBe(true);
    expect(report.providerOutageFallbackVerified).toBe(true);
    expect(report.backupAndRestoreVerified).toBe(true);
    expect(report.corruptBackupDetected).toBe(true);
    expect(report.auditChainValidAllSessions).toBe(true);
    expect(report.errors).toEqual([]);
  });

  it("Stage J: reflects in-memory hashed ADMIN_PASSWORD truthfully, blocks backup symlinks, and verifies E1-E8 workflow traceability", withTempStateDir(async ({ tmpDir, backupDir }) => {
    // 1. Post-boot config truthfulness (env wiped after boot hashing)
    const cfg = loadAndValidateOpsConfig({});
    expect(getPublicConfigSummary(cfg, true).adminAuthConfigured).toBe(true);
    const adm = getAdminConfigSummary(cfg, true);
    expect(adm.adminAuthConfigured).toBe(true);
    expect(adm.adminAuthSource).toBe("IN_MEMORY_HASH");
    expect(adm.warnings.some((w) => w.includes("Neither ADMIN_PASSWORD_HASH"))).toBe(false);

    // 2. Backup symlink confinement blocks reading files outside backupDir
    fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 });
    const outsideFile = path.join(tmpDir, "outside.json");
    fs.writeFileSync(outsideFile, '{"version":1}', "utf8");
    const symPath = path.join(backupDir, "evil-link.json");
    fs.symlinkSync(outsideFile, symPath);
    const symCheck = validateStateBackup("evil-link", { backupDir });
    expect(symCheck.validation.valid).toBe(false);

    // 3. Full isolated E1 -> E2 -> E3 -> E4 -> E5 -> E6 -> E7 -> E8 workflow
    const reg = new OmniverseRegistry({ persist: false });
    const series = await reg.data.getMarketSeries({ symbol: "BTC/USDT", timeframe: "1h", limit: 140, mode: "simulated" });
    expect(series.provenance).toBe("SIMULATED");
    expect(series.candles.length).toBe(140);

    const intel = reg.intelligence.analyze(series.symbol, "1h", series.candles, series.provenance);
    expect(intel.symbol).toBe("BTC/USDT");

    const sigs = reg.quant.generateSignalEvents("VOL_CONFIRMED_EMA_ATR", series.candles, {});
    expect(sigs.events.every((e) => e.strategyVersion === "1.0.0")).toBe(true);

    const pred = reg.predict.forecast(series.symbol, "1h", series.candles, series.provenance, 8);
    expect(pred.points.length).toBe(8);

    const bt = reg.backtest.simulate({
      symbol: series.symbol,
      timeframe: "1h",
      strategyId: "VOL_CONFIRMED_EMA_ATR",
      params: {},
      initialCapital: 100_000,
      positionSizePct: 50,
      feeBps: 6,
      slippageBps: 3,
      spreadBps: 4,
      outOfSamplePct: 25,
      executionTiming: "NEXT_OPEN",
      candles: series.candles,
      provenance: series.provenance,
      source: series.source,
    });
    expect(bt.cashMinObserved).toBeGreaterThanOrEqual(0);
    expect(bt.configHash).toHaveLength(16);

    const lastClose = series.candles[series.candles.length - 1].close;
    const buyRes = reg.execute.submitOrder({
      symbol: "BTC/USDT",
      side: "BUY",
      type: "MARKET",
      quantity: 0.05,
      referencePrice: lastClose,
      strategyId: "VOL_CONFIRMED_EMA_ATR",
      clientOrderId: "stage-j-trace-1",
      mode: "PAPER_ONLY",
    });
    expect(buyRes.ok).toBe(true);
    expect(buyRes.order?.riskAuditId).toBeTruthy();

    reg.execute.markToMarket("BTC/USDT", lastClose * 1.02);
    const perf = reg.performance.getReport();
    expect(perf.reconciliation.reconciled).toBe(true);
    expect(reg.guard.verifyAuditChain().intact).toBe(true);
    reg.dispose();
  }));
});
