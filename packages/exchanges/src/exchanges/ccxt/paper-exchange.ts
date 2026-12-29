/**
 * Copyright 2024 bludnic
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 *
 * Repository URL: https://github.com/bludnic/opentrader
 */
import { ExchangeClosedByUser, NetworkError, RequestTimeout } from "ccxt";
import {
  IAccountAsset,
  ICancelLimitOrderRequest,
  ICancelLimitOrderResponse,
  IGetClosedOrdersRequest,
  IGetClosedOrdersResponse,
  IGetLimitOrderRequest,
  IGetLimitOrderResponse,
  IGetOpenOrdersRequest,
  IGetOpenOrdersResponse,
  IPlaceLimitOrderRequest,
  IPlaceLimitOrderResponse,
  IPlaceStopOrderRequest,
  IPlaceStopOrderResponse,
  IWatchOrdersRequest,
  IWatchOrdersResponse,
  IPlaceMarketOrderRequest,
  ExchangeCode,
  IPlaceMarketOrderResponse,
  OrderSide,
  OrderStatus,
  OrderType,
  IPlaceOrderRequest,
  IPlaceOrderResponse,
} from "@opentrader/types";
import { PaperOrder, xprisma } from "@opentrader/db";
import { CCXTExchange } from "./exchange.js";

const ORDER_PLACEMENT_DELAY = 100;
const ORDER_FULFILLMENT_DELAY = 200;

export class PaperExchange extends CCXTExchange {
  /**
   * @override
   */
  public isPaper = true;

  private enabled = true;
  private openOrders: PaperOrder[] = [];
  private resolve = (orders: PaperOrder[]) => {};
  private ordersStatusChanged: Promise<PaperOrder[]> = new Promise((resolve) => (this.resolve = resolve));
  public matchingEnabled = false;

  constructor(exchangeCode: ExchangeCode) {
    super(exchangeCode);
  }

  /**
   * @override
   */
  async destroy() {
    this.enabled = false;
    await this.ccxt.close();
  }

  /**
   * Watch tickers and fill limit orders if the price matched.
   * @internal
   */
  private async match() {
    if (this.matchingEnabled) return;
    this.matchingEnabled = true;

    while (this.enabled && this.symbols.length > 0) {
      try {
        const tickers = await this.ccxt.watchTickers(this.symbols);

        for (const order of this.openOrders) {
          const ticker = tickers[order.symbol];
          if (!ticker) {
            // console.warn(`[PaperExchange ${this.exchangeCode}] Ticker not found for symbol: ${order.symbol}`);
            continue;
          }

          if (order.side === "buy" && order.price! >= ticker.ask!) {
            await this.settleOrderFill(order, ticker.ask!);
            const filledOrder = await xprisma.paperOrder.update({
              where: { id: order.id },
              data: {
                status: "filled" satisfies OrderStatus,
                filledPrice: ticker.ask,
                lastTradeTimestamp: new Date(),
              },
            });
            this.openOrders = this.openOrders.filter((openOrder) => openOrder.id !== order.id); // remove from open orders
            console.log(
              `[${this.exchangeCode} Paper] BUY order ID:${order.id} filled at price ${ticker.ask} ${order.symbol}`,
            );

            this.emitOrder(filledOrder);
          } else if (order.side === "sell" && order.price! <= ticker.bid!) {
            await this.settleOrderFill(order, ticker.bid!);
            const filledOrder = await xprisma.paperOrder.update({
              where: { id: order.id },
              data: {
                status: "filled" satisfies OrderStatus,
                filledPrice: ticker.bid,
                lastTradeTimestamp: new Date(),
              },
            });
            this.openOrders = this.openOrders.filter((openOrder) => openOrder.id !== order.id); // remove from open orders
            console.log(
              `[${this.exchangeCode} Paper] SELL order ID:${order.id} filled at price ${ticker.bid} ${order.symbol}`,
            );

            this.emitOrder(filledOrder);
          }
        }
      } catch (err) {
        if (err instanceof NetworkError) {
          console.warn(`[PaperExchange ${this.exchangeCode}] NetworkError occurred: ${err.message}. Timeout: 3s`);
          await new Promise((resolve) => setTimeout(resolve, 3000)); // prevents flooding microtasks
        } else if (err instanceof RequestTimeout) {
          console.warn(`[PaperExchange ${this.exchangeCode}] RequestTimeout occurred: ${err.message}`);
        } else if (err instanceof ExchangeClosedByUser) {
          // This is an expected error when destroying ccxt instance via ccxt.close()
          console.info(`[PaperExchange ${this.exchangeCode}] ExchangeClosedByUser`);
          break;
        } else {
          console.error(
            `[PaperExchange ${this.exchangeCode}] Unhandled error occurred. Disabling WS matching.`,
            err instanceof Error ? err.message : "Unknown error",
          );
          await this.destroy();
          break;
        }
      }
    }

    this.matchingEnabled = false;
  }

