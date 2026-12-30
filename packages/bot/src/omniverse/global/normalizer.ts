import { getIndianMarketSession } from "../india-market.js";
import type {
  Candle,
  DataProvenance,
  Instrument,
  MarketSessionState,
  Timeframe,
} from "../types.js";
import type {
  CanonicalCandleSeries,
  CanonicalMarketQuote,
  CanonicalQuoteQuality,
  GlobalProviderId,
  RawProviderCandles,
  RawProviderQuote,
  ValidationStatus,
} from "./types.js";

const TIMEFRAME_MS: Record<Timeframe, number> = {
  "5m": 5 * 60_000,
  "15m": 15 * 60_000,
  "1h": 60 * 60_000,
  "4h": 4 * 60 * 60_000,
  "1d": 24 * 60 * 60_000,
};

const SYMBOL_ALIASES: Record<string, string> = {
  RELIANCE: "RELIANCE.NS",
  TCS: "TCS.NS",
  HDFCBANK: "HDFCBANK.NS",
  INFY: "INFY.NS",
  ICICIBANK: "ICICIBANK.NS",
  SBIN: "SBIN.NS",
  NIFTY: "NIFTY50",
  "^NSEI": "NIFTY50",
  "^NSEBANK": "BANKNIFTY",
  "^BSESN": "SENSEX",
  BTC: "BTC/USDT",
  BTCUSDT: "BTC/USDT",
  "BTC-USD": "BTC/USDT",
  ETH: "ETH/USDT",
  ETHUSDT: "ETH/USDT",
  "ETH-USD": "ETH/USDT",
  SOL: "SOL/USDT",
  SOLUSDT: "SOL/USDT",
  XRP: "XRP/USDT",
  XRPUSDT: "XRP/USDT",
  BNB: "BNB/USDT",
  BNBUSDT: "BNB/USDT",
  ADA: "ADA/USDT",
  ADAUSDT: "ADA/USDT",
  "EURUSD=X": "EUR/USD",
  EURUSD: "EUR/USD",
  "GBPUSD=X": "GBP/USD",
  GBPUSD: "GBP/USD",
  "USDJPY=X": "USD/JPY",
  USDJPY: "USD/JPY",
  "AUDUSD=X": "AUD/USD",
  AUDUSD: "AUD/USD",
  "USDINR=X": "USD/INR",
  USDINR: "USD/INR",
  "EURINR=X": "EUR/INR",
  EURINR: "EUR/INR",
  "GBPINR=X": "GBP/INR",
  GBPINR: "GBP/INR",
  "EURGBP=X": "EUR/GBP",
  EURGBP: "EUR/GBP",
  GOLD: "XAU/USD",
  "GC=F": "XAU/USD",
  XAUUSD: "XAU/USD",
  SILVER: "XAG/USD",
  "SI=F": "XAG/USD",
  XAGUSD: "XAG/USD",
  WTI: "WTI/USD",
  CRUDE: "WTI/USD",
  "CL=F": "WTI/USD",
  BRENT: "BRENT/USD",
  "BZ=F": "BRENT/USD",
  NATGAS: "NATGAS/USD",
  NATURAL_GAS: "NATGAS/USD",
  "NG=F": "NATGAS/USD",
  "^GSPC": "SPX500",
  "^FTSE": "FTSE100",
  "^GDAXI": "DAX40",
  "^N225": "NIKKEI225",
};

const US_MARKET_HOLIDAYS_2026 = new Set([
  "2026-01-01",
  "2026-01-19",
  "2026-02-16",
  "2026-04-03",
  "2026-05-25",
  "2026-06-19",
  "2026-07-03",
  "2026-09-07",
  "2026-11-26",
  "2026-12-25",
]);

export function normalizeSymbolInput(raw: string): string {
  const cleaned = String(raw || "").trim().toUpperCase();
  return SYMBOL_ALIASES[cleaned] ?? cleaned;
}

