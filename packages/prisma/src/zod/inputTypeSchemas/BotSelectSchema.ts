import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { SmartTradeFindManyArgsSchema } from "../outputTypeSchemas/SmartTradeFindManyArgsSchema"
import { ExchangeAccountArgsSchema } from "../outputTypeSchemas/ExchangeAccountArgsSchema"
import { ExchangeAccountFindManyArgsSchema } from "../outputTypeSchemas/ExchangeAccountFindManyArgsSchema"
import { UserArgsSchema } from "../outputTypeSchemas/UserArgsSchema"
import { BotLogFindManyArgsSchema } from "../outputTypeSchemas/BotLogFindManyArgsSchema"
import { BotCountOutputTypeArgsSchema } from "../outputTypeSchemas/BotCountOutputTypeArgsSchema"

export const BotSelectSchema: z.ZodType<Prisma.BotSelect> = z.object({
  id: z.boolean().optional(),
  type: z.boolean().optional(),
  name: z.boolean().optional(),
  label: z.boolean().optional(),
  symbol: z.boolean().optional(),
  enabled: z.boolean().optional(),
  logging: z.boolean().optional(),
  template: z.boolean().optional(),
  timeframe: z.boolean().optional(),
  processing: z.boolean().optional(),
  createdAt: z.boolean().optional(),
  settings: z.boolean().optional(),
  state: z.boolean().optional(),
  exchangeAccountId: z.boolean().optional(),
  ownerId: z.boolean().optional(),
  smartTrades: z.union([z.boolean(),z.lazy(() => SmartTradeFindManyArgsSchema)]).optional(),
  exchangeAccount: z.union([z.boolean(),z.lazy(() => ExchangeAccountArgsSchema)]).optional(),
  additionalExchangeAccounts: z.union([z.boolean(),z.lazy(() => ExchangeAccountFindManyArgsSchema)]).optional(),
  owner: z.union([z.boolean(),z.lazy(() => UserArgsSchema)]).optional(),
  logs: z.union([z.boolean(),z.lazy(() => BotLogFindManyArgsSchema)]).optional(),
  _count: z.union([z.boolean(),z.lazy(() => BotCountOutputTypeArgsSchema)]).optional(),
}).strict()

export default BotSelectSchema;
