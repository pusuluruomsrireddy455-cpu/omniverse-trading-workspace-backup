import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { OrderFindManyArgsSchema } from "../outputTypeSchemas/OrderFindManyArgsSchema"
import { ExchangeAccountArgsSchema } from "../outputTypeSchemas/ExchangeAccountArgsSchema"
import { BotArgsSchema } from "../outputTypeSchemas/BotArgsSchema"
import { UserArgsSchema } from "../outputTypeSchemas/UserArgsSchema"
import { SmartTradeCountOutputTypeArgsSchema } from "../outputTypeSchemas/SmartTradeCountOutputTypeArgsSchema"

export const SmartTradeIncludeSchema: z.ZodType<Prisma.SmartTradeInclude> = z.object({
  orders: z.union([z.boolean(),z.lazy(() => OrderFindManyArgsSchema)]).optional(),
  exchangeAccount: z.union([z.boolean(),z.lazy(() => ExchangeAccountArgsSchema)]).optional(),
  bot: z.union([z.boolean(),z.lazy(() => BotArgsSchema)]).optional(),
  owner: z.union([z.boolean(),z.lazy(() => UserArgsSchema)]).optional(),
  _count: z.union([z.boolean(),z.lazy(() => SmartTradeCountOutputTypeArgsSchema)]).optional(),
}).strict()

export default SmartTradeIncludeSchema;