export function canonicalInstrumentId(instrument: Instrument): string {
  const ex = (instrument.exchange ?? instrument.marketClass).toUpperCase();
  return `${ex}:${instrument.symbol.toUpperCase()}`;
}

export function resolveExchangeTimezone(instrument: Instrument): string {
  if (instrument.timezone) return instrument.timezone;
  switch (instrument.exchange) {
    case "NSE":
    case "BSE":
      return "Asia/Kolkata";
    case "NASDAQ":
    case "NYSE":
    case "NYSE_ARCA":
      return "America/New_York";
    case "LSE":
      return "Europe/London";
    case "XETRA":
      return "Europe/Berlin";
    case "TSE":
      return "Asia/Tokyo";
    default:
      return "UTC";
  }
}

function localTimeParts(nowMs: number, timeZone: string): { dateIso: string; weekday: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(nowMs));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const hour = Number(get("hour")) % 24;
  const minute = Number(get("minute"));
  return {
    dateIso: `${get("year")}-${get("month")}-${get("day")}`,
    weekday: get("weekday"),
    minutes: hour * 60 + minute,
  };
}

/**
 * Exchange-aware global market session calendar (Phase 4 & Phase 5).
 * Never confuses 24/7 system uptime with exchange trading hours.
 */
export function detectGlobalMarketSession(instrument: Instrument, nowMs = Date.now()): {
  session: MarketSessionState;
  timezone: string;
  reason?: string;
} {
  const tz = resolveExchangeTimezone(instrument);
  if (instrument.marketClass === "CRYPTO") {
    return { session: "OPEN", timezone: "UTC", reason: "24/7 crypto spot market" };
  }
  if (instrument.marketClass === "NSE_BSE") {
    const s = getIndianMarketSession(instrument.exchange === "BSE" ? "BSE" : "NSE", nowMs);
    return {
      session: s.session,
      timezone: "Asia/Kolkata",
      reason: s.isHoliday ? (s.holidayName ?? "Exchange holiday") : s.calendarNote,
    };
  }
  if (instrument.marketClass === "FOREX" || instrument.marketClass === "COMMODITIES") {
    // Spot FX & global futures trade Sun 22:00 UTC through Fri 22:00 UTC
    const utc = new Date(nowMs);
    const day = utc.getUTCDay(); // 0 Sun .. 6 Sat
    const mins = utc.getUTCHours() * 60 + utc.getUTCMinutes();
    if (day === 6 || (day === 5 && mins >= 22 * 60) || (day === 0 && mins < 22 * 60)) {
      return { session: "CLOSED", timezone: "UTC", reason: "Weekend FX/Commodities market closure" };
    }
    return { session: "OPEN", timezone: "UTC" };
  }

  // International equities (US, UK, Europe, Japan)
  const local = localTimeParts(nowMs, tz);
  if (local.weekday === "Sat" || local.weekday === "Sun") {
    return { session: "CLOSED", timezone: tz, reason: "Weekend closure" };
  }
  if (tz === "America/New_York") {
    if (US_MARKET_HOLIDAYS_2026.has(local.dateIso)) {
      return { session: "CLOSED", timezone: tz, reason: "US exchange holiday" };
    }
    if (local.minutes >= 4 * 60 && local.minutes < 9 * 60 + 30) return { session: "PRE_OPEN", timezone: tz };
    if (local.minutes >= 9 * 60 + 30 && local.minutes < 16 * 60) return { session: "OPEN", timezone: tz };
    if (local.minutes >= 16 * 60 && local.minutes < 20 * 60) return { session: "POST_CLOSE", timezone: tz };
    return { session: "CLOSED", timezone: tz };
  }
  if (tz === "Europe/London") {
    return { session: local.minutes >= 8 * 60 && local.minutes < 16 * 60 + 30 ? "OPEN" : "CLOSED", timezone: tz };
  }
  if (tz === "Europe/Berlin") {
    return { session: local.minutes >= 9 * 60 && local.minutes < 17 * 60 + 30 ? "OPEN" : "CLOSED", timezone: tz };
  }
  if (tz === "Asia/Tokyo") {
    const inMorning = local.minutes >= 9 * 60 && local.minutes < 11 * 60 + 30;
    const inAfternoon = local.minutes >= 12 * 60 + 30 && local.minutes < 15 * 60 + 30;
    return { session: inMorning || inAfternoon ? "OPEN" : "CLOSED", timezone: tz };
  }
  return { session: "UNKNOWN", timezone: tz };
}

