/**
 * OMNIVERSE TRADING — Indian Stock Market (NSE / BSE) Calendar, Sessions,
 * Instrument Registry & Realistic Statutory Charge Estimator.
 *
 * Timezone: Asia/Kolkata (IST, UTC+05:30).
 * Holiday calendars verified against official NSE/BSE circulars:
 *  - 2026: NSE Circular NSE/CMTR/71775 (15 weekday equity holidays)
 *  - 2027: NSE Circular NSE/CMTR/78111 (10 weekday equity holidays)
 * Note: Exchanges may modify holidays via subsequent circulars.
 */

export const INDIA_TIMEZONE = "Asia/Kolkata";

export type IndianExchange = "NSE" | "BSE";
export type IndianSegment = "INDEX" | "EQUITY" | "ETF";
export type MarketSessionState = "PRE_OPEN" | "OPEN" | "POST_CLOSE" | "CLOSED" | "UNKNOWN";

export interface ExchangeHoliday {
  date: string; // YYYY-MM-DD in Asia/Kolkata
  name: string;
  exchanges: IndianExchange[];
  specialSession?: string;
}

export const NSE_BSE_HOLIDAYS: ExchangeHoliday[] = [
  // 2026 — NSE/CMTR/71775 (Equity / Equity Derivatives / SLB)
  { date: "2026-01-26", name: "Republic Day", exchanges: ["NSE", "BSE"] },
  { date: "2026-03-03", name: "Holi", exchanges: ["NSE", "BSE"] },
  { date: "2026-03-26", name: "Shri Ram Navami", exchanges: ["NSE", "BSE"] },
  { date: "2026-03-31", name: "Shri Mahavir Jayanti", exchanges: ["NSE", "BSE"] },
  { date: "2026-04-03", name: "Good Friday", exchanges: ["NSE", "BSE"] },
  { date: "2026-04-14", name: "Dr. Baba Saheb Ambedkar Jayanti", exchanges: ["NSE", "BSE"] },
  { date: "2026-05-01", name: "Maharashtra Day", exchanges: ["NSE", "BSE"] },
  { date: "2026-05-28", name: "Bakri Id", exchanges: ["NSE", "BSE"] },
  { date: "2026-06-26", name: "Moharram", exchanges: ["NSE", "BSE"] },
  { date: "2026-09-14", name: "Ganesh Chaturthi", exchanges: ["NSE", "BSE"] },
  { date: "2026-10-02", name: "Mahatma Gandhi Jayanti", exchanges: ["NSE", "BSE"] },
  { date: "2026-10-20", name: "Dussehra", exchanges: ["NSE", "BSE"] },
  { date: "2026-11-10", name: "Diwali-Balipratipada", exchanges: ["NSE", "BSE"] },
  { date: "2026-11-24", name: "Prakash Gurpurb Sri Guru Nanak Dev", exchanges: ["NSE", "BSE"] },
  { date: "2026-12-25", name: "Christmas", exchanges: ["NSE", "BSE"] },
  // 2027 — NSE/CMTR/78111 (Equity / Equity Derivatives / SLB)
  { date: "2027-01-26", name: "Republic Day", exchanges: ["NSE", "BSE"] },
  { date: "2027-03-10", name: "Eid-Ul-Fitr (Ramzan Eid)", exchanges: ["NSE", "BSE"] },
  { date: "2027-03-22", name: "Holi", exchanges: ["NSE", "BSE"] },
  { date: "2027-03-26", name: "Good Friday", exchanges: ["NSE", "BSE"] },
  { date: "2027-04-14", name: "Dr. Baba Saheb Ambedkar Jayanti", exchanges: ["NSE", "BSE"] },
  { date: "2027-04-15", name: "Shri Ram Navami", exchanges: ["NSE", "BSE"] },
  { date: "2027-04-19", name: "Shri Mahavir Jayanti", exchanges: ["NSE", "BSE"] },
  { date: "2027-05-17", name: "Bakri Id", exchanges: ["NSE", "BSE"] },
  { date: "2027-06-16", name: "Muharram", exchanges: ["NSE", "BSE"] },
  {
    date: "2027-10-29",
    name: "Diwali-Laxmi Pujan",
    exchanges: ["NSE", "BSE"],
    specialSession: "Muhurat trading session (timings notified separately by exchanges)",
  },
];

const HOLIDAY_MAP = new Map<string, ExchangeHoliday>(NSE_BSE_HOLIDAYS.map((h) => [h.date, h]));