  /**
   * @internal
   */
  emitOrder(order: PaperOrder) {
    this.resolve([order]);
    this.ordersStatusChanged = new Promise((resolve) => (this.resolve = resolve));
  }

  /**
   * @internal
   */
  private async pullOpenOrders() {
    this.openOrders = await xprisma.paperOrder.findMany({
      where: {
        type: "Limit" satisfies OrderType,
        status: {
          in: ["open", "partially_filled"] satisfies OrderStatus[],
        },
      },
    });
  }

  /**
   * @internal
   */
  private get symbols() {
    return [...new Set(this.openOrders.map((order) => order.symbol))];
  }

  private splitSymbol(symbol: string): { base: string; quote: string } {
    const [base, quote] = symbol.split("/");
    if (!base || !quote) {
      throw new Error(`PaperExchange: Invalid symbol format "${symbol}" (expected BASE/QUOTE).`);
    }
    return { base: base.toUpperCase(), quote: quote.toUpperCase() };
  }

  private async getReservedBalances(): Promise<Record<string, number>> {
    const open = await xprisma.paperOrder.findMany({
      where: {
        type: "Limit" satisfies OrderType,
        status: { in: ["open", "partially_filled"] satisfies OrderStatus[] },
      },
    });
    const reserved: Record<string, number> = {};
    for (const o of open) {
      const { base, quote } = this.splitSymbol(o.symbol);
      if (o.side === "buy") {
        reserved[quote] = (reserved[quote] ?? 0) + o.quantity * (o.price ?? 0);
      } else {
        reserved[base] = (reserved[base] ?? 0) + o.quantity;
      }
    }
    return reserved;
  }

  private async adjustAsset(currency: string, delta: number): Promise<void> {
    const key = currency.toUpperCase();
    const existing = await xprisma.paperAsset.findUnique({ where: { currency: key } });
    const current = existing?.balance ?? 0;
    const next = current + delta;
    if (next < -1e-8) {
      throw new Error(`PaperExchange: Insufficient ${key} balance (${current.toFixed(6)} available, ${Math.abs(delta).toFixed(6)} required).`);
    }
    await xprisma.paperAsset.upsert({
      where: { currency: key },
      update: { balance: Math.max(0, Number(next.toFixed(8))) },
      create: { currency: key, balance: Math.max(0, Number(next.toFixed(8))) },
    });
  }

  private async settleOrderFill(order: PaperOrder, fillPrice: number): Promise<void> {
    const { base, quote } = this.splitSymbol(order.symbol);
    const notional = order.quantity * fillPrice;
    if (order.side === "buy") {
      await this.adjustAsset(quote, -notional);
      await this.adjustAsset(base, order.quantity);
    } else {
      await this.adjustAsset(base, -order.quantity);
      await this.adjustAsset(quote, notional);
    }
  }

  /**
   * @override
   */
  async accountAssets(): Promise<IAccountAsset[]> {
    const [data, reserved] = await Promise.all([
      xprisma.paperAsset.findMany(),
      this.getReservedBalances(),
    ]);

    return data.map((asset) => {
      const locked = reserved[asset.currency.toUpperCase()] ?? 0;
      return {
        currency: asset.currency,
        balance: asset.balance,
        availableBalance: Math.max(0, Number((asset.balance - locked).toFixed(8))),
      };
    });
  }