/**
 * Normalizes UK LSE pence ("GBp" / "GBX") into GBP pounds (÷ 100) and standardizes ISO currency codes.
 * Never silently mixes incompatible currencies.
 */
export function normalizeCurrencyAndPrice(rawPrice: number, rawCurrency: string, expectedCurrency: string): {
  price: number;
  currency: string;
  issue?: string;
} {
  const trimmed = String(rawCurrency || "").trim();
  if (trimmed === "GBp" || trimmed === "GBX") {
    if (expectedCurrency.toUpperCase() === "GBP") {
      return { price: rawPrice / 100, currency: "GBP" };
    }
  }
  const upper = trimmed.toUpperCase();
  const exp = expectedCurrency.toUpperCase();
  if (upper === exp) return { price: rawPrice, currency: exp };
  // Stablecoin USD/USDT equivalence on USD-quoted crypto feeds (CoinGecko vs Binance) — disclosed explicitly
  if ((upper === "USD" && exp === "USDT") || (upper === "USDT" && exp === "USD")) {
    return {
      price: rawPrice,
      currency: upper,
      issue: `Provider returned ${upper} for ${exp}-denominated pair; currency tag preserved as ${upper} (not mixed).`,
    };
  }
  return {
    price: rawPrice,
    currency: upper || exp,
    issue: upper && upper !== exp ? `Currency mismatch: provider returned ${upper}, instrument expects ${exp}.` : undefined,
  };
}

/**
 * Explicit currency conversion using verified FX quotes ONLY.
 * Never invents exchange rates; returns ok:false if a verified rate is missing.
 */
export function convertCurrencyExplicit(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  verifiedRates: Record<string, { rate: number; provider: string; timestamp: number | null; classification: DataProvenance }>,
): {
  ok: boolean;
  converted: number | null;
  rateUsed: number | null;
  pairUsed: string | null;
  provider: string | null;
  classification: DataProvenance;
  error?: string;
} {
  if (!Number.isFinite(amount)) {
    return { ok: false, converted: null, rateUsed: null, pairUsed: null, provider: null, classification: "UNAVAILABLE", error: "Invalid amount." };
  }
  const from = fromCurrency.trim().toUpperCase();
  const to = toCurrency.trim().toUpperCase();
  if (from === to) {
    return { ok: true, converted: amount, rateUsed: 1, pairUsed: `${from}/${to}`, provider: "identity", classification: "LIVE" };
  }
  const directKey = `${from}/${to}`;
  const direct = verifiedRates[directKey];
  if (direct && Number.isFinite(direct.rate) && direct.rate > 0) {
    return {
      ok: true,
      converted: Math.round(amount * direct.rate * 10_000) / 10_000,
      rateUsed: direct.rate,
      pairUsed: directKey,
      provider: direct.provider,
      classification: direct.classification,
    };
  }
  const inverseKey = `${to}/${from}`;
  const inverse = verifiedRates[inverseKey];
  if (inverse && Number.isFinite(inverse.rate) && inverse.rate > 0) {
    const rate = 1 / inverse.rate;
    return {
      ok: true,
      converted: Math.round(amount * rate * 10_000) / 10_000,
      rateUsed: Math.round(rate * 1_000_000) / 1_000_000,
      pairUsed: `${inverseKey} (inverted)`,
      provider: inverse.provider,
      classification: inverse.classification,
    };
  }
  // Two-leg triangulated conversion via USD (e.g., GBP -> USD -> INR) when both legs are verified
  if (from !== "USD" && to !== "USD") {
    const leg1 = convertCurrencyExplicit(amount, from, "USD", verifiedRates);
    if (leg1.ok && leg1.converted !== null) {
      const leg2 = convertCurrencyExplicit(leg1.converted, "USD", to, verifiedRates);
      if (leg2.ok && leg2.converted !== null && leg1.rateUsed !== null && leg2.rateUsed !== null) {
        return {
          ok: true,
          converted: leg2.converted,
          rateUsed: Math.round(leg1.rateUsed * leg2.rateUsed * 1_000_000) / 1_000_000,
          pairUsed: `${leg1.pairUsed} × ${leg2.pairUsed}`,
          provider: `${leg1.provider}+${leg2.provider}`,
          classification: leg1.classification === "LIVE" && leg2.classification === "LIVE" ? "LIVE" : "DELAYED",
        };
      }
    }
  }
  return {
    ok: false,
    converted: null,
    rateUsed: null,
    pairUsed: null,
    provider: null,
    classification: "UNAVAILABLE",
    error: `No verified FX rate available for ${from}/${to}.`,
  };
}

