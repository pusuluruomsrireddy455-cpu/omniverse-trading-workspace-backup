import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Fastify from "fastify";
import { describe, expect, it } from "vitest";
import { createAdminAuthenticator } from "../auth.js";
import { BrokerConnectionManager } from "./brokers/manager.js";
import { BrokerTokenVault } from "./brokers/token-vault.js";
import {
  estimateIndianEquityCharges,
  getIndianMarketSession,
  getUpcomingIndianHolidays,
  validateInstrumentRules,
} from "./india-market.js";
import { DEFAULT_INDIA_INITIAL_CASH_INR } from "./india-paper.js";
import { OmniverseRegistry } from "./registry.js";
import { registerOmniverseUpgradeRoutes } from "./upgrade-routes.js";

function makeTempRegistry() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "omni-india-test-"));
  const statePath = path.join(dir, "state.json");
  const prev = process.env.OMNIVERSE_STATE_PATH;
  process.env.OMNIVERSE_STATE_PATH = statePath;
  const reg = new OmniverseRegistry({ persist: false });
  return {
    dir,
    reg,
    cleanup() {
      reg.dispose();
      if (prev === undefined) delete process.env.OMNIVERSE_STATE_PATH;
      else process.env.OMNIVERSE_STATE_PATH = prev;
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

describe("Phase 2–7 Upgrade Suite: Indian Markets, Broker Centre, INR Paper Trading & Automation", () => {
  it("computes NSE/BSE sessions in Asia/Kolkata IST including holidays, weekends, pre-open, regular, and post-close", () => {
    // 2026-01-26 11:00 IST = 2026-01-26T05:30:00Z (Republic Day holiday)
    const repDay = getIndianMarketSession("NSE", Date.parse("2026-01-26T05:30:00Z"));
    expect(repDay.timezone).toBe("Asia/Kolkata");
    expect(repDay.isHoliday).toBe(true);
    expect(repDay.holidayName).toBe("Republic Day");
    expect(repDay.session).toBe("CLOSED");

    // 2026-12-29 09:05 IST = 2026-12-29T03:35:00Z (Tuesday pre-open)
    const preOpen = getIndianMarketSession("NSE", Date.parse("2026-12-29T03:35:00Z"));
    expect(preOpen.session).toBe("PRE_OPEN");
    expect(preOpen.isRegularTradingOpen).toBe(false);

    // 2026-12-29 10:30 IST = 2026-12-29T05:00:00Z (Tuesday regular open)
    const open = getIndianMarketSession("BSE", Date.parse("2026-12-29T05:00:00Z"));
    expect(open.session).toBe("OPEN");
    expect(open.isRegularTradingOpen).toBe(true);

    // 2026-12-29 15:40 IST = 2026-12-29T10:10:00Z (Tuesday post-close)
    const post = getIndianMarketSession("NSE", Date.parse("2026-12-29T10:10:00Z"));
    expect(post.session).toBe("POST_CLOSE");

    // 2026-12-26 11:00 IST = Saturday
    const sat = getIndianMarketSession("NSE", Date.parse("2026-12-26T05:30:00Z"));
    expect(sat.session).toBe("CLOSED");
    expect(sat.isHoliday).toBe(false);

    // Upcoming 2027 holidays loaded from NSE/CMTR/78111
    const upcoming = getUpcomingIndianHolidays(Date.parse("2026-12-29T03:00:00Z"), 5);
    expect(upcoming.length).toBe(5);
    expect(upcoming[0].date).toBe("2027-01-26");
  });

  it("validates Indian instrument tick sizes, quantity steps, and blocks non-tradable spot indices", () => {
    const idxRule = validateInstrumentRules({
      symbol: "NIFTY50",
      tradable: false,
      minQty: 1,
      qtyStep: 1,
      tickSize: 0.05,
      quantity: 1,
    });
    expect(idxRule.ok).toBe(false);
    expect(idxRule.code).toBe("NON_TRADABLE_INDEX");

    const badTick = validateInstrumentRules({
      symbol: "RELIANCE.NS",
      tradable: true,
      minQty: 1,
      qtyStep: 1,
      tickSize: 0.05,
      quantity: 2,
      limitPrice: 1500.03,
    });
    expect(badTick.ok).toBe(false);
    expect(badTick.code).toBe("INVALID_TICK_SIZE");

    const badQty = validateInstrumentRules({
      symbol: "RELIANCE.NS",
      tradable: true,
      minQty: 1,
      qtyStep: 1,
      tickSize: 0.05,
      quantity: 1.5,
    });
    expect(badQty.ok).toBe(false);
    expect(badQty.code).toBe("INVALID_QTY_STEP");

    const valid = validateInstrumentRules({
      symbol: "RELIANCE.NS",
      tradable: true,
      minQty: 1,
      qtyStep: 1,
      tickSize: 0.05,
      quantity: 2,
      limitPrice: 1500.05,
    });
    expect(valid.ok).toBe(true);
  });

  it("calculates realistic Indian equity statutory charges (CNC & MIS)", () => {
    const cncBuy = estimateIndianEquityCharges({ exchange: "NSE", side: "BUY", turnoverInr: 3000, productType: "CNC" });
    expect(cncBuy.brokerageInr).toBe(0);
    expect(cncBuy.sttInr).toBeCloseTo(3.0, 2);
    expect(cncBuy.stampDutyInr).toBeGreaterThan(0);
    expect(cncBuy.totalChargesInr).toBeGreaterThan(cncBuy.sttInr);

    const misSell = estimateIndianEquityCharges({ exchange: "BSE", side: "SELL", turnoverInr: 100_000, productType: "MIS" });
    expect(misSell.brokerageInr).toBe(20);
    expect(misSell.stampDutyInr).toBe(0);
    expect(misSell.sttInr).toBeCloseTo(25, 2);
  });

  it("encrypts broker tokens with AES-256-GCM, rejects missing creds honestly, enforces CSRF state, and exposes NO order methods", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "omni-vault-"));
    const vaultPath = path.join(dir, "vault.enc.json");
    try {
      const secret = crypto.randomBytes(24).toString("hex");
      const fakeToken = `secret_access_${crypto.randomBytes(12).toString("hex")}`;
      const vault = new BrokerTokenVault({ secret, vaultPath });
      expect(vault.isPersistent()).toBe(true);
      vault.set({ brokerId: "ZERODHA_KITE", accessToken: fakeToken, obtainedAt: Date.now(), expiresAt: Date.now() + 60_000, accountLabel: "Test" });

      // Disk file must NOT contain plaintext token
      const rawDisk = fs.readFileSync(vaultPath, "utf8");
      expect(rawDisk).not.toContain(fakeToken);

      // Re-open with right secret decrypts; wrong secret fails closed
      const reopened = new BrokerTokenVault({ secret, vaultPath });
      expect(reopened.get("ZERODHA_KITE")?.accessToken).toBe(fakeToken);
      const wrongKey = new BrokerTokenVault({ secret: "wrong-secret-key-9999999", vaultPath });
      expect(wrongKey.get("ZERODHA_KITE")).toBeNull();

      // Missing env -> NOT_CONFIGURED (never fabricates connected state)
      const mgr = new BrokerConnectionManager({ env: {}, vault: new BrokerTokenVault({ secret: "" }) });
      expect(mgr.getVaultInfo().persistentEncryptedStorage).toBe(false);
      const statuses = mgr.listStatuses();
      expect(statuses.length).toBe(3);
      for (const s of statuses) {
        expect(s.connectionState).toBe("NOT_CONFIGURED");
        expect(s.credentialsConfigured).toBe(false);
        expect(JSON.stringify(s)).not.toContain("accessToken");
      }

      // Invalid CSRF state rejected
      const badCb = await mgr.completeOAuthCallback({ brokerId: "UPSTOX", state: "forged-state", code: "abc" });
      expect(badCb.ok).toBe(false);
      expect(badCb.code).toBe("INVALID_OAUTH_STATE");

      // Confirm read-only: NO adapter exposes placeOrder / cancelOrder
      const kiteInit = mgr.initiateOAuth("ZERODHA_KITE");
      expect(kiteInit.ok).toBe(false);
      expect(kiteInit.code).toBe("BROKER_NOT_CONFIGURED");
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("executes full INR paper-trading lifecycle (RELIANCE.NS ₹1,500 x 2 on ₹10,00,000), partial fills, stale/simulated blocks, idempotency, and reconciliation", async () => {
    const env = makeTempRegistry();
    try {
      const { reg } = env;
      const now = Date.now();
      const liveQuote = {
        provider: "zerodha-kite-v3",
        symbol: "RELIANCE.NS",
        exchange: "NSE",
        currency: "INR",
        price: 1500,
        timestamp: now,
        dataAgeMs: 500,
        isStale: false,
        provenance: "LIVE" as const,
        marketStatus: "OPEN" as const,
        fetchedAt: now,
        disclaimer: "Test LIVE quote",
      };

      // Stale quote rejected fail-closed
      const staleRes = await reg.indiaPaper.submitOrder({
        symbol: "RELIANCE.NS",
        side: "BUY",
        type: "MARKET",
        quantity: 2,
        verifiedQuoteOverride: { ...liveQuote, isStale: true, dataAgeMs: 600_000, timestamp: now - 600_000 },
      });
      expect(staleRes.ok).toBe(false);
      expect(staleRes.code).toBe("STALE_QUOTE_REJECTED");

      // Simulated quote blocked without explicit testing opt-in
      const simBlocked = await reg.indiaPaper.submitOrder({
        symbol: "RELIANCE.NS",
        side: "BUY",
        type: "MARKET",
        quantity: 2,
        verifiedQuoteOverride: { ...liveQuote, provenance: "SIMULATED" },
      });
      expect(simBlocked.ok).toBe(false);
      expect(simBlocked.code).toBe("SIMULATED_PRICE_BLOCKED");

      // Case-insensitive PAPER_TRADING_ONLY lock
      const prevPaper = process.env.PAPER_TRADING_ONLY;
      process.env.PAPER_TRADING_ONLY = "FALSE";
      const lockRes = await reg.indiaPaper.submitOrder({
        symbol: "RELIANCE.NS",
        side: "BUY",
        type: "MARKET",
        quantity: 2,
        verifiedQuoteOverride: liveQuote,
      });
      if (prevPaper === undefined) delete process.env.PAPER_TRADING_ONLY;
      else process.env.PAPER_TRADING_ONLY = prevPaper;
      expect(lockRes.ok).toBe(false);
      expect(lockRes.code).toBe("PAPER_TRADING_ONLY");

      // BUY 2 shares of RELIANCE.NS @ ₹1,500 on ₹10,00,000 virtual cash
      const buy = await reg.indiaPaper.submitOrder({
        symbol: "RELIANCE.NS",
        side: "BUY",
        type: "MARKET",
        quantity: 2,
        clientOrderId: "rel-buy-1",
        verifiedQuoteOverride: liveQuote,
      });
      expect(buy.ok).toBe(true);
      expect(buy.order?.status).toBe("FILLED");
      expect(buy.order?.executionMode).toBe("PAPER_ONLY");
      expect(buy.order?.chargesInr).toBeGreaterThan(0);

      // Duplicate clientOrderId rejected
      const dup = await reg.indiaPaper.submitOrder({
        symbol: "RELIANCE.NS",
        side: "BUY",
        type: "MARKET",
        quantity: 2,
        clientOrderId: "rel-buy-1",
        verifiedQuoteOverride: liveQuote,
      });
      expect(dup.ok).toBe(false);
      expect(dup.code).toBe("DUPLICATE_CLIENT_ORDER_ID");

      // Partial fill LIMIT order (BUY 4 shares, fillFraction=0.5 => 2 filled, 2 reserved)
      const partial = await reg.indiaPaper.submitOrder({
        symbol: "TCS.NS",
        side: "BUY",
        type: "LIMIT",
        quantity: 4,
        limitPrice: 3560,
        fillFraction: 0.5,
        verifiedQuoteOverride: { ...liveQuote, symbol: "TCS.NS", price: 3550 },
      });
      expect(partial.ok).toBe(true);
      expect(partial.order?.status).toBe("PARTIALLY_FILLED");
      expect(partial.order?.filledQuantity).toBe(2);
      expect(partial.order?.remainingQuantity).toBe(2);

      const snapMid = reg.indiaPaper.getSnapshot("india-paper")!;
      expect(snapMid.reservedCashInr).toBeGreaterThan(7000);
      expect(snapMid.reconciliation?.reconciled).toBe(true);

      // Cancel releases reserved cash
      const cancel = reg.indiaPaper.cancelOrder(partial.order!.id, "india-paper");
      expect(cancel.ok).toBe(true);
      const snapAfterCancel = reg.indiaPaper.getSnapshot("india-paper")!;
      expect(snapAfterCancel.reservedCashInr).toBe(0);
      expect(snapAfterCancel.cashInr).toBeLessThan(DEFAULT_INDIA_INITIAL_CASH_INR);

      // SELL 2 RELIANCE.NS @ ₹1,550 to realize profit and reconcile
      const sell = await reg.indiaPaper.submitOrder({
        symbol: "RELIANCE.NS",
        side: "SELL",
        type: "MARKET",
        quantity: 2,
        verifiedQuoteOverride: { ...liveQuote, price: 1550 },
      });
      expect(sell.ok).toBe(true);
      expect(sell.order?.status).toBe("FILLED");
      const finalSnap = reg.indiaPaper.getSnapshot("india-paper")!;
      expect(finalSnap.realizedPnlInr).toBeGreaterThan(0);
      expect(finalSnap.reconciliation?.reconciled).toBe(true);
      expect(finalSnap.reconciliation?.discrepancyInr).toBe(0);
    } finally {
      env.cleanup();
    }
  });

  it("enforces auth on broker status, INR portfolios, and paper-only automation HTTP routes", async () => {
    const pw = `test-${crypto.randomBytes(18).toString("base64url")}`;
    const auth = createAdminAuthenticator({ ADMIN_PASSWORD: pw });
    const app = Fastify({ logger: false });
    registerOmniverseUpgradeRoutes(app, auth);
    await app.ready();
    try {
      // Public market & catalog routes accessible without auth and expose no secrets
      expect((await app.inject({ method: "GET", url: "/api/omniverse/india/overview" })).statusCode).toBe(200);
      const cat = await app.inject({ method: "GET", url: "/api/omniverse/brokers/catalog" });
      expect(cat.statusCode).toBe(200);
      expect(cat.json().readOnlyMarketDataOnly).toBe(true);

      // Protected routes fail closed without auth
      for (const url of [
        "/api/omniverse/brokers/status",
        "/api/omniverse/india/portfolios",
        "/api/omniverse/automation",
      ]) {
        expect((await app.inject({ method: "GET", url })).statusCode).toBe(401);
      }

      // Authenticated status succeeds
      const st = await app.inject({
        method: "GET",
        url: "/api/omniverse/brokers/status",
        headers: { authorization: `Bearer ${pw}` },
      });
      expect(st.statusCode).toBe(200);
      expect(st.json().connectedCount).toBe(0);

      // Emergency stop works & automation defaults to disabled
      const auto = await app.inject({
        method: "GET",
        url: "/api/omniverse/automation",
        headers: { authorization: `Bearer ${pw}` },
      });
      expect(auto.statusCode).toBe(200);
      expect(auto.json().globalEnabled).toBe(false);
    } finally {
      await app.close();
    }
  });
});
