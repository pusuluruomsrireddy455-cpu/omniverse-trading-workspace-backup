import { TRPCError } from "@trpc/server";
import { xprisma } from "@opentrader/db";
import { eventBus } from "@opentrader/event-bus";
import { checkExchangeCredentials } from "../../../../utils/exchange-account.js";
import { sanitizeExchangeAccount } from "../../../../utils/sanitize.js";
import type { Context } from "../../../../utils/context.js";
import type { TCreateExchangeAccountInputSchema } from "./schema.js";

type Options = {
  ctx: {
    user: NonNullable<Context["user"]>;
  };
  input: TCreateExchangeAccountInputSchema;
};

export async function createExchangeAccount({ input, ctx }: Options) {
  if (!input.isPaperAccount) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "PAPER_TRADING_ONLY: Only paper trading accounts can be created.",
    });
  }

  // Never store live exchange credentials in paper-trading-only mode
  let exchangeAccount = await xprisma.exchangeAccount.create({
    data: {
      ...input,
      apiKey: "",
      secretKey: "",
      password: null,
      isPaperAccount: true,
      owner: {
        connect: {
          id: ctx.user.id,
        },
      },
    },
  });

  const { valid } = await checkExchangeCredentials(exchangeAccount);
  exchangeAccount = await xprisma.exchangeAccount.update({
    where: {
      id: exchangeAccount.id,
    },
    data: {
      expired: !valid,
    },
  });

  await eventBus.emit("onExchangeAccountCreated", exchangeAccount);

  return sanitizeExchangeAccount(exchangeAccount);
}