/**
 * Normalizes a raw provider quote into the central canonical format with missing-field,
 * currency, staleness, and closed-session classification checks.
 */
export function normalizeProviderQuote(
  instrument: Instrument,
  providerId: GlobalProviderId,
  raw: RawProviderQuote,
  opts?: { now?: number; maxFreshAgeMs?: number; cached?: boolean },
): CanonicalMarketQuote {
  const now = opts?.now ?? Date.now();
  const maxAge = opts?.maxFreshAgeMs ?? (instrument.marketClass === "CRYPTO" ? 5 * 60_000 : 30 * 60_000);
  const sessionInfo = detectGlobalMarketSession(instrument, now);
  const marketStatus = raw.marketStatus && raw.marketStatus !== "UNKNOWN" ? raw.marketStatus : sessionInfo.session;

  const missingFields: string[] = [];
  const issues: string[] = [];
  if (raw.open == null) missingFields.push("open");
  if (raw.high == null) missingFields.push("high");
  if (raw.low == null) missingFields.push("low");
  if (raw.volume == null && instrument.marketClass !== "FOREX") missingFields.push("volume");
  if (raw.eventTimestamp == null) missingFields.push("eventTimestamp");

  const normCurr = normalizeCurrencyAndPrice(raw.price, raw.currency, instrument.quoteCurrency);
  if (normCurr.issue) issues.push(normCurr.issue);

  let validationStatus: ValidationStatus = "VALID";
  if (!Number.isFinite(normCurr.price) || normCurr.price <= 0) {
    validationStatus = "REJECTED";
    issues.push("Non-positive or non-finite market price rejected.");
  }
  if (raw.high != null && raw.low != null && raw.high < raw.low) {
    validationStatus = "REJECTED";
    issues.push("Invalid OHLC bounds: high < low.");
  }

  const stalenessMs = raw.eventTimestamp != null ? Math.max(0, now - raw.eventTimestamp) : null;
  const isStale = stalenessMs === null ? true : stalenessMs > maxAge;
  if (isStale && marketStatus === "OPEN") {
    issues.push(`Quote timestamp is stale (${Math.round((stalenessMs ?? 0) / 1000)}s old while market is OPEN).`);
    if (validationStatus === "VALID") validationStatus = "DEGRADED";
  }

  // Never label delayed or cached or closed-market prices as LIVE!
  let classification: DataProvenance = raw.classification;
  if (opts?.cached) {
    classification = "CACHED";
  } else if (marketStatus === "CLOSED" && classification !== "DELAYED") {
    classification = "HISTORICAL";
  } else if (classification === "LIVE" && isStale) {
    classification = "DELAYED";
  }

  const prev = raw.previousClose ?? raw.open ?? null;
  const changePct =
    prev && Number.isFinite(prev) && prev > 0 && validationStatus !== "REJECTED"
      ? Math.round(((normCurr.price - prev) / prev) * 10_000) / 100
      : null;

  let score = 100;
  score -= missingFields.length * 4;
  if (isStale && marketStatus === "OPEN") score -= 20;
  if (normCurr.issue) score -= 15;
  if (validationStatus === "REJECTED") score = 0;

  return {
    instrumentId: canonicalInstrumentId(instrument),
    symbol: instrument.symbol,
    displayName: instrument.displayName,
    assetClass: instrument.marketClass,
    exchange: instrument.exchange ?? instrument.venue,
    exchangeTimezone: sessionInfo.timezone,
    marketStatus,
    price: validationStatus === "REJECTED" ? 0 : normCurr.price,
    open: raw.open ?? null,
    high: raw.high ?? null,
    low: raw.low ?? null,
    previousClose: raw.previousClose ?? null,
    changePct,
    currency: normCurr.currency,
    volume: raw.volume ?? null,
    marketCap: raw.marketCap ?? null,
    liquidityQuoteVolume: raw.liquidityQuoteVolume ?? null,
    eventTimestamp: raw.eventTimestamp,
    retrievalTimestamp: now,
    provider: providerId,
    dataSource: raw.dataSource,
    classification: validationStatus === "REJECTED" ? "UNAVAILABLE" : classification,
    validationStatus,
    quality: {
      score: Math.max(0, Math.min(100, score)),
      missingFields,
      outliersDetected: 0,
      duplicatesRemoved: 0,
      isStale,
      stalenessMs,
      sourceDiscrepancyPct: null,
      issues,
    },
  };
}