  /**
   * @override
   */
  async getLimitOrder(params: IGetLimitOrderRequest): Promise<IGetLimitOrderResponse> {
    const order = await xprisma.paperOrder.findUniqueOrThrow({
      where: { id: Number(params.orderId) },
    });
    const isFilled = order.status === "filled";
    const execPrice = order.filledPrice ?? order.price ?? 0;

    return {
      ...order,
      price: order.price!,
      side: order.side as OrderSide,
      status: order.status as OrderStatus,
      createdAt: order.createdAt.getTime(),
      lastTradeTimestamp: order.lastTradeTimestamp.getTime(),
      exchangeOrderId: `${order.id}`,
      quantityExecuted: isFilled ? order.quantity : 0,
      volume: Number((order.quantity * (order.price ?? 0)).toFixed(8)),
      volumeExecuted: isFilled ? Number((order.quantity * execPrice).toFixed(8)) : 0,
    };
  }

  async placeOrder(params: IPlaceOrderRequest): Promise<IPlaceOrderResponse> {
    if (params.type === OrderType.Limit) {
      const price = params.price;
      if (price === undefined) throw new Error("PaperExchange: Limit orders require a price param");

      return this.placeLimitOrder({ ...params, price });
    } else {
      return this.placeMarketOrder(params);
    }
  }

  /**
   * @override
   */
  async placeLimitOrder(params: IPlaceLimitOrderRequest): Promise<IPlaceLimitOrderResponse> {
    if ("clientOrderId" in params) {
      throw new Error("Fetch limit order by `clientOrderId` is not supported yet");
    }
    if (!Number.isFinite(params.quantity) || params.quantity <= 0 || !Number.isFinite(params.price) || params.price <= 0) {
      throw new Error("PaperExchange: Limit order quantity and price must be strictly positive.");
    }

    const { base, quote } = this.splitSymbol(params.symbol);
    const reserved = await this.getReservedBalances();
    if (params.side === "buy") {
      const quoteAsset = await xprisma.paperAsset.findUnique({ where: { currency: quote } });
      const available = (quoteAsset?.balance ?? 0) - (reserved[quote] ?? 0);
      const required = params.quantity * params.price;
      if (available + 1e-8 < required) {
        throw new Error(`PaperExchange: Insufficient available ${quote} (${available.toFixed(6)} free, ${required.toFixed(6)} required).`);
      }
    } else {
      const baseAsset = await xprisma.paperAsset.findUnique({ where: { currency: base } });
      const available = (baseAsset?.balance ?? 0) - (reserved[base] ?? 0);
      if (available + 1e-8 < params.quantity) {
        throw new Error(`PaperExchange: Insufficient available ${base} (${available.toFixed(6)} free, ${params.quantity.toFixed(6)} required).`);
      }
    }

    const order = await xprisma.paperOrder.create({
      data: {
        type: "Limit" satisfies OrderType,
        symbol: params.symbol,
        side: params.side,
        quantity: params.quantity,
        price: params.price,
      },
    });
    await this.pullOpenOrders();

    // simulate order execution by delaying it
    setTimeout(() => {
      this.emitOrder(order);
      void this.match();
    }, ORDER_PLACEMENT_DELAY);

    return {
      orderId: `${order.id}`,
    };
  }

