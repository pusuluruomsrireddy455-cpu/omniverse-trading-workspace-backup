import { xprisma } from "@opentrader/db";
import { BotService } from "../../../../services/bot.service.js";
import type { Context } from "../../../../utils/context.js";
import type { TDeleteBotInputSchema } from "./schema.js";

type Options = {
  ctx: {
    user: NonNullable<Context["user"]>;
  };
  input: TDeleteBotInputSchema;
};

export async function deleteBot({ ctx, input }: Options) {
  const { botId } = input;

  const botService = await BotService.fromId(botId, ctx.user.id);
  botService.assertIsNotAlreadyRunning();
  botService.assertIsNotProcessing();

  const deletedBot = await xprisma.bot.delete({
    where: {
      id: botId,
      ownerId: ctx.user.id,
    },
  });

  return {
    message: "Deleted successfully",
    deletedBot,
  };
}