/**
 * Normalizes, deduplicates, checks missing fields, flags single-bar price-spike outliers,
 * and checks staleness on a historical candle series.
 */
export function normalizeProviderCandles(
  instrument: Instrument,
  providerId: GlobalProviderId,
  timeframe: Timeframe,
  raw: RawProviderCandles,
  opts?: { now?: number; cached?: boolean },
): CanonicalCandleSeries {
  const now = opts?.now ?? Date.now();
  const sessionInfo = detectGlobalMarketSession(instrument, now);
  const marketStatus = raw.marketStatus && raw.marketStatus !== "UNKNOWN" ? raw.marketStatus : sessionInfo.session;

  const issues: string[] = [];
  const missingFields: string[] = [];
  let invalidDropped = 0;
  let duplicatesRemoved = 0;
  let outliersDetected = 0;

  const byTs = new Map<number, Candle>();
  const scaleFactor = raw.currency === "GBp" || raw.currency === "GBX" ? 0.01 : 1;
  const currency = scaleFactor === 0.01 && instrument.quoteCurrency === "GBP" ? "GBP" : raw.currency.toUpperCase();

  for (const bar of raw.candles) {
    if (
      !Number.isFinite(bar.timestamp) ||
      bar.timestamp <= 0 ||
      !Number.isFinite(bar.open) ||
      !Number.isFinite(bar.high) ||
      !Number.isFinite(bar.low) ||
      !Number.isFinite(bar.close) ||
      bar.open <= 0 ||
      bar.high <= 0 ||
      bar.low <= 0 ||
      bar.close <= 0 ||
      bar.high < bar.low ||
      bar.high < Math.max(bar.open, bar.close) ||
      bar.low > Math.min(bar.open, bar.close) ||
      !Number.isFinite(bar.volume) ||
      bar.volume < 0
    ) {
      invalidDropped += 1;
      continue;
    }
    if (byTs.has(bar.timestamp)) duplicatesRemoved += 1;
    byTs.set(bar.timestamp, {
      timestamp: bar.timestamp,
      open: bar.open * scaleFactor,
      high: bar.high * scaleFactor,
      low: bar.low * scaleFactor,
      close: bar.close * scaleFactor,
      volume: bar.volume,
    });
  }

  const candles = Array.from(byTs.values()).sort((a, b) => a.timestamp - b.timestamp);

  // Detect extreme single-bar jumps (>35% bar-to-bar) as data-quality outlier flags without altering prices
  for (let i = 1; i < candles.length; i += 1) {
    const prev = candles[i - 1]!.close;
    const curr = candles[i]!.close;
    const jump = Math.abs(curr - prev) / prev;
    if (jump > 0.35) {
      outliersDetected += 1;
    }
  }
  if (invalidDropped > 0) issues.push(`Dropped ${invalidDropped} malformed OHLCV bars.`);
  if (duplicatesRemoved > 0) issues.push(`Deduplicated ${duplicatesRemoved} duplicate candle timestamps.`);
  if (outliersDetected > 0) issues.push(`Flagged ${outliersDetected} potential price-spike outlier bar(s) (>35% jump).`);

  const lastTs = candles.length > 0 ? candles[candles.length - 1]!.timestamp : null;
  const stalenessMs = lastTs !== null ? Math.max(0, now - lastTs) : null;
  const isStale = stalenessMs === null ? true : stalenessMs > TIMEFRAME_MS[timeframe] * 6;
  if (candles.length === 0) missingFields.push("candles");

  let classification: DataProvenance = raw.classification;
  if (opts?.cached) classification = "CACHED";
  else if (classification === "LIVE" && isStale) classification = "DELAYED";

  const validationStatus: ValidationStatus =
    candles.length === 0 ? "REJECTED" : outliersDetected > 0 || (isStale && marketStatus === "OPEN") ? "DEGRADED" : "VALID";

  let score = candles.length === 0 ? 0 : 100;
  score -= Math.min(30, invalidDropped * 5);
  score -= Math.min(25, outliersDetected * 10);
  if (isStale && marketStatus === "OPEN") score -= 15;

  return {
    instrumentId: canonicalInstrumentId(instrument),
    symbol: instrument.symbol,
    assetClass: instrument.marketClass,
    exchange: instrument.exchange ?? instrument.venue,
    exchangeTimezone: sessionInfo.timezone,
    marketStatus,
    timeframe,
    currency,
    candles,
    eventTimestamp: lastTs,
    retrievalTimestamp: now,
    provider: providerId,
    dataSource: raw.dataSource,
    classification: candles.length === 0 ? "UNAVAILABLE" : classification,
    validationStatus,
    quality: {
      score: Math.max(0, Math.min(100, score)),
      missingFields,
      outliersDetected,
      duplicatesRemoved,
      isStale,
      stalenessMs,
      sourceDiscrepancyPct: null,
      issues,
    },
  };
}

