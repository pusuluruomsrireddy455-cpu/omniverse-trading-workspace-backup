import { exchangeProvider } from "@opentrader/exchanges";
import { xprisma } from "@opentrader/db";
import type { Context } from "../../../../utils/context.js";
import type { TGetExchangeAssetsSchema } from "./schema.js";

type Options = {
  ctx: {
    user: NonNullable<Context["user"]>;
  };
  input: TGetExchangeAssetsSchema;
};

export async function getExchangeAssets(opts: Options) {
  const { input, ctx } = opts;

  const exchangeAccount = await xprisma.exchangeAccount.findUniqueOrThrow({
    where: { id: input.exchangeAccountId, ownerId: ctx.user.id },
  });
  const exchange = exchangeProvider.fromAccount(exchangeAccount);
  const assets = await exchange.accountAssets();

  return assets;
}