  /**
   * @override
   */
  async placeMarketOrder(params: IPlaceMarketOrderRequest): Promise<IPlaceMarketOrderResponse> {
    if (!Number.isFinite(params.quantity) || params.quantity <= 0) {
      throw new Error("PaperExchange: Market order quantity must be strictly positive.");
    }
    const ticker = await this.ccxt.fetchTicker(params.symbol);
    const fillPrice = params.side === "buy" ? ticker.ask : ticker.bid;
    if (!fillPrice || !Number.isFinite(fillPrice) || fillPrice <= 0) {
      throw new Error(`PaperExchange: Market price unavailable for ${params.symbol}.`);
    }

    const order = await xprisma.paperOrder.create({
      data: {
        type: "Market" satisfies OrderType,
        symbol: params.symbol,
        side: params.side,
        quantity: params.quantity,
      },
    });

    await this.settleOrderFill(order, fillPrice);

    const filledOrder = await xprisma.paperOrder.update({
      where: { id: order.id },
      data: {
        status: "filled" satisfies OrderStatus,
        filledPrice: fillPrice,
        lastTradeTimestamp: new Date(),
      },
    });

    setTimeout(() => {
      this.emitOrder(order);
    }, ORDER_PLACEMENT_DELAY);

    setTimeout(() => {
      this.emitOrder(filledOrder);
    }, ORDER_FULFILLMENT_DELAY);

    return {
      orderId: `${filledOrder.id}`,
    };
  }

  /**
   * @override
   */
  async placeStopOrder(_params: IPlaceStopOrderRequest): Promise<IPlaceStopOrderResponse> {
    throw new Error("Stop order is not supported in Paper Trading");
  }

  /**
   * @override
   */
  async getOpenOrders(params: IGetOpenOrdersRequest): Promise<IGetOpenOrdersResponse> {
    const orders = await xprisma.paperOrder.findMany({
      where: {
        symbol: params.symbol,
        status: {
          in: ["open", "partially_filled"] satisfies OrderStatus[],
        },
      },
    });

    return orders.map((order) => ({
      ...order,
      price: order.price!,
      side: order.side as OrderSide,
      status: order.status as "open" | "partially_filled",
      createdAt: order.createdAt.getTime(),
      lastTradeTimestamp: order.lastTradeTimestamp.getTime(),
      exchangeOrderId: `${order.id}`,
      filledPrice: null,
      quantityExecuted: 0,
      volume: Number((order.quantity * (order.price ?? 0)).toFixed(8)),
      volumeExecuted: 0,
    }));
  }

  /**
   * @override
   */
  async getClosedOrders(params: IGetClosedOrdersRequest): Promise<IGetClosedOrdersResponse> {
    const orders = await xprisma.paperOrder.findMany({
      where: {
        symbol: params.symbol,
        status: {
          in: ["filled", "canceled"] satisfies OrderStatus[],
        },
      },
    });

    return orders.map((order) => {
      const isFilled = order.status === "filled";
      const execPrice = order.filledPrice ?? order.price ?? 0;
      return {
        ...order,
        price: order.price!,
        side: order.side as OrderSide,
        status: order.status as Extract<OrderStatus, "filled" | "canceled">,
        createdAt: order.createdAt.getTime(),
        lastTradeTimestamp: order.lastTradeTimestamp.getTime(),
        exchangeOrderId: `${order.id}`,
        filledPrice: order.filledPrice!,
        quantityExecuted: isFilled ? order.quantity : 0,
        volume: Number((order.quantity * (order.price ?? 0)).toFixed(8)),
        volumeExecuted: isFilled ? Number((order.quantity * execPrice).toFixed(8)) : 0,
      };
    });
  }

  /**
   * @override
   */
  async cancelLimitOrder(params: ICancelLimitOrderRequest): Promise<ICancelLimitOrderResponse> {
    const order = await xprisma.paperOrder.update({
      where: { id: Number(params.orderId) },
      data: {
        status: "canceled" satisfies OrderStatus,
      },
    });
    this.openOrders = this.openOrders.filter((openOrder) => openOrder.id !== order.id);
    this.emitOrder(order);

    return {
      orderId: params.orderId,
    };
  }

  /**
   * @override
   */
  async watchOrders(params: IWatchOrdersRequest = {}): Promise<IWatchOrdersResponse> {
    const orders = await this.ordersStatusChanged;

    return orders.map((order) => ({
      ...order,
      price: order.price!,
      side: order.side as OrderSide,
      status: order.status as OrderStatus,
      createdAt: order.createdAt.getTime(),
      lastTradeTimestamp: order.lastTradeTimestamp.getTime(),
      exchangeOrderId: `${order.id}`,
      filledPrice: order.filledPrice!,
    }));
  }
}