/**
 * Cross-provider discrepancy check: compares quotes for the SAME instrument & currency
 * and flags divergence exceeding `thresholdPct` (default 1.5%).
 */
export function detectSourceDiscrepancy(
  quotes: CanonicalMarketQuote[],
  thresholdPct = 1.5,
): { discrepant: boolean; divergencePct: number; details: string | null } {
  const valid = quotes.filter((q) => q.validationStatus !== "REJECTED" && q.price > 0);
  if (valid.length < 2) return { discrepant: false, divergencePct: 0, details: null };
  const baseCurrency = valid[0]!.currency;
  const sameCurrency = valid.filter((q) => q.currency === baseCurrency);
  if (sameCurrency.length < 2) {
    return {
      discrepant: true,
      divergencePct: 0,
      details: `Providers returned different currencies (${valid.map((q) => `${q.provider}:${q.currency}`).join(", ")}); explicit FX conversion required.`,
    };
  }
  const prices = sameCurrency.map((q) => q.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const mid = (min + max) / 2;
  const divergencePct = Math.round(((max - min) / mid) * 10_000) / 100;
  if (divergencePct > thresholdPct) {
    return {
      discrepant: true,
      divergencePct,
      details: `Source price discrepancy of ${divergencePct}% across ${sameCurrency.map((q) => `${q.provider}=${q.price} ${q.currency}`).join(" vs ")}.`,
    };
  }
  return { discrepant: false, divergencePct, details: null };
}