export interface IndianMarketSessionInfo {
  exchange: IndianExchange;
  timezone: typeof INDIA_TIMEZONE;
  dateIst: string;
  timeIst: string;
  weekday: string;
  session: MarketSessionState;
  isRegularTradingOpen: boolean;
  isHoliday: boolean;
  holidayName: string | null;
  specialSession: string | null;
  regularHours: string;
  preOpenHours: string;
  postCloseHours: string;
  calendarNote: string;
}

function getIstParts(nowMs: number): {
  dateIst: string;
  timeIst: string;
  weekday: string;
  minutesSinceMidnight: number;
  isWeekend: boolean;
} {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: INDIA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = fmt.formatToParts(new Date(nowMs));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const year = get("year");
  const month = get("month");
  const day = get("day");
  const weekday = get("weekday");
  const hour = Number(get("hour")) % 24;
  const minute = Number(get("minute"));
  const second = get("second");
  return {
    dateIst: `${year}-${month}-${day}`,
    timeIst: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:${second}`,
    weekday,
    minutesSinceMidnight: hour * 60 + minute,
    isWeekend: weekday === "Sat" || weekday === "Sun",
  };
}

/**
 * Determine current NSE/BSE cash-equity session state in Asia/Kolkata timezone.
 * - Pre-open: 09:00–09:15 IST
 * - Regular continuous: 09:15–15:30 IST
 * - Post-close: 15:30–16:00 IST
 * - Closed: outside hours, weekends, or listed trading holidays
 */
export function getIndianMarketSession(exchange: IndianExchange = "NSE", nowMs = Date.now()): IndianMarketSessionInfo {
  const { dateIst, timeIst, weekday, minutesSinceMidnight, isWeekend } = getIstParts(nowMs);
  const holiday = HOLIDAY_MAP.get(dateIst);
  const isHoliday = Boolean(holiday && holiday.exchanges.includes(exchange));
  const year = Number(dateIst.slice(0, 4));
  const calendarKnown = year === 2026 || year === 2027;

  let session: MarketSessionState = "CLOSED";
  if (!isWeekend && !isHoliday) {
    if (minutesSinceMidnight >= 9 * 60 && minutesSinceMidnight < 9 * 60 + 15) {
      session = "PRE_OPEN";
    } else if (minutesSinceMidnight >= 9 * 60 + 15 && minutesSinceMidnight < 15 * 60 + 30) {
      session = "OPEN";
    } else if (minutesSinceMidnight >= 15 * 60 + 30 && minutesSinceMidnight < 16 * 60) {
      session = "POST_CLOSE";
    }
  }

  return {
    exchange,
    timezone: INDIA_TIMEZONE,
    dateIst,
    timeIst,
    weekday,
    session,
    isRegularTradingOpen: session === "OPEN",
    isHoliday,
    holidayName: isHoliday ? (holiday?.name ?? null) : null,
    specialSession: isHoliday ? (holiday?.specialSession ?? null) : null,
    preOpenHours: "09:00–09:15 IST",
    regularHours: "09:15–15:30 IST",
    postCloseHours: "15:30–16:00 IST",
    calendarNote: calendarKnown
      ? `Holiday calendar loaded for ${year} (subject to exchange circulars).`
      : `Holiday calendar for ${year} is not bundled; only weekend & session hours are enforced.`,
  };
}

export function getUpcomingIndianHolidays(fromMs = Date.now(), limit = 8): ExchangeHoliday[] {
  const { dateIst } = getIstParts(fromMs);
  return NSE_BSE_HOLIDAYS.filter((h) => h.date >= dateIst).slice(0, Math.max(1, Math.min(25, limit)));
}

export interface IndianChargeEstimate {
  productType: "CNC" | "MIS";
  side: "BUY" | "SELL";
  turnoverInr: number;
  brokerageInr: number;
  sttInr: number;
  exchangeTxnInr: number;
  sebiChargesInr: number;
  stampDutyInr: number;
  gstInr: number;
  totalChargesInr: number;
  effectiveBps: number;
  disclaimer: string;
}

/**
 * Simulated Indian cash-equity statutory charge estimator (INR).
 * Rates reflect typical retail discount-broker equity delivery (CNC) / intraday (MIS) structure
 * as of 2026 — for paper-trading realism only, NOT tax/broker billing advice.
 */
export function estimateIndianEquityCharges(params: {
  exchange: IndianExchange;
  side: "BUY" | "SELL";
  turnoverInr: number;
  productType?: "CNC" | "MIS";
}): IndianChargeEstimate {
  const productType = params.productType ?? "CNC";
  const turnover = Math.max(0, Number.isFinite(params.turnoverInr) ? params.turnoverInr : 0);

  // Typical discount broker: CNC = ₹0 brokerage; MIS = min(₹20, 0.03%)
  const brokerageInr = productType === "CNC" ? 0 : Math.min(20, turnover * 0.0003);

  // STT: CNC = 0.1% buy & sell; MIS = 0.025% sell only
  const sttInr = productType === "CNC" ? turnover * 0.001 : params.side === "SELL" ? turnover * 0.00025 : 0;

  // Exchange transaction charges (approximate standard equity cash rates)
  const txnRate = params.exchange === "NSE" ? 0.0000297 : 0.0000375;
  const exchangeTxnInr = turnover * txnRate;

  // SEBI turnover fee: ₹10 per crore (0.0001%)
  const sebiChargesInr = turnover * 0.000001;

  // Stamp duty (buy side only): CNC 0.015%, MIS 0.003%
  const stampDutyInr = params.side === "BUY" ? turnover * (productType === "CNC" ? 0.00015 : 0.00003) : 0;

  // GST: 18% on brokerage + exchange txn + SEBI charges
  const gstInr = (brokerageInr + exchangeTxnInr + sebiChargesInr) * 0.18;

  const totalChargesInr = Number(
    (brokerageInr + sttInr + exchangeTxnInr + sebiChargesInr + stampDutyInr + gstInr).toFixed(2),
  );
  const effectiveBps = turnover > 0 ? Number(((totalChargesInr / turnover) * 10_000).toFixed(2)) : 0;

  return {
    productType,
    side: params.side,
    turnoverInr: Number(turnover.toFixed(2)),
    brokerageInr: Number(brokerageInr.toFixed(2)),
    sttInr: Number(sttInr.toFixed(2)),
    exchangeTxnInr: Number(exchangeTxnInr.toFixed(2)),
    sebiChargesInr: Number(sebiChargesInr.toFixed(2)),
    stampDutyInr: Number(stampDutyInr.toFixed(2)),
    gstInr: Number(gstInr.toFixed(2)),
    totalChargesInr,
    effectiveBps,
    disclaimer: "Approximate simulated Indian statutory charges for paper trading only; verify broker tariffs for real trading.",
  };
}

/**
 * Validate order quantity and limit price against instrument-specific tick size & quantity rules.
 */
export function validateInstrumentRules(params: {
  symbol: string;
  tradable?: boolean;
  minQty: number;
  qtyStep?: number;
  tickSize: number;
  quantity: number;
  limitPrice?: number;
}): { ok: boolean; code?: string; error?: string } {
  if (params.tradable === false) {
    return {
      ok: false,
      code: "NON_TRADABLE_INDEX",
      error: `${params.symbol} is a spot benchmark index and cannot be traded directly in cash paper trading. Use a liquid ETF (e.g., NIFTYBEES.NS, BANKBEES.NS, or JUNIORBEES.NS).`,
    };
  }
  if (!Number.isFinite(params.quantity) || params.quantity <= 0) {
    return { ok: false, code: "INVALID_QUANTITY", error: "Order quantity must be a positive finite number." };
  }
  if (params.quantity + 1e-12 < params.minQty) {
    return {
      ok: false,
      code: "BELOW_MIN_QTY",
      error: `Quantity ${params.quantity} is below minimum order quantity (${params.minQty}) for ${params.symbol}.`,
    };
  }
  const qtyStep = params.qtyStep ?? (params.minQty >= 1 ? 1 : 0);
  if (qtyStep > 0) {
    const remainder = Math.abs(params.quantity / qtyStep - Math.round(params.quantity / qtyStep));
    if (remainder > 1e-6) {
      return {
        ok: false,
        code: "INVALID_QTY_STEP",
        error: `Quantity ${params.quantity} must be a multiple of ${qtyStep} for ${params.symbol}.`,
      };
    }
  }
  if (params.limitPrice !== undefined) {
    if (!Number.isFinite(params.limitPrice) || params.limitPrice <= 0) {
      return { ok: false, code: "INVALID_LIMIT_PRICE", error: "Limit price must be a positive finite number." };
    }
    if (params.tickSize > 0) {
      const scaled = params.limitPrice / params.tickSize;
      const diff = Math.abs(scaled - Math.round(scaled));
      if (diff > 1e-4) {
        return {
          ok: false,
          code: "INVALID_TICK_SIZE",
          error: `Limit price ${params.limitPrice} is not aligned with tick size ${params.tickSize} for ${params.symbol}.`,
        };
      }
    }
  }
  return { ok: true };
}
