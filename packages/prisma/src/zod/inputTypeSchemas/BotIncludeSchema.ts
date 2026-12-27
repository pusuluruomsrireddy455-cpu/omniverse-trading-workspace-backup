import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { SmartTradeFindManyArgsSchema } from "../outputTypeSchemas/SmartTradeFindManyArgsSchema"
import { ExchangeAccountArgsSchema } from "../outputTypeSchemas/ExchangeAccountArgsSchema"
import { ExchangeAccountFindManyArgsSchema } from "../outputTypeSchemas/ExchangeAccountFindManyArgsSchema"
import { UserArgsSchema } from "../outputTypeSchemas/UserArgsSchema"
import { BotLogFindManyArgsSchema } from "../outputTypeSchemas/BotLogFindManyArgsSchema"
import { BotCountOutputTypeArgsSchema } from "../outputTypeSchemas/BotCountOutputTypeArgsSchema"

export const BotIncludeSchema: z.ZodType<Prisma.BotInclude> = z.object({
  smartTrades: z.union([z.boolean(),z.lazy(() => SmartTradeFindManyArgsSchema)]).optional(),
  exchangeAccount: z.union([z.boolean(),z.lazy(() => ExchangeAccountArgsSchema)]).optional(),
  additionalExchangeAccounts: z.union([z.boolean(),z.lazy(() => ExchangeAccountFindManyArgsSchema)]).optional(),
  owner: z.union([z.boolean(),z.lazy(() => UserArgsSchema)]).optional(),
  logs: z.union([z.boolean(),z.lazy(() => BotLogFindManyArgsSchema)]).optional(),
  _count: z.union([z.boolean(),z.lazy(() => BotCountOutputTypeArgsSchema)]).optional(),
}).strict()

export default BotIncludeSchema;
