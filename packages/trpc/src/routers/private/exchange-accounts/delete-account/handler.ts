import { xprisma } from "@opentrader/db";
import { sanitizeExchangeAccount } from "../../../../utils/sanitize.js";
import type { Context } from "../../../../utils/context.js";
import type { TDeleteExchangeAccountInputSchema } from "./schema.js";
import { eventBus } from "@opentrader/event-bus";

type Options = {
  ctx: {
    user: NonNullable<Context["user"]>;
  };
  input: TDeleteExchangeAccountInputSchema;
};

export async function deleteExchangeAccount({ input, ctx }: Options) {
  const exchangeAccount = await xprisma.exchangeAccount.delete({
    where: {
      id: input.id,
      ownerId: ctx.user.id,
    },
  });

  await eventBus.emit("onExchangeAccountDeleted", exchangeAccount);

  return sanitizeExchangeAccount(exchangeAccount);
}
