import { describe, expect, it } from "vitest";
import { ExchangeCode, OrderType } from "@opentrader/types";
import { createExchange } from "../../exchanges/src/exchanges/ccxt/factory.js";
import { PaperExchange } from "../../exchanges/src/exchanges/ccxt/paper-exchange.js";
import { CCXTExchange } from "../../exchanges/src/exchanges/ccxt/exchange.js";

describe("paper-trading-only enforcement", () => {
  it("always creates PaperExchange even when isPaperAccount is false", () => {
    const factory = createExchange(ExchangeCode.BINANCE);
    const exchange = factory(
      {
        code: ExchangeCode.BINANCE,
        apiKey: "fake-key",
        secretKey: "fake-secret",
        password: null,
        isDemoAccount: false,
        isPaperAccount: false,
      },
      false,
    );
    expect(exchange).toBeInstanceOf(PaperExchange);
    expect(exchange.isPaper).toBe(true);
  });

  it("blocks live order execution methods on CCXTExchange", async () => {
    const exchange = new CCXTExchange(ExchangeCode.BINANCE);

    await expect(
      exchange.placeOrder({
        symbol: "BTC/USDT",
        side: "buy",
        type: OrderType.Market,
        quantity: 0.001,
      }),
    ).rejects.toThrow(/PAPER_TRADING_ONLY/);

    await expect(
      exchange.placeLimitOrder({
        symbol: "BTC/USDT",
        side: "buy",
        quantity: 0.001,
        price: 10000,
      }),
    ).rejects.toThrow(/PAPER_TRADING_ONLY/);

    await expect(
      exchange.placeMarketOrder({
        symbol: "BTC/USDT",
        side: "buy",
        quantity: 0.001,
      }),
    ).rejects.toThrow(/PAPER_TRADING_ONLY/);

    await expect(
      exchange.cancelLimitOrder({
        symbol: "BTC/USDT",
        orderId: "123",
      }),
    ).rejects.toThrow(/PAPER_TRADING_ONLY/);
  });
});
