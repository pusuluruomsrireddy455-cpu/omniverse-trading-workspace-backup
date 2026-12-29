/**
 * OMNIVERSE TRADING — Central Currency & INR Formatting Service.
 *
 * Primary display currency: Indian Rupees (INR, ₹) using en-IN grouping.
 * Examples: ₹10,00,000.00 | ₹25,450.75 | ₹1,250.00
 *
 * Guarantees:
 * - Never invents or hardcodes exchange rates for monetary conversion.
 * - Preserves original instrument/settlement currency internally.
 * - Prevents double conversion (INR -> INR is identity with rate = 1).
 * - Reports UNAVAILABLE when a verified FX rate is missing or unreachable.
 */

import type { VerifiedQuote } from "./types.js";

export type SupportedCurrency = "INR" | "USD" | "USDT" | "EUR";

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const USD_FORMATTER = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function roundMoney(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function formatInr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) return "—";
  return INR_FORMATTER.format(roundMoney(Number(amount), 2));
}

export function formatOriginalCurrency(amount: number | null | undefined, currency: string): string {
  if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) return "—";
  const cur = currency.toUpperCase();
  const n = roundMoney(Number(amount), 2);
  if (cur === "INR") return INR_FORMATTER.format(n);
  if (cur === "USD") return USD_FORMATTER.format(n);
  if (cur === "USDT") return `${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`;
  if (cur === "EUR") {
    return new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  }
  return `${n.toFixed(2)} ${cur}`;
}

export interface FxConversionResult {
  originalAmount: number;
  originalCurrency: string;
  inrAmount: number | null;
  inrFormatted: string;
  originalFormatted: string;
  rateUsed: number | null;
  fxSource: string | null;
  fxProvenance: string;
  fxTimestamp: number | null;
  fxDataAgeMs: number | null;
  fxIsStale: boolean;
  available: boolean;
  reason?: string;
}

/**
 * Convert an amount to INR using ONLY a verified USD/INR quote.
 * Never fabricates an FX rate; never double-converts INR values.
 */
export function convertToInr(
  amount: number,
  fromCurrency: string,
  usdInrQuote?: VerifiedQuote | null,
): FxConversionResult {
  const safeAmount = roundMoney(Number.isFinite(amount) ? amount : 0, 6);
  const cur = (fromCurrency || "INR").toUpperCase();
  const originalFormatted = formatOriginalCurrency(safeAmount, cur);

  if (cur === "INR") {
    const exactInr = roundMoney(safeAmount, 2);
    return {
      originalAmount: safeAmount,
      originalCurrency: "INR",
      inrAmount: exactInr,
      inrFormatted: formatInr(exactInr),
      originalFormatted,
      rateUsed: 1,
      fxSource: "IDENTITY",
      fxProvenance: "IDENTITY",
      fxTimestamp: null,
      fxDataAgeMs: 0,
      fxIsStale: false,
      available: true,
    };
  }

  if (cur === "USD" || cur === "USDT") {
    if (
      !usdInrQuote ||
      usdInrQuote.provenance === "UNAVAILABLE" ||
      !Number.isFinite(usdInrQuote.price) ||
      usdInrQuote.price <= 0
    ) {
      return {
        originalAmount: safeAmount,
        originalCurrency: cur,
        inrAmount: null,
        inrFormatted: "INR FX unavailable",
        originalFormatted,
        rateUsed: null,
        fxSource: usdInrQuote?.provider ?? null,
        fxProvenance: "UNAVAILABLE",
        fxTimestamp: usdInrQuote?.timestamp ?? null,
        fxDataAgeMs: usdInrQuote?.dataAgeMs ?? null,
        fxIsStale: true,
        available: false,
        reason: usdInrQuote?.error || "Verified USD/INR FX rate is unavailable. Refusing to fabricate conversion rate.",
      };
    }

    const inrAmount = roundMoney(safeAmount * usdInrQuote.price, 2);
    return {
      originalAmount: safeAmount,
      originalCurrency: cur,
      inrAmount,
      inrFormatted: formatInr(inrAmount),
      originalFormatted,
      rateUsed: roundMoney(usdInrQuote.price, 4),
      fxSource: usdInrQuote.provider,
      fxProvenance: usdInrQuote.provenance,
      fxTimestamp: usdInrQuote.timestamp,
      fxDataAgeMs: usdInrQuote.dataAgeMs,
      fxIsStale: usdInrQuote.isStale,
      available: true,
    };
  }

  return {
    originalAmount: safeAmount,
    originalCurrency: cur,
    inrAmount: null,
    inrFormatted: "INR FX unavailable",
    originalFormatted,
    rateUsed: null,
    fxSource: null,
    fxProvenance: "UNAVAILABLE",
    fxTimestamp: null,
    fxDataAgeMs: null,
    fxIsStale: true,
    available: false,
    reason: `No verified ${cur}/INR conversion feed configured.`,
  };
}
