import { TRPCError } from "@trpc/server";
import { xprisma } from "@opentrader/db";
import { checkExchangeCredentials } from "../../../../utils/exchange-account.js";
import { sanitizeExchangeAccount } from "../../../../utils/sanitize.js";
import type { Context } from "../../../../utils/context.js";
import type { TUpdateExchangeAccountInputSchema } from "./schema.js";
import { eventBus } from "@opentrader/event-bus";

type Options = {
  ctx: {
    user: NonNullable<Context["user"]>;
  };
  input: TUpdateExchangeAccountInputSchema;
};

export async function updateExchangeAccount({ input, ctx }: Options) {
  if (input.body.isPaperAccount === false) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "PAPER_TRADING_ONLY: Switching to live exchange accounts is disabled.",
    });
  }

  let exchangeAccount = await xprisma.exchangeAccount.update({
    where: {
      id: input.id,
      ownerId: ctx.user.id,
    },
    data: {
      ...input.body,
      apiKey: "",
      secretKey: "",
      password: null,
      isPaperAccount: true,
    },
  });

  await eventBus.emit("onExchangeAccountUpdated", exchangeAccount);

  const { valid } = await checkExchangeCredentials(exchangeAccount);
  exchangeAccount = await xprisma.exchangeAccount.update({
    where: {
      id: exchangeAccount.id,
    },
    data: {
      expired: !valid,
    },
  });

  return sanitizeExchangeAccount(exchangeAccount);
}
