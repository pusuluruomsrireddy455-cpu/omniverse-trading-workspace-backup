import { ExchangeCode } from "@opentrader/types";
import { PaperExchange } from "./paper-exchange.js";
import type { IExchangeCredentials } from "../../types/index.js";

/**
 * Paper-trading-only enforcement:
 * Always instantiates PaperExchange regardless of isPaperAccount / credentials.
 * Live CCXT trading connections with real API keys are disabled.
 */
export function createExchange(exchangeCode: ExchangeCode) {
  return (_credentials?: IExchangeCredentials, _isDemoAccount?: boolean) => {
    return new PaperExchange(exchangeCode);
  };
}
