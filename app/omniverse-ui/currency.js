/**
 * OMNIVERSE TRADING — Frontend Central Currency & INR Formatting Service.
 * Uses en-IN locale grouping (₹10,00,000.00, ₹25,450.75, ₹1,250.00).
 * Never invents exchange rates; displays "INR FX unavailable" when unverified.
 */

const INR_FMT = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const USD_FMT = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatInr(amount) {
  const n = Number(amount);
  if (amount === null || amount === undefined || !Number.isFinite(n)) return "—";
  return INR_FMT.format(n);
}

export function formatOriginalCurrency(amount, currency = "INR") {
  const n = Number(amount);
  if (amount === null || amount === undefined || !Number.isFinite(n)) return "—";
  const c = String(currency || "INR").toUpperCase();
  if (c === "INR") return INR_FMT.format(n);
  if (c === "USD") return USD_FMT.format(n);
  if (c === "USDT") return `${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`;
  return `${n.toFixed(2)} ${c}`;
}

/**
 * Format a USD value with INR primary display using ONLY a server-verified FX quote.
 * Returns original USD + "INR FX unavailable" if no verified FX rate exists.
 */
export function formatUsdWithInr(usdAmount, fxState) {
  const n = Number(usdAmount);
  if (usdAmount === null || usdAmount === undefined || !Number.isFinite(n)) return "—";
  const orig = USD_FMT.format(n);
  if (fxState && fxState.available && Number.isFinite(fxState.rate) && fxState.rate > 0) {
    return `${INR_FMT.format(n * fxState.rate)} (${orig})`;
  }
  return `${orig} · INR FX unavailable`;
}
