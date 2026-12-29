import { formatInr as baseFormatInr, formatOriginalCurrency } from "../currency.js";
import type { BoardroomContextSnapshot } from "./types.js";

export function formatInr(amount: number | null | undefined): string {
  return baseFormatInr(amount);
}

export function formatUsdWithInrText(
  usdAmount: number,
  fx: BoardroomContextSnapshot["fxUsdInr"],
): string {
  const orig = formatOriginalCurrency(usdAmount, "USD");
  if (fx.available && fx.rate && Number.isFinite(fx.rate) && fx.rate > 0) {
    return `${baseFormatInr(usdAmount * fx.rate)} (${orig})`;
  }
  return `${orig} [INR FX unavailable]`;
}

/**
 * Redacts potential secrets, tokens, passwords, or cookie values before
 * storing or exporting Boardroom meeting minutes and questions.
 */
export function redactSecrets(input: string): string {
  if (!input) return "";
  return input
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED]")
    .replace(/omniverse_session=[^\s;]+/gi, "omniverse_session=[REDACTED]")
    .replace(
      /(["']?(?:ADMIN_PASSWORD|API_SECRET|API_KEY|APP_SECRET|ACCESS_TOKEN|BROKER_VAULT_SECRET|GITHUB_TOKEN|password|secret|token)["']?\s*[:=]\s*)(["']?)([^\s"',;}]+)\2/gi,
      "$1$2[REDACTED]$2",
    );
}
