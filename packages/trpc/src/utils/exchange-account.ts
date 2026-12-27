import { AuthenticationError, InvalidNonce } from "ccxt";
import { exchangeProvider } from "@opentrader/exchanges";
import { ExchangeAccountWithCredentials } from "@opentrader/db";
import { xprisma } from "@opentrader/db";

/**
 * Check if the exchange account credentials are valid.
 * In PAPER_TRADING_ONLY mode, live accounts are rejected without connecting.
 */
export async function checkExchangeCredentials(
  exchangeAccount: ExchangeAccountWithCredentials,
) {
  if (!exchangeAccount.isPaperAccount) {
    return {
      valid: false,
      error: "PAPER_TRADING_ONLY: Live exchange connections are disabled.",
    };
  }

  const exchange = exchangeProvider.fromAccount(exchangeAccount);

  try {
    await exchange.accountAssets();

    return {
      valid: true,
      message: undefined,
    };
  } catch (err) {
    if (err instanceof AuthenticationError || err instanceof InvalidNonce) {
      await xprisma.exchangeAccount.update({
        where: {
          id: exchangeAccount.id,
        },
        data: {
          expired: true,
        },
      });

      return {
        valid: false,
        error: err.message,
      };
    }

    throw err;
  }
}
